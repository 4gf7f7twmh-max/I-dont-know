(function (HZ) {
'use strict';

// Entweder oder: Einer wählt heimlich, die anderen sagen voraus. Oder alle wählen und die Mehrheit punktet.
class Entweder extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    const n = ids.length, k = this.opts.len || 0;
    this.all4 = this.opts.art === 1;
    this.rounds = this.all4 ? [10, 20, 40][k] : Math.max(1, Math.round([10, 20, 40][k] / n)) * n;
    this.star = HZ.rnd(n);
    this.p.forEach(p => { p.a = 0; p.known = 0; });
    this.ask1();
  }
  ask1() {
    if (this.round >= this.rounds) { this.end(); return; }
    this.round++;
    this.star = this.all4 ? -1 : this.next(this.star, i => this.here(i));
    this.card = HZ.shuffle(this.draw(HZ.content.entweder, 'ent').slice());
    this.to('frage', { ask: this.all(), limit: 30000 });
    this.ev('karte', { p: this.star >= 0 ? this.ids[this.star] : null });
  }
  play(i, a) {
    if (this.phase !== 'frage') throw new Error('Moment noch.');
    if (a.type === 'a' || a.type === 'b') this.put(i, a.type);
  }
  full() {
    if (this.phase === 'zeig') { this.ask1(); return; }
    const A = this.all().filter(i => this.in[i] === 'a'), B = this.all().filter(i => this.in[i] === 'b');
    this.sides = [A, B];
    let won = '';
    if (this.all4) won = A.length === B.length ? '' : A.length > B.length ? 'a' : 'b'; else won = this.in[this.star] || HZ.pick(['a', 'b']);
    this.won = won;
    this.hit = (won === 'a' ? A : won === 'b' ? B : []).filter(i => i !== this.star);
    for (const i of this.hit) this.add(i, 1);
    if (!this.all4) this.p[this.star].known += this.hit.length;
    this.to('zeig', { limit: 13000 });
    this.ev('zeig', { won, n: this.hit.length, p: this.star >= 0 ? this.ids[this.star] : null });
  }
  left(i) { if (i === this.star && this.phase === 'frage') { this.round--; this.ask1(); } }
  see(i) {
    const z = this.phase === 'zeig';
    return { card: this.card, star: this.star, all4: this.all4, my: this.in[i] || '', sides: z ? this.sides : null, won: z ? this.won : '', hit: z ? this.hit : [], mine: z && i >= 0 && this.hit.includes(i) };
  }
}
HZ.party({
  id: 'entweder', name: 'Entweder oder', cat: 'grips', min: 2, max: 20, Engine: Entweder, think: [1500, 3200],
  short: 'Einer wählt heimlich. Kennst du ihn gut genug, um zu wissen, was er nimmt?',
  options: [
    { key: 'art', name: 'Reihum', def: 0, choices: [['Reihum', 'Einer wählt, die anderen sagen voraus, was er nimmt'], ['Mehrheit', 'Alle wählen für sich, die größere Gruppe bekommt den Punkt']] },
    { key: 'len', name: 'Länge', def: 0, choices: [['Kurz', 'Rund 10 Fragen'], ['Mittel', 'Rund 20 Fragen'], ['Lang', 'Rund 40 Fragen']] },
  ],
  rules: [
    'Es gibt immer genau zwei Möglichkeiten, zum Beispiel Berge oder Meer.',
    'Reihum ist einer die Hauptperson und wählt heimlich, was er nehmen würde.',
    'Alle anderen tippen, was er wohl genommen hat. Richtig bringt 1 Punkt.',
    'Mit der Einstellung „Mehrheit“ wählen alle für sich selbst. Wer in der größeren Gruppe landet, bekommt 1 Punkt.',
    'Wer am Ende die meisten Punkte hat, kennt die anderen am besten.',
  ],
  guess: (v, a) => { if (a.type === 'a' || a.type === 'b') v.my = a.type; },
  bot: (v) => (v.phase === 'frage' ? { type: HZ.pick(['a', 'b']) } : null),
});
})(globalThis.HZ);
