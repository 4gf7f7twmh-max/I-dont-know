(function (HZ) {
'use strict';

// Heiße Kartoffel: glüht, tickt, fliegt und platzt
const { esc, stamp } = HZ.UI;
const P = HZ.Play, T = HZ.Table, A = HZ.Audio, G = HZ.Gfx, X = G.Thing, R = G.rot, St = HZ.Stage;
const V = () => P.v;

const k = { u: 0, v: 0, from: null, to: null, t: 1, spin: 0, on: false, lit: 0, tick: 0, last: 0, wob: 0, gone: 0 };
// Platz der Kartoffel vor einem Gast, neben der Karte in der Mitte und nie darunter
const spotAt = (i) => {
  const L = T.L, q = L.seat[i], U = L.U;
  if (!q) return G.toTable(L.cx, L.cy);
  let x = L.cx + (q.x - L.cx) * (L.port ? 0.64 : 0.74), y = L.cy + (q.y - L.cy) * (L.port ? 0.70 : 0.62);
  const mid = L.cy - 34 * U;
  if (Math.abs(x - L.cx) < 166 * U && Math.abs(y - mid) < 82 * U) y = mid + (q.y < mid - 4 * U ? -86 : 86) * U;
  return G.toTable(x, y);
};
function fly(i, start) { k.to = i; k.from = start || [k.u, k.v]; k.t = 0; k.on = true; }
function potato(v, L, t) {
  const dt = Math.min(0.05, Math.max(0, t - k.last)), U = L.U;
  k.last = t;
  if (v.phase === 'heiss') k.lit += dt; else if (v.phase === 'los') { k.lit = 0; if (!k.on || k.to !== v.holder) fly(v.holder, G.toTable(L.cx, L.cy)); }
  if (v.phase === 'bumm') { if (k.on) k.gone += dt; if (k.gone > 0.02) k.on = false; const [u, w] = spotAt(v.boom); G.decal(u, w, 0.6, 66 * U, [0.02, 0.01, 0.01], 0.75 * Math.min(1, k.gone * 6 + 0.6), 3, 0); G.decal(u, w, 0.8, 30 * U, [1, 0.35, 0.08], 0.45 * Math.max(0, 1 - k.gone / 2.4), 3, 0); if (k.gone && k.gone < 3 && Math.random() < 0.4) smoke(u, w, U, 0.9); k.gone += k.on ? 0 : dt; return; }
  k.gone = 0;
  if (!k.on) return;
  k.t = Math.min(1, k.t + dt / 0.46);
  const e = k.t < 1 ? k.t : 1, to = spotAt(k.to), s = 50 * U, heat = Math.min(1, 1 - Math.exp(-k.lit / 15)) * (0.9 + 0.1 * Math.sin(t * 21));
  k.u = k.from[0] + (to[0] - k.from[0]) * e; k.v = k.from[1] + (to[1] - k.from[1]) * e;
  k.spin += dt * (k.t < 1 ? 13 : 0);
  if (k.t >= 1) k.wob += dt * (2 + heat * 26);
  const h = s * 0.62 + Math.sin(e * Math.PI) * 190 * U + (k.t >= 1 ? Math.abs(Math.sin(k.wob)) * heat * 7 * U : 0), tw = k.t >= 1 ? Math.sin(k.wob * 1.7) * 0.10 * (0.2 + heat) : 0;
  const r = R.mul(R.z(tw), R.mul(R.y(0.5 + k.spin * 0.4), R.x(k.spin)));
  X.shade(k.u, k.v, s * 1.15, h - s * 0.6, 0.7);
  if (heat > 0.05) { G.decal(k.u, k.v, 0.7, s * (2.2 + heat * 2.4), [1, 0.36 + 0.2 * heat, 0.1], 0.5 * heat, 3, 0); }
  X.potato(k.u, k.v, h, s, r, heat);
  if (!G.lite && heat > 0.25 && Math.random() < heat * 0.55) spark(k.u, k.v, h, U, heat);
  if (!G.lite && heat > 0.45 && Math.random() < 0.18) smoke(k.u, k.v, U, 0.5);
  // Ticken, immer schneller
  k.tick -= dt;
  if (v.phase === 'heiss' && k.tick <= 0) { k.tick = 0.62 - 0.46 * heat; A.go('tick'); if (v.holder === v.me) A.haptic(heat > 0.6 ? 16 : 8); }
}
const scr = (u, w, h) => G.fromTable(u, w, h);
function spark(u, w, h, U) { const p = scr(u, w, h); P.FX.sparks(p[0], p[1], 30, 1, [1, 0.6, 0.2], 0.4); void U; }
function smoke(u, w, U, a) { const p = scr(u, w, 40 * U); G.emit({ x: p[0] + (Math.random() - 0.5) * 20 * U, y: p[1], z: 30, vx: (Math.random() - 0.5) * 16, vy: -42 * U, vz: 0, d: 0.4, r: 9 * U, gr: 24 * U, c: [0.5, 0.45, 0.42], a: 0.20 * a, life: 1.1, kind: 10, m1: 0.4 }); }

P.add('kartoffel', {
  mode: () => 'ring',
  must: () => { const v = V(); return v.phase === 'heiss' && v.holder === v.me && !v.hold; },
  turn: (i) => { const v = V(); return v.phase !== 'bumm' && i === v.holder; },
  seat: (s, i) => { const v = V(); return { out: s.gone, dots: v.bums[i], done: false, mark: i === v.boom ? 'burnt' : '' }; },
  sub: () => { const v = V(); return `Runde ${v.round} von ${v.rounds}`; },
  hint() {
    const v = V();
    if (v.phase === 'los') return v.holder === v.me ? 'Du fängst an!' : `${P.at(v.holder)} fängt an.`;
    if (v.phase === 'bumm') return v.boom === v.me ? 'Dich hat es erwischt.' : `${P.at(v.boom)} hat es erwischt.`;
    return v.holder === v.me ? (v.tippen ? '' : 'Sag was Passendes, dann weg damit!') : `${P.at(v.holder)} hat die Kartoffel.`;
  },
  btns() {
    const v = V(), b = [];
    if (v.phase !== 'heiss') return b;
    if (v.holder === v.me) return v.tippen ? b : [['wort', 'Weiter!', 'red glow']];
    if (v.from >= 0 && v.from !== v.me && v.nw) b.push(['nein', v.no ? `Gilt nicht (${v.no})` : 'Gilt nicht', 'paper']);
    return b;
  },
  deco(v, L, t) { potato(v, L, t); },
  items: () => [],
  stage() {
    const v = V(), me = v.holder === v.me, last = v.words.filter(w => w.w);
    const card = St.card({ k: 'k' + v.round, cls: 'slim kat', kick: v.phase === 'los' ? 'Neue Kategorie' : 'Nenne', text: esc(v.cat) });
    let more = '';
    if (v.phase === 'heiss' && v.tippen) {
      if (last.length) more += `<div class="wordrow">${last.slice(-3).map(w => `<span class="${w.bad ? 'bad' : ''}" data-k="w${esc(w.w)}">${esc(w.w)}</span>`).join('')}</div>`;
      if (me) more += St.input({ k: 'wort' + v.nw, send: 'wort', max: 40, ph: 'Schnell!', label: 'Weg!' });
    }
    return card + more;
  },
  after(el) { const v = V(); if (v.phase === 'heiss' && v.tippen && v.holder === v.me) { const i = el.querySelector('.say input'); if (i && document.activeElement !== i && matchMedia('(hover:hover)').matches) i.focus(); } },
  leave() { k.on = false; k.lit = 0; k.to = null; },
}, {
  karte(e) { const v = V(); A.go('deal'); k.on = false; k.lit = 0; k.gone = 0; void e; St.speak(v.cat); },
  heiss(e) { A.go('burn'); if (P.mine(e.p)) { A.haptic([30, 30, 30]); } },
  pass(e, x) {
    const v = V(), i = v.seats.findIndex(s => s.id === e.to);
    fly(i); A.go('whoosh');
    if (e.w) x.pop(e.p, e.w, 'say');
    if (P.mine(e.to)) { A.haptic([25, 25, 50]); A.go('turn', 1, 0.3); }
  },
  back(e, x) { const v = V(), i = v.seats.findIndex(s => s.id === e.to); fly(i); A.go('no'); x.pop(e.to, e.w ? `„${e.w}“ gilt nicht` : 'Gilt nicht!', 'bad'); if (P.mine(e.to)) A.haptic([60, 40, 60]); },
  nein(e, x) { x.pop(e.p, `Gilt nicht (${e.n} von ${e.need})`, 'bad'); A.go('knock', 0.6); },
  bumm(e, x) {
    const v = V(), q = P.spotOf(e.p), p = T.L.seat[v.boom] ? spotAt(v.boom) : [0, 0], c = G.fromTable(p[0], p[1]);
    A.go('boom'); G.shake = 16; G.kick(1.1);
    stamp('Bumm!', { color: '#ff7a2a', ms: 1500 });
    P.FX.sparks(c[0], c[1], 40, G.lite ? 30 : 110, [1, 0.62, 0.2], 1.9);
    P.FX.sparks(c[0], c[1], 30, G.lite ? 10 : 46, [1, 0.9, 0.6], 1.1);
    P.FX.ring({ x: c[0], y: c[1], z: 0 }, 130 * x.U, [1, 0.5, 0.15], 1, 0.6);
    for (let j = 0; j < 12; j++) smoke(p[0] + (Math.random() - 0.5) * 60 * x.U, p[1] + (Math.random() - 0.5) * 40 * x.U, x.U, 1.6);
    if (P.mine(e.p)) A.haptic([220, 60, 160, 60, 260]); else A.haptic(90);
    if (q && q.e) { q.e.classList.remove('hurt'); void q.e.offsetWidth; q.e.classList.add('hurt'); setTimeout(() => q.e.classList.remove('hurt'), 500); }
    x.pop(e.p, 'Ein Strich', 'bad', 500);
  },
});
})(globalThis.HZ);
