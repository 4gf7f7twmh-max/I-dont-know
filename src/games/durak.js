(function (HZ) {
'use strict';

const { suit, rank } = HZ;
const HAND = 6;

const beats = (a, d, trump) => (suit(d) === suit(a) ? rank(d) > rank(a) : suit(d) === trump && suit(a) !== trump);
const tableRanks = (table) => {
  const s = new Set();
  for (const p of table) { s.add(rank(p.a)); if (p.d) s.add(rank(p.d)); }
  return s;
};
const open = (table) => table.filter(p => !p.d).length;

class Durak extends HZ.Game {
  constructor(ids, opts) {
    super(ids, opts);
    const n = ids.length;
    const decks = n > 8 ? Math.ceil((n * HAND * 1.5) / 52) : 1;
    this.deck = HZ.deck(n > 6 ? 2 : 6, decks);
    this.trumpCard = this.deck[0];          // liegt unten, wird zuletzt gezogen
    this.trump = suit(this.trumpCard);
    this.p = ids.map(() => ({ hand: [], out: 0 }));
    this.gone = 0;
    this.order = [];
    this.bout = 0;
    for (let k = 0; k < HAND; k++) for (const p of this.p) p.hand.push(this.deck.pop());
    this.ev('deal', { n: HAND });

    let first = -1, low = 99;
    this.p.forEach((p, i) => p.hand.forEach(c => {
      if (suit(c) === this.trump && rank(c) < low) { low = rank(c); first = i; }
    }));
    if (first < 0) first = HZ.rnd(n);
    this.startBout(first);
  }

  startBout(att) {
    this.bout++;
    this.att = att;
    this.def = this.next(att, j => !this.p[j].out);
    this.table = [];
    this.taking = false;
    this.passed = [];
    this.defStart = this.p[this.def].hand.length;
    this.ev('bout', { a: this.ids[this.att], d: this.ids[this.def] });
  }

  limit() { return Math.min(this.bout === 1 ? 5 : 6, this.defStart); }
  room() { return this.table.length < this.limit() && open(this.table) < this.p[this.def].hand.length; }
  canThrow(i) {
    if (i === this.def || this.p[i].out || !this.table.length || !this.room()) return false;
    const r = tableRanks(this.table);
    return this.p[i].hand.some(c => r.has(rank(c)));
  }
  // Wer könnte noch etwas dazulegen und hat noch nicht abgewinkt?
  waiting() { return this.p.map((_, i) => i).filter(i => !this.passed.includes(i) && this.canThrow(i)); }

  actors() {
    if (this.over || this.wait) return [];
    if (!this.table.length) return [{ i: this.att, must: true }];
    const throwers = this.waiting().map(i => ({ i, must: false, quick: true }));
    if (!this.taking && open(this.table)) return [{ i: this.def, must: true }, ...throwers];
    return throwers;
  }

  do(i, a) {
    const p = this.p[i];
    if (p.out) throw new Error('Du bist schon raus.');
    const has = () => { if (!p.hand.includes(a.card)) throw new Error('Diese Karte hast du nicht.'); };
    const before = tableRanks(this.table);
    switch (a.type) {
      case 'attack': {
        has();
        if (i === this.def) throw new Error('Du verteidigst gerade.');
        if (!this.table.length) {
          if (i !== this.att) throw new Error('Der Angreifer spielt zuerst aus.');
        } else if (!before.has(rank(a.card))) throw new Error('Diesen Wert gibt es auf dem Tisch noch nicht.');
        if (!this.room()) throw new Error('Mehr Karten gehen gerade nicht.');
        p.hand.splice(p.hand.indexOf(a.card), 1);
        this.table.push({ a: a.card, d: null, by: this.ids[i] });
        this.ev('attack', { p: this.ids[i], c: a.card, first: this.table.length === 1 });
        break;
      }
      case 'defend': {
        has();
        if (i !== this.def) throw new Error('Du verteidigst gerade nicht.');
        if (this.taking) throw new Error('Du nimmst schon auf.');
        const pair = this.table[a.target];
        if (!pair || pair.d) throw new Error('Diese Karte ist schon geschlagen.');
        if (!beats(pair.a, a.card, this.trump)) throw new Error('Diese Karte sticht nicht.');
        p.hand.splice(p.hand.indexOf(a.card), 1);
        pair.d = a.card;
        this.ev('defend', { p: this.ids[i], c: a.card, trump: suit(a.card) === this.trump && suit(pair.a) !== this.trump });
        break;
      }
      case 'transfer': {
        has();
        if (!this.canTransfer(i)) throw new Error('Schieben geht gerade nicht.');
        if (rank(this.table[0].a) !== rank(a.card)) throw new Error('Zum Schieben brauchst du denselben Wert.');
        p.hand.splice(p.hand.indexOf(a.card), 1);
        this.table.push({ a: a.card, d: null, by: this.ids[i] });
        this.att = i;
        this.def = this.next(i, j => !this.p[j].out);
        this.defStart = this.p[this.def].hand.length;
        this.passed = [];
        this.ev('transfer', { p: this.ids[i], to: this.ids[this.def], c: a.card });
        break;
      }
      case 'take':
        if (i !== this.def) throw new Error('Nur der Verteidiger nimmt auf.');
        if (this.taking) return;
        if (!open(this.table)) throw new Error('Es liegt nichts offen.');
        this.taking = true;
        this.passed = [];
        this.ev('take', { p: this.ids[i] });
        break;
      case 'pass':
        if (i === this.def) throw new Error('Der Verteidiger kann nicht passen.');
        if (!this.table.length) throw new Error('Es muss zuerst ausgespielt werden.');
        if (!this.passed.includes(i)) this.passed.push(i);
        this.ev('pass', { p: this.ids[i] });
        break;
      default: throw new Error('Unbekannter Zug.');
    }
    // Neue Werte auf dem Tisch: Wer dazu etwas hat, darf wieder mitreden.
    const now = tableRanks(this.table);
    this.passed = this.passed.filter(j => !this.p[j].hand.some(c => now.has(rank(c)) && !before.has(rank(c))));
    this.settle();
  }

  canTransfer(i) {
    if (!this.opts.transfer || i !== this.def || this.taking) return false;
    if (!this.table.length || this.table.some(p => p.d)) return false;
    if (this.table.length + 1 > (this.bout === 1 ? 5 : 6)) return false;
    const nx = this.next(i, j => !this.p[j].out);
    return nx >= 0 && nx !== i && this.p[nx].hand.length >= this.table.length + 1;
  }

  settle() {
    if (!this.table.length) return;
    if (this.taking) { if (!this.waiting().length) this.wait = 1500; return; }
    if (open(this.table)) return;
    if (!this.p[this.def].hand.length || !this.waiting().length) this.wait = 1700;
  }

  step() {
    const d = this.def, def = this.p[d], cards = [];
    for (const x of this.table) { cards.push(x.a); if (x.d) cards.push(x.d); }
    const took = this.taking;
    if (took) {
      def.hand.push(...cards);
      this.ev('pickup', { p: this.ids[d], n: cards.length });
    } else {
      this.gone += cards.length;
      this.ev('bito', { p: this.ids[d], n: cards.length });
    }
    this.table = [];
    // Nachziehen: Angreifer zuerst, Verteidiger zuletzt
    const n = this.ids.length, seq = [];
    for (let k = 0; k < n; k++) { const j = (this.att + k) % n; if (j !== d) seq.push(j); }
    seq.push(d);
    for (const j of seq) {
      const p = this.p[j];
      let got = 0;
      while (!p.out && p.hand.length < HAND && this.deck.length) { p.hand.push(this.deck.pop()); got++; }
      if (got) this.ev('draw', { p: this.ids[j], n: got });
    }
    // Reihenfolge beim Rausgehen: Wer zuerst dran war, ist zuerst raus.
    for (const j of seq) {
      const p = this.p[j];
      if (!p.out && !p.hand.length && !this.deck.length) {
        this.order.push(this.ids[j]);
        p.out = this.order.length;
        this.ev('out', { p: this.ids[j], place: p.out });
      }
    }
    const left = this.p.map((_, i) => i).filter(i => !this.p[i].out);
    if (left.length <= 1) {
      const loser = left.length ? this.ids[left[0]] : null;
      this.finish({ order: loser ? [...this.order, loser] : this.order.slice(), loser, winner: this.order[0], title: loser ? 'Durak' : null });
      return;
    }
    this.startBout(took ? this.next(d, j => !this.p[j].out) : def.out ? this.next(d, j => !this.p[j].out) : d);
  }

  view(id) {
    const i = this.idx(id);
    return Object.assign(this.base(i), {
      seats: this.p.map((p, k) => ({
        id: this.ids[k], n: p.hand.length, out: p.out,
        role: this.over ? '' : k === this.att ? 'a' : k === this.def ? 'd' : '',
        passed: this.passed.includes(k),
      })),
      hand: i >= 0 ? this.p[i].hand : [],
      table: this.table, trump: this.trump, trumpCard: this.trumpCard, deck: this.deck.length, gone: this.gone,
      taking: this.taking, limit: this.limit(), space: !this.over && this.room(),
      push: i >= 0 && this.canTransfer(i), bout: this.bout,
    });
  }
}

// Was darf ich gerade? Läuft auf der Sicht, also im Browser und bei den Computergegnern gleich.
function legal(v) {
  const L = { play: {}, btn: [] };
  const me = v.seats[v.me];
  if (!me || me.out || v.over || v.hold) return L;
  if (me.role === 'd') {
    if (v.taking || !v.table.length) return L;
    for (const c of v.hand) {
      const m = [];
      v.table.forEach((t, k) => { if (!t.d && beats(t.a, c, v.trump)) m.push({ type: 'defend', card: c, target: k }); });
      if (v.push && rank(c) === rank(v.table[0].a)) m.push({ type: 'transfer', card: c });
      if (m.length) L.play[c] = m;
    }
    if (open(v.table)) L.btn.push('take');
    return L;
  }
  if (!v.table.length) {
    if (me.role === 'a') for (const c of v.hand) L.play[c] = [{ type: 'attack', card: c }];
    return L;
  }
  if (v.space) {
    const r = tableRanks(v.table);
    for (const c of v.hand) if (r.has(rank(c))) L.play[c] = [{ type: 'attack', card: c }];
  }
  if (Object.keys(L.play).length && !me.passed) L.btn.push('pass');
  return L;
}

// Zug sofort in der eigenen Sicht zeigen, bevor der Gastgeber ihn bestätigt
function predict(v, a) {
  const me = v.seats[v.me];
  const drop = () => { v.hand = v.hand.filter(c => c !== a.card); me.n = v.hand.length; };
  if (a.type === 'attack') { drop(); v.table.push({ a: a.card, d: null, by: me.id }); }
  else if (a.type === 'defend') { drop(); if (v.table[a.target]) v.table[a.target].d = a.card; }
  else if (a.type === 'transfer') { drop(); v.table.push({ a: a.card, d: null, by: me.id }); me.role = 'a'; v.push = false; v.space = false; }
  else if (a.type === 'take') v.taking = true;
  else if (a.type === 'pass') me.passed = true;
  v.turn = v.turn.filter(i => i !== v.me);
  return v;
}

const cost = (c, v) => rank(c) + (suit(c) === v.trump ? 13 : 0);

function bot(v) {
  const L = legal(v), me = v.seats[v.me];
  const cards = Object.keys(L.play).sort((a, b) => cost(a, v) - cost(b, v));
  if (me.role === 'd') {
    // Schieben, wenn es billig ist
    const push = cards.find(c => L.play[c].some(m => m.type === 'transfer') && (suit(c) !== v.trump || rank(c) < 10));
    if (push && HZ.random() < 0.85) return { type: 'transfer', card: push };
    // Lässt sich alles schlagen? Teuerste Angriffe zuerst bedienen, immer mit der billigsten passenden Karte.
    const todo = v.table.map((t, k) => ({ t, k })).filter(x => !x.t.d).sort((a, b) => cost(b.t.a, v) - cost(a.t.a, v));
    if (!todo.length) return null;
    const free = v.hand.slice().sort((a, b) => cost(a, v) - cost(b, v));
    const plan = [];
    for (const x of todo) {
      const j = free.findIndex(c => beats(x.t.a, c, v.trump));
      if (j < 0) return { type: 'take' };
      plan.push({ card: free.splice(j, 1)[0], target: x.k, a: x.t.a });
    }
    // Für Kleinkram keine hohen Trümpfe verheizen, solange noch gezogen wird
    const price = plan.reduce((s, x) => s + Math.max(0, cost(x.card, v) - 13), 0);
    if (v.deck > 4 && v.table.length < 3 && price > 11) return { type: 'take' };
    const first = plan[plan.length - 1];
    return { type: 'defend', card: first.card, target: first.target };
  }
  if (!v.table.length) {
    if (!cards.length) return null;
    const groups = HZ.byRank(v.hand);
    const score = (c) => cost(c, v) - (groups[rank(c)].length - 1) * 1.6;
    return { type: 'attack', card: cards.sort((a, b) => score(a) - score(b))[0] };
  }
  if (!cards.length) return L.btn.includes('pass') ? { type: 'pass' } : null;
  const c = cards[0];
  const cheap = suit(c) !== v.trump && (rank(c) <= (v.taking ? 12 : 11) || v.deck === 0);
  const endgame = v.deck === 0 && !v.taking && v.seats[v.seats.findIndex(s => s.role === 'd')].n <= 3;
  if (cheap || endgame) return { type: 'attack', card: c };
  return { type: 'pass' };
}

HZ.register({
  id: 'durak', name: 'Durak', min: 2, max: 20, Engine: Durak, legal, predict, bot, beats,
  short: 'Werd deine Karten los. Der Letzte ist der Dumme.',
  options: [{ key: 'transfer', name: 'Schieben erlaubt', hint: 'Mit gleichem Wert den Angriff weitergeben', def: false }],
  rules: [
    'Jeder hat 6 Karten. Die unterste Karte im Stapel bestimmt den Trumpf, Trumpf sticht jede andere Farbe.',
    'Der Angreifer legt eine Karte. Wer links von ihm sitzt, muss sie schlagen: mit einer höheren Karte derselben Farbe oder mit Trumpf.',
    'Alle anderen dürfen Karten dazulegen, deren Wert schon auf dem Tisch liegt. Höchstens 6 pro Runde, in der ersten Runde 5.',
    'Alles geschlagen: Die Karten kommen weg und der Verteidiger greift als Nächster an. Nicht geschafft: Er nimmt alles auf und setzt aus.',
    'Danach ziehen alle wieder auf 6 Karten. Ist der Stapel leer und deine Hand auch, bist du raus.',
    'Wer zuletzt noch Karten hat, ist der Durak.',
    'Mit Schieben: Solange nichts geschlagen ist, legst du eine Karte mit gleichem Wert dazu und der Nächste muss alles schlagen.',
  ],
});
})(globalThis.HZ);
