// Prüft den Node-Server: Seite ausliefern, Raum öffnen, beitreten, eine Partie über WebSocket, Wiederkommen, Rauswurf.
const assert = require('assert');
const http = require('http');
const WebSocket = require('ws');
const { server, wss, rooms } = require('../server.js');
const HZ = globalThis.HZ;

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function until(f, what, ms = 8000) { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('Zu langsam: ' + what); await sleep(10); } }
const get = (p) => new Promise((res, rej) => http.get({ port: server.address().port, path: p }, (r) => { let s = ''; r.on('data', d => { s += d; }); r.on('end', () => res({ code: r.statusCode, body: s, type: r.headers['content-type'] })); }).on('error', rej));

class Player {
  constructor(token, first) {
    this.token = token; this.n = Date.now(); this.log = [];
    this.ws = new WebSocket(`ws://localhost:${server.address().port}/`);
    this.ws.on('open', () => this.send(Object.assign({ token }, first)));
    this.ws.on('message', (d) => { const m = JSON.parse(d); this.log.push(m); if (m.t === 'joined') { this.id = m.id; this.code = m.code; } if (m.t === 's') { if (m.r) this.r = m.r; this.g = m.g; } if (m.t === 'bye') this.bye = m.msg; if (m.t === 'err') this.err = m.msg; });
    this.ws.on('close', () => { this.closed = true; });
  }
  send(m) { this.ws.send(JSON.stringify(m)); }
  act(a) { this.send({ t: 'act', n: ++this.n, a }); }
}

(async () => {
  await new Promise(r => server.listen(0, r));
  const page = await get('/');
  assert.strictEqual(page.code, 200);
  assert(/^text\/html/.test(page.type) && page.body.includes('Hinterzimmer'));
  assert.strictEqual((await get('/health')).body, 'ok');
  for (const p of ['/../server.js', '/%2e%2e/server.js', '/package.json']) assert.strictEqual((await get(p)).code, 404, p);

  HZ.Room.prototype.pace = () => 0.02;
  const a = new Player('a'.repeat(24), { t: 'create', name: 'Anna', av: 1 });
  await until(() => a.r, 'Raum öffnen');
  assert.strictEqual(a.r.host, a.id);
  const b = new Player('b'.repeat(24), { t: 'join', code: a.code.toLowerCase(), name: 'Anna', av: 1 });
  await until(() => b.r && a.r.members.length === 2, 'beitreten');
  assert.deepStrictEqual(a.r.members.map(m => m.name), ['Anna', 'Anna 2']);
  const x = new Player('x'.repeat(24), { t: 'join', code: 'ZZZZ', name: 'X', av: 1 });
  await until(() => x.bye, 'falscher Code');
  assert(/ZZZZ/.test(x.bye));

  b.send({ t: 'start' });
  await until(() => b.err, 'nur der Gastgeber startet');
  let games = 0, back = false;
  for (const g of HZ.order.filter(x => !HZ.games[x].party)) {
    a.send({ t: 'game', g }); a.send({ t: 'bot' }); a.send({ t: 'start' });
    await until(() => a.g && a.g.g === g && !a.g.over && b.g && b.g.g === g, g + ' startet');
    if (g === 'poker' || g === 'blackjack') setTimeout(() => a.send({ t: 'stop' }), 900);
    const t = Date.now();
    let seen = '';
    while (!a.g.over) {
      if (Date.now() - t > 15000) throw new Error(g + ' endet nicht');
      for (const p of [a, b]) {
        const v = p.g;
        if (!v || v.over || v.hold || !v.turn.includes(v.me)) continue;
        const mark = p.id + v.no + ':' + v.k;
        if (seen === mark) continue;
        const act = HZ.games[g].bot(JSON.parse(JSON.stringify(v)));
        if (act) { seen = mark; p.act(act); }
      }
      if (g === 'maumau' && !back && Date.now() - t > 150) {
        // b verliert die Leitung mitten im Spiel und kommt mit demselben Token zurück
        back = true;
        const id = b.id;
        b.ws.terminate();
        await until(() => a.r.members.find(m => m.id === id && !m.on), 'Abbruch bemerkt');
        const c = new Player(b.token, { t: 'join', code: a.code, name: 'Anna 2', av: 1 });
        await until(() => c.g, 'Wiederkommen');
        assert.strictEqual(c.id, id);
        Object.assign(b, { ws: c.ws });
        c.ws.on('message', () => { b.g = c.g; b.r = c.r; });
        b.g = c.g;
      }
      await sleep(8);
    }
    assert(a.g.result.order.length >= 3, g);
    games++;
  }
  const other = b.id;
  a.send({ t: 'kick', id: other });
  await until(() => !a.r.members.some(m => m.id === other), 'Rauswurf');
  const again = new Player(b.token, { t: 'join', code: a.code, name: 'Anna', av: 1 });
  await until(() => again.bye, 'Rauswurf gilt weiter');
  a.send({ t: 'leave' });
  await until(() => !rooms.size, 'leerer Raum wird gelöscht');
  console.log(`Server: Seite, Raum, Beitritt, ${games} Spiele über WebSocket, Abbruch und Wiederkommen, Rauswurf in Ordnung`);
  for (const ws of wss.clients) ws.terminate();
  server.close(() => process.exit(0));
})().catch((e) => { console.error(e); process.exit(1); });
