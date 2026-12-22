// Partyspiele im Raum mit künstlicher Zeit: Computer, Menschen, Schläfer, Aussteiger, Unsinn als Eingabe, Übergabe.
// Aufruf: node test/party.js [Partien je Spiel] [spiel oder all] [startwert]
const HZ = require('../src/all.js');
const assert = require('assert');
const [N, ONLY, SEED] = [+(process.argv[2] || 16), process.argv[3] || 'all', +(process.argv[4] || 1)];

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
const junk = () => HZ.pick([undefined, null, 0, 1, -1, 3.7, 1e9, NaN, '', 'x', 'ß', '<b>', 'h0', 'h1', 'bot1', 'w', 'p', true, [], {}, [1, 2], 'a'.repeat(500), { a: 1 }, 'toString', '__proto__']);
const TYPES = ['more', 'put', 'vote', 'say', 'ja', 'nein', 'w', 'p', 'spin', 'swap', 'no', 'pick', 'word', 'roll', 'keep', 'lift', 'draw', 'ink', 'guess', 'tap', 'pass', 'x', 'constructor', 'eigene', 'raise', 'call', 'bank', 'line', 'card'];

for (const gid of HZ.order.filter(g => HZ.games[g].party && (ONLY === 'all' || ONLY.split(',').includes(g)))) {
  const G = HZ.games[gid], t0 = Date.now();
  let most = 0, msgs = 0, bytes = 0, longest = 0, full = 0;
  for (let k = 0; k < N; k++) {
    const seed = SEED * 1000 + k;
    HZ.random = HZ.seeded(seed);
    const clock = new Clock(), S = {}, max = G.max || 20;
    const out = (id, m) => { const s = JSON.stringify(m); msgs++; bytes += s.length; most = Math.max(most, s.length); m = JSON.parse(s); if (m.t === 's') { const q = S[id] = S[id] || {}; if (m.r) q.r = m.r; q.g = m.g; q.left = m.left; } };
    let room = new HZ.Room('TEST', out, clock.env);
    const total = Math.min(max, G.min + HZ.rnd(k % 3 ? 5 : max - G.min + 1)), humans = k % 5 === 4 ? 1 : Math.max(1, Math.min(total, 1 + HZ.rnd(total)));
    for (let i = 0; i < humans; i++) room.join('h' + i, 'Mensch ' + i, i);
    room.flush();
    for (let i = humans; i < total; i++) room.handle('h0', { t: 'bot' });
    room.handle('h0', { t: 'game', g: gid });
    room.handle('h0', { t: 'tempo', s: [30, 15, 60, 0][k % 4] });
    room.handle('h0', { t: 'speed', s: k % 3 });
    for (const o of G.options) if (o.choices) room.handle('h0', { t: 'opt', g: gid, key: o.key, val: HZ.rnd(o.choices.length) }); else room.handle('h0', { t: 'opt', g: gid, key: o.key, on: HZ.random() < 0.5 });
    const where = () => `${gid} Partie ${k} (Startwert ${SEED}), ${total} Leute, davon ${humans} Menschen, Phase ${room.game && room.game.phase}, Runde ${room.game && room.game.round}`;
    try {
      room.handle('h0', { t: 'start' });
      const lazy = Array.from({ length: humans }, (_, i) => (i ? [0.55, 0.8, 1][HZ.rnd(3)] : k % 4 === 3 ? 0.5 : 0.7)), start = clock.t;
      let n = 0, ph = -1, since = 0;
      for (let step = 0; room.running(); step++) {
        assert(clock.t - start < 14 * 3600e3, 'endet nicht');
        clock.run(room.game.wait ? 200 : [250, 500, 900][step % 3]);
        if (!room.running()) break;
        // Ohne Uhr drängelt der Gastgeber, wenn jemand schläft
        if (room.game.ph !== ph) { ph = room.game.ph; since = clock.t; } else if (clock.t - since > 200000 && room.tempo === 0) { room.handle('h0', { t: 'skip' }); since = clock.t; if (!room.running()) break; }
        for (let i = 0; i < humans; i++) {
          const id = 'h' + i, m = room.member(id);
          if (!m || m.gone || !m.on || !room.running() || HZ.random() < lazy[i]) continue;
          const v = S[id].g;
          if (HZ.random() < 0.06) { try { room.handle(id, { t: 'act', n: ++n, a: { type: HZ.pick(TYPES), x: junk(), y: junk() } }); } catch (e) { assert(e.constructor === Error && /[a-zäöü]/.test(e.message), 'Unsinn führt zu: ' + e.stack); } continue; }
          const a = v.over || v.hold ? null : G.bot(JSON.parse(JSON.stringify(v)), room.game);
          const act = a && !a.later ? a : HZ.random() < 0.3 ? { type: 'more' } : null;
          if (act) { try { room.handle(id, { t: 'act', n: ++n, a: act }); } catch (e) { assert(e.constructor === Error, e.stack); } }
        }
        if (k % 4 === 3 && HZ.random() < 0.01) { const i = HZ.rnd(humans), m = room.member('h' + i); if (m && !m.gone) room.online('h' + i, !m.on); }
        if (k % 6 === 5 && HZ.random() < 0.004 && humans > 1) { const i = 1 + HZ.rnd(humans - 1); if (room.member('h' + i) && !room.member('h' + i).gone) room.handle('h' + i, { t: 'leave' }); }
        if (HZ.random() < 0.012 && room.running()) {
          clock.q = [];
          const d = JSON.parse(JSON.stringify(room));
          most = Math.max(most, 0); full = Math.max(full, JSON.stringify(d).length);
          room.closed = true;
          room = HZ.Room.restore(d, out, clock.env);
          for (let i = 0; i < humans; i++) if (room.member('h' + i) && !room.member('h' + i).gone) room.join('h' + i);
          room.flush();
        }
      }
      longest = Math.max(longest, (clock.t - start) / 60000);
      const g = room.game;
      assert(g.over && g.result, 'kein Ergebnis');
      assert(Array.isArray(g.result.order) && g.result.order.length >= 1, 'keine Reihenfolge');
      assert(room.members.reduce((x, m) => x + m.w, 0) <= (g.result.winners ? g.result.winners.length : 1), 'zu viele Siege');
      for (const id of g.ids) JSON.stringify(g.view(id));
      if (G.test) G.test(g, HZ);
    } catch (e) { console.log(where()); throw e; }
  }
  console.log(gid.padEnd(12), `${N} Partien`, `längste ${longest.toFixed(1)} min`, `Nachricht im Schnitt ${Math.round(bytes / msgs)} Byte, größte ${most}`, full ? `Sicherung bis ${full}` : '', `${Date.now() - t0} ms`);
}
console.log('Partyspiele ok');
