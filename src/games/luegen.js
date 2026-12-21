(function (HZ) {
'use strict';

const { rank } = HZ;

class Luegen extends HZ.Game {
  constructor(ids, opts) {
    super(ids, opts);
    const n = ids.length;
    this.low = n <= 4 ? 7 : 2;
    const decks = n <= 8 ? 1 : 2;
    this.copies = 4 * decks;
    this.max = decks > 1 ? 4 : 3;
    const from = HZ.rnd(n);
    this.pile = [];          // [{ by, cards }]
    this.claim = null;
    this.reveal = null;
    // Neu geben, falls schon beim Austeilen jemand leer wäre oder nur noch Asse übrig blieben
    do {
      this.gone = {};        // abgelegte Vierlinge je Wert
      this.events = [];
      this.p = ids.map(() => ({ hand: [] }));
      HZ.deck(this.low, decks).forEach((c, k) => this.p[(from + k) % n].hand.push(c));
      this.ev('deal', { n: this.p[0].hand.length });
      this.p.forEach((_, i) => this.purge(i));
    } while (this.onlyAces() || this.p.some(p => !p.hand.length));
    this.turn = HZ.rnd(n);
  }

  // Vier gleiche auf der Hand kommen offen weg.
  purge(i) {
    const g = HZ.byRank(this.p[i].hand);
    for (const r in g) if (g[r].length >= 4) {
      const four = g[r].slice(0, 4);
      this.p[i].hand = this.p[i].hand.filter(c => !four.includes(c));
      this.gone[r] = (this.gone[r] || 0) + 4;
      this.ev('quad', { p: this.ids[i], r: +r, cards: four });
    }
  }
  dead() { return Object.keys(this.gone).filter(r => this.gone[r] >= this.copies).map(Number); }
  // Sind alle ansagbaren Werte weg, wäre jede Ansage gelogen: Dann wird abgerechnet.
  onlyAces() { return this.dead().filter(r => r < 14).length === 14 - this.low; }

  actors() { return this.over || this.wait ? [] : [{ i: this.turn, must: true }]; }

  do(i, a) {
    if (i !== this.turn) throw new Error('Du bist nicht dran.');
    const p = this.p[i], last = this.pile[this.pile.length - 1];
    if (a.type === 'call') {
      if (!last) throw new Error('Es liegt noch nichts da.');
      const lie = last.cards.some(c => rank(c) !== this.claim);
      this.reveal = { cards: last.cards, by: last.by, caller: this.ids[i], lie, claim: this.claim };
      this.ev('call', { p: this.ids[i], to: last.by, lie, cards: last.cards });
      this.wait = 3000;
      return;
    }
    if (a.type !== 'lay') throw new Error('Unbekannter Zug.');
    const cards = [...new Set(a.cards || [])];
    if (!cards.length || !cards.every(c => p.hand.includes(c))) throw new Error('Diese Karten hast du nicht.');
    if (cards.length > this.max) throw new Error(`Höchstens ${this.max} Karten auf einmal.`);
    if (this.claim === null) {
      const r = +a.claim;
      if (!(r >= this.low && r <= 13)) throw new Error('Sag einen Wert an. Asse sind verboten.');
      if (this.dead().includes(r)) throw new Error('Dieser Wert ist komplett aus dem Spiel.');
      this.claim = r;
    }
    // Wer weiterspielt, glaubt dem Vorgänger. Hatte der keine Karten mehr, hat er gewonnen.
    if (last && !this.p[this.idx(last.by)].hand.length) { this.end(this.idx(last.by)); return; }
    p.hand = p.hand.filter(c => !cards.includes(c));
    this.pile.push({ by: this.ids[i], cards });
    this.ev('lay', { p: this.ids[i], n: cards.length, r: this.claim });
    this.turn = this.next(i, k => k !== i);
  }

  step() {
    const v = this.reveal, liar = this.idx(v.by), caller = this.idx(v.caller);
    const loser = v.lie ? liar : caller, winner = v.lie ? caller : liar;
    const all = this.pile.flatMap(x => x.cards);
    this.reveal = null;
    this.claim = null;
    if (!v.lie && !this.p[liar].hand.length) { this.end(liar); return; }
    this.pile = [];
    this.p[loser].hand.push(...all);
    this.ev('pickup', { p: this.ids[loser], n: all.length });
    this.purge(loser);
    if (!this.p[loser].hand.length) { this.end(loser); return; }
    if (!this.p[winner].hand.length) { this.end(winner); return; }
    if (this.onlyAces()) {
      const least = Math.min(...this.p.map(p => p.hand.length));
      this.end(this.p[winner].hand.length === least ? winner : this.p.findIndex(p => p.hand.length === least));
      return;
    }
    this.turn = winner;
  }

  end(i) {
    const order = this.ids.map((id, k) => ({ id, n: this.p[k].hand.length, first: k === i })).sort((a, b) => b.first - a.first || a.n - b.n);
    const info = {};
    for (const o of order) info[o.id] = !o.n ? 'alles los' : o.n === 1 ? '1 Karte übrig' : `${o.n} Karten übrig`;
    this.finish({ order: order.map(o => o.id), info, winner: this.ids[i], loser: order[order.length - 1].id });
  }

  view(id) {
    const i = this.idx(id), last = this.pile[this.pile.length - 1];
    return Object.assign(this.base(i), {
      seats: this.p.map((p, k) => ({ id: this.ids[k], n: p.hand.length })),
      hand: i >= 0 ? this.p[i].hand : [],
      at: this.turn, claim: this.claim, lays: this.pile.map(x => ({ by: x.by, n: x.cards.length })),
      last: last ? { by: last.by, n: last.cards.length } : null,
      reveal: this.reveal, dead: this.dead(), low: this.low, max: this.max, copies: this.copies,
    });
  }
}

function legal(v) {
  const L = { play: {}, btn: [], max: v.max };
  if (v.over || v.hold || v.me < 0 || v.at !== v.me) return L;
  for (const c of v.hand) L.play[c] = [{ type: 'lay', any: true }];
  if (v.last) L.btn.push('call');
  L.claim = v.claim === null;
  return L;
}

function predict(v, a) {
  const me = v.seats[v.me];
  if (a.type === 'lay') {
    v.hand = v.hand.filter(c => !a.cards.includes(c));
    me.n = v.hand.length;
    if (v.claim === null) v.claim = a.claim;
    v.lays = [...v.lays, { by: me.id, n: a.cards.length }];
    v.last = { by: me.id, n: a.cards.length };
  }
  v.at = -1;
  v.turn = [];
  return v;
}

function bot(v) {
  const g = HZ.byRank(v.hand), left = v.seats.length;
  const heap = v.lays.reduce((s, x) => s + x.n, 0);
  if (v.last) {
    const own = (g[v.claim] || []).length;
    const lastSeat = v.seats.find(s => s.id === v.last.by);
    if (!lastSeat.n) return { type: 'call' };
    let p = 0.1 + 0.16 * (v.last.n - 1) + 0.13 * own + 0.035 * Math.max(0, heap - v.last.n);
    if (own + v.last.n > v.copies) p = 1;
    if (!own) p += 0.1;
    if (left === 2) p += 0.08;
    if (HZ.random() < p) return { type: 'call' };
    if (own) {
      const cards = g[v.claim].slice(0, v.max);
      if (cards.length < v.max && HZ.random() < 0.18) { const x = v.hand.find(c => rank(c) !== v.claim); if (x) cards.push(x); }
      return { type: 'lay', cards };
    }
    const junk = v.hand.slice().sort((a, b) => (g[rank(a)].length - (rank(a) === 14 ? 9 : 0)) - (g[rank(b)].length - (rank(b) === 14 ? 9 : 0)));
    return { type: 'lay', cards: junk.slice(0, HZ.random() < 0.25 ? 2 : 1) };
  }
  const ranks = Object.keys(g).map(Number).filter(r => r <= 13 && !v.dead.includes(r)).sort((a, b) => g[b].length - g[a].length);
  if (!ranks.length) {
    // Nur Asse oder tote Werte: Es bleibt nur die Lüge.
    const free = [];
    for (let r = v.low; r <= 13; r++) if (!v.dead.includes(r)) free.push(r);
    return { type: 'lay', cards: v.hand.slice(0, 1), claim: HZ.pick(free.length ? free : [v.low]) };
  }
  const r = ranks[0], cards = g[r].slice(0, v.max);
  const ace = v.hand.find(c => rank(c) === 14);
  if (ace && cards.length < v.max && HZ.random() < 0.35) cards.push(ace);
  return { type: 'lay', cards, claim: r };
}

HZ.register({
  id: 'luegen', name: 'Lügen', min: 2, max: 20, Engine: Luegen, legal, predict, bot,
  short: 'Karten verdeckt legen, frech behaupten, nicht erwischen lassen.',
  options: [],
  rules: [
    'Alle Karten werden verteilt. Wer anfängt, legt 1 bis 3 Karten verdeckt ab und sagt einen Wert an, zum Beispiel „zwei Damen“. Stimmen muss das nicht.',
    'Der Nächste legt Karten dazu und behauptet denselben Wert. Oder er ruft „Lüge!“.',
    'Dann wird aufgedeckt. War es gelogen, nimmt der Lügner den ganzen Stapel. War es ehrlich, nimmt ihn der Zweifler. Der andere fängt neu an.',
    'Asse darf man nicht ansagen. Loswerden kannst du sie nur mit einer Lüge.',
    'Vier gleiche auf der Hand kommen automatisch offen weg.',
    'Wer keine Karten mehr hat und mit dem letzten Zug durchkommt, gewinnt.',
    'Sind nur noch Asse übrig, ist Schluss. Dann gewinnt, wer die wenigsten hat.',
  ],
});
})(globalThis.HZ);
