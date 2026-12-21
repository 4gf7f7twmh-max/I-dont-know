(function (HZ) {
'use strict';

const { suit, rank } = HZ;
const HAND = 6;
const J = 11;

// Passt die Karte auf den Ablagestapel?
function fits(c, top, color, pend) {
  if (pend > 0) return rank(c) === 7;
  if (rank(c) === J) return rank(top) !== J;
  if (rank(top) === J) return suit(c) === color;
  return suit(c) === color || rank(c) === rank(top);
}
const points = (c) => ({ 14: 11, 13: 4, 12: 3, 11: 20, 10: 10 }[rank(c)] || rank(c));

class MauMau extends HZ.Game {
  constructor(ids, opts) {
    super(ids, opts);
    const n = ids.length;
    this.deck = n <= 3 ? HZ.deck(7) : HZ.deck(2, Math.max(1, Math.ceil((n * HAND * 1.45) / 52)));
    this.p = ids.map(() => ({ hand: [], said: false }));
    for (let k = 0; k < HAND; k++) for (const p of this.p) p.hand.push(this.deck.pop());
    // Offene Startkarte ohne Sonderwirkung
    let k = this.deck.length - 1;
    while (k > 0 && [7, 8, 9, J, 14].includes(rank(this.deck[k]))) k--;
    this.pile = [this.deck.splice(k, 1)[0]];
    this.color = suit(this.pile[0]);
    this.dir = 1;
    this.pend = 0;          // aufgelaufene Strafkarten durch Siebenen
    this.drawn = null;      // eben gezogene, passende Karte
    this.caught = null;     // Platz, der "Mau" vergessen hat und noch erwischt werden kann
    this.turn = HZ.rnd(n);
    this.ev('deal', { n: HAND });
    this.begin();
  }

  can(i) { return this.p[i].hand.filter(c => fits(c, this.pile[this.pile.length - 1], this.color, this.pend)); }

  // Zugbeginn: Wer nichts Passendes hat, zieht von allein.
  begin() {
    this.drawn = null;
    if (!this.can(this.turn).length) this.wait = this.pend ? 1800 : 1400;
  }

  draw(i, n) {
    const p = this.p[i];
    let got = 0;
    for (let k = 0; k < n; k++) {
      if (!this.deck.length) {
        const top = this.pile.pop();
        this.deck = HZ.shuffle(this.pile);
        this.pile = [top];
        if (this.deck.length) this.ev('shuffle', {});
      }
      if (!this.deck.length) break;
      p.hand.push(this.deck.pop());
      got++;
    }
    p.said = false;
    if (this.caught === i) this.caught = null;
    if (got) this.ev('draw', { p: this.ids[i], n: got });
    return got;
  }

  step() { this.pull(); }

  pull() {
    const i = this.turn;
    if (this.pend) {
      const n = this.pend;
      this.pend = 0;
      this.ev('penalty', { p: this.ids[i], n });
      this.draw(i, n);
      this.closeWindow(i);
      this.pass(1);
      return;
    }
    const got = this.draw(i, 1);
    this.closeWindow(i);
    const c = this.p[i].hand[this.p[i].hand.length - 1];
    if (got && fits(c, this.pile[this.pile.length - 1], this.color, 0)) { this.drawn = c; return; }
    this.ev('pass', { p: this.ids[i] });
    this.pass(1);
  }

  // Sobald der Nächste gehandelt hat, ist das vergessene Mau verjährt.
  closeWindow(i) { if (this.caught !== null && this.caught !== i) this.caught = null; }

  pass(steps) {
    for (let k = 0; k < steps; k++) this.turn = this.next(this.turn, () => true, this.dir);
    this.begin();
  }

  actors() {
    if (this.over || this.wait) return [];
    const out = [{ i: this.turn, must: true }];
    if (this.caught !== null) this.ids.forEach((_, i) => { if (i !== this.turn) out.push({ i, must: false, idle: true }); });
    return out;
  }

  act(id, a) {
    // Mau sagen und erwischen geht auch, während jemand automatisch zieht.
    if (!this.over && a && (a.type === 'mau' || a.type === 'catch')) {
      const i = this.idx(id);
      if (i < 0) throw new Error('Du schaust diese Runde nur zu.');
      return this.shout(i, a.type);
    }
    return super.act(id, a);
  }

  shout(i, type) {
    const p = this.p[i];
    if (type === 'mau') {
      if (this.caught === i) this.caught = null;
      else if (!(this.turn === i && p.hand.length === 2) && p.hand.length !== 1) throw new Error('Mau sagst du bei deiner vorletzten Karte.');
      if (p.said) return;
      p.said = true;
      this.ev('mau', { p: this.ids[i] });
      return;
    }
    if (this.caught === null || this.caught === i) throw new Error('Zu spät.');
    const j = this.caught;
    this.caught = null;
    this.ev('caught', { p: this.ids[j], by: this.ids[i] });
    this.draw(j, 2);
  }

  do(i, a) {
    if (i !== this.turn) throw new Error('Du bist nicht dran.');
    const p = this.p[i];
    if (a.type === 'draw') {
      if (this.drawn) throw new Error('Du hast schon gezogen.');
      this.pull();
      return;
    }
    if (a.type === 'keep') {
      if (!this.drawn) throw new Error('Erst ziehen.');
      this.ev('pass', { p: this.ids[i] });
      this.pass(1);
      return;
    }
    if (a.type !== 'play') throw new Error('Unbekannter Zug.');
    const c = a.card, top = this.pile[this.pile.length - 1];
    if (!p.hand.includes(c)) throw new Error('Diese Karte hast du nicht.');
    if (this.drawn && c !== this.drawn) throw new Error('Nur die gezogene Karte darf noch raus.');
    if (!fits(c, top, this.color, this.pend)) throw new Error(this.pend ? 'Nur eine Sieben rettet dich.' : 'Die Karte passt nicht.');
    if (rank(c) === J && p.hand.length > 1 && !HZ.SUITS.includes(a.wish)) throw new Error('Wünsch dir eine Farbe.');
    this.closeWindow(i);
    p.hand.splice(p.hand.indexOf(c), 1);
    this.pile.push(c);
    this.color = suit(c);
    this.drawn = null;
    this.ev('play', { p: this.ids[i], c });
    if (!p.hand.length) {
      this.ev('maumau', { p: this.ids[i] });
      const sum = (h) => h.reduce((s, x) => s + points(x), 0);
      const order = this.ids.map((id, k) => ({ id, s: sum(this.p[k].hand) })).sort((x, y) => x.s - y.s);
      this.finish({ order: order.map(x => x.id), info: Object.fromEntries(order.map(x => [x.id, x.s ? `${x.s} Punkte auf der Hand` : 'alles los'])), winner: this.ids[i], loser: order[order.length - 1].id });
      return;
    }
    if (p.hand.length === 1 && this.opts.mau !== false && !p.said) this.caught = i;
    if (p.hand.length > 1) p.said = false;
    const r = rank(c), wild = !!this.opts.wild, two = this.ids.length === 2;
    if (r === 7) { this.pend += 2; this.ev('seven', { n: this.pend }); this.pass(1); }
    else if (r === 8) {
      const s = this.next(i, () => true, this.dir);
      this.ev('skip', { p: this.ids[s] });
      this.pass(2);
    } else if (r === J) { this.color = a.wish; this.ev('wish', { p: this.ids[i], s: a.wish }); this.pass(1); }
    else if (r === 9 && wild) { this.dir = -this.dir; this.ev('turn', { d: this.dir }); if (two) this.begin(); else this.pass(1); }
    else if (r === 14 && wild) { this.ev('again', { p: this.ids[i] }); this.begin(); }
    else this.pass(1);
  }

  view(id) {
    const i = this.idx(id);
    return Object.assign(this.base(i), {
      seats: this.p.map((p, k) => ({ id: this.ids[k], n: p.hand.length, said: p.said, open: this.caught === k })),
      hand: i >= 0 ? this.p[i].hand : [],
      top: this.pile.slice(-4), piled: this.pile.length, deck: this.deck.length,
      color: this.color, pend: this.pend, dir: this.dir, at: this.turn,
      drawn: i === this.turn ? this.drawn : null, mau: this.opts.mau !== false,
    });
  }
}

function legal(v) {
  const L = { play: {}, btn: [] };
  const me = v.seats[v.me];
  if (!me || v.over) return L;
  if (v.mau && me.open) L.btn.push('mau');
  if (v.mau && v.seats.some((s, i) => s.open && i !== v.me)) L.btn.push('catch');
  if (v.at !== v.me || v.hold) return L;
  const top = v.top[v.top.length - 1];
  for (const c of v.hand) {
    if (v.drawn && c !== v.drawn) continue;
    if (fits(c, top, v.color, v.pend)) L.play[c] = [{ type: 'play', card: c, wish: rank(c) === J && v.hand.length > 1 ? '?' : undefined }];
  }
  if (v.mau && v.hand.length === 2 && !me.said && Object.keys(L.play).length && !L.btn.includes('mau')) L.btn.push('mau');
  L.btn.push(v.drawn ? 'keep' : 'draw');
  return L;
}

function predict(v, a) {
  const me = v.seats[v.me];
  if (a.type === 'play') {
    v.hand = v.hand.filter(c => c !== a.card);
    me.n = v.hand.length;
    v.top = [...v.top, a.card].slice(-4);
    v.piled++;
    v.color = a.wish || suit(a.card);
    v.drawn = null;
    v.at = -1;
    v.turn = [];
  } else if (a.type === 'keep') { v.at = -1; v.turn = []; v.drawn = null; }
  else if (a.type === 'mau') { me.said = true; me.open = false; }
  else if (a.type === 'catch') v.seats.forEach(s => { s.open = false; });
  return v;
}

function bot(v) {
  const L = legal(v), me = v.seats[v.me];
  if (L.btn.includes('catch') && HZ.random() < 0.55) return { type: 'catch' };
  if (v.at !== v.me) return me.open && HZ.random() < 0.7 ? { type: 'mau' } : null;
  const cards = Object.keys(L.play);
  if (L.btn.includes('mau') && HZ.random() < 0.85) return { type: 'mau' };
  if (!cards.length) return { type: v.drawn ? 'keep' : 'draw' };
  const count = {};
  for (const c of v.hand) if (rank(c) !== J) count[suit(c)] = (count[suit(c)] || 0) + 1;
  const n = v.seats.length;
  const nextN = v.seats[(((v.me + v.dir) % n) + n) % n].n;
  const score = (c) => {
    let s = (count[suit(c)] || 0) * 2 + points(c) / 6 + HZ.random();
    if (rank(c) === J) s -= v.hand.length > 2 ? 12 : -4;
    if (rank(c) === 7 || rank(c) === 8) s += nextN <= 2 ? 9 : -1;
    return s;
  };
  const c = cards.sort((a, b) => score(b) - score(a))[0];
  if (rank(c) !== J) return { type: 'play', card: c };
  const best = HZ.SUITS.slice().sort((a, b) => (count[b] || 0) - (count[a] || 0))[0];
  return { type: 'play', card: c, wish: best };
}

HZ.register({
  id: 'maumau', name: 'Mau-Mau', min: 2, max: 20, Engine: MauMau, legal, predict, bot, fits, points,
  short: 'Farbe auf Farbe, Zahl auf Zahl. Und Mau nicht vergessen.',
  options: [
    { key: 'mau', name: 'Mau sagen ist Pflicht', hint: 'Wer es vergisst und erwischt wird, zieht 2', def: true },
    { key: 'wild', name: 'Wilde Karten', hint: '9 dreht die Richtung, Ass legt noch mal', def: false },
  ],
  rules: [
    'Leg eine Karte, die in Farbe oder Wert zur obersten Karte passt. Wer nichts Passendes hat, zieht eine.',
    'Sieben: Der Nächste zieht 2. Legt er selbst eine Sieben, zieht der Übernächste 4 und so weiter.',
    'Acht: Der Nächste setzt aus.',
    'Bube: Passt immer und du wünschst dir eine Farbe. Bube auf Bube geht nicht.',
    'Bei der vorletzten Karte tippst du auf Mau. Vergisst du es und jemand erwischt dich, ziehst du 2 Strafkarten.',
    'Wer zuerst alle Karten los ist, gewinnt. Bei den anderen zählen die Punkte auf der Hand.',
    'Mit wilden Karten dreht die 9 die Richtung und nach einem Ass legst du gleich noch mal.',
  ],
});
})(globalThis.HZ);
