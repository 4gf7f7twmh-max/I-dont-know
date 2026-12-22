(function (HZ) {
'use strict';

// Busfahrer: vier Fragen an den Stapel, dann die Pyramide, zum Schluss muss einer den Bus fahren. Statt Schlucken gibt es Kilometer.
const row = (k) => (k < 4 ? 1 : k < 7 ? 2 : k < 9 ? 3 : 4);
const red = (c) => c[0] === 'H' || c[0] === 'D';
const WAHL = [['rot', 'schwarz'], ['hoch', 'tief'], ['innen', 'aussen'], ['S', 'H', 'D', 'C']];
const HIT = [
  (h, c, a) => (a === 'rot') === red(c),
  (h, c, a) => (a === 'hoch' ? HZ.rank(c) > HZ.rank(h[0]) : HZ.rank(c) < HZ.rank(h[0])),
  (h, c, a) => { const [x, y] = [HZ.rank(h[0]), HZ.rank(h[1])].sort((p, q) => p - q), r = HZ.rank(c); return a === 'innen' ? r > x && r < y : r < x || r > y; },
  (h, c, a) => c[0] === a,
];
class Bus extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.p.forEach(p => { p.h = []; p.km = 0; });
    this.deck = HZ.deck(2, ids.length > 8 ? 2 : 1);
    this.q = -1; this.res = {}; this.pyr = []; this.at = -1; this.gab = []; this.drv = -1; this.bus = []; this.tries = 0; this.best = 0;
    this.next1();
  }
  pull() { if (!this.deck.length) this.deck = HZ.deck(2, 1); return this.deck.pop(); }
  fine(i, n) { this.p[i].km += n; this.p[i].pts = -this.p[i].km; }
  next1() {
    this.q++;
    if (this.q > 3) { this.pyr = Array.from({ length: 10 }, () => this.pull()); this.to('pyramide'); this.wait = 3400; this.ev('pyramide', {}); return; }
    this.to('tipp', { ask: this.all(), limit: 24000 });
    this.ev('frage', { q: this.q });
  }
  flip() {
    this.at++;
    if (this.at >= 10) { this.chef(); return; }
    this.to('dreh');
    this.wait = 1500;
    this.ev('dreh', { k: this.at });
  }
  fits(i) { const r = HZ.rank(this.pyr[this.at]); return this.p[i].h.filter(c => HZ.rank(c) === r); }
  chef() {
    const l = this.all(), m = Math.max(...l.map(i => this.p[i].h.length)), a = l.filter(i => this.p[i].h.length === m), k = Math.max(...a.map(i => this.p[i].km));
    this.drv = HZ.pick(a.filter(i => this.p[i].km === k));
    this.to('fahrer');
    this.wait = 4600;
    this.ev('fahrer', { p: this.ids[this.drv], n: m });
  }
  drive() { this.to('bus', { ask: [this.drv], limit: 26000 }); }
  canMore() { return this.phase === 'ziel'; }
  play(i, a) {
    if (a.type === 'hupe') { if (this.drv >= 0 && i !== this.drv) this.ev('hupe', { p: this.ids[i] }); return; }
    if (this.phase === 'tipp') { if (a.type === 'tipp' && WAHL[this.q].includes(a.x)) this.put(i, a.x); return; }
    if (this.phase === 'geben' && a.type === 'gib') {
      const to = this.idx(a.x);
      if (to < 0 || to === i || !this.here(to)) throw new Error('Such dir jemand anderen aus.');
      this.put(i, to);
      return;
    }
    if (this.phase === 'bus' && (a.type === 'hoch' || a.type === 'tief')) { this.put(i, a.type); return; }
    throw new Error('Moment noch.');
  }
  full() {
    if (this.phase === 'tipp') {
      this.res = {};
      for (const i of this.all()) {
        const c = this.pull(), a = this.in[i], ok = !!a && HIT[this.q](this.p[i].h, c, a);
        this.p[i].h.push(c);
        this.res[i] = { a: a || '', ok };
        if (!ok) this.fine(i, this.q + 1);
      }
      this.to('auf');
      this.wait = 3600;
      this.ev('auf', { ok: Object.keys(this.res).filter(i => this.res[i].ok).map(i => this.ids[i]) });
    } else if (this.phase === 'geben') {
      this.gab = [];
      for (const i of this.ask) {
        const l = this.fits(i);
        if (!l.length || !this.here(i)) continue;
        const o = this.all().filter(k => k !== i), to = Number.isInteger(this.in[i]) && this.here(this.in[i]) ? this.in[i] : HZ.pick(o), n = l.length * row(this.at);
        this.p[i].h = this.p[i].h.filter(c => !l.includes(c));
        this.fine(to, n);
        this.gab.push({ i, to, n });
      }
      this.to('gab');
      this.wait = 1900 + 500 * Math.min(4, this.gab.length);
      this.ev('gab', { l: this.gab.map(g => [this.ids[g.i], this.ids[g.to], g.n]) });
    } else if (this.phase === 'bus') {
      const last = HZ.rank(this.bus[this.bus.length - 1]), a = this.in[this.drv] || (last < 8 ? 'hoch' : 'tief'), c = this.pull(), r = HZ.rank(c);
      this.ok = a === 'hoch' ? r > last : r < last;
      this.bus.push(c);
      this.best = Math.max(this.best, this.ok ? this.bus.length : 0);
      if (!this.ok) { this.tries++; this.fine(this.drv, 1); }
      this.to('fahrt');
      this.wait = this.ok ? 1500 : 2500;
      this.ev('fahrt', { p: this.ids[this.drv], ok: this.ok, n: this.bus.length });
    } else if (this.phase === 'ziel') this.end();
  }
  step() {
    if (this.phase === 'auf') this.next1();
    else if (this.phase === 'pyramide' || this.phase === 'gab') this.flip();
    else if (this.phase === 'dreh') { const l = this.all().filter(i => this.fits(i).length); if (l.length) { this.to('geben', { ask: l, limit: 18000 }); this.ev('geben', { p: l.map(i => this.ids[i]) }); } else this.flip(); } else if (this.phase === 'fahrer') { this.bus = [this.pull()]; this.drive(); this.ev('los', {}); } else if (this.phase === 'fahrt') {
      if (this.ok && this.bus.length >= 5) this.ziel(true); else if (!this.ok && this.tries >= 12) this.ziel(false); else { if (!this.ok) this.bus = [this.bus[this.bus.length - 1]]; this.drive(); }
    }
  }
  ziel(ok) { this.da = ok; this.to('ziel', { limit: 14000 }); this.ev('ziel', { p: this.ids[this.drv], ok, n: this.tries }); }
  left(i) { if (i === this.drv && this.drv >= 0 && this.phase !== 'ziel') this.ziel(false); }
  end() {
    const info = {};
    for (const x of this.ranking()) info[this.ids[x.i]] = `${this.p[x.i].km} km${x.i === this.drv ? ', saß am Steuer' : ''}`;
    super.end({ info });
  }
  see() {
    return { q: this.q, res: this.phase === 'auf' ? this.res : null, h: this.p.map(p => p.h), km: this.p.map(p => p.km), pyr: this.pyr.map((c, k) => (k <= this.at ? c : '')), at: this.at, gab: this.phase === 'gab' ? this.gab : [], drv: this.drv, bus: this.bus, ok: !!this.ok, tries: this.tries, da: !!this.da };
  }
}
HZ.party({
  id: 'busfahrer', name: 'Busfahrer', cat: 'party', min: 2, max: 12, Engine: Bus, think: [1500, 2600],
  short: 'Rot oder Schwarz, höher oder tiefer. Wer am Ende die meisten Karten hat, fährt den Bus.',
  options: [],
  rules: [
    'Zuerst raten alle gleichzeitig ihre nächste Karte: rot oder schwarz, höher oder tiefer, dazwischen oder außerhalb, dann die genaue Farbe.',
    'Wer danebenliegt, bekommt Kilometer: bei der ersten Frage einen, bei der vierten vier. Gleicher Wert zählt als daneben.',
    'Dann kommt die Pyramide. Karte für Karte wird umgedreht. Hast du denselben Wert auf der Hand, legst du ihn ab und verschenkst Kilometer. Je höher die Reihe, desto mehr.',
    'Wer danach noch die meisten Karten hat, muss den Bus fahren.',
    'Der Busfahrer muss viermal hintereinander richtig ansagen, ob die nächste Karte höher oder tiefer ist. Bei jedem Fehler gibt es einen Kilometer und die Fahrt beginnt von vorn.',
    'Nach zwölf Fehlern ist Feierabend. Es gewinnt, wer die wenigsten Kilometer gesammelt hat.',
    'Was ein Kilometer bei euch bedeutet, macht ihr selbst aus.',
  ],
  soft: (v, a) => a.type === 'hupe',
  guess: (v, a) => { if (a.type === 'tipp') v.my = a.x; if (a.type === 'gib') v.my = a.x; },
  bot: (v) => {
    const r = HZ.rank, h = v.h[v.me] || [];
    if (v.phase === 'tipp') {
      if (v.q === 0) return { type: 'tipp', x: HZ.pick(WAHL[0]) };
      if (v.q === 1) return { type: 'tipp', x: r(h[0]) < 8 ? 'hoch' : r(h[0]) > 8 ? 'tief' : HZ.pick(WAHL[1]) };
      if (v.q === 2) return { type: 'tipp', x: Math.abs(r(h[0]) - r(h[1])) > 6 ? 'innen' : 'aussen' };
      return { type: 'tipp', x: HZ.pick(WAHL[3]) };
    }
    if (v.phase === 'geben') { const o = v.seats.map((s, i) => i).filter(i => i !== v.me && !v.seats[i].gone); return { type: 'gib', x: v.seats[HZ.pick(o)].id }; }
    if (v.phase === 'bus' && v.drv === v.me) return { type: r(v.bus[v.bus.length - 1]) < 8 ? 'hoch' : 'tief' };
    return null;
  },
});
})(globalThis.HZ);
