'use strict';
const express = require('express');
const cors = require('cors');
const config = require('./src/config');
require('./src/database');
const { scan } = require('./src/scanner');
const maintenance = require('./src/routes/maintenance');
const { ffmpeg } = require('./src/imageProcessor');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', false);

// CORS: only the configured website origins may call the API from a browser.
const allowed = new Set(config.siteOrigins);
app.use(cors({
  origin(origin, cb) {
    if (!origin || allowed.has(origin)) return cb(null, true); // no Origin = same-origin / curl
    return cb(null, false);
  },
  methods: ['GET', 'HEAD', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Range', 'x-admin-token'],
  exposedHeaders: ['Content-Length', 'Content-Range', 'Accept-Ranges', 'Content-Disposition'],
  maxAge: 600,
}));

// Reject disallowed browser origins outright (CORS alone only hides the response).
app.use((req, res, next) => {
  const o = req.headers.origin;
  if (o && !allowed.has(o)) return res.status(403).json({ message: 'Origin not allowed.' });
  next();
});

app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Cross-Origin-Resource-Policy', 'cross-origin'); // site on another origin loads media
  next();
});

app.use('/api', require('./src/routes/health'));
app.use('/api', require('./src/routes/timeline'));
app.use('/api', require('./src/routes/photos'));
// Face recognition is NOT part of this phase.
app.all('/api/match', (req, res) => res.status(501).json({ message: 'Face search is coming soon.' }));
app.use('/media', require('./src/routes/media'));
app.use('/maintenance', maintenance);

app.use((req, res) => res.status(404).json({ message: 'Not found' }));
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  console.error('[error]', err && err.message);
  if (res.headersSent) return;
  res.status(500).json({ message: 'Server error' });
});

const server = app.listen(config.port, config.host, () => {
  console.log(`\nFrames photo backend running at http://${config.host === '127.0.0.1' ? 'localhost' : config.host}:${config.port}`);
  console.log(`  Photos folder : ${config.photoDir}`);
  console.log(`  Database      : ${config.databasePath}`);
  console.log(`  Time zone     : ${config.timezone}`);
  console.log(`  Allowed sites : ${config.siteOrigins.join(', ')}`);
  console.log(`  Video posters : ${ffmpeg() ? 'ffmpeg frames' : 'placeholder (install ffmpeg for real frames)'}`);
  console.log(`  Admin token   : ${config.adminToken ? '(from .env)' : config.adminTokenFile}\n`);
  if (config.scanOnStartup) scan('startup').catch(() => {});
  if (config.scanIntervalMinutes > 0) {
    setInterval(() => scan('interval').catch(() => {}), config.scanIntervalMinutes * 60000).unref();
  }
});
server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${config.port} is already in use. Change PORT in .env.` : e.message);
  process.exit(1);
});
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => server.close(() => process.exit(0)));
