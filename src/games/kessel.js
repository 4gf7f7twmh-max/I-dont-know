(function (HZ) {
'use strict';

// Teekesselchen: Ein Wort hat zwei Bedeutungen. Abwechselnd kommt aus jedem Kessel ein Hinweis, alle raten gleichzeitig.
const TAKT = 8500, N = 6;
class Kessel extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.rounds = [6, 10, 15][this.opts.len || 0];
    this.p.forEach(p => { p.hit = 0; });
    this.next1();
  }
  next1() {
    if (this.round >= this.rounds) { this.end(); return; }
    this.round++;
    const d = this.draw(HZ.content.kessel, 'tee');
    this.d = HZ.random() < 0.5 ? d : { w: d.w, a: d.b, b: d.a };
    this.n = 0; this.got = []; this.gain = null;
    this.tipp();
  }
  has(i) { return this.got.some(x => x[0] === i); }
  tipp() {
    this.n++;
    this.to('rate', { ask: this.all().filter(i => !this.has(i)), limit: this.n >= N ? 15000 : TAKT, hard: true });
    this.ev('tipp', { n: this.n });
  }
  play(i, a) {
    if (this.phase !== 'rate') throw new Error('Moment noch.');
    if (a.type !== 'rate') return;
    if (this.has(i)) throw new Error('Du hast es schon erraten.');
    const w = this.d.w, t = HZ.cleanText(a.x, 40), f = HZ.fold(t).replace(/ /g, ''), z = HZ.fold(w).replace(/ /g, '');
    if (!f) return;
    if (HZ.alike(t, w)) {
      this.got.push([i, this.n]);
      this.ev('hat', { p: this.ids[i], n: this.got.length, x: N + 1 - this.n });
      this.put(i, this.n);
      // Fehlen nur noch Computer, muss niemand auf sie warten
      if (this.phase === 'rate' && !this.bot[i] && !this.open().some(k => !this.bot[k])) this.full();
    } else if ((z.length > 3 && f.length > z.length + 2 && f.endsWith(z)) || (f.length > 3 && HZ.dist(f, z) === 1)) this.ev('nah', { p: this.ids[i] });
    else this.ev('rate', { p: this.ids[i], t });
  }
  full() {
    if (this.phase === 'zeig') { this.next1(); return; }
    const left = this.all().filter(i => !this.has(i)), wer = this.got.some(x => !this.bot[x[0]]);
    if (this.n < N && left.length && !(wer && left.every(i => this.bot[i]))) { this.tipp(); return; }
    const g = {};
    for (const [i, n] of this.got) { g[i] = N + 1 - n; this.p[i].hit++; this.add(i, g[i]); }
    this.gain = g;
    this.to('zeig', { limit: 12000 });
    this.ev('zeig', { w: this.d.w, n: this.got.length });
  }
  end() {
    const info = {};
    for (const x of this.ranking()) { const p = this.p[x.i]; info[this.ids[x.i]] = `${p.pts} ${this.unit(p.pts)}, ${p.hit} Mal erraten`; }
    super.end({ info });
  }
  see(i) {
    const z = this.phase === 'zeig', w = this.d.w;
    return {
      n: this.n, a: this.d.a.slice(1, z ? 4 : 1 + Math.ceil(this.n / 2)), b: this.d.b.slice(1, z ? 4 : 1 + Math.floor(this.n / 2)),
      word: z || (i >= 0 && this.has(i)) ? w : '', ba: z ? this.d.a[0] : '', bb: z ? this.d.b[0] : '', mask: this.n >= N ? w[0] + '_'.repeat(w.length - 1) : '',
      got: this.got.map(x => x[0]), gain: this.gain,
    };
  }
}
HZ.party({
  id: 'kessel', name: 'Teekesselchen', cat: 'grips', min: 2, max: 20, Engine: Kessel, think: [1500, 4000],
  short: 'Ein Wort, zwei Bedeutungen. Wer errät es mit den wenigsten Hinweisen?',
  options: [{ key: 'len', name: 'Länge', def: 0, choices: [['6 Wörter', 'Eine schnelle Runde'], ['10 Wörter', 'Etwas länger'], ['15 Wörter', 'Für Leute, die gern Tee trinken']] }],
  rules: [
    'Gesucht wird ein Wort, das zwei ganz verschiedene Dinge heißt, zum Beispiel Bank: zum Sitzen und fürs Geld.',
    'Auf dem Tisch stehen zwei Kessel. Jeder beschreibt eine der beiden Bedeutungen.',
    'Abwechselnd kommt aus jedem Kessel ein Hinweis, erst schwer, dann immer leichter. Es gibt sechs Hinweise.',
    'Weißt du das Wort, tippst du es ein. Falsch raten kostet nichts, und du darfst es so oft versuchen, wie du willst.',
    'Beim ersten Hinweis bekommst du 6 Punkte, beim zweiten 5 und so weiter. Beim letzten ist es noch 1 Punkt.',
    'Mit dem letzten Hinweis verrät die App den ersten Buchstaben und wie lang das Wort ist.',
    'Wer nach allen Wörtern die meisten Punkte hat, gewinnt.',
  ],
  soft: (v, a) => a.type === 'rate',
  bot: (v, g) => {
    if (v.phase !== 'rate' || v.me < 0) return null;
    const p = g.p[v.me], key = g.round * 10 + g.n;
    if (p.key !== key) { p.key = key; p.will = HZ.random(); return { later: 1500 + HZ.random() * 5000 }; }
    if (p.will < [0.02, 0.06, 0.13, 0.22, 0.32, 0.42][g.n - 1]) return { type: 'rate', x: g.d.w };
    if (p.will > 0.88) { p.will = 0.6; return { type: 'rate', x: HZ.pick(HZ.content.kessel).w }; }
    return { later: 3000 };
  },
});
})(globalThis.HZ);
