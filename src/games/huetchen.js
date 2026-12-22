(function (HZ) {
'use strict';

// Hütchenspiel: Der Wirt schiebt die Becher durcheinander, alle tippen gleichzeitig, wo die Kugel liegt
const platz = (pos, sw) => sw.reduce((p, [a, b]) => (p === a ? b : p === b ? a : p), pos);
class Huetchen extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.rounds = [6, 10][this.opts.len || 0];
    this.zeig();
  }
  zeig() {
    if (this.round >= this.rounds) { this.end(); return; }
    this.round++;
    const r = this.round + (this.opts.schwer ? 3 : 0);
    this.n = r < 4 ? 3 : r < 8 ? 4 : 5;
    this.pos = HZ.rnd(this.n);
    this.ms = Math.max(190, Math.round(620 * Math.pow(0.86, r - 1)));
    this.sw = [];
    let alt = '';
    for (let k = 0, m = 4 + r + HZ.rnd(3); k < m; k++) {
      let a, b, s;
      // Nie zweimal hintereinander dasselbe Paar, und die Kugel soll oft genug mitlaufen
      const wo = platz(this.pos, this.sw), mit = HZ.random() < 0.62;
      do { a = mit ? wo : HZ.rnd(this.n); b = HZ.rnd(this.n); s = Math.min(a, b) + '-' + Math.max(a, b); } while (a === b || s === alt);
      alt = s;
      this.sw.push([a, b, HZ.rnd(2)]);
    }
    this.gut = [];
    this.schnell = -1;
    this.to('zeig');
    this.wait = this.round === 1 ? 2600 : 2100;
    this.ev('zeig', { n: this.n });
  }
  play(i, a) {
    if (this.phase !== 'tipp' || a.type !== 'tipp') throw new Error('Moment noch.');
    const x = Math.floor(+a.x);
    if (!(x >= 0 && x < this.n)) throw new Error('Tipp auf einen Becher.');
    this.put(i, { x, ms: Math.max(0, Math.min(99999, Math.floor(+a.y) || 99999)) });
  }
  step() {
    if (this.phase === 'zeig') { this.to('misch'); this.wait = this.sw.length * this.ms + 700; this.ev('misch', {}); return; }
    if (this.phase === 'misch') { this.to('tipp', { ask: this.all(), limit: 9000 }); this.ev('tipp', {}); return; }
    if (this.phase === 'auf') this.zeig();
  }
  full() {
    if (this.phase !== 'tipp') return;
    const wo = platz(this.pos, this.sw);
    this.gut = this.all().filter(i => this.in[i] && this.in[i].x === wo);
    this.schnell = this.gut.length > 1 ? this.gut.slice().sort((a, b) => this.in[a].ms - this.in[b].ms)[0] : -1;
    this.wahl = this.all().map(i => [i, this.in[i] ? this.in[i].x : -1]);
    for (const i of this.gut) this.add(i, i === this.schnell ? 3 : 2);
    this.to('auf');
    this.wait = 3900;
    this.ev('auf', { ok: this.gut.map(i => this.ids[i]), s: this.schnell < 0 ? '' : this.ids[this.schnell] });
  }
  see(i, full) {
    const auf = this.phase === 'auf';
    return { n: this.n, pos: this.pos, sw: this.sw, ms: this.ms, wahl: auf ? this.wahl : null, gut: auf ? this.gut : [], schnell: auf ? this.schnell : -1, mein: i >= 0 && this.in[i] ? this.in[i].x : -1, full: !!full };
  }
}
HZ.party({
  id: 'huetchen', name: 'Hütchenspiel', cat: 'party', min: 1, max: 20, Engine: Huetchen, think: [500, 2400],
  short: 'Unter einem Becher liegt die Kugel. Der Wirt schiebt, ihr passt auf.',
  options: [
    { key: 'len', name: 'Länge', def: 0, choices: [['6 Runden', 'Rund drei Minuten'], ['10 Runden', 'Rund fünf Minuten']] },
    { key: 'schwer', name: 'Der Wirt', def: 0, choices: [['Wirt fängt langsam an', 'Drei Becher, gemütliches Tempo'], ['Wirt ist gleich flink', 'Sofort vier Becher und schnelle Hände']] },
  ],
  rules: [
    'Der Wirt legt eine rote Kugel unter einen Becher. Merk dir, unter welchen.',
    'Dann schiebt er die Becher durcheinander. Lass die Kugel nicht aus den Augen.',
    'Stehen die Becher still, tippt jeder auf den Becher, unter dem die Kugel liegt. Alle tippen gleichzeitig.',
    'Richtig getippt bringt zwei Punkte. Der Schnellste mit der richtigen Antwort bekommt einen dazu.',
    'Mit jeder Runde schiebt der Wirt schneller. Später kommen ein vierter und ein fünfter Becher dazu.',
  ],
  soft: () => true,
  bot: (v) => {
    if (v.phase !== 'tipp' || !v.seats[v.me].ask || v.seats[v.me].done) return null;
    const wo = platz(v.pos, v.sw);
    return { type: 'tipp', x: HZ.random() < Math.max(0.42, 0.96 - v.round * 0.06) ? wo : HZ.rnd(v.n), y: 600 + HZ.rnd(2200) };
  },
});
HZ.games.huetchen.platz = platz;
})(globalThis.HZ);
