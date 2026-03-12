#!/usr/bin/env python3
"""
OpenFang Custom UI Proxy — Python version
────────────────────────────────────────────────────────────────
Listens on :4200  (original OpenFang port, now our "front door")
Serves    our purple clone UI for /  /dashboard  /css/ /js/ /assets/
Proxies   /api/*  /favicon.ico  /logo.png  → OpenFang at :4201
────────────────────────────────────────────────────────────────
Usage:  python3 proxy.py
"""

import os
import sys
import mimetypes
import urllib.request
import urllib.error
from http.server import HTTPServer, BaseHTTPRequestHandler

UI_DIR        = os.path.dirname(os.path.abspath(__file__))
PROXY_PORT    = 4200
OPENFANG_PORT = 4201
OPENFANG_BASE = f"http://127.0.0.1:{OPENFANG_PORT}"

PROXY_PREFIXES = ('/api/', '/favicon.ico', '/logo.png', '/ws')

def should_proxy(path):
    for prefix in PROXY_PREFIXES:
        if path == prefix or path.startswith(prefix):
            return True
    return False

class ProxyHandler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass  # quiet logs — remove to debug

    # ── Proxy upstream ──────────────────────────────────────────
    def proxy(self):
        url = OPENFANG_BASE + self.path
        body = None
        length = int(self.headers.get('Content-Length', 0) or 0)
        if length:
            body = self.rfile.read(length)

        req = urllib.request.Request(
            url,
            data=body,
            method=self.command,
            headers={k: v for k, v in self.headers.items()
                     if k.lower() not in ('host', 'connection')},
        )
        try:
            with urllib.request.urlopen(req) as resp:
                self.send_response(resp.status)
                for k, v in resp.headers.items():
                    if k.lower() in ('transfer-encoding',):
                        continue
                    self.send_header(k, v)
                self.send_header('Access-Control-Allow-Origin', '*')
                self.end_headers()
                self.wfile.write(resp.read())
        except urllib.error.HTTPError as e:
            self.send_response(e.code)
            self.end_headers()
            self.wfile.write(e.read())
        except Exception as e:
            self.send_response(502)
            self.end_headers()
            self.wfile.write(f"Proxy error: {e}".encode())

    # ── Serve local file ────────────────────────────────────────
    def serve_file(self, filepath):
        try:
            with open(filepath, 'rb') as f:
                data = f.read()
            mime, _ = mimetypes.guess_type(filepath)
            mime = mime or 'application/octet-stream'
            self.send_response(200)
            self.send_header('Content-Type', mime)
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        except FileNotFoundError:
            self.send_response(404)
            self.end_headers()
            self.wfile.write(b'Not found')

    # ── Route ───────────────────────────────────────────────────
    def route(self):
        path = self.path.split('?')[0]

        if should_proxy(path):
            return self.proxy()

        # Dashboard
        if path in ('/dashboard', '/dashboard.html'):
            return self.serve_file(os.path.join(UI_DIR, 'dashboard.html'))

        # Static assets
        if path.startswith(('/css/', '/js/', '/assets/')):
            full = os.path.realpath(os.path.join(UI_DIR, path.lstrip('/')))
            if not full.startswith(UI_DIR):          # path traversal guard
                self.send_response(403); self.end_headers(); return
            return self.serve_file(full)

        # Everything else → landing page
        self.serve_file(os.path.join(UI_DIR, 'index.html'))

    def do_GET(self):    self.route()
    def do_POST(self):   self.route()
    def do_PUT(self):    self.route()
    def do_DELETE(self): self.route()
    def do_PATCH(self):  self.route()
    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,PATCH,OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
        self.end_headers()


if __name__ == '__main__':
    server = HTTPServer(('127.0.0.1', PROXY_PORT), ProxyHandler)
    print(f"""
╔══════════════════════════════════════════════════════╗
║       OpenFang Custom UI Proxy — RUNNING 🟣          ║
╠══════════════════════════════════════════════════════╣
║  Custom UI:    http://127.0.0.1:{PROXY_PORT}               ║
║  Dashboard:    http://127.0.0.1:{PROXY_PORT}/dashboard      ║
║  API Proxy:    /api/* → :4201 (OpenFang daemon)      ║
╚══════════════════════════════════════════════════════╝
Press Ctrl+C to stop.
""")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nProxy stopped.")
