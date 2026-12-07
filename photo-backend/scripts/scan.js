'use strict';
// Manual rescan from the command line: npm run scan
// If the server is running, asks it to scan (so only one scan runs). Otherwise scans directly.
const fs = require('fs');
const http = require('http');
const config = require('../src/config');

function readToken() {
  if (config.adminToken) return config.adminToken;
  try { return fs.readFileSync(config.adminTokenFile, 'utf8').trim(); } catch { return ''; }
}

function call(method, path) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: config.port, path, method, headers: { 'x-admin-token': readToken() }, timeout: 3000 }, (res) => {
      let d = '';
      res.on('data', (c) => (d += c));
      res.on('end', () => resolve({ status: res.statusCode, body: d }));
    });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.end();
  });
}

(async () => {
  let running = false;
  try { running = (await call('GET', '/api/health')).status === 200; } catch { /* not running */ }
  if (running) {
    const r = await call('POST', '/maintenance/scan');
    if (r.status !== 202) { console.error('Server refused the scan:', r.status, r.body); process.exit(1); }
    console.log('Scan started on the running server. Progress: see the server window or run  npm run status');
    return;
  }
  console.log('Server is not running; scanning directly...');
  const { scan } = require('../src/scanner');
  const s = await scan('cli');
  console.log(`Done: ${s.total} files, ${s.added} added, ${s.updated} updated, ${s.unchanged} unchanged, ${s.removed} removed, ${s.failed} failed.`);
  process.exit(s.status === 'done' ? 0 : 1);
})();
