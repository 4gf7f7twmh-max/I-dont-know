(function (HZ) {
'use strict';

// Pi mal Daumen: Alle schätzen eine Zahl, die Nächsten bekommen Punkte.
HZ.zahl = function (s) {
  let t = String(s).toLowerCase().replace(/[^0-9.,a-zäöü-]/g, ' ').trim();
  const mal = /mio|million/.test(t) ? 1e6 : /mrd|milliard/.test(t) ? 1e9 : /tausend|tsd/.test(t) ? 1e3 : 1;
  t = t.replace(/[^0-9.,]/g, '');
  if (/^\d{1,3}([.,]\d{3})+$/.test(t)) t = t.replace(/[.,]/g, ''); else t = t.replace(/\.(?=\d{3}\b)/g, '').replace(',', '.');
  const n = parseFloat(t);
  return Number.isFinite(n) ? n * mal : NaN;
};
HZ.zahlText = (n) => { const r = Math.round(n * 10) / 10; return r >= 10000 ? r.toLocaleString('de-DE') : String(r).replace('.', ','); };
const jahr = (c) => !c.u && c.n > 1000 && c.n < 2100;

class Schaetzen extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.rounds = [8, 12, 20][this.opts.len || 0];
    this.p.forEach((p, i) => { p.top = 0; p.hit = 0; p.gut = this.bot[i] ? 0.18 + HZ.random() * 0.4 : 0; });
    this.next1();
  }
  next1() {
    if (this.round >= this.rounds) { this.end(); return; }
    this.round++;
    this.card = this.draw(HZ.content.schaetzen, 'sch');
    this.res = null;
    this.to('frage', { ask: this.all(), limit: 45000 });
    this.ev('frage', { n: this.round });
  }
  play(i, a) {
    if (this.phase !== 'frage') throw new Error('Moment noch.');
    if (a.type !== 'zahl') return;
    const n = HZ.zahl(a.x);
    if (!Number.isFinite(n) || n < 0 || n > 1e15) throw new Error('Tipp eine Zahl ein.');
    this.put(i, n);
  }
  full() {
    if (this.phase === 'zeig') { this.next1(); return; }
    const c = this.card, hard = !!this.opts.drueber, l = this.all().filter(i => this.in[i] !== undefined && this.in[i] !== null).map(i => ({ i, n: this.in[i], d: Math.abs(this.in[i] - c.n), over: hard && this.in[i] > c.n }));
    l.sort((a, b) => (a.over ? 1 : 0) - (b.over ? 1 : 0) || a.d - b.d || a.i - b.i);
    const give = this.all().length > 3 ? [3, 2, 1] : [2, 1];
    let place = 0;
    l.forEach((x, k) => {
      place = k && l[k - 1].d === x.d && !l[k - 1].over === !x.over ? place : k;
      x.g = x.over ? 0 : (give[place] || 0) + (x.d === 0 ? 2 : 0);
      this.p[x.i].pts += x.g;
      if (!place && !x.over) this.p[x.i].top++;
      if (x.d === 0) this.p[x.i].hit++;
    });
    this.res = l;
    this.to('zeig', { limit: 20000 });
    this.ev('zeig', { p: l.length && !l[0].over ? this.ids[l[0].i] : null, hit: l.some(x => x.d === 0) });
  }
  end() {
    const info = {};
    for (const x of this.ranking()) { const p = this.p[x.i]; info[this.ids[x.i]] = `${p.pts} ${this.unit(p.pts)}, ${p.top} Mal am nächsten dran${p.hit ? `, ${p.hit} Volltreffer` : ''}`; }
    super.end({ info });
  }
  see(i) {
    const c = this.card, z = this.phase === 'zeig', m = i >= 0 ? this.in[i] : null;
    return { card: c ? { q: c.q, u: c.u, n: z ? c.n : 0, w: z ? c.w : '', j: jahr(c) } : null, my: m === undefined || m === null ? null : m, res: z ? this.res : null, drueber: !!this.opts.drueber };
  }
}
HZ.party({
  id: 'schaetzen', name: 'Pi mal Daumen', cat: 'grips', min: 2, max: 20, Engine: Schaetzen, think: [3500, 9000],
  short: 'Wie viele Stufen hat der Eiffelturm? Keine Ahnung reicht völlig, Hauptsache nah dran.',
  options: [
    { key: 'len', name: 'Länge', def: 0, choices: [['8 Fragen', 'Rund acht Minuten'], ['12 Fragen', 'Rund zwölf Minuten'], ['20 Fragen', 'Rund zwanzig Minuten']] },
    { key: 'drueber', name: 'Drüber ist raus', hint: 'Wer zu hoch schätzt, bekommt nichts. Tiefer schätzen ist sicherer.', def: false },
  ],
  rules: [
    'Jede Antwort ist eine Zahl: eine Höhe, ein Jahr, eine Menge.',
    'Alle schätzen gleichzeitig und verdeckt. Tipp deine Zahl ein, „2 Millionen“ geht auch als „2 Mio“.',
    'Dann kommt die Auflösung. Am nächsten dran gibt 3 Punkte, danach 2 und 1. Zu dritt oder zu zweit gibt es 2 Punkte und 1 Punkt.',
    'Wer die Zahl genau trifft, bekommt 2 Punkte extra.',
    'Mit „Drüber ist raus“ zählt nur, wer nicht über der richtigen Zahl liegt.',
    'Nach der letzten Frage gewinnt, wer die meisten Punkte hat.',
  ],
  guess: (v, a) => { if (a.type === 'zahl') v.my = HZ.zahl(a.x); },
  bot: (v, g) => {
    if (v.phase !== 'frage') return null;
    const c = g.card, s = g.p[v.me].gut, z = (HZ.random() + HZ.random() + HZ.random() - 1.5) * 1.6;
    if (jahr(c)) return { type: 'zahl', x: String(Math.min(2020, Math.round(c.n + z * s * 160))) };
    const n = c.n * Math.exp(z * s * 1.7), p = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, n))) - 1));
    return { type: 'zahl', x: String(Math.max(1, Math.round(n / p) * p)) };
  },
});
})(globalThis.HZ);
