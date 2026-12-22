(function (HZ) {
'use strict';

// Zwei wahr, eins gelogen: Jeder schreibt drei Sätze über sich, die anderen suchen die Lüge.
class Wahr extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.rounds = [1, 2][this.opts.len || 0];
    this.p.forEach(p => { p.found = 0; p.fool = 0; });
    this.tour();
  }
  tour() {
    if (this.round >= this.rounds) { this.end(); return; }
    this.round++;
    this.p.forEach(p => { p.s = []; });
    this.to('schreib', { ask: this.all(), limit: 260000 });
    this.ev('schreib', {});
  }
  play(i, a) {
    const p = this.p[i];
    if (this.phase === 'schreib') {
      if (a.type === 'neu') { if (this.in[i] === undefined) p.s = []; return; }
      if (a.type !== 'satz') return;
      if (!this.ask.includes(i) || this.in[i] !== undefined) throw new Error('Deine drei Sätze stehen schon.');
      const t = HZ.cleanText(a.x, 90);
      if (t.length < 4) throw new Error('Schreib einen ganzen Satz.');
      if (p.s.some(x => HZ.fold(x) === HZ.fold(t))) throw new Error('Den Satz hast du schon.');
      p.s.push(t);
      if (p.s.length >= 3) this.put(i, 1);
      return;
    }
    if (this.phase !== 'rate') throw new Error('Moment noch.');
    if (a.type !== 'tipp') return;
    const k = Math.floor(+a.x);
    if (!(k >= 0 && k < 3)) return;
    this.put(i, k);
  }
  full() {
    if (this.phase === 'schreib') { this.order = HZ.shuffle(this.all().filter(i => this.p[i].s.length === 3)); this.n = this.order.length; this.at = 0; this.one(); } else if (this.phase === 'rate') this.solve(); else this.one();
  }
  one() {
    let i = -1;
    while (this.order.length) { const k = this.order.shift(); this.at++; if (this.here(k)) { i = k; break; } }
    if (i < 0) { this.tour(); return; }
    this.cur = i;
    this.mix = HZ.shuffle([0, 1, 2]);
    this.res = null;
    this.to('rate', { ask: this.all().filter(k => k !== i), limit: 80000 });
    this.ev('rate', { p: this.ids[i] });
  }
  solve() {
    const lie = this.mix.indexOf(2), by = [[], [], []], g = {};
    for (const i of this.ask) if (Number.isInteger(this.in[i])) by[this.in[i]].push(i);
    for (const i of by[lie]) { g[i] = 1; this.p[i].found++; }
    const f = by.reduce((a, b, k) => a + (k === lie ? 0 : b.length), 0);
    if (f) { g[this.cur] = f; this.p[this.cur].fool += f; }
    for (const i in g) this.add(+i, g[i]);
    this.res = { lie, by, g };
    this.to('zeig', { limit: 25000 });
    this.ev('zeig', { p: this.ids[this.cur], f });
  }
  end() {
    const info = {};
    for (const x of this.ranking()) { const p = this.p[x.i]; info[this.ids[x.i]] = `${p.pts} ${this.unit(p.pts)}, ${p.found} Lügen gefunden, ${p.fool} Mal getäuscht`; }
    super.end({ info });
  }
  see(i) {
    const r = this.phase === 'rate' || this.phase === 'zeig';
    return { mine: i >= 0 ? this.p[i].s : [], cur: r ? this.cur : -1, s: r ? this.mix.map(k => this.p[this.cur].s[k]) : [], own: r && i === this.cur ? this.mix.indexOf(2) : -1, my: this.in[i] === undefined ? -1 : this.in[i], res: this.phase === 'zeig' ? this.res : null, at: this.at || 0, n: this.n || 0 };
  }
}
HZ.party({
  id: 'wahr', name: 'Zwei wahr, eins gelogen', cat: 'party', min: 2, max: 20, Engine: Wahr, think: [2600, 5200],
  short: 'Drei Sätze über dich, einer ist erfunden. Wer findet ihn?',
  options: [{ key: 'len', name: 'Runden', def: 0, choices: [['Eine Runde', 'Jeder kommt einmal dran'], ['Zwei Runden', 'Jeder kommt zweimal dran']] }],
  rules: [
    'Jeder schreibt drei Sätze über sich selbst: zwei wahre und einen gelogenen.',
    'Dann ist einer nach dem anderen dran. Seine drei Sätze liegen gemischt auf dem Tisch.',
    'Alle anderen tippen auf den Satz, den sie für gelogen halten. Nachfragen ist erlaubt, Ausreden auch.',
    'Wer die Lüge findet, bekommt einen Punkt.',
    'Für jeden, der danebenliegt, bekommt der Erzähler einen Punkt.',
    'Die besten Lügen sind klein und die besten Wahrheiten klingen verrückt.',
  ],
  soft: (v, a) => (a.type === 'satz' && v.mine.length < 2) || a.type === 'neu',
  guess: (v, a) => { if (a.type === 'satz') v.mine = v.mine.concat(a.x); if (a.type === 'neu') v.mine = []; if (a.type === 'tipp') v.my = a.x; },
  bot: (v, g) => {
    if (v.phase === 'schreib' && g) {
      const n = g.p[v.me].s.length;
      if (!n) { const u = g.used.wahrbot = g.used.wahrbot || [], all = HZ.content.wahr.bots.map((_, k) => k), free = all.filter(k => !u.includes(k)); const k = HZ.pick(free.length ? free : all); u.push(k); g.p[v.me].b = k; }
      return { type: 'satz', x: HZ.content.wahr.bots[g.p[v.me].b || 0][n] };
    }
    return v.phase === 'rate' ? { type: 'tipp', x: HZ.rnd(3) } : null;
  },
});
})(globalThis.HZ);
