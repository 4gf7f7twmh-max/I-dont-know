(function (HZ) {
'use strict';

// Reise nach Jerusalem: Hocker in 3D, die Figuren laufen im Kreis, dazu eine Polka
const { $, esc, stamp } = HZ.UI;
const P = HZ.Play, T = HZ.Table, A = HZ.Audio, G = HZ.Gfx, X = G.Thing, St = HZ.Stage;
const V = () => P.v, TAU = Math.PI * 2;
let layer = null, tok = new Map(), spin = 0, last = 0, halt = 0, lock = 0, sat = {}, tune = 0, beat = 0;
const COL = [[0.80, 0.16, 0.13], [0.16, 0.42, 0.74], [0.92, 0.66, 0.16], [0.20, 0.56, 0.32], [0.62, 0.28, 0.62]];

// ---------- Musik: Polka in C, läuft Runde für Runde schneller ----------
const N = { c3: 130.8, d3: 146.8, e3: 164.8, f3: 174.6, g3: 196, g2: 98, f2: 87.3, h3: 246.9, c4: 261.6, e4: 329.6, f4: 349.2, a3: 220, g4: 392, h4: 493.9, c5: 523.3, d5: 587.3, e5: 659.3, f5: 698.5, g5: 784, a5: 880 };
const MEL = 'g4 e5 e5 g4 e5 g5 e5 c5 d5 f5 f5 d5 e5 g5 e5 . a5 a5 f5 a5 g5 g5 e5 g5 f5 d5 h4 d5 c5 . c5 .'.split(' ');
const BAS = [['c3', 'e4'], ['c3', 'e4'], ['g2', 'f4'], ['c3', 'e4'], ['f2', 'a3'], ['c3', 'e4'], ['g2', 'f4'], ['c3', 'e4']];
function music(on) {
  clearInterval(tune); tune = 0;
  if (!on) return;
  const v = V(), ms = Math.max(104, 158 - v.round * 6);
  tune = setInterval(() => {
    const q = P.v;
    if (!q || q.g !== 'stuhl' || q.phase !== 'musik' || document.hidden) { if (!q || q.phase !== 'musik') music(false); return; }
    const k = beat++ % 32, b = BAS[k >> 2], n = MEL[k];
    if (n !== '.') A.note(N[n], ms / 1000 * 0.8);
    if (k % 4 === 0) A.note(N[b[0]], 0.16); else if (k % 4 === 2) { A.note(N[b[1]] / 1, 0.07); A.go('tick', 0.5); }
  }, ms);
}
// ---------- Maße ----------
function geo(L, n) {
  const U = L.U, r = (L.port ? Math.min(124, 74 + n * 7) : Math.min(150, 74 + n * 7)) * U, s = Math.min((L.port ? 58 : 48) * U, TAU * r / Math.max(4, n) * 0.40), [cu, cv] = G.toTable(L.cx, L.cy + (L.port ? 26 : 34) * U);
  return { r, s, cu, cv, at: (k, m) => { const a = k / m * TAU - Math.PI / 2; return [cu + Math.cos(a) * r, cv + Math.sin(a) * r]; } };
}
function build() {
  if (layer) return;
  layer = document.createElement('div');
  layer.id = 'jeru';
  $('stage').before(layer);
}
function token(v, i) {
  let e = tok.get(i);
  if (e) return e;
  e = document.createElement('div');
  e.className = 'tok' + (i === v.me ? ' ich' : '');
  e.innerHTML = `${St.face(v.seats[i].id)}<span>${esc(i === v.me ? 'Du' : HZ.App.name(v.seats[i].id))}</span>`;
  layer.appendChild(e);
  e._p = null;
  tok.set(i, e);
  return e;
}
function clear() { music(false); if (layer) layer.remove(); layer = null; tok = new Map(); sat = {}; spin = 0; lock = 0; }
const chairAt = (x, y) => {
  const v = V(), L = T.L, g = geo(L, v.st.length);
  let best = -1, d0 = 1e9;
  v.st.forEach((o, k) => { if (o >= 0 || sat[k] !== undefined) return; const [u, w] = g.at(k, v.st.length), s = G.fromTable(u, w, g.s * 0.9), d = Math.hypot(s[0] - x, s[1] - y); if (d < d0) { d0 = d; best = k; } });
  return best;
};

P.add('stuhl', {
  frei: true,
  must: () => { const v = V(); return v.phase === 'sitz' && v.me >= 0 && v.seats[v.me].ask && !v.st.includes(v.me); },
  turn: () => false,
  seat: (s, i) => { const v = V(), inn = v.alive.includes(i); return { out: s.gone || (!inn && v.phase !== 'sieg'), tg: s.pts ? `${s.pts} P.` : '', done: false, mark: v.champ === i ? 'star' : '' }; },
  sub: () => { const v = V(); return v.phase === 'sieg' ? '' : v.st.length === 1 ? 'Letzter Hocker' : `Noch ${v.st.length} Hocker`; },
  hint() {
    const v = V(), me = v.alive.includes(v.me);
    if (v.phase === 'musik') return !me ? 'Du bist raus. Feuer die anderen an.' : performance.now() < lock ? 'Gestolpert!' : 'Finger weg, solange die Musik spielt.';
    if (v.phase === 'sitz') return !me ? '' : v.st.includes(v.me) ? 'Du sitzt.' : 'Schnell, tipp auf einen freien Hocker!';
    return '';
  },
  btns: () => (V().phase === 'sieg' ? St.more(V()) : []),
  stage() {
    const v = V();
    if (v.phase === 'sieg') return v.champ < 0 ? '' : `<div class="stagehead" data-k="sg">${v.champ === v.me ? 'Du hast den letzten Hocker!' : `${esc(P.at(v.champ))} hat den letzten Hocker!`}</div>${St.who(v.seats[v.champ].id, 'big')}`;
    return '<div class="fang" data-grab="hocker" data-k="fang"></div>';
  },
  after() { const v = V(); build(); for (const [i, e] of tok) if (!v.alive.includes(i) && !v.raus.includes(i)) { e.remove(); tok.delete(i); } },
  deco(v, L, t) {
    build();
    const dt = Math.min(0.05, Math.max(0, t - last)), U = L.U, n = v.st.length, g = geo(L, n), l = v.phase === 'raus' ? v.alive.concat(v.raus) : v.alive, m = l.length;
    last = t;
    if (v.phase === 'sieg') { layer.style.opacity = 0; X.trophy(...G.toTable(L.cx, L.cy + 150 * U), 0, 90 * U, t); return; }
    layer.style.opacity = 1;
    if (v.phase === 'musik') spin += dt * (0.85 + v.round * 0.09);
    const order = l.slice().sort((a, b) => a - b);
    for (let k = 0; k < n; k++) {
      const [u, w] = g.at(k, n), hot = v.phase === 'sitz' && v.st[k] < 0 && sat[k] === undefined && v.alive.includes(v.me) && !v.st.includes(v.me);
      if (hot) G.decal(u, w, 0.7, g.s * (1.35 + 0.12 * Math.sin(t * 11)), [1, 0.82, 0.35], 0.5, 3, 0);
      X.hocker(u, w, g.s, COL[(k + v.round) % 5]);
    }
    order.forEach((i, k) => {
      const e = token(v, i), k0 = v.st.indexOf(i), out = v.phase === 'raus' && v.raus.includes(i);
      let u, w, h = 0;
      if (k0 >= 0) { [u, w] = g.at(k0, n); h = g.s * 1.12; } else { const a = k / m * TAU + spin, R = g.r + (L.port ? 50 : 58) * U; u = g.cu + Math.cos(a) * R; w = g.cv + Math.sin(a) * R * (L.port ? 1 : 0.86); if (v.phase === 'musik') h = Math.abs(Math.sin(t * 9 + k * 1.7)) * 9 * U; }
      const q = e._p || (e._p = [u, w, h]), f = 1 - Math.exp(-dt * (k0 >= 0 ? 15 : 12));
      q[0] += (u - q[0]) * f; q[1] += (w - q[1]) * f; q[2] += (h + (k0 >= 0 ? Math.hypot(u - q[0], w - q[1]) * 0.5 : 0) - q[2]) * f;
      const s = G.fromTable(q[0], q[1], q[2]);
      X.shade(q[0], q[1], 26 * U, 4, k0 >= 0 ? 0 : 0.5);
      e.style.transform = `translate(${s[0].toFixed(1)}px,${s[1].toFixed(1)}px)`;
      e.style.zIndex = Math.round(2000 - q[1]);
      e.classList.toggle('sitzt', k0 >= 0);
      e.classList.toggle('raus', out);
      e.classList.toggle('platt', i === v.me && performance.now() < lock);
    });
  },
  items: () => [],
  grab(art, x, y, name, el) {
    if (art !== 'down') return;
    const v = V(), now = performance.now(), r = el.getBoundingClientRect();
    if (v.me < 0 || !v.alive.includes(v.me) || now < lock) return;
    if (v.phase === 'musik') { lock = now + 1500; A.go('no'); A.haptic([40, 30, 40]); stamp('Zu früh!', { ms: 700, cls: 'soft' }); P.act({ type: 'stolper' }); setTimeout(P.redraw, 1520); return; }
    if (v.phase !== 'sitz' || v.st.includes(v.me)) return;
    const k = chairAt(x + r.left, y + r.top);
    if (k < 0) return;
    A.go('tap');
    P.act({ type: 'sitz', x: k, y: Math.round(now - halt) });
  },
  leave: clear,
}, {
  musik(e) { sat = {}; beat = 0; music(true); if (e.n === 2) stamp('Finale!', { ms: 1100, cls: 'soft', sound: 'sting' }); },
  halt() { halt = performance.now(); music(false); A.go('boom', 0.4); A.go('knock'); A.haptic(40); if (V().alive.includes(V().me)) stamp('Hinsetzen!', { ms: 620, color: '#ffd34d' }); },
  sitzt(e, x) { A.go('fist'); if (P.mine(e.p)) { A.go('turn'); A.haptic(30); } void x; },
  schubs(e, x) { A.go('patsch'); x.pop(e.to, 'Weggeschubst!', 'bad'); if (P.mine(e.to)) A.haptic([60, 30, 60]); if (P.mine(e.p)) A.go('turn'); },
  besetzt(e) { if (P.mine(e.p)) { A.go('no'); A.haptic(50); stamp('Besetzt!', { ms: 500, cls: 'soft', color: '#ff7a59' }); } },
  stolper(e, x) { x.pop(e.p, 'stolpert', 'bad'); if (!P.mine(e.p)) A.go('fist', 0.6); },
  raus(e, x) {
    const me = e.p.some(P.mine);
    A.go('lose', 0.6); A.go('crowd', 1, 0.2);
    if (!e.p.length) stamp('Keiner sitzt?', { ms: 1200, cls: 'soft' });
    else stamp(me ? 'Du stehst noch!' : `${St.list(e.p.slice(0, 2).map(P.nm))}\n${e.p.length > 1 ? 'sind' : 'ist'} raus`, { ms: 1400, cls: 'soft' });
    if (me) { A.haptic([120, 60, 120]); G.shake = 8; }
    for (const id of e.p) x.pop(id, 'Raus', 'bad');
  },
  sieg(e) { music(false); if (!e.p) return; stamp(P.mine(e.p) ? 'Gewonnen!' : `${P.nm(e.p)}\ngewinnt!`, { ms: 1600, sound: 'win' }); P.FX.confetti(130); if (P.mine(e.p)) A.haptic([40, 40, 40, 40, 160]); },
});
})(globalThis.HZ);
