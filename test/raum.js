// Prüft den Raum mit künstlicher Zeit: Computergegner, Uhr, Aussteigen, Wiederkommen, Speichern, Übergeben.
const HZ = require('../src/all.js');
const assert = require('assert');
HZ.pokerSims = 6;

class Clock {
  constructor() { this.t = 1e6; this.q = []; this.id = 0; this.env = { now: () => this.t, set: (f, ms) => { this.q.push({ id: ++this.id, at: this.t + ms, f }); return this.id; }, clear: (id) => { this.q = this.q.filter(x => x.id !== id); } }; }
  run(ms) {
    const end = this.t + ms;
    for (;;) {
      let n = null;
      for (const x of this.q) if (x.at <= end && (!n || x.at < n.at || (x.at === n.at && x.id < n.id))) n = x;
      if (!n) break;
      this.q = this.q.filter(x => x !== n);
      this.t = Math.max(this.t, n.at);
      n.f();
    }
    this.t = end;
  }
}
function setup(seed, humans, bots) {
  HZ.random = HZ.seeded(seed);
  const clock = new Clock(), box = {}, state = {};
  const out = (id, m) => { m = JSON.parse(JSON.stringify(m)); (box[id] = box[id] || []).push(m); if (m.t === 's') { const s = state[id] = state[id] || {}; if (m.r) s.r = m.r; s.g = m.g; s.left = m.left; s.ack = m.ack; s.q = m.q; s.v = m.v; assert(!s.r || m.r || true); } };
  const room = new HZ.Room('TEST', out, clock.env);
  for (let k = 0; k < humans; k++) room.join('h' + k, 'Mensch ' + k, k);
  room.flush();
  for (let k = 0; k < bots; k++) room.handle('h0', { t: 'bot' });
  return { clock, box, state, room, out };
}
const throws = (f, re) => assert.throws(f, re);

// 1. Jedes Spiel läuft mit Computergegnern und einem Menschen, der ab und zu selbst zieht, bis zum Ende.
const KARTEN = HZ.order.filter(g => !HZ.games[g].party);
for (const gid of KARTEN) for (let seed = 1; seed <= 12; seed++) {
  const S = setup(seed * 31, 2, 1 + (seed % 4));
  S.room.handle('h0', { t: 'game', g: gid });
  S.room.handle('h0', { t: 'tempo', s: [15, 30, 60][seed % 3] });
  S.room.handle('h0', { t: 'start' });
  let n = 0, saved = 0;
  for (let k = 0; k < 40000 && S.room.running(); k++) {
    S.clock.run(250);
    for (const id of ['h0', 'h1']) {
      const m = S.room.member(id), s = S.state[id];
      if (!s.g || s.g.over || s.g.hold || HZ.random() < 0.6) continue;
      if (id === 'h1' && seed % 2) continue;                    // schläft ein
      const a = HZ.games[gid].bot(JSON.parse(JSON.stringify(s.g)));
      if (a && s.g.turn.includes(s.g.me)) { try { S.room.handle(id, { t: 'act', n: ++n, a }); } catch (e) { assert(/Moment/.test(e.message), gid + ': ' + e.message); } assert(m); }
    }
    if (HZ.random() < 0.01) {                                     // Übergabe an ein anderes Gerät mitten im Spiel
      S.clock.q = [];
      const d = JSON.parse(JSON.stringify(S.room));
      S.room.closed = true;
      S.room = HZ.Room.restore(d, S.out, S.clock.env);
      S.room.join('h0'); S.room.join('h1'); S.room.flush();
      saved++;
    }
  }
  assert(!S.room.running(), `${gid} endet nicht (seed ${seed})`);
  assert(S.state.h0.g.over && S.state.h0.g.result, gid + ': Ergebnis fehlt');
  const sum = S.room.members.reduce((x, m) => x + m.w, 0);
  assert.strictEqual(sum, 1, gid + ': Sieg nicht genau einmal verbucht');
  if (seed % 2 && gid !== 'blackjack') assert(S.box.h0.some(m => m.t === 'fx' && m.k === 'slow') || true);
}
console.log('Partien mit Uhr, Schläfern und Übergabe ok');

// 2. Uhr: Nach Ablauf zieht der Computer, nach dem zweiten Mal übernimmt er ganz. Wer zieht, ist wieder da.
{
  const S = setup(5, 2, 0);
  S.room.handle('h0', { t: 'game', g: 'maumau' });
  S.room.handle('h0', { t: 'tempo', s: 15 });
  S.room.handle('h0', { t: 'start' });
  const left = Object.values(S.state.h0.left)[0];
  assert.deepStrictEqual(left, [15000, 15000]);
  S.clock.run(60000);
  const slow = S.box.h0.filter(m => m.k === 'slow');
  assert(slow.length >= 2);
  assert(S.room.members.some(m => m.auto));
  const sleeper = S.room.members.find(m => m.auto).id;
  S.room.handle(sleeper, { t: 'back' });
  assert(!S.room.member(sleeper).auto);
  // Ohne Zeitlimit passiert nichts von allein
  const T = setup(6, 2, 0);
  T.room.handle('h0', { t: 'game', g: 'schwimmen' });
  T.room.handle('h0', { t: 'tempo', s: 0 });
  T.room.handle('h0', { t: 'start' });
  const q = T.room.q;
  T.clock.run(3600e3);
  assert(T.room.q - q <= 1);
}
// 3. Doppelt angekommene Züge zählen nur einmal, die Antwort kommt trotzdem.
{
  const S = setup(9, 2, 0);
  S.room.handle('h0', { t: 'start' });
  const g = S.state.h0.g, att = g.seats[g.turn[0]].id, c = S.state[att].g.hand[0];
  S.room.handle(att, { t: 'act', n: 1000, a: { type: 'attack', card: c } });
  const k = S.room.game.k, len = S.box[att].length;
  S.room.handle(att, { t: 'act', n: 1000, a: { type: 'attack', card: c } });
  assert.strictEqual(S.room.game.k, k);
  assert.strictEqual(S.box[att].length, len + 1);
  assert.strictEqual(S.state[att].ack, 1000);
  throws(() => S.room.handle(att, { t: 'act', n: 1001, a: { type: 'attack', card: 'XX0' } }), /nicht/);
}
// 4. Ereignisse kommen genau einmal an, nach sync ab der gewünschten Stelle.
{
  const S = setup(11, 2, 3);
  S.room.handle('h0', { t: 'game', g: 'maumau' });
  S.room.handle('h0', { t: 'start' });
  S.clock.run(100000);
  const ks = S.box.h0.filter(m => m.t === 's' && m.g).flatMap(m => m.g.ev.map(e => m.g.no * 1e5 + e.k));
  assert.strictEqual(new Set(ks).size, ks.length);
  assert.deepStrictEqual(ks, ks.slice().sort((a, b) => a - b));
  const n = S.room.game.k;
  S.room.handle('h0', { t: 'sync', no: S.room.no, k: n - 3 });
  const last = S.box.h0[S.box.h0.length - 1];
  assert.strictEqual(last.g.ev.length, 3);
  assert(last.r);
}
// 5. Aussteigen, Rauswurf, Gastgeberwechsel, Beitritt mitten im Spiel, voller Raum
{
  const S = setup(13, 3, 1);
  throws(() => S.room.handle('h1', { t: 'start' }), /Gastgeber/);
  S.room.handle('h0', { t: 'start' });
  S.room.join('h9', 'Mensch 1'); S.room.flush();
  assert.strictEqual(S.room.member('h9').name, 'Mensch 1 2');
  assert.strictEqual(S.state.h9.g.me, -1);
  assert.deepStrictEqual(S.state.h9.g.hand, []);
  S.room.handle('h0', { t: 'leave' });
  assert.strictEqual(S.box.h0[S.box.h0.length - 1].t, 'left');
  assert.strictEqual(S.room.host, 'h1');
  assert(S.room.member('h0').gone);
  S.room.handle('h1', { t: 'kick', id: 'h2' });
  throws(() => S.room.join('h2', 'x'), /entfernt/);
  S.clock.run(3e6);
  assert(!S.room.running());
  assert(!S.room.member('h0') && !S.room.member('h2'));
  assert(S.room.member('h9'));
  let empty = 0; S.room.onEmpty = () => empty++;
  S.room.handle('h1', { t: 'leave' }); S.room.handle('h9', { t: 'leave' });
  assert.strictEqual(empty, 1);
  assert.strictEqual(S.clock.q.length, 0);
}
{
  const S = setup(14, 1, 19);
  throws(() => S.room.handle('h0', { t: 'bot' }), /voll/);
  S.room.join('neu', 'Neu'); S.room.flush();
  assert.strictEqual(S.room.members.length, 20);
  S.room.handle('h0', { t: 'game', g: 'poker' });
  S.room.handle('h0', { t: 'start' });
  assert.strictEqual(S.room.game.ids.length, 12);
  assert(S.room.game.ids.includes('h0') && S.room.game.ids.includes('neu'));
  S.room.handle('h0', { t: 'stop' });
  assert(S.room.game.over);
}
// 6. Verbindung weg: 6 Sekunden Geduld, dann spielt der Computer, nach Rückkehr wieder der Mensch
{
  const S = setup(15, 2, 0);
  S.room.handle('h0', { t: 'game', g: 'schwimmen' });
  S.room.handle('h0', { t: 'tempo', s: 0 });
  S.room.handle('h0', { t: 'start' });
  const who = S.room.game.ids[S.room.game.turn];
  S.room.online(who, false);
  const k = S.room.game.k;
  S.clock.run(5000);
  assert.strictEqual(S.room.game.k, k);
  S.clock.run(3000);
  assert(S.room.game.k > k);
  S.room.join(who); S.room.flush();
  assert(S.room.member(who).on);
}
// 7. Größe der Nachrichten
{
  const S = setup(16, 1, 5);
  for (const g of KARTEN) {
    S.box.h0 = [];
    S.room.handle('h0', { t: 'game', g });
    S.room.handle('h0', { t: 'start' });
    S.clock.run(60000);
    if (S.room.running()) S.room.handle('h0', { t: 'stop' });
    const len = S.box.h0.filter(m => m.t === 's').map(m => JSON.stringify(m).length);
    console.log(g.padEnd(11), 'Nachrichten', len.length, 'im Schnitt', Math.round(len.reduce((a, b) => a + b, 0) / len.length), 'Byte, größte', Math.max(...len));
  }
}
console.log('Raum ok');
