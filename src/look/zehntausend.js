(function (HZ) {
'use strict';

// Zehntausend: sechs Würfel fliegen auf den Tisch, antippen, rauslegen, zittern
const { esc, stamp } = HZ.UI;
const P = HZ.Play, T = HZ.Table, A = HZ.Audio, G = HZ.Gfx, D = HZ.Dice, St = HZ.Stage;
const V = () => P.v, Z = HZ.Z10;
let roll = null, key = '', sel = new Set(), up = [], spot = null, timer = 0;
const mine = (v) => v.me >= 0 && v.at === v.me && !v.over && !v.hold;
const calm = () => roll && D.done(roll);
const num = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
function start(v) {
  const L = T.L, q = spot || { x: L.cx, y: L.cy, w: 300 * L.U, h: 220 * L.U, u: L.U }, seat = L.seat[v.at], to = G.toTable(q.x, q.y + 8 * L.U), a = L.px(17.5 * (q.u / L.U), q.y), up0 = v.at === v.me || !seat;
  const from = up0 ? G.toTable(L.cx + 60 * L.U, L.barY + 40 * L.U) : G.toTable(seat.x, seat.y + 40 * L.U);
  roll = D.start({ values: v.d, a, from, to, seed: v.seed, box: [Math.min(L.px(q.w / 2 / L.U, q.y) - a * 2.2, a * 8), L.px(q.h / 2 / L.U, q.y) * 1.05 - a * 1.2] });
  up = v.d.map(() => 0);
  sel = new Set(v.at === v.me ? Z.beste(v.d) : []);
  clearTimeout(timer);
  timer = setTimeout(() => { if (P.v && P.v.g === 'zehntausend') { P.redraw(); if (P.v.phase === 'wahl') A.go('tap'); } }, roll.T * 1000 + 40);
}
const pick = () => [...sel].sort().join(',');
P.add('zehntausend', {
  must: () => { const v = V(); return mine(v) && (v.phase === 'wurf' || v.phase === 'wahl'); },
  turn: (i) => i === V().at,
  seat: (s, i) => { const v = V(); return { out: s.gone, tg: num(s.pts), done: false, cls: i === v.at ? 'hot' : '' }; },
  sub: () => { const v = V(); return v.last ? 'Letzte Runde' : `bis ${num(v.goal)}`; },
  hint() { const v = V(); if (mine(v)) return ''; return v.phase === 'wurf' ? `${P.at(v.at)} würfelt gleich.` : v.phase === 'wahl' ? `${P.at(v.at)} überlegt.` : ''; },
  btns() {
    const v = V();
    if (!mine(v)) return [];
    if (v.phase === 'wurf') return [['wurf', 'Würfeln', 'glow']];
    if (v.phase !== 'wahl' || !calm()) return [];
    const w = Z.wert([...sel].map(k => v.d[k])), ok = sel.size && w.ok, left = v.left - sel.size, sum = v.kept + (ok ? w.pts : 0), in1 = v.seats[v.me].pts > 0 || sum >= v.entry;
    return [['weiter', left ? `Weiter mit ${left}` : 'Alle sechs neu', 'paper', !ok], ['sichern', ok && !in1 ? `Erst ab ${v.entry}` : `${num(sum)} sichern`, 'glow', !ok || !in1]];
  },
  weiter: () => P.act({ type: 'weiter', x: pick() }),
  sichern: () => P.act({ type: 'sichern', x: pick() }),
  wahl(k) { k = +k; if (sel.has(k)) sel.delete(k); else sel.add(k); A.go('tick'); A.haptic(8); P.redraw(); },
  stage() {
    const v = V(), L = T.L, my = mine(v) && v.phase === 'wahl', z = v.phase === 'wahl' || v.phase === 'niete';
    let hits = '', text = '';
    if (z && spot && key !== v.no + '/' + v.n) { key = v.no + '/' + v.n; start(v); }
    if (v.phase === 'wurf') { sel.clear(); }
    if (my && calm()) {
      const w = Z.wert([...sel].map(k => v.d[k]));
      hits = v.d.map((_, i) => { const q = roll.at(i, 99), s = G.fromTable(q.u, q.v, roll.a * 1.2), r = roll.a * 1.75 * s[2]; return `<button class="hit" data-k="w${v.n}_${i}" data-do="move" data-x="wahl" data-y="${i}" aria-label="Würfel ${v.d[i]}${sel.has(i) ? ', ausgewählt' : ''}" style="left:${(s[0] - L.x0 - r).toFixed(1)}px;top:${(s[1] - L.y0 - r).toFixed(1)}px;width:${(r * 2).toFixed(1)}px;height:${(r * 2).toFixed(1)}px"></button>`; }).join('');
      text = !sel.size ? 'Tipp Würfel an, die zählen.' : !w.ok ? 'Da ist einer dabei, der nichts zählt.' : esc(w.say.join(', '));
    } else if (v.phase === 'niete' && calm()) text = v.lost ? `Nichts dabei. ${num(v.lost)} Punkte sind weg.` : 'Nichts dabei.';
    else if (v.phase === 'bank') text = `${esc(P.du(v.at))} ${v.at === v.me ? 'sicherst' : 'sichert'} ${num(v.sum)} Punkte.`;
    else if (v.phase === 'wurf') text = v.at === v.me ? (v.seats[v.me].pts ? 'Du bist dran.' : v.entry ? `Du bist dran. Zum Einsteigen brauchst du ${v.entry} Punkte.` : 'Du bist dran.') : `${esc(P.at(v.at))} ist dran.`;
    return `<div class="topf" data-k="topf"><small>In diesem Zug</small><b>${num(v.phase === 'niete' ? 0 : v.phase === 'bank' ? v.sum : v.kept)}</b></div>${St.hole(250, 'wurf')}${hits}<div class="aside" data-k="aside">${v.aside.map((n, k) => St.die(n, 'raus').replace('<svg', `<svg data-k="a${k}"`)).join('') || '<span>Hier liegen die Würfel, die zählen.</span>'}</div><div class="waiting" data-k="tx">${text || '&nbsp;'}</div>`;
  },
  after() { const v = V(), was = spot; spot = St.spot(); if ((v.phase === 'wahl' || v.phase === 'niete') && key !== v.no + '/' + v.n) { key = v.no + '/' + v.n; start(v); } void was; },
  items: () => [],
  deco(v, L, t) {
    void t;
    if (!roll || !(v.phase === 'wahl' || v.phase === 'niete' || (v.phase === 'bank'))) return;
    const my = v.at === v.me && v.phase === 'wahl', dead = v.phase === 'niete' && calm(), good = new Set(Z.beste(roll.values));
    for (let i = 0; i < roll.n; i++) { up[i] += ((my && calm() && sel.has(i) ? 13 * L.U : 0) - up[i]) * 0.2; if (my && calm() && sel.has(i)) { const q = roll.at(i, 99); G.decal(q.u, q.v, 0.5, roll.a * 2.5, [1, 0.72, 0.22], 0.55 + 0.12 * Math.sin(performance.now() / 160), 3, 0); } }
    D.draw(roll, { up: (i) => up[i], col: (i) => (dead ? [[0.52, 0.48, 0.44], [0.15, 0.13, 0.13]] : my && calm() && sel.has(i) ? [[1, 0.80, 0.36], [0.24, 0.10, 0.04]] : my && calm() && !good.has(i) ? [[0.74, 0.70, 0.62], [0.2, 0.17, 0.17]] : null) });
  },
  leave() { roll = null; key = ''; sel.clear(); spot = null; clearTimeout(timer); },
}, {
  dran(e) { roll = null; if (P.mine(e.p)) A.go('turn', 1, 0.15); },
  raus(e, x) { x.pop(e.p, `+${num(e.n)}`, 'good'); A.go('chip'); },
  heiss(e, x) { stamp('Heiße Würfel!', { ms: 1200, color: '#ff8a3c', sound: 'burn' }); x.pop(e.p, `${num(e.n)} und weiter`, 'good'); },
  niete(e, x) {
    const w = roll && !e.zeit ? roll.T * 1000 + 200 : 200;
    setTimeout(() => { if (!P.v || P.v.g !== 'zehntausend' || P.v.phase !== 'niete') return; stamp(e.zeit ? 'Zeit um!' : 'Niete!', { ms: 1300, color: 'var(--red)', cls: 'ink', sound: 'burn' }); G.shake = 6; if (P.mine(e.p)) A.haptic([60, 40, 120]); if (e.n) x.pop(e.p, `${num(e.n)} weg`, 'bad'); }, w);
  },
  bank(e, x) {
    x.pop(e.p, `+${num(e.n)}`, 'good'); A.go('chip'); A.go('sting', 1, 0.1);
    const q = P.spotOf(e.p); if (q) P.FX.coins(q.x, q.y, Math.min(60, 10 + e.n / 40));
    if (e.last) stamp('Letzte Runde!', { ms: 1600, color: '#ffd34d', wait: 500 });
  },
});
void T;
})(globalThis.HZ);
