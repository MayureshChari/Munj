'use strict';
/**
 * Media delivery. Visitors never send file paths: thumbnails are looked up by a
 * strict generated-name pattern, originals by an id that is resolved through
 * the database to a path that is re-checked to stay inside PHOTO_DIR.
 */
const express = require('express');
const fs = require('fs');
const path = require('path');
const config = require('../config');
const { stmts } = require('../database');
const router = express.Router();

const THUMB_RE = /^[a-f0-9]{20}(_preview)?\.webp$/;
const ID_RE = /^[a-f0-9]{20}$/;
const ROOT = path.resolve(config.photoDir) + path.sep;

const notFound = (res) => res.status(404).json({ message: 'Not found' });

function insideRoot(abs) {
  const r = path.resolve(abs);
  return r.startsWith(ROOT);
}

// Thumbnails / previews (immutable: a changed photo gets regenerated files, URL stays
// the same so keep the cache modest and rely on ETag revalidation).
router.get('/thumbnails/:name', (req, res) => {
  const { name } = req.params;
  if (!THUMB_RE.test(name)) return notFound(res);
  res.sendFile(name, {
    root: config.thumbnailDir,
    dotfiles: 'deny',
    maxAge: '1h',
    headers: { 'X-Content-Type-Options': 'nosniff' },
  }, (err) => {
    if (err && !res.headersSent) notFound(res);
  });
});

// Originals. Express's sendFile handles Range requests (video seeking) and ETag/304.
router.get('/original/:id', (req, res) => {
  const { id } = req.params;
  if (!ID_RE.test(id)) return notFound(res);
  const row = stmts.getById.get(id);
  if (!row) return notFound(res);
  const abs = path.join(config.photoDir, ...row.rel_path.split('/'));
  if (!insideRoot(abs)) return notFound(res);

  const asDownload = req.query.download === '1' || req.query.dl === '1';
  // Plain <video src> and <img> must stream inline; explicit downloads get attachment.
  const dest = req.get('sec-fetch-dest') || '';
  const inline = !asDownload && row.media_type === 'video' && (Boolean(req.headers.range) || dest === 'video');
  const safeName = row.filename.replace(/["\\\r\n]/g, '_');
  const disp = `${inline ? 'inline' : 'attachment'}; filename="${safeName.replace(/[^\x20-\x7e]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(row.filename)}`;

  res.set({
    'Content-Type': row.mime,
    'Content-Disposition': disp,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
  });
  res.sendFile(abs, { dotfiles: 'allow', acceptRanges: true, cacheControl: false, headers: {} }, (err) => {
    if (err && !res.headersSent) notFound(res);
  });
});

module.exports = router;
