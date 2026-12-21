(function (HZ) {
'use strict';

const { suit, rank } = HZ;
const NAMES = ['Höchste Karte', 'Paar', 'Zwei Paare', 'Drilling', 'Straße', 'Flush', 'Full House', 'Vierling', 'Straight Flush', 'Royal Flush'];

// Bestes Fünferblatt aus 5 bis 7 Karten: { cat, score, cards }
function evaluate(cards) {
  const cs = cards.slice().sort((a, b) => rank(b) - rank(a));
  const by = {}, su = {};
  for (const c of cs) { (by[rank(c)] = by[rank(c)] || []).push(c); (su[suit(c)] = su[suit(c)] || []).push(c); }
  const straight = (list) => {
    const m = {};
    for (const c of list) if (!m[rank(c)]) m[rank(c)] = c;
    if (m[14]) m[1] = m[14];
    for (let hi = 14; hi >= 5; hi--) {
      const run = [];
      for (let r = hi; r > hi - 5; r--) { if (!m[r]) break; run.push(m[r]); }
      if (run.length === 5) return { hi, run };
    }
    return null;
  };
  const out = (cat, tie, list) => ({ cat, cards: list, score: tie.concat([0, 0, 0, 0, 0]).slice(0, 5).reduce((s, x) => s * 15 + x, cat) });
  const fl = Object.values(su).find(l => l.length >= 5);
  if (fl) { const s = straight(fl); if (s) return out(s.hi === 14 ? 9 : 8, [s.hi], s.run); }
  const groups = Object.keys(by).map(Number).sort((a, b) => by[b].length - by[a].length || b - a);
  const rest = (used, k) => cs.filter(c => !used.includes(c)).slice(0, k);
  const g0 = groups[0], g1 = groups[1];
  if (by[g0].length === 4) { const k = rest(by[g0], 1); return out(7, [g0, ...k.map(rank)], [...by[g0], ...k]); }
  if (by[g0].length === 3 && g1 !== undefined && by[g1].length >= 2) return out(6, [g0, g1], [...by[g0], ...by[g1].slice(0, 2)]);
  if (fl) return out(5, fl.slice(0, 5).map(rank), fl.slice(0, 5));
  const st = straight(cs);
  if (st) return out(4, [st.hi], st.run);
  if (by[g0].length === 3) { const k = rest(by[g0], 2); return out(3, [g0, ...k.map(rank)], [...by[g0], ...k]); }
  if (by[g0].length === 2 && g1 !== undefined && by[g1].length === 2) {
    const u = [...by[g0], ...by[g1]], k = rest(u, 1);
    return out(2, [g0, g1, ...k.map(rank)], [...u, ...k]);
  }
  if (by[g0].length === 2) { const k = rest(by[g0], 3); return out(1, [g0, ...k.map(rank)], [...by[g0], ...k]); }
  return out(0, cs.slice(0, 5).map(rank), cs.slice(0, 5));
}
function handName(e) {
  const t = e.cards.map(rank);
  if (e.cat === 1) return `Paar ${HZ.rankPlural(t[0])}`;
  if (e.cat === 2) return `${HZ.rankPlural(t[0])} und ${HZ.rankPlural(t[2])}`;
  if (e.cat === 3) return `Drei ${HZ.rankPlural(t[0])}`;
  if (e.cat === 6) return `Full House, ${HZ.rankPlural(t[0])}`;
  if (e.cat === 7) return `Vier ${HZ.rankPlural(t[0])}`;
  if (e.cat === 0) return `${HZ.rankName(t[0])} hoch`;
  return NAMES[e.cat];
}

const BLINDS = [[10, 20], [15, 30], [25, 50], [50, 100], [75, 150], [100, 200], [150, 300], [250, 500], [400, 800], [600, 1200], [1000, 2000], [2000, 4000], [5000, 10000]];

class Poker extends HZ.Game {
  constructor(ids, opts) {
    super(ids, opts);
    this.p = ids.map(() => ({ chips: 1500, bet: 0, total: 0, hole: [], fold: false, acted: false, out: 0 }));
    this.dealer = HZ.rnd(ids.length);
    this.handNo = 0;
    this.busted = [];
    this.per = this.opts.turbo ? Math.max(3, Math.ceil(ids.length / 2)) : Math.max(6, ids.length);
    this.startHand();
  }

  inHand(i) { const p = this.p[i]; return !p.out && !p.fold && p.hole.length > 0; }
  contenders() { return this.p.map((_, i) => i).filter(i => this.inHand(i)); }
  pot() { return this.p.reduce((s, p) => s + p.total, 0); }

  startHand() {
    this.handNo++;
    const lv = Math.min(BLINDS.length - 1, Math.floor((this.handNo - 1) / this.per));
    [this.sb, this.bb] = BLINDS[lv];
    this.deck = HZ.deck(2);
    this.board = [];
    this.street = 0;
    this.show = null;
    this.runout = false;
    const alive = (k) => !this.p[k].out;
    for (const p of this.p) Object.assign(p, { bet: 0, total: 0, hole: [], fold: false, acted: false, start: p.chips });
    this.dealer = this.next(this.dealer, alive);
    const two = this.p.filter(p => !p.out).length === 2;
    const s = two ? this.dealer : this.next(this.dealer, alive), b = this.next(s, alive);
    for (let k = 0; k < 2; k++) { let j = this.dealer; do { j = this.next(j, alive); this.p[j].hole.push(this.deck.pop()); } while (j !== this.dealer); }
    this.sbAt = s; this.bbAt = b;
    this.put(s, this.sb);
    this.put(b, this.bb);
    this.cur = this.bb;
    this.minRaise = this.bb;
    this.ev('hand', { no: this.handNo, sb: this.sb, bb: this.bb, up: this.handNo > 1 && (this.handNo - 1) % this.per === 0 });
    this.turn = b;
    this.nextTurn();
  }

  put(i, amount) {
    const p = this.p[i], x = Math.min(p.chips, amount);
    p.chips -= x; p.bet += x; p.total += x;
    return x;
  }

  nextTurn() {
    const live = this.contenders();
    if (live.length === 1) { this.wait = 1300; this.todo = 'fold'; return; }
    const need = (k) => { const p = this.p[k]; return this.inHand(k) && p.chips > 0 && (!p.acted || p.bet < this.cur); };
    const j = this.next(this.turn, need);
    const canAct = live.filter(k => this.p[k].chips > 0);
    // Kann nur noch einer setzen und er schuldet nichts, wird durchgedeckt.
    if (j < 0 || (canAct.length === 1 && this.p[canAct[0]].bet >= this.cur)) {
      this.runout = canAct.length <= 1;
      this.wait = this.runout ? (this.street === 0 && !this.board.length ? 2000 : 1900) : 1300;
      this.todo = 'street';
      return;
    }
    this.turn = j;
  }

  actors() { return this.over || this.wait ? [] : [{ i: this.turn, must: true }]; }

  do(i, a) {
    if (i !== this.turn) throw new Error('Du bist nicht dran.');
    const p = this.p[i], owe = this.cur - p.bet;
    if (a.type === 'fold') {
      p.fold = true;
      this.ev('fold', { p: this.ids[i] });
    } else if (a.type === 'call') {
      const x = this.put(i, owe);
      p.acted = true;
      this.ev(owe > 0 ? 'call' : 'check', { p: this.ids[i], n: x, allin: p.chips === 0 && owe > 0 });
    } else if (a.type === 'raise') {
      const max = p.bet + p.chips, to = Math.min(max, Math.round(+a.to || 0));
      if (p.acted) throw new Error('Du kannst hier nur mitgehen oder aussteigen.');
      if (to <= this.cur) throw new Error('Das ist keine Erhöhung.');
      if (to < this.cur + this.minRaise && to < max) throw new Error(`Mindestens auf ${this.cur + this.minRaise}.`);
      const by = to - this.cur;
      this.put(i, to - p.bet);
      const first = this.cur === 0;
      this.cur = to;
      if (by >= this.minRaise) { this.minRaise = by; this.p.forEach((q, k) => { if (k !== i) q.acted = false; }); }
      p.acted = true;
      this.ev('raise', { p: this.ids[i], to, first, allin: p.chips === 0 });
    } else throw new Error('Unbekannter Zug.');
    this.nextTurn();
  }

  step() {
    if (this.todo === 'fold') { this.win(true); return; }
    if (this.todo === 'street') { this.nextStreet(); return; }
    this.afterHand();
  }

  nextStreet() {
    for (const p of this.p) { p.bet = 0; p.acted = false; }
    this.cur = 0;
    this.minRaise = this.bb;
    if (this.street === 3) { this.win(false); return; }
    this.street++;
    const n = this.street === 1 ? 3 : 1;
    for (let k = 0; k < n; k++) this.board.push(this.deck.pop());
    this.ev('board', { street: this.street, n });
    if (this.runout) { this.wait = this.street === 3 ? 2100 : 1800; this.todo = 'street'; return; }
    this.turn = this.dealer;
    this.nextTurn();
  }

  win(byFold) {
    // Was niemand mitgegangen ist, geht zurück.
    const tot = this.p.map((p, i) => ({ i, t: p.total })).sort((a, b) => b.t - a.t);
    if (tot[0].t > tot[1].t) {
      const back = tot[0].t - tot[1].t, p = this.p[tot[0].i];
      p.total -= back; p.chips += back;
    }
    const live = this.contenders(), gain = {}, evals = {};
    if (!byFold) for (const i of live) evals[i] = evaluate([...this.p[i].hole, ...this.board]);
    const levels = [...new Set(live.map(i => this.p[i].total))].sort((a, b) => a - b);
    let prev = 0;
    levels.forEach((lv, li) => {
      // Einsätze ausgestiegener Spieler über dem höchsten Niveau fallen in den letzten Topf.
      const cap = li === levels.length - 1 ? Infinity : lv;
      const pot = this.p.reduce((s, p) => s + Math.max(0, Math.min(p.total, cap) - prev), 0);
      const el = live.filter(i => this.p[i].total >= lv);
      const top = byFold ? 0 : Math.max(...el.map(i => evals[i].score));
      const w = byFold ? el : el.filter(i => evals[i].score === top);
      const share = Math.floor(pot / w.length);
      let odd = pot - share * w.length;
      w.sort((a, b) => ((a - this.dealer - 1 + this.ids.length) % this.ids.length) - ((b - this.dealer - 1 + this.ids.length) % this.ids.length));
      for (const i of w) { gain[i] = (gain[i] || 0) + share + (odd > 0 ? 1 : 0); if (odd > 0) odd--; }
      prev = lv;
    });
    const winners = [];
    for (const i in gain) {
      this.p[i].chips += gain[i];
      winners.push({ id: this.ids[i], n: gain[i], name: byFold ? null : handName(evals[i]), cards: byFold ? [] : evals[i].cards });
    }
    this.show = { fold: byFold, winners, names: Object.fromEntries(Object.entries(evals).map(([i, e]) => [this.ids[i], handName(e)])) };
    for (const p of this.p) { p.bet = 0; }
    this.ev('win', { w: winners.map(w => ({ p: w.id, n: w.n, name: w.name })), fold: byFold });
    this.wait = byFold ? 2600 : 6500;
    this.todo = 'next';
  }

  afterHand() {
    const bust = this.p.map((p, i) => ({ p, i })).filter(x => !x.p.out && x.p.chips === 0).sort((a, b) => a.p.start - b.p.start);
    for (const x of bust) { x.p.out = 1; this.busted.push(this.ids[x.i]); this.ev('bust', { p: this.ids[x.i] }); }
    if (this.p.filter(p => !p.out).length <= 1) { this.stop(); return; }
    this.startHand();
  }

  // Wertung nach Chips, auch wenn der Gastgeber vorzeitig Schluss macht
  stop() {
    if (this.over) return;
    if (!this.show) for (const p of this.p) { p.chips += p.total; p.total = 0; p.bet = 0; }
    const live = this.p.map((p, i) => ({ id: this.ids[i], n: p.chips, out: p.out })).filter(x => !x.out).sort((a, b) => b.n - a.n);
    const order = [...live.map(x => x.id), ...this.busted.slice().reverse()], info = {};
    for (const x of live) info[x.id] = `${x.n} Chips`;
    for (const id of this.busted) info[id] = 'pleite';
    this.finish({ order, info, winner: order[0], loser: order[order.length - 1] });
  }

  view(id) {
    const i = this.idx(id), me = i >= 0 ? this.p[i] : null;
    const open = (k) => k !== i && this.inHand(k) && ((this.show && !this.show.fold) || this.runout);
    const best = me && me.hole.length && !me.fold ? (this.board.length ? handName(evaluate([...me.hole, ...this.board])) : null) : null;
    return Object.assign(this.base(i), {
      seats: this.p.map((p, k) => ({
        id: this.ids[k], n: p.hole.length, chips: p.chips, bet: p.bet, fold: p.fold, out: p.out, allin: this.inHand(k) && p.chips === 0 && !this.show,
        d: k === this.dealer, hand: open(k) ? p.hole : null,
      })),
      hand: me ? me.hole : [], board: this.board, pot: this.pot(), at: this.turn, street: this.street,
      cur: this.cur, min: this.cur + this.minRaise, sb: this.sb, bb: this.bb, handNo: this.handNo, show: this.show, best,
      raise: !!me && !me.acted && me.chips > this.cur - me.bet, left: this.per - ((this.handNo - 1) % this.per),
    });
  }
}

function legal(v) {
  const L = { play: {}, btn: [] };
  if (v.over || v.hold || v.me < 0 || v.at !== v.me) return L;
  const me = v.seats[v.me], owe = v.cur - me.bet;
  if (owe > 0) L.btn.push('fold');
  L.btn.push('call');
  L.owe = Math.min(owe, me.chips);
  // Erhöhen lohnt nur, wenn noch jemand Chips dagegenhalten kann
  if (v.raise && v.seats.some((s, i) => i !== v.me && !s.fold && !s.out && s.n && s.chips > 0)) {
    L.btn.push('raise');
    L.max = me.bet + me.chips;
    L.min = Math.min(L.max, v.min);
  }
  return L;
}

function predict(v, a) {
  const me = v.seats[v.me];
  if (a.type === 'fold') me.fold = true;
  else {
    const to = a.type === 'call' ? Math.min(v.cur, me.bet + me.chips) : a.to;
    const x = to - me.bet;
    me.chips -= x; me.bet = to; v.pot += x;
    v.cur = Math.max(v.cur, to);
  }
  v.at = -1;
  v.turn = [];
  return v;
}

// Gewinnchance durch Ausprobieren: Rest zufällig austeilen und zählen
function equity(hole, board, foes, rounds) {
  const known = new Set([...hole, ...board]);
  const rest = HZ.deck(2).filter(c => !known.has(c));
  let w = 0;
  for (let t = 0; t < rounds; t++) {
    for (let k = 0; k < foes * 2 + 5 - board.length; k++) { const j = k + HZ.rnd(rest.length - k); [rest[k], rest[j]] = [rest[j], rest[k]]; }
    let q = 0;
    const b = board.slice();
    while (b.length < 5) b.push(rest[q++]);
    const mine = evaluate([...hole, ...b]).score;
    let best = 0;
    for (let f = 0; f < foes; f++) best = Math.max(best, evaluate([rest[q++], rest[q++], ...b]).score);
    if (mine > best) w++; else if (mine === best) w += 0.5;
  }
  return w / rounds;
}

function bot(v) {
  const L = legal(v), me = v.seats[v.me];
  if (!L.btn.length) return null;
  const foes = v.seats.filter((s, i) => i !== v.me && s.n && !s.fold && !s.out).length;
  const eq = equity(v.hand, v.board, Math.min(foes, 5), HZ.pokerSims || 90);
  const fair = 1 / (foes + 1), owe = L.owe;
  const odds = owe / (v.pot + owe || 1);
  const edge = eq - Math.max(odds, fair * 0.8) + (HZ.random() - 0.5) * 0.12;
  const bluff = HZ.random() < 0.06 && owe <= v.bb * 2;
  if (L.btn.includes('raise') && (edge > 0.16 || bluff)) {
    const f = edge > 0.4 ? 1 : edge > 0.27 ? 0.7 : 0.5;
    let to = Math.round((v.cur + (v.pot + owe) * f) / v.sb) * v.sb;
    if (v.street === 0) to = Math.min(to, Math.max(v.cur * 3, v.bb * 3));
    to = Math.max(L.min, Math.min(L.max, to));
    if (to > L.max * 0.7 && edge < 0.3) return { type: 'call' };
    return { type: 'raise', to };
  }
  if (owe === 0) return { type: 'call' };
  if (edge > -0.03 || (owe <= v.bb && eq > fair * 0.75)) return { type: 'call' };
  return { type: 'fold' };
}

HZ.register({
  id: 'poker', name: 'Poker', min: 2, max: 12, Engine: Poker, legal, predict, bot, evaluate, handName, equity, NAMES,
  short: 'Texas Hold’em mit Spielchips, bis einer alles hat.',
  options: [{ key: 'turbo', name: 'Turbo', hint: 'Die Blinds steigen doppelt so schnell', def: true }],
  rules: [
    'Texas Hold’em ohne Limit. Jeder startet mit 1500 Spielchips. Sie haben keinen Geldwert.',
    'Du bekommst 2 verdeckte Karten. In die Mitte kommen nach und nach 5 offene: erst 3, dann 1, dann noch 1.',
    'Vor jeder neuen Karte wird gesetzt: aussteigen, mitgehen oder erhöhen.',
    'Am Ende gewinnt das beste Blatt aus 5 der 7 Karten. Steigen alle anderen aus, gewinnst du ohne zu zeigen.',
    'Rangfolge von unten: höchste Karte, Paar, zwei Paare, Drilling, Straße, Flush, Full House, Vierling, Straight Flush.',
    'Die Blinds steigen im Lauf des Abends. Wer keine Chips mehr hat, ist raus. Der Gastgeber kann jederzeit nach Chips abrechnen.',
  ],
});
})(globalThis.HZ);
