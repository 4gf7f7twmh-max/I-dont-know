(function (HZ) {
'use strict';

// Flunkerlexikon: Zu einem seltenen Wort erfinden alle eine Erklärung. Dann sucht jeder die echte.
const WRITERS = 6;
class Lexikon extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.rounds = [4, 7, 12][this.opts.len || 0];
    this.p.forEach(p => { p.wrote = 0; p.fool = 0; p.right = 0; });
    this.next1();
  }
  next1() {
    if (this.round >= this.rounds) { this.end(); return; }
    this.round++;
    this.card = this.draw(HZ.content.lexikon, 'lex');
    this.res = null;
    // Bei großen Runden schreiben jedes Mal andere, sonst wird die Liste zu lang
    const w = this.all().sort((a, b) => (this.bot[a] ? 1 : 0) - (this.bot[b] ? 1 : 0) || this.p[a].wrote - this.p[b].wrote || a - b).slice(0, WRITERS);
    for (const i of w) this.p[i].wrote++;
    this.who = w;
    this.to('schreib', { ask: w, limit: 110000 });
    this.ev('wort', {});
  }
  play(i, a) {
    if (this.phase === 'schreib') {
      if (a.type !== 'text') return;
      const t = HZ.cleanText(a.x, 80).replace(/[.\s]+$/, '');
      if (t.length < 3) throw new Error('Schreib ein paar Worte.');
      this.put(i, t[0].toUpperCase() + t.slice(1));
      return;
    }
    if (this.phase !== 'wahl') throw new Error('Moment noch.');
    if (a.type !== 'nimm') return;
    const k = +a.x, d = this.defs[k];
    if (!d) return;
    if (d.by.includes(i)) throw new Error('Das ist deine eigene.');
    this.put(i, k);
  }
  full() {
    if (this.phase === 'schreib') this.mix(); else if (this.phase === 'wahl') this.solve(); else this.next1();
  }
  mix() {
    const c = this.card, defs = [{ t: c.a, by: [], real: true }], wer = [];
    this.knew = [];
    for (const i of this.who) {
      const t = this.in[i];
      if (!t || !this.here(i)) continue;
      if (HZ.alike(t, c.a)) { this.knew.push(i); this.p[i].pts += 3; continue; }      // die echte Erklärung gewusst
      const same = defs.find(d => !d.real && HZ.alike(d.t, t));
      if (same) same.by.push(i); else defs.push({ t, by: [i] });
      wer.push(i);
    }
    // Zu wenige Flunkereien? Dann legt der Wirt welche dazu
    const f = HZ.shuffle(c.f.slice()).filter(x => !defs.some(d => HZ.alike(d.t, x)));
    while (defs.length < 4 && f.length) defs.push({ t: f.pop(), by: [], wirt: true });
    this.defs = HZ.shuffle(defs);
    this.to('wahl', { ask: this.all().filter(i => !this.knew.includes(i)), limit: 70000 });
    this.ev('wahl', { knew: this.knew.map(i => this.ids[i]) });
    if (!this.ask.length) this.solve();
  }
  solve() {
    const by = this.defs.map(() => []), g = {};
    for (const i of this.ask) if (Number.isInteger(this.in[i])) by[this.in[i]].push(i);
    this.defs.forEach((d, k) => {
      if (d.real) { for (const i of by[k]) { g[i] = (g[i] || 0) + 2; this.p[i].right++; } } else for (const w of d.by) { const n = by[k].filter(i => i !== w).length; if (n) { g[w] = (g[w] || 0) + n; this.p[w].fool += n; } }
    });
    for (const i in g) this.p[i].pts += g[i];
    for (const i of this.knew) g[i] = 3;
    this.res = { by, g };
    this.to('zeig', { limit: 26000 });
    this.ev('zeig', { n: by[this.defs.findIndex(d => d.real)].length });
  }
  end() {
    const info = {};
    for (const x of this.ranking()) { const p = this.p[x.i]; info[this.ids[x.i]] = `${p.pts} ${this.unit(p.pts)}, ${p.fool} Mal jemanden reingelegt`; }
    super.end({ info });
  }
  see(i) {
    const z = this.phase === 'zeig', w = this.phase === 'wahl' || z;
    return {
      word: this.card ? this.card.w : '', who: this.who || [], my: i >= 0 && this.in[i] !== undefined && this.in[i] !== null ? this.in[i] : null,
      defs: w ? this.defs.map(d => (z ? { t: d.t, by: d.by, real: !!d.real, wirt: !!d.wirt } : { t: d.t, own: d.by.includes(i) })) : null,
      res: z ? this.res : null, knew: w ? this.knew : [],
    };
  }
}
HZ.party({
  id: 'lexikon', name: 'Flunkerlexikon', cat: 'grips', min: 2, max: 20, Engine: Lexikon, think: [5000, 12000],
  short: 'Was ist ein Fidibus? Erfinde eine Erklärung, auf die alle hereinfallen.',
  options: [{ key: 'len', name: 'Länge', def: 0, choices: [['4 Wörter', 'Rund zehn Minuten'], ['7 Wörter', 'Rund zwanzig Minuten'], ['12 Wörter', 'Für einen langen Abend']] }],
  rules: [
    'Auf der Karte steht ein seltenes Wort, das kaum jemand kennt. Das Wort gibt es wirklich.',
    'Denk dir eine Erklärung aus, die echt klingt, und schreib sie auf. Kurz und trocken wirkt am besten.',
    'Alle Erklärungen werden gemischt. Eine davon ist die richtige.',
    'Jeder tippt an, was er für richtig hält. Die eigene darf man nicht nehmen.',
    'Die richtige gefunden: 2 Punkte. Für jeden, der auf deine Erklärung hereinfällt, bekommst du 1 Punkt.',
    'Wer das Wort wirklich kennt und die echte Erklärung aufschreibt, bekommt sofort 3 Punkte und schaut diese Runde zu.',
    'Sind mehr als sechs Leute dabei, schreiben jede Runde sechs andere. Raten dürfen immer alle.',
  ],
  guess: (v, a) => { if (a.type === 'nimm') v.my = +a.x; else if (a.type === 'text') v.my = a.x; },
  bot: (v, g) => {
    if (v.phase === 'schreib') { const k = g.who.filter(i => g.bot[i]).indexOf(v.me); return g.card.f[k] ? { type: 'text', x: g.card.f[k] } : null; }
    if (v.phase !== 'wahl') return null;
    const l = v.defs.map((d, k) => k).filter(k => !v.defs[k].own), r = g.defs.findIndex(d => d.real);
    return { type: 'nimm', x: HZ.random() < 0.3 ? r : HZ.pick(l) };
  },
});
})(globalThis.HZ);
