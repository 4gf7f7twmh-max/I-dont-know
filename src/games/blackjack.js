(function (HZ) {
'use strict';

const { rank } = HZ;
const MIN = 10;

function total(h) {
  let s = 0, aces = 0;
  for (const c of h) { const r = rank(c); s += r === 14 ? 11 : r > 10 ? 10 : r; if (r === 14) aces++; }
  while (s > 21 && aces) { s -= 10; aces--; }
  return { s, soft: aces > 0 };
}
const natural = (h) => h.length === 2 && total(h).s === 21;

class Blackjack extends HZ.Game {
  constructor(ids, opts) {
    super(ids, opts);
    this.rounds = this.opts.long ? 15 : 8;
    this.round = 0;
    this.p = ids.map(() => ({ chips: 500, bet: 0, last: 50, hands: [], at: 0, done: true, out: 0, win: null }));
    this.shoe = [];
    this.busted = [];
    this.open();
  }

  live() { return this.p.map((_, i) => i).filter(i => !this.p[i].out); }
  take() { if (!this.shoe.length) this.shoe = HZ.deck(2, Math.max(4, Math.ceil(this.ids.length / 2))); return this.shoe.pop(); }

  open() {
    this.round++;
    if (this.shoe.length < 60 + this.ids.length * 5) { this.shoe = HZ.deck(2, Math.max(4, Math.ceil(this.ids.length / 2))); this.ev('shuffle', {}); }
    this.phase = 'bet';
    this.bank = [];
    this.hidden = false;
    for (const p of this.p) Object.assign(p, { bet: 0, hands: [], at: 0, done: false, win: null });
    this.ev('round', { no: this.round, of: this.rounds });
  }

  actors() {
    if (this.over || this.wait) return [];
    return this.live().filter(i => (this.phase === 'bet' ? !this.p[i].bet : !this.p[i].done)).map(i => ({ i, must: true }));
  }

  do(i, a) {
    const p = this.p[i];
    if (p.out) throw new Error('Du bist pleite.');
    if (this.phase === 'bet') {
      if (a.type !== 'bet') throw new Error('Erst setzen.');
      if (p.bet) throw new Error('Dein Einsatz steht schon.');
      const n = Math.min(p.chips, Math.max(MIN, Math.round(+a.n || 0)));
      p.bet = p.last = n;
      p.chips -= n;
      this.ev('bet', { p: this.ids[i], n });
      if (this.live().every(k => this.p[k].bet)) this.wait = 700;
      return;
    }
    if (p.done) throw new Error('Du bist fertig, warte auf die anderen.');
    const h = p.hands[p.at];
    if (a.type === 'hit') {
      h.cards.push(this.take());
      this.ev('hit', { p: this.ids[i] });
    } else if (a.type === 'stand') {
      h.done = true;
      this.ev('stand', { p: this.ids[i] });
    } else if (a.type === 'double') {
      if (h.cards.length !== 2 || p.chips < h.bet) throw new Error('Verdoppeln geht hier nicht.');
      p.chips -= h.bet;
      h.bet *= 2;
      h.cards.push(this.take());
      h.done = true;
      this.ev('double', { p: this.ids[i], n: h.bet });
    } else if (a.type === 'split') {
      if (!canSplit(p, h)) throw new Error('Teilen geht hier nicht.');
      p.chips -= h.bet;
      const c = h.cards.pop();
      h.cards.push(this.take());
      p.hands.push({ cards: [c, this.take()], bet: h.bet, done: false });
      this.ev('split', { p: this.ids[i] });
    } else throw new Error('Unbekannter Zug.');
    const t = total(h.cards).s;
    if (t > 21) { h.done = true; this.ev('bust', { p: this.ids[i] }); }
    else if (t === 21) h.done = true;
    while (p.at < p.hands.length && p.hands[p.at].done) {
      p.at++;
      if (p.at < p.hands.length && total(p.hands[p.at].cards).s === 21) p.hands[p.at].done = true;
    }
    if (p.at >= p.hands.length) p.done = true;
    this.check();
  }

  check() {
    if (this.live().every(k => this.p[k].done)) { this.phase = 'bank'; this.wait = 1200; }
  }

  step() {
    if (this.phase === 'bet') {
      this.phase = 'play';
      for (const i of this.live()) this.p[i].hands = [{ cards: [this.take(), this.take()], bet: this.p[i].bet, done: false }];
      this.bank = [this.take(), this.take()];
      this.hidden = true;
      this.ev('deal', {});
      for (const i of this.live()) {
        const p = this.p[i];
        if (natural(p.hands[0].cards)) { p.hands[0].done = true; p.done = true; p.at = 1; this.ev('blackjack', { p: this.ids[i] }); }
      }
      this.check();
      return;
    }
    if (this.phase === 'bank') {
      if (this.hidden) { this.hidden = false; this.ev('flip', {}); this.wait = 1300; return; }
      const need = this.live().some(i => this.p[i].hands.some(h => total(h.cards).s <= 21 && !(natural(h.cards) && this.p[i].hands.length === 1)));
      if (need && total(this.bank).s < 17) { this.bank.push(this.take()); this.ev('bankhit', {}); this.wait = 1300; return; }
      this.pay();
      return;
    }
    // Nach der Abrechnung
    for (const i of this.live()) if (this.p[i].chips < MIN) { this.p[i].out = 1; this.busted.push(this.ids[i]); this.ev('broke', { p: this.ids[i] }); }
    if (this.round >= this.rounds || !this.live().length) { this.stop(); return; }
    this.open();
  }

  pay() {
    const b = total(this.bank).s, bn = natural(this.bank);
    for (const i of this.live()) {
      const p = this.p[i];
      let back = 0, put = 0;
      for (const h of p.hands) {
        const t = total(h.cards).s, nat = natural(h.cards) && p.hands.length === 1;
        put += h.bet;
        let f = 0;
        if (t > 21) f = 0;
        else if (nat && !bn) f = 2.5;
        else if (bn && !nat) f = 0;
        else if (b > 21 || t > b) f = 2;
        else if (t === b) f = 1;
        h.res = f > 1 ? 'w' : f === 1 ? 'p' : 'l';
        back += Math.floor(h.bet * f);
      }
      p.chips += back;
      p.win = back - put;
    }
    this.phase = 'pay';
    this.ev('pay', { r: this.live().map(i => ({ p: this.ids[i], n: this.p[i].win })) });
    this.wait = 4200;
  }

  stop() {
    if (this.over) return;
    if (this.phase === 'play' || this.phase === 'bank' || this.phase === 'bet') for (const p of this.p) p.chips += p.hands.length ? p.hands.reduce((s, h) => s + h.bet, 0) : p.bet;
    const live = this.live().map(i => ({ id: this.ids[i], n: this.p[i].chips })).sort((a, b) => b.n - a.n);
    const order = [...live.map(x => x.id), ...this.busted.slice().reverse()], info = {};
    for (const x of live) info[x.id] = `${x.n} Chips`;
    for (const id of this.busted) info[id] = 'pleite';
    this.finish({ order, info, winner: order[0], loser: order[order.length - 1] });
  }

  view(id) {
    const i = this.idx(id), me = i >= 0 ? this.p[i] : null;
    return Object.assign(this.base(i), {
      seats: this.p.map((p, k) => ({
        id: this.ids[k], n: 0, chips: p.chips, bet: p.bet, hands: p.hands, at: p.at, done: p.done, out: p.out, win: p.win,
      })),
      hand: [], bank: this.hidden ? [this.bank[0], null] : this.bank, phase: this.phase, round: this.round, rounds: this.rounds,
      mine: me ? { last: me.last } : null,
    });
  }
}

function canSplit(p, h) {
  return p.hands.length === 1 && h.cards.length === 2 && p.chips >= h.bet && Math.min(10, rank(h.cards[0]) === 14 ? 1 : rank(h.cards[0])) === Math.min(10, rank(h.cards[1]) === 14 ? 1 : rank(h.cards[1]));
}

function legal(v) {
  const L = { play: {}, btn: [] };
  const me = v.seats[v.me];
  if (!me || me.out || v.over || v.hold) return L;
  if (v.phase === 'bet') { if (!me.bet) { L.btn.push('bet'); L.min = Math.min(MIN, me.chips); L.max = me.chips; } return L; }
  if (v.phase !== 'play' || me.done) return L;
  const h = me.hands[me.at];
  if (!h) return L;
  L.btn.push('hit', 'stand');
  if (h.cards.length === 2 && me.chips >= h.bet) L.btn.push('double');
  if (canSplit(me, h)) L.btn.push('split');
  return L;
}

function predict(v, a) {
  const me = v.seats[v.me];
  if (a.type === 'bet') { me.bet = Math.min(me.chips, Math.max(MIN, a.n)); me.chips -= me.bet; }
  else if (a.type === 'stand') { me.hands[me.at].done = true; me.at++; if (me.at >= me.hands.length) me.done = true; }
  else v.hold = true;
  v.turn = v.turn.filter(i => i !== v.me);
  return v;
}

function bot(v) {
  const L = legal(v), me = v.seats[v.me];
  if (L.btn.includes('bet')) {
    const f = [0.05, 0.08, 0.1, 0.15, 0.2][HZ.rnd(5)] * (v.round === v.rounds ? 2.5 : 1);
    return { type: 'bet', n: Math.max(MIN, Math.round((me.chips * f) / 10) * 10) };
  }
  if (!L.btn.length) return null;
  const h = me.hands[me.at], t = total(h.cards), up = v.bank[0] ? Math.min(rank(v.bank[0]), 14) : 10;
  const strong = up >= 7;
  if (L.btn.includes('split')) { const r = rank(h.cards[0]); if (r === 14 || r === 8 || (r < 8 && !strong && r !== 5 && r !== 4)) return { type: 'split' }; }
  if (L.btn.includes('double') && !t.soft && (t.s === 11 || (t.s === 10 && up < 10))) return { type: 'double' };
  if (t.soft) return { type: t.s >= 18 ? 'stand' : 'hit' };
  if (t.s >= 17) return { type: 'stand' };
  if (t.s >= 12) return { type: strong || (t.s === 12 && up < 4) ? 'hit' : 'stand' };
  return { type: 'hit' };
}

HZ.register({
  id: 'blackjack', name: 'Blackjack', min: 1, max: 20, Engine: Blackjack, legal, predict, bot, total, natural, together: true,
  short: 'Alle gleichzeitig gegen die Bank. Keiner wartet auf keinen.',
  options: [{ key: 'long', name: 'Lange Partie', hint: '15 statt 8 Runden', def: false }],
  rules: [
    'Alle spielen gleichzeitig gegen die Bank. Jeder startet mit 500 Spielchips ohne Geldwert.',
    'Setz deine Chips, dann bekommst du 2 Karten. Ziel ist es, näher an 21 zu kommen als die Bank, ohne drüber zu gehen.',
    'Bilder zählen 10, das Ass 11 oder 1.',
    'Karte ziehen, stehen bleiben, verdoppeln (Einsatz mal zwei, genau eine Karte) oder bei zwei gleichen teilen.',
    'Die Bank zieht bis 17. Gewinn bringt den Einsatz doppelt zurück, Ass und Zehner mit den ersten beiden Karten zahlt anderthalbfach.',
    'Nach 8 Runden gewinnt, wer die meisten Chips hat.',
  ],
});
})(globalThis.HZ);
