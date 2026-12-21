(function (HZ) {
'use strict';

const { suit, rank } = HZ;
const worth = (c) => (rank(c) === 14 ? 11 : rank(c) > 10 ? 10 : rank(c));

// 33 = drei Asse, 30.5 = drei gleiche, sonst beste Farbe
function value(h) {
  if (h.length === 3 && h.every(c => rank(c) === rank(h[0]))) return rank(h[0]) === 14 ? 33 : 30.5;
  const s = {};
  for (const c of h) s[suit(c)] = (s[suit(c)] || 0) + worth(c);
  return Math.max(0, ...Object.values(s));
}

class Schwimmen extends HZ.Game {
  constructor(ids, opts) {
    super(ids, opts);
    this.lives0 = this.opts.short ? 1 : 3;
    this.p = ids.map(() => ({ hand: [], lives: this.lives0, out: 0 }));
    this.losers = [];       // zuerst Ausgeschiedene vorne
    this.round = 0;
    this.start = HZ.rnd(ids.length);
    this.deal();
  }

  live() { return this.p.map((_, i) => i).filter(i => !this.p[i].out); }

  deal() {
    const n = this.live().length;
    this.round++;
    this.deck = n <= 9 ? HZ.deck(7) : n <= 16 ? HZ.deck(2) : HZ.deck(7, 2);
    for (const p of this.p) p.hand = [];
    for (let k = 0; k < 3; k++) for (const i of this.live()) this.p[i].hand.push(this.deck.pop());
    this.mid = [this.deck.pop(), this.deck.pop(), this.deck.pop()];
    this.pushes = 0;
    this.knock = null;
    this.show = null;
    this.turn = this.start;
    this.ev('deal', { n: 3, round: this.round });
    const hit = this.live().find(i => value(this.p[i].hand) >= 31);
    if (hit !== undefined) this.showdown(hit);
  }

  actors() { return this.over || this.wait ? [] : [{ i: this.turn, must: true }]; }

  do(i, a) {
    if (i !== this.turn) throw new Error('Du bist nicht dran.');
    const p = this.p[i];
    if (a.type === 'swap') {
      const x = p.hand.indexOf(a.own), y = this.mid.indexOf(a.mid);
      if (x < 0 || y < 0) throw new Error('Diese Karten gehen nicht.');
      [p.hand[x], this.mid[y]] = [this.mid[y], p.hand[x]];
      this.pushes = 0;
      this.ev('swap', { p: this.ids[i], out: a.own, in: a.mid });
    } else if (a.type === 'all') {
      [p.hand, this.mid] = [this.mid, p.hand];
      this.pushes = 0;
      this.ev('all', { p: this.ids[i] });
    } else if (a.type === 'push') {
      this.pushes++;
      this.ev('push', { p: this.ids[i] });
    } else if (a.type === 'knock') {
      if (this.knock !== null) throw new Error('Es wurde schon geklopft.');
      this.knock = i;
      this.ev('knock', { p: this.ids[i] });
    } else throw new Error('Unbekannter Zug.');
    if (value(p.hand) >= 31) { this.showdown(i); return; }
    if (this.knock === null && this.pushes >= this.live().length) {
      if (this.deck.length < 3) { this.showdown(null); return; }
      this.mid = [this.deck.pop(), this.deck.pop(), this.deck.pop()];
      this.pushes = 0;
      this.ev('newmid', {});
    }
    this.turn = this.next(i, k => !this.p[k].out);
    if (this.turn === this.knock) this.showdown(null);
  }

  showdown(hit) {
    const live = this.live(), vals = {};
    for (const i of live) vals[i] = value(this.p[i].hand);
    let lose;
    if (hit !== null && vals[hit] === 33) lose = live.filter(i => i !== hit);
    else { const lo = Math.min(...live.map(i => vals[i])); lose = live.filter(i => vals[i] === lo); }
    // Würden alle gleichzeitig untergehen, zählt die Runde nicht.
    if (live.every(i => lose.includes(i))) lose = [];
    const gone = lose.filter(i => this.p[i].lives === 0);
    if (gone.length === live.length) lose = [];
    this.show = { hit: hit === null ? null : this.ids[hit], fire: hit !== null && vals[hit] === 33, lose: lose.map(i => this.ids[i]) };
    this.ev('show', { hit: this.show.hit, v: hit === null ? null : vals[hit], lose: this.show.lose, fire: this.show.fire });
    this.wait = 6500;
  }

  step() {
    const lose = this.show.lose.map(id => this.idx(id));
    lose.sort((a, b) => value(this.p[a].hand) - value(this.p[b].hand));
    for (const i of lose) {
      const p = this.p[i];
      if (p.lives > 0) { p.lives--; this.ev('life', { p: this.ids[i], lives: p.lives }); }
      else { p.out = 1; this.losers.push(this.ids[i]); this.ev('drown', { p: this.ids[i] }); }
    }
    const live = this.live();
    if (live.length <= 1) {
      const order = [...live.map(i => this.ids[i]), ...this.losers.slice().reverse()];
      order.forEach((id, k) => { this.p[this.idx(id)].out = k ? k + 1 : 0; });
      this.finish({ order, info: { [order[0]]: 'trocken geblieben' }, winner: order[0], loser: order[order.length - 1] });
      return;
    }
    this.start = this.next(this.start, k => !this.p[k].out);
    this.deal();
  }

  view(id) {
    const i = this.idx(id), open = !!this.show;
    return Object.assign(this.base(i), {
      seats: this.p.map((p, k) => ({
        id: this.ids[k], n: p.hand.length, lives: p.lives, out: p.out, knocked: this.knock === k,
        hand: open && !p.out ? p.hand : null, v: open && !p.out ? value(p.hand) : null,
      })),
      hand: i >= 0 ? this.p[i].hand : [], v: i >= 0 ? value(this.p[i].hand) : 0,
      mid: this.mid, deck: this.deck.length, at: this.turn, knock: this.knock, round: this.round, show: this.show, lives0: this.lives0,
    });
  }
}

function legal(v) {
  const L = { play: {}, btn: [] };
  if (v.over || v.hold || v.me < 0 || v.at !== v.me || v.seats[v.me].out) return L;
  for (const c of v.hand) L.play[c] = v.mid.map(m => ({ type: 'swap', own: c, mid: m }));
  L.btn.push('all', 'push');
  if (v.knock === null) L.btn.push('knock');
  return L;
}

function predict(v, a) {
  if (a.type === 'swap') {
    v.hand = v.hand.map(c => (c === a.own ? a.mid : c));
    v.mid = v.mid.map(c => (c === a.mid ? a.own : c));
  } else if (a.type === 'all') [v.hand, v.mid] = [v.mid, v.hand];
  else if (a.type === 'knock') { v.knock = v.me; v.seats[v.me].knocked = true; }
  v.v = value(v.hand);
  v.at = -1;
  v.turn = [];
  return v;
}

function bot(v) {
  const now = value(v.hand), pot = (h) => {
    // Kleiner Bonus für Hände, aus denen noch etwas werden kann
    const g = HZ.byRank(h), pair = Object.values(g).some(x => x.length === 2);
    return value(h) + (pair ? 3 : 0);
  };
  let best = { s: pot(v.hand), a: null };
  for (const c of v.hand) for (const m of v.mid) {
    const h = v.hand.map(x => (x === c ? m : x)), s = pot(h);
    if (s > best.s + 0.4) best = { s, a: { type: 'swap', own: c, mid: m } };
  }
  if (pot(v.mid) > best.s + 1) best = { s: pot(v.mid), a: { type: 'all' } };
  const live = v.seats.filter(s => !s.out).length;
  const goal = live <= 2 ? 23 : live <= 4 ? 26 : 28;
  if (v.knock === null && now >= goal + HZ.random() * 2 && best.s < now + 4) return { type: 'knock' };
  if (best.a) return best.a;
  return now < 18 && HZ.random() < 0.4 ? { type: 'all' } : { type: 'push' };
}

HZ.register({
  id: 'schwimmen', name: 'Schwimmen', min: 2, max: 20, Engine: Schwimmen, legal, predict, bot, value,
  short: 'Drei Karten, 31 Punkte, drei Leben. Danach stehst du im Wasser.',
  options: [{ key: 'short', name: 'Kurze Partie', hint: 'Jeder hat nur 1 Leben statt 3', def: false }],
  rules: [
    'Jeder hat 3 Karten, 3 liegen offen in der Mitte. Es zählen nur Karten einer Farbe zusammen: Ass 11, Bild 10, sonst der Zahlenwert.',
    'Drei gleiche Werte zählen 30½ Punkte. Mehr als 31 geht nur mit drei Assen, das heißt Feuer.',
    'Bist du dran, tauschst du eine Karte mit der Mitte, tauschst alle drei, schiebst weiter oder klopfst.',
    'Schieben alle nacheinander, kommen drei neue Karten in die Mitte.',
    'Nach dem Klopfen hat jeder andere noch einen Zug, dann wird aufgedeckt. Bei 31 oder Feuer sofort.',
    'Wer am wenigsten hat, verliert ein Leben. Bei Feuer verlieren alle anderen eins.',
    'Ohne Leben schwimmst du. Verlierst du dann noch mal, gehst du unter. Wer übrig bleibt, gewinnt.',
  ],
});
})(globalThis.HZ);
