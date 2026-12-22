(function (HZ) {
'use strict';

// Pärchen: verdeckte Karten, zwei aufdecken, gleiche behalten
const MOTIV = ['wop', 'nie', 'kartoffel', 'fuffziger', 'werwolf', 'scharade', 'schnick', 'maexchen', 'zehntausend', 'sport', 'quiz', 'schaetzen', 'lexikon', 'gedanke', 'slf', 'malen', 'post', 'stuhl', 'busfahrer', 'bingo', 'galgen', 'kaestchen', 'poker', 'schwimmen', 'luegen'];
class Paare extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    const g = this.opts.size === undefined ? 1 : this.opts.size;
    [this.w, this.h] = [[4, 5], [5, 6], [6, 7]][g];
    const n = this.w * this.h / 2, m = HZ.shuffle(MOTIV.slice()).slice(0, n);
    this.kk = HZ.shuffle(m.concat(m));
    this.weg = this.kk.map(() => -1);
    this.auf = [];
    this.kennt = {};                          // was schon mal offen lag: Platz -> Zug, für die Computer
    this.zug = 0;
    this.cur = HZ.pick(this.all());
    this.dran();
  }
  dran() { this.zug++; this.auf = []; this.to('zug', { ask: [this.cur], limit: 25000 }); }
  weiter() { const n = this.p.length; for (let k = 1; k <= n; k++) { const i = (this.cur + k) % n; if (this.here(i)) { this.cur = i; break; } } this.dran(); }
  play(i, a) {
    if (this.phase !== 'zug' || a.type !== 'auf') throw new Error('Moment noch.');
    if (i !== this.cur) throw new Error('Du bist nicht dran.');
    const k = Math.floor(+a.x);
    if (!(k >= 0 && k < this.kk.length) || this.weg[k] >= 0 || this.auf.includes(k)) return;
    this.dreh(k);
  }
  dreh(k) {
    this.auf.push(k);
    this.kennt[k] = this.zug;
    this.ev('auf', { p: this.ids[this.cur], k, n: this.auf.length });
    if (this.auf.length < 2) { this.limit = 25000; this.ph++; return; }
    const [a, b] = this.auf, ok = this.kk[a] === this.kk[b];
    this.ok = ok;
    if (ok) { this.weg[a] = this.weg[b] = this.cur; this.add(this.cur, 1); this.ev('paar', { p: this.ids[this.cur] }); } else this.ev('nix', { p: this.ids[this.cur] });
    this.to('zeig');
    this.wait = ok ? 1300 : 2100;
  }
  // Zeit um: der Zufall dreht um
  full() { if (this.phase === 'zug') { const l = this.kk.map((_, k) => k).filter(k => this.weg[k] < 0 && !this.auf.includes(k)); this.dreh(HZ.pick(l)); } }
  step() {
    if (this.phase !== 'zeig') return;
    if (this.weg.every(x => x >= 0)) { this.auf = []; this.end(); return; }
    if (this.ok && this.here(this.cur)) this.dran(); else this.weiter();
  }
  left(i) { if (this.phase === 'zug' && i === this.cur) this.weiter(); }
  unit(n) { return n === 1 ? 'Paar' : 'Paare'; }
  see() { return { w: this.w, h: this.h, weg: this.weg, auf: this.auf, bild: this.kk.map((m, k) => (this.auf.includes(k) || this.weg[k] >= 0 ? m : '')), cur: this.cur, ok: this.phase === 'zeig' ? !!this.ok : null }; }
}
HZ.party({
  id: 'paare', name: 'Pärchen', cat: 'grips', min: 2, max: 8, Engine: Paare, think: [900, 900],
  short: 'Zwei Karten aufdecken. Passen sie zusammen, gehören sie dir.',
  options: [{ key: 'size', name: 'Karten', def: 1, choices: [['20 Karten', 'Zehn Paare, für zwei Leute oder kleine Kinder'], ['30 Karten', 'Fünfzehn Paare'], ['42 Karten', 'Einundzwanzig Paare, für gute Köpfe']] }],
  rules: [
    'Alle Karten liegen verdeckt. Jedes Bild gibt es genau zweimal.',
    'Wer dran ist, tippt zwei Karten an.',
    'Zeigen beide dasselbe Bild, bekommst du das Paar und bist gleich noch mal dran.',
    'Sonst drehen sie sich wieder um und der Nächste ist dran. Gut merken!',
    'Sind alle Karten weg, gewinnt, wer die meisten Paare hat.',
  ],
  bot: (v, g) => {
    if (v.phase !== 'zug' || v.cur !== v.me || !g) return null;
    const frei = g.kk.map((_, k) => k).filter(k => g.weg[k] < 0 && !g.auf.includes(k));
    // Computer vergessen: je länger es her ist, desto eher
    const weiss = frei.filter(k => g.kennt[k] !== undefined && HZ.random() < Math.max(0.25, 0.86 - (g.zug - g.kennt[k]) * 0.05));
    if (g.auf.length) { const q = weiss.find(k => g.kk[k] === g.kk[g.auf[0]]); return { type: 'auf', x: q !== undefined ? q : HZ.pick(frei.filter(k => g.kennt[k] === undefined).concat(frei.length < 3 ? frei : [])) || HZ.pick(frei) }; }
    for (const a of weiss) if (weiss.some(b => b !== a && g.kk[b] === g.kk[a])) return { type: 'auf', x: a };
    const neu = frei.filter(k => g.kennt[k] === undefined);
    return { type: 'auf', x: HZ.pick(neu.length ? neu : frei) };
  },
});
})(globalThis.HZ);
