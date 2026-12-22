(function (HZ) {
'use strict';

// Schnick, Schnack, Schnuck als Turnier: Wer verliert, feuert ab dann den Sieger an.
const BEAT = { s: ['c'], c: ['p'], p: ['s', 'b'], b: ['s', 'c'] };     // Stein, Schere, Papier, Brunnen
class Schnick extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.rounds = [1, 3, 5][this.opts.len || 0];
    this.p.forEach(p => { p.cups = 0; });
    this.cup();
  }
  signs() { return this.opts.brunnen ? ['s', 'c', 'p', 'b'] : ['s', 'c', 'p']; }
  cup() {
    if (this.round >= this.rounds) { this.end(); return; }
    this.round++;
    this.boss = this.p.map((_, i) => i);
    this.alive = HZ.shuffle(this.all());
    this.out = [];
    this.stage = 0;
    this.pairUp();
  }
  pairUp() {
    const a = this.alive = this.alive.filter(i => this.here(i));
    if (a.length < 2) { this.crown(); return; }
    this.stage++;
    this.pairs = [];
    this.bye = -1;
    HZ.shuffle(a);
    for (let k = 0; k + 1 < a.length; k += 2) this.pairs.push({ a: a[k], b: a[k + 1], wa: 0, wb: 0, need: a.length <= 2 ? 2 : 1, win: -1, pa: '', pb: '' });
    if (a.length % 2) this.bye = a[a.length - 1];
    this.duel(true);
  }
  duel(neu) {
    const open = this.pairs.filter(q => q.win < 0);
    for (const q of open) q.pa = q.pb = '';
    this.to('wahl', { ask: [].concat(...open.map(q => [q.a, q.b])), limit: neu ? 13000 : 9000, hard: true });
    this.ev(neu ? 'runde' : 'nochmal', { n: this.alive.length });
  }
  play(i, a) {
    if (a.type === 'hopp') {
      if (this.ask.includes(i)) return;
      const p = this.p[i];
      if (p.hp !== this.ph) { p.hp = this.ph; p.hn = 0; }
      if (++p.hn > 14) return;
      this.ev('hopp', { p: this.ids[i], to: this.ids[this.boss[i]] });
      return;
    }
    if (this.phase !== 'wahl') throw new Error('Moment noch.');
    if (a.type !== 'pick' || !this.signs().includes(a.x)) return;
    this.put(i, a.x);
  }
  full() {
    if (this.phase === 'sieger') { this.cup(); return; }
    if (this.phase !== 'wahl') return;
    for (const q of this.pairs) {
      if (q.win >= 0) { q.neu = false; continue; }
      q.neu = true;
      q.pa = this.in[q.a] || HZ.pick(this.signs());
      q.pb = this.in[q.b] || HZ.pick(this.signs());
      const x = BEAT[q.pa].includes(q.pb) ? 1 : BEAT[q.pb].includes(q.pa) ? -1 : 0;
      if (x > 0) q.wa++; else if (x < 0) q.wb++;
      if (q.wa >= q.need) this.beat(q, q.a, q.b); else if (q.wb >= q.need) this.beat(q, q.b, q.a);
    }
    this.to('zeig');
    this.ev('zeig', {});
    this.wait = 4300;
  }
  beat(q, w, l) {
    q.win = w;
    this.out.push(l);
    this.boss = this.boss.map(b => (b === l ? w : b));
  }
  step() {
    if (this.phase === 'zeig') {
      if (this.pairs.some(q => q.win < 0)) { this.duel(false); return; }
      this.alive = this.pairs.map(q => q.win).concat(this.bye >= 0 ? [this.bye] : []);
      if (this.alive.length > 1) this.pairUp(); else this.crown();
    }
  }
  crown() {
    const w = this.alive[0] === undefined ? this.all()[0] : this.alive[0];
    this.champ = w;
    this.p[w].cups++;
    this.add(w, 3);
    const f = this.out[this.out.length - 1];
    if (f !== undefined && f !== w) this.add(f, 2);
    for (const i of this.out.slice(-3, -1)) if (this.out.length > 2) this.add(i, 1);
    this.to('sieger', { limit: 8000 });
    this.ev('sieger', { p: this.ids[w] });
  }
  left(i) {
    if (this.phase === 'sieger') return;
    const q = this.pairs.find(x => x.win < 0 && (x.a === i || x.b === i));
    if (q) { this.beat(q, q.a === i ? q.b : q.a, i); this.ask = this.ask.filter(k => k !== q.a && k !== q.b); if (this.phase === 'wahl' && !this.wait && !this.open().length) { for (const x of this.pairs) if (x.win < 0) return; this.to('zeig'); this.wait = 1200; } }
    if (this.bye === i) this.bye = -1;
  }
  end() {
    const info = {};
    for (const x of this.ranking()) { const p = this.p[x.i]; info[this.ids[x.i]] = `${p.pts} ${this.unit(p.pts)}${p.cups ? `, ${p.cups} ${p.cups === 1 ? 'Turniersieg' : 'Turniersiege'}` : ''}`; }
    super.end({ info });
  }
  see(i) {
    const z = this.phase !== 'wahl';
    return { pairs: this.pairs.map(q => ({ a: q.a, b: q.b, wa: q.wa, wb: q.wb, need: q.need, win: q.win, neu: !!q.neu, pa: z || q.win >= 0 ? q.pa : '', pb: z || q.win >= 0 ? q.pb : '' })), bye: this.bye, boss: this.boss, stage: this.stage, left: this.alive.length, my: this.in[i] || '', signs: this.signs(), champ: this.phase === 'sieger' ? this.champ : -1 };
  }
}
HZ.party({
  id: 'schnick', name: 'Schnick, Schnack, Schnuck', cat: 'wuerfel', min: 2, max: 20, Engine: Schnick, think: [900, 1900],
  short: 'Schere, Stein, Papier als Turnier. Wer verliert, wird Fan des Siegers.',
  options: [
    { key: 'len', name: 'Turniere', def: 0, choices: [['1 Turnier', 'Schnell entschieden'], ['3 Turniere', 'Wer dreimal vorn mitspielt, gewinnt'], ['5 Turniere', 'Für alle, die Revanche wollen']] },
    { key: 'brunnen', name: 'Mit Brunnen', hint: 'Stein und Schere fallen in den Brunnen. Papier deckt ihn zu.', def: false },
  ],
  rules: [
    'Alle werden zu Zweierpaaren ausgelost und spielen gleichzeitig.',
    'Stein macht die Schere stumpf, Schere schneidet Papier, Papier wickelt den Stein ein.',
    'Bei Gleichstand spielt das Paar sofort noch einmal.',
    'Wer verliert, ist ab jetzt Fan des Siegers. Alle seine Fans kommen mit.',
    'So geht es weiter, bis nur zwei übrig sind. Im Finale braucht man zwei Siege, und alle anderen feuern an.',
    'Der Turniersieg bringt 3 Punkte, das verlorene Finale 2 Punkte, das Halbfinale 1 Punkt.',
  ],
  soft: (v, a) => a.type !== 'pick',
  guess: (v, a) => { if (a.type === 'pick') v.my = a.x; },
  bot: (v) => (v.phase === 'wahl' && !v.my ? { type: 'pick', x: HZ.pick(v.signs) } : null),
});
})(globalThis.HZ);
