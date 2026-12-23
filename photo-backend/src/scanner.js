'use strict';
/**
 * Folder scanner: discovers photos/videos under PHOTO_DIR (including nested
 * folders), processes new or changed files, and removes deleted ones.
 *
 * - Unchanged files (same size + modified time + settings) are skipped.
 * - Only one scan runs at a time; extra requests join the running scan.
 * - Work is async and yields between files, so the API stays responsive.
 * - A broken file is recorded as an error and never crashes the scan.
 * - If any folder cannot be read, nothing is deleted from the database.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('./config');
const { stmts, touchMany } = require('./database');
const { typeOf, readExifTime, readVideoMeta } = require('./utils/metadata');
const { formatInTz, wallToEpoch, partsInTz } = require('./utils/time');
const faces = require('./faces');
const { PROCESSOR_VERSION, processImage, processVideoPoster, removeDerivatives, thumbName, previewName } = require('./imageProcessor');

const SKIP_NAMES = new Set(['thumbs.db', 'desktop.ini', '.ds_store']);
const yieldToEventLoop = () => new Promise((r) => setImmediate(r));

/** Stable, URL-safe id for a file, derived from its path inside PHOTO_DIR. */
const idFor = (relPath) => crypto.createHash('sha1').update(relPath).digest('hex').slice(0, 20);

const state = {
  running: false,
  promise: null,
  current: null, // progress of the running scan
  last: null, // summary of the last finished scan
};

/** Recursively list supported files. Skips hidden entries and symbolic links. */
async function walk(rootDir, problems) {
  const files = [];
  const stack = [''];
  while (stack.length) {
    const relDir = stack.pop();
    let dir;
    try {
      dir = await fs.promises.opendir(path.join(rootDir, relDir));
    } catch (err) {
      problems.push(`${relDir || '.'}: ${err.code || err.message}`);
      continue;
    }
    for await (const entry of dir) {
      const name = entry.name;
      if (name.startsWith('.') || name.startsWith('~$') || SKIP_NAMES.has(name.toLowerCase())) continue;
      if (entry.isSymbolicLink()) continue; // never follow links out of the photo folder
      const rel = relDir ? `${relDir}/${name}` : name;
      if (entry.isDirectory()) stack.push(rel);
      else if (entry.isFile() && typeOf(path.extname(name))) files.push(rel);
    }
  }
  return files;
}

async function derivativesExist(row) {
  if (!row.thumb_file || !row.preview_file) return false;
  try {
    await Promise.all([
      fs.promises.access(path.join(config.thumbnailDir, row.thumb_file)),
      fs.promises.access(path.join(config.thumbnailDir, row.preview_file)),
    ]);
    return true;
  } catch {
    return false;
  }
}

// Changing the date rules re-reads every file on the next scan.
const PROCESSOR = `${PROCESSOR_VERSION}-t2-${config.eventDate || 'own'}`;

/** Stored time fields. With EVENT_DATE set, the day is the event day and the clock time is the camera's. */
function timeFields(epochMs) {
  let ts = epochMs;
  if (config.eventDate) {
    const p = partsInTz(epochMs, config.timezone);
    const [y, mo, d] = config.eventDate.split('-').map(Number);
    ts = wallToEpoch({ y, mo, d, h: p.h, mi: p.mi, s: p.s }, config.timezone);
  }
  const t = formatInTz(ts, config.timezone);
  return { taken_at: t.iso, taken_ts: ts, local_date: t.date, local_hour: t.hour };
}

async function isUnchanged(row, stat) {
  return (
    row &&
    row.file_size === stat.size &&
    row.mtime_ms === Math.floor(stat.mtimeMs) &&
    row.timezone === config.timezone &&
    row.processor === PROCESSOR &&
    (row.status === 'error' || (await derivativesExist(row)))
  );
}

/** Read metadata + build thumbnails for one file and store it. */
async function processFile(rel, stat, row, scanId, counters) {
  const id = idFor(rel);
  const abs = path.join(config.photoDir, ...rel.split('/'));
  const filename = path.basename(rel);
  const ext = path.extname(filename).toLowerCase();
  const kind = typeOf(ext);
  const mtimeMs = Math.floor(stat.mtimeMs);

  const base = {
    id,
    rel_path: rel,
    filename,
    ext,
    media_type: kind.type,
    mime: kind.mime,
    timezone: config.timezone,
    file_size: stat.size,
    mtime_ms: mtimeMs,
    processor: PROCESSOR,
    scan_id: scanId,
    now: new Date().toISOString(),
  };

  faces.forget(id);
  try {
    let takenMs = null;
    let source = 'mtime';
    let dims;
    if (kind.type === 'photo') {
      const exif = await readExifTime(abs, config.timezone);
      if (exif) {
        takenMs = exif.epochMs;
        source = 'exif';
      }
      const r = await processImage(abs, ext, id);
      dims = { width: r.width, height: r.height, thumb_file: r.thumbFile, preview_file: r.previewFile, poster_kind: 'photo' };
    } else {
      const meta = await readVideoMeta(abs);
      if (meta.createdMs) {
        takenMs = meta.createdMs;
        source = 'video';
      }
      const r = await processVideoPoster(abs, id, meta);
      dims = { width: meta.width, height: meta.height, thumb_file: r.thumbFile, preview_file: r.previewFile, poster_kind: r.posterKind };
    }
    if (takenMs === null) takenMs = mtimeMs; // fallback: file modification time
    stmts.upsert.run({
      ...base,
      ...dims,
      ...timeFields(takenMs),
      time_source: source,
      status: 'ok',
      error: null,
    });
    if (row) counters.updated += 1;
    else counters.added += 1;
  } catch (err) {
    counters.failed += 1;
    const msg = String(err && err.message ? err.message : err).slice(0, 300);
    console.warn(`[scan] could not process "${rel}": ${msg}`);
    await removeDerivatives(id).catch(() => {});
    stmts.upsert.run({
      ...base,
      width: null,
      height: null,
      ...timeFields(mtimeMs),
      time_source: 'mtime',
      thumb_file: null,
      preview_file: null,
      poster_kind: null,
      status: 'error',
      error: msg,
    });
  }
}

/** Delete thumbnails that no database row refers to (e.g. after a crash). */
async function cleanOrphanThumbnails() {
  const keep = new Set();
  for (const r of stmts.allDerivatives.all()) {
    if (r.thumb_file) keep.add(r.thumb_file);
    if (r.preview_file) keep.add(r.preview_file);
  }
  let removed = 0;
  let entries = [];
  try {
    entries = await fs.promises.readdir(config.thumbnailDir);
  } catch {
    return 0;
  }
  for (const name of entries) {
    // Only touch files this program creates.
    if (!/^[a-f0-9]{20}(_preview)?\.webp(\..+\.tmp)?$/.test(name)) continue;
    if (keep.has(name)) continue;
    await fs.promises.rm(path.join(config.thumbnailDir, name), { force: true });
    removed += 1;
  }
  return removed;
}

async function runScan(trigger) {
  const startedAt = new Date().toISOString();
  const scanId = Number(stmts.scanStart.run(trigger, startedAt).lastInsertRowid);
  const c = { id: scanId, trigger, startedAt, seen: 0, total: 0, added: 0, updated: 0, unchanged: 0, removed: 0, failed: 0, problems: [] };
  state.current = c;
  let status = 'done';
  let error = null;

  try {
    await fs.promises.access(config.photoDir);
    const files = await walk(config.photoDir, c.problems);
    c.total = files.length;

    const unchangedIds = [];
    let next = 0;
    const worker = async () => {
      while (next < files.length) {
        const rel = files[next++];
        c.seen += 1;
        let stat;
        try {
          stat = await fs.promises.stat(path.join(config.photoDir, ...rel.split('/')));
        } catch {
          continue; // vanished during the scan; handled by the next scan
        }
        const row = stmts.getByPath.get(rel);
        if (await isUnchanged(row, stat)) {
          unchangedIds.push(row.id);
          c.unchanged += 1;
        } else {
          await processFile(rel, stat, row, scanId, c);
        }
        if (c.seen % 25 === 0) await yieldToEventLoop();
      }
    };
    await Promise.all(Array.from({ length: config.scanConcurrency }, worker));
    touchMany(scanId, unchangedIds);

    if (c.problems.length) {
      // Do not delete anything if part of the folder could not be read
      // (e.g. an unplugged drive or a permissions problem).
      console.warn(`[scan] ${c.problems.length} folder(s) unreadable; skipping deletions:`, c.problems.slice(0, 5));
    } else {
      for (const row of stmts.stale.all(scanId)) {
        await removeDerivatives(row.id).catch(() => {});
        faces.forget(row.id);
        stmts.deleteById.run(row.id);
        c.removed += 1;
      }
      await cleanOrphanThumbnails();
    }
  } catch (err) {
    status = 'failed';
    error = String(err && err.message ? err.message : err);
    console.error('[scan] failed:', error);
  }

  const finishedAt = new Date().toISOString();
  stmts.scanFinish.run({
    id: scanId,
    finished_at: finishedAt,
    status,
    seen: c.seen,
    added: c.added,
    updated: c.updated,
    unchanged: c.unchanged,
    removed: c.removed,
    failed: c.failed,
    error: error || (c.problems.length ? `Unreadable folders: ${c.problems.slice(0, 5).join('; ')}` : null),
  });
  const summary = { ...c, finishedAt, status, error, durationMs: Date.parse(finishedAt) - Date.parse(startedAt) };
  console.log(
    `[scan] ${status} (${trigger}) in ${(summary.durationMs / 1000).toFixed(1)}s: ` +
      `${c.total} files, ${c.added} added, ${c.updated} updated, ${c.unchanged} unchanged, ${c.removed} removed, ${c.failed} failed`
  );
  faces.indexPending().catch((e) => console.error('[faces]', e.message));
  return summary;
}

/** Start a scan, or join the one already running. Resolves with the summary. */
function scan(trigger = 'manual') {
  if (state.running) return state.promise;
  state.running = true;
  state.promise = runScan(trigger).finally(() => {
    state.running = false;
    state.last = state.current;
    state.current = null;
  }).then((summary) => {
    state.last = summary;
    return summary;
  });
  return state.promise;
}

function scanStatus() {
  return {
    running: state.running,
    current: state.current && { ...state.current, problems: state.current.problems.slice(0, 20) },
    lastScan: state.last || stmts.lastScan.get() || null,
  };
}

module.exports = { scan, scanStatus, idFor, thumbName, previewName };
