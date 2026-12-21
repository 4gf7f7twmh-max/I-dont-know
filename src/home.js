(function (HZ) {
'use strict';

// Startraum: Backsteinwand mit Leuchtschrift, davor die Spielplakate zum Durchwischen.
const G = HZ.Gfx, Art = HZ.Art;
// Rubriken für die Reiter unter dem Schild
HZ.CATS = [['karten', 'Karten'], ['party', 'Party'], ['grips', 'Grips'], ['wuerfel', 'Würfel']];
const catOf = (id) => HZ.games[id].cat || 'karten';
let IDS = HZ.order.filter(id => catOf(id) === 'karten');
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const M = HZ.Home = { pos: 0, to: 0, mode: 'home', cat: 'karten', lock: false, text: '', names: {}, onpick() {}, onopen() {}, motes: 0 };

M.layout = function (mode) {
  if (mode) M.mode = mode;
  const W = G.W, H = G.H, s = HZ.Table.safe, port = H >= W * 0.95, lob = M.mode === 'lobby';
  const U = G.unit = port ? clamp(Math.min(W / 390, (H - s.t - s.b) / 760), 0.7, 1.7) : clamp(Math.min(W / 940, (H - s.t - s.b) / 560), 0.6, 1.7);
  M.port = port; M.U = U;
  M.cx = port ? W / 2 : W * 0.31;
  const signY = s.t + (port ? (lob ? 90 : 102) : lob ? 88 : 96) * U;
  const hor = port ? (lob ? s.t + 348 * U : Math.min(H * 0.615, s.t + 512 * U)) : H * 0.80;
  M.w = Math.min((port ? (lob ? 118 : 214) : lob ? 200 : 236) * U, (hor - signY - (lob ? 62 : 88) * U) / 1.43);
  M.hor = hor; M.signY = signY;
  M.signW = Math.min((port ? 368 : 430) * U, port ? W * 0.96 : W * 0.56) * (lob ? 0.92 : 1);
  G.setCam({ cx: M.cx, cy: H * 0.42, P: 1100 * U, tilt: 0, y0: H });
  G.signAt = [M.cx, signY, 1, hor];
  G.pool = [M.cx, hor - 60 * U, (port ? 300 : 420) * U, 330 * U];
  G.lamp.x = M.cx; G.lamp.y = -240 * U; G.lamp.z = 760 * U;
  G.mode = 'home';
  G.dirty = true;
  // Für die Oberfläche: Oberkante des Tresens
  document.documentElement.style.setProperty('--hor', hor + 'px');
  document.documentElement.style.setProperty('--signb', signY + 54 * U + 'px');
  document.documentElement.style.setProperty('--u', U);
};
M.sign = function (t) { if (M.text !== t) { M.text = t; G.sign(t); } };
Object.defineProperty(M, 'game', { get: () => IDS[clamp(Math.round(M.to), 0, IDS.length - 1)] });
// Zeigt ein Spiel, wechselt dafür bei Bedarf die Rubrik
M.show = function (id, jump) {
  const c = catOf(id), other = c !== M.cat || !IDS.includes(id);
  if (other) { M.cat = c; IDS = HZ.order.filter(x => catOf(x) === c); }
  const k = Math.max(0, IDS.indexOf(id));
  M.to = k;
  if (jump || other) M.pos = k;
  G.theme(id);
  M.oncat(M.cat);
};
M.oncat = () => {};
M.count = (c) => HZ.order.filter(x => catOf(x) === c).length;
// Plakate in Sichtweite malen, das nächste zuerst, höchstens eins je Bild
M.paint = function (all) {
  const want = IDS.map((id, k) => [id, Math.abs(k - M.pos)]).filter(x => x[1] < 3.6).sort((a, b) => a[1] - b[1]).map(x => x[0]).slice(0, 8);
  for (const id of want) if (G.posterCell(id) < 0) { G.paintPoster(id, M.names[id] || HZ.games[id].name, want); if (!all) return true; }
  return false;
};

let next = 5, seq = null;
M.blink = function (s) { seq = { t: 0, s: s || [[0, 0.25], [0.05, 1], [0.11, 0.35], [0.16, 1]] }; HZ.Audio.go('neon'); };
M.update = function (dt) {
  if (!M.press) M.pos += (M.to - M.pos) * (1 - Math.exp(-dt * 11));
  if (seq) { seq.t += dt; let v = 1; for (const [t, x] of seq.s) if (seq.t >= t) v = x; G.flick = v; if (seq.t > seq.s[seq.s.length - 1][0] + 0.02) { seq = null; G.flick = 1; } }
  next -= dt;
  if (next < 0) { next = 7 + Math.random() * 12; if (!G.lite) M.blink(); }
  M.paint();
  // Staub im Lampenlicht
  if (!G.lite && G.parts.length < 26 && Math.random() < dt * 5) G.emit({ x: M.cx + (Math.random() - 0.5) * 380 * M.U, y: M.hor - Math.random() * 330 * M.U, z: Math.random() * 160, vx: (Math.random() - 0.5) * 9, vy: -4 - Math.random() * 7, r: (0.7 + Math.random() * 1.3) * M.U, c: [1, 0.86, 0.62], a: 0.5, life: 5 + Math.random() * 4, kind: 3, m1: 0, fade: 'in' });
};
const E = {}, R = {};
M.draw = function () {
  const U = M.U, w = M.w, base = M.hor + 7 * U, lob = M.mode === 'lobby';
  G.neonSign(M.cx, M.signY + 6 * U, -60, M.signW * 1.13, 1);
  const list = IDS.map((_, k) => ({ k, d: k - M.pos })).filter(x => Math.abs(x.d) < (lob ? 1.7 : 3.3)).sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
  for (const { k, d } of list) {
    const s = Math.sign(d), a = Math.abs(d), n = Math.min(a, 1), far = Math.max(0, a - 1);
    const hide = lob && M.lock ? Math.max(0, 1 - a * 1.6) : lob ? clamp(1.55 - a, 0, 1) : clamp(3.2 - a, 0, 1);
    const cell = G.posterCell(IDS[k]);
    if (hide <= 0 || cell < 0) continue;
    Object.assign(E, { x: M.cx + s * (n * 0.74 + far * 0.36) * w, z: (-n * 0.85 - far * 0.34) * w, ty: -s * n * 0.80, tx: 0, p: 0, r: 0, f: 0, w, lit: 1, dim: Math.min(0.86, a * 0.46), a: hide });
    // Auf dem Tresen stehen: untere Kante liegt immer auf der Linie
    const kz = (G.cam.P - E.z) / G.cam.P, hh = w * 1.406;
    E.y = G.cam.cy + (base - 3 * U - (1 - 1 / kz) * -14 * U - G.cam.cy) * kz - hh / 2 - (k === Math.round(M.to) ? Math.sin(G.time * 1.3) * 0.9 * U : 0);
    if (k === Math.round(M.to)) E.ty += Math.sin(G.time * 0.7) * 0.045;
    Object.assign(R, E, { y: E.y + hh + 5 * U, flipY: true, a: 0.32 * hide * (1 - n * 0.4), a2: -0.13 });
    G.poster(R, cell);
    if (hide > 0.6) G.under(E, 0, 8 * U, 20 * U, 0.5 * hide);
    G.poster(E, cell);
  }
};
// ---------- Wischen ----------
M.down = function (x, y, id) { if (M.press) return; M.press = { id, x, y, p: M.pos, t: performance.now(), lx: x, v: 0 }; };
M.move = function (x, y, id) {
  const p = M.press;
  if (!p || p.id !== id || M.lock) return;
  p.v = p.v * 0.6 + (x - p.lx) * 0.4; p.lx = x;
  if (Math.abs(x - p.x) > 6) p.moved = true;
  M.pos = clamp(p.p - (x - p.x) / (M.w * 0.8), -0.35, IDS.length - 0.65);
  const k = clamp(Math.round(M.pos), 0, IDS.length - 1);
  if (k !== Math.round(M.to)) { M.to = k; G.theme(IDS[k]); HZ.Audio.go('tick'); HZ.Audio.haptic(6); M.onpick(IDS[k], true); }
};
M.up = function (x, y, id) {
  const p = M.press;
  if (!p || p.id !== id) return;
  M.press = null;
  if (!p.moved) {
    if (y < M.hor - M.w * 1.5 || y > M.hor + 14 * M.U) return;
    const dx = x - M.cx;
    if (Math.abs(dx) < M.w * 0.5) { M.onopen(M.game); return; }
    if (!M.lock) M.step(Math.sign(dx));
    return;
  }
  if (M.lock) return;
  let k = Math.round(M.pos);
  if (k === Math.round(p.p) && Math.abs(p.v) > 3.5) k -= Math.sign(p.v);
  k = clamp(k, 0, IDS.length - 1);
  M.to = k;
  G.theme(IDS[k]);
  M.onpick(IDS[k], false);
};
M.step = function (d) { if (M.lock) return; const k = clamp(Math.round(M.to) + d, 0, IDS.length - 1); if (k === M.to) return; M.to = k; G.theme(IDS[k]); HZ.Audio.go('deal'); M.onpick(IDS[k], false); };
void Art;
})(globalThis.HZ);
