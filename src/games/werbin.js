(function (HZ) {
'use strict';

// Wer bin ich? Jeder trägt einen Zettel auf der Stirn, den nur die anderen lesen können.
const PACK = [null, ['m'], ['t'], ['d', 'e']];
const C = () => HZ.content.werbin;
// 1 ja, 0 nein, 2 kommt drauf an
HZ.werBin = (f, k) => (f.y.includes(k) ? 1 : f.z.includes(k) ? 2 : 0);
class WerBin extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.rounds = [1, 2, 3][this.opts.len || 0];
    this.cur = HZ.rnd(ids.length);
    this.neu();
  }
  pool() { const k = PACK[this.opts.pack || 0]; return k ? C().f.filter(f => k.some(x => f.y.includes(x) || f.z.includes(x))) : C().f; }
  neu() {
    if (this.round >= this.rounds) { this.end(); return; }
    this.round++;
    const l = this.pool();
    this.p.forEach(p => { p.f = this.draw(l, 'wer' + (this.opts.pack || 0)); p.facts = []; p.ok = 0; p.turns = 0; });
    this.last = null; this.solved = 0;
    this.to('zettel', { limit: 9000 });
    this.ev('zettel', {});
  }
  playing() { return this.all().filter(i => !this.p[i].ok); }
  turn(i) { this.cur = i; this.row = 0; this.p[i].turns++; this.ask1(); this.ev('dran', { p: this.ids[i] }); }
  ask1() { this.last = null; this.to('zug', { ask: [this.cur], limit: 75000 }); }
  // Schluss, sobald alle Menschen wissen, wer sie sind, oder nur noch einer grübelt
  go() {
    const l = this.playing(), left = l.filter(i => !this.bot[i]);
    if (!l.length || (this.people().length && !left.length) || l.length < 2 && this.all().length > 2 || l.every(i => this.p[i].turns >= 16)) { this.to('zeig', { limit: 24000 }); this.ev('zeig', {}); return; }
    this.turn(this.next(this.cur, k => this.here(k) && !this.p[k].ok));
  }
  note(a, k) {
    const p = this.p[this.cur];
    if (k) p.facts.push([k, a]);
    this.last = { p: this.cur, k: k || '', a };
    this.row++;
    this.phase = 'antwort'; this.ask = []; this.in = {}; this.limit = 0; this.ph++;
    this.again = a !== 0 && this.row < 6;
    this.wait = 2300;
    this.ev('antwort', { p: this.ids[this.cur], k: k || '', a });
  }
  step() {
    if (this.phase === 'antwort' || this.phase === 'raten') { if (this.phase === 'antwort' && this.again && this.here(this.cur)) this.ask1(); else this.go(); }
  }
  play(i, a) {
    if (this.phase === 'laut') {
      if (!['ja', 'nein', 'jein'].includes(a.type)) return;
      this.put(i, a.type === 'ja' ? 1 : a.type === 'nein' ? 0 : 2);
      return;
    }
    if (this.phase !== 'zug' || i !== this.cur) throw new Error('Du bist gerade nicht dran.');
    const p = this.p[i];
    if (a.type === 'frage') {
      if (!C().q[a.x] || p.facts.some(f => f[0] === a.x)) throw new Error('Das weißt du schon.');
      this.note(HZ.werBin(p.f, a.x), a.x);
    } else if (a.type === 'laut') {
      const o = this.people().filter(k => k !== i);
      if (!o.length) throw new Error('Außer dir sind nur Computer da. Tipp eine Frage an.');
      this.to('laut', { ask: o, limit: 40000 });
      this.ev('laut', { p: this.ids[i] });
    } else if (a.type === 'raten') {
      const t = HZ.cleanText(a.x, 40), ok = [p.f.n, ...p.f.al].some(n => HZ.alike(n, t));
      if (HZ.fold(t).length < 2) throw new Error('Schreib einen Namen hin.');
      this.guess(i, t, ok);
    } else if (a.type === 'verrat') {
      if (p.facts.length + p.turns < 9) throw new Error('Ein paar Fragen schaffst du noch.');
      p.ok = -1;
      this.last = { p: i, t: '', ok: false, was: p.f.n };
      this.rest('raten');
      this.ev('verrat', { p: this.ids[i], n: p.f.n });
    }
  }
  rest(ph) { this.phase = ph; this.ask = []; this.in = {}; this.limit = 0; this.ph++; this.wait = 3200; }
  guess(i, t, ok) {
    const p = this.p[i], n = this.playing().length;
    if (ok) { p.ok = ++this.solved; p.got = n; this.add(i, n); }
    this.last = { p: i, t, ok };
    this.rest('raten');
    this.ev('raten', { p: this.ids[i], t, ok, n: ok ? p.f.n : '', g: ok ? n : 0 });
  }
  full() {
    if (this.phase === 'zettel') { const l = this.playing(); this.turn(l.includes(this.cur) ? this.cur : l[0]); return; }
    if (this.phase === 'zug') { this.go(); return; }
    if (this.phase === 'laut') {
      const v = Object.values(this.in).filter(x => x !== null), n = (a) => v.filter(x => x === a).length;
      this.note(!v.length ? 2 : n(1) > n(0) && n(1) >= n(2) ? 1 : n(0) > n(1) && n(0) >= n(2) ? 0 : 2, '');
      return;
    }
    if (this.phase === 'zeig') this.neu();
  }
  left(i) { if (i === this.cur && (this.phase === 'zug' || this.phase === 'laut')) { this.p[i].ok = this.p[i].ok || -1; this.go(); } }
  see(i, full) {
    const all = this.phase === 'zeig' || full;
    return {
      cur: this.cur, last: this.last, rr: this.round,
      wer: this.p.map((p, k) => (k === i && !p.ok && !all ? null : p.f.n)), ok: this.p.map(p => p.ok),
      facts: this.p[this.cur].facts, mine: i >= 0 ? this.p[i].facts : [], can: i >= 0 && this.p[i].facts.length + this.p[i].turns >= 9, my: this.in[i] === undefined ? -1 : this.in[i],
      laut: this.people().filter(k => k !== this.cur).length > 0,
    };
  }
}
HZ.party({
  id: 'werbin', name: 'Wer bin ich?', cat: 'grips', min: 2, max: 12, Engine: WerBin, think: [2600, 4200],
  short: 'Alle lesen, was auf deiner Stirn klebt. Nur du nicht.',
  options: [
    { key: 'pack', name: 'Gemischt', def: 0, choices: [['Gemischt', 'Leute, Tiere und Dinge durcheinander'], ['Nur Leute', 'Berühmte, Märchenfiguren und Berufe'], ['Nur Tiere', 'Vom Marienkäfer bis zum Wal'], ['Nur Dinge', 'Gegenstände und Essen']] },
    { key: 'len', name: 'Durchgänge', def: 0, choices: [['Ein Durchgang', 'Rund zehn Minuten'], ['Zwei Durchgänge', 'Rund zwanzig Minuten'], ['Drei Durchgänge', 'Für einen langen Abend']] },
  ],
  rules: [
    'Jeder bekommt einen Zettel auf die Stirn. Darauf steht eine Person, ein Tier oder ein Ding. Alle können ihn lesen, nur du selbst nicht.',
    'Wenn du dran bist, stellst du eine Frage, die man mit Ja oder Nein beantworten kann. Tipp eine aus der Liste an, dann antwortet das Spiel.',
    'Oder frag laut in die Runde. Dann tippen die anderen auf Ja, Nein oder Jein.',
    'Bei Ja oder Jein darfst du weiterfragen. Bei Nein ist der Nächste dran.',
    'Du hast eine Ahnung? Schreib den Namen hin. Stimmt er, bist du fertig. Stimmt er nicht, ist der Nächste dran.',
    'Wer zuerst weiß, wer er ist, bekommt die meisten Punkte. Danach gibt es immer einen weniger.',
  ],
  bot: (v, g) => {
    if (v.phase !== 'zug' || v.cur !== v.me || !g) return null;
    const l = g.pool().filter(f => v.mine.every(([k, a]) => HZ.werBin(f, k) === a));
    if (l.length === 1 || (l.length && l.length < 4 && HZ.random() < 0.45)) return { type: 'raten', x: HZ.pick(l).n };
    const open = Object.keys(C().q).filter(k => !v.mine.some(m => m[0] === k));
    const s = open.map(k => ({ k, n: l.filter(f => HZ.werBin(f, k) === 1).length })).filter(x => x.n && x.n < l.length).sort((a, b) => Math.abs(a.n - l.length / 2) - Math.abs(b.n - l.length / 2));
    if (!s.length) return l.length ? { type: 'raten', x: HZ.pick(l).n } : { type: 'frage', x: open[0] };
    return { type: 'frage', x: HZ.pick(s.slice(0, HZ.random() < 0.3 ? 9 : 3)).k };
  },
});
})(globalThis.HZ);
