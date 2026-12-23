'use strict';
const express = require('express');
const { stmts } = require('../database');
const router = express.Router();

const DEFAULT_LIMIT = 120;
const MAX_LIMIT = 300;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const bad = (res, message) => res.status(400).json({ message });

function validDate(s) {
  if (!DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Row -> the Media object from the frontend contract. URLs are backend-relative. */
function toMedia(r) {
  return {
    id: r.id,
    type: r.media_type,
    thumbUrl: `/media/thumbnails/${r.thumb_file}`,
    previewUrl: `/media/thumbnails/${r.preview_file}`,
    originalUrl: `/media/original/${r.id}`,
    filename: r.filename,
    width: r.width,
    height: r.height,
    takenAt: r.time_source === 'mtime' ? null : r.taken_at, // never show a file/copy time
  };
}

// GET /api/photos?date=YYYY-MM-DD&hour=0-23&limit=120&cursor=120
router.get('/photos', (req, res) => {
  const q = req.query;
  for (const k of ['date', 'hour', 'limit', 'cursor']) {
    if (q[k] !== undefined && typeof q[k] !== 'string') return bad(res, `Invalid "${k}".`);
  }
  let date = null;
  let hour = null;
  let limit = DEFAULT_LIMIT;
  let offset = 0;

  if (q.date) {
    if (!validDate(q.date)) return bad(res, 'Invalid "date". Use YYYY-MM-DD.');
    date = q.date;
  }
  if (q.hour !== undefined && q.hour !== '') {
    if (!/^\d{1,2}$/.test(q.hour) || Number(q.hour) > 23) return bad(res, 'Invalid "hour". Use 0-23.');
    hour = Number(q.hour);
  }
  if (q.limit !== undefined && q.limit !== '') {
    if (!/^\d{1,4}$/.test(q.limit) || Number(q.limit) < 1) return bad(res, 'Invalid "limit".');
    limit = Math.min(MAX_LIMIT, Number(q.limit));
  }
  if (q.cursor !== undefined && q.cursor !== '') {
    if (!/^\d{1,9}$/.test(q.cursor)) return bad(res, 'Invalid "cursor".');
    offset = Number(q.cursor);
  }

  const filter = { date, hour };
  const total = stmts.countFiltered.get(filter).n;
  const rows = stmts.pageFiltered.all({ ...filter, limit, offset });
  const next = offset + rows.length;
  res.set('Cache-Control', 'no-cache');
  res.json({
    photos: rows.map(toMedia),
    total,
    nextCursor: rows.length === limit && next < total ? String(next) : null,
  });
});

module.exports = router;
module.exports.toMedia = toMedia;
