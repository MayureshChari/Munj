'use strict';
/**
 * SQLite database (better-sqlite3). Created automatically at DATABASE_PATH.
 * All queries are prepared statements.
 */
const Database = require('better-sqlite3');
const config = require('./config');

const db = new Database(config.databasePath);
db.pragma('journal_mode = WAL'); // readers are never blocked by the scanner
db.pragma('synchronous = NORMAL');
db.pragma('busy_timeout = 5000');
db.pragma('foreign_keys = ON');

const SCHEMA_VERSION = 1;

function migrate() {
  const version = db.pragma('user_version', { simple: true });
  if (version >= SCHEMA_VERSION) return;
  db.exec(`
    CREATE TABLE IF NOT EXISTS media (
      id              TEXT PRIMARY KEY,                -- stable id derived from the relative path
      rel_path        TEXT NOT NULL UNIQUE,            -- path inside PHOTO_DIR, forward slashes
      filename        TEXT NOT NULL,
      ext             TEXT NOT NULL,
      media_type      TEXT NOT NULL CHECK (media_type IN ('photo', 'video')),
      mime            TEXT NOT NULL,
      width           INTEGER,
      height          INTEGER,
      taken_at        TEXT NOT NULL,                   -- ISO 8601 in the venue time zone
      taken_ts        INTEGER NOT NULL,                -- epoch ms, used for sorting
      local_date      TEXT NOT NULL,                   -- YYYY-MM-DD at the venue
      local_hour      INTEGER NOT NULL,                -- 0-23 at the venue
      time_source     TEXT NOT NULL,                   -- exif | video | mtime
      timezone        TEXT NOT NULL,
      file_size       INTEGER NOT NULL,
      mtime_ms        INTEGER NOT NULL,
      thumb_file      TEXT,
      preview_file    TEXT,
      poster_kind     TEXT,                            -- photo | frame | placeholder
      processor       TEXT NOT NULL,
      status          TEXT NOT NULL DEFAULT 'ok' CHECK (status IN ('ok', 'error')),
      error           TEXT,
      created_at      TEXT NOT NULL,
      updated_at      TEXT NOT NULL,
      last_scan_id    INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_media_time     ON media (status, taken_ts, rel_path);
    CREATE INDEX IF NOT EXISTS idx_media_day_hour ON media (status, local_date, local_hour, taken_ts, rel_path);
    CREATE INDEX IF NOT EXISTS idx_media_scan     ON media (last_scan_id);

    CREATE TABLE IF NOT EXISTS scans (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      trigger     TEXT NOT NULL,
      started_at  TEXT NOT NULL,
      finished_at TEXT,
      status      TEXT NOT NULL,          -- running | done | failed
      seen        INTEGER NOT NULL DEFAULT 0,
      added       INTEGER NOT NULL DEFAULT 0,
      updated     INTEGER NOT NULL DEFAULT 0,
      unchanged   INTEGER NOT NULL DEFAULT 0,
      removed     INTEGER NOT NULL DEFAULT 0,
      failed      INTEGER NOT NULL DEFAULT 0,
      error       TEXT
    );
  `);
  db.pragma(`user_version = ${SCHEMA_VERSION}`);
}
migrate();

// A previous run may have been killed mid-scan.
db.prepare(`UPDATE scans SET status = 'failed', error = 'interrupted', finished_at = ? WHERE status = 'running'`).run(new Date().toISOString());

const MEDIA_COLS = `id, rel_path, filename, ext, media_type, mime, width, height, taken_at, taken_ts,
  local_date, local_hour, time_source, file_size, mtime_ms, thumb_file, preview_file, poster_kind, status`;

const FILTER = `status = 'ok'
  AND (@date IS NULL OR local_date = @date)
  AND (@hour IS NULL OR (local_hour = @hour AND time_source <> 'mtime'))`;

const stmts = {
  getByPath: db.prepare(`SELECT * FROM media WHERE rel_path = ?`),
  getById: db.prepare(`SELECT ${MEDIA_COLS} FROM media WHERE id = ? AND status = 'ok'`),
  upsert: db.prepare(`
    INSERT INTO media (id, rel_path, filename, ext, media_type, mime, width, height, taken_at, taken_ts,
      local_date, local_hour, time_source, timezone, file_size, mtime_ms, thumb_file, preview_file, poster_kind,
      processor, status, error, created_at, updated_at, last_scan_id)
    VALUES (@id, @rel_path, @filename, @ext, @media_type, @mime, @width, @height, @taken_at, @taken_ts,
      @local_date, @local_hour, @time_source, @timezone, @file_size, @mtime_ms, @thumb_file, @preview_file, @poster_kind,
      @processor, @status, @error, @now, @now, @scan_id)
    ON CONFLICT (rel_path) DO UPDATE SET
      filename = excluded.filename, ext = excluded.ext, media_type = excluded.media_type, mime = excluded.mime,
      width = excluded.width, height = excluded.height, taken_at = excluded.taken_at, taken_ts = excluded.taken_ts,
      local_date = excluded.local_date, local_hour = excluded.local_hour, time_source = excluded.time_source,
      timezone = excluded.timezone, file_size = excluded.file_size, mtime_ms = excluded.mtime_ms,
      thumb_file = excluded.thumb_file, preview_file = excluded.preview_file, poster_kind = excluded.poster_kind,
      processor = excluded.processor, status = excluded.status, error = excluded.error,
      updated_at = excluded.updated_at, last_scan_id = excluded.last_scan_id
  `),
  touch: db.prepare(`UPDATE media SET last_scan_id = ? WHERE id = ?`),
  stale: db.prepare(`SELECT id, rel_path FROM media WHERE last_scan_id <> ?`),
  deleteById: db.prepare(`DELETE FROM media WHERE id = ?`),
  allDerivatives: db.prepare(`SELECT thumb_file, preview_file FROM media`),

  countFiltered: db.prepare(`SELECT COUNT(*) AS n FROM media WHERE ${FILTER}`),
  pageFiltered: db.prepare(`SELECT ${MEDIA_COLS} FROM media WHERE ${FILTER} ORDER BY (time_source = 'mtime'), taken_ts ASC, rel_path ASC LIMIT @limit OFFSET @offset`),
  timeline: db.prepare(`SELECT local_date AS date, CASE WHEN time_source = 'mtime' THEN NULL ELSE local_hour END AS hour, COUNT(*) AS n
    FROM media WHERE status = 'ok' GROUP BY 1, 2 ORDER BY 1, 2`),
  totals: db.prepare(`SELECT
      SUM(status = 'ok') AS ok, SUM(status = 'error') AS errors,
      SUM(status = 'ok' AND media_type = 'photo') AS photos, SUM(status = 'ok' AND media_type = 'video') AS videos
    FROM media`),
  errors: db.prepare(`SELECT rel_path, error, updated_at FROM media WHERE status = 'error' ORDER BY rel_path LIMIT 50`),

  scanStart: db.prepare(`INSERT INTO scans (trigger, started_at, status) VALUES (?, ?, 'running')`),
  scanFinish: db.prepare(`UPDATE scans SET finished_at = @finished_at, status = @status, seen = @seen, added = @added,
    updated = @updated, unchanged = @unchanged, removed = @removed, failed = @failed, error = @error WHERE id = @id`),
  lastScan: db.prepare(`SELECT * FROM scans ORDER BY id DESC LIMIT 1`),
};

const touchMany = db.transaction((scanId, ids) => {
  for (const id of ids) stmts.touch.run(scanId, id);
});

module.exports = { db, stmts, touchMany };
