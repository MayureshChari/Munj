'use strict';
const express = require('express');
const busboy = require('busboy');
const { db } = require('../database');
const faces = require('../faces');
const { toMedia } = require('./photos');

const router = express.Router();
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_WAITING = 8;
let queue = Promise.resolve();
let waiting = 0;

const ordered = db.prepare(`SELECT * FROM media WHERE status = 'ok' ORDER BY (time_source = 'mtime'), taken_ts, rel_path`);

/** The "selfie" file field, kept in memory only. */
function readSelfie(req) {
  return new Promise((resolve, reject) => {
    let bb;
    try {
      bb = busboy({ headers: req.headers, limits: { files: 1, fields: 0, fileSize: MAX_BYTES } });
    } catch {
      return reject(Object.assign(new Error('Send the selfie as a file upload.'), { status: 400 }));
    }
    let data = null;
    let tooBig = false;
    bb.on('file', (name, stream) => {
      const chunks = [];
      stream.on('data', (c) => chunks.push(c));
      stream.on('limit', () => { tooBig = true; });
      stream.on('end', () => { if (name === 'selfie') data = Buffer.concat(chunks); });
    });
    bb.on('error', () => reject(Object.assign(new Error('The upload was interrupted.'), { status: 400 })));
    bb.on('close', () => {
      if (tooBig) reject(Object.assign(new Error('That picture is too large.'), { status: 413 }));
      else if (!data?.length) reject(Object.assign(new Error('No selfie received.'), { status: 400 }));
      else resolve(data);
    });
    req.pipe(bb);
  });
}

// POST /api/match  (multipart "selfie") -> { matches: Media[], total, pending }
router.post('/match', async (req, res) => {
  if (waiting >= MAX_WAITING) return res.status(429).json({ message: 'Many people are searching right now. Please try again in a moment.' });
  waiting += 1;
  try {
    const selfie = await readSelfie(req);
    const job = queue.then(() => faces.findMatches(selfie)); // one search at a time
    queue = job.catch(() => {});
    const ids = await job;
    if (ids === null) return res.status(422).json({ message: 'We couldn’t see a face. Face the camera in good light and try again.' });
    const matches = ordered.all().filter((r) => ids.has(r.id)).map(toMedia);
    const total = db.prepare(`SELECT COUNT(*) AS n FROM media WHERE status = 'ok'`).get().n;
    res.set('Cache-Control', 'no-store');
    res.json({ matches, total, pending: faces.status().waiting });
  } catch (err) {
    console.warn('[match]', err.message);
    res.status(err.status || 500).json({ message: err.status ? err.message : 'Face search isn’t working right now. Please try again later.' });
  } finally {
    waiting -= 1;
  }
});

module.exports = router;
