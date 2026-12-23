'use strict';
/**
 * Face search, running entirely on this laptop.
 *   YuNet finds faces and 5 landmarks, SFace turns each face into 128 numbers.
 * Both models come from the OpenCV Zoo (see scripts/get-models.js).
 * Selfies are processed in memory and never written to disk.
 */
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const config = require('./config');
const { db } = require('./database');

const MODEL_VERSION = 'yunet2023-sface2021';
const DETECTOR = path.join(config.modelDir, 'face_detection_yunet_2023mar.onnx');
const RECOGNIZER = path.join(config.modelDir, 'face_recognition_sface_2021dec.onnx');
const SIZE = 640; // detector input
const MIN_SCORE = 0.75;
// Where the eyes, nose and mouth corners belong in the 112x112 crop SFace expects.
const TEMPLATE = [[38.2946, 51.6963], [73.5318, 51.5014], [56.0252, 71.7366], [41.5493, 92.3655], [70.7299, 92.2041]];

db.exec(`
  CREATE TABLE IF NOT EXISTS faces (media_id TEXT NOT NULL, embedding BLOB NOT NULL);
  CREATE INDEX IF NOT EXISTS idx_faces_media ON faces (media_id);
  CREATE TABLE IF NOT EXISTS face_index (media_id TEXT PRIMARY KEY, version TEXT NOT NULL);
`);
const q = {
  pending: db.prepare(`SELECT m.id, m.preview_file, m.rel_path FROM media m
    LEFT JOIN face_index f ON f.media_id = m.id AND f.version = ?
    WHERE m.status = 'ok' AND f.media_id IS NULL AND (m.media_type = 'photo' OR m.poster_kind = 'frame')`),
  addFace: db.prepare(`INSERT INTO faces (media_id, embedding) VALUES (?, ?)`),
  delFaces: db.prepare(`DELETE FROM faces WHERE media_id = ?`),
  delIndex: db.prepare(`DELETE FROM face_index WHERE media_id = ?`),
  mark: db.prepare(`INSERT OR REPLACE INTO face_index (media_id, version) VALUES (?, ?)`),
  exists: db.prepare(`SELECT 1 FROM media WHERE id = ? AND status = 'ok'`),
  all: db.prepare(`SELECT media_id, embedding FROM faces`),
};

let loading;
function load() {
  if (!loading) {
    loading = (async () => {
      if (!fs.existsSync(DETECTOR) || !fs.existsSync(RECOGNIZER)) throw new Error('Face models are missing. Run: npm run models');
      const ort = require('onnxruntime-node');
      const opts = { logSeverityLevel: 3 };
      return { ort, det: await ort.InferenceSession.create(DETECTOR, opts), rec: await ort.InferenceSession.create(RECOGNIZER, opts) };
    })();
    loading.catch(() => { loading = undefined; }); // allow a later retry
  }
  return loading;
}

/** Decode to upright raw RGB. */
async function decode(input, maxSide = 1920) {
  const { data, info } = await sharp(input, { failOn: 'error', limitInputPixels: 100_000_000 })
    .rotate()
    .resize({ width: maxSide, height: maxSide, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#000' })
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

/** Run the detector on one rectangle of the image; results are in full-image pixels. */
async function detectRegion({ ort, det }, img, region) {
  const scale = SIZE / Math.max(region.width, region.height);
  const w = Math.max(1, Math.round(region.width * scale));
  const h = Math.max(1, Math.round(region.height * scale));
  const small = await sharp(img.data, { raw: { width: img.width, height: img.height, channels: 3 } })
    .extract(region).resize(w, h, { fit: 'fill' }).raw().toBuffer();
  const input = new Float32Array(3 * SIZE * SIZE);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3;
      const o = y * SIZE + x;
      input[o] = small[i + 2]; // BGR
      input[SIZE * SIZE + o] = small[i + 1];
      input[2 * SIZE * SIZE + o] = small[i];
    }
  }
  const out = await det.run({ [det.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, SIZE, SIZE]) });
  const found = [];
  for (const stride of [8, 16, 32]) {
    const n = SIZE / stride;
    const cls = out[`cls_${stride}`].data;
    const obj = out[`obj_${stride}`].data;
    const box = out[`bbox_${stride}`].data;
    const kps = out[`kps_${stride}`].data;
    for (let i = 0; i < n * n; i++) {
      const score = Math.sqrt(Math.min(1, Math.max(0, cls[i])) * Math.min(1, Math.max(0, obj[i])));
      if (score < MIN_SCORE) continue;
      const col = i % n;
      const row = Math.floor(i / n);
      const bw = (Math.exp(box[i * 4 + 2]) * stride) / scale;
      const bh = (Math.exp(box[i * 4 + 3]) * stride) / scale;
      found.push({
        score,
        x: region.left + ((col + box[i * 4]) * stride) / scale - bw / 2,
        y: region.top + ((row + box[i * 4 + 1]) * stride) / scale - bh / 2,
        width: bw,
        height: bh,
        points: [0, 1, 2, 3, 4].map((k) => [
          region.left + ((col + kps[i * 10 + 2 * k]) * stride) / scale,
          region.top + ((row + kps[i * 10 + 2 * k + 1]) * stride) / scale,
        ]),
      });
    }
  }
  return found;
}

function overlap(a, b) {
  const w = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
  const h = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  const i = w * h;
  return i / (a.width * a.height + b.width * b.height - i);
}

/** Whole image, plus overlapping quarters of large images so small faces in group shots are found. */
async function detect(models, img) {
  const regions = [{ left: 0, top: 0, width: img.width, height: img.height }];
  if (Math.max(img.width, img.height) > 1100) {
    const w = Math.round(img.width * 0.6);
    const h = Math.round(img.height * 0.6);
    for (const left of [0, img.width - w]) for (const top of [0, img.height - h]) regions.push({ left, top, width: w, height: h });
  }
  const all = [];
  for (const r of regions) all.push(...(await detectRegion(models, img, r)));
  all.sort((a, b) => b.score - a.score);
  const kept = [];
  for (const f of all) if (f.width >= 24 && !kept.some((k) => overlap(k, f) > 0.3)) kept.push(f);
  return kept;
}

/** Rotate / scale / shift the face so its landmarks sit on TEMPLATE (least-squares similarity). */
function align(img, points) {
  const mean = (p, k) => p.reduce((s, v) => s + v[k], 0) / p.length;
  const sx = mean(points, 0);
  const sy = mean(points, 1);
  const dx = mean(TEMPLATE, 0);
  const dy = mean(TEMPLATE, 1);
  let a = 0;
  let b = 0;
  let norm = 0;
  // Fit template -> image so every output pixel can look up its source pixel.
  points.forEach(([x, y], i) => {
    const u = TEMPLATE[i][0] - dx;
    const v = TEMPLATE[i][1] - dy;
    a += u * (x - sx) + v * (y - sy);
    b += u * (y - sy) - v * (x - sx);
    norm += u * u + v * v;
  });
  a /= norm;
  b /= norm;
  const out = new Float32Array(3 * 112 * 112); // RGB planes, 0-255
  const px = (x, y, c) => (x < 0 || y < 0 || x >= img.width || y >= img.height ? 0 : img.data[(y * img.width + x) * 3 + c]);
  for (let oy = 0; oy < 112; oy++) {
    for (let ox = 0; ox < 112; ox++) {
      const x = sx + a * (ox - dx) - b * (oy - dy);
      const y = sy + b * (ox - dx) + a * (oy - dy);
      const x0 = Math.floor(x);
      const y0 = Math.floor(y);
      const fx = x - x0;
      const fy = y - y0;
      for (let c = 0; c < 3; c++) {
        out[c * 112 * 112 + oy * 112 + ox] =
          px(x0, y0, c) * (1 - fx) * (1 - fy) + px(x0 + 1, y0, c) * fx * (1 - fy) +
          px(x0, y0 + 1, c) * (1 - fx) * fy + px(x0 + 1, y0 + 1, c) * fx * fy;
      }
    }
  }
  return out;
}

/** Unit-length face signature. */
async function embed({ ort, rec }, img, face) {
  const out = await rec.run({ [rec.inputNames[0]]: new ort.Tensor('float32', align(img, face.points), [1, 3, 112, 112]) });
  const v = Float32Array.from(out[rec.outputNames[0]].data);
  const len = Math.hypot(...v) || 1;
  return v.map((x) => x / len);
}

const state = { running: false, done: 0, total: 0, failed: 0, error: null };

const store = db.transaction((id, vectors) => {
  q.delFaces.run(id);
  if (!q.exists.get(id)) return; // deleted while we were working
  for (const v of vectors) q.addFace.run(id, Buffer.from(v.buffer, v.byteOffset, v.byteLength));
  q.mark.run(id, MODEL_VERSION);
});

/** Find and remember the faces in every photo that has not been looked at yet. */
async function indexPending() {
  if (state.running) return;
  state.running = true;
  try {
    const models = await load();
    state.error = null;
    const failed = new Set();
    for (;;) {
      const rows = q.pending.all(MODEL_VERSION).filter((r) => !failed.has(r.id));
      if (!rows.length) break;
      Object.assign(state, { done: 0, total: rows.length, failed: failed.size });
      console.log(`[faces] reading faces in ${rows.length} photo(s)...`);
      for (const row of rows) {
        try {
          const img = await decode(path.join(config.thumbnailDir, row.preview_file));
          const vectors = [];
          for (const f of await detect(models, img)) vectors.push(await embed(models, img, f));
          store(row.id, vectors);
        } catch (err) {
          failed.add(row.id);
          console.warn(`[faces] "${row.rel_path}": ${err.message}`);
        }
        state.done += 1;
        if (state.done % 100 === 0) console.log(`[faces] ${state.done}/${state.total}`);
        await new Promise((r) => setImmediate(r));
      }
      state.failed = failed.size;
      console.log('[faces] finished');
    }
  } catch (err) {
    state.error = err.message;
    throw err;
  } finally {
    state.running = false;
  }
}

function forget(id) {
  q.delFaces.run(id);
  q.delIndex.run(id);
}

/** Media ids containing the person in the selfie, or null when the selfie shows no face. */
async function findMatches(buffer) {
  const models = await load();
  const img = await decode(buffer, 1024);
  const found = await detect(models, img);
  if (!found.length) return null;
  const me = found.reduce((a, b) => (b.width * b.height > a.width * a.height ? b : a));
  const mine = await embed(models, img, me);
  const ids = new Set();
  for (const row of q.all.iterate()) {
    const e = row.embedding;
    let dot = 0;
    for (let i = 0; i < 128; i++) dot += mine[i] * e.readFloatLE(i * 4);
    if (dot >= config.faceThreshold) ids.add(row.media_id);
  }
  return ids;
}

const status = () => ({ ...state, waiting: q.pending.all(MODEL_VERSION).length });

module.exports = { indexPending, findMatches, forget, status };
