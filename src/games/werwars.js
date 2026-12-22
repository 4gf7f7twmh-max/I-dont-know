(function (HZ) {
'use strict';

// Wer war's? Alle beantworten dieselbe Frage, danach ratet ihr zu jeder Antwort, von wem sie stammt
class WerWars extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.rounds = [3, 5, 8][this.opts.len === undefined ? 0 : this.opts.len];
    this.dran = ids.map(() => 0);
    this.frage();
  }
  frage() {
    this.round++;
    const c = HZ.content.werwars, k = c.indexOf(this.draw(c, 'werwars'));
    this.q = k; this.t = {}; this.liste = []; this.at = -1; this.von = -1; this.stimmen = {};
    this.to('schreib', { ask: this.all(), limit: 90000 });
    this.ev('frage', {});
  }
  play(i, a) {
    if (this.phase === 'schreib' && a.type === 'text') { const t = HZ.cleanText(a.x, 70); if (!t) throw new Error('Schreib erst was.'); this.put(i, t); return; }
    if (this.phase === 'raten' && a.type === 'vote') {
      const k = this.idx(a.x);
      if (k < 0 || k === i || (!this.t[k] && !this.here(k))) throw new Error('Such dir jemand anderen aus.');
      this.put(i, k);
      return;
    }
    throw new Error('Moment noch.');
  }
  naechste() {
    this.at++;
    if (this.at >= this.liste.length) { if (this.round >= this.rounds) this.end(); else { this.to('stand', { limit: 9000 }); } return; }
    this.von = this.liste[this.at];
    this.to('raten', { ask: this.all(), limit: 26000 });
    this.ev('raten', { n: this.at });
  }
  full() {
    if (this.phase === 'schreib') {
      for (const i of this.ask) if (this.in[i]) this.t[i] = this.in[i];
      // Bei vielen Leuten kommen nur einige Antworten dran, und zwar zuerst die, die selten dran waren
      this.liste = HZ.shuffle(Object.keys(this.t).map(Number)).sort((a, b) => this.dran[a] - this.dran[b]).slice(0, this.p.length > 8 ? 5 : 6);
      HZ.shuffle(this.liste);
      for (const i of this.liste) this.dran[i]++;
      if (!this.liste.length) { this.ev('leer', {}); if (this.round >= this.rounds) this.end(); else this.frage(); return; }
      this.naechste();
    } else if (this.phase === 'raten') {
      this.stimmen = {};
      let f = 0;
      for (const i of this.ask) {
        if (i === this.von || !Number.isInteger(this.in[i])) continue;
        this.stimmen[i] = this.in[i];
        if (this.in[i] === this.von) this.add(i, 2); else f++;
      }
      if (this.here(this.von)) this.add(this.von, f);
      this.f = f;
      this.to('loesung', { limit: 11000 });
      this.ev('loesung', { p: this.ids[this.von], ok: Object.keys(this.stimmen).filter(i => this.stimmen[i] === this.von).map(i => this.ids[i]), f });
    } else if (this.phase === 'loesung') this.naechste(); else if (this.phase === 'stand') this.frage();
  }
  see(i) {
    const z = this.phase === 'loesung', r = this.phase === 'raten' || z;
    return { q: this.q, n: this.liste.length, at: this.at, text: r ? this.t[this.von] : '', eigen: r && i === this.von, von: z ? this.von : -1, st: z ? this.stimmen : null, f: z ? this.f : 0, wahl: Object.keys(this.t).map(Number) };
  }
}
HZ.party({
  id: 'werwars', name: 'Wer war’s?', cat: 'party', min: 3, max: 16, Engine: WerWars, think: [2600, 5200],
  short: 'Alle beantworten dieselbe Frage. Danach ratet ihr, wer was geschrieben hat.',
  options: [{ key: 'len', name: 'Länge', def: 0, choices: [['Drei Fragen', 'Rund acht Minuten'], ['Fünf Fragen', 'Rund eine Viertelstunde'], ['Acht Fragen', 'Gut 25 Minuten']] }],
  rules: [
    'Alle bekommen dieselbe Frage und schreiben heimlich eine Antwort.',
    'Dann erscheint eine Antwort nach der anderen, ohne Namen. Jeder tippt, von wem sie ist.',
    'Ist es deine eigene, tipp einfach auf jemand anderen, damit keiner was merkt.',
    'Richtig geraten bringt zwei Punkte.',
    'Wer die Antwort geschrieben hat, bekommt einen Punkt für jeden, der danebenliegt. Verstell dich also.',
    'Bei mehr als acht Leuten kommen pro Frage nur fünf Antworten dran.',
  ],
  guess: (v, a) => { if (a.type === 'vote') v.my = v.seats.findIndex(s => s.id === a.x); },
  bot: (v) => {
    if (!v.seats[v.me].ask || v.seats[v.me].done) return null;
    if (v.phase === 'schreib') return { type: 'text', x: HZ.pick(HZ.content.werwars[v.q].a) };
    if (v.phase === 'raten') { const o = v.wahl.filter(i => i !== v.me); return { type: 'vote', x: v.seats[HZ.pick(o.length ? o : v.seats.map((_, i) => i).filter(i => i !== v.me))].id }; }
    return null;
  },
});
})(globalThis.HZ);
