// Spielt jedes Spiel tausendfach mit Computergegnern und Zufallszügen und prüft dabei:
// Kartenzahl, verdeckte Karten, Speichern/Laden, Vorhersage, Ende.
const HZ = require('../src/all.js');
const N = +process.argv[2] || 300, ONLY = process.argv[3];
const seed = +process.argv[4] || 1;
HZ.random = HZ.seeded(seed);
HZ.pokerSims = 8;            // im Test reicht eine grobe Schätzung

const cardsIn = {
  durak: g => [...g.deck, ...g.p.flatMap(p => p.hand), ...g.table.flatMap(t => (t.d ? [t.a, t.d] : [t.a]))],
  maumau: g => [...g.deck, ...g.pile, ...g.p.flatMap(p => p.hand)],
  praesident: g => g.p.flatMap(p => p.hand),
  schwimmen: g => [...g.deck, ...g.mid, ...g.p.flatMap(p => p.hand)],
  luegen: g => [...g.pile.flatMap(x => x.cards), ...g.p.flatMap(p => p.hand)],
  poker: g => [...g.deck, ...g.board, ...g.p.flatMap(p => p.hole)],
  stiche: g => [...g.p.flatMap(p => p.hand), ...g.tab.map(t => t.c), g.tc],
  blackjack: g => [],
};
const hidden = {
  durak: (g, i) => [...g.deck.slice(1), ...g.p.flatMap((p, k) => (k === i ? [] : p.hand))].filter(c => c !== g.trumpCard),
  maumau: (g, i) => [...g.deck, ...g.pile.slice(0, -4), ...g.p.flatMap((p, k) => (k === i ? [] : p.hand))],
  praesident: (g, i) => g.p.flatMap((p, k) => (k === i ? [] : p.hand)).filter(c => !(g.swaps || []).some(s => s.from === i && s.got.includes(c))),
  schwimmen: (g, i) => [...g.deck, ...(g.show ? [] : g.p.flatMap((p, k) => (k === i ? [] : p.hand)))],
  luegen: (g, i) => [...(g.reveal ? g.pile.slice(0, -1) : g.pile).flatMap(x => x.cards), ...g.p.flatMap((p, k) => (k === i ? [] : p.hand))],
  poker: (g, i) => [...g.deck, ...g.p.flatMap((p, k) => (k === i || ((g.show && !g.show.fold) || g.runout) && !p.fold ? [] : p.hole))],
  stiche: (g, i) => g.p.flatMap((p, k) => (k === i ? [] : p.hand)),
  blackjack: (g) => (g.hidden ? [g.bank[1]] : []),
};

function freeRanks(v) {
  const all = Array.from({ length: 14 - v.low }, (_, k) => v.low + k), free = all.filter(r => !v.dead.includes(r));
  return free.length ? free : all;
}

function randomAction(G, v) {
  const L = G.legal(v), opts = [];
  for (const c in L.play) for (const m of L.play[c]) {
    if (m.any && m.type === 'give') { const h = HZ.shuffle(v.hand.slice()); opts.push({ type: 'give', cards: h.slice(0, L.need) }); }
    else if (m.any) { const h = HZ.shuffle(v.hand.slice()); opts.push({ type: 'lay', cards: h.slice(0, 1 + HZ.rnd(Math.min(L.max, h.length))), claim: L.claim ? HZ.pick(freeRanks(v)) : undefined }); }
    else if (m.group) { const k = L.need || 1 + HZ.rnd(m.group.length); opts.push({ type: 'play', cards: HZ.shuffle(m.group.slice()).slice(0, k) }); }
    else if (m.wish === '?') opts.push({ ...m, wish: HZ.pick(HZ.SUITS) });
    else opts.push(m);
  }
  for (const b of L.btn) {
    if (b === 'raise') opts.push({ type: 'raise', to: L.min + HZ.rnd(L.max - L.min + 1) });
    else if (/^b\d$/.test(b)) opts.push({ type: 'bid', n: +b[1] });
    else if (b === 'bet') opts.push({ type: 'bet', n: L.min + HZ.rnd(L.max) });
    else opts.push({ type: b });
  }
  return opts.length ? HZ.pick(opts) : null;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
let bad = 0;
for (const id of HZ.order.filter(g => !HZ.games[g].party)) {
  if (ONLY && ONLY !== 'all' && ONLY !== id) continue;
  const G = HZ.games[id], st = { games: 0, steps: 0, max: 0, players: {}, noLoser: 0, bytes: 0, vw: 0 };
  const t0 = Date.now();
  for (let g0 = 0; g0 < N; g0++) {
    const n = Math.min(G.max, G.min + HZ.rnd(g0 % 3 ? 5 : G.max - G.min + 1));
    const ids = Array.from({ length: n }, (_, i) => 'p' + i);
    const opts = {};
    for (const o of G.options) opts[o.key] = HZ.random() < 0.5;
    if (id === 'praesident' && HZ.random() < 0.6) opts.prev = HZ.shuffle(ids.slice());
    const wildness = [0, 0, 0.15, 0.5][g0 % 4];
    let g = new G.Engine(ids, opts), steps = 0;
    const goneOf = () => (id === 'durak' ? g.gone : id === 'luegen' ? Object.values(g.gone).reduce((s, x) => s + x, 0) : 0);
    const total = cardsIn[id](g).length + goneOf();
    const chips0 = id === 'poker' ? n * 1500 : 0;
    const fail = (why, extra) => { throw new Error(`${id} n=${n} game=${g0} step=${steps}: ${why} ${extra ? JSON.stringify(extra) : ''}`); };
    const punkte = ids.map(() => 0);
    while (!g.over) {
      if (++steps > 60000) fail('kein Ende', { round: g.round || g.bout || g.handNo });
      if (HZ.random() < 0.05) g = HZ.restoreGame(id, JSON.parse(JSON.stringify(g)));
      if (id === 'stiche' && g.phase === 'ende' && g.wait) g.p.forEach((p, i) => { punkte[i] += p.got === p.bid ? 10 + p.bid : 0; if (p.pts !== punkte[i] || g.p.reduce((s, q) => s + q.got, 0) !== g.size || g.p.reduce((s, q) => s + q.bid, 0) === g.size) fail('Wertung falsch'); });
      if (g.wait) { if (g.actors().some(a => a.must)) fail('actors trotz wait'); g.advance(); }
      else {
        const acts = g.actors();
        if (!acts.some(a => a.must) && !acts.some(a => a.quick)) fail('niemand ist dran', { acts });
        const pool = HZ.shuffle(acts.slice());
        let done = false;
        for (const a of pool) {
          const v = JSON.parse(JSON.stringify(g.view(ids[a.i])));
          const act = HZ.random() < wildness ? randomAction(G, v) : G.bot(v);
          if (!act) { if (a.must) fail('kein Zug für den, der muss', { v }); continue; }
          // Vorhersage gegen Wirklichkeit
          const pv = G.predict(JSON.parse(JSON.stringify(v)), JSON.parse(JSON.stringify(act)));
          try { g.act(ids[a.i], JSON.parse(JSON.stringify(act))); } catch (e) { fail('Zug abgelehnt: ' + e.message, { act, v }); }
          const nv = g.view(ids[a.i]);
          if (id === 'durak' && (!same(pv.hand, nv.hand) || !same(pv.table, nv.table))) fail('Vorhersage falsch', { act });
          if (id === 'maumau' && act.type === 'play' && (!same(pv.hand, nv.hand) || !same(pv.top, nv.top) || (!nv.over && pv.color !== nv.color))) fail('Vorhersage falsch', { act });
          if (id === 'stiche' && act.type === 'play' && (!same(pv.hand, nv.hand) || !same(pv.tab, nv.tab))) fail('Vorhersage falsch', { act });
          if (id === 'praesident' && !same(pv.hand, nv.hand)) fail('Vorhersage falsch', { act });
          if (id === 'schwimmen' && !nv.hold && act.type !== 'push' && (!same(pv.hand, nv.hand) || !same(pv.mid, nv.mid))) fail('Vorhersage falsch', { act });
          if (id === 'poker' && !nv.show && g.street === v.street && (pv.pot !== nv.pot || pv.seats[a.i].chips !== nv.seats[a.i].chips)) fail('Vorhersage falsch', { act, pv: pv.pot, nv: nv.pot });
          done = true;
          break;
        }
        if (!done && !acts.some(a => a.must)) {
          // Alle Zuwerfer schweigen: einer winkt ab
          const q = acts.find(a => a.quick);
          if (q) g.act(ids[q.i], { type: 'pass' });
        }
      }
      if (id !== 'blackjack' && id !== 'poker') {
        const c = cardsIn[id](g);
        const gone = goneOf();
        if (new Set(c).size !== c.length) fail('doppelte Karte');
        if (id !== 'praesident' && id !== 'schwimmen' && id !== 'stiche' && c.length + gone !== total) fail('Kartenzahl', { have: c.length, gone, total });
      }
      if (id === 'poker') {
        const sum = g.p.reduce((s, p) => s + p.chips + (g.show ? 0 : p.total), 0);
        if (sum !== chips0) fail('Chips verschwunden', { sum, chips0 });
        if (g.p.some(p => p.chips < 0 || !Number.isInteger(p.chips))) fail('Chips krumm');
      }
      if (id === 'blackjack' && g.p.some(p => p.chips < 0)) fail('Chips negativ');
      if (steps % 7 === 0) {
        const i = HZ.rnd(n + 1) - 1, v = g.view(i < 0 ? 'zuschauer' : ids[i]);
        const s = JSON.stringify(Object.assign({}, v, { ev: 0 }));
        st.bytes += JSON.stringify(v).length; st.vw++;
        for (const c of hidden[id](g, i)) if (s.includes(`"${c}"`)) fail('verdeckte Karte sichtbar', { c, i });
      }
    }
    if (!g.result || !Array.isArray(g.result.order) || new Set(g.result.order).size !== n || g.result.order.length !== n) fail('Ergebnis unvollständig', g.result);
    if (g.actors().length) fail('actors nach Ende');
    st.games++; st.steps += steps; st.max = Math.max(st.max, steps); if (!g.result.loser) st.noLoser++;
  }
  console.log(`${id.padEnd(11)} ok  ${st.games} Partien, im Schnitt ${Math.round(st.steps / st.games)} Schritte, längste ${st.max}, Sicht ${Math.round(st.bytes / st.vw)} Byte, ${Date.now() - t0} ms`);
}
