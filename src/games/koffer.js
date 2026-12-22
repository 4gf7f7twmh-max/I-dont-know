(function (HZ) {
'use strict';

// Koffer packen: Jeder wiederholt alles in der richtigen Reihenfolge und legt eins dazu
class Koffer extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.p.forEach(p => { p.l = [2, 1, 3][this.opts.leben || 0]; });
    this.reihe = HZ.shuffle(this.all());
    this.liste = [];
    this.cur = this.reihe[0];
    this.pos = 0;
    this.kachel = [];
    this.wahl = [];
    this.fehl = -1;
    this.neu();
  }
  lebt(i) { return this.here(i) && this.p[i].l > 0; }
  drin() { return this.reihe.filter(i => this.lebt(i)); }
  ding() { let d; do d = this.draw(HZ.content.koffer, 'koffer'); while (this.liste.includes(d) || this.wahl.includes(d)); return d; }
  neu() {
    this.wahl = [];
    for (let k = 0; k < 3; k++) this.wahl.push(this.ding());
    this.to('neu', { ask: [this.cur], limit: 15000 });
  }
  pack() {
    const n = this.liste.length, fremd = HZ.shuffle(HZ.content.koffer.filter(x => !this.liste.includes(x))).slice(0, n < 3 ? 4 : 3);
    this.pos = 0; this.fehl = -1;
    this.kachel = HZ.shuffle(this.liste.concat(fremd));
    this.to('pack', { ask: [this.cur], limit: 14000 });
    this.ev('dran', { p: this.ids[this.cur] });
  }
  weiter() {
    const l = this.reihe, n = l.length, a = l.indexOf(this.cur);
    for (let k = 1; k <= n; k++) { const i = l[(a + k) % n]; if (this.lebt(i)) { this.cur = i; break; } }
    if (this.liste.length) this.pack(); else this.neu();
  }
  play(i, a) {
    if (i !== this.cur) throw new Error('Du bist nicht dran.');
    const k = Math.floor(+a.x);
    if (this.phase === 'neu' && a.type === 'neu') { if (this.wahl[k]) this.dazu(k); return; }
    if (this.phase === 'pack' && a.type === 'ding') {
      const d = this.kachel[k];
      if (!d || this.liste.slice(0, this.pos).includes(d)) return;
      if (d !== this.liste[this.pos]) { this.falsch(k); return; }
      this.pos++;
      this.ev('rein', { p: this.ids[i], n: this.pos });
      if (this.pos >= this.liste.length) { this.add(i, 1); this.neu(); } else { this.ph++; this.limit = 14000; }
      return;
    }
    throw new Error('Moment noch.');
  }
  dazu(k) {
    this.liste.push(this.wahl[k]);
    this.ev('dazu', { p: this.ids[this.cur], t: this.wahl[k] });
    this.wahl = [];
    this.to('dazu');
    this.wait = 2100;
  }
  falsch(k) {
    this.fehl = k;
    this.p[this.cur].l--;
    this.ev('falsch', { p: this.ids[this.cur], raus: this.p[this.cur].l <= 0, zeit: k < 0 });
    this.to('zeig');
    this.wait = 3200 + Math.min(3000, this.liste.length * 260);
  }
  full() { if (this.phase === 'neu') this.dazu(Math.floor(HZ.random() * 3)); else if (this.phase === 'pack') this.falsch(-1); }
  step() {
    if (this.phase !== 'dazu' && this.phase !== 'zeig') return;
    const l = this.drin();
    if (l.length < 2) { if (l.length) this.add(l[0], 3); this.end(); return; }
    this.weiter();
  }
  left(i) { if (this.drin().length < 2) { if (this.drin().length) this.add(this.drin()[0], 3); this.end(); return; } if (i === this.cur) this.weiter(); }
  see() {
    const z = this.phase === 'zeig' || this.phase === 'dazu';
    return { liste: z ? this.liste : this.liste.slice(0, this.phase === 'pack' ? this.pos : 0), n: this.liste.length, pos: this.pos, kachel: this.phase === 'pack' || this.phase === 'zeig' ? this.kachel : [], wahl: this.wahl, cur: this.cur, l: this.p.map(p => p.l), fehl: this.phase === 'zeig' ? this.fehl : -1 };
  }
}
HZ.party({
  id: 'koffer', name: 'Koffer packen', cat: 'grips', min: 2, max: 10, Engine: Koffer, think: [900, 700],
  short: 'Alles in der richtigen Reihenfolge aufzählen und etwas Neues einpacken.',
  options: [{ key: 'leben', name: 'Leben', def: 0, choices: [['Zwei Leben', 'Einmal vergessen ist erlaubt'], ['Ein Leben', 'Wer sich vertut, ist raus'], ['Drei Leben', 'Für längere Runden']] }],
  rules: [
    'Der Erste packt etwas in den Koffer.',
    'Wer dran ist, tippt alles, was schon drin ist, in der richtigen Reihenfolge an. Danach packt er etwas Neues dazu.',
    'Zwischen den richtigen Sachen liegen ein paar, die gar nicht im Koffer sind.',
    'Ein Fehler oder zu langes Überlegen kostet ein Leben. Danach seht ihr noch einmal die richtige Reihenfolge.',
    'Ohne Leben bist du raus. Wer übrig bleibt, gewinnt.',
  ],
  bot: (v, g) => {
    if (v.cur !== v.me) return null;
    if (v.phase === 'neu') return { type: 'neu', x: Math.floor(HZ.random() * 3) };
    if (v.phase !== 'pack' || !g) return null;
    const soll = g.kachel.indexOf(g.liste[g.pos]), rest = g.kachel.map((d, k) => k).filter(k => !g.liste.slice(0, g.pos).includes(g.kachel[k]));
    return { type: 'ding', x: HZ.random() < 0.004 * g.liste.length + (g.liste.length > 5 ? 0.012 : 0) ? HZ.pick(rest) : soll };
  },
});
})(globalThis.HZ);
