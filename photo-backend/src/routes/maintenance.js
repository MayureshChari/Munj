'use strict';
/**
 * Protected local maintenance endpoints (no UI, not part of the public API).
 * Allowed only when ALL of these hold:
 *   1. the connection comes from this laptop (loopback address),
 *   2. the request did not arrive through a proxy / Cloudflare Tunnel
 *      (no X-Forwarded-For / CF-* headers),
 *   3. the correct token is sent in the "x-admin-token" header.
 * The token is ADMIN_TOKEN from .env, or auto-generated into data/.admin-token.
 */
const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const config = require('../config');
const { stmts } = require('../database');
const { scan, scanStatus } = require('../scanner');
const router = express.Router();

function loadToken() {
  if (config.adminToken) return config.adminToken;
  try {
    const t = fs.readFileSync(config.adminTokenFile, 'utf8').trim();
    if (t.length >= 16) return t;
  } catch { /* create below */ }
  const t = crypto.randomBytes(24).toString('hex');
  fs.writeFileSync(config.adminTokenFile, t, { mode: 0o600 });
  return t;
}
const TOKEN = loadToken();

const isLoopback = (a) => a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
const viaProxy = (req) => Object.keys(req.headers).some((h) => h === 'x-forwarded-for' || h === 'forwarded' || h.startsWith('cf-'));

function same(a, b) {
  const x = crypto.createHash('sha256').update(String(a)).digest();
  const y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
}

router.use((req, res, next) => {
  if (!isLoopback(req.socket.remoteAddress) || viaProxy(req)) return res.status(404).json({ message: 'Not found' });
  if (!same(req.get('x-admin-token') || '', TOKEN)) return res.status(401).json({ message: 'Missing or wrong admin token.' });
  next();
});

// POST /maintenance/scan -> starts a scan (or joins the running one); returns immediately.
router.post('/scan', (req, res) => {
  const already = scanStatus().running;
  scan('manual').catch(() => {});
  res.status(202).json({ started: !already, alreadyRunning: already });
});

// GET /maintenance/status -> counts, scan progress, last scan, files that failed.
router.get('/status', (req, res) => {
  const t = stmts.totals.get();
  res.json({
    media: { total: t.ok || 0, photos: t.photos || 0, videos: t.videos || 0, failed: t.errors || 0 },
    scan: scanStatus(),
    faces: require('../faces').status(),
    failedFiles: stmts.errors.all(),
    timezone: config.timezone,
  });
});

module.exports = router;
module.exports.adminToken = TOKEN;
