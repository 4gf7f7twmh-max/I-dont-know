(function (HZ) {
'use strict';

// Mäxchen: heimlich würfeln, etwas ansagen, weitergeben. Wer erwischt wird oder zu Unrecht zweifelt, verliert einen Deckel.
const ORDER = [31, 32, 41, 42, 43, 51, 52, 53, 54, 61, 62, 63, 64, 65, 11, 22, 33, 44, 55, 66, 21];
const rang = (n) => ORDER.indexOf(n);
HZ.MAX = { ORDER, rang, name: (n) => (n === 21 ? 'Mäxchen' : n % 11 === 0 ? `${['', 'Einser', 'Zweier', 'Dreier', 'Vierer', 'Fünfer', 'Sechser'][n / 11]}pasch` : String(n)) };
// So wahrscheinlich ist ein Wurf, der mindestens so gut ist
const chance = (n) => ORDER.slice(rang(n)).reduce((s, x) => s + (x % 11 === 0 ? 1 : 2), 0) / 36;

class Maexchen extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    const l = [3, 5, 7][this.opts.len || 0];
    this.p.forEach(p => { p.leb = l; p.aus = 0; p.lug = 0; });
    this.max = l;
    this.n = 0;
    this.at = HZ.rnd(ids.length);
    this.runde();
  }
  lebt(i) { return this.here(i) && this.p[i].leb > 0; }
  live() { return this.all().filter(i => this.p[i].leb > 0); }
  runde() {
    if (this.live().length < 2) { this.end(); return; }
    this.round++;
    if (!this.lebt(this.at)) this.at = this.next(this.at, i => this.lebt(i));
    this.say = 0; this.from = -1; this.d = null; this.res = null; this.chain = [];
    this.to('wurf', { ask: [this.at], limit: 30000 });
    this.ev('runde', { p: this.ids[this.at] });
  }
  wurf() {
    const a = HZ.rnd(6) + 1, b = HZ.rnd(6) + 1;
    this.d = a > b ? a * 10 + b : b * 10 + a;
    if (this.d === 12) this.d = 21;
    this.n++;
    this.to('sagen', { ask: [this.at], limit: 45000 });
    this.ev('wurf', { p: this.ids[this.at] });
  }
  play(i, a) {
    if (i !== this.at) throw new Error(this.phase === 'auf' ? 'Moment noch.' : 'Gerade ist jemand anderes dran.');
    if (this.phase === 'wurf') { if (a.type === 'wurf') this.wurf(); return; }
    if (this.phase === 'sagen') {
      if (a.type !== 'sag') return;
      const x = +a.x;
      if (rang(x) < 0) throw new Error('Das gibt es nicht.');
      if (rang(x) <= rang(this.say)) throw new Error(`Du musst mehr als ${HZ.MAX.name(this.say)} ansagen.`);
      this.sag(x);
      return;
    }
    if (this.phase === 'glaub') {
      if (a.type === 'hoch') this.auf();
      else if (a.type === 'glaub') { if (this.say === 21) this.kneif(); else this.wurf(); }
    }
  }
  sag(x) {
    if (x !== this.d && rang(x) > rang(this.d)) this.p[this.at].lug++;
    this.say = x;
    this.from = this.at;
    this.chain.push({ i: this.at, x });
    if (this.chain.length > 8) this.chain.shift();
    this.ev('sagt', { p: this.ids[this.at], x });
    this.at = this.next(this.at, i => this.lebt(i));
    this.to('glaub', { ask: [this.at], limit: 30000 });
  }
  // Ein Mäxchen kann man nicht überbieten: glauben kostet einen Deckel, zu Unrecht zweifeln zwei
  kneif() { this.res = { d: 0, say: 21, lie: false, loser: this.at, cost: 1, by: this.at, from: this.from }; this.pay(); }
  auf() {
    const lie = rang(this.d) < rang(this.say);
    this.res = { d: this.d, say: this.say, lie, loser: lie ? this.from : this.at, cost: this.say === 21 ? 2 : 1, by: this.at, from: this.from };
    this.pay();
  }
  pay() {
    const r = this.res, p = this.p[r.loser];
    p.leb = Math.max(0, p.leb - r.cost);
    r.out = p.leb === 0;
    if (r.out) p.aus = this.ids.length - this.live().length;
    this.to('auf');
    this.wait = r.d ? 6000 : 3600;
    this.ev('auf', { p: this.ids[r.by], from: this.ids[r.from], lie: r.lie, d: r.d, say: r.say, loser: this.ids[r.loser], cost: r.cost, out: r.out });
  }
  step() { if (this.phase !== 'auf') return; this.at = this.res.loser; this.runde(); }
  // Zeit um oder Handy weg
  full() {
    if (this.phase === 'wurf') this.wurf();
    else if (this.phase === 'sagen') this.sag(rang(this.d) > rang(this.say) ? this.d : ORDER[rang(this.say) + 1]);
    else if (this.phase === 'glaub') this.auf();
  }
  left(i) {
    if (this.live().length < 2) { this.end(); return; }
    if (this.phase !== 'auf' && (i === this.at || i === this.from)) { this.at = this.lebt(this.at) ? this.at : this.next(this.at, k => this.lebt(k)); this.runde(); }
  }
  end() {
    const key = (i) => (this.p[i].gone ? -1 : this.p[i].leb > 0 ? 1000 + this.p[i].leb : this.p[i].aus), o = this.p.map((_, i) => i).sort((a, b) => key(b) - key(a)), info = {};
    for (const i of o) { const p = this.p[i]; info[this.ids[i]] = p.gone ? 'ist gegangen' : `${p.leb ? `${p.leb} ${p.leb === 1 ? 'Deckel' : 'Deckel'} übrig` : 'alle Deckel weg'}, ${p.lug} Mal geschwindelt`; }
    this.finish({ order: o.map(i => this.ids[i]), info, winner: this.ids[o[0]], loser: null });
  }
  see(i) {
    const z = this.phase === 'auf';
    return { at: this.at, from: this.from, say: this.say, n: this.n, max: this.max, leb: this.p.map(p => p.leb), chain: this.chain, d: (z && this.res.d) || (this.phase === 'sagen' && i === this.at) ? this.d : 0, res: z ? this.res : null };
  }
}
HZ.party({
  id: 'maexchen', name: 'Mäxchen', cat: 'wuerfel', min: 2, max: 12, Engine: Maexchen, think: [2000, 3600],
  short: 'Zwei Würfel unterm Becher. Sag die Wahrheit oder lüg eiskalt.',
  options: [{ key: 'len', name: 'Bierdeckel', def: 0, choices: [['3 Deckel', 'Rund zehn Minuten'], ['5 Deckel', 'Rund zwanzig Minuten'], ['7 Deckel', 'Für Ausdauernde']] }],
  rules: [
    'Du würfelst mit zwei Würfeln verdeckt unter dem Becher. Nur du siehst sie.',
    'Der höhere Würfel zählt als Zehner: 5 und 3 sind 53. Danach kommen die Päsche von 11 bis 66. Ganz oben steht das Mäxchen, das ist 2 und 1.',
    'Sag an, was du hast, oder lüg. Es muss aber höher sein als die Ansage davor.',
    'Der Nächste glaubt dir und würfelt selbst, oder er deckt auf.',
    'Aufgedeckt und gelogen: Der Lügner verliert einen Bierdeckel. War es die Wahrheit, verliert ihn der Zweifler.',
    'Beim Mäxchen geht es um zwei Deckel. Wer es lieber glaubt, gibt ohne Nachsehen einen ab.',
    'Wer keine Deckel mehr hat, ist raus. Der Letzte gewinnt.',
  ],
  bot: (v) => {
    if (v.at !== v.me) return null;
    if (v.phase === 'wurf') return { type: 'wurf' };
    if (v.phase === 'glaub') {
      const c = chance(v.say), prev = v.chain.length > 1 ? v.chain[v.chain.length - 2].x : 0, near = prev ? rang(v.say) - rang(prev) : 9;
      const doubt = v.say === 21 ? 0.6 : Math.max(0.02, Math.min(0.92, 0.82 - c * 1.55 + (near === 1 ? 0.12 : 0)));
      return { type: HZ.random() < doubt ? 'hoch' : 'glaub' };
    }
    if (v.phase === 'sagen') {
      const r = rang(v.d), s = rang(v.say);
      if (r > s && (HZ.random() < 0.84 || r >= 18)) return { type: 'sag', x: v.d };
      const lo = Math.max(s + 1, r > s ? r + 1 : 0), k = Math.min(20, lo + Math.floor(Math.pow(HZ.random(), 1.8) * 5));
      return { type: 'sag', x: ORDER[Math.min(k, lo > 19 ? 20 : 19)] };
    }
    return null;
  },
});
})(globalThis.HZ);
