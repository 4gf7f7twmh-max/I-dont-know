// Figuren-Fabrik: baut aus einer Beschreibung eine Karikatur mit Skelett, Gesicht, Kleidung und Atlas-Textur.
// Eine Figur ist genau ein Draw-Call. Körperteile lassen sich über Knochenskalierung abtrennen.
import * as THREE from '../../vendor/three.module.min.js';
import { TAU, PI, clamp, lerp, smooth, makeRng, noise } from '../core/util.js';
import { lit } from './light.js';

export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'uaL', 'faL', 'haL', 'uaR', 'faR', 'haR', 'thL', 'snL', 'ftL', 'thR', 'snR', 'ftR', 'browL', 'browR', 'lidL', 'lidR', 'eyeL', 'eyeR', 'jaw', 'mcL', 'mcR', 'tie1', 'tie2', 'fgL', 'fgR'];
export const B = Object.fromEntries(BONES.map((n, i) => [n, i]));
const PARENT = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', uaL: 'chest', faL: 'uaL', haL: 'faL', uaR: 'chest', faR: 'uaR', haR: 'faR', thL: 'hips', snL: 'thL', ftL: 'snL', thR: 'hips', snR: 'thR', ftR: 'snR', browL: 'head', browR: 'head', lidL: 'head', lidR: 'head', eyeL: 'head', eyeR: 'head', jaw: 'head', mcL: 'head', mcR: 'head', tie1: 'chest', tie2: 'tie1', fgL: 'haL', fgR: 'haR' };

// Atlas-Regionen in Pixeln (1024er Textur)
const RG = { torso: [0, 0, 512, 512], head: [512, 0, 512, 512], arm: [0, 512, 256, 512], leg: [256, 512, 256, 512], skin: [512, 512, 128, 128], shoe: [640, 512, 128, 128], tie: [512, 640, 128, 384], hair: [640, 640, 256, 384], cloth: [896, 640, 128, 384] };
const AT = 1024;
const uvR = (r, u, v) => [(r[0] + 1.5 + u * (r[2] - 3)) / AT, 1 - (r[1] + 1.5 + v * (r[3] - 3)) / AT];
export const SW = { white: 0, iris: 1, black: 2, teeth: 3, mouth: 4, lip: 5, brow: 6, gold: 7, silver: 8, shirt: 9, frame: 10, lens: 11, meat: 12, bone: 13, belt: 14, button: 15, skin: 16, skinD: 17, jacket: 18, jacketD: 19, tie: 20, a1: 21, a2: 22, a3: 23, paper: 24, rubber: 25, glow: 26, red: 27, hair: 28, hairD: 29, pants: 30, tongue: 31 };
const uvS = (k) => [(768 + (k % 8) * 32 + 16) / AT, 1 - (512 + Math.floor(k / 8) * 32 + 16) / AT];

const css = (c) => (typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : c);
const hex = (c) => (typeof c === 'number' ? c : parseInt(c.slice(1), 16));
export function shade(c, k) { // k<0 dunkler, k>0 heller
  c = hex(c); let r = c >> 16, g = (c >> 8) & 255, b = c & 255; const f = (x) => clamp(Math.round(k < 0 ? x * (1 + k) : x + (255 - x) * k), 0, 255);
  return '#' + ((f(r) << 16) | (f(g) << 8) | f(b)).toString(16).padStart(6, '0');
}

class MeshBuilder {
  constructor() { this.p = []; this.n = []; this.uv = []; this.m = []; this.si = []; this.sw = []; this.ix = []; }
  get count() { return this.p.length / 3; }
  vert(x, y, z, u, v, mat, w) {
    this.p.push(x, y, z); this.n.push(0, 1, 0); this.uv.push(u, v); this.m.push(mat[0], mat[1], mat[2] || 0);
    const s = w.slice().sort((a, b) => b[1] - a[1]).slice(0, 4); let t = 0; for (const q of s) t += q[1]; t = t || 1;
    for (let i = 0; i < 4; i++) { this.si.push(s[i] ? s[i][0] : 0); this.sw.push(s[i] ? s[i][1] / t : 0); }
    return this.count - 1;
  }
  tri(a, b, c) { this.ix.push(a, b, c); }
  // Glatte Normalen über doppelte Nahtpunkte hinweg.
  smooth(v0, i0) {
    const map = new Map(), acc = [], id = new Int32Array(this.count - v0), P = this.p;
    for (let i = v0; i < this.count; i++) { const k = Math.round(P[i * 3] * 5e3) + '_' + Math.round(P[i * 3 + 1] * 5e3) + '_' + Math.round(P[i * 3 + 2] * 5e3); let q = map.get(k); if (q === undefined) { q = acc.length; acc.push([0, 0, 0]); map.set(k, q); } id[i - v0] = q; }
    for (let i = i0; i < this.ix.length; i += 3) {
      const a = this.ix[i], b = this.ix[i + 1], c = this.ix[i + 2];
      const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const q of [a, b, c]) { const t = acc[id[q - v0]]; t[0] += x; t[1] += y; t[2] += z; }
    }
    for (let i = v0; i < this.count; i++) { const t = acc[id[i - v0]], l = Math.hypot(t[0], t[1], t[2]) || 1; this.n[i * 3] = t[0] / l; this.n[i * 3 + 1] = t[1] / l; this.n[i * 3 + 2] = t[2] / l; }
  }
  // Schlauch aus Ringen von oben nach unten. ring: {y,x,z,rx,rz,n,w,v}
  loft(rings, { seg = 18, reg, uv, mat = [0.8, 0], capTop, capBot, xf, u0 = 0, u1 = 1 } = {}) {
    const v0 = this.count, i0 = this.ix.length; let L = 0; const len = [0];
    for (let i = 1; i < rings.length; i++) { const a = rings[i - 1], b = rings[i]; L += Math.hypot(a.y - b.y, (a.x || 0) - (b.x || 0), (a.z || 0) - (b.z || 0), (a.rx - b.rx) * 0.5) + 1e-5; len.push(L); }
    const P = new THREE.Vector3();
    rings.forEach((r, i) => {
      const e = 2 / (r.n || 2), v = r.v !== undefined ? r.v : len[i] / L;
      for (let j = 0; j <= seg; j++) {
        const u = j / seg, a = (u0 + u * (u1 - u0)) * TAU, s = -Math.sin(a), c = -Math.cos(a);
        const x = (r.x || 0) + r.rx * Math.sign(s) * Math.pow(Math.abs(s), e), z = (r.z || 0) + r.rz * Math.sign(c) * Math.pow(Math.abs(c), e);
        P.set(x, r.y, z); if (r.f) r.f(P, u, a); if (xf) P.applyMatrix4(xf);
        const q = uv !== undefined ? uvS(uv) : uvR(reg, u, v);
        this.vert(P.x, P.y, P.z, q[0], q[1], r.mat || mat, typeof r.w === 'function' ? r.w(P) : r.w);
      }
    });
    const n = seg + 1;
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++) { const a = v0 + i * n + j, b = a + n, c = b + 1, d = a + 1; this.tri(a, b, c); this.tri(a, c, d); }
    const cap = (i, flip) => { const r = rings[i]; P.set(r.x || 0, r.y, r.z || 0); if (xf) P.applyMatrix4(xf); const q = uv !== undefined ? uvS(uv) : uvR(reg, 0.5, r.v !== undefined ? r.v : len[i] / L); const m = this.vert(P.x, P.y, P.z, q[0], q[1], mat, typeof r.w === 'function' ? r.w(P) : r.w); for (let j = 0; j < seg; j++) { const a = v0 + i * n + j; flip ? this.tri(m, a + 1, a) : this.tri(m, a, a + 1); } };
    if (capTop) cap(0, false); if (capBot) cap(rings.length - 1, true);
    this.smooth(v0, i0); return v0;
  }
  // Fertige Three-Geometrie an einen Knochen hängen.
  geo(g, mtx, bone, sw, mat = [0.7, 0], opt = {}) {
    if (g.index === null && opt.flat) { /* flache Normalen bleiben */ }
    const v0 = this.count, p = g.attributes.position, nn = g.attributes.normal, t = g.attributes.uv, P = new THREE.Vector3(), N = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(mtx);
    const w = Array.isArray(bone) ? bone : [[bone, 1]], q = opt.reg ? null : uvS(sw);
    for (let i = 0; i < p.count; i++) {
      P.fromBufferAttribute(p, i).applyMatrix4(mtx); if (opt.f) opt.f(P); N.fromBufferAttribute(nn, i).applyMatrix3(nm).normalize();
      const uv = q || uvR(opt.reg, t.getX(i), 1 - t.getY(i));
      this.vert(P.x, P.y, P.z, uv[0], uv[1], mat, typeof bone === 'function' ? bone(P) : w);
      const k = (this.count - 1) * 3; this.n[k] = N.x; this.n[k + 1] = N.y; this.n[k + 2] = N.z;
    }
    const flip = mtx.determinant() < 0, I = g.index;
    const cnt = I ? I.count : p.count;
    for (let i = 0; i < cnt; i += 3) { const a = v0 + (I ? I.getX(i) : i), b = v0 + (I ? I.getX(i + 1) : i + 1), c = v0 + (I ? I.getX(i + 2) : i + 2); flip ? this.tri(a, c, b) : this.tri(a, b, c); }
    g.dispose();
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.m, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.ix); g.computeBoundingSphere(); g.boundingSphere.radius = 2.4; g.boundingSphere.center.set(0, 1, 0); g.computeBoundingBox(); return g;
  }
}

const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
const sph = (a = 12, b = 9) => new THREE.SphereGeometry(1, a, b);
const cyl = (rt, rb, h, s = 12) => new THREE.CylinderGeometry(rt, rb, h, s);
export function rbox(w, h, d, r = 0.01, s = 2) { // Quader mit gerundeten Kanten
  const g = new THREE.BoxGeometry(1, 1, 1, s * 2 + 1, s * 2 + 1, s * 2 + 1), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), c = new THREE.Vector3(), N = s * 2 + 1;
  r = Math.min(r, w / 2, h / 2, d / 2); const H = [w / 2 - r, h / 2 - r, d / 2 - r];
  const map = (t, half) => { const i = Math.round((t + 0.5) * N); if (i <= s) return -half - r * Math.cos((i / s) * PI / 2) * 1; return half + r * Math.sin(((i - s - 1) / s) * PI / 2); };
  for (let i = 0; i < p.count; i++) {
    v.set(map(p.getX(i), H[0]), map(p.getY(i), H[1]), map(p.getZ(i), H[2])); c.set(clamp(v.x, -H[0], H[0]), clamp(v.y, -H[1], H[1]), clamp(v.z, -H[2], H[2]));
    v.sub(c); if (v.lengthSq() < 1e-12) v.fromBufferAttribute(n, i); v.normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r).add(c); p.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

export const DEFAULT = {
  h: 1, girth: 1, belly: 0.1, chest: 0.1, sh: 1, hip: 1, arm: 1, leg: 1, headS: 1.12, neck: 1, hunch: 0, fem: false, legLen: 1,
  skin: 0xe2a582, eye: 0x4b6b57, seed: 1,
  head: { w: 1, h: 1, d: 1, jaw: 0.18, chin: 0.25, cheek: 0.2, brow: 0.3, jowl: 0, fore: 0 },
  nose: { w: 1, h: 1, d: 1, hook: 0, tip: 1 }, ear: 1, eyeS: 1, eyeGap: 1, lid: 0.35, lash: false,
  brow: { w: 1, t: 1, c: null, tilt: 0 }, mouth: { w: 1, lip: 0.4, c: null }, stubble: 0, blush: 0.25, wrinkle: 0,
  hair: 'slick', hairC: 0x2a1c14, beard: null, glasses: null, hat: null,
  outfit: 'suit', jacket: 0x2b3348, pants: null, shirt: 0xf2efe6, tie: 0xa3161c, stripe: 0, tieP: 'stripe', shoe: 0x1b1310, lapel: null, vest: null, pocket: 0xf2efe6, acc: [],
};
function merge(a, b) { const o = Object.assign({}, a); for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object' ? Object.assign({}, a[k], b[k]) : b[k]; return o; }

// ---- Kopfform --------------------------------------------------------------
function headFn(c) {
  const h = c.head, R = [0.122 * h.w, 0.166 * h.h, 0.142 * h.d], st = [];
  const add = (x, y, z, r, dx, dy, dz) => st.push([x, y, z, r, dx, dy, dz]);
  for (const s of [-1, 1]) {
    add(s * 0.40, 0.06, 0.84, 0.27, 0, 0, -0.12); add(s * 0.34, 0.31, 0.88, 0.24, 0, 0, 0.09 * h.brow);
    add(s * 0.62, -0.16, 0.64, 0.3, s * 0.13 * h.cheek, 0.02, 0.10 * h.cheek); add(s * 0.98, 0.32, 0.25, 0.4, -s * 0.05, 0, 0);
    add(s * 0.70, -0.72, 0.35, 0.36, s * 0.26 * h.jowl, -0.12 * h.jowl, 0.12 * h.jowl);
  }
  add(0, -0.92, 0.55, 0.32, 0, -0.10 * h.chin, 0.38 * h.chin); add(0, -0.46, 0.9, 0.3, 0, 0, 0.05); add(0, 0.62, 0.7, 0.5, 0, 0.04 * h.fore, 0.16 * h.fore); add(0, -1, 0.1, 0.55, 0, -0.18 * h.jowl, 0.1 * h.jowl);
  const v = new THREE.Vector3();
  return (dx, dy, dz, out) => {
    let x = dx, y = dy, z = dz; const t = clamp(-y); const jw = 1 - h.jaw * smooth(0.1, 0.95, t);
    x *= jw; z *= 1 - 0.10 * smooth(0.3, 1, t) * (z < 0 ? 2.6 : 0.4); const X = x, Y = y, Z = z;
    for (const s of st) { const a = X - s[0], b = Y - s[1], q = Z - s[2], g = Math.exp(-(a * a + b * b + q * q) / (s[3] * s[3])); x += s[4] * g; y += s[5] * g; z += s[6] * g; }
    return (out || v).set(x * R[0], y * R[1], z * R[2]);
  };
}
// Oberfläche des Gesichts an (x,y) in Metern relativ zur Kopfmitte: liefert z.
function faceZ(fn, c, x, y) { let lo = -0.5, hi = 0.5, az = x / (0.122 * c.head.w), ay = y / (0.166 * c.head.h); const v = new THREE.Vector3(); let bz = 0.12; for (let i = 0; i < 14; i++) { const zz = Math.sqrt(Math.max(0.02, 1 - az * az - ay * ay)); const l = Math.hypot(az, ay, zz); fn(az / l, ay / l, zz / l, v); az += (x - v.x) / (0.122 * c.head.w) * 0.8; ay += (y - v.y) / (0.166 * c.head.h) * 0.8; bz = v.z; } return bz; }

// ---- Frisuren: Dicke der Haarschale je Richtung (negativ = unter der Haut) --
function hairFn(c) {
  const N = noise.n2, st = c.hair; const line = (y, z, a) => { // Haaransatz: vorn hoch, hinten tief
    const f = clamp((z + 0.35) / 1.2); return lerp(-0.62, 0.52, smooth(0.02, 0.72, f)) + (a || 0) + (z > 0.3 ? 0.10 * Math.exp(-(((Math.abs(X0) - 0.46) / 0.17) ** 2)) - 0.07 * Math.exp(-((X0 / 0.16) ** 2)) + 0.03 * N(X0 * 7, 4.2) : 0); };
  let X0 = 0; const az = (x, z) => Math.atan2(Math.abs(x), z), side = (x, y, z, lim) => Math.max(smooth(lim - 0.12, lim + 0.12, az(x, z)) * smooth(-0.995, -0.94, y), 0);
  const ear = (x, y, z) => smooth(0.16, 0.30, Math.hypot(y + 0.02, z + 0.05)); // Ohren frei lassen
  const m = (y, l, s = 0.12) => smooth(l - s, l + s, y);
  const F = {
    bald: () => -1, buzz: (x, y, z) => lerp(-0.6, 0.05, m(y, line(y, z))),
    slick: (x, y, z) => lerp(-0.8, 0.13 + 0.07 * smooth(0.2, 1, y) - 0.04 * Math.abs(N(x * 9, z * 1.5)), m(y, line(y, z))) * (ear(x, y, z) > 0.5 || y > 0.2 ? 1 : 0.4),
    side: (x, y, z) => lerp(-0.8, 0.16 + 0.10 * smooth(-0.3, 0.6, x) * smooth(0.2, 0.9, y) + 0.05 * N(x * 6, z * 4), m(y, line(y, z, -0.06 * x))),
    quiff: (x, y, z) => lerp(-0.8, 0.15 + 0.62 * Math.exp(-((x * x) / 0.35 + (y - 0.72) ** 2 / 0.16 + (z - 0.55) ** 2 / 0.16)) + 0.05 * N(x * 8, y * 6), m(y, line(y, z, 0.02))),
    ring: (x, y, z) => lerp(-0.8, 0.12 + 0.05 * N(z * 8, y * 8), m(y, line(y, z)) * (1 - smooth(0.36, 0.52, y)) * (1 - smooth(0.42, 0.66, z))),
    comb: (x, y, z) => { const k = m(y, line(y, z)) * (1 - smooth(0.36, 0.52, y)) * (1 - smooth(0.42, 0.66, z)); const s = y > 0.4 && Math.sin(z * 34) > -0.2 && z > -0.5 && z < 0.55 ? 0.045 : -0.8; return Math.max(lerp(-0.8, 0.12, k), s); },
    curly: (x, y, z) => lerp(-0.8, 0.30 + 0.17 * Math.sin(x * 16 + N(y * 5, z * 5) * 4) * Math.sin(y * 17 + 1) * Math.sin(z * 15 + 2), m(y, line(y, z, 0.02))),
    perm: (x, y, z) => lerp(-0.8, 0.42 + 0.15 * Math.sin(x * 13 + y * 3) * Math.sin(y * 14) * Math.sin(z * 13 + 1), m(y, line(y, z, 0.0), 0.16)),
    bob: (x, y, z) => { const top = m(y, 0.40 + 0.10 * Math.sin(x * 4 + 0.6) + 0.04 * N(x * 14, 1), 0.07), sd = side(x, y, z, 0.86 + 0.25 * clamp(-y)) * smooth(0.55, 0.35, y); return lerp(-0.8, 0.24 + 0.22 * sd * smooth(0.5, -0.5, y) + 0.05 * smooth(0.4, 0.9, y), Math.max(top, sd)); },
    long: (x, y, z) => { const part = Math.abs(x + 0.18), top = m(y, 0.66 - 0.42 * smooth(0.05, 0.75, part), 0.07), sd = side(x, y, z, 0.92 + 0.35 * clamp(-y)) * smooth(0.55, 0.3, y); return lerp(-0.8, 0.22 + 0.16 * smooth(0.2, -0.8, y) + 0.06 * N(x * 6, y * 3) - 0.06 * Math.exp(-((part / 0.05) ** 2)) * smooth(0.5, 0.8, y), Math.max(top, sd)); },
    mullet: (x, y, z) => { const back = smooth(0.1, -0.5, z); return lerp(-0.8, 0.17 + 0.42 * back * smooth(0.1, -0.7, y) + 0.12 * smooth(0.5, 1, y) + 0.04 * N(x * 9, y * 5), m(y, line(y, z) - 0.55 * back)); },
    wild: (x, y, z) => lerp(-0.8, 0.42 + 0.5 * Math.max(0, N(x * 5.3 + 3, y * 5.1 + z * 4.7)) + 0.22 * Math.abs(N(x * 11, z * 11)), m(y, line(y, z, 0.12)) * (1 - 0.55 * smooth(0.75, 1, y))),
    bun: (x, y, z) => lerp(-0.8, 0.10 + 0.03 * N(x * 12, z * 2), m(y, line(y, z, -0.02))),
    scarf: (x, y, z) => lerp(-0.8, 0.17 + 0.03 * N(x * 5, y * 5), smooth(0.80, 0.70, z - 0.10 * Math.abs(y)) * (y < -0.95 ? 0.2 : 1)),
    spiky: (x, y, z) => lerp(-0.8, 0.12 + 0.42 * Math.pow(Math.abs(Math.sin(x * 9 + 0.6) * Math.sin(z * 9)), 1.4) * smooth(0.2, 0.7, y), m(y, line(y, z))),
  };
  const f = F[st] || F.slick; return (x, y, z) => { X0 = x; return f(x, y, z); };
}
const beardFn = { full: (x, y, z) => lerp(-0.6, 0.15 + 0.06 * noise.n2(x * 12, y * 12), smooth(-0.22, -0.42, y - 0.25 * Math.abs(x)) * smooth(-0.1, 0.25, z)), goat: (x, y, z) => lerp(-0.6, 0.2, smooth(-0.62, -0.74, y) * smooth(0.36, 0.2, Math.abs(x)) * smooth(0.2, 0.4, z)), side: (x, y, z) => lerp(-0.6, 0.12, smooth(0.62, 0.8, Math.abs(x)) * smooth(0.4, 0.2, y) * smooth(-0.8, -0.6, y) * smooth(-0.1, 0.1, z)) };

// ---- Geometrie -------------------------------------------------------------
function buildGeometry(c) {
  const mb = new MeshBuilder(), g = c.girth, J = {};
  const suit = c.outfit === 'suit' || c.outfit === 'coat', skirt = c.outfit === 'skirt' || c.outfit === 'dress';
  const LL = c.legLen, hipY = 0.90 * LL, dy = hipY - 0.90, sx = 0.198 * c.sh, hx = 0.092 * (0.6 + 0.4 * c.hip) * (0.7 + 0.3 * g);
  const hs = c.headS, headY = 1.535 + dy + 0.03 * (c.neck - 1), HC = [0, headY + 0.150 * hs * c.head.h, 0.022 + 0.01 * hs];
  J.hips = [0, hipY, 0]; J.spine = [0, 1.02 + dy, 0]; J.chest = [0, 1.20 + dy, 0]; J.neck = [0, 1.455 + dy, -0.008]; J.head = [0, headY, 0.0];
  J.uaL = [sx, 1.395 + dy, 0]; J.faL = [sx + 0.012, 1.125 + dy, 0]; J.haL = [sx + 0.012, 0.872 + dy, 0]; J.fgL = [sx + 0.012, 0.795 + dy, 0.004];
  J.uaR = [-sx, 1.395 + dy, 0]; J.faR = [-sx - 0.012, 1.125 + dy, 0]; J.haR = [-sx - 0.012, 0.872 + dy, 0]; J.fgR = [-sx - 0.012, 0.795 + dy, 0.004];
  const kY = 0.475 * LL, aY = 0.088;
  J.thL = [hx, 0.875 * LL, 0]; J.snL = [hx, kY, 0.004]; J.ftL = [hx, aY, -0.004]; J.thR = [-hx, 0.875 * LL, 0]; J.snR = [-hx, kY, 0.004]; J.ftR = [-hx, aY, -0.004];
  const mix2 = (y, a, b, y0, y1) => { const t = smooth(y0, y1, y); return [[a, 1 - t], [b, t]]; };
  // --- Rumpf
  const belly = c.belly, bust = c.fem ? 0.5 + c.chest : c.chest, clothM = [0.82, 0];
  const bl = (y) => Math.exp(-(((y - dy - 1.03) / 0.13) ** 2)) * belly;
  const TR = (y, rx, rz, n = 2.35, z = 0, extra) => { const b = bl(y), ch = Math.exp(-(((y - dy - 1.26) / 0.075) ** 2)) * bust; return Object.assign({ y, rx: rx * g * (1 + b * 0.30) * (y - dy > 1.15 ? lerp(1, c.sh, smooth(1.15, 1.36, y - dy)) : lerp(c.hip, 1, smooth(0.86, 1.12, y - dy))), rz: (rz + b * 0.10 + ch * 0.022) * lerp(g, 1, 0.25), z: z + b * 0.085 + ch * 0.022, n }, extra); };
  const torsoW = (p) => { const y = p.y - dy; if (y > 1.32) return [[B.chest, 1]]; if (y > 1.08) return mix2(y, B.spine, B.chest, 1.10, 1.30); if (y > 0.90) return mix2(y, B.hips, B.spine, 0.93, 1.09); const k = 0.42 * smooth(0.90, 0.74, y), l = smooth(-0.09, 0.09, p.x); return [[B.hips, 1 - k], [B.thL, k * l], [B.thR, k * (1 - l)]]; };
  const fw = c.fem ? 0.86 : 1, hem = c.outfit === 'coat' ? 0.52 : suit || c.outfit === 'cardigan' ? 0.755 : 0.86;
  const rings = [TR(1.482 + dy, 0.060, 0.058, 2, -0.004), TR(1.469 + dy, 0.096, 0.074, 2.1, -0.004), TR(1.453 + dy, 0.146, 0.088, 2.2), TR(1.432 + dy, 0.189, 0.100), TR(1.402 + dy, 0.209, 0.111), TR(1.36 + dy, 0.213 * (c.fem ? 0.96 : 1), 0.121), TR(1.31 + dy, 0.210 * (c.fem ? 0.92 : 1), 0.128, 2.45), TR(1.24 + dy, 0.204 * (c.fem ? 0.9 : 1), 0.131, 2.45), TR(1.17 + dy, 0.193 * fw, 0.127), TR(1.10 + dy, 0.182 * fw * (c.fem ? 0.93 : 1), 0.121), TR(1.03 + dy, 0.178 * fw * (c.fem ? 0.96 : 1), 0.121), TR(0.96 + dy, 0.184 * (c.fem ? 0.98 : 1), 0.128), TR(0.90 + dy, 0.193, 0.134)];
  if (hem < 0.86) { rings.push(TR(0.83 + dy, 0.204, 0.140)); if (hem < 0.7) { rings.push(TR(0.70 + dy, 0.214, 0.150), TR(0.60 + dy, 0.222, 0.156)); } rings.push(TR(hem + dy, hem < 0.7 ? 0.228 : 0.212, hem < 0.7 ? 0.16 : 0.147)); } else rings.push(TR(0.862 + dy, 0.196, 0.137));
  for (const r of rings) { r.w = torsoW; r.v = clamp((1.482 + dy - r.y) / (1.482 - 0.755)); }
  mb.loft(rings, { seg: 26, reg: RG.torso, mat: clothM });
  const last = rings[rings.length - 1]; mb.loft([Object.assign({}, last, { y: last.y + 0.001 }), Object.assign({}, last, { y: last.y + 0.05, rx: last.rx * 0.9, rz: last.rz * 0.9 }), Object.assign({}, last, { y: last.y + 0.06, rx: 0.01, rz: 0.01 })].map((r) => Object.assign(r, { w: torsoW })), { seg: 26, uv: SW.jacketD, mat: [0.95, 0] });
  const surf = (a, y, off = 0) => { // Punkt auf der Rumpfoberfläche; a: 0 = vorn, + = linke Körperseite
    let i = 0; while (i < rings.length - 2 && rings[i + 1].y > y) i++; const A = rings[i], C = rings[i + 1], t = clamp((A.y - y) / (A.y - C.y)); const rx = lerp(A.rx, C.rx, t), rz = lerp(A.rz, C.rz, t), z = lerp(A.z, C.z, t), e = 2 / lerp(A.n, C.n, t), s = Math.sin(a), k = Math.cos(a);
    return new THREE.Vector3(Math.sign(s) * Math.pow(Math.abs(s), e) * (rx + off), y, z + Math.sign(k) * Math.pow(Math.abs(k), e) * (rz + off)); };
  const strip = (pts, sw, mat, wf, reg) => { // Band aus Punktpaaren
    const v0 = mb.count, i0 = mb.ix.length; pts.forEach((p, i) => p.forEach((q, k) => { const uv = reg ? uvR(reg, k / (p.length - 1), i / (pts.length - 1)) : uvS(sw); mb.vert(q.x, q.y, q.z, uv[0], uv[1], mat, wf(q)); }));
    const n = pts[0].length; for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = v0 + i * n + j; mb.tri(a, a + n, a + n + 1); mb.tri(a, a + n + 1, a + 1); } mb.smooth(v0, i0); };
  // --- Revers, Kragen, Krawatte
  if (suit || c.outfit === 'skirt') {
    for (const s of [-1, 1]) { const P = []; for (let i = 0; i <= 8; i++) { const t = i / 8, y = lerp(1.458, 1.085, t) + dy; const inn = lerp(0.36, 0.045, Math.pow(t, 0.9)), wd = 0.40 * Math.sin(Math.min(1, t * 1.6 + 0.22) * PI * 0.62) * (1 - t * 0.72) + 0.01, notch = i === 3 ? 0.10 : 0; const a = inn * s, b = (inn + wd - notch) * s, o = 0.010 * (1 - t * 0.5); const p0 = surf(a, y, 0.003), p1 = surf((a + b) / 2, y, o + 0.004), p2 = surf(b, y, 0.004); P.push(s > 0 ? [p0, p1, p2] : [p2, p1, p0]); } strip(P, SW.jacket, [0.6, 0], torsoW, RG.cloth); }
  }
  if (c.tie !== null && c.outfit !== 'tee' && c.outfit !== 'coat2') {
    const y0 = 1.446 + dy, ty = [0, 0.03, 0.05, 0.14, 0.24, 0.33, 0.37], tw = [0.017, 0.021, 0.013, 0.022, 0.030, 0.036, 0.003], P = [];
    J.tie1 = surf(0, y0 - 0.05, 0.012).toArray(); J.tie2 = surf(0, y0 - 0.2, 0.016).toArray();
    ty.forEach((t, i) => { const p = surf(0, y0 - t * (c.tieL || 1), i < 3 ? 0.016 : 0.013 + 0.004 * i / 6); P.push([-1, -0.5, 0, 0.5, 1].map((k) => new THREE.Vector3(k * tw[i], p.y, p.z + (1 - k * k) * 0.006))); });
    if (c.tieP === 'bow') { mb.geo(sph(10, 8), M(0.026, y0 - 0.012, surf(0, y0 - 0.012, 0.014).z, 0, 0, 0.1, 0.026, 0.017, 0.010), B.chest, SW.tie, [0.5, 0]); mb.geo(sph(10, 8), M(-0.026, y0 - 0.012, surf(0, y0 - 0.012, 0.014).z, 0, 0, -0.1, 0.026, 0.017, 0.010), B.chest, SW.tie, [0.5, 0]); mb.geo(sph(8, 6), M(0, y0 - 0.012, surf(0, y0 - 0.012, 0.018).z, 0, 0, 0, 0.010, 0.012, 0.010), B.chest, SW.tie, [0.5, 0]); }
    else strip(P, SW.tie, [0.5, 0], (q) => { const t = (y0 - q.y) / (c.tieL || 1); if (t < 0.06) return [[B.chest, 1]]; if (t < 0.2) return [[B.tie1, 1]]; return mix2(t, B.tie1, B.tie2, 0.18, 0.26); }, RG.tie);
  } else { J.tie1 = [0, 1.39 + dy, 0.1]; J.tie2 = [0, 1.24 + dy, 0.12]; }
  if (c.outfit !== 'tee' && c.outfit !== 'dress' && c.outfit !== 'apron') { // Hemdkragen
    for (const s of [-1, 1]) { const P = []; for (let i = 0; i <= 6; i++) { const t = i / 6, a = lerp(PI * 0.98, 0.07, t) * s, r = 0.064 * lerp(g, 1, 0.5), y = 1.498 + dy - 0.012 * t; const dn = 0.018 + 0.040 * smooth(0.6, 1, t); const x = Math.sin(a), z = Math.cos(a); const o = (k, yy) => new THREE.Vector3(x * (r + k), yy, z * (r + k) * 0.98 - 0.004 + 0.012 * smooth(0.6, 1, t)); P.push(s > 0 ? [o(-0.004, y), o(0.010, y - dn * 0.4), o(0.022, y - dn)] : [o(0.022, y - dn), o(0.010, y - dn * 0.4), o(-0.004, y)].reverse().reverse()); } const Q = s > 0 ? P.map((p) => p.slice().reverse()) : P.map((p) => p.slice().reverse()); strip(s > 0 ? Q : Q.map((p) => p.slice().reverse()), SW.shirt, [0.75, 0], () => [[B.chest, 0.8], [B.neck, 0.2]]); }
  }
  // --- Arme und Hände
  const bare = c.sleeve === 'short' || c.outfit === 'tee', ag = c.arm * lerp(g, 1, 0.45);
  for (const s of [1, -1]) {
    const ua = s > 0 ? B.uaL : B.uaR, fa = s > 0 ? B.faL : B.faR, ha = s > 0 ? B.haL : B.haR, fg = s > 0 ? B.fgL : B.fgR, x = sx * s, ex = 0.012 * s;
    const w = (p) => { const y = p.y - dy; return mix2(y, fa, ua, 1.085, 1.165); };
    const R = (y, r, X = 0, rz) => ({ y: y + dy, x: x + X, rx: r * ag, rz: (rz || r * 1.04) * ag, w });
    const cloth = [R(1.440, 0.012), R(1.436, 0.036), R(1.418, 0.060), R(1.385, 0.074), R(1.335, 0.076), R(1.26, 0.068, ex * 0.4), R(1.18, 0.061, ex * 0.8), R(1.125, 0.059, ex), R(1.07, 0.056, ex), R(0.98, 0.050, ex), R(0.905, 0.047, ex), R(0.888, 0.049, ex)];
    if (bare) { const k = 6; mb.loft(cloth.slice(0, k).concat([R(1.235, 0.074, ex * 0.4), R(1.233, 0.05, ex * 0.4)]), { seg: 14, reg: RG.arm, mat: clothM }); mb.loft(cloth.slice(4).map((r, i, a) => { const q = Object.assign({}, r); const f = 0.80 - 0.08 * (i / (a.length - 1)); q.rx *= f; q.rz *= f; return q; }), { seg: 14, reg: RG.skin, mat: [0.6, 0] }); }
    else {
      mb.loft(cloth, { seg: 14, reg: RG.arm, mat: clothM }); mb.loft([R(0.888, 0.049, ex), R(0.89, 0.036, ex)], { seg: 14, uv: SW.jacketD, mat: clothM });
      if (c.outfit !== 'apron') mb.loft([R(0.892, 0.040, ex), R(0.868, 0.041, ex), R(0.867, 0.03, ex)], { seg: 14, uv: SW.shirt, mat: [0.75, 0] });
    }
    const hk = (c.hand || 1) * lerp(ag, 1, 0.5), hx0 = x + ex, W1 = [[ha, 1]], S = c.gloves ? { uv: SW.rubber } : { reg: RG.skin }, sm = [0.58, 0];
    const hr = (y, rx, rz, z = 0.002) => ({ y: 0.872 + dy - (0.872 - y) * hk, x: hx0, z: z * hk, rx: rx * hk, rz: rz * hk, n: 2.6, w: W1 });
    mb.loft([hr(0.895, 0.024, 0.028), hr(0.866, 0.022, 0.029), hr(0.845, 0.021, 0.036, 0.004), hr(0.815, 0.020, 0.042, 0.005), hr(0.79, 0.017, 0.041, 0.004), hr(0.78, 0.010, 0.036, 0.004)], Object.assign({ seg: 12, mat: sm, capBot: true }, S));
    for (let f = 0; f < 4; f++) { const fz = (0.031 - f * 0.0195) * hk + 0.004, L = [0.066, 0.074, 0.070, 0.056][f] * hk, fr = 0.0105 * hk, y0 = 0.872 + dy - 0.078 * hk, cx = hx0 - s * 0.002; const fr2 = (t, r, o) => ({ y: y0 - L * t, x: cx - s * o, z: fz, rx: r, rz: r, w: [[fg, 1]] }); mb.loft([fr2(-0.12, fr * 0.9, 0), fr2(0.3, fr * 1.05, 0.001), fr2(0.6, fr, 0.006), fr2(0.9, fr * 0.85, 0.014), fr2(1.0, fr * 0.4, 0.017)], Object.assign({ seg: 7, mat: sm, capBot: true }, S)); }
    { const tm = M(hx0 - s * 0.006, 0.872 + dy - 0.028 * hk, 0.030 * hk, -0.62, 0, -s * 0.12), tr = (y, r) => ({ y: y * hk, x: 0, z: 0, rx: r * hk, rz: r * hk * 1.05, w: W1 }); mb.loft([tr(0.01, 0.011), tr(-0.015, 0.0145), tr(-0.04, 0.0125), tr(-0.058, 0.010), tr(-0.066, 0.004)], Object.assign({ seg: 8, mat: sm, capBot: true, xf: tm }, S)); }
    // Stümpfe: liegen versteckt in den Gelenken, bis etwas abgetrennt wird.
    const sk = bare ? 0.72 : 1; mb.loft([{ y: 1.16 + dy, x: x + ex, rx: 0.046 * ag * sk, rz: 0.048 * ag * sk, w: [[ua, 1]] }, { y: 1.118 + dy, x: x + ex, rx: 0.050 * ag * sk, rz: 0.052 * ag * sk, w: [[ua, 1]] }, { y: 1.108 + dy, x: x + ex, rx: 0.030 * ag * sk, rz: 0.03 * ag * sk, w: [[ua, 1]] }], { seg: 9, uv: SW.meat, mat: [0.25, 0], capBot: true });
    mb.geo(cyl(0.012, 0.014, 0.05, 7), M(x + ex, 1.10 + dy, 0), ua, SW.bone, [0.5, 0]);
  }
  // --- Beine
  const lg = c.leg * lerp(g, 1, 0.5), stock = skirt || c.shorts;
  for (const s of [1, -1]) {
    const th = s > 0 ? B.thL : B.thR, sn = s > 0 ? B.snL : B.snR, ft = s > 0 ? B.ftL : B.ftR, x = hx * s;
    const w = (p) => { const y = p.y / LL; if (y > 0.80) return mix2(y, th, B.hips, 0.86, 0.95); return mix2(y, sn, th, 0.435, 0.515); };
    const R = (y, rx, rz, z = 0) => ({ y: y * LL, x, z, rx: rx * lg, rz: rz * lg, w, n: 2.15 });
    const f = stock ? 0.80 : 1;
    const legR = [R(0.955, 0.088, 0.10), R(0.90, 0.097, 0.112, -0.004), R(0.82, 0.098, 0.110, -0.004), R(0.72, 0.090, 0.099), R(0.60, 0.079 * f, 0.085 * f), R(0.52, 0.071 * f, 0.077 * f, 0.004), R(0.475, 0.069 * f, 0.076 * f, 0.006), R(0.42, 0.066 * f, 0.072 * f), R(0.32, 0.063 * f, 0.070 * f, -0.008), R(0.20, 0.057 * f * (stock ? 0.8 : 1), 0.061 * f * (stock ? 0.8 : 1), -0.004), R(0.115, 0.058 * f * (stock ? 0.72 : 1.05), 0.064 * f * (stock ? 0.72 : 1.05)), R(0.088, 0.060 * f * (stock ? 0.7 : 1.06), 0.068 * f * (stock ? 0.7 : 1.08))];
    mb.loft(legR, { seg: 14, reg: RG.leg, mat: stock ? [0.5, 0] : clothM }); mb.loft([legR[11], Object.assign({}, legR[11], { y: 0.10, rx: 0.02, rz: 0.02 })], { seg: 14, uv: SW.jacketD });
    // Schuh: Ringe von der Ferse zur Spitze, danach gekippt
    const heel = c.heels ? 0.05 : 0, fs = (c.foot || 1), sh = (z, w2, top, bot) => ({ z, w2: w2 * fs, top, bot }), S = [sh(-0.078, 0.010, 0.055, 0.02), sh(-0.072, 0.034, 0.084, 0.008), sh(-0.045, 0.041, 0.108, 0.004), sh(0.0, 0.043, 0.104, 0.006), sh(0.045, 0.046, 0.080, 0.006), sh(0.095, 0.051, 0.060, 0.004), sh(0.140, 0.047, 0.050, 0.004), sh(0.172, 0.030, 0.040, 0.006), sh(0.186, 0.008, 0.026, 0.014)];
    const v0 = mb.count, i0 = mb.ix.length, n = 12;
    S.forEach((r, i) => { for (let j = 0; j <= n; j++) { const a = (j / n) * TAU, cx = Math.cos(a), cy = Math.sin(a); const lift = heel * smooth(0.10, -0.03, r.z); const px = x + cx * r.w2, py = (cy > 0 ? lerp(r.bot + 0.018, r.top, Math.pow(cy, 0.8)) : lerp(r.bot + 0.018, r.bot, Math.pow(-cy, 0.35))) + lift, uv = uvR(RG.shoe, i / 8, j / n); mb.vert(px, py, r.z * fs, uv[0], uv[1], [c.shoeR || 0.28, 0], [[ft, 1]]); } });
    for (let i = 0; i < 8; i++) for (let j = 0; j < n; j++) { const a = v0 + i * (n + 1) + j, b = a + n + 1; mb.tri(a, b, b + 1); mb.tri(a, b + 1, a + 1); } mb.smooth(v0, i0);
    if (heel) mb.geo(cyl(0.016, 0.010, 0.06, 8), M(x, 0.03, -0.055), ft, SW.black, [0.3, 0]); else mb.geo(rbox(0.082 * fs, 0.022, 0.09, 0.005, 1), M(x, 0.011, -0.035 * fs), ft, SW.black, [0.7, 0]);
    mb.loft([{ y: 0.51 * LL, x, rx: 0.052 * lg, rz: 0.055 * lg, w: [[th, 1]] }, { y: 0.468 * LL, x, rx: 0.058 * lg, rz: 0.062 * lg, w: [[th, 1]] }, { y: 0.455 * LL, x, rx: 0.03 * lg, rz: 0.03 * lg, w: [[th, 1]] }], { seg: 9, uv: SW.meat, mat: [0.25, 0], capBot: true });
    mb.geo(cyl(0.015, 0.018, 0.06, 7), M(x, 0.445 * LL, 0), th, SW.bone, [0.5, 0]);
  }
  if (skirt) { const sw = (p) => { const k = smooth(0.90, 0.55, p.y / LL) * 0.92, l = smooth(-0.10, 0.10, p.x); return [[B.hips, 1 - k], [B.thL, k * l], [B.thR, k * (1 - l)]]; }; const len = c.skirtL || 0.50, R = (y, rx, rz) => ({ y: y * LL, rx: rx * c.hip * lerp(g, 1, 0.2), rz: (rz + belly * 0.03) * lerp(g, 1, 0.3), z: belly * 0.02, n: 2.4, w: sw }), fl = c.skirtF || 0; mb.loft([R(0.99, 0.172, 0.118), R(0.92, 0.190, 0.136), R(0.82, 0.200, 0.146), R(0.70, 0.196 + fl * 0.02, 0.143 + fl * 0.02), R(0.60, 0.186 + fl * 0.05, 0.136 + fl * 0.04), R(len, 0.174 + fl * 0.08, 0.130 + fl * 0.06), R(len + 0.004, 0.162 + fl * 0.08, 0.120 + fl * 0.06)], { seg: 24, reg: RG.arm, mat: clothM }); }
  if (!skirt && !suit && c.outfit !== 'cardigan') { const y = 0.915 + dy; mb.loft([[0.018, 0.9], [0.016, 1.0], [-0.016, 1.0], [-0.018, 0.9]].map(([o, k]) => { const p = surf(PI / 2, y), q = surf(0, y), b = surf(PI, y); return { y: y + o, rx: (p.x + 0.004) * k, rz: ((q.z - b.z) / 2 + 0.004) * k, z: (q.z + b.z) / 2, n: 2.35, w: [[B.hips, 1]] }; }), { seg: 26, uv: SW.belt, mat: [0.35, 0] }); if (!suit) mb.geo(rbox(0.045, 0.034, 0.012, 0.004, 1), M(0, y, surf(0, y).z + 0.006), B.hips, SW.gold, [0.25, 1]); }
  // --- Hals und Kopf
  const nk = lerp(g, 1, 0.3) * (c.fem ? 0.82 : 1) * (c.neckW || 1), nw = (p) => { const y = p.y - dy; return y > 1.50 ? mix2(p.y, B.neck, B.head, headY - 0.02, headY + 0.06) : mix2(y, B.chest, B.neck, 1.45, 1.50); };
  mb.loft([{ y: headY + 0.075, rx: 0.05 * nk, rz: 0.055 * nk, z: 0.004, w: nw }, { y: headY + 0.02, rx: 0.056 * nk, rz: 0.060 * nk, z: 0.0, w: nw }, { y: 1.50 + dy, rx: 0.056 * nk, rz: 0.058 * nk, z: -0.004, w: nw }, { y: 1.45 + dy, rx: 0.066 * nk, rz: 0.062 * nk, z: -0.004, w: nw }], { seg: 14, reg: RG.skin, mat: [0.62, 0] });
  mb.loft([{ y: 1.475 + dy, rx: 0.04 * nk, rz: 0.044 * nk, w: [[B.chest, 1]] }, { y: 1.515 + dy, rx: 0.047 * nk, rz: 0.049 * nk, w: [[B.chest, 1]] }].reverse(), { seg: 10, uv: SW.meat, mat: [0.25, 0], capTop: true }); mb.geo(cyl(0.015, 0.018, 0.04, 7), M(0, 1.525 + dy, -0.012), B.chest, SW.bone, [0.5, 0]);
  const fn = headFn(c), hm = (p) => { const y = (p.y - HC[1]) / (0.166 * hs), z = (p.z - HC[2]) / (0.14 * hs); const k = smooth(-0.42, -0.62, y) * smooth(-0.1, 0.35, z); return [[B.head, 1 - k], [B.jaw, k]]; };
  J.jaw = [0, HC[1] - 0.02 * hs, HC[2] + 0.01];
  const headGrid = (dirF, reg, mat, wf, NA = 40, NP = 28) => { const v0 = mb.count, i0 = mb.ix.length, v = new THREE.Vector3(); for (let i = 0; i <= NP; i++) for (let j = 0; j <= NA; j++) { const u = j / NA, a = (u + Math.sin(u * TAU * 1) * 0.055) * TAU, ph = clamp(i / NP, 0.002, 0.998) * PI; const d = [-Math.sin(a) * Math.sin(ph), Math.cos(ph), -Math.cos(a) * Math.sin(ph)]; dirF(d, v); v.multiplyScalar(hs); v.x += HC[0]; v.y += HC[1]; v.z += HC[2]; const uv = uvR(reg, a / TAU, i / NP); mb.vert(v.x, v.y, v.z, uv[0], uv[1], mat, wf(v)); } for (let i = 0; i < NP; i++) for (let j = 0; j < NA; j++) { const a = v0 + i * (NA + 1) + j, b = a + NA + 1; mb.tri(a, b, b + 1); mb.tri(a, b + 1, a + 1); } mb.smooth(v0, i0); };
  headGrid((d, v) => fn(d[0], d[1], d[2], v), RG.head, [0.55, 0], hm);
  if (c.hair !== 'bald') { const hf = hairFn(c), n = new THREE.Vector3(); headGrid((d, v) => { fn(d[0], d[1], d[2], v); n.set(d[0] / 0.122, d[1] / 0.166, d[2] / 0.142).normalize(); const t = hf(d[0], d[1], d[2]) * 0.115; v.addScaledVector(n, t); if ((c.hair === 'bob' || c.hair === 'long' || c.hair === 'mullet') && d[1] < -0.2 && t > 0) { const k = (-0.2 - d[1]) * (c.hair === 'long' ? 0.20 : c.hair === 'mullet' ? (d[2] < -0.2 ? 0.11 : 0) : 0.05); v.y -= k; if (c.hair === 'long') { v.x *= 1 + k * 1.5; v.z -= k * 0.15; } } }, RG.hair, [c.hairR || (c.hair === 'slick' ? 0.25 : 0.6), 0], (p) => [[B.head, 1]], 52, 34); }
  if (c.beard && beardFn[c.beard]) { const n = new THREE.Vector3(), bf = beardFn[c.beard]; headGrid((d, v) => { fn(d[0], d[1], d[2], v); n.set(d[0] / 0.122, d[1] / 0.166, d[2] / 0.142).normalize(); v.addScaledVector(n, bf(d[0], d[1], d[2]) * 0.1); }, RG.hair, [0.85, 0], hm); }
  const at = (x, y, z) => [HC[0] + x * hs, HC[1] + y * hs, HC[2] + z * hs], fz = (x, y) => faceZ(fn, c, x, y);
  if (c.hair === 'bun') { const p = at(0, 0.085, -0.150 * c.head.d); mb.geo(sph(12, 9), M(...p, 0, 0, 0, 0.056 * hs, 0.052 * hs, 0.05 * hs), B.head, SW.hair, [0.6, 0], { reg: RG.hair }); }
  if (c.hair === 'scarf') { const p = at(0, -0.175 * c.head.h, 0.075); for (const s of [-1, 1]) mb.geo(sph(9, 7), M(p[0] + s * 0.028, p[1] - 0.012, p[2] + 0.004, 0, 0, s * 0.7, 0.034, 0.014, 0.012), B.jaw, SW.hair, [0.8, 0], { reg: RG.hair }); mb.geo(sph(8, 6), M(...p, 0, 0, 0, 0.014), B.jaw, SW.hair, [0.8, 0], { reg: RG.hair }); }
  // --- Augen
  const eg = 0.0465 * c.eyeGap * lerp(1, c.head.w, 0.6), er = 0.0275 * c.eyeS, ey = 0.012;
  for (const s of [1, -1]) {
    const eb = s > 0 ? B.eyeL : B.eyeR, lb = s > 0 ? B.lidL : B.lidR, bb = s > 0 ? B.browL : B.browR, zz = fz(eg * s, ey) - er * 0.50, p = at(eg * s, ey, zz), R = er * hs;
    J[s > 0 ? 'eyeL' : 'eyeR'] = p; J[s > 0 ? 'lidL' : 'lidR'] = p;
    mb.geo(sph(14, 10), M(...p, 0, 0, 0, R), eb, SW.white, [0.12, 0]);
    const cap = (ang, r) => new THREE.SphereGeometry(r, 14, 4, 0, TAU, 0, ang).rotateX(PI / 2);
    mb.geo(cap(0.56, R * 1.012), M(...p), eb, SW.iris, [0.1, 0]); mb.geo(cap(0.27, R * 1.022), M(...p), eb, SW.black, [0.05, 0]); mb.geo(cap(0.10, R * 1.034), M(...p, -0.28, 0.25, 0), eb, SW.glow, [0.3, 0, 0.8]);
    const lid = (a0, a1, r) => new THREE.SphereGeometry(r, 14, 6, 0, TAU, a0, a1);
    mb.geo(lid(0, PI * 0.5, R * 1.09), M(...p), lb, c.lidC ? SW.a3 : SW.skinD, [0.5, 0]); mb.geo(lid(0, PI * 0.5, R * 1.075), M(...p, PI + 0.42 - 0.18 * c.lid, 0, 0), B.head, SW.skinD, [0.5, 0]);
    if (c.lash) mb.geo(new THREE.TorusGeometry(R * 1.10, R * 0.075, 5, 14, PI), M(...p, PI / 2, 0, 0), lb, SW.black, [0.6, 0]);
    // Braue
    const by = ey + 0.043 * lerp(1, c.eyeS, 0.6), bw = 0.032 * c.brow.w, bt = 0.0075 * c.brow.t, bp = at(eg * s * 1.04, by, fz(eg * s * 1.04, by) + 0.005); J[s > 0 ? 'browL' : 'browR'] = bp;
    const P = []; for (let i = 0; i <= 6; i++) { const t = i / 6 * 2 - 1, X = eg * s * 1.04 + t * bw, Y = by + (1 - t * t) * 0.006 + t * s * c.brow.tilt * 0.012, Z = fz(clamp(X, -0.1, 0.1), Y) + 0.004, th = bt * (1 - 0.45 * (t * s > 0 ? t * t : 0)); P.push([[Y + th, Z], [Y + th * 0.4, Z + 0.0075 * c.brow.t], [Y - th * 0.6, Z + 0.006 * c.brow.t], [Y - th, Z]].map(([yy, z]) => new THREE.Vector3(...at(X, yy, z)))); }
    const v0 = mb.count, i0 = mb.ix.length, q = uvS(SW.brow); for (const r of P) for (const v of r) mb.vert(v.x, v.y, v.z, q[0], q[1], [0.8, 0], [[bb, 1]]); for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { const a = v0 + i * 4 + j, b = a + 4; mb.tri(a, a + 1, b + 1); mb.tri(a, b + 1, b); } mb.smooth(v0, i0);
    // Ohr
    const ep = at(0.121 * c.head.w * s, -0.004, -0.012), es = 0.036 * c.ear * hs; mb.geo(sph(12, 10), M(...ep, 0.12, s * 0.42, s * 0.12, es * 0.36, es, es * 0.68), B.head, SW.skin, [0.55, 0]); mb.geo(sph(9, 7), M(ep[0] + s * es * 0.2, ep[1] + es * 0.08, ep[2] + es * 0.22, 0.12, s * 0.42, s * 0.12, es * 0.22, es * 0.62, es * 0.38), B.head, SW.skinD, [0.6, 0]);
  }
  // --- Nase
  { const n = c.nose, y0 = -0.024, L = 0.043 * n.h, W = 0.0262 * n.w, D = 0.037 * n.d, bz = fz(0, y0 + L * 0.4); const S = new THREE.SphereGeometry(1, 16, 14); const p = S.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const t = (v.y + 1) / 2; const wid = lerp(1.12 * n.tip, 0.42, smooth(0.05, 0.85, t)), dep = lerp(1.0 * n.tip, 0.30, smooth(0.15, 1, t)); v.x *= W * wid; v.z = v.z * D * dep * (v.z < 0 ? 0.5 : 1) + n.hook * 0.012 * Math.sin(t * PI); v.y = v.y * L * (v.y < 0 ? 0.72 : 1.25); p.setXYZ(i, v.x, v.y, v.z); } S.computeVertexNormals(); mb.geo(S, M(...at(0, y0, bz + 0.004), 0, 0, 0, hs), B.head, SW.skin, [0.48, 0]); for (const s of [-1, 1]) mb.geo(sph(9, 7), M(...at(s * W * 0.92 * n.tip, y0 - L * 0.42, bz + D * 0.18), 0, 0, 0, W * 0.52 * hs * n.tip, W * 0.46 * hs, W * 0.6 * hs), B.head, SW.skin, [0.5, 0]); }
  // --- Mund: Oberlippe am Kopf, Unterlippe am Kiefer, dazwischen Schlund und Zähne
  { const mw = 0.036 * c.mouth.w, my = -0.083 * c.head.h, lp = 0.0045 + 0.006 * c.mouth.lip, rows = 6, cols = 12; J.mcL = at(mw, my, fz(mw, my)); J.mcR = at(-mw, my, fz(-mw, my));
    const wf = (t, up) => { const k = smooth(0.55, 1, Math.abs(t)) * 0.75, cb = t > 0 ? B.mcL : B.mcR; return [[cb, k], [up ? B.head : B.jaw, 1 - k]]; };
    const patch = (rowsY, sw, mat, off, upF) => { const v0 = mb.count, i0 = mb.ix.length, q = uvS(sw); rowsY.forEach((yf, r) => { for (let j = 0; j <= cols; j++) { const t = j / cols * 2 - 1, X = t * mw, e = Math.sqrt(Math.max(0, 1 - t * t * 0.96)), Y = my + yf(e, t), Z = fz(X, Y) + off(e, r); const p = at(X, Y, Z); mb.vert(p[0], p[1], p[2], q[0], q[1], mat, wf(t, upF(r))); } }); for (let i = 0; i < rowsY.length - 1; i++) for (let j = 0; j < cols; j++) { const a = v0 + i * (cols + 1) + j, b = a + cols + 1; mb.tri(a, b, b + 1); mb.tri(a, b + 1, a + 1); } mb.smooth(v0, i0); };
    patch([(e) => 0.0006 * e, () => 0, (e) => -0.0006 * e], SW.mouth, [0.4, 0], () => 0.0040, (r) => r < 1);
    patch([(e) => lp * 1.25 * e + 0.001, (e, t) => lp * 0.8 * e * (1 - 0.25 * Math.exp(-t * t * 30)), (e) => 0.0004 * e], SW.lip, [0.4, 0], (e, r) => 0.002 + [0.001, 0.0062, 0.0056][r] * e, () => true);
    patch([(e) => -0.0004 * e, (e) => -lp * 0.9 * e, (e) => -lp * 1.7 * e - 0.001], SW.lip, [0.4, 0], (e, r) => 0.002 + [0.0056, 0.0074, 0.001][r] * e, () => false);
    { const v0 = mb.count, i0 = mb.ix.length, q = uvS(c.gold ? SW.gold : SW.teeth), th = 0.0078 * (c.teeth || 1), ys = [0.002, -th * 0.5, -th]; ys.forEach((yy, r) => { for (let j = 0; j <= cols; j++) { const t = (j / cols * 2 - 1) * 0.80, X = t * mw, Y = my + yy, p = at(X, Y, fz(X, Y) + 0.0030 + [0, 0.0012, 0.0002][r]); mb.vert(p[0], p[1], p[2], q[0], q[1], [0.18, 0], [[B.head, 1]]); } }); for (let i = 0; i < 2; i++) for (let j = 0; j < cols; j++) { const a = v0 + i * (cols + 1) + j, b = a + cols + 1; mb.tri(a, b, b + 1); mb.tri(a, b + 1, a + 1); } mb.smooth(v0, i0); }
    const tz = fz(0, my) + 0.0028;
    mb.geo(sph(9, 7), M(...at(0, my - 0.008, tz - 0.008), 0, 0, 0, mw * 0.55 * hs, 0.006 * hs, 0.012 * hs), B.jaw, SW.tongue, [0.35, 0]);
    if (c.beard === 'stache' || c.stache) { const S = c.stache || 1; for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const t = i / 4, X = s * lerp(0.007, 0.042 * S, t), Y = my + 0.017 - t * t * 0.014 * (c.stacheUp ? -1.4 : 1); mb.geo(sph(8, 6), M(...at(X, Y, fz(X, Y) + 0.006), 0, 0, -s * 0.4, 0.013 * hs, lerp(0.0105, 0.004, t) * hs * S, 0.009 * hs), t > 0.7 ? (s > 0 ? B.mcL : B.mcR) : B.head, SW.brow, [0.8, 0]); } }
  }
  // --- Brille
  if (c.glasses) {
    const k = c.glasses, r = (k === 'big' ? 0.041 : k === 'round' ? 0.030 : 0.034), gy = ey - 0.003, gz = Math.max(fz(eg, gy), fz(0.02, gy)) + 0.017, th = k === 'big' ? 0.0042 : 0.0026, sy = k === 'half' ? 0.52 : k === 'square' ? 0.8 : 1, oy = k === 'half' ? -0.014 : 0;
    for (const s of [-1, 1]) {
      const p = at(s * eg * 1.02, gy + oy, gz); mb.geo(new THREE.TorusGeometry(r * hs, th * hs, 6, k === 'square' ? 4 : 22), M(...p, 0, s * 0.10, k === 'square' ? PI / 4 : 0, k === 'square' ? 1.12 : 1, k === 'square' ? 1.12 : sy, 1), B.head, SW.frame, [0.3, k === 'round' || k === 'half' ? 1 : 0]);
      if (c.lens) mb.geo(new THREE.CircleGeometry(r * hs * 0.99, 20), M(...p, 0, s * 0.10, 0, 1, sy, 1), B.head, SW.lens, [0.06, c.lens === 'mirror' ? 1 : 0.4]);
      const a = new THREE.Vector3(...at(s * (eg * 1.02 + r), gy + oy, gz - 0.002)), b = new THREE.Vector3(...at(s * 0.126 * c.head.w, 0.012, -0.02)), m = a.clone().add(b).multiplyScalar(0.5), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); mb.geo(cyl(0.0022 * hs, 0.0022 * hs, a.distanceTo(b), 5), new THREE.Matrix4().compose(m, q, new THREE.Vector3(1, 1, 1)), B.head, SW.frame, [0.3, 0.5]);
    }
    mb.geo(cyl(0.0024 * hs, 0.0024 * hs, Math.max(0.006, (eg * 1.02 - r) * 2 * hs + 0.006), 5), M(...at(0, gy + oy + 0.006, gz + 0.001), 0, 0, PI / 2), B.head, SW.frame, [0.3, 0.5]);
  }
  // --- Hüte und Kleinkram
  const topY = HC[1] + 0.166 * c.head.h * hs, hr = 0.128 * c.head.w * hs, hd = 0.146 * c.head.d * hs, hatL = (list, sw, mat) => mb.loft(list.map(([y, rx, rz, z]) => ({ y: topY + y * hs, rx: hr * rx, rz: hd * rz, z: HC[2] + (z || 0) * hs, w: [[B.head, 1]] })), { seg: 22, uv: sw, mat, capTop: true });
  if (c.hat === 'butcher') { hatL([[0.050, 0.90, 0.92], [0.052, 1.0, 1.02], [0.0, 1.07, 1.08], [-0.066, 1.06, 1.06], [-0.068, 1.0, 1.0]], SW.a1, [0.85, 0]); hatL([[-0.035, 1.075, 1.085], [-0.036, 1.095, 1.10], [-0.062, 1.09, 1.095], [-0.066, 1.05, 1.05]], SW.a2, [0.8, 0]); }
  if (c.hat === 'cap') { hatL([[0.030, 0.35, 0.35], [0.026, 0.75, 0.78], [-0.002, 1.02, 1.04], [-0.062, 1.09, 1.10], [-0.066, 1.03, 1.04]], SW.a1, [0.8, 0]); mb.geo(cyl(1, 1, 0.008, 18), M(0, topY - 0.058 * hs, HC[2] + hd * 0.98, 0.16, 0, 0, hr * 0.86, 1, hd * 0.62), B.head, SW.a1, [0.7, 0]); }
  if (c.hat === 'fedora') { hatL([[0.066, 0.62, 0.80], [0.070, 0.80, 0.92], [0.02, 0.98, 1.02], [-0.045, 1.06, 1.08]], SW.a1, [0.8, 0]); hatL([[-0.018, 1.045, 1.06], [-0.02, 1.07, 1.08], [-0.044, 1.08, 1.10]], SW.a2, [0.6, 0]); hatL([[-0.040, 1.05, 1.05], [-0.044, 1.55, 1.50], [-0.048, 1.62, 1.55], [-0.052, 1.55, 1.50], [-0.054, 1.0, 1.0]], SW.a1, [0.8, 0]); }
  if (c.hat === 'helmet') { hatL([[0.040, 0.3, 0.3], [0.036, 0.72, 0.76], [0.010, 1.04, 1.08], [-0.05, 1.18, 1.20], [-0.115, 1.20, 1.18], [-0.12, 1.12, 1.1]], SW.a1, [0.35, 0]); mb.geo(cyl(1, 1, 0.01, 18), M(0, topY - 0.052 * hs, HC[2] + hd * 0.9, 0.2, 0, 0, hr * 0.9, 1, hd * 0.6), B.head, SW.a1, [0.4, 0]); }
  if (c.hat === 'party') { mb.geo(new THREE.ConeGeometry(hr * 0.62, 0.17 * hs, 16, 1), M(0.03 * hs, topY + 0.062 * hs, HC[2] - 0.01, -0.12, 0, -0.22), B.head, SW.a1, [0.6, 0]); mb.geo(sph(9, 7), M(0.05 * hs, topY + 0.150 * hs, HC[2] - 0.022, 0, 0, 0, 0.018), B.head, SW.a2, [0.9, 0]); }
  if (c.hat === 'headset') { mb.geo(new THREE.TorusGeometry(1, 0.045, 6, 22, PI), M(0, HC[1], HC[2] - 0.01, 0, 0, 0, hr * 1.12, 0.186 * c.head.h * hs, hr), B.head, SW.black, [0.5, 0]); mb.geo(cyl(0.028, 0.028, 0.02, 14), M(hr * 1.1, HC[1] - 0.004, HC[2] - 0.012, 0, 0, PI / 2), B.head, SW.black, [0.7, 0]); mb.geo(cyl(0.003, 0.003, 0.12, 5), M(hr * 0.92, HC[1] - 0.05 * hs, HC[2] + 0.07, 1.1, 0, 0.35), B.head, SW.black, [0.5, 0]); }
  for (const a of c.acc) {
    if (a === 'watch') { mb.geo(new THREE.TorusGeometry(0.036 * ag, 0.006, 6, 16), M(J.haL[0], J.haL[1] + 0.012, 0, PI / 2, 0, 0), B.faL, SW.gold, [0.2, 1]); mb.geo(cyl(0.017, 0.017, 0.01, 14), M(J.haL[0] + 0.040 * ag, J.haL[1] + 0.012, 0, 0, 0, PI / 2), B.faL, SW.gold, [0.15, 1]); }
    if (a === 'chain') { for (let i = 0; i <= 14; i++) { const t = i / 14 * 2 - 1, y = 1.43 + dy - (1 - t * t) * 0.12, p = surf(t * 0.75, y, 0.010); mb.geo(sph(6, 5), M(p.x, p.y, p.z, 0, 0, 0, 0.0115), B.chest, SW.gold, [0.2, 1]); } }
    if (a === 'apron') { const P = []; for (let i = 0; i <= 8; i++) { const y = lerp(1.36, 0.92, i / 8) + dy, wd = lerp(0.62, 1.15, smooth(0, 0.35, i / 8)); P.push([-1, -0.66, -0.33, 0, 0.33, 0.66, 1].map((k) => surf(k * wd, y, 0.008))); } for (let i = 1; i <= 4; i++) { const y = lerp(0.92, 0.42, i / 4) + dy; P.push([-1, -0.66, -0.33, 0, 0.33, 0.66, 1].map((k) => { const b = surf(k * 1.15, 0.92 + dy, 0.010); return new THREE.Vector3(b.x * 1.02, y, b.z + 0.012); })); } strip(P, SW.a1, [0.35, 0], (p) => { const y = p.y - dy; if (y > 0.88) return torsoW(p); const k = smooth(0.88, 0.45, y) * 0.75, l = smooth(-0.1, 0.1, p.x); return [[B.hips, 1 - k], [B.thL, k * l], [B.thR, k * (1 - l)]]; }, RG.cloth); mb.geo(new THREE.TorusGeometry(0.075, 0.007, 5, 14, PI), M(0, 1.40 + dy, 0.02, 0.9, 0, 0, 1, 1.3, 1), B.chest, SW.a1, [0.5, 0]); }
    if (a === 'tag') { const p = surf(0.5, 1.29 + dy, 0.008); mb.geo(rbox(0.055, 0.030, 0.006, 0.002, 1), M(p.x, p.y, p.z, 0, 0.42, 0), B.chest, SW.paper, [0.4, 0]); mb.geo(rbox(0.055, 0.009, 0.007, 0.001, 1), M(p.x, p.y + 0.011, p.z, 0, 0.42, 0), B.chest, SW.red, [0.4, 0]); }
    if (a === 'pearls') for (let i = 0; i < 20; i++) { const t = i / 20 * TAU, r = 0.070 * lerp(g, 1, 0.4); mb.geo(sph(7, 6), M(Math.sin(t) * r, 1.468 + dy - Math.max(0, Math.cos(t)) * 0.022, Math.cos(t) * r * 1.05, 0, 0, 0, 0.0085), B.chest, SW.teeth, [0.2, 0]); }
    if (a === 'earrings') for (const s of [-1, 1]) { const p = at(0.128 * c.head.w * s, -0.045, -0.006); mb.geo(sph(8, 6), M(...p, 0, 0, 0, 0.011, 0.014, 0.011), B.head, SW.gold, [0.2, 1]); }
    if (a === 'monocle') { const p = at(-eg * 1.02, ey - 0.002, fz(eg, ey) + 0.016); mb.geo(new THREE.TorusGeometry(0.034 * hs, 0.0034 * hs, 6, 22), M(...p, 0, -0.1, 0), B.head, SW.gold, [0.2, 1]); mb.geo(new THREE.CircleGeometry(0.034 * hs, 20), M(...p, 0, -0.1, 0), B.head, SW.lens, [0.05, 0.9]); }
    if (a === 'cigar') { const p = at(-0.022, -0.086 * c.head.h, fz(0.02, -0.085)); mb.geo(cyl(0.0085, 0.0085, 0.085, 8), M(p[0] - 0.008, p[1] - 0.006, p[2] + 0.042, PI / 2 + 0.15, 0, 0.2), B.jaw, SW.belt, [0.9, 0]); mb.geo(cyl(0.0088, 0.0088, 0.010, 8), M(p[0] - 0.017, p[1] - 0.012, p[2] + 0.088, PI / 2 + 0.15, 0, 0.2), B.jaw, SW.glow, [0.9, 0, 3]); }
    if (a === 'susp') for (const s of [-1, 1]) for (const f of [0, 1]) { const P = []; for (let i = 0; i <= 8; i++) { const y = lerp(1.445, 0.925, i / 8) + dy, a0 = (f ? PI - 0.42 : 0.52) * s, p = surf(a0 - 0.05, y, 0.006), q = surf(a0 + 0.05, y, 0.006); P.push([p, q]); } strip(P, SW.a2, [0.7, 0], torsoW); }
    if (a === 'pens') { const p = surf(0.62, 1.30 + dy, 0.006); for (let i = 0; i < 3; i++) mb.geo(cyl(0.004, 0.004, 0.05, 6), M(p.x - 0.012 + i * 0.011, p.y + 0.016, p.z + 0.004 - i * 0.002), B.chest, [SW.red, SW.iris, SW.black][i], [0.3, 0]); }
    if (a === 'hook') { mb.geo(cyl(0.036, 0.030, 0.10, 12), M(J.haL[0], J.haL[1] - 0.015, 0), B.faL, SW.belt, [0.5, 0]); mb.geo(new THREE.TorusGeometry(0.042, 0.008, 7, 16, PI * 1.45), M(J.haL[0], J.haL[1] - 0.135, 0.014, 0, PI / 2, PI * 0.95), B.faL, SW.silver, [0.2, 1]); }
    if (a === 'eyepatch') { const p = at(eg, ey, fz(eg, ey) + 0.010); mb.geo(sph(12, 8), M(...p, 0, 0.2, 0, 0.036 * hs, 0.034 * hs, 0.012 * hs), B.head, SW.black, [0.7, 0]); mb.geo(new THREE.TorusGeometry(1, 0.02, 5, 30), M(HC[0], HC[1] + 0.035 * hs, HC[2], PI / 2 + 0.18, 0.32, 0, hr * 1.03, hd * 1.04, 0.16), B.head, SW.black, [0.8, 0]); }
    if (a === 'bandolier') { for (let i = 0; i <= 12; i++) { const t = i / 12, y = lerp(1.40, 0.98, t) + dy, p = surf(lerp(-0.95, 1.1, t), y, 0.014); mb.geo(cyl(0.009, 0.009, 0.045, 7), M(p.x, p.y, p.z, 0.2, 0, 0.8), y - dy > 1.2 ? B.chest : B.spine, SW.gold, [0.25, 1]); } }
  }
  if (c.pocket && suit) { const p = surf(0.60, 1.292 + dy, 0.008); mb.geo(new THREE.ConeGeometry(0.017, 0.034, 4), M(p.x, p.y, p.z, 0.1, 0.5, 0.12, 1, 1, 0.35), B.chest, SW.shirt, [0.8, 0]); }
  if (c.extra) c.extra(mb, { J, surf, at, fz, M, sph, cyl, rbox, B, SW, dy, HC, hs });
  return { geo: mb.build(), J, HC, tris: mb.ix.length / 3 };
}

// ---- Atlas-Malerei ---------------------------------------------------------
function paintAtlas(c) {
  const cv = document.createElement('canvas'); cv.width = cv.height = AT; const x = cv.getContext('2d'), r = makeRng(c.seed * 7919 + 13);
  const jk = css(c.jacket), pn = css(c.pants === null || c.pants === undefined ? c.jacket : c.pants), sk = css(c.skin), st = css(c.shirt), hc = css(c.hairC), fem = c.fem;
  const clip = (R, f) => { x.save(); x.beginPath(); x.rect(...R); x.clip(); x.translate(R[0], R[1]); f(R[2], R[3]); x.restore(); };
  const weave = (w, h, a = 0.05) => { for (let i = 0; i < w * h / 26; i++) { x.fillStyle = r() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a * 0.7})`; x.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 5); } };
  const cloth = (w, h, col, stripe, sc) => { x.fillStyle = col; x.fillRect(0, 0, w, h); if (stripe) { x.fillStyle = css(c.stripeC || shade(col, 0.42)); const d = c.stripeW || 15; x.globalAlpha = stripe; for (let i = d / 2; i < w; i += d) x.fillRect(i, 0, sc || 1.6, h); x.globalAlpha = 1; } if (c.check) { x.globalAlpha = c.check; x.fillStyle = shade(col, 0.35); for (let i = 0; i < w; i += 26) x.fillRect(i, 0, 5, h); for (let i = 0; i < h; i += 26) x.fillRect(0, i, w, 5); x.fillStyle = shade(col, -0.45); for (let i = 13; i < w; i += 26) x.fillRect(i, 0, 3, h); for (let i = 13; i < h; i += 26) x.fillRect(0, i, w, 3); x.globalAlpha = 1; } weave(w, h); };
  const fold = (w, h, n, a = 0.16) => { for (let i = 0; i < n; i++) { const y = r() * h, X = r() * w, l = 30 + r() * 90, t = (r() - 0.5) * 40, g = x.createLinearGradient(0, y - 7, 0, y + 7); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, `rgba(0,0,0,${a})`); g.addColorStop(0.7, `rgba(255,255,255,${a * 0.5})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(X, y); x.quadraticCurveTo(X + l / 2, y + t - 8, X + l, y + t); x.quadraticCurveTo(X + l / 2, y + t + 10, X, y + 4); x.fill(); } };
  x.fillStyle = jk; x.fillRect(0, 0, AT, AT);
  // Rumpf. v: 0 = Hals (1,48 m), 1 = Saum (0,755 m); u: 0,5 = vorn
  clip(RG.torso, (w, h) => {
    const Y = (m) => (1.482 - m) / (1.482 - 0.755) * h, kind = c.outfit;
    if (kind === 'suit' || kind === 'skirt' || kind === 'coat') {
      cloth(w, h, jk, c.stripe); fold(w, h, 26);
      const vb = Y(kind === 'coat' ? 1.17 : 1.075); x.fillStyle = c.vest ? css(c.vest) : st; x.beginPath(); x.moveTo(w * 0.5 - 62, 0); x.lineTo(w * 0.5 + 62, 0); x.lineTo(w * 0.5 + 40, Y(1.36)); x.lineTo(w * 0.5, vb); x.lineTo(w * 0.5 - 40, Y(1.36)); x.fill();
      if (c.vest) { x.fillStyle = st; x.beginPath(); x.moveTo(w * 0.5 - 60, 0); x.lineTo(w * 0.5 + 60, 0); x.lineTo(w * 0.5, Y(1.24)); x.fill(); }
      const g = x.createLinearGradient(w * 0.5 - 55, 0, w * 0.5 + 55, 0); g.addColorStop(0, 'rgba(0,0,0,0.45)'); g.addColorStop(0.25, 'rgba(0,0,0,0)'); g.addColorStop(0.75, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.45)'); x.save(); x.beginPath(); x.moveTo(w * 0.5 - 62, 0); x.lineTo(w * 0.5 + 62, 0); x.lineTo(w * 0.5 + 40, Y(1.36)); x.lineTo(w * 0.5, vb); x.lineTo(w * 0.5 - 40, Y(1.36)); x.clip(); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(0,0,0,0.35)'; for (let y = Y(1.42); y < vb; y += 34) { x.beginPath(); x.arc(w * 0.5, y, 2.4, 0, 7); x.fill(); } x.restore();
      x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = 3; x.beginPath(); x.moveTo(w * 0.5, vb); x.quadraticCurveTo(w * 0.505, Y(0.95), w * 0.5 + 16, h); x.stroke();
      x.fillStyle = shade(jk, -0.6); for (const y of kind === 'coat' ? [1.12, 1.0, 0.88] : [1.055, 0.965]) { x.beginPath(); x.arc(w * 0.5 + 9, Y(y), 6, 0, 7); x.fill(); x.fillStyle = shade(jk, 0.2); x.beginPath(); x.arc(w * 0.5 + 8, Y(y) - 1.5, 2.4, 0, 7); x.fill(); x.fillStyle = shade(jk, -0.6); }
      for (const s of [-1, 1]) { x.fillStyle = 'rgba(0,0,0,0.32)'; x.fillRect(w * 0.5 + s * 92 - 34, Y(0.93), 68, 5); x.fillStyle = shade(jk, 0.08); x.fillRect(w * 0.5 + s * 92 - 34, Y(0.93) + 5, 68, 16); x.strokeStyle = 'rgba(0,0,0,0.3)'; x.strokeRect(w * 0.5 + s * 92 - 34, Y(0.93) + 5, 68, 16); } x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(w * 0.5 + 52, Y(1.292), 40, 4);
    } else if (kind === 'shirt' || kind === 'apron') {
      cloth(w, h, st, 0); if (c.shirtStripe) { x.fillStyle = css(c.shirtStripe); x.globalAlpha = 0.8; for (let i = 4; i < w; i += 17) x.fillRect(i, 0, 6, h); x.globalAlpha = 1; } fold(w, h, 34, 0.14);
      x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(w * 0.5 - 13, 0, 2, h); x.fillRect(w * 0.5 + 11, 0, 2, h); x.fillStyle = 'rgba(0,0,0,0.4)'; for (let y = 60; y < h; y += 58) { x.beginPath(); x.arc(w * 0.5, y, 3, 0, 7); x.fill(); } x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 2; x.strokeRect(w * 0.5 + 44, Y(1.32), 56, 56);
      if (c.sweat) for (const s of [0.16, 0.84]) { const g = x.createRadialGradient(w * s, Y(1.33), 4, w * s, Y(1.33), 80); g.addColorStop(0, `rgba(60,60,40,${0.4 * c.sweat})`); g.addColorStop(1, 'rgba(60,60,40,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
    } else if (kind === 'cardigan') {
      x.fillStyle = jk; x.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 9) for (let j = 0; j < h; j += 9) { x.strokeStyle = (i + j) % 18 ? shade(jk, -0.18) : shade(jk, 0.14); x.lineWidth = 2; x.beginPath(); x.moveTo(i, j); x.lineTo(i + 4.5, j + 5); x.lineTo(i + 9, j); x.stroke(); }
      x.fillStyle = st; x.beginPath(); x.moveTo(w * 0.5 - 56, 0); x.lineTo(w * 0.5 + 56, 0); x.lineTo(w * 0.5, Y(1.16)); x.fill(); x.fillStyle = shade(jk, -0.25); x.fillRect(w * 0.5 - 9, Y(1.16), 18, h); x.fillStyle = css(c.button || 0xd8b26a); for (let y = Y(1.12); y < h; y += 62) { x.beginPath(); x.arc(w * 0.5, y, 6, 0, 7); x.fill(); } for (const s of [-1, 1]) { x.strokeStyle = shade(jk, -0.35); x.lineWidth = 3; x.strokeRect(w * 0.5 + s * 96 - 32, Y(0.94), 64, 54); }
    } else if (kind === 'dress') {
      cloth(w, h, jk, 0); const f = css(c.flower || 0xf0d9c0); for (let i = 0; i < 90; i++) { const X = r() * w, y = r() * h, s = 4 + r() * 5; x.fillStyle = r() < 0.5 ? f : shade(jk, 0.4); for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(X + Math.cos(k * 1.257) * s, y + Math.sin(k * 1.257) * s, s * 0.62, 0, 7); x.fill(); } x.fillStyle = '#d9a932'; x.beginPath(); x.arc(X, y, s * 0.45, 0, 7); x.fill(); } fold(w, h, 20); x.fillStyle = sk; x.beginPath(); x.ellipse(w * 0.5, 0, 58, 44, 0, 0, 7); x.fill();
    } else { // Jacke, T-Shirt, Uniform
      cloth(w, h, jk, 0); fold(w, h, 28); if (c.outfit === 'bomber') { x.fillStyle = shade(jk, -0.35); x.fillRect(w * 0.5 - 4, 0, 8, h); x.fillStyle = '#b8b8c0'; x.fillRect(w * 0.5 - 1.5, 0, 3, h); x.fillStyle = shade(jk, -0.4); x.fillRect(0, h * 0.85, w, h); for (let i = 0; i < w; i += 6) { x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(i, h * 0.85, 2, h); } } }
    if (c.print) { x.textAlign = 'center'; x.textBaseline = 'middle'; const back = c.printBack !== false; x.fillStyle = css(c.printC || 0xffffff); x.font = `900 ${c.printS || 34}px Arial Black, Arial, sans-serif`; const L = c.print.split('\n'); if (back) { for (const X of [0, w]) L.forEach((t, i) => x.fillText(t, X, Y(1.30) + i * (c.printS || 34) * 1.05)); } if (c.printFront) { x.font = `900 ${(c.printS || 34) * 0.62}px Arial Black, Arial, sans-serif`; L.forEach((t, i) => x.fillText(t, w * 0.5, Y(1.27) + i * (c.printS || 34) * 0.66)); } }
    for (const s of [0.25, 0.75]) { const g = x.createLinearGradient(0, 0, 0, Y(1.05)); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.3, 'rgba(0,0,0,0.30)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(w * s, Y(1.28), 34, 110, 0, 0, 7); x.fill(); }
    if (c.dirt) for (let i = 0; i < 60 * c.dirt; i++) { x.fillStyle = `rgba(${c.dirtC || '110,8,10'},${0.25 + r() * 0.6})`; const X = w * 0.5 + (r() - 0.5) * w * 0.6, y = Y(1.3) + r() * h * 0.7, s = 2 + r() * r() * 22; x.beginPath(); x.ellipse(X, y, s, s * (0.7 + r()), r() * 3, 0, 7); x.fill(); if (r() < 0.3) x.fillRect(X - 1.5, y, 3, 20 + r() * 40); }
  });
  const armCol = c.outfit === 'shirt' || c.outfit === 'apron' ? st : jk;
  clip(RG.arm, (w, h) => { if (c.outfit === 'cardigan') { x.fillStyle = jk; x.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 9) for (let j = 0; j < h; j += 9) { x.strokeStyle = (i + j) % 18 ? shade(jk, -0.18) : shade(jk, 0.14); x.lineWidth = 2; x.beginPath(); x.moveTo(i, j); x.lineTo(i + 4.5, j + 5); x.lineTo(i + 9, j); x.stroke(); } } else if (c.outfit === 'dress') { cloth(w, h, jk, 0); const f = css(c.flower || 0xf0d9c0); for (let i = 0; i < 50; i++) { x.fillStyle = r() < 0.5 ? f : shade(jk, 0.4); x.beginPath(); x.arc(r() * w, r() * h, 3 + r() * 6, 0, 7); x.fill(); } } else cloth(w, h, c.sleeveC !== undefined ? css(c.sleeveC) : armCol, armCol === jk ? c.stripe : 0); fold(w, h, 30, 0.2); const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(0,0,0,.25)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.25)'); x.fillStyle = g; x.fillRect(0, 0, w, h); if (c.outfit === 'suit' || c.outfit === 'skirt') { x.fillStyle = shade(jk, -0.55); for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(12, h - 16 - i * 15, 5, 0, 7); x.arc(w - 12, h - 16 - i * 15, 5, 0, 7); x.fill(); } } });
  clip(RG.leg, (w, h) => { if (c.outfit === 'skirt' || c.outfit === 'dress' || c.shorts) { x.fillStyle = css(c.stocking || shade(sk, -0.12)); x.fillRect(0, 0, w, h); weave(w, h, 0.03); } else { cloth(w, h, pn, c.pants === null ? c.stripe : 0); fold(w, h, 26, 0.18); x.fillStyle = 'rgba(255,255,255,0.13)'; x.fillRect(w * 0.5 - 1, h * 0.12, 2, h); x.fillStyle = 'rgba(0,0,0,0.2)'; x.fillRect(w * 0.5 + 1, h * 0.12, 2, h); x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(0, h - 26, w, 3); if (c.dirt) for (let i = 0; i < 18 * c.dirt; i++) { x.fillStyle = `rgba(110,8,10,${0.2 + r() * 0.5})`; x.beginPath(); x.arc(r() * w, r() * h, 2 + r() * 12, 0, 7); x.fill(); } } });
  clip(RG.skin, (w, h) => { x.fillStyle = sk; x.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { x.fillStyle = r() < 0.5 ? 'rgba(160,40,20,0.05)' : 'rgba(255,230,200,0.05)'; x.beginPath(); x.arc(r() * w, r() * h, 2 + r() * 8, 0, 7); x.fill(); } if (c.wrinkle > 0.4) for (let i = 0; i < 26; i++) { x.strokeStyle = `rgba(70,25,15,${0.12 * c.wrinkle})`; x.beginPath(); const y = r() * h; x.moveTo(r() * w, y); x.lineTo(r() * w, y + (r() - 0.5) * 12); x.stroke(); } if (c.tattoo) { x.fillStyle = 'rgba(20,40,70,0.75)'; x.font = 'bold 30px serif'; x.fillText(c.tattoo, 8, h * 0.5); } });
  clip(RG.shoe, (w, h) => { const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, shade(c.shoe, -0.2)); g.addColorStop(0.7, css(c.shoe)); g.addColorStop(1, shade(c.shoe, 0.25)); x.fillStyle = g; x.fillRect(0, 0, w, h); if (c.sandals) { x.fillStyle = css(c.sock || 0xe8e4d8); x.fillRect(0, 0, w, h); x.fillStyle = css(c.shoe); for (const X of [0.24, 0.5, 0.74]) x.fillRect(w * X, 0, w * 0.09, h); } else { x.strokeStyle = 'rgba(0,0,0,.5)'; x.lineWidth = 3; x.beginPath(); x.moveTo(w * 0.72, 0); x.lineTo(w * 0.72, h * 0.5); x.stroke(); for (let i = 0; i < 4; i++) { x.fillStyle = shade(c.shoe, 0.35); x.fillRect(w * (0.44 + i * 0.05), h * 0.18, 3, h * 0.14); } } });
  // Kopf: u 0,5 = Gesicht, v 0 = Scheitel
  clip(RG.head, (w, h) => {
    x.fillStyle = sk; x.fillRect(0, 0, w, h); const E = (X, y, rx, ry, col, a) => { x.save(); x.translate(X, y); x.scale(1, ry / rx); const g = x.createRadialGradient(0, 0, 0, 0, 0, rx); const k = hex(col); const rgb = `${k >> 16},${(k >> 8) & 255},${k & 255}`; g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.beginPath(); x.arc(0, 0, rx, 0, 7); x.fill(); x.restore(); };
    const m = w * 0.5, dk = shade(sk, -0.55), rd = 0xc2412c; for (let i = 0; i < 240; i++) E(r() * w, r() * h, 5 + r() * 18, 5 + r() * 18, r() < 0.5 ? rd : 0xffe2c0, 0.035);
    for (const s of [-1, 1]) { E(m + s * 34, h * 0.475, 34, 26, dk, 0.42 + (c.tired || 0) * 0.4); E(m + s * 66, h * 0.60, 40, 34, rd, c.blush * 0.9); E(m + s * 118, h * 0.5, 40, 110, dk, 0.22); if (c.makeup) E(m + s * 36, h * 0.455, 32, 20, c.makeup, 0.75); }
    E(m, h * 0.60, 26, 22, rd, 0.25 + c.blush * 0.5); E(m, h * 0.72, 46, 16, dk, 0.14); E(m, h * 0.995, w * 0.4, 46, dk, 0.45);
    if (c.stubble) { for (let i = 0; i < 3800 * c.stubble; i++) { const X = m + (r() - 0.5) * 250, y = h * (0.66 + r() * 0.3), d = Math.hypot((X - m) / 130, (y - h * 0.8) / 90); if (d > 1.1 || (Math.abs(X - m) < 24 && Math.abs(y - h * 0.755) < 7)) continue; x.fillStyle = `rgba(30,24,28,${0.24 + r() * 0.3})`; x.fillRect(X, y, 1.4, 2); } E(m, h * 0.80, 120, 80, 0x3a3a48, 0.24 * c.stubble); }
    if (c.wrinkle) { x.strokeStyle = `rgba(80,30,18,${0.42 * c.wrinkle})`; x.lineCap = 'round'; const W = (a) => { x.lineWidth = a[0]; x.beginPath(); x.moveTo(a[1], a[2]); x.quadraticCurveTo(a[3], a[4], a[5], a[6]); x.stroke(); }; for (let i = 0; i < 4; i++) W([2.2, m - 62 + i * 4, h * (0.30 + i * 0.026), m, h * (0.285 + i * 0.026) + (r() - 0.5) * 8, m + 62 - i * 5, h * (0.30 + i * 0.026)]); for (const s of [-1, 1]) { W([3, m + s * 30, h * 0.60, m + s * 54, h * 0.66, m + s * 50, h * 0.75]); for (let i = 0; i < 4; i++) W([1.8, m + s * 60, h * (0.46 + i * 0.012), m + s * 74, h * (0.45 + i * 0.024), m + s * (84 + i * 2), h * (0.43 + i * 0.03)]); W([2, m + s * 16, h * 0.505, m + s * 34, h * 0.535, m + s * 56, h * 0.51]); W([2, m + s * 20, h * 0.80, m + s * 28, h * 0.84, m + s * 22, h * 0.89]); } W([2, m - 5, h * 0.42, m - 7, h * 0.44, m - 5, h * 0.465]); W([2, m + 5, h * 0.42, m + 7, h * 0.44, m + 5, h * 0.465]); }
    if (c.spots) for (let i = 0; i < 26 * c.spots; i++) E(m + (r() - 0.5) * 260, h * (0.1 + r() * 0.75), 3 + r() * 7, 3 + r() * 6, 0x7a4a28, 0.5); if (c.scar) { x.strokeStyle = 'rgba(150,50,45,0.85)'; x.lineWidth = 4; x.beginPath(); x.moveTo(m - 74, h * 0.36); x.lineTo(m - 52, h * 0.64); x.stroke(); x.lineWidth = 2; for (let i = 0; i < 6; i++) { const t = i / 5, X = m - 74 + 22 * t, y = h * (0.36 + 0.28 * t); x.beginPath(); x.moveTo(X - 8, y + 2); x.lineTo(X + 8, y - 2); x.stroke(); } }
    if (c.freckles) for (let i = 0; i < 70; i++) { x.fillStyle = 'rgba(150,70,30,.45)'; x.beginPath(); x.arc(m + (r() - 0.5) * 150, h * (0.52 + r() * 0.12), 1.4 + r() * 1.4, 0, 7); x.fill(); }
    if (c.hair === 'bald' || c.hair === 'ring' || c.hair === 'comb') E(m + 26, h * 0.15, 60, 26, 0xfff2dc, 0.28); if (c.buzz) { x.fillStyle = 'rgba(30,20,20,0.35)'; x.fillRect(0, 0, w, h * 0.25); }
    if (c.facepaint) c.facepaint(x, w, h, E);
  });
  clip(RG.hair, (w, h) => { if (c.hair === 'scarf') { cloth(w, h, hc, 0); for (let i = 0; i < 46; i++) { x.fillStyle = i % 2 ? css(c.scarfC || 0xe8d6b0) : shade(hc, 0.35); const X = r() * w, y = r() * h; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(X + Math.cos(k * 1.257) * 7, y + Math.sin(k * 1.257) * 7, 4.4, 0, 7); x.fill(); } } return; } x.fillStyle = hc; x.fillRect(0, 0, w, h); for (let i = 0; i < 520; i++) { x.strokeStyle = r() < 0.55 ? shade(hc, -0.45) : shade(hc, 0.28); x.globalAlpha = 0.28 + r() * 0.35; x.lineWidth = 0.8 + r() * 1.8; const X = r() * w, y = r() * h; x.beginPath(); x.moveTo(X, y); x.quadraticCurveTo(X + (r() - 0.5) * 16, y + 40, X + (r() - 0.5) * 22, y + 60 + r() * 70); x.stroke(); } x.globalAlpha = 1; const g = x.createLinearGradient(0, 0, 0, h * 0.5); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.45, 'rgba(255,255,255,0.16)'); g.addColorStop(0.6, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  clip(RG.tie, (w, h) => { const t = c.tie === null ? '#222222' : css(c.tie); x.fillStyle = t; x.fillRect(0, 0, w, h); const P = c.tieP, a = shade(t, 0.5), b = shade(t, -0.45); if (P === 'stripe') { for (let i = -h; i < h * 2; i += 34) { x.fillStyle = a; x.beginPath(); x.moveTo(0, i); x.lineTo(w, i + w); x.lineTo(w, i + w + 9); x.lineTo(0, i + 9); x.fill(); x.fillStyle = b; x.beginPath(); x.moveTo(0, i + 9); x.lineTo(w, i + w + 9); x.lineTo(w, i + w + 12); x.lineTo(0, i + 12); x.fill(); } } else if (P === 'dots') { x.fillStyle = a; for (let j = 0; j < h; j += 20) for (let i = (j / 20) % 2 * 10; i < w; i += 20) { x.beginPath(); x.arc(i, j, 4, 0, 7); x.fill(); } } else if (P === 'money') { x.fillStyle = a; x.font = 'bold 26px serif'; for (let j = 14; j < h + 20; j += 30) for (let i = (j / 30 | 0) % 2 * 14; i < w; i += 30) x.fillText('$', i, j); } else if (P === 'plain') weave(w, h, 0.1); const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(0.5, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(0,0,0,.35)'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(0, h * 0.10, w, 5); });
  clip(RG.cloth, (w, h) => { const ap = c.acc.includes('apron'); const col = ap ? css(c.a1 || 0xe9e6df) : c.lapel ? css(c.lapel) : shade(jk, 0.07); x.fillStyle = col; x.fillRect(0, 0, w, h); if (c.stripe && !ap && !c.lapel) { x.fillStyle = shade(jk, 0.42); x.globalAlpha = c.stripe; for (let i = 6; i < w; i += 15) x.fillRect(i, 0, 1.6, h); x.globalAlpha = 1; } weave(w, h); if (ap) { fold(w, h, 14, 0.14); for (let i = 0; i < 90 * (c.dirt || 0.4); i++) { x.fillStyle = `rgba(${120 + r() * 40 | 0},${r() * 14 | 0},12,${0.3 + r() * 0.6})`; const X = r() * w, y = h * 0.1 + r() * h * 0.85, s = 1.5 + r() * r() * 15; x.beginPath(); x.ellipse(X, y, s * 0.42, s * (1.1 + r() * 0.8), 0, 0, 7); x.fill(); if (r() < 0.35) x.fillRect(X - 0.6, y, 1.3, 20 + r() * 60); } } else { x.strokeStyle = 'rgba(0,0,0,.28)'; x.lineWidth = 2; x.strokeRect(5, 0, w - 10, h); } });
  const sw = { [SW.white]: 0xf4efe4, [SW.iris]: c.eye, [SW.black]: 0x0b090c, [SW.teeth]: c.teethC || 0xf2ead2, [SW.mouth]: 0x2c0509, [SW.lip]: c.mouth.c || shade(sk, -0.24), [SW.brow]: c.brow.c || shade(c.hair === 'scarf' ? 0xbdb6ab : hc, -0.25), [SW.gold]: 0xe0a93a, [SW.silver]: 0xc8ccd2, [SW.shirt]: st, [SW.frame]: c.frameC || 0x1a1718, [SW.lens]: c.lensC || 0xaec4cc, [SW.meat]: 0x8f0d12, [SW.bone]: 0xe9dfc8, [SW.belt]: c.beltC || 0x2a1a12, [SW.button]: 0x1a1a1a, [SW.skin]: sk, [SW.skinD]: shade(sk, -0.16), [SW.jacket]: jk, [SW.jacketD]: shade(jk, -0.62), [SW.tie]: c.tie === null ? 0x222222 : c.tie, [SW.a1]: c.a1 || 0xe9e6df, [SW.a2]: c.a2 || 0xa3161c, [SW.a3]: c.a3 || 0x5a7fa8, [SW.paper]: 0xf5f1e4, [SW.rubber]: c.gloves || 0xd9b23a, [SW.glow]: 0xfffaf0, [SW.red]: 0xc01a20, [SW.hair]: hc, [SW.hairD]: shade(hc, -0.4), [SW.pants]: pn, [SW.tongue]: 0xb04a50 };
  for (const k in sw) { x.fillStyle = css(sw[k]); x.fillRect(768 + (k % 8) * 32, 512 + Math.floor(k / 8) * 32, 32, 32); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}

// ---- Material mit Blut, Wunden, Treffer-Blitz und Streiflicht ---------------
export const RIM = { value: new THREE.Color(0.35, 0.45, 0.75) }, RIMK = { value: 0.9 };
const CHAR_V = /* glsl */`attribute vec3 aMat; varying vec3 vMatP; varying vec3 vRest;\n#include <common>`;
const CHAR_F = /* glsl */`varying vec3 vMatP; varying vec3 vRest; uniform float uBlood, uFlash, uGhost; uniform vec3 uFlashC, uRim, uGlow; uniform float uRimK; uniform vec4 uWound[5];
float cH(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float cN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(cH(i), cH(i + vec3(1,0,0)), f.x), mix(cH(i + vec3(0,1,0)), cH(i + vec3(1,1,0)), f.x), f.y), mix(mix(cH(i + vec3(0,0,1)), cH(i + vec3(1,0,1)), f.x), mix(cH(i + vec3(0,1,1)), cH(i + vec3(1,1,1)), f.x), f.y), f.z); }
#include <common>
float hautK = 0.0, fein = 0.0;`;
export function charMaterial(map) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 1 });
  const u = m.userData.u = { uBlood: { value: 0 }, uFlash: { value: 0 }, uGhost: { value: 0 }, uFlashC: { value: new THREE.Color(1, 1, 1) }, uGlow: { value: new THREE.Color(0, 0, 0) }, uWound: { value: Array.from({ length: 5 }, () => new THREE.Vector4(0, -9, 0, 0)) }, uRim: RIM, uRimK: RIMK };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', CHAR_V).replace('#include <begin_vertex>', '#include <begin_vertex>\nvMatP = aMat; vRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', CHAR_F)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float bl = 0.0; { float n = cN(vRest * 19.0) * 0.6 + cN(vRest * 47.0) * 0.4;
          if (uBlood > 0.0) bl = smoothstep(1.02 - uBlood * 0.8, 1.10 - uBlood * 0.8, n + 0.28 * cN(vRest * 5.0 + 3.0));
          for (int i = 0; i < 5; i++) { float r = uWound[i].w; if (r > 0.0) { vec3 q = vRest - uWound[i].xyz; float drip = q.y < 0.0 ? 0.55 : 1.0; q.y *= drip; float d = length(q) + (n - 0.5) * r * 0.9; bl = max(bl, smoothstep(r, r * 0.72, d)); } }
          // Aus der Nähe: Webmuster auf Stoff, Poren und Flecken auf Haut
          hautK = smoothstep(0.10, 0.24, diffuseColor.r - diffuseColor.b) * smoothstep(0.16, 0.32, diffuseColor.r) * (1.0 - smoothstep(0.1, 0.4, vMatP.y)); vec3 wp = vRest * 1250.0; float wf = 1.0 - smoothstep(0.7, 2.2, max(fwidth(wp.y), max(fwidth(wp.x), fwidth(wp.z))));
          if (wf > 0.01) { float web = sin(wp.y + wp.x * 0.5) * 0.5 + sin(wp.x + wp.z - wp.y * 0.5) * 0.5, por = cN(vRest * 420.0) - 0.5; fein = mix(web * 0.5, por, hautK) * wf; diffuseColor.rgb *= 1.0 + fein * mix(0.22, 0.13, hautK); }
          diffuseColor.rgb *= mix(vec3(1.0), vec3(1.05, 0.96, 0.93) + (cN(vRest * 34.0) - 0.5) * vec3(0.10, 0.17, 0.15), hautK);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.002, 0.006) * (0.55 + n * 0.8), bl * 0.95); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(vMatP.x - hautK * (0.10 + 0.12 * cN(vRest * 23.0)) - fein * 0.25, 0.22, bl), 0.05, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMatP.y * (1.0 - bl);')
      .replace('#include <opaque_fragment>', `
        { float hl = dot(reflectedLight.directDiffuse, vec3(0.3333)) / max(0.02, dot(diffuseColor.rgb, vec3(0.3333))); outgoingLight += diffuseColor.rgb * vec3(0.34, 0.05, 0.02) * hautK * (1.0 - bl) * smoothstep(0.0, 0.10, hl) * (1.0 - smoothstep(0.10, 0.55, hl)) * 0.5; } // Licht schimmert am Schattenrand rot durch die Haut
        { vec3 vd = normalize(vViewPosition); float fr = pow(1.0 - clamp(dot(vd, normal), 0.0, 1.0), 3.2); outgoingLight += uRim * uRimK * fr * (0.35 + 0.65 * clamp(normal.y * 0.6 + 0.6, 0.0, 1.0)); }
        outgoingLight += diffuseColor.rgb * vMatP.z + uGlow; outgoingLight = mix(outgoingLight, uFlashC * 1.6, uFlash);
        if (uGhost > 0.0) { if (fract(gl_FragCoord.x * 0.5 + gl_FragCoord.y * 0.25) < uGhost * 0.99) discard; }
        #include <opaque_fragment>`);
  };
  return lit(m, 'char');
}

const cache = new Map();
function typeKey(c) { return c.key || (c.key = 'k' + JSON.stringify(c, (k, v) => (typeof v === 'function' ? String(v).length : v))); }
export function getType(cfg) {
  const key = typeKey(cfg); let t = cache.get(key); if (t) return t;
  const c = merge(DEFAULT, cfg); t = Object.assign(buildGeometry(c), { map: paintAtlas(c), cfg: c, gibs: {} }); cache.set(key, t); return t;
}
export function clearTypes(keep = 24) { if (cache.size <= keep) return; for (const [k, t] of cache) { if (t.users > 0) continue; t.geo.dispose(); t.map.dispose(); for (const g in t.gibs) t.gibs[g].dispose(); cache.delete(k); if (cache.size <= keep) break; } }

export function createCharacter(cfg) {
  const T = getType(cfg), c = T.cfg, bones = BONES.map((n) => { const b = new THREE.Bone(); b.name = n; return b; }), J = T.J; T.users = (T.users || 0) + 1;
  BONES.forEach((n, i) => { const p = J[n], q = PARENT[n] ? J[PARENT[n]] : [0, 0, 0]; bones[i].position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (PARENT[n]) bones[B[PARENT[n]]].add(bones[i]); });
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); body.scale.setScalar(c.h); body.add(bones[0]);
  const mat = charMaterial(T.map), mesh = new THREE.SkinnedMesh(T.geo, mat); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; body.add(mesh); root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4().copy(mesh.matrixWorld));
  const rest = bones.map((b) => b.position.clone());
  return { root, body, mesh, mat, bones, rest, J, type: T, cfg: c, u: mat.userData.u, dispose() { T.users--; root.removeFromParent(); mesh.skeleton.dispose(); mat.dispose(); } };
}

// Körperteil als eigenes Netz ausschneiden (für fliegende Köpfe, Arme, Beine).
const GIB = { head: ['head', 'jaw', 'browL', 'browR', 'lidL', 'lidR', 'eyeL', 'eyeR', 'mcL', 'mcR'], armL: ['faL', 'haL', 'fgL'], armR: ['faR', 'haR', 'fgR'], legL: ['snL', 'ftL'], legR: ['snR', 'ftR'], lower: ['hips', 'thL', 'snL', 'ftL', 'thR', 'snR', 'ftR'] };
export const GIB_JOINT = { head: 'head', armL: 'faL', armR: 'faR', legL: 'snL', legR: 'snR', lower: 'hips' };
export function gibGeometry(T, part) {
  if (T.gibs[part]) return T.gibs[part];
  const set = new Set(GIB[part].map((n) => B[n])), g = T.geo, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, ix = g.index, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, A = g.attributes.aMat, j = T.J[GIB_JOINT[part]];
  const dom = (i) => { let s = 0; for (let k = 0; k < 4; k++) if (set.has(si.getComponent(i, k))) s += sw.getComponent(i, k); return s >= 0.5; };
  const map = new Map(), p = [], n = [], u = [], a = [], I = []; const v = (i) => { let q = map.get(i); if (q === undefined) { q = p.length / 3; map.set(i, q); p.push(P.getX(i) - j[0], P.getY(i) - j[1], P.getZ(i) - j[2]); n.push(N.getX(i), N.getY(i), N.getZ(i)); u.push(U.getX(i), U.getY(i)); a.push(A.getX(i), A.getY(i), A.getZ(i)); } return q; };
  for (let i = 0; i < ix.count; i += 3) { const x = ix.getX(i), y = ix.getX(i + 1), z = ix.getX(i + 2); if (dom(x) && dom(y) && dom(z)) I.push(v(x), v(y), v(z)); }
  // Schnittfläche mit Fleisch und Knochen
  const q = uvS(SW.meat), qb = uvS(SW.bone), r = part === 'head' ? 0.052 : part === 'lower' ? 0.15 : 0.052, s0 = p.length / 3, up = part === 'head' ? -1 : 1, y0 = part === 'head' ? 0.0 : part === 'lower' ? 0.10 : 0.004;
  for (let k = 0; k <= 12; k++) { const t = k / 12 * TAU; p.push(Math.cos(t) * r, y0, Math.sin(t) * r * (part === 'lower' ? 0.75 : 1)); n.push(0, up, 0); u.push(...q); a.push(0.2, 0, 0); } p.push(0, y0 + up * 0.012, 0); n.push(0, up, 0); u.push(...q); a.push(0.2, 0, 0); for (let k = 0; k < 12; k++) up > 0 ? I.push(s0 + 13, s0 + k + 1, s0 + k) : I.push(s0 + 13, s0 + k, s0 + k + 1);
  const b0 = p.length / 3; for (let k = 0; k <= 6; k++) { const t = k / 6 * TAU; for (const h of [0, 0.045]) { p.push(Math.cos(t) * 0.014, y0 + up * h, Math.sin(t) * 0.014); n.push(Math.cos(t), 0, Math.sin(t)); u.push(...qb); a.push(0.5, 0, 0); } } for (let k = 0; k < 6; k++) { const o = b0 + k * 2; I.push(o, o + 1, o + 3, o, o + 3, o + 2, o, o + 3, o + 1, o, o + 2, o + 3); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); G.setAttribute('aMat', new THREE.Float32BufferAttribute(a, 3)); G.setIndex(I); G.computeBoundingSphere(); T.gibs[part] = G; return G;
}
