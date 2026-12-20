'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const { Room } = require('./public/room.js');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const ROOM_TTL = 6 * 60 * 60 * 1000; // leere/inaktive Räume nach 6 Stunden löschen

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/health') { res.end('ok'); return; }
  let file = path.normalize(path.join(PUBLIC, decodeURIComponent(url.pathname)));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
  if (url.pathname === '/' || !path.extname(file)) file = path.join(PUBLIC, 'index.html');
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('Nicht gefunden'); return; }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server, maxPayload: 8 * 1024 });
const rooms = new Map();   // code -> { room, conns: Map<memberId, {ws, token}>, lastActive }

const rid = (n) => crypto.randomBytes(n).toString('hex');

function newCode() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code;
  do {
    code = '';
    for (let i = 0; i < 4; i++) code += letters[crypto.randomInt(letters.length)];
  } while (rooms.has(code));
  return code;
}

function send(ws, msg) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg));
}

function makeRoom() {
  const code = newCode();
  const entry = { conns: new Map(), lastActive: Date.now() };
  entry.room = new Room(code, (id, msg) => {
    const c = entry.conns.get(id);
    if (c) send(c.ws, msg);
  });
  entry.room.onChange = () => { entry.lastActive = Date.now(); };
  entry.room.onRemove = (id) => {
    const c = entry.conns.get(id);
    entry.conns.delete(id);
    if (c && c.ws) setTimeout(() => c.ws.close(), 50);
    if (!entry.room.members.length) rooms.delete(code);
  };
  rooms.set(code, entry);
  return entry;
}

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  let entry = null;
  let memberId = null;

  function attach(e, id, token) {
    const old = e.conns.get(id);
    if (old && old.ws && old.ws !== ws) {
      send(old.ws, { t: 'kicked', msg: 'Du hast dich auf einem anderen Gerät oder Tab angemeldet.' });
      old.ws.close();
    }
    e.conns.set(id, { ws, token });
    entry = e;
    memberId = id;
    send(ws, { t: 'joined', code: e.room.code, token, id });
    e.room.member(id).online = true;
    e.room.broadcast();
  }

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    try {
      if (msg.t === 'create') {
        const e = makeRoom();
        const id = rid(4);
        e.room.addMember(id, msg.name);
        attach(e, id, rid(16));
      } else if (msg.t === 'join') {
        const code = String(msg.code || '').toUpperCase().trim();
        const e = rooms.get(code);
        if (!e) throw new Error(`Raum ${code || '?'} gibt es nicht (mehr).`);
        let id = null;
        for (const [mid, c] of e.conns) if (msg.token && c.token === msg.token) id = mid;
        if (id && e.room.member(id)) {
          attach(e, id, msg.token);
        } else {
          id = rid(4);
          e.room.addMember(id, msg.name);
          attach(e, id, rid(16));
        }
      } else if (entry && memberId) {
        entry.room.handle(memberId, msg);
      }
    } catch (e) {
      send(ws, { t: 'error', msg: e.message || 'Fehler' });
    }
  });

  ws.on('close', () => {
    if (!entry) return;
    const c = entry.conns.get(memberId);
    if (c && c.ws === ws) {
      c.ws = null;
      entry.room.setOnline(memberId, false);
    }
  });
});

// Tote Verbindungen erkennen (Handy im Standby, Funkloch).
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) { ws.terminate(); continue; }
    ws.isAlive = false;
    ws.ping();
  }
  const now = Date.now();
  for (const [code, e] of rooms) {
    const anyOnline = e.room.members.some(m => m.online);
    if (!anyOnline && now - e.lastActive > ROOM_TTL) rooms.delete(code);
  }
}, 30000);

server.listen(PORT, () => {
  console.log(`Durak läuft auf http://localhost:${PORT}`);
});
