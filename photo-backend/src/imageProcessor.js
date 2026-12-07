'use strict';
/**
 * Thumbnail + preview generation with Sharp. Originals are only ever READ.
 *
 *   <id>.webp          grid thumbnail (shortest side = THUMB_SIZE)
 *   <id>_preview.webp  viewer preview (longest side = PREVIEW_SIZE)
 *
 * Videos are not decoded with Sharp. Their poster comes from one frame grabbed
 * with ffmpeg if it is installed, otherwise from a neutral "video" placeholder.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn, spawnSync } = require('child_process');
const sharp = require('sharp');
const config = require('./config');

// Keep the laptop responsive for visitors while a big scan runs.
sharp.cache(false);
sharp.concurrency(Math.max(1, Math.floor(os.cpus().length / 2)));

/** Bump when the thumbnail recipe changes, so old thumbnails are regenerated on the next scan. */
const PROCESSOR_VERSION = `v1-${config.thumbSize}-${config.previewSize}`;

const thumbName = (id) => `${id}.webp`;
const previewName = (id) => `${id}_preview.webp`;

async function writeAtomic(pipeline, finalPath) {
  const tmp = `${finalPath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  try {
    await pipeline.toFile(tmp);
    await fs.promises.rename(tmp, finalPath);
  } catch (err) {
    await fs.promises.rm(tmp, { force: true });
    throw err;
  }
}

/** Write both sizes from one decoded source. */
async function writeDerivatives(source, id) {
  const thumbPath = path.join(config.thumbnailDir, thumbName(id));
  const previewPath = path.join(config.thumbnailDir, previewName(id));
  await Promise.all([
    writeAtomic(
      source.clone().resize({ width: config.thumbSize, height: config.thumbSize, fit: 'outside', withoutEnlargement: true }).webp({ quality: 74, effort: 4 }),
      thumbPath
    ),
    writeAtomic(
      source.clone().resize({ width: config.previewSize, height: config.previewSize, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82, effort: 4 }),
      previewPath
    ),
  ]);
  return { thumbFile: thumbName(id), previewFile: previewName(id) };
}

// ── HEIC / HEIF ─────────────────────────────────────────────────────────────
// The standard Sharp build cannot decode HEIC (HEVC patents). We fall back to
// the optional pure-JS decoder "heic-decode" when it is installed.
let heicDecode;
function loadHeicDecoder() {
  if (heicDecode === undefined) {
    try {
      heicDecode = require('heic-decode');
    } catch {
      heicDecode = null;
    }
  }
  return heicDecode;
}

async function openHeic(absPath) {
  try {
    const s = sharp(absPath, { failOn: 'error' });
    await s.metadata().then((m) => {
      if (!m.width) throw new Error('no size');
    });
    // Sharp can read the container but may still lack the HEVC decoder; force a decode to be sure.
    await s.clone().resize(8).raw().toBuffer();
    return { source: s.rotate() };
  } catch {
    const decode = loadHeicDecoder();
    if (!decode) throw new Error('HEIC is not supported by this Sharp build and the optional "heic-decode" package is not installed');
    const buffer = await fs.promises.readFile(absPath);
    const img = await decode({ buffer });
    // libheif already applies the stored rotation, so no EXIF rotate here.
    const source = sharp(Buffer.from(img.data.buffer, img.data.byteOffset, img.data.byteLength), {
      raw: { width: img.width, height: img.height, channels: 4 },
    });
    return { source, width: img.width, height: img.height };
  }
}

/**
 * Process one photo: read its displayed dimensions and write thumbnails.
 * Throws on corrupted / unsupported files (the scanner records the error).
 */
async function processImage(absPath, ext, id) {
  let source;
  let width;
  let height;
  if (ext === '.heic' || ext === '.heif') {
    const r = await openHeic(absPath);
    source = r.source;
    width = r.width;
    height = r.height;
  }
  if (!source) {
    // failOn 'error': tolerate harmless warnings, reject truly broken files.
    source = sharp(absPath, { failOn: 'error', limitInputPixels: 400_000_000 }).rotate();
  }
  if (!width || !height) {
    const meta = await sharp(absPath, { failOn: 'error', limitInputPixels: 400_000_000 }).metadata();
    if (!meta.width || !meta.height) throw new Error('Could not read image dimensions');
    const swap = meta.orientation >= 5 && meta.orientation <= 8; // EXIF 90°/270° rotation
    width = swap ? meta.height : meta.width;
    height = swap ? meta.width : meta.height;
  }
  const files = await writeDerivatives(source, id);
  return { width, height, ...files };
}

// ── Video posters ───────────────────────────────────────────────────────────

let ffmpegBin; // undefined = not probed yet, null = unavailable
function ffmpeg() {
  if (ffmpegBin !== undefined) return ffmpegBin;
  const setting = config.ffmpegPath;
  if (setting.toLowerCase() === 'off') return (ffmpegBin = null);
  const candidate = setting.toLowerCase() === 'auto' ? 'ffmpeg' : setting;
  try {
    const r = spawnSync(candidate, ['-version'], { timeout: 5000, windowsHide: true });
    ffmpegBin = r.status === 0 ? candidate : null;
  } catch {
    ffmpegBin = null;
  }
  return ffmpegBin;
}

/** Grab one JPEG frame from a video with ffmpeg (read-only on the original). */
function grabFrame(bin, absPath, seconds) {
  return new Promise((resolve) => {
    const args = ['-hide_banner', '-loglevel', 'error', '-ss', String(seconds), '-i', absPath, '-frames:v', '1', '-f', 'image2pipe', '-vcodec', 'mjpeg', 'pipe:1'];
    const child = spawn(bin, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
    const chunks = [];
    let size = 0;
    const timer = setTimeout(() => child.kill('SIGKILL'), 30000);
    child.stdout.on('data', (c) => {
      size += c.length;
      if (size > 50 * 1024 * 1024) child.kill('SIGKILL');
      else chunks.push(c);
    });
    child.on('error', () => {
      clearTimeout(timer);
      resolve(null);
    });
    child.on('close', () => {
      clearTimeout(timer);
      resolve(size ? Buffer.concat(chunks) : null);
    });
  });
}

function placeholderSvg(width, height) {
  const w = 960;
  const ratio = width && height ? height / width : 9 / 16;
  const h = Math.round(Math.min(Math.max(w * ratio, 360), 1700));
  const r = Math.round(Math.min(w, h) * 0.12);
  const cx = w / 2;
  const cy = h / 2;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a3034"/><stop offset="1" stop-color="#1a1f22"/></linearGradient></defs>
      <rect width="100%" height="100%" fill="url(#g)"/>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="#ff7a1f"/>
      <path d="M ${cx - r * 0.32} ${cy - r * 0.45} L ${cx + r * 0.5} ${cy} L ${cx - r * 0.32} ${cy + r * 0.45} Z" fill="#1a1f22"/>
    </svg>`
  );
}

/** Poster for a video: a real frame when ffmpeg is available, else a placeholder. */
async function processVideoPoster(absPath, id, { width, height } = {}) {
  const bin = ffmpeg();
  if (bin) {
    const frame = (await grabFrame(bin, absPath, 1)) || (await grabFrame(bin, absPath, 0));
    if (frame) {
      try {
        const files = await writeDerivatives(sharp(frame, { failOn: 'error' }).rotate(), id);
        return { ...files, posterKind: 'frame' };
      } catch {
        /* fall through to placeholder */
      }
    }
  }
  const files = await writeDerivatives(sharp(placeholderSvg(width, height)), id);
  return { ...files, posterKind: 'placeholder' };
}

async function removeDerivatives(id) {
  await Promise.all([
    fs.promises.rm(path.join(config.thumbnailDir, thumbName(id)), { force: true }),
    fs.promises.rm(path.join(config.thumbnailDir, previewName(id)), { force: true }),
  ]);
}

module.exports = { PROCESSOR_VERSION, processImage, processVideoPoster, removeDerivatives, thumbName, previewName, ffmpeg };
