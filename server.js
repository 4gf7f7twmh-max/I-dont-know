'use strict';

// Optionaler Node-Server. Liefert public/index.html aus und führt die Räume selbst,
// dann muss kein Handy Gastgeber spielen. Die Seite erkennt ihn an /health.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const HZ = require('./src/all.js');

const PORT = process.env.PORT === undefined ? 3000 : +process.env.PORT;
const PAGE = path.join(__dirname, 'public', 'index.html');
const IDLE = 6 * 3600e3;     // Räume ohne verbundene Leute nach sechs Stunden löschen
const MAX_ROOMS = 2000;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

const server = http.createServer((req, res) => {
  const name = req.url.split('?')[0];
  if (name === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }); res.end('ok'); return; }
  if (name !== '/' && name !== '/index.html') { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Nicht gefunden'); return; }
  fs.readFile(PAGE, (err, data) => {
    if (err) { res.writeHead(500); res.end('public/index.html fehlt. Erst "npm run build" ausführen.'); return; }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
    res.end(data);
  });
});

const rooms = new Map();     // code -> { room, socks: Map<id, ws>, seen }
const send = (ws, msg) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); };
// Die Kennung ist der Fingerabdruck des geheimen Tokens. So kann niemand mit fremder Kennung zurückkommen.
const idOf = (token) => crypto.createHash('sha256').update(token).digest('hex').slice(0, 16);

function open() {
  if (rooms.size >= MAX_ROOMS) throw new Error('Gerade sind alle Räume belegt. Versuch es später noch einmal.');
  let code;
  do code = Array.from({ length: 4 }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join(''); while (rooms.has(code));
  const e = { socks: new Map(), seen: Date.now(), room: null };
  e.room = new HZ.Room(code, (id, msg) => send(e.socks.get(id), msg));
  e.room.onChange = () => { e.seen = Date.now(); };
  e.room.onRemove = (id) => { const ws = e.socks.get(id); e.socks.delete(id); if (ws) setTimeout(() => ws.close(), 200); };
  e.room.onEmpty = () => rooms.delete(code);
  rooms.set(code, e);
  return e;
}

const wss = new WebSocketServer({ server, maxPayload: 8 * 1024 });
wss.on('connection', (ws) => {
  let e = null, id = '', budget = 60, at = Date.now();
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  ws.on('message', (raw) => {
    // Höchstens 30 Nachrichten je Sekunde, kurze Spitzen sind erlaubt
    const now = Date.now();
    budget = Math.min(60, budget + (now - at) * 0.03);
    at = now;
    if (budget < 1) return;
    budget--;
    let m;
    try { m = JSON.parse(raw); } catch (x) { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'create' || m.t === 'join') {
      if (e || typeof m.token !== 'string' || m.token.length < 16 || m.token.length > 100) return;
      try {
        const code = String(m.code || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
        const x = m.t === 'create' ? open() : rooms.get(code);
        if (!x) throw new Error(`Raum ${code || '?'} gibt es gerade nicht. Stimmt der Code?`);
        const me = idOf(m.token);
        x.room.join(me, m.name, m.av);
        const old = x.socks.get(me);
        x.socks.set(me, ws);
        if (old && old !== ws) { send(old, { t: 'bye', msg: 'Du spielst jetzt in einem anderen Fenster weiter.' }); old.close(); }
        e = x; id = me;
        send(ws, { t: 'joined', code: x.room.code, id });
        x.room.flush();
      } catch (x) { send(ws, { t: 'bye', msg: x.message }); }
      return;
    }
    if (!e || e.socks.get(id) !== ws) return;
    if (m.t === 'p') { send(ws, { t: 'o', a: m.a, q: e.room.q }); return; }
    try { e.room.handle(id, m); } catch (x) { send(ws, { t: 'err', n: m.n, msg: x.message }); }
  });
  ws.on('close', () => { if (e && e.socks.get(id) === ws) { e.socks.delete(id); e.room.online(id, false); } });
});

// Tote Leitungen erkennen (Handy im Standby, Funkloch) und verlassene Räume wegräumen
const sweep = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false;
    ws.ping();
  }
  for (const [code, e] of rooms) if (!e.socks.size && Date.now() - e.seen > IDLE) { e.room.close(); rooms.delete(code); }
}, 20000);
server.on('close', () => clearInterval(sweep));

if (require.main === module) server.listen(PORT, () => console.log(`Hinterzimmer läuft auf http://localhost:${server.address().port}`));
module.exports = { server, wss, rooms };
