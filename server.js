'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const { DurakGame } = require('./game');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const MAX_PLAYERS = 20;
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
const rooms = new Map();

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

function cleanName(n) {
  const s = String(n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16);
  return s || 'Spieler';
}

function send(ws, msg) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg));
}

function broadcast(room) {
  room.lastActive = Date.now();
  for (const m of room.members) {
    if (!m.ws) continue;
    send(m.ws, {
      t: 'state',
      room: {
        code: room.code,
        host: room.host,
        opts: room.opts,
        members: room.members.map(x => ({
          id: x.id,
          name: x.name,
          online: !!x.ws,
          playing: !!(room.game && room.game.idx(x.id) >= 0),
        })),
        notice: room.notice || null,
        lastDurak: room.lastDurak || null,
      },
      me: m.id,
      game: room.game ? room.game.view(m.id) : null,
    });
  }
}

function startGame(room) {
  const ids = room.members.map(m => ({ id: m.id, name: m.name }));
  if (ids.length < 2) throw new Error('Es braucht mindestens 2 Spieler.');
  room.game = new DurakGame(ids, room.opts);
  room.notice = null;
}

function leave(room, member, reason) {
  room.members = room.members.filter(m => m !== member);
  if (room.game && !room.game.over && room.game.idx(member.id) >= 0) {
    room.game = null;
    room.notice = `${member.name} ${reason}. Die Runde wurde abgebrochen.`;
  }
  if (room.host === member.id && room.members.length) room.host = room.members[0].id;
  if (!room.members.length) rooms.delete(room.code);
  else broadcast(room);
}

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  let room = null;
  let member = null;

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    try {
      handle(msg);
    } catch (e) {
      send(ws, { t: 'error', msg: e.message || 'Fehler' });
    }
  });

  function attach(r, m) {
    if (m.ws && m.ws !== ws) {
      send(m.ws, { t: 'kicked', msg: 'Du hast dich auf einem anderen Gerät oder Tab angemeldet.' });
      m.ws.close();
    }
    m.ws = ws;
    room = r;
    member = m;
    send(ws, { t: 'joined', code: r.code, token: m.token, id: m.id });
    broadcast(r);
  }

  function handle(msg) {
    switch (msg.t) {
      case 'create': {
        const code = newCode();
        const m = { id: rid(4), token: rid(16), name: cleanName(msg.name), ws: null };
        const r = { code, host: m.id, members: [m], game: null, opts: { transfer: false }, lastActive: Date.now() };
        rooms.set(code, r);
        attach(r, m);
        break;
      }
      case 'join': {
        const code = String(msg.code || '').toUpperCase().trim();
        const r = rooms.get(code);
        if (!r) throw new Error(`Raum ${code || '?'} gibt es nicht (mehr).`);
        let m = msg.token && r.members.find(x => x.token === msg.token);
        if (!m) {
          if (r.members.length >= MAX_PLAYERS) throw new Error('Der Raum ist voll.');
          m = { id: rid(4), token: rid(16), name: cleanName(msg.name), ws: null };
          r.members.push(m);
        }
        attach(r, m);
        break;
      }
      case 'leave': {
        if (!room) return;
        const r = room;
        room = null;
        leave(r, member, 'hat den Raum verlassen');
        member = null;
        send(ws, { t: 'left' });
        break;
      }
      case 'rename': {
        if (!room) return;
        member.name = cleanName(msg.name);
        broadcast(room);
        break;
      }
      case 'opts': {
        if (!room || room.host !== member.id) throw new Error('Nur der Gastgeber kann das ändern.');
        room.opts = { transfer: !!msg.opts?.transfer };
        broadcast(room);
        break;
      }
      case 'start': {
        if (!room || room.host !== member.id) throw new Error('Nur der Gastgeber kann starten.');
        if (room.game && !room.game.over) throw new Error('Es läuft schon ein Spiel.');
        startGame(room);
        broadcast(room);
        break;
      }
      case 'kick': {
        if (!room || room.host !== member.id) throw new Error('Nur der Gastgeber kann Spieler entfernen.');
        const target = room.members.find(x => x.id === msg.id);
        if (!target || target === member) return;
        send(target.ws, { t: 'kicked', msg: 'Der Gastgeber hat dich aus dem Raum entfernt.' });
        if (target.ws) target.ws.close();
        target.ws = null;
        leave(room, target, 'wurde entfernt');
        break;
      }
      case 'toLobby': {
        if (!room || room.host !== member.id) throw new Error('Nur der Gastgeber kann das.');
        if (room.game && room.game.over) room.lastDurak = room.game.durak;
        room.game = null;
        room.notice = null;
        broadcast(room);
        break;
      }
      case 'act': {
        if (!room || !room.game) throw new Error('Es läuft kein Spiel.');
        room.game.act(member.id, msg.a || {});
        if (room.game.over) room.lastDurak = room.game.durak;
        broadcast(room);
        break;
      }
      case 'ping':
        send(ws, { t: 'pong' });
        break;
    }
  }

  ws.on('close', () => {
    if (member && member.ws === ws) {
      member.ws = null;
      if (room) broadcast(room);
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
  for (const [code, r] of rooms) {
    const anyOnline = r.members.some(m => m.ws);
    if (!anyOnline && now - r.lastActive > ROOM_TTL) rooms.delete(code);
  }
}, 30000);

server.listen(PORT, () => {
  console.log(`Durak läuft auf http://localhost:${PORT}`);
});
