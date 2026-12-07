'use strict';
// npm run status -> prints counts and scan state from the running server.
const fs = require('fs');
const http = require('http');
const config = require('../src/config');
let token = config.adminToken;
if (!token) { try { token = fs.readFileSync(config.adminTokenFile, 'utf8').trim(); } catch { token = ''; } }
http.get({ host: '127.0.0.1', port: config.port, path: '/maintenance/status', headers: { 'x-admin-token': token }, timeout: 3000 }, (res) => {
  let d = '';
  res.on('data', (c) => (d += c));
  res.on('end', () => { try { console.log(JSON.stringify(JSON.parse(d), null, 2)); } catch { console.log(res.statusCode, d); } });
}).on('error', () => { console.error('Backend is not running. Start it with: npm start'); process.exit(1); });
