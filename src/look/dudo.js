(function (HZ) {
'use strict';

// Lügenbecher: eigene Würfel unter dem gekippten Becher, beim Aufdecken gehen alle Becher gleichzeitig hoch
const { esc, stamp } = HZ.UI;
const P = HZ.Play, T = HZ.Table, A = HZ.Audio, G = HZ.Gfx, D = HZ.Dice, St = HZ.Stage;
const V = () => P.v, sm = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const now = () => performance.now() / 1000;
let bid = null, spot = null, shake = -9, down = true, reveal = -9, open = 0, last = 0, counted = 0;
const mine = (v) => v.me >= 0 && v.at === v.me && v.phase === 'gebot' && !v.over && !v.hold;
const PL = ['', 'Einser', 'Zweier', 'Dreier', 'Vierer', 'Fünfer', 'Sechser'];
const higher = (n, f, b) => !b || n > b.n || (n === b.n && f > b.f);
function suggest(v) {
  const have = [2, 3, 4, 5, 6].map(f => [v.d.filter(x => x === f || x === 1).length, f]).sort((a, b) => b[0] - a[0] || b[1] - a[1])[0][1], b = v.bid;
  let n = b ? b.n : Math.max(1, Math.round(v.sum / 3) - 1);
  if (!higher(n, have, b)) n++;
  bid = { n: Math.min(v.sum, n), f: have };
}
// Fünf Plätze wie auf einer Fünf
const LAY = { 1: [[0, 0]], 2: [[-1, 0], [1, 0]], 3: [[-1, 0.7], [1, 0.7], [0, -0.8]], 4: [[-1, 1], [1, 1], [-1, -1], [1, -1]], 5: [[-1.35, 1.1], [1.35, 1.1], [0, 0], [-1.35, -1.1], [1.35, -1.1]] };
const place = (i, L) => { const q = L.seat[i], x = L.cx + (q.x - L.cx) * (L.port ? 0.60 : 0.78), y = L.cy + (q.y - L.cy) * (L.port ? 0.70 : 0.62) + 12 * L.U; return [...G.toTable(x, y), y]; };
P.add('dudo', {
  bare: (v) => v.phase === 'auf',
  mode: (v) => (v.phase === 'auf' ? 'ring' : 'bench'),
  must: () => mine(V()),
  turn: (i) => { const v = V(); return v.phase === 'gebot' && i === v.at; },
  seat: (s, i) => { const v = V(); return { out: s.gone || !v.num[i], dots: T.L.ring ? v.num[i] : 0, tg: !v.num[i] ? 'raus' : T.L.ring ? '' : `${v.num[i]} Würfel`, done: false, mark: v.num[i] || v.phase === 'auf' ? '' : 'dead' }; },
  sub: () => `${V().sum} Würfel im Spiel`,
  hint() { const v = V(); return v.phase === 'gebot' && !mine(v) ? `${P.at(v.at)} ist dran.` : ''; },
  btns() {
    const v = V();
    if (!mine(v)) return [];
    if (!bid) suggest(v);
    const b = [];
    if (v.bid) b.push(['luege', 'Lüge!', 'red'], ['genau', 'Genau!', 'paper']);
    if (bid) b.push(['biet', `${bid.n} ${PL[bid.f]}`, 'glow', !higher(bid.n, bid.f, v.bid)]);
    return b;
  },
  // Nach dem Abschicken ist kein Gebot mehr in Arbeit, ein zweiter schneller Tipp geht ins Leere
  biet: () => { const b = bid; if (!b) return undefined; bid = null; return P.act({ type: 'biet', x: `${b.n},${b.f}` }); },
  mehr() { if (!bid) return; const v = V(); bid.n = Math.min(v.sum, bid.n + 1); A.go('tick'); P.redraw(); },
  wen() { if (!bid) return; bid.n = Math.max(1, bid.n - 1); A.go('tick'); P.redraw(); },
  auge(f) { if (!bid) return; bid.f = +f; const v = V(); while (!higher(bid.n, bid.f, v.bid) && bid.n < v.sum) bid.n++; A.go('tick'); P.redraw(); },
  stage() {
    const v = V();
    if (v.phase === 'auf') {
      const r = v.res;
      return `<div class="mid0 breit" data-k="auf${v.n}"><div class="gebot gross" data-k="z"><b>${v.res.n}</b><i>×</i>${St.die(r.f)}</div><p data-own="1" class="zahl" data-k="zahl">&nbsp;</p></div>`;
    }
    const my = mine(v);
    if (my && !bid) suggest(v); if (!my) bid = null;
    const chain = v.chain.slice(-4, -1), b = v.bid;
    const top = b ? `<div class="ansage" data-k="b${v.chain.length}_${v.n}">${St.face(v.seats[b.i].id)}<div><small>${esc(P.du(b.i))} ${b.i === v.me ? 'sagst' : 'sagt'}</small><div class="gebot"><b>${b.n}</b><i>×</i>${St.die(b.f)}</div></div></div>` : `<div class="stagehead small">${v.at === v.me ? 'Du fängst an' : `${esc(P.at(v.at))} fängt an`}<small>Einser zählen als Joker immer mit</small></div>`;
    const pick = my && bid ? `<div class="waehl" data-k="waehl"><button data-do="move" data-x="wen" aria-label="weniger">−</button><b>${bid.n}</b><button data-do="move" data-x="mehr" aria-label="mehr">+</button><span></span>${[2, 3, 4, 5, 6].map(f => `<button data-do="move" data-x="auge" data-y="${f}" class="w ${bid.f === f ? 'sel' : ''}" aria-label="${PL[f]}">${St.die(f)}</button>`).join('')}</div>` : '';
    return `${chain.length ? `<div class="vorher" data-k="vor">${chain.map(x => `<span>${x.n} × ${St.die(x.f)}</span>`).join('')}</div>` : ''}${top}${v.d.length ? St.hole(196, 'meine') : v.me >= 0 ? '<div class="waiting">Du bist raus und schaust zu.</div>' : ''}${pick}`;
  },
  after(el) {
    spot = St.spot();
    const v = V(), z = el.querySelector('.zahl');
    if (z && v.phase !== 'auf') z.innerHTML = '&nbsp;';
  },
  items: () => [],
  deco(v, L, t) {
    const dt = Math.min(0.05, Math.max(0, t - last)), U = L.U, n = now(), st = n - shake, SH = 1.0, busy = st < SH;
    last = t;
    if (!busy && !down) { down = true; A.go('cupdown'); G.kick(0.3); A.haptic(14); }
    if (v.phase === 'gebot') {
      if (!v.d.length || !spot) return;
      const a = L.px(17 * spot.u / U, spot.y), s = a * 5.9, [u, w] = G.toTable(spot.x, spot.y + spot.h * 0.33);
      open += ((busy || st < SH + 0.2 ? 0 : 1) - open) * (1 - Math.exp(-dt * 7));
      if (open > 0.02) { const m = v.d.length; v.d.forEach((x, k) => { const du = (k - (m - 1) / 2) * a * 2.7, joker = x === 1, hit = v.bid && (x === v.bid.f || joker) || (bid && mine(v) && (x === bid.f || joker)); D.shadow(u + du, w - a * 0.4, a, a, 0); G.Thing.die(u + du, w - a * 0.4, a, a, D.face(x, ((k * 37) % 7 - 3) * 0.07), hit ? [1, 0.82, 0.42] : null); }); }
      let pose = { u, v: w + open * a * 3.0, h: 0, tilt: sm(open) * 1.18, turn: 0.4 };
      if (busy) pose = D.shake(pose, st, SH, U);
      D.cup(pose, s);
      return;
    }
    // Aufdecken: alle Becher hoch, dann leuchten die passenden Würfel der Reihe nach auf
    const rt = n - reveal, all = v.all || [], o = sm((rt - 0.9) / 0.55), r = v.res;
    let k = 0;
    const small = v.seats.length > 7 ? 7.4 : v.seats.length > 5 ? 8.8 : 10.5;
    all.forEach((d, i) => {
      if (!d.length || !L.seat[i]) return;
      const [u, w, y] = place(i, L), a = L.px(small, y), s = a * 8.4;
      if (o > 0) d.forEach((x, j) => { const hit = x === r.f || x === 1, m = hit ? k++ : -1, lit = hit && rt > 1.7 + m * 0.26, q = LAY[d.length][j]; const du = q[0] * a * 1.45, dv = q[1] * a * 1.45; if (lit) G.decal(u + du, w + dv, 0.5, a * 2.6, [1, 0.72, 0.22], 0.55, 3, 0); D.shadow(u + du, w + dv, a, a, 0); G.Thing.die(u + du, w + dv, a + (lit ? 3 * U : 0), a, D.face(x, ((i * 5 + j * 37) % 7 - 3) * 0.09), lit ? [1, 0.80, 0.36] : rt > 1.7 && !hit ? [0.58, 0.54, 0.50] : null); });
      if (o < 1) D.cup({ u: u + o * 20 * U, v: w + o * 130 * U, h: o * 230 * U, tilt: o * 0.7, turn: i }, s);
    });
    const c = Math.max(0, Math.min(r.c, Math.floor((rt - 1.7) / 0.26) + 1));
    if (c !== counted && rt > 1.6) { counted = c; const z = document.querySelector('#stage .zahl'); if (z) z.textContent = c < r.c ? `Gezählt: ${c}` : r.exact ? (r.hit ? 'Genau getroffen!' : `Es sind ${r.c}. Nicht genau.`) : `Es sind ${r.c}. ${r.c >= r.n ? 'Das Gebot stimmt.' : 'Gelogen!'}`; if (c) A.go('dice', 0.8); }
  },
  leave() { bid = null; shake = -9; down = true; open = 0; },
}, {
  runde(e) { shake = now(); down = false; open = 0; bid = null; counted = 0; A.go('rattle'); if (P.mine(e.p)) A.go('turn', 1, 1.1); },
  biet(e, x) { x.pop(e.p, `${e.n} ${PL[e.f]}`, 'say'); A.go('tap'); St.speak(`${e.n} ${PL[e.f]}`); },
  auf(e, x) {
    reveal = now(); counted = 0;
    x.pop(e.p, e.exact ? 'Genau!' : 'Lüge!', e.exact ? 'say good' : 'say bad'); A.go('knock'); A.go('drum', 1, 0.35);
    setTimeout(() => { if (P.v && P.v.g === 'dudo') { A.go('whoosh'); G.kick(0.3); } }, 900);
    const w = 1700 + Math.min(12, e.c) * 260 + 350;
    setTimeout(() => {
      if (!P.v || P.v.g !== 'dudo') return;
      const lie = !e.exact && e.c < e.n;
      stamp(e.exact ? (e.hit ? 'Genau!' : 'Daneben!') : lie ? 'Gelogen!' : 'Stimmt!', { ms: 1400, cls: 'ink', color: lie || (e.exact && !e.hit) ? 'var(--red)' : '#2f8f4e', sound: lie ? 'burn' : 'sting' });
      G.shake = 7;
      if (e.loser) { P.pop(e.loser, e.out ? 'Raus!' : e.cost === 1 ? 'Ein Würfel weg' : `${e.cost} Würfel weg`, 'bad'); if (P.mine(e.loser)) A.haptic([60, 40, 120]); } else P.pop(e.p, 'Ein Würfel zurück', 'good');
    }, w);
  },
});
})(globalThis.HZ);
