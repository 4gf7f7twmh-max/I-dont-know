(function (HZ) {
'use strict';

// Zehntausend: sechs Würfel, Punkte rauslegen und weiterzocken oder rechtzeitig aufhören
const NAME = ['', 'Einser', 'Zweier', 'Dreier', 'Vierer', 'Fünfer', 'Sechser'], MANY = { 3: 'Drei', 4: 'Vier', 5: 'Fünf', 6: 'Sechs' };
// Wert einer Auswahl. ok: Jeder Würfel zählt mit. say: Erklärung in Worten
function wert(vals) {
  const c = [0, 0, 0, 0, 0, 0, 0], n = vals.length;
  for (const x of vals) c[x]++;
  if (n === 6 && c.slice(1).every(x => x === 1)) return { pts: 1500, ok: true, say: ['Straße 1500'] };
  let pts = 0, ok = n > 0;
  const say = [];
  for (let f = 1; f <= 6; f++) {
    if (c[f] >= 3) { const p = (f === 1 ? 1000 : f * 100) * Math.pow(2, c[f] - 3); pts += p; say.push(`${MANY[c[f]]} ${NAME[f]} ${p}`); } else if (c[f] && f === 1) { pts += 100 * c[f]; say.push(`${c[f] === 1 ? 'Eine 1' : 'Zwei Einser'} ${100 * c[f]}`); } else if (c[f] && f === 5) { pts += 50 * c[f]; say.push(`${c[f] === 1 ? 'Eine 5' : 'Zwei Fünfer'} ${50 * c[f]}`); } else if (c[f]) ok = false;
  }
  if (n === 6 && c.filter(x => x === 2).length === 3 && pts < 1000) return { pts: 1000, ok: true, say: ['Drei Pärchen 1000'] };
  return { pts, ok, say };
}
// Alles, was zählt: Plätze der Würfel
function beste(vals) {
  if (vals.length === 6 && wert(vals).ok) return vals.map((_, i) => i);
  const c = [0, 0, 0, 0, 0, 0, 0];
  for (const x of vals) c[x]++;
  return vals.map((x, i) => (x === 1 || x === 5 || c[x] >= 3 ? i : -1)).filter(i => i >= 0);
}
HZ.Z10 = { wert, beste };

class Zehntausend extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.goal = [5000, 10000][this.opts.len || 0];
    this.entry = this.opts.frei ? 0 : 350;
    this.n = 0;
    this.last = null;
    this.p.forEach(p => { p.big = 0; p.bad = 0; });
    this.at = HZ.rnd(ids.length);
    this.turn1();
  }
  turn1() {
    this.kept = 0; this.left6 = 6; this.aside = []; this.d = []; this.hot = false;
    this.to('wurf', { ask: [this.at], limit: 30000 });
    this.ev('dran', { p: this.ids[this.at] });
  }
  weiterAn() {
    if (this.last) { this.last = this.last.filter(i => i !== this.at && this.here(i)); if (!this.last.length) { this.end(); return; } this.at = this.last[0]; } else this.at = this.next(this.at, i => this.here(i));
    this.turn1();
  }
  wurf() {
    this.d = Array.from({ length: this.left6 }, () => HZ.rnd(6) + 1);
    this.n++;
    this.seed = HZ.rnd(1e9) + 1;
    if (!beste(this.d).length) {
      this.to('niete');
      this.p[this.at].bad++;
      this.lost = this.kept;
      this.wait = 4600;
      this.ev('niete', { p: this.ids[this.at], n: this.kept });
      return;
    }
    this.to('wahl', { ask: [this.at], limit: 60000 });
    this.ev('wurf', { p: this.ids[this.at] });
  }
  pick(x) {
    const s = String(x == null ? '' : x).split(',').filter(k => /^\d$/.test(k)).map(Number), l = [...new Set(s)].filter(k => k < this.d.length), w = wert(l.map(k => this.d[k]));
    if (!l.length) throw new Error('Leg mindestens einen Würfel raus, der zählt.');
    if (!w.ok) throw new Error('Da ist ein Würfel dabei, der nichts zählt.');
    return { l, w };
  }
  play(i, a) {
    if (i !== this.at) throw new Error('Gerade ist jemand anderes dran.');
    if (this.phase === 'wurf') { if (a.type === 'wurf') this.wurf(); return; }
    if (this.phase !== 'wahl') throw new Error('Moment noch.');
    if (a.type === 'weiter') {
      const { l, w } = this.pick(a.x);
      this.kept += w.pts;
      this.aside = this.aside.concat(l.map(k => this.d[k]));
      this.left6 -= l.length;
      if (!this.left6) { this.left6 = 6; this.aside = []; this.ev('heiss', { p: this.ids[i], n: this.kept }); } else this.ev('raus', { p: this.ids[i], n: w.pts });
      this.wurf();
    } else if (a.type === 'sichern') {
      const { w } = this.pick(a.x), sum = this.kept + w.pts;
      if (!this.p[i].pts && sum < this.entry) throw new Error(`Zum Einsteigen brauchst du ${this.entry} Punkte in einem Zug.`);
      this.bank(sum);
    }
  }
  bank(sum) {
    const p = this.p[this.at];
    p.pts += sum; p.big = Math.max(p.big, sum);
    const first = p.pts >= this.goal && !this.last;
    this.sum = sum;
    if (first) { const o = []; let k = this.at; for (let n = 1; n < this.ids.length; n++) { k = (k + 1) % this.ids.length; if (this.here(k)) o.push(k); } this.last = [this.at].concat(o); }
    this.to('bank');
    this.wait = 2600;
    this.ev('bank', { p: this.ids[this.at], n: sum, last: first });
  }
  step() { if (this.phase === 'niete' || this.phase === 'bank') this.weiterAn(); }
  full() {
    if (this.phase === 'wurf') { this.wurf(); return; }
    if (this.phase !== 'wahl') return;
    const l = beste(this.d), sum = this.kept + wert(l.map(k => this.d[k])).pts;
    if (this.p[this.at].pts || sum >= this.entry) this.bank(sum); else { this.lost = sum; this.to('niete'); this.wait = 2600; this.ev('niete', { p: this.ids[this.at], n: sum, zeit: true }); }
  }
  left(i) { if (this.last) this.last = this.last.filter(k => k !== i); if (i === this.at && !this.wait) { if (this.all().length < 2) return; if (this.last) { if (!this.last.length) { this.end(); return; } this.at = this.last[0]; } else this.at = this.next(i, k => this.here(k)); this.turn1(); } }
  end() {
    const info = {};
    for (const x of this.ranking()) { const p = this.p[x.i]; info[this.ids[x.i]] = `${p.pts} Punkte, bester Zug ${p.big}`; }
    super.end({ info });
  }
  see() { return { at: this.at, d: this.d, n: this.n, seed: this.seed || 1, kept: this.kept, left: this.left6, aside: this.aside, goal: this.goal, entry: this.entry, last: !!this.last, lost: this.phase === 'niete' ? this.lost : 0, sum: this.phase === 'bank' ? this.sum : 0 }; }
}
HZ.party({
  id: 'zehntausend', name: 'Zehntausend', cat: 'wuerfel', min: 2, max: 10, Engine: Zehntausend, think: [2600, 2600],
  short: 'Sechs Würfel. Weiterzocken oder die Punkte sichern?',
  options: [
    { key: 'len', name: 'Ziel', def: 0, choices: [['Bis 5.000', 'Rund eine Viertelstunde'], ['Bis 10.000', 'Das volle Spiel']] },
    { key: 'frei', name: 'Freier Einstieg', hint: 'Ohne die Regel, dass der erste Zug mindestens 350 Punkte bringen muss.', def: false },
  ],
  rules: [
    'Du würfelst mit sechs Würfeln. Leg mindestens einen raus, der zählt.',
    'Eine 1 zählt 100, eine 5 zählt 50. Drei Gleiche zählen das Hundertfache ihrer Augen, drei Einser 1000.',
    'Jeder weitere Gleiche im selben Wurf verdoppelt: vier Dreier sind 600, fünf Dreier 1200.',
    'Eine Straße von 1 bis 6 zählt 1500, drei Pärchen zählen 1000.',
    'Danach entscheidest du: mit den restlichen Würfeln weiterspielen oder die Punkte sichern.',
    'Zählt in einem Wurf nichts, sind alle Punkte aus diesem Zug weg.',
    'Hast du alle sechs rausgelegt, darfst du mit allen sechs neu würfeln.',
    'Für den Einstieg brauchst du 350 Punkte in einem Zug. Erreicht jemand das Ziel, haben alle anderen noch einen Zug.',
  ],
  bot: (v) => {
    if (v.at !== v.me) return null;
    if (v.phase === 'wurf') return { type: 'wurf' };
    if (v.phase !== 'wahl') return null;
    const l = beste(v.d), w = wert(l.map(k => v.d[k])), my = v.seats[v.me].pts, top = Math.max(...v.seats.map((s, i) => (i === v.me || s.gone ? 0 : s.pts)));
    let sel = l, sum = v.kept + w.pts, left = v.left - l.length;
    // Lieber einen Würfel mehr behalten, wenn nur Kleinkram liegt
    if (left && left <= 3 && l.length > 1 && w.pts <= 200) { const k = l.find(j => v.d[j] === 1) !== undefined ? l.find(j => v.d[j] === 1) : l[0], q = wert([v.d[k]]).pts; if (v.kept + q < 350) { sel = [k]; left = v.left - 1; sum = v.kept + q; } }
    const x = sel.join(','), all = l.join(','), sure = v.kept + w.pts, can = my || sure >= v.entry;
    if (!can) return { type: 'weiter', x };
    if (v.last && my + sure <= top) return { type: 'weiter', x };
    const line = left === 0 ? 2600 : left >= 5 ? 1200 : left === 4 ? 700 : left === 3 ? 400 : left === 2 ? 250 : 200;
    return sum < line ? { type: 'weiter', x } : { type: 'sichern', x: all };
  },
});
})(globalThis.HZ);
