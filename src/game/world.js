// Kollisionswelt aus gedrehten Quadern, Strahltests und ein Wegfeld für die KI.
import { clamp } from '../core/util.js';

const CELL = 3;
export class World {
  constructor() { this.boxes = []; this.grid = new Map(); this.floorY = 0; this.killY = -30; this.nav = null; this.id = 1; this.bounds = { x0: -30, z0: -30, x1: 30, z1: 30 }; this.noFloor = null; }
  // Quader: Mitte, halbe Kanten, Drehung. o: { bullets, walk, kind, low }
  add(cx, cy, cz, hx, hy, hz, yaw = 0, o = {}) {
    const b = Object.assign({ cx, cy, cz, hx, hy, hz, c: Math.cos(yaw), s: Math.sin(yaw), y0: cy - hy, y1: cy + hy, on: true, bullets: true, kind: 'wall', id: this.id++, stamp: 0 }, o);
    const ex = Math.abs(b.c) * hx + Math.abs(b.s) * hz, ez = Math.abs(b.s) * hx + Math.abs(b.c) * hz; b.ax0 = cx - ex; b.ax1 = cx + ex; b.az0 = cz - ez; b.az1 = cz + ez;
    this.boxes.push(b); for (let i = Math.floor(b.ax0 / CELL); i <= Math.floor(b.ax1 / CELL); i++) for (let j = Math.floor(b.az0 / CELL); j <= Math.floor(b.az1 / CELL); j++) { const k = i * 4099 + j; let l = this.grid.get(k); if (!l) this.grid.set(k, l = []); l.push(b); }
    return b;
  }
  query(x0, z0, x1, z1, out) {
    out.length = 0; const st = ++this.id;
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const l = this.grid.get(i * 4099 + j); if (l) for (const b of l) if (b.on && b.stamp !== st) { b.stamp = st; if (b.ax1 >= x0 && b.ax0 <= x1 && b.az1 >= z0 && b.az0 <= z1) out.push(b); } }
    return out;
  }
  hasFloor(x, z) { if (!this.noFloor) return true; for (const h of this.noFloor) if (x > h[0] && x < h[2] && z > h[1] && z < h[3]) return false; return true; }
  // Höchste begehbare Fläche unter den Füßen (mit Stufenhöhe).
  ground(x, z, y, step = 0.36, r = 0.12) {
    let g = this.hasFloor(x, z) ? this.floorY : -1e3; if (g > y + step) g = -1e3; const L = this.query(x - r, z - r, x + r, z + r, this._g || (this._g = []));
    for (const b of L) { if (b.y1 > y + step || b.y1 <= g || b.nowalk) continue; const dx = x - b.cx, dz = z - b.cz, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c; if (Math.abs(lx) < b.hx + r && Math.abs(lz) < b.hz + r) { let t = b.y1; if (b.ramp) t = b.y0 + (b.y1 - b.y0) * clamp((lz / b.hz + 1) / 2); if (t <= y + step && t > g) g = t; } }
    return g;
  }
  // Schiebt einen stehenden Zylinder aus allen Hindernissen.
  resolve(p, r, h, step = 0.36, over = 0) {
    let hit = null; const y0 = p.y + Math.max(step, over), y1 = p.y + h;
    for (let it = 0; it < 3; it++) {
      let any = false; const L = this.query(p.x - r, p.z - r, p.x + r, p.z + r, this._r || (this._r = []));
      for (const b of L) {
        if (b.y1 <= y0 || b.y0 >= y1 || b.ramp || b.ghost) continue; const dx = p.x - b.cx, dz = p.z - b.cz, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c, qx = clamp(lx, -b.hx, b.hx), qz = clamp(lz, -b.hz, b.hz);
        let nx = lx - qx, nz = lz - qz, d = Math.hypot(nx, nz); if (d >= r) continue; let px, pz;
        if (d > 1e-5) { const k = (r - d) / d; px = nx * k; pz = nz * k; } else { const ox = b.hx - Math.abs(lx), oz = b.hz - Math.abs(lz); if (ox < oz) { px = (lx < 0 ? -1 : 1) * (ox + r); pz = 0; } else { px = 0; pz = (lz < 0 ? -1 : 1) * (oz + r); } }
        p.x += px * b.c + pz * b.s; p.z += -px * b.s + pz * b.c; hit = b; any = true;
      }
      if (!any) break;
    }
    return hit;
  }
  // Kugel gegen Welt, für Trümmer und Ragdolls.
  pushSphere(p, r) {
    let hit = false; const L = this.query(p.x - r, p.z - r, p.x + r, p.z + r, this._s || (this._s = []));
    for (const b of L) {
      if (b.y1 <= p.y - r || b.y0 >= p.y + r || b.ghost) continue; if (b.ramp) { const g = this.ground(p.x, p.z, p.y + 0.5, 0.5); if (p.y < g + r) { p.y = g + r; hit = true; } continue; }
      const dx = p.x - b.cx, dy = p.y - b.cy, dz = p.z - b.cz, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c, qx = clamp(lx, -b.hx, b.hx), qy = clamp(dy, -b.hy, b.hy), qz = clamp(lz, -b.hz, b.hz);
      let nx = lx - qx, ny = dy - qy, nz = lz - qz, d = Math.hypot(nx, ny, nz); if (d >= r) continue; hit = true;
      if (d > 1e-5) { const k = (r - d) / d; nx *= k; ny *= k; nz *= k; } else { const ox = b.hx - Math.abs(lx), oy = b.hy - Math.abs(dy), oz = b.hz - Math.abs(lz); nx = ny = nz = 0; if (oy <= ox && oy <= oz) ny = (dy < 0 ? -1 : 1) * (oy + r); else if (ox < oz) nx = (lx < 0 ? -1 : 1) * (ox + r); else nz = (lz < 0 ? -1 : 1) * (oz + r); }
      p.x += nx * b.c + nz * b.s; p.y += ny; p.z += -nx * b.s + nz * b.c;
    }
    if (p.y < this.floorY + r && p.y > this.floorY - 1.2 && this.hasFloor(p.x, p.z)) { p.y = this.floorY + r; hit = true; }
    return hit;
  }
  // Strahltest. filter(b) === false überspringt.
  ray(ox, oy, oz, dx, dy, dz, max = 60, filter) {
    let best = max, hb = null, nx = 0, ny = 0, nz = 0; const seen = ++this.id; const test = (b) => {
      if (!b.on || b.stamp === seen) return; b.stamp = seen; if (filter ? filter(b) === false : !b.bullets) return; const px = ox - b.cx, py = oy - b.cy, pz = oz - b.cz, lx = px * b.c - pz * b.s, lz = px * b.s + pz * b.c, vx = dx * b.c - dz * b.s, vz = dx * b.s + dz * b.c; let t0 = 0, t1 = best, ax = -1, sg = 0;
      for (let a = 0; a < 3; a++) { const o = a === 0 ? lx : a === 1 ? py : lz, d = a === 0 ? vx : a === 1 ? dy : vz, h = a === 0 ? b.hx : a === 1 ? b.hy : b.hz; if (Math.abs(d) < 1e-7) { if (Math.abs(o) > h) return; continue; } let u = (-h - o) / d, v = (h - o) / d, s = -1; if (u > v) { const q = u; u = v; v = q; s = 1; } if (u > t0) { t0 = u; ax = a; sg = s; } if (v < t1) t1 = v; if (t0 > t1) return; }
      if (ax < 0) return; if (t0 < best) { best = t0; hb = b; const mx = ax === 0 ? sg : 0, mz = ax === 2 ? sg : 0; nx = mx * b.c + mz * b.s; nz = -mx * b.s + mz * b.c; ny = ax === 1 ? sg : 0; } };
    // Zellen entlang des Strahls
    const L = Math.hypot(dx, dz); if (L < 1e-5) { const l = this.grid.get(Math.floor(ox / CELL) * 4099 + Math.floor(oz / CELL)); if (l) l.forEach(test); } else { let i = Math.floor(ox / CELL), j = Math.floor(oz / CELL); const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1; let tx = Math.abs(dx) < 1e-7 ? 1e9 : ((i + (dx > 0 ? 1 : 0)) * CELL - ox) / dx, tz = Math.abs(dz) < 1e-7 ? 1e9 : ((j + (dz > 0 ? 1 : 0)) * CELL - oz) / dz; const ux = Math.abs(CELL / (dx || 1e-9)), uz = Math.abs(CELL / (dz || 1e-9)); let t = 0, n = 0; while (t <= best && n++ < 90) { const l = this.grid.get(i * 4099 + j); if (l) for (const b of l) test(b); if (tx < tz) { t = tx; tx += ux; i += si; } else { t = tz; tz += uz; j += sj; } } }
    if (dy < -1e-6) { const t = (this.floorY - oy) / dy; if (t > 0 && t < best && this.hasFloor(ox + dx * t, oz + dz * t)) { best = t; hb = { kind: 'floor', floor: true }; nx = 0; ny = 1; nz = 0; } }
    return hb ? { t: best, x: ox + dx * best, y: oy + dy * best, z: oz + dz * best, nx, ny, nz, box: hb } : null;
  }
  sees(ax, ay, az, bx, by, bz) { const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz) || 1; const h = this.ray(ax, ay, az, dx / l, dy / l, dz / l, l - 0.05, (b) => b.bullets && !b.low && b.kind !== 'glass'); return !h; }
  // ---- Wegfeld (Breitensuche vom Ziel aus) ----
  buildNav(cell = 0.5, r = 0.34) {
    const B = this.bounds, w = Math.ceil((B.x1 - B.x0) / cell), h = Math.ceil((B.z1 - B.z0) / cell), N = this.nav = { cell, w, h, x0: B.x0, z0: B.z0, block: new Uint8Array(w * h), fields: new Map() };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = B.x0 + (i + 0.5) * cell, z = B.z0 + (j + 0.5) * cell; let bl = !this.hasFloor(x, z) ? 1 : 0; if (!bl) for (const b of this.query(x - r, z - r, x + r, z + r, this._n || (this._n = []))) { if (b.y1 < this.floorY + 0.38 || b.y0 > this.floorY + 1.7 || b.ramp || b.ghost) continue; const dx = x - b.cx, dz = z - b.cz, lx = Math.abs(dx * b.c - dz * b.s), lz = Math.abs(dx * b.s + dz * b.c); if (lx < b.hx + r * 0.8 && lz < b.hz + r * 0.8) { bl = 1; break; } } N.block[j * w + i] = bl; }
    return N;
  }
  field(key, x, z, now) { // wird höchstens alle 0,3 s neu berechnet
    const N = this.nav; if (!N) return null; let F = N.fields.get(key); if (F && now - F.t < 0.3 && now >= F.t) return F; if (!F) N.fields.set(key, F = { d: new Uint16Array(N.w * N.h), q: new Int32Array(N.w * N.h) }); F.t = now + Math.random() * 0.05;
    const { d, q } = F, { w, h, block } = N; d.fill(65535); let ci = clamp(Math.floor((x - N.x0) / N.cell), 0, w - 1), cj = clamp(Math.floor((z - N.z0) / N.cell), 0, h - 1), a = 0, b = 0;
    if (block[cj * w + ci]) { let bd = 1e9, bi = ci, bj = cj; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const X = ci + i, Z = cj + j; if (X < 0 || Z < 0 || X >= w || Z >= h || block[Z * w + X]) continue; const e = i * i + j * j; if (e < bd) { bd = e; bi = X; bj = Z; } } ci = bi; cj = bj; }
    d[cj * w + ci] = 0; q[b++] = cj * w + ci; while (a < b) { const k = q[a++], i = k % w, j = (k / w) | 0, v = d[k] + 1; if (i > 0 && d[k - 1] > v && !block[k - 1]) { d[k - 1] = v; q[b++] = k - 1; } if (i < w - 1 && d[k + 1] > v && !block[k + 1]) { d[k + 1] = v; q[b++] = k + 1; } if (j > 0 && d[k - w] > v && !block[k - w]) { d[k - w] = v; q[b++] = k - w; } if (j < h - 1 && d[k + w] > v && !block[k + w]) { d[k + w] = v; q[b++] = k + w; } }
    return F;
  }
  // Richtung zum Ziel entlang des Feldes; null, wenn kein Weg.
  steer(F, x, z, out) {
    const N = this.nav; if (!N || !F) return null; const { w, h, block } = N, ci = clamp(Math.floor((x - N.x0) / N.cell), 0, w - 1), cj = clamp(Math.floor((z - N.z0) / N.cell), 0, h - 1); let bx = 0, bz = 0, b = F.d[cj * w + ci], f = false;
    if (block[cj * w + ci]) { let bd = 1e9; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const X = ci + i, Z = cj + j; if (X < 0 || Z < 0 || X >= w || Z >= h || F.d[Z * w + X] === 65535) continue; const ex = N.x0 + (X + 0.5) * N.cell - x, ez = N.z0 + (Z + 0.5) * N.cell - z, e = (ex * ex + ez * ez) * 12 + F.d[Z * w + X] * 0.5; if (e < bd) { bd = e; bx = ex; bz = ez; } } if (bd > 1e8) return null; const l = Math.hypot(bx, bz) || 1; return out.set(bx / l, 0, bz / l); } // in einer Ecke festgeklemmt: erst zur nächsten freien Zelle
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { if (!i && !j) continue; const X = ci + i, Z = cj + j; if (X < 0 || Z < 0 || X >= w || Z >= h) continue; const k = Z * w + X; if (F.d[k] === 65535 || F.d[k] >= b) continue; if (Math.abs(i) + Math.abs(j) > 1) { const mi = ci + Math.sign(i), mj = cj + Math.sign(j); if (block[mj * w + mi] || block[cj * w + mi] || block[mj * w + ci]) continue; } b = F.d[k]; bx = i; bz = j; f = true; }
    if (!f) return F.d[cj * w + ci] === 0 ? out.set(0, 0, 0) : null; const X = N.x0 + (ci + bx + 0.5) * N.cell - x, Z = N.z0 + (cj + bz + 0.5) * N.cell - z, l = Math.hypot(X, Z) || 1; return out.set(X / l, 0, Z / l);
  }
  free(x, z) { const N = this.nav; if (!N) return true; const i = Math.floor((x - N.x0) / N.cell), j = Math.floor((z - N.z0) / N.cell); return i >= 0 && j >= 0 && i < N.w && j < N.h && !N.block[j * N.w + i]; }
  reachable(F, x, z) { const N = this.nav; if (!N || !F) return true; const i = clamp(Math.floor((x - N.x0) / N.cell), 0, N.w - 1), j = clamp(Math.floor((z - N.z0) / N.cell), 0, N.h - 1); return F.d[j * N.w + i] !== 65535; }
}
