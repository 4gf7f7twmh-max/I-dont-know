(function (HZ) {
'use strict';

// Zeichnungen als kurze Texte: Jeder Strich steckt Farbe, Breite und seine Punkte in wenige Zeichen.
// Das Blatt hat 512 mal 460 Punkte, egal wie groß der Bildschirm ist.
const AB = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_', NR = Object.fromEntries(AB.split('').map((c, i) => [c, i]));
const W = 512, H = 460;
const lim = (x, a, b) => Math.max(a, Math.min(b, x));
const Ink = HZ.Ink = { W, H };

// s: { c: Farbe 0..15, w: Breite 0..3, cont: setzt den letzten Strich fort, p: [x, y, x, y, …] }
Ink.enc = function (s) {
  const p = s.p;
  let x = Math.round(lim(p[0], 0, W)), y = Math.round(lim(p[1], 0, H));
  let t = AB[(s.c & 15) + (s.cont ? 16 : 0)] + AB[s.w & 3] + AB[x >> 6] + AB[x & 63] + AB[y >> 6] + AB[y & 63];
  for (let k = 2; k < p.length; k += 2) {
    const X = Math.round(lim(p[k], 0, W)), Y = Math.round(lim(p[k + 1], 0, H));
    while (x !== X || y !== Y) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(X - x), Math.abs(Y - y)) / 31)), dx = Math.round((X - x) / n), dy = Math.round((Y - y) / n); t += AB[dx + 31] + AB[dy + 31]; x += dx; y += dy; }
  }
  return t;
};
Ink.dec = function (t) {
  const a = NR[t[0]], p = [NR[t[2]] * 64 + NR[t[3]], NR[t[4]] * 64 + NR[t[5]]];
  let x = p[0], y = p[1];
  for (let k = 6; k + 1 < t.length; k += 2) { x += NR[t[k]] - 31; y += NR[t[k + 1]] - 31; p.push(x, y); }
  return { c: a & 15, w: NR[t[1]] & 3, cont: !!(a & 16), p };
};
Ink.ok = (t, max) => typeof t === 'string' && t.length >= 6 && t.length <= (max || 1200) && /^[\w-]+$/.test(t) && !(t.length & 1);
Ink.cont = (t) => !!(NR[t[0]] & 16);
// Aus Stücken ganze Striche machen
Ink.join = function (list) {
  const out = [];
  for (const t of list) { const s = Ink.dec(t), l = out[out.length - 1]; if (s.cont && l) for (let k = 2; k < s.p.length; k++) l.p.push(s.p[k]); else out.push(s); }
  return out;
};
// Punkte weglassen, die auf einer fast geraden Linie liegen
Ink.thin = function (p, tol) {
  const n = p.length / 2, keep = new Array(n).fill(false), st = [[0, n - 1]];
  if (n < 3) return p.slice();
  keep[0] = keep[n - 1] = true;
  while (st.length) {
    const [a, b] = st.pop();
    let m = 0, at = -1;
    const dx = p[b * 2] - p[a * 2], dy = p[b * 2 + 1] - p[a * 2 + 1], l = Math.hypot(dx, dy);
    for (let k = a + 1; k < b; k++) { const ex = p[k * 2] - p[a * 2], ey = p[k * 2 + 1] - p[a * 2 + 1], d = l < 1e-6 ? Math.hypot(ex, ey) : Math.abs(ex * dy - ey * dx) / l; if (d > m) { m = d; at = k; } }
    if (m > tol) { keep[at] = true; st.push([a, at], [at, b]); }
  }
  const out = [];
  for (let k = 0; k < n; k++) if (keep[k]) out.push(p[k * 2], p[k * 2 + 1]);
  return out;
};
// Kleiner Leser für Pfade: M, L, Q, C, Z und O x y rx ry (Ellipse)
Ink.flat = function (d) {
  const out = [], t = d.match(/[MLQCZO]|-?\d+(?:\.\d+)?/g);
  let k = 0, c = '', cur = null, x = 0, y = 0;
  const num = () => +t[k++], to = (a, b) => { x = a; y = b; cur.push(a, b); };
  while (k < t.length) {
    if (/[A-Z]/.test(t[k])) c = t[k++];
    if (c === 'M') { x = num(); y = num(); cur = [x, y]; out.push(cur); c = 'L'; } else if (c === 'L') to(num(), num());
    else if (c === 'Q') { const x0 = x, y0 = y, a = num(), b = num(), e = num(), f = num(); for (let i = 1; i <= 10; i++) { const s = i / 10, r = 1 - s; to(r * r * x0 + 2 * r * s * a + s * s * e, r * r * y0 + 2 * r * s * b + s * s * f); } } else if (c === 'C') { const x0 = x, y0 = y, a = num(), b = num(), e = num(), f = num(), g = num(), h = num(); for (let i = 1; i <= 14; i++) { const s = i / 14, r = 1 - s; to(r * r * r * x0 + 3 * r * r * s * a + 3 * r * s * s * e + s * s * s * g, r * r * r * y0 + 3 * r * r * s * b + 3 * r * s * s * f + s * s * s * h); } } else if (c === 'O') { const a = num(), b = num(), e = num(), f = num(); cur = []; out.push(cur); for (let i = 0; i <= 24; i++) { const w = -1.4 + i / 24 * Math.PI * 2.04; to(a + Math.cos(w) * e, b + Math.sin(w) * f); } } else if (c === 'Z') { cur.push(cur[0], cur[1]); } else k++;
  }
  return out;
};
// Fertige Kritzelei der Computer als Strichliste, jedes Mal ein bisschen anders gewackelt
Ink.doodle = function (d, seed) {
  const r = HZ.seeded(seed || 1), out = [], sx = 0.94 + r() * 0.1, sy = 0.94 + r() * 0.1, ox = (r() - 0.5) * 16, oy = (r() - 0.5) * 12, w1 = r() * 6, w2 = r() * 6;
  for (const [c, w, path] of d.s) for (const f of Ink.flat(path)) {
    const p = [];
    for (let k = 0; k < f.length; k += 2) { const x = f[k], y = f[k + 1]; p.push(256 + (x - 256) * sx + ox + Math.sin(y * 0.031 + w1) * 3.4 + (r() - 0.5) * 2, 230 + (y - 230) * sy + oy + Math.sin(x * 0.029 + w2) * 3.2 + (r() - 0.5) * 2); }
    out.push(Ink.enc({ c, w: Math.max(0, w - 1), p: Ink.thin(p, 1.2) }));
  }
  return out;
};
})(globalThis.HZ);
