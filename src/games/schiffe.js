(function (HZ) {
'use strict';

// Schiffe versenken im Kreis: Jeder schießt auf den Nachbarn, alle feuern gleichzeitig. Wer als Letzter schwimmt, gewinnt
const kreuz = (c, g) => { const x = c % g, y = (c / g) | 0, l = []; if (x) l.push(c - 1); if (x < g - 1) l.push(c + 1); if (y) l.push(c - g); if (y < g - 1) l.push(c + g); return l; };
const rund = (c, g) => { const x = c % g, y = (c / g) | 0, l = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if ((a || b) && x + a >= 0 && x + a < g && y + b >= 0 && y + b < g) l.push(c + a + b * g); return l; };
function flotte(g, laengen) {
  for (;;) {
    const l = [], zu = new Set();
    for (const n of laengen) {
      let s = null;
      for (let t = 0; t < 80 && !s; t++) {
        const q = HZ.rnd(2), x = HZ.rnd(g - (q ? 0 : n - 1)), y = HZ.rnd(g - (q ? n - 1 : 0)), z = Array.from({ length: n }, (_, k) => x + y * g + k * (q ? g : 1));
        if (!z.some(c => zu.has(c))) s = z;
      }
      if (!s) break;
      l.push(s);
      for (const c of s) { zu.add(c); rund(c, g).forEach(k => zu.add(k)); }
    }
    if (l.length === laengen.length) return l;
  }
}
class Schiffe extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.gr = [6, 8][this.opts.len || 0];
    this.lang = this.gr === 6 ? [3, 2, 2, 1] : [4, 3, 3, 2, 2];
    this.meer = ids.map(() => flotte(this.gr, this.lang));
    this.sch = ids.map(() => ({}));
    this.ring = HZ.shuffle(this.all());
    this.letzt = [];
    this.to('bau', { ask: this.all(), limit: 25000 });
    this.ev('bau', {});
  }
  ziel(i) { const k = this.ring.indexOf(i); return k < 0 || this.ring.length < 2 ? -1 : this.ring[(k + 1) % this.ring.length]; }
  heil(i) { return this.meer[i].reduce((n, s) => n + s.filter(c => !this.sch[i][c]).length, 0); }
  weg(i, s) { return s.every(c => this.sch[i][c]); }
  // Was man von einem Meer sieht: 0 unbekannt, 1 Wasser, 2 Treffer, 3 versenkt, 4 sicher Wasser neben einem Wrack
  sicht(i) {
    const f = Array.from({ length: this.gr * this.gr }, (_, c) => (this.sch[i][c] === undefined ? 0 : this.sch[i][c] ? 2 : 1));
    for (const s of this.meer[i]) if (this.weg(i, s)) for (const c of s) { f[c] = 3; for (const k of rund(c, this.gr)) if (!f[k]) f[k] = 4; }
    return f;
  }
  play(i, a) {
    if (this.phase === 'bau') {
      if (!this.ask.includes(i) || this.in[i] !== undefined) throw new Error('Deine Flotte steht schon.');
      if (a.type === 'neu') { this.meer[i] = flotte(this.gr, this.lang); return; }
      if (a.type === 'fertig') { this.put(i, 1); return; }
    }
    if (this.phase !== 'feuer' || a.type !== 'schuss') throw new Error('Moment noch.');
    const z = this.ziel(i), c = Math.floor(+a.x);
    if (z < 0 || !(c >= 0 && c < this.gr * this.gr)) throw new Error('Tipp auf ein Feld.');
    if (this.sch[z][c] !== undefined) throw new Error('Da hast du schon hingeschossen.');
    this.put(i, c);
  }
  runde() {
    this.ring = this.ring.filter(i => this.here(i));
    if (this.ring.length < 2) { this.schluss(); return; }
    this.round++;
    this.to('feuer', { ask: this.ring.slice(), limit: 15000 });
    this.ev('feuer', {});
  }
  full() {
    if (this.phase === 'bau') { this.runde(); return; }
    if (this.phase !== 'feuer') return;
    const l = [], tot = [];
    for (const i of this.ring) {
      const z = this.ziel(i);
      let c = this.in[i];
      // Wer zu lange überlegt, für den schießt der Wirt irgendwohin
      if (c === undefined || c === null) { const f = this.sicht(z), frei = f.map((x, k) => (x ? -1 : k)).filter(k => k >= 0); c = frei.length ? HZ.pick(frei) : -1; }
      if (c < 0) continue;
      const s = this.meer[z].find(q => q.includes(c));
      this.sch[z][c] = s ? 1 : 0;
      let r = 0;
      if (s) { r = 1; this.add(i, 1); if (this.weg(z, s)) { r = 2; this.add(i, 2); if (!this.heil(z)) { r = 3; tot.push(z); } } }
      l.push([this.ids[i], this.ids[z], c, r]);
    }
    this.letzt = l;
    this.alt = this.ring.slice();
    this.ring = this.ring.filter(i => !tot.includes(i));
    this.to('knall');
    this.wait = tot.length ? 3600 : l.some(x => x[3] > 1) ? 2700 : 2000;
    this.ev('knall', { l });
  }
  step() { if (this.phase === 'knall') this.runde(); }
  schluss() {
    const s = this.ring[0], info = {};
    if (s !== undefined) this.add(s, 10);
    this.ids.forEach((id, i) => { info[id] = i === s ? `Flotte gerettet, ${this.p[i].pts} Punkte` : `${this.p[i].pts} Punkte`; });
    this.end({ info });
  }
  left(i) { this.ring = this.ring.filter(k => k !== i); }
  see(i) {
    const nach = this.phase === 'knall' ? this.alt : this.ring, wer = nach.includes(i) ? i : nach[0], k = nach.indexOf(wer), z = nach.length > 1 ? nach[(k + 1) % nach.length] : -1;
    return {
      gr: this.gr, ring: this.ring, wer: wer === undefined ? -1 : wer, ziel: z, feld: z >= 0 && this.phase !== 'bau' ? this.sicht(z) : null,
      wrack: z >= 0 ? this.meer[z].filter(s => this.weg(z, s)) : [], lang: this.lang, mein: i >= 0 ? { s: this.meer[i], f: this.sicht(i) } : null,
      rest: this.ids.map((_, q) => this.heil(q)), wahl: i >= 0 && this.phase === 'feuer' && this.in[i] !== undefined ? this.in[i] : -1,
    };
  }
}
HZ.party({
  id: 'schiffe', name: 'Schiffe versenken', cat: 'grips', min: 2, max: 12, Engine: Schiffe, think: [900, 2600],
  short: 'Jeder schießt auf den Nachbarn, alle gleichzeitig. Wer schwimmt am längsten?',
  options: [{ key: 'len', name: 'Meer', def: 0, choices: [['Kleines Meer', '6 mal 6 Felder, vier Schiffe'], ['Großes Meer', '8 mal 8 Felder, fünf Schiffe']] }],
  rules: [
    'Deine Schiffe liegen schon im Wasser. Gefällt dir die Aufstellung nicht, lass sie neu verteilen.',
    'Ihr sitzt im Kreis: Du schießt auf den Nächsten, und auf dich schießt der vor dir.',
    'In jeder Runde feuern alle gleichzeitig einen Schuss ab. Tipp dafür auf ein Feld im fremden Meer.',
    'Ein Treffer bringt einen Punkt, ein versenktes Schiff zwei dazu. Schiffe berühren sich nie, auch nicht über Eck.',
    'Sind alle Schiffe eines Spielers versenkt, ist er raus. Dann bekommst du seinen Nachbarn als Ziel.',
    'Wer als Letzter schwimmt, bekommt zehn Punkte extra.',
  ],
  soft: () => true,
  bot: (v) => {
    const s = v.seats[v.me];
    if (!s.ask || s.done) return null;
    if (v.phase === 'bau') return { type: 'fertig' };
    if (v.phase !== 'feuer' || !v.feld) return null;
    const g = v.gr, f = v.feld, wund = f.map((x, c) => (x === 2 ? c : -1)).filter(c => c >= 0);
    let l = [];
    if (wund.length > 1) { const d = Math.abs(wund[0] - wund[1]) === 1 ? 1 : g; l = wund.flatMap(c => [c - d, c + d]).filter(c => wund.some(w => kreuz(w, g).includes(c)) && f[c] === 0); }
    if (!l.length) l = wund.flatMap(c => kreuz(c, g)).filter(c => f[c] === 0);
    if (!l.length) { l = f.map((x, c) => (x === 0 && (c % g + ((c / g) | 0)) % 2 === 0 ? c : -1)).filter(c => c >= 0); }
    if (!l.length) l = f.map((x, c) => (x === 0 ? c : -1)).filter(c => c >= 0);
    return l.length ? { type: 'schuss', x: HZ.pick(l) } : null;
  },
});
Object.assign(HZ.games.schiffe, { flotte, rund });
})(globalThis.HZ);
