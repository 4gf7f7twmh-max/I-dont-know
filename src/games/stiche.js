(function (HZ) {
'use strict';

// Stiche raten: vor jeder Runde sagt jeder an, wie viele Stiche er macht. Nur wer genau trifft, bekommt Punkte
const { rank, suit } = HZ;
const sticht = (c, best, trump) => (suit(c) === suit(best) ? rank(c) > rank(best) : suit(c) === trump);

class Stiche extends HZ.Game {
  constructor(ids, opts) {
    super(ids, opts);
    const cap = Math.floor(51 / ids.length);
    this.plan = (this.opts.len ? [1, 2, 3, 4, 5, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6]).map(x => Math.min(x, cap));
    this.p = ids.map(() => ({ hand: [], bid: -1, got: 0, pts: 0, plus: 0 }));
    this.no = -1;
    this.dealer = HZ.rnd(ids.length);
    this.geben();
  }
  geben() {
    this.no++;
    if (this.no) this.dealer = (this.dealer + 1) % this.ids.length;
    const d = HZ.deck(2, 1), n = this.size = this.plan[this.no];
    this.p.forEach(p => { p.hand = d.splice(0, n); p.bid = -1; p.got = 0; p.plus = 0; });
    this.tc = d.pop();
    this.trump = suit(this.tc);
    this.tab = [];
    this.win = -1;
    this.phase = 'bid';
    this.turn = (this.dealer + 1) % this.ids.length;
    this.ev('deal', { n });
  }
  actors() { return this.over || this.wait ? [] : [{ i: this.turn, must: true }]; }
  // Der Letzte darf nicht so ansagen, dass es genau aufgeht
  verboten() { return this.turn === this.dealer ? this.size - this.p.reduce((s, p) => s + Math.max(0, p.bid), 0) : -1; }
  do(i, a) {
    if (i !== this.turn) throw new Error('Du bist nicht dran.');
    const p = this.p[i], n = this.ids.length;
    if (this.phase === 'bid') {
      const k = Math.floor(+a.n);
      if (a.type !== 'bid' || !(k >= 0 && k <= this.size)) throw new Error('Sag an, wie viele Stiche du machst.');
      if (k === this.verboten()) throw new Error(`${k} geht nicht, sonst ginge es genau auf.`);
      p.bid = k;
      this.ev('bid', { p: this.ids[i], n: k });
      this.turn = (i + 1) % n;
      if (this.p.every(x => x.bid >= 0)) { this.phase = 'play'; this.ev('los', { n: this.p.reduce((s, x) => s + x.bid, 0), size: this.size }); }
      return;
    }
    if (this.phase !== 'play' || a.type !== 'play') throw new Error('Moment noch.');
    const c = a.card, l = this.tab.length ? suit(this.tab[0].c) : '';
    if (!p.hand.includes(c)) throw new Error('Diese Karte hast du nicht.');
    if (l && suit(c) !== l && p.hand.some(x => suit(x) === l)) throw new Error(`Du musst ${HZ.SUIT_NAME[l]} bedienen.`);
    p.hand = p.hand.filter(x => x !== c);
    this.tab.push({ by: this.ids[i], c });
    this.ev('play', { p: this.ids[i], card: c });
    if (this.tab.length < n) { this.turn = (i + 1) % n; return; }
    let best = this.tab[0];
    for (const t of this.tab) if (sticht(t.c, best.c, this.trump)) best = t;
    this.win = this.idx(best.by);
    this.p[this.win].got++;
    this.ev('stich', { p: best.by });
    this.wait = 1900;
  }
  step() {
    if (this.phase === 'play') {
      const w = this.win;
      this.ev('clear', { p: this.ids[w] });
      this.tab = [];
      this.win = -1;
      this.turn = w;
      if (this.p[0].hand.length) return;
      this.phase = 'ende';
      this.p.forEach(p => { p.plus = p.got === p.bid ? 10 + p.bid : 0; p.pts += p.plus; });
      this.ev('wertung', { l: this.p.map((p, i) => [this.ids[i], p.plus]) });
      this.wait = 4600;
      return;
    }
    if (this.no + 1 < this.plan.length) { this.geben(); return; }
    const order = this.ids.map((id, i) => i).sort((a, b) => this.p[b].pts - this.p[a].pts || a - b).map(i => this.ids[i]), info = {};
    this.ids.forEach((id, i) => { info[id] = `${this.p[i].pts} Punkte`; });
    this.finish({ order, info, winner: order[0], loser: null });
  }
  view(id) {
    const i = this.idx(id);
    return Object.assign(this.base(i), {
      seats: this.p.map((p, k) => ({ id: this.ids[k], n: p.hand.length, bid: p.bid, got: p.got, pts: p.pts, plus: p.plus })),
      hand: i >= 0 ? this.p[i].hand : [], tab: this.tab, tc: this.tc, trump: this.trump, win: this.win, size: this.size,
      no: this.no, rounds: this.plan.length, dealer: this.dealer, at: this.wait ? -1 : this.turn, phase: this.phase, nein: this.phase === 'bid' && !this.wait ? this.verboten() : -1,
    });
  }
}

function legal(v) {
  const L = { play: {}, btn: [], need: 0 };
  if (v.over || v.hold || v.at !== v.me || v.me < 0) return L;
  if (v.phase === 'bid') { for (let n = 0; n <= v.size; n++) if (n !== v.nein) L.btn.push('b' + n); return L; }
  if (v.phase !== 'play') return L;
  const l = v.tab.length ? suit(v.tab[0].c) : '', muss = l && v.hand.some(c => suit(c) === l);
  for (const c of v.hand) if (!muss || suit(c) === l) L.play[c] = [{ type: 'play', card: c }];
  return L;
}
function predict(v, a) {
  const me = v.seats[v.me];
  if (a.type === 'play') { v.hand = v.hand.filter(c => c !== a.card); me.n = v.hand.length; v.tab = [...v.tab, { by: me.id, c: a.card }]; }
  if (a.type === 'bid') me.bid = a.n;
  v.at = -1;
  v.turn = [];
  return v;
}
function bot(v) {
  const n = v.seats.length, t = v.trump, me = v.seats[v.me];
  if (v.at !== v.me) return null;
  if (v.phase === 'bid') {
    let s = 0;
    for (const c of v.hand) { const r = rank(c), kurz = v.hand.filter(x => suit(x) === suit(c)).length; s += suit(c) === t ? 0.34 + (r - 2) / 12 * 0.6 : r === 14 ? 0.72 : r === 13 ? 0.45 : r === 12 && n < 5 ? 0.25 : v.size === 1 ? (r / 14) * 0.3 : 0.03 + (kurz === 1 ? 0.03 : 0); }
    let k = Math.max(0, Math.min(v.size, Math.round(s * (n > 5 ? 0.88 : 1) + (HZ.random() - 0.5) * 0.3)));
    if (k === v.nein) k = k > s || k === v.size ? k - 1 : k + 1;
    if (k < 0) k = 1;
    return { type: 'bid', n: k };
  }
  const L = legal(v), l = Object.keys(L.play), need = me.bid - me.got, wert = (c) => rank(c) + (suit(c) === t ? 20 : 0), auf = l.slice().sort((a, b) => wert(a) - wert(b));
  if (!l.length) return null;
  if (!v.tab.length) return { type: 'play', card: need > 0 ? auf[auf.length - 1] : auf[0] };
  let best = v.tab[0].c;
  for (const x of v.tab) if (sticht(x.c, best, t)) best = x.c;
  const holt = auf.filter(c => sticht(c, best, t)), nicht = auf.filter(c => !holt.includes(c)), letzter = v.tab.length === n - 1;
  if (need > 0) return { type: 'play', card: holt.length ? (letzter ? holt[0] : holt[holt.length - 1]) : nicht[0] };
  return { type: 'play', card: nicht.length ? nicht[nicht.length - 1] : letzter ? holt[holt.length - 1] : holt[0] };
}

HZ.register({
  id: 'stiche', name: 'Stiche raten', min: 3, max: 10, Engine: Stiche, legal, predict, bot, sticht,
  short: 'Erst ansagen, wie viele Stiche du machst. Dann genau so viele machen.',
  options: [{ key: 'len', name: 'Länge', def: 0, choices: [['Sechs Runden', 'Erst eine Karte, dann zwei, bis sechs'], ['Zehn Runden', 'Von einer Karte bis fünf und wieder zurück']] }],
  rules: [
    'In der ersten Runde bekommt jeder eine Karte, in der zweiten zwei und so weiter. Eine Karte wird aufgedeckt, ihre Farbe ist Trumpf.',
    'Vor dem Spielen sagt jeder reihum an, wie viele Stiche er macht. Der Letzte darf nicht so ansagen, dass alle recht haben könnten.',
    'Einer spielt eine Karte aus. Die anderen müssen dieselbe Farbe legen, wenn sie sie haben. Sonst dürfen sie legen, was sie wollen, auch Trumpf.',
    'Die höchste Karte der ausgespielten Farbe holt den Stich. Liegt Trumpf, holt ihn der höchste Trumpf. Wer den Stich holt, spielt als Nächster aus.',
    'Wer genau so viele Stiche hat wie angesagt, bekommt zehn Punkte und einen für jeden Stich. Alle anderen gehen leer aus.',
    'Null ansagen geht auch: Dann darfst du keinen einzigen Stich machen.',
  ],
});
})(globalThis.HZ);
