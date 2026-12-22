// Einzelne Regeln gezielt nachstellen
const HZ = require('../src/all.js');
const assert = require('assert');
HZ.random = HZ.seeded(5);
const { evaluate, handName } = HZ.games.poker;
const c = (s) => s.split(' ').map(x => x + '0');
const ev = (s) => evaluate(c(s));

// Pokerblätter
assert.equal(ev('SA SK SQ SJ ST H2 D3').cat, 9);
assert.equal(ev('S5 S4 S3 S2 SA HK DK').cat, 8);
assert.equal(ev('H9 S9 D9 C9 SA SK S2').cat, 7);
assert.equal(handName(ev('H9 S9 D9 CK SK S2 D2')), 'Full House, 9er');
assert.equal(ev('H9 S9 D9 CK SK HK D2').cat, 6);
assert.deepEqual(ev('H9 S9 D9 CK SK HK D2').cards.map(HZ.rank), [13, 13, 13, 9, 9]);
assert.equal(ev('H2 H5 H9 HJ HK SA DA').cat, 5);
assert.equal(ev('SA H2 D3 C4 S5 HK DK').cat, 4);
assert.equal(ev('ST HJ DQ CK SA HA DA').cat, 4);
assert.equal(ev('SA HK DQ CJ S9 H8 D2').cat, 0);
assert(ev('SA HA DK CQ S9 H3 D2').score > ev('SK HK DA CQ S9 H3 D2').score, 'Asse schlagen Könige');
assert(ev('SA HA SK HK D9 C3 D2').score > ev('SA HA SQ HQ DK C3 D2').score, 'zweites Paar zählt');
assert(ev('SA HA DK CQ S9 H3 D2').score > ev('CA DA HK SJ H9 S3 C2').score, 'Beikarte zählt');
assert(ev('S6 H5 D4 C3 S2 HK DK').score > ev('SA H2 D3 C4 S5 HK DK').score, 'Straße bis 6 schlägt Straße bis 5');
assert.equal(ev('SA HK DQ CJ ST H9 D2').score, ev('HA SK CQ DJ HT S9 C3').score, 'gleiche Straße teilt');
// 60.000 zufällige Blätter: Rangfolge und Häufigkeit plausibel
const seen = Array(10).fill(0);
for (let i = 0; i < 60000; i++) seen[evaluate(HZ.deck(2).slice(0, 7)).cat]++;
const pct = seen.map(x => x / 600);
const real = [17.4, 43.8, 23.5, 4.83, 4.62, 3.03, 2.6, 0.17, 0.028, 0.003];
real.forEach((r, i) => assert(Math.abs(pct[i] - r) < Math.max(0.12, r * 0.05), `Häufigkeit ${i}: ${pct[i]} statt ${r}`));

// Poker: Nebentöpfe. A hat 100, B 300, C 1000, alle all-in, bestes Blatt bei A, zweitbestes bei B.
{
  const g = new HZ.games.poker.Engine(['a', 'b', 'c'], {});
  g.wait = 0; g.p.forEach((p, i) => Object.assign(p, { chips: 0, bet: 0, total: [100, 300, 1000][i], fold: false }));
  g.board = c('S2 H7 D9 CJ SK');
  g.p[0].hole = c('SA HA').map(x => x); g.p[0].hole = c('HK DK'); g.p[1].hole = c('HJ DJ'); g.p[2].hole = c('S3 H4');
  g.win(false);
  assert.deepEqual(g.p.map(p => p.chips), [300, 400, 700]);
}
// Ausgestiegene zahlen mit, geteilter Topf mit ungeradem Rest
{
  const g = new HZ.games.poker.Engine(['a', 'b', 'c'], {});
  g.wait = 0; g.p.forEach((p, i) => Object.assign(p, { chips: 0, bet: 0, total: [101, 101, 51][i], fold: i === 2 }));
  g.board = c('SA HK DQ CJ ST'); g.p[0].hole = c('H2 H3'); g.p[1].hole = c('D2 D3'); g.p[2].hole = c('C2 C3');
  g.win(false);
  assert.equal(g.p[0].chips + g.p[1].chips, 253); assert.equal(Math.abs(g.p[0].chips - g.p[1].chips), 1);
}
// Zu zweit ist der Geber Small Blind und beginnt
{
  const g = new HZ.games.poker.Engine(['a', 'b'], {});
  assert.equal(g.sbAt, g.dealer); assert.equal(g.turn, g.dealer);
  g.act(g.ids[g.turn], { type: 'call' });
  assert.notEqual(g.turn, g.dealer); assert(!g.wait, 'Big Blind darf noch erhöhen');
  g.act(g.ids[g.turn], { type: 'call' }); assert.equal(g.wait, 1300); g.advance();
  assert.equal(g.board.length, 3); assert.notEqual(g.turn, g.dealer);
}
// Schwimmen
const { value } = HZ.games.schwimmen;
assert.equal(value(c('SA SK ST')), 31); assert.equal(value(c('SA HA DA')), 33); assert.equal(value(c('S7 H7 D7')), 30.5);
assert.equal(value(c('S7 H8 S9')), 16); assert.equal(value(c('SA H8 D9')), 11);
// Mau-Mau
const { fits } = HZ.games.maumau;
assert(fits('H70', 'S70', 'S', 2)); assert(!fits('S80', 'S70', 'S', 2)); assert(!fits('SJ0', 'S70', 'S', 2));
assert(fits('SJ0', 'H90', 'H', 0)); assert(!fits('SJ0', 'HJ0', 'D', 0)); assert(fits('D80', 'HJ0', 'D', 0)); assert(!fits('H80', 'HJ0', 'D', 0));
// Blackjack
const { total, natural } = HZ.games.blackjack;
assert.equal(total(c('SA HA D9')).s, 21); assert.equal(total(c('SA HK D9')).s, 20); assert.equal(total(c('SA H6')).soft, true); assert(natural(c('SA HK'))); assert(!natural(c('S7 H7 D7')));
// Durak: nie mehr Angriffe, als der Verteidiger Karten hat, erste Runde höchstens 5
{
  const g = new HZ.games.durak.Engine(['a', 'b', 'c'], {});
  assert.equal(g.limit(), 5); g.bout = 2; assert.equal(g.limit(), 6); g.defStart = 2; assert.equal(g.limit(), 2);
}
// Präsident: Tausch nach der zweiten Runde
{
  const ids = ['a', 'b', 'c', 'd'], g = new HZ.games.praesident.Engine(ids, { prev: ['c', 'a', 'b', 'd'] });
  assert.equal(g.phase, 'swap'); assert.deepEqual(g.swaps.map(s => [ids[s.from], ids[s.to], s.n]), [['c', 'd', 2], ['a', 'b', 1]]);
  const v = g.view('c'); assert.equal(v.give.n, 2); assert.equal(v.hand.length, 10);
  g.act('c', { type: 'give', cards: v.hand.slice(-2) }); g.act('a', { type: 'give', cards: g.view('a').hand.slice(0, 1) });
  assert.equal(g.phase, 'play'); assert.equal(ids[g.turn], 'd'); assert(g.p.every(p => p.hand.length === 8));
}
// Stiche raten: bedienen, Trumpf sticht, der Letzte darf nicht aufgehen lassen, genau getroffen zählt
{
  const ids = ['a', 'b', 'c'], g = new HZ.games.stiche.Engine(ids, {});
  g.no = 1; g.geben(); assert.equal(g.size, 3);
  g.dealer = 2; g.turn = 0; g.trump = 'H'; g.tc = 'H20';
  g.p[0].hand = c('S9 D4 C3'); g.p[1].hand = c('SK D5 C4'); g.p[2].hand = c('H2 S3 C5');
  g.act('a', { type: 'bid', n: 0 }); g.act('b', { type: 'bid', n: 1 });
  assert.equal(g.view('c').nein, 2); assert.throws(() => g.act('c', { type: 'bid', n: 2 }), /genau auf/); assert(!HZ.games.stiche.legal(g.view('c')).btn.includes('b2'));
  g.act('c', { type: 'bid', n: 1 });
  g.act('a', { type: 'play', card: c('D4')[0] }); g.act('b', { type: 'play', card: c('D5')[0] });
  g.act('c', { type: 'play', card: c('H2')[0] }); assert.equal(g.win, 2); g.advance(); assert.equal(g.turn, 2);
  g.act('c', { type: 'play', card: c('S3')[0] }); assert.throws(() => g.act('a', { type: 'play', card: c('C3')[0] }), /bedienen/);
  g.act('a', { type: 'play', card: c('S9')[0] }); g.act('b', { type: 'play', card: c('SK')[0] }); assert.equal(g.win, 1); g.advance();
  g.act('b', { type: 'play', card: c('C4')[0] }); g.act('c', { type: 'play', card: c('C5')[0] }); g.act('a', { type: 'play', card: c('C3')[0] }); g.advance();
  assert.equal(g.phase, 'ende'); assert.deepEqual(g.p.map(p => p.got), [0, 1, 2]); assert.deepEqual(g.p.map(p => p.pts), [10, 11, 0]);
}
// Käsekästchen: Kanten, zwei Kästchen mit einem Strich, noch mal dran
{
  const K = HZ.kasten, g = new HZ.games.kaestchen.Engine(['a', 'b'], { size: 0 });
  assert.equal(K.kanten(4, 4), 40); assert.deepEqual(K.seiten(4, 4, 0), [0, 4, 20, 21]); assert.deepEqual(K.nachbarn(4, 4, 21), [0, 1]); assert.deepEqual(K.nachbarn(4, 4, 0), [0]);
  g.cur = 0; g.dran();
  for (const k of [0, 4, 20, 1, 5, 22]) g.e[k] = 1;
  g.act('a', { type: 'strich', x: 21 }); assert.equal(g.p[0].pts, 2); assert.equal(g.cur, 0); assert.throws(() => g.act('a', { type: 'strich', x: 21 }), /schon ein Strich/);
  g.act('a', { type: 'strich', x: 39 }); assert.equal(g.cur, 1);
}
// Bingo: acht Reihen auf der kleinen Karte, zwölf auf der großen, falsches Rufen sperrt
{
  assert.equal(HZ.bingoLinien(3).length, 8); assert.equal(HZ.bingoLinien(5).length, 12);
  const g = new HZ.games.bingo.Engine(['a', 'b'], {});
  g.advance(); g.raus = []; g.act('a', { type: 'bingo' }); assert.equal(g.p[0].lock, 2); assert.throws(() => g.act('a', { type: 'bingo' }), /setzt/);
  g.p[1].c = [1, 11, 21, 2, 12, 22, 3, 13, 23]; g.raus = [1, 12, 23]; g.act('b', { type: 'bingo' }); assert.equal(g.phase, 'bingo'); assert.equal(g.p[1].pts, 3);
}
// Busfahrer: gleicher Wert zählt bei höher oder tiefer als daneben
{
  const g = new HZ.games.busfahrer.Engine(['a', 'b'], {});
  g.p.forEach(p => { p.h = c('S8'); }); g.q = 0; g.next1(); g.deck.push(...c('H8 D8')); g.act('a', { type: 'tipp', x: 'hoch' }); g.act('b', { type: 'tipp', x: 'tief' });
  assert.deepEqual(g.p.map(p => p.km), [2, 2]);
}
console.log('Regeln ok');
