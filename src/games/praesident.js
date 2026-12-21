(function (HZ) {
'use strict';

const { rank } = HZ;

class Praesident extends HZ.Game {
  constructor(ids, opts) {
    super(ids, opts);
    const n = ids.length;
    this.low = n <= 4 ? 7 : 2;
    this.deck = HZ.deck(this.low, n <= 8 ? 1 : Math.ceil((n * 7) / 52));
    this.size = this.deck.length;
    this.p = ids.map(() => ({ hand: [], out: 0 }));
    const from = HZ.rnd(n);
    this.deck.forEach((c, k) => this.p[(from + k) % n].hand.push(c));
    this.deck = [];
    this.order = [];
    this.trick = null;      // { n, r, by, plays: [{ by, cards }] }
    this.passed = [];
    this.swaps = [];        // offene Rückgaben: { from, to, n }
    this.next2 = null;
    this.phase = 'play';
    this.ev('deal', { n: this.p[0].hand.length });

    // Karten tauschen, wenn dieselbe Runde noch einmal spielt
    const prev = this.opts.prev;
    const lowest = this.p.findIndex(p => p.hand.some(c => c === HZ.card('D', this.low, 0)));
    this.turn = lowest;
    if (Array.isArray(prev) && n >= 3 && prev.length === n && prev.every(id => ids.includes(id))) {
      const at = (k) => ids.indexOf(prev[k]);
      const deals = n >= 4 ? [[at(n - 1), at(0), 2], [at(n - 2), at(1), 1]] : [[at(n - 1), at(0), 1]];
      for (const [poor, rich, k] of deals) {
        const h = this.p[poor].hand.sort((a, b) => rank(b) - rank(a));
        const gift = h.splice(0, k);
        this.p[rich].hand.push(...gift);
        this.swaps.push({ from: rich, to: poor, n: k, got: gift });
        this.ev('tribute', { p: ids[poor], to: ids[rich], n: k });
      }
      this.phase = 'swap';
      this.turn = at(n - 1);
    }
  }

  actors() {
    if (this.over || this.wait) return [];
    if (this.phase === 'swap') return this.swaps.map(s => ({ i: s.from, must: true }));
    return [{ i: this.turn, must: true }];
  }

  groups(i) { return HZ.byRank(this.p[i].hand); }
  canBeat(i) {
    const t = this.trick;
    if (!t) return true;
    return Object.entries(this.groups(i)).some(([r, cs]) => +r > t.r && cs.length >= t.n);
  }

  do(i, a) {
    if (this.phase === 'swap') {
      const k = this.swaps.findIndex(s => s.from === i);
      if (k < 0) throw new Error('Warte, bis die Karten getauscht sind.');
      const s = this.swaps[k], cards = [...new Set(a.cards || [])];
      if (a.type !== 'give' || cards.length !== s.n || !cards.every(c => this.p[i].hand.includes(c))) throw new Error(`Gib genau ${s.n === 1 ? 'eine Karte' : 'zwei Karten'} zurück.`);
      this.p[i].hand = this.p[i].hand.filter(c => !cards.includes(c));
      this.p[s.to].hand.push(...cards);
      this.swaps.splice(k, 1);
      this.ev('give', { p: this.ids[i], to: this.ids[s.to], n: s.n });
      if (!this.swaps.length) this.phase = 'play';
      return;
    }
    if (i !== this.turn) throw new Error('Du bist nicht dran.');
    if (a.type === 'pass') {
      if (!this.trick) throw new Error('Du spielst aus, passen geht nicht.');
      this.passed.push(i);
      this.ev('pass', { p: this.ids[i] });
      this.forward();
      return;
    }
    if (a.type !== 'play') throw new Error('Unbekannter Zug.');
    const cards = [...new Set(a.cards || [])], p = this.p[i];
    if (!cards.length || !cards.every(c => p.hand.includes(c))) throw new Error('Diese Karten hast du nicht.');
    const r = rank(cards[0]);
    if (!cards.every(c => rank(c) === r)) throw new Error('Nur gleiche Werte zusammen.');
    const t = this.trick;
    if (t && cards.length !== t.n) throw new Error(`Hier liegen ${t.n} gleiche. Du brauchst auch ${t.n}.`);
    if (t && r <= t.r) throw new Error('Das ist nicht höher.');
    p.hand = p.hand.filter(c => !cards.includes(c));
    if (!t) this.trick = { n: cards.length, r, by: i, plays: [] };
    Object.assign(this.trick, { r, by: i });
    this.trick.plays.push({ by: this.ids[i], cards });
    this.ev('play', { p: this.ids[i], cards });
    if (!p.hand.length) {
      this.order.push(this.ids[i]);
      p.out = this.order.length;
      this.ev('out', { p: this.ids[i], place: p.out });
    }
    if (this.p.filter(x => !x.out).length <= 1) { this.wait = 1500; this.next2 = 'end'; return; }
    this.forward();
  }

  // Weiter zum Nächsten. Wer nicht drüberkommt, passt automatisch.
  forward() {
    const t = this.trick;
    let j = this.turn;
    for (;;) {
      j = this.next(j, k => k === t.by || (!this.p[k].out && !this.passed.includes(k)));
      if (j === t.by || j < 0) { this.wait = 1800; this.next2 = 'clear'; return; }
      if (this.canBeat(j)) { this.turn = j; return; }
      this.passed.push(j);
      this.ev('pass', { p: this.ids[j], auto: true });
    }
  }

  step() {
    const by = this.trick.by;
    this.ev('clear', { p: this.ids[by] });
    this.trick = null;
    this.passed = [];
    if (this.next2 === 'end') {
      const last = this.p.findIndex(p => !p.out);
      const order = last >= 0 ? [...this.order, this.ids[last]] : this.order.slice();
      const n = order.length, info = {};
      order.forEach((id, k) => { info[id] = title(k, n); });
      this.finish({ order, info, winner: order[0], loser: order[n - 1] });
      return;
    }
    this.turn = this.p[by].out ? this.next(by, k => !this.p[k].out) : by;
  }

  view(id) {
    const i = this.idx(id), s = this.swaps.find(x => x.from === i);
    return Object.assign(this.base(i), {
      seats: this.p.map((p, k) => ({ id: this.ids[k], n: p.hand.length, out: p.out, passed: this.passed.includes(k) })),
      hand: i >= 0 ? this.p[i].hand : [],
      trick: this.trick && { n: this.trick.n, r: this.trick.r, by: this.trick.by, plays: this.trick.plays.slice(-6), more: Math.max(0, this.trick.plays.length - 6) },
      at: this.phase === 'play' ? this.turn : -1, phase: this.phase,
      give: s ? { n: s.n, to: this.ids[s.to], got: s.got } : null,
    });
  }
}

function title(k, n) {
  if (k === 0) return 'Präsident';
  if (k === n - 1) return 'Arschloch';
  if (n >= 4 && k === 1) return 'Vizepräsident';
  if (n >= 4 && k === n - 2) return 'Vize-Arschloch';
  return 'Bürger';
}

function legal(v) {
  const L = { play: {}, btn: [], need: 0 };
  const me = v.seats[v.me];
  if (!me || me.out || v.over || v.hold) return L;
  if (v.phase === 'swap') {
    if (v.give) { L.need = v.give.n; L.exact = true; for (const c of v.hand) L.play[c] = [{ type: 'give', any: true }]; }
    return L;
  }
  if (v.at !== v.me) return L;
  const g = HZ.byRank(v.hand);
  for (const r in g) {
    if (v.trick && (+r <= v.trick.r || g[r].length < v.trick.n)) continue;
    for (const c of g[r]) L.play[c] = [{ type: 'play', group: g[r] }];
  }
  L.need = v.trick ? v.trick.n : 0;
  if (v.trick) L.btn.push('pass');
  return L;
}

function predict(v, a) {
  const me = v.seats[v.me];
  if (a.type === 'play' || a.type === 'give') {
    v.hand = v.hand.filter(c => !a.cards.includes(c));
    me.n = v.hand.length;
  }
  if (a.type === 'play') {
    const plays = v.trick ? v.trick.plays : [];
    v.trick = { n: a.cards.length, r: rank(a.cards[0]), by: v.me, plays: [...plays, { by: me.id, cards: a.cards }].slice(-6), more: v.trick ? v.trick.more : 0 };
  }
  if (a.type === 'give') v.give = null;
  if (a.type === 'pass') me.passed = true;
  v.at = -1;
  v.turn = [];
  return v;
}

function bot(v) {
  const g = HZ.byRank(v.hand), ranks = Object.keys(g).map(Number).sort((a, b) => a - b);
  if (v.phase === 'swap') {
    if (!v.give) return null;
    // Niedrige Einzelkarten zurückgeben
    const h = v.hand.slice().sort((a, b) => (rank(a) + (g[rank(a)].length - 1) * 2.5) - (rank(b) + (g[rank(b)].length - 1) * 2.5));
    return { type: 'give', cards: h.slice(0, v.give.n) };
  }
  if (!v.trick) {
    if (!ranks.length) return null;
    // Niedrig anfangen, Gruppen am Stück
    const r = ranks.length === 2 && g[ranks[1]].length >= 1 && ranks[1] >= 13 ? ranks[1] : ranks[0];
    return { type: 'play', cards: g[r] };
  }
  const t = v.trick, few = Math.min(...v.seats.filter((s, i) => i !== v.me && !s.out).map(s => s.n));
  const ok = ranks.filter(r => r > t.r && g[r].length >= t.n);
  if (!ok.length) return { type: 'pass' };
  const exact = ok.find(r => g[r].length === t.n);
  const r = exact || ok[0];
  const pricey = r >= 13 && v.hand.length > 5 && few > 3;
  const split = !exact && v.hand.length > 4;
  if ((pricey && HZ.random() < 0.55) || (split && HZ.random() < 0.6)) return { type: 'pass' };
  return { type: 'play', cards: g[r].slice(0, t.n) };
}

HZ.register({
  id: 'praesident', name: 'Präsident', min: 3, max: 20, Engine: Praesident, legal, predict, bot, title,
  short: 'Erster raus regiert, Letzter ist das Arschloch.',
  options: [],
  rules: [
    'Alle Karten werden verteilt. Niedrigste Karte ist die 7 (ab 5 Spielern die 2), höchste das Ass. Farben sind egal.',
    'Wer ausspielt, legt eine oder mehrere gleiche Karten. Die anderen müssen genauso viele mit höherem Wert legen oder passen.',
    'Wer passt, ist für diesen Stich raus. Kommt keiner mehr drüber, spielt der Letzte neu aus.',
    'Kannst du nicht drüber, passt das Spiel für dich, damit es schnell geht.',
    'Wer zuerst keine Karten mehr hat, ist Präsident. Der Letzte ist das Arschloch.',
    'Nächste Runde: Das Arschloch gibt dem Präsidenten seine 2 besten Karten und bekommt 2 beliebige zurück. Die beiden Vize tauschen je eine. Zu dritt wird nur eine getauscht.',
  ],
});
})(globalThis.HZ);
