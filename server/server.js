// KURSSTURZ: Spielserver ohne Abhängigkeiten.
// Liefert die Spieldateien aus und verteilt im Mehrspieler die Zustände der Spieler.
// Start: node server/server.js   (Port über die Umgebungsvariable PORT änderbar)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 8080;
const MAX_FRAME = 16 * 1024;
const MAX_PER_ROOM = 8;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg',
};
// Nur diese Pfade gehen raus. Alles andere im Ordner bleibt privat.
const PUBLIC = [/^\/index\.html$/, /^\/src\//, /^\/vendor\//, /^\/css\//, /^\/fonts\//, /^\/stimmen\//, /^\/musik\//];

const server = http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  if (p === '/') p = '/index.html';
  if (p === '/favicon.ico') { res.writeHead(204).end(); return; }
  if (p === '/raeume') { res.writeHead(200, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' }).end(JSON.stringify([...rooms].map(([n, r]) => [n, r.size]))); return; }
  const file = path.normalize(path.join(ROOT, p));
  if (!file.startsWith(ROOT + path.sep) || !PUBLIC.some((r) => r.test(p))) { res.writeHead(404).end('Nicht gefunden'); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404).end('Nicht gefunden'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

// ---- WebSocket (RFC 6455, nur was wir brauchen) ----------------------------
const rooms = new Map(); // Name -> Map(peerId -> Client)
let nextId = 1;

class Client {
  constructor(sock) {
    this.sock = sock; this.id = 'p' + (nextId++).toString(36) + crypto.randomBytes(3).toString('hex');
    this.room = null; this.state = {}; this.buf = Buffer.alloc(0); this.frag = null; this.alive = true;
    this.budget = 120; this.last = Date.now();
    sock.setNoDelay(true);
    sock.on('data', (d) => this.onData(d));
    sock.on('close', () => this.close());
    sock.on('error', () => this.close());
  }
  send(obj) { this.sendRaw(JSON.stringify(obj)); }
  sendRaw(str) {
    if (this.sock.destroyed || this.sock.writableLength > 512 * 1024) return;
    const data = Buffer.from(str);
    let head;
    if (data.length < 126) head = Buffer.from([0x81, data.length]);
    else if (data.length < 65536) { head = Buffer.alloc(4); head[0] = 0x81; head[1] = 126; head.writeUInt16BE(data.length, 2); }
    else { head = Buffer.alloc(10); head[0] = 0x81; head[1] = 127; head.writeBigUInt64BE(BigInt(data.length), 2); }
    this.sock.write(Buffer.concat([head, data]));
  }
  control(op, payload = Buffer.alloc(0)) { if (!this.sock.destroyed) this.sock.write(Buffer.concat([Buffer.from([0x80 | op, payload.length]), payload])); }
  onData(d) {
    this.buf = Buffer.concat([this.buf, d]);
    for (;;) {
      if (this.buf.length < 2) return;
      const b0 = this.buf[0], b1 = this.buf[1];
      const fin = b0 & 0x80, op = b0 & 0x0f, masked = b1 & 0x80;
      let len = b1 & 0x7f, off = 2;
      if (len === 126) { if (this.buf.length < 4) return; len = this.buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { this.sock.destroy(); return; }
      if (len > MAX_FRAME || !masked) { this.sock.destroy(); return; }
      if (this.buf.length < off + 4 + len) return;
      const mask = this.buf.subarray(off, off + 4); off += 4;
      const data = Buffer.from(this.buf.subarray(off, off + len));
      for (let i = 0; i < len; i++) data[i] ^= mask[i & 3];
      this.buf = this.buf.subarray(off + len);
      if (op === 8) { this.control(8); this.sock.end(); return; }
      if (op === 9) { this.control(10, data.subarray(0, 125)); continue; }
      if (op === 10) { this.alive = true; continue; }
      if (op === 1 || op === 0) {
        this.frag = this.frag ? Buffer.concat([this.frag, data]) : data;
        if (this.frag.length > MAX_FRAME) { this.sock.destroy(); return; }
        if (fin) { const s = this.frag.toString('utf8'); this.frag = null; this.message(s); }
      }
    }
  }
  message(s) {
    // Einfaches Mengenlimit, damit ein einzelner Client den Raum nicht flutet.
    const now = Date.now();
    this.budget = Math.min(120, this.budget + (now - this.last) * 0.06); this.last = now;
    if (this.budget < 1) return;
    this.budget--;
    let m; try { m = JSON.parse(s); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'join') this.join(String(m.room || 'lobby').toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 40) || 'lobby');
    else if (m.t === 'leave') this.leave();
    else if (m.t === 'p' && this.room && m.d && typeof m.d === 'object') { this.state = m.d; this.broadcast({ t: 'p', id: this.id, d: m.d }); }
    else if (m.t === 'ping') this.send({ t: 'pong', c: m.c });
  }
  join(name) {
    this.leave();
    let r = rooms.get(name);
    if (!r) rooms.set(name, r = new Map());
    if (r.size >= MAX_PER_ROOM) { this.send({ t: 'full', room: name }); return; }
    this.room = name; this.state = {};
    this.send({ t: 'welcome', id: this.id, room: name, peers: [...r.values()].map((c) => ({ id: c.id, d: c.state })) });
    r.set(this.id, this);
    this.broadcast({ t: 'join', id: this.id });
  }
  leave() {
    const r = this.room && rooms.get(this.room);
    if (r) { r.delete(this.id); this.broadcast({ t: 'left', id: this.id }); if (!r.size) rooms.delete(this.room); }
    this.room = null;
  }
  broadcast(obj) {
    const r = rooms.get(this.room); if (!r) return;
    const s = JSON.stringify(obj);
    for (const c of r.values()) if (c !== this) c.sendRaw(s);
  }
  close() { if (this.closed) return; this.closed = true; this.leave(); clients.delete(this); }
}
const clients = new Set();

server.on('upgrade', (req, sock) => {
  const key = req.headers['sec-websocket-key'];
  if (!key || !/^\/ws$/.test(new URL(req.url, 'http://x').pathname)) { sock.destroy(); return; }
  const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  clients.add(new Client(sock));
});

setInterval(() => {
  for (const c of clients) {
    if (!c.alive) { c.sock.destroy(); continue; }
    c.alive = false; c.control(9);
  }
}, 15000).unref();

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') console.error(`Port ${PORT} ist belegt. Anderen Port nehmen, zum Beispiel: PORT=8090 npm start`);
  else console.error(e);
  process.exit(1);
});
server.listen(PORT, () => {
  console.log('\n  KURSSTURZ läuft.\n');
  console.log(`  Auf diesem Rechner:  http://localhost:${PORT}`);
  for (const list of Object.values(os.networkInterfaces())) for (const n of list || [])
    if (n.family === 'IPv4' && !n.internal) console.log(`  Im selben WLAN:      http://${n.address}:${PORT}`);
  console.log('\n  Beenden mit Strg+C\n');
});
