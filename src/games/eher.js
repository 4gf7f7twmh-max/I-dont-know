(function (HZ) {
'use strict';

// Wer würde eher: Alle zeigen gleichzeitig auf jemanden.
class Eher extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.rounds = [10, 20, 40][this.opts.len || 0];
    this.p.forEach(p => { p.top = 0; });
    if (this.opts.own) this.collect(2); else this.ask1();
  }
  ask1() {
    if (this.round >= this.rounds) { this.end(); return; }
    this.round++;
    const l = this.opts.level || 0;
    this.card = this.take(this.mild(HZ.content.eher, l), 'eher' + l);
    this.to('frage', { ask: this.all(), limit: 40000 });
    this.ev('karte', {});
  }
  play(i, a) {
    if (this.phase === 'eigene') { this.write(i, a); return; }
    if (this.phase !== 'frage') throw new Error('Moment noch.');
    if (a.type !== 'vote') return;
    const k = this.idx(a.x);
    if (k < 0 || !this.here(k)) throw new Error('Tipp jemanden aus der Runde an.');
    this.put(i, k);
  }
  full() {
    if (this.phase === 'eigene' || this.phase === 'zeig') { this.ask1(); return; }
    const by = this.p.map(() => []);
    for (const i of this.all()) { const t = this.in[i]; if (Number.isInteger(t)) by[t].push(i); }
    const most = Math.max(0, ...by.map(b => b.length));
    this.by = by;
    this.top = most ? by.map((b, k) => (b.length === most ? k : -1)).filter(k => k >= 0) : [];
    for (const k of this.top) { this.p[k].top++; for (const i of by[k]) if (most > 1) this.add(i, 1); }
    this.to('zeig', { limit: 17000 });
    this.ev('zeig', { top: this.top.map(k => this.ids[k]), n: most });
  }
  end() {
    const info = {};
    for (const x of this.ranking()) { const p = this.p[x.i]; info[this.ids[x.i]] = `${p.pts} ${this.unit(p.pts)}, ${p.top} Mal gewählt`; }
    super.end({ info });
  }
  see(i) { return { card: this.card || null, my: this.in[i] === undefined || this.in[i] === null ? -1 : this.in[i], by: this.phase === 'zeig' ? this.by : null, top: this.phase === 'zeig' ? this.top : [], wrote: i >= 0 ? this.p[i].wrote || 0 : 0 }; }
}
HZ.party({
  id: 'eher', name: 'Wer würde eher?', cat: 'party', min: 3, max: 20, Engine: Eher, think: [1800, 4600],
  short: 'Wer verläuft sich im eigenen Stadtteil? Alle zeigen gleichzeitig auf einen.',
  options: [
    { key: 'level', name: 'Zahm', def: 0, choices: [['Zahm', 'Geht auch mit Familie'], ['Frech', 'Für Leute, die sich kennen'], ['Wild', 'Für Leute, die sich gut kennen']] },
    { key: 'len', name: 'Runden', def: 0, choices: [['10 Runden', 'Rund zehn Minuten'], ['20 Runden', 'Rund zwanzig Minuten'], ['40 Runden', 'Für einen langen Abend']] },
    { key: 'own', name: 'Eigene Fragen', hint: 'Vor dem Start schreibt jeder zwei Fragen, die mit „Wer würde eher“ anfangen.', def: false },
  ],
  rules: [
    'Auf der Karte steht eine Frage, die mit „Wer würde eher“ anfängt.',
    'Alle tippen verdeckt die Person an, auf die das am besten passt. Du darfst auch dich selbst nehmen.',
    'Haben alle gewählt, fallen die Finger. Du siehst, wer auf wen gezeigt hat.',
    'Wer mit der Mehrheit gestimmt hat, bekommt 1 Punkt. Ganz allein bringt keinen Punkt.',
    'Wer gewählt wurde, darf sich verteidigen. Das hilft meistens nicht.',
    'Nach der letzten Frage gewinnt, wer die meisten Punkte hat.',
  ],
  guess: (v, a) => { if (a.type === 'vote') v.my = v.seats.findIndex(s => s.id === a.x); },
  bot: (v) => {
    if (v.phase === 'eigene') return { type: 'eigene', x: HZ.pick(['beim Verstecken einschlafen?', 'einem Kaktus Wasser hinterhertragen?', 'mit dem Navi diskutieren?', 'im Baumarkt campen?']) };
    if (v.phase !== 'frage') return null;
    const l = v.seats.filter(s => !s.gone);
    return { type: 'vote', x: l[Math.floor(Math.pow(HZ.random(), 1.5) * l.length)].id };
  },
});
})(globalThis.HZ);
