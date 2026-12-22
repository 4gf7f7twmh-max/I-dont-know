(function (HZ) {
'use strict';

// Würfelphysik: starre Körper mit Schwerkraft, Reibung und Stößen. Der Wurf wird im Voraus gerechnet und
// dann abgespielt. Welche Augen oben liegen, steht vorher fest: Nach der Rechnung werden die Würfel so
// beschriftet, dass die liegende Seite stimmt. Der Wurf selbst bleibt dadurch völlig echt.

const D = HZ.Dice = {};
const PI = Math.PI;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const qmul = (a, b) => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
const qn = (q) => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
const mat = (q) => HZ.Gfx.rot.quat(q);
const mv = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]];
// Oben liegende Seite: Achse und Vorzeichen der eigenen Achse, die am steilsten nach oben zeigt
const AX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const EYE = [3, 4, 1, 6, 2, 5];                 // Augen je Seite, wie im Schader
function topAxis(m) { let best = 0, b = -9; AX.forEach((a, k) => { const y = m[3] * a[0] + m[4] * a[1] + m[5] * a[2]; if (y > b) { b = y; best = k; } }); return best; }
// Drehung des Würfels in sich, die die Seite mit den Augen n auf die Achse k bringt
function relabel(n, k, spin) {
  const R = HZ.Gfx.rot, a = AX[EYE.indexOf(n)], b = AX[k];
  let m;
  const c = dot(a, b);
  if (c > 0.9) m = R.id(); else if (c < -0.9) { const x = Math.abs(a[0]) < 0.5 ? [1, 0, 0] : [0, 1, 0]; m = R.quat([0, x[0], x[1], x[2]]); } else { const x = cross(a, b); m = R.quat([Math.SQRT1_2, x[0] * Math.SQRT1_2, x[1] * Math.SQRT1_2, x[2] * Math.SQRT1_2]); }
  // noch eine Vierteldrehung um die obere Achse, damit nicht immer dieselben Seiten nach vorn zeigen
  const w = spin * PI / 4;
  return R.mul(R.quat([Math.cos(w), b[0] * Math.sin(w), b[1] * Math.sin(w), b[2] * Math.sin(w)]), m);
}

// o: { values, a (halbe Kante), from [u, v], to [u, v], seed, spread (Radius der Fläche) }
D.roll = function (o) {
  const rnd = HZ.seeded(o.seed || 1), n = o.values.length, a = o.a, r = 0.30 * a, in2 = a - r, g = 520 * a, dt = 1 / 300, I = 1 / (0.72 * a * a), mu = 0.42;
  const dx = o.to[0] - o.from[0], dy = o.to[1] - o.from[1], dist = Math.hypot(dx, dy) || 1, dir = [dx / dist, dy / dist], lim = o.spread || 9 * a;
  const P = o.values.map((_, k) => {
    const s = (k - (n - 1) / 2) * 2.7 * a, sp = Math.sqrt(dist * g * 0.10) * (0.9 + rnd() * 0.3);
    let q = qn([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]);
    return { p: [o.from[0] - dir[1] * s + (rnd() - 0.5) * a, (4.5 + rnd() * 3.5) * a, o.from[1] + dir[0] * s + (rnd() - 0.5) * a], v: [dir[0] * sp - dir[1] * s * (0.4 + rnd()), -sp * 0.10 + (rnd() - 0.4) * 8 * a, dir[1] * sp + dir[0] * s * (0.4 + rnd())], q, w: [(rnd() - 0.5) * 34 + dir[1] * 16, (rnd() - 0.5) * 22, (rnd() - 0.5) * 34 - dir[0] * 16], calm: 0 };
  });
  const corners = [];
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) corners.push([x * in2, y * in2, z * in2]);
  const frames = [], hits = [];
  let t = 0, last = -1;
  const hit = (k, v) => { if (v < 14 * a) return; if (t - last > 0.03) { hits.push([t, Math.min(1, v / (150 * a))]); last = t; } };
  for (let step = 0; step < 1000; step++) {
    if (step % 5 === 0) frames.push(P.map(d => [d.p[0], d.p[1], d.p[2], d.q[0], d.q[1], d.q[2], d.q[3]]));
    t += dt;
    const late = t > 1.7 ? (t - 1.7) * 9 : 0;
    for (const d of P) {
      d.v[1] -= g * dt;
      const m = mat(d.q);
      for (let it = 0; it < 2; it++) for (const c of corners) {
        const x = mv(m, c), y = d.p[1] + x[1] - r;
        if (y > 0) continue;
        const R = [x[0], x[1] - r, x[2]], vc = [d.v[0] + d.w[1] * R[2] - d.w[2] * R[1], d.v[1] + d.w[2] * R[0] - d.w[0] * R[2], d.v[2] + d.w[0] * R[1] - d.w[1] * R[0]];
        if (it === 0) d.p[1] -= y * 0.35;
        if (vc[1] >= 0) continue;
        const rn = [-R[2], 0, R[0]], k = 1 + I * (rn[0] * rn[0] + rn[2] * rn[2]), e = vc[1] < -26 * a ? 0.44 : 0, j = -(1 + e) * vc[1] / k;
        hit(0, -vc[1]);
        const vt = Math.hypot(vc[0], vc[2]);
        let jx = 0, jz = 0;
        if (vt > 1e-4) { const kt = 1 + I * (R[1] * R[1] + 0.5 * (R[0] * R[0] + R[2] * R[2])), jt = Math.min(mu * j, vt / kt); jx = -vc[0] / vt * jt; jz = -vc[2] / vt * jt; }
        d.v[0] += jx; d.v[1] += j; d.v[2] += jz;
        const T = cross(R, [jx, j, jz]);
        d.w[0] += T[0] * I; d.w[1] += T[1] * I; d.w[2] += T[2] * I;
      }
      // Rand der Wurffläche
      const ex = d.p[0] - o.to[0], ez = d.p[2] - o.to[1], er = Math.hypot(ex, ez);
      if (!o.box && er > lim && t > 0.12) { const nx = ex / er, nz = ez / er, vn = d.v[0] * nx + d.v[2] * nz; if (vn > 0) { d.v[0] -= 1.5 * vn * nx; d.v[2] -= 1.5 * vn * nz; hit(0, vn); } }
      const f = Math.exp(-dt * (0.35 + late)), fw = Math.exp(-dt * (0.55 + late));
      for (let k = 0; k < 3; k++) { if (k !== 1) d.v[k] *= f; d.w[k] *= fw; d.p[k] += d.v[k] * dt; }
      d.q = qn(qmul([1, d.w[0] * dt / 2, d.w[1] * dt / 2, d.w[2] * dt / 2], d.q));
    }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const A = P[i], B = P[j], d = [B.p[0] - A.p[0], B.p[1] - A.p[1], B.p[2] - A.p[2]], l = Math.hypot(d[0], d[1], d[2]) || 1, need = 2.62 * a;
      if (l >= need) continue;
      const u = d.map(x => x / l), vr = dot([B.v[0] - A.v[0], B.v[1] - A.v[1], B.v[2] - A.v[2]], u), push = (need - l) * 0.12;
      A.p[0] -= u[0] * push; A.p[2] -= u[2] * push; B.p[0] += u[0] * push; B.p[2] += u[2] * push;
      if (vr < 0) { const jj = -vr * 0.66; for (let k = 0; k < 3; k++) { A.v[k] -= u[k] * jj; B.v[k] += u[k] * jj; } hit(0, -vr); }
    }
    if (P.every(d => Math.hypot(...d.v) < 5 * a && Math.hypot(...d.w) < 1.2) && t > 0.35) break;
  }
  // Letzter Ruck: exakt flach hinlegen
  const end = P.map(d => {
    const m = mat(d.q), k = topAxis(m), up = mv(m, AX[k]), x = cross(up, [0, 1, 0]), s = Math.hypot(...x), w = Math.asin(Math.min(1, s)) / 2, q = s > 1e-5 ? qn(qmul([Math.cos(w), x[0] / s * Math.sin(w), x[1] / s * Math.sin(w), x[2] / s * Math.sin(w)], d.q)) : d.q;
    return { p: [d.p[0], a, d.p[2]], q, k };
  });
  // Würfel, die sich am Ende noch überlappen, auseinanderschieben
  if (!o.box) for (let it = 0; it < 30; it++) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const A = end[i].p, B = end[j].p, x = B[0] - A[0], z = B[2] - A[2], l = Math.hypot(x, z) || 1, m = 2.75 * a - l; if (m > 0) { A[0] -= x / l * m / 2; A[2] -= z / l * m / 2; B[0] += x / l * m / 2; B[2] += z / l * m / 2; } }
  // In die Fläche rücken: Der Weg wird so verschoben, dass die Mitte stimmt und nichts vom Tisch fällt.
  // Verteilt über die Strecke, die jeder Würfel rollt. Liegt er still, rutscht auch nichts nach.
  const box = o.box;
  if (box) {
    const c = [0, 0], goal = [];
    for (const e of end) { c[0] += e.p[0] / n; c[1] += e.p[2] / n; }
    for (const e of end) goal.push([o.to[0] + (e.p[0] - c[0]), o.to[1] + (e.p[2] - c[1])]);
    for (let it = 0; it < 40; it++) {
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const A = goal[i], B = goal[j], x = B[0] - A[0] || 0.01, z = B[1] - A[1], l = Math.hypot(x, z) || 1, m = 3.0 * a - l; if (m > 0) { A[0] -= x / l * m / 2; A[1] -= z / l * m / 2; B[0] += x / l * m / 2; B[1] += z / l * m / 2; } }
      for (const g2 of goal) for (const k of [0, 1]) g2[k] = Math.max(o.to[k] - box[k], Math.min(o.to[k] + box[k], g2[k]));
    }
    for (let i = 0; i < n; i++) {
      const off = [goal[i][0] - end[i].p[0], goal[i][1] - end[i].p[2]], len = [0];
      for (let f = 1; f < frames.length; f++) len[f] = len[f - 1] + Math.hypot(frames[f][i][0] - frames[f - 1][i][0], frames[f][i][2] - frames[f - 1][i][2]);
      const L = len[len.length - 1] || 1;
      frames.forEach((fr, f) => { fr[i][0] += off[0] * len[f] / L; fr[i][2] += off[1] * len[f] / L; });
      end[i].p[0] = goal[i][0]; end[i].p[2] = goal[i][1];
      P[i].p[0] += off[0]; P[i].p[2] += off[1];
    }
  }
  const N = 14;
  for (let f = 1; f <= N; f++) { const s = f / N, e = s * s * (3 - 2 * s); frames.push(P.map((d, i) => { let b = end[i].q; if (d.q[0] * b[0] + d.q[1] * b[1] + d.q[2] * b[2] + d.q[3] * b[3] < 0) b = b.map(x => -x); return [...d.p.map((x, k) => x + (end[i].p[k] - x) * e), ...qn(d.q.map((x, k) => x + (b[k] - x) * e))]; })); }
  const lab = o.values.map((v, i) => relabel(v, end[i].k, Math.floor(rnd() * 4)));
  const roll = { n, a, T: (frames.length - 1) / 60, hits, values: o.values.slice(), next: 0 };
  // Lage von Würfel i zur Zeit s (Sekunden)
  roll.at = function (i, s) {
    const x = Math.max(0, Math.min(frames.length - 1, s * 60)), k = Math.floor(x), f = x - k, A = frames[k][i], B = frames[Math.min(frames.length - 1, k + 1)][i], sg = A[3] * B[3] + A[4] * B[4] + A[5] * B[5] + A[6] * B[6] < 0 ? -1 : 1;
    const q = qn([3, 4, 5, 6].map(c => A[c] + (B[c] * sg - A[c]) * f));
    return { u: A[0] + (B[0] - A[0]) * f, h: A[1] + (B[1] - A[1]) * f, v: A[2] + (B[2] - A[2]) * f, r: HZ.Gfx.rot.mul(mat(q), lab[i]) };
  };
  return roll;
};
// Ruhender Würfel mit gewünschter Augenzahl oben
D.face = (n, turn) => HZ.Gfx.rot.mul(HZ.Gfx.rot.y(turn || 0), relabel(n, 2, 0));
// ---------- Auf dem Tisch ----------
// Wurf starten und Bild für Bild zeichnen, jeder Aufprall klackert im richtigen Moment
D.start = function (o) { const r = D.roll(o); r.t0 = performance.now(); return r; };
D.age = (r) => (performance.now() - r.t0) / 1000;
D.done = (r) => D.age(r) >= r.T;
// o: { col(i) → [Farbe, Punktfarbe], up(i) → Höhe, skip(i) }
D.draw = function (r, o) {
  o = o || {};
  const s = D.age(r), X = HZ.Gfx.Thing;
  for (; r.next < r.hits.length && r.hits[r.next][0] <= s; r.next++) if (s - r.hits[r.next][0] < 0.25) HZ.Audio.go('dice', 0.3 + 0.7 * r.hits[r.next][1]);
  for (let i = 0; i < r.n; i++) {
    if (o.skip && o.skip(i)) continue;
    const q = r.at(i, s), up = o.up ? o.up(i) : 0, c = o.col ? o.col(i) : null;
    D.shadow(q.u, q.v, q.h + up, r.a, 0);
    X.die(q.u, q.v, q.h + up, r.a, q.r, c && c[0], c && c[1]);
  }
  return s >= r.T;
};
// Becher. c: { u, v, h, tilt (nach hinten kippen), roll, turn }, s: Höhe
D.cup = function (c, s) {
  const R = HZ.Gfx.rot, X = HZ.Gfx.Thing, r = R.mul(R.x(c.tilt || 0), R.mul(R.z(c.roll || 0), R.y(c.turn || 0))), p = [0, 0, 0.46 * s], q = R.at(R.x(c.tilt || 0), p);
  const k = Math.min(1, Math.max(0, c.tilt || 0) * 4), h = (c.h || 0) + (p[1] - q[1]) * k, v = c.v + (p[2] - q[2]) * k;
  X.shade(c.u, c.v, s * 0.62, h, 0.7 / (1 + h / s * 1.4)); X.shade(c.u, c.v, s * 0.5, h, 0.55 / (1 + h / s * 3));
  X.cup(c.u, v, h, s, r);
};
// Schütteln: Becher tanzt über dem Tisch. t: Sekunden seit Beginn, T: Dauer
D.shake = function (c, t, T, U) {
  const k = t < T ? Math.min(1, t * 6) * Math.min(1, (T - t) * 9) : 0;
  return { u: c.u + Math.sin(t * 27) * 17 * U * k, v: c.v + Math.cos(t * 21) * 9 * U * k, h: (c.h || 0) + (26 + 16 * Math.abs(Math.sin(t * 24))) * U * k, tilt: 0, roll: Math.sin(t * 27 + 0.6) * 0.30 * k, turn: c.turn || 0 };
};
D.shadow = function (u, v, h, a, r) { HZ.Gfx.Thing.shade(u, v, a * (1.75 + h / a * 0.10), h, 0.72 / (1 + Math.max(0, h - a) / a * 0.16), r || 0); };
})(globalThis.HZ);
