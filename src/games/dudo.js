(function (HZ) {
'use strict';

// Lügenbecher: Jeder hat fünf Würfel unter seinem Becher. Reihum bietet man, wie viele von einer Zahl alle zusammen haben.
class Dudo extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    const k = [3, 5, 5][this.opts.len === undefined ? 2 : this.opts.len];
    this.hart = this.opts.len === undefined || this.opts.len === 2;
    this.max = k;
    this.p.forEach(p => { p.n = k; p.d = []; p.aus = 0; });
    this.at = HZ.rnd(ids.length);
    this.n = 0;
    this.runde();
  }
  lebt(i) { return this.here(i) && this.p[i].n > 0; }
  live() { return this.all().filter(i => this.p[i].n > 0); }
  total() { return this.live().reduce((s, i) => s + this.p[i].n, 0); }
  runde() {
    if (this.live().length < 2) { this.end(); return; }
    this.round++; this.n++;
    if (!this.lebt(this.at)) this.at = this.next(this.at, i => this.lebt(i));
    this.p.forEach((p, i) => { p.d = this.lebt(i) ? Array.from({ length: p.n }, () => HZ.rnd(6) + 1).sort() : []; });
    this.bid = null; this.from = -1; this.chain = []; this.res = null;
    this.to('gebot', { ask: [this.at], limit: 60000 });
    this.ev('runde', { p: this.ids[this.at] });
  }
  play(i, a) {
    if (this.phase !== 'gebot') throw new Error('Moment noch.');
    if (i !== this.at) throw new Error('Gerade ist jemand anderes dran.');
    if (a.type === 'biet') {
      const [n, f] = String(a.x).split(',').map(Number), b = this.bid;
      if (!Number.isInteger(n) || !Number.isInteger(f) || n < 1 || f < 2 || f > 6) throw new Error('Dieses Gebot gibt es nicht.');
      if (n > this.total()) throw new Error(`Es liegen nur ${this.total()} Würfel auf dem Tisch.`);
      if (b && !(n > b.n || (n === b.n && f > b.f))) throw new Error('Mehr Würfel oder gleich viele mit höheren Augen.');
      this.biet(n, f);
    } else if (a.type === 'luege' || a.type === 'genau') { if (!this.bid) throw new Error('Es gibt noch kein Gebot.'); this.auf(a.type === 'genau'); }
  }
  biet(n, f) {
    this.bid = { n, f, i: this.at };
    this.from = this.at;
    this.chain.push(this.bid); if (this.chain.length > 6) this.chain.shift();
    this.ev('biet', { p: this.ids[this.at], n, f });
    this.at = this.next(this.at, i => this.lebt(i));
    this.to('gebot', { ask: [this.at], limit: 60000 });
  }
  auf(exact) {
    const b = this.bid, c = this.p.reduce((s, p) => s + p.d.filter(x => x === b.f || x === 1).length, 0), hit = c === b.n;
    const loser = exact ? (hit ? -1 : this.at) : c >= b.n ? this.at : b.i;
    const cost = loser < 0 ? 0 : this.hart && !exact ? Math.min(this.p[loser].n, Math.max(1, Math.abs(c - b.n))) : 1;
    this.res = { n: b.n, f: b.f, c, exact, hit, loser, cost, by: this.at, from: b.i, gain: exact && hit ? this.at : -1 };
    if (loser >= 0) { const p = this.p[loser]; p.n -= cost; this.res.out = !p.n; if (!p.n) p.aus = this.ids.length - this.live().length; } else this.p[this.at].n = Math.min(this.max, this.p[this.at].n + 1);
    this.to('auf');
    this.wait = 5200 + Math.min(12, c) * 260;
    this.ev('auf', { p: this.ids[this.at], from: this.ids[b.i], n: b.n, f: b.f, c, exact, hit, loser: loser >= 0 ? this.ids[loser] : null, cost, out: !!this.res.out });
  }
  step() { if (this.phase !== 'auf') return; if (this.res.loser >= 0) this.at = this.res.loser; this.runde(); }
  // Zeit um: das kleinste mögliche Gebot, sonst anzweifeln
  full() { if (this.phase !== 'gebot') return; const b = this.bid; if (!b) this.biet(1, 2); else if (b.f < 6) this.biet(b.n, b.f + 1); else if (b.n < this.total()) this.biet(b.n + 1, 2); else this.auf(false); }
  left(i) { if (this.live().length < 2) { this.end(); return; } if (this.phase === 'gebot') { if (i === this.at) this.at = this.next(i, k => this.lebt(k)); this.runde(); } }
  end() {
    const key = (i) => (this.p[i].gone ? -1 : this.p[i].n > 0 ? 1000 + this.p[i].n : this.p[i].aus), o = this.p.map((_, i) => i).sort((a, b) => key(b) - key(a)), info = {};
    for (const i of o) { const p = this.p[i]; info[this.ids[i]] = p.gone ? 'ist gegangen' : p.n ? `${p.n} ${p.n === 1 ? 'Würfel' : 'Würfel'} übrig` : 'alle Würfel weg'; }
    this.finish({ order: o.map(i => this.ids[i]), info, winner: this.ids[o[0]], loser: null });
  }
  see(i) {
    const z = this.phase === 'auf';
    return { at: this.at, n: this.n, max: this.max, bid: this.bid, chain: this.chain, sum: this.p.reduce((s, p) => s + p.d.length, 0), num: this.p.map(p => p.n), hand0: this.p.map(p => p.d.length), d: i >= 0 ? this.p[i].d : [], all: z ? this.p.map(p => p.d) : null, res: z ? this.res : null };
  }
}
const binom = (n, k) => { let p = 0; for (let j = k; j <= n; j++) { let c = 1; for (let x = 0; x < j; x++) c = c * (n - x) / (x + 1); p += c * Math.pow(1 / 3, j) * Math.pow(2 / 3, n - j); } return p; };
HZ.party({
  id: 'dudo', name: 'Lügenbecher', cat: 'wuerfel', min: 2, max: 10, Engine: Dudo, think: [2600, 4200],
  short: 'Fünf Würfel, viele Lügen. Wie viele Vierer liegen auf dem Tisch?',
  options: [{ key: 'len', name: 'Würfel', def: 2, choices: [['3 Würfel', 'Jeder Fehler kostet einen Würfel'], ['5 Würfel', 'Jeder Fehler kostet einen Würfel, das dauert'], ['5 Würfel, hart', 'Jeder Fehler kostet so viele Würfel, wie man danebenlag']] }],
  rules: [
    'Alle würfeln gleichzeitig unter ihrem Becher. Jeder sieht nur seine eigenen Würfel.',
    'Reihum bietet ihr, wie viele Würfel mit einer bestimmten Augenzahl alle zusammen haben, zum Beispiel „vier Fünfer“.',
    'Einser sind Joker und zählen bei jeder Zahl mit.',
    'Das nächste Gebot muss höher sein: mehr Würfel, oder gleich viele Würfel mit mehr Augen.',
    'Glaubst du das Gebot nicht, ruf „Lüge!“. Alle Becher gehen hoch und es wird gezählt.',
    'Liegen genug Würfel da, hat der Zweifler verloren. Sonst hat der Bieter verloren.',
    'Wer verliert, gibt so viele Würfel ab, wie er danebenlag, mindestens einen. In den anderen Varianten ist es immer genau einer.',
    'Bei „Genau!“ muss die Zahl exakt stimmen. Dann bekommst du einen Würfel zurück, sonst verlierst du einen.',
    'Wer keine Würfel mehr hat, ist raus. Der Letzte gewinnt.',
  ],
  bot: (v) => {
    if (v.phase !== 'gebot' || v.at !== v.me) return null;
    const N = v.sum, o = N - v.d.length, have = (f) => v.d.filter(x => x === f || x === 1).length, p = (n, f) => { const k = n - have(f); return k <= 0 ? 1 : k > o ? 0 : binom(o, k); }, b = v.bid;
    if (b) { const q = p(b.n, b.f); if (q < 0.18 + HZ.random() * 0.17) return { type: 'luege' }; if (b.n - have(b.f) === Math.round(o / 3) && HZ.random() < 0.06) return { type: 'genau' }; }
    const c = [];
    for (let f = 2; f <= 6; f++) for (let n = b ? b.n : Math.max(1, Math.round(N / 3) - 2); n <= Math.min(N, (b ? b.n : Math.round(N / 3)) + 2); n++) { if (b && !(n > b.n || (n === b.n && f > b.f))) continue; const q = p(n, f); c.push([q + have(f) * 0.05 + HZ.random() * 0.22 - (b ? (n - b.n) * 0.05 : Math.abs(q - 0.7) * 0.6), n, f]); }
    if (!c.length) return { type: 'luege' };
    c.sort((x, y) => y[0] - x[0]);
    return { type: 'biet', x: `${c[0][1]},${c[0][2]}` };
  },
});
})(globalThis.HZ);
