(function (HZ) {
'use strict';

// Bingo: Der Wirt zieht Kugeln, jeder streicht auf der eigenen Karte an und muss selbst rufen
const memo = {};
const lines = (n) => memo[n] || (memo[n] = [
  ...Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => r * n + c)),
  ...Array.from({ length: n }, (_, c) => Array.from({ length: n }, (_, r) => r * n + c)),
  Array.from({ length: n }, (_, k) => k * n + k), Array.from({ length: n }, (_, k) => k * n + n - 1 - k),
]);
class Bingo extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    const big = (this.opts.size || 0) === 1;
    this.n = big ? 5 : 3;
    this.max = big ? 75 : 30;
    this.rounds = big ? 2 : 3;
    this.auf();
  }
  auf() {
    const n = this.n, per = this.max / n;
    this.round++;
    this.topf = HZ.shuffle(Array.from({ length: this.max }, (_, k) => k + 1));
    this.raus = [];
    this.win = [];
    this.p.forEach(p => {
      p.c = Array(n * n).fill(0);
      for (let c = 0; c < n; c++) HZ.shuffle(Array.from({ length: per }, (_, k) => c * per + k + 1)).slice(0, n).sort((a, b) => a - b).forEach((x, r) => { p.c[r * n + c] = x; });
      if (n === 5) p.c[12] = 0;
      p.lock = 0;
    });
    this.to('neu');
    this.wait = 4200;
    this.ev('neu', { r: this.round });
  }
  zieh() {
    this.raus.push(this.topf.pop());
    this.to('zug', { limit: this.n === 3 ? 5600 : 4800, hard: true, dark: true });
    this.ev('zug', { x: this.raus[this.raus.length - 1] });
  }
  linie(i) { const c = this.p[i].c; return lines(this.n).find(l => l.every(k => !c[k] || this.raus.includes(c[k]))) || null; }
  canMore() { return this.phase === 'bingo'; }
  play(i, a) {
    if (a.type !== 'bingo' || (this.phase !== 'zug' && this.phase !== 'bingo')) throw new Error('Moment noch.');
    if (this.win.includes(i)) return;
    const p = this.p[i];
    if (this.raus.length < p.lock) throw new Error('Du setzt noch eine Kugel aus.');
    if (this.linie(i)) { this.ruf([i]); return; }
    if (this.phase === 'bingo') throw new Error('Dir fehlt noch was.');
    p.lock = this.raus.length + 2;
    this.ev('falsch', { p: this.ids[i] });
  }
  ruf(l) {
    const first = !this.win.length;
    for (const i of l) { this.win.push(i); this.add(i, first ? 3 : 2); }
    if (first) this.to('bingo', { limit: 9000 });
    this.ev('bingo', { p: l.map(i => this.ids[i]), first });
  }
  full() {
    if (this.phase === 'zug') {
      // Computer rufen erst, wenn die nächste Kugel dran wäre. Wer aufpasst, ist schneller
      const b = this.all().filter(i => this.bot[i] && this.linie(i));
      if (b.length) this.ruf(b); else if (this.topf.length) this.zieh(); else { this.to('bingo', { limit: 6000 }); this.ev('leer', {}); }
    } else if (this.phase === 'bingo') { if (this.round >= this.rounds) this.end(); else this.auf(); }
  }
  step() { if (this.phase === 'neu') this.zieh(); }
  see(i) {
    const w = this.phase === 'bingo' && this.win.length ? this.win[0] : -1;
    return { n: this.n, max: this.max, raus: this.raus, win: this.win, lock: i >= 0 ? this.p[i].lock : 0, card: i >= 0 ? this.p[i].c : null, show: w >= 0 ? { i: w, c: this.p[w].c, l: this.linie(w) } : null };
  }
}
HZ.bingoLinien = lines;
HZ.party({
  id: 'bingo', name: 'Bingo', cat: 'party', min: 2, max: 20, Engine: Bingo, think: [1000, 1500],
  short: 'Der Wirt zieht Kugeln, du stempelst. Wer zuerst eine Reihe voll hat, ruft.',
  options: [{ key: 'size', name: 'Karte', def: 0, choices: [['Klein, 3 mal 3', 'Drei flotte Runden mit Zahlen bis 30'], ['Groß, 5 mal 5', 'Zwei Runden mit Zahlen bis 75, die Mitte ist frei']] }],
  rules: [
    'Jeder hat eine eigene Karte mit anderen Zahlen.',
    'Der Wirt zieht alle paar Sekunden eine Kugel. Steht die Zahl auf deiner Karte, tipp sie an und sie wird gestempelt.',
    'Ist eine Reihe voll (waagerecht, senkrecht oder schräg), drück sofort auf Bingo. Das Spiel sagt dir nicht Bescheid.',
    'Hast du eine Zahl verpasst, kannst du sie jederzeit nachstempeln.',
    'Das erste Bingo bringt drei Punkte. Wer in derselben Pause auch eine volle Reihe hat und ruft, bekommt zwei.',
    'Rufst du falsch, darfst du zwei Kugeln lang nicht rufen.',
  ],
  soft: () => true,
  bot: () => null,
});
})(globalThis.HZ);
