/**
 * OpenFang Custom UI Proxy
 * ─────────────────────────────────────────────────────────────
 * Listens on port 4200 (what OpenFang originally used).
 * • Serves our custom purple clone UI for the root "/"
 * • Proxies /api/*, /favicon.ico, /logo.png → OpenFang at 4201
 * • Proxies WebSocket connections → OpenFang at 4201
 * ─────────────────────────────────────────────────────────────
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const net = require('net');

const OPENFANG_PORT = 4201;      // real daemon
const PROXY_PORT    = 4200;      // our public UI port
const UI_DIR        = __dirname; // this file lives in openfangClone/

// ---- MIME types ----
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css':  'text/css',
  '.js':   'application/javascript',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.svg':  'image/svg+xml',
  '.ico':  'image/x-icon',
  '.woff2':'font/woff2',
  '.json': 'application/json',
};

function serveFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME[ext] || 'application/octet-stream';
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': mime });
    res.end(data);
  });
}

function proxyRequest(req, res, targetPath) {
  const options = {
    hostname: '127.0.0.1',
    port: OPENFANG_PORT,
    path: targetPath || req.url,
    method: req.method,
    headers: { ...req.headers, host: `127.0.0.1:${OPENFANG_PORT}` },
  };

  const proxy = http.request(options, (proxyRes) => {
    // Forward CORS headers so our UI JS can call the API
    const headers = {
      ...proxyRes.headers,
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    };
    res.writeHead(proxyRes.statusCode, headers);
    proxyRes.pipe(res, { end: true });
  });

  proxy.on('error', (err) => {
    console.error('[proxy] upstream error:', err.message);
    res.writeHead(502);
    res.end(JSON.stringify({ error: 'OpenFang daemon unreachable', detail: err.message }));
  });

  req.pipe(proxy, { end: true });
}

// ---- HTTP Server ----
const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0]; // strip query string for routing

  // ── Proxy everything that OpenFang owns ──
  if (
    url.startsWith('/api/') ||
    url.startsWith('/ws')   ||
    url === '/favicon.ico'  ||
    url === '/logo.png'
  ) {
    return proxyRequest(req, res);
  }

  // ── Serve dashboard.html for /dashboard ──
  if (url === '/dashboard' || url === '/dashboard.html') {
    return serveFile(res, path.join(UI_DIR, 'dashboard.html'));
  }

  // ── Serve static assets (css/, js/, assets/) ──
  if (url.startsWith('/css/') || url.startsWith('/js/') || url.startsWith('/assets/')) {
    const filePath = path.join(UI_DIR, url);
    // Security: make sure we stay inside UI_DIR
    if (!filePath.startsWith(UI_DIR)) {
      res.writeHead(403); res.end('Forbidden'); return;
    }
    return serveFile(res, filePath);
  }

  // ── Everything else → our custom index.html ──
  serveFile(res, path.join(UI_DIR, 'index.html'));
});

// ---- WebSocket upgrade proxy ----
server.on('upgrade', (req, socket, head) => {
  const target = net.createConnection({ host: '127.0.0.1', port: OPENFANG_PORT }, () => {
    target.write(
      `${req.method} ${req.url} HTTP/1.1\r\n` +
      `Host: 127.0.0.1:${OPENFANG_PORT}\r\n` +
      Object.entries(req.headers)
        .filter(([k]) => k !== 'host')
        .map(([k, v]) => `${k}: ${v}`)
        .join('\r\n') +
      '\r\n\r\n'
    );
    if (head && head.length) target.write(head);
  });
  target.pipe(socket);
  socket.pipe(target);
  target.on('error', (e) => { console.error('[ws proxy] error:', e.message); socket.destroy(); });
  socket.on('error', () => target.destroy());
});

server.listen(PROXY_PORT, '127.0.0.1', () => {
  console.log(`
╔══════════════════════════════════════════════════════╗
║          OpenFang Custom UI Proxy — RUNNING          ║
╠══════════════════════════════════════════════════════╣
║  Custom UI:    http://127.0.0.1:${PROXY_PORT}               ║
║  Dashboard:    http://127.0.0.1:${PROXY_PORT}/dashboard      ║
║  → Proxying:   /api/* and /ws → :${OPENFANG_PORT}            ║
╚══════════════════════════════════════════════════════╝
`);
});
