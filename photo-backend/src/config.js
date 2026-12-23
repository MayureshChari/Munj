'use strict';
/**
 * Central backend configuration, read from environment variables (.env).
 * Every value has a safe default for local development.
 */
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');

// Load photo-backend/.env no matter which folder the server is started from.
require('dotenv').config({ path: path.join(ROOT, '.env') });

const env = process.env;

const str = (v, fallback) => (v === undefined || String(v).trim() === '' ? fallback : String(v).trim());
const int = (v, fallback, min, max) => {
  const n = Number.parseInt(str(v, ''), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};
const bool = (v, fallback) => {
  const s = str(v, '').toLowerCase();
  if (!s) return fallback;
  return ['1', 'true', 'yes', 'on'].includes(s);
};
/** Relative paths in .env are resolved against the photo-backend folder. */
const dir = (v, fallback) => path.resolve(ROOT, str(v, fallback));

function validTimeZone(tz) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(0);
    return true;
  } catch {
    return false;
  }
}

const timezone = str(env.PHOTO_TIMEZONE, 'Asia/Kolkata');
if (!validTimeZone(timezone)) {
  throw new Error(`PHOTO_TIMEZONE "${timezone}" is not a valid IANA time zone (example: Asia/Kolkata).`);
}

const origins = str(env.SITE_ORIGIN, 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

// All photos are listed under this day (the clock time still comes from the camera).
// Set EVENT_DATE=off to group by each photo's own date instead.
const rawEventDate = str(env.EVENT_DATE, '2026-12-25');
const eventDate = rawEventDate.toLowerCase() === 'off' ? null : rawEventDate;
if (eventDate && !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) throw new Error('EVENT_DATE must be YYYY-MM-DD or "off".');

const config = {
  eventDate,
  modelDir: dir(env.MODEL_DIR, './models'),
  // Cosine similarity needed to call two faces the same person. Higher = stricter.
  faceThreshold: Math.min(0.9, Math.max(0.2, Number(str(env.FACE_MATCH_THRESHOLD, '0.38')) || 0.38)),
  root: ROOT,
  port: int(env.PORT, 4000, 1, 65535),
  // 127.0.0.1 = only this laptop (and Cloudflare Tunnel running on it) can connect.
  host: str(env.HOST, '127.0.0.1'),
  photoDir: dir(env.PHOTO_DIR, './photos'),
  thumbnailDir: dir(env.THUMBNAIL_DIR, './thumbnails'),
  databasePath: dir(env.DATABASE_PATH, './data/gallery.db'),
  siteOrigins: origins,
  timezone,
  thumbSize: int(env.THUMB_SIZE, 480, 120, 2000), // shortest side of grid thumbnails
  previewSize: int(env.PREVIEW_SIZE, 1920, 400, 4000), // longest side of viewer previews
  scanOnStartup: bool(env.SCAN_ON_STARTUP, true),
  scanIntervalMinutes: int(env.SCAN_INTERVAL_MINUTES, 15, 0, 24 * 60), // 0 = off
  scanConcurrency: int(env.SCAN_CONCURRENCY, 2, 1, 8),
  ffmpegPath: str(env.FFMPEG_PATH, 'auto'), // "auto", "off", or a full path to ffmpeg.exe
  adminToken: str(env.ADMIN_TOKEN, ''),
  adminTokenFile: path.join(path.dirname(dir(env.DATABASE_PATH, './data/gallery.db')), '.admin-token'),
};

for (const d of [config.photoDir, config.thumbnailDir, path.dirname(config.databasePath)]) {
  fs.mkdirSync(d, { recursive: true });
}

module.exports = config;
