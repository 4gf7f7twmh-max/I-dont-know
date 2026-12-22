// Tiere: Hyäne Dividende, Sparschwein, Bär. Starre Teile an Gelenken, eigene kleine Bewegungslehre.
import * as THREE from '../../vendor/three.module.min.js';
import { oneMesh, propMaterial, signMat, gSph, gCyl, gCone, gBox, gTor, STL, GLD, BLK, WHT, RED, SP, MT, FAB } from './kit.js';
import { B } from './character.js';
import { getClip } from './anim.js';
import { clamp, damp, lerp, smooth, makeRng, PI, TAU } from '../core/util.js';

const LK = [0.35, 0], FUR = [0.85, 0];
const teeth = (b, n, w, z0, z1, y, h, up, c = 0xf2ead0) => { for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const k = i / (n - 1); b.p(gCone(0.011, h * (i === n - 1 ? 1.5 : 1), 7), c, SP, s * w * (1 - k * 0.35), y, lerp(z0, z1, k), up ? 0 : PI); } };
const ART = {
  hyaene: {
    by: 0.74, L: [0.36, 0.36], lx: 0.13, fz: 0.32, hz: -0.35, neck: [0, 0.13, 0.40], head: [0, 0.27, 0.28], tail: [0, 0.06, -0.55], r: 0.42, h: 1.05, mass: 1.4, gait: 1.25,
    torso(b) {
      const C = 0xb8925a, D = 0x35241a, r = makeRng(4); b.p(gSph(1, 18, 12), C, FUR, 0, 0, 0, 0, 0, 0, 0.19, 0.22, 0.46); b.p(gSph(1, 16, 12), C, FUR, 0, 0.05, 0.26, 0, 0, 0, 0.21, 0.27, 0.27); b.p(gSph(1, 16, 12), C, FUR, 0, -0.05, -0.36, 0, 0, 0, 0.18, 0.21, 0.24); b.p(gSph(1, 14, 10), 0xd8c49a, FUR, 0, -0.09, 0.05, 0, 0, 0, 0.15, 0.16, 0.42);
      for (let i = 0; i < 46; i++) { const s = i % 2 ? 1 : -1, z = r.range(-0.52, 0.44), y = r.range(-0.08, 0.17), kz = z > 0.05 ? 1.04 : 0.98, q = Math.sqrt(Math.max(0, 1 - (y / 0.25) ** 2 - (z / 0.62) ** 2 * 0.55)); b.p(gSph(1, 8, 6), D, FUR, s * 0.200 * q * kz, y + (z > 0.1 ? 0.04 : -0.02), z, 0, 0, 0, 0.018, r.range(0.018, 0.034), r.range(0.02, 0.04)); }
      for (let i = 0; i < 13; i++) { const k = i / 12; b.p(gCone(0.034, 0.17 - k * 0.07, 6), D, FUR, 0, 0.32 - k * 0.12 - k * k * 0.02, 0.44 - k * 0.80, -0.55); }
    },
    nk(b) { b.p(gCyl(0.105, 0.175, 0.42, 14), 0xb8925a, FUR, 0, 0.13, 0.14, 0.80); for (let i = 0; i < 6; i++) b.p(gCone(0.032, 0.15, 6), 0x35241a, FUR, 0, 0.17 + i * 0.045, -0.02 + i * 0.045, -0.35); b.p(gTor(0.148, 0.020, 8, 22), GLD, [0.2, 1], 0, 0.075, 0.075, 0.80 - PI / 2); b.p(gCyl(0.055, 0.055, 0.014, 18), GLD, [0.2, 1], 0, -0.055, 0.20, PI / 2 - 0.35); },
    hd(b) {
      const C = 0xb8925a, D = 0x231812; b.p(gSph(1, 16, 12), C, FUR, 0, 0.02, 0.02, 0, 0, 0, 0.118, 0.115, 0.14); b.p(gBox(0.115, 0.095, 0.20, 0.035), 0x6a4a30, FUR, 0, -0.005, 0.18); b.p(gBox(0.10, 0.075, 0.10, 0.03), D, FUR, 0, 0.0, 0.25); b.p(gSph(1, 10, 8), 0x080606, [0.1, 0], 0, 0.028, 0.298, 0, 0, 0, 0.034, 0.024, 0.02);
      for (const s of [-1, 1]) { b.p(gSph(1, 12, 8), D, FUR, s * 0.062, 0.050, 0.112, 0, 0, 0, 0.036, 0.034, 0.03); b.p(gSph(0.021, 10, 8), 0xffc020, [0.2, 0, 1.6], s * 0.066, 0.053, 0.132); b.p(gSph(0.009, 8, 6), 0x000000, SP, s * 0.068, 0.053, 0.151); b.bx(0.06, 0.016, 0.03, D, FUR, s * 0.062, 0.086, 0.128, 0.2, 0, s * -0.42); b.p(gSph(1, 12, 8), C, FUR, s * 0.108, 0.135, -0.03, -0.15, 0, s * -0.45, 0.056, 0.078, 0.022); b.p(gSph(1, 10, 8), 0x3a2018, FUR, s * 0.108, 0.133, -0.012, -0.15, 0, s * -0.45, 0.036, 0.055, 0.014); }
      teeth(b, 6, 0.047, 0.13, 0.285, -0.060, 0.032, false);
    },
    jw(b) { b.p(gBox(0.086, 0.032, 0.20, 0.014), 0x33221a, FUR, 0, -0.018, 0.115); b.p(gBox(0.050, 0.012, 0.17, 0.005), 0xc0303a, LK, 0, 0.003, 0.11); teeth(b, 5, 0.036, 0.08, 0.205, 0.014, 0.028, true); },
    up(b, f) { b.p(gCyl(f ? 0.074 : 0.092, 0.044, 0.38, 12), 0xb8925a, FUR, 0, -0.17, 0); b.p(gSph(1, 10, 8), 0xb8925a, FUR, 0, -0.02, 0, 0, 0, 0, 0.082, 0.10, 0.10); for (let i = 0; i < 3; i++) b.p(gSph(1, 7, 5), 0x35241a, FUR, 0.052, -0.08 - i * 0.08, 0.03 - i * 0.025, 0, 0, 0, 0.012, 0.024, 0.026); },
    lo(b) { b.p(gCyl(0.043, 0.030, 0.35, 10), 0x7a5c3c, FUR, 0, -0.17, 0); b.p(gSph(1, 10, 8), 0x33241a, FUR, 0, -0.345, 0.032, 0, 0, 0, 0.050, 0.034, 0.078); for (const s of [-1, 0, 1]) b.p(gCone(0.009, 0.032, 6), 0x0c0a08, SP, s * 0.024, -0.355, 0.112, PI / 2); },
    tl(b) { b.p(gCyl(0.022, 0.034, 0.26, 8), 0x9a7a4a, FUR, 0, -0.10, -0.05, 0.45); b.p(gSph(1, 10, 8), 0x2a1c14, FUR, 0, -0.27, -0.13, 0.45, 0, 0, 0.045, 0.12, 0.045); },
  },
  baer: {
    by: 1.16, L: [0.52, 0.56], lx: 0.31, fz: 0.52, hz: -0.55, neck: [0, 0.18, 0.72], head: [0, 0.14, 0.30], tail: [0, 0.1, -0.92], r: 0.78, h: 1.75, mass: 3.4, gait: 2.1,
    torso(b) {
      const C = 0x4a1512; b.p(gSph(1, 22, 14), C, FUR, 0, 0, 0, 0, 0, 0, 0.44, 0.47, 0.84); b.p(gSph(1, 20, 14), C, FUR, 0, 0.12, 0.42, 0, 0, 0, 0.46, 0.50, 0.46); b.p(gSph(1, 18, 12), C, FUR, 0, -0.02, -0.52, 0, 0, 0, 0.42, 0.45, 0.44); const r = makeRng(7); for (let i = 0; i < 70; i++) { const a = r.range(-1.9, 1.9), z = r.range(-0.8, 0.75), q = Math.sqrt(Math.max(0.1, 1 - (z / 0.98) ** 2)); b.p(gCone(0.05, 0.20, 5), i % 3 ? 0x5a1c16 : 0x36100e, FUR, Math.sin(a) * 0.47 * q, 0.04 + Math.cos(a) * 0.49 * q, z, -0.9, 0, -a); }
      let y = 0.36; for (let i = 0; i < 8; i++) { const z = 0.62 - i * 0.19, h = 0.18 + (i % 3) * 0.06; b.bx(0.035, h, 0.09, 0xff2a20, [0.4, 0, 3.4], 0, 0.52 - i * 0.022 + h / 2 - 0.04, z); y -= 0.02; } void y;
    },
    nk(b) { b.p(gCyl(0.30, 0.42, 0.42, 16), 0x4a1512, FUR, 0, 0.05, 0.10, 1.2); b.bx(0.15, 0.09, 0.05, RED, FAB, 0, -0.30, 0.30, 0.5); b.p(gBox(0.15, 0.52, 0.03, 0.01), RED, FAB, 0, -0.60, 0.32, 0.12); },
    hd(b) {
      const C = 0x5a1c16; b.p(gSph(1, 20, 14), C, FUR, 0, 0.04, 0.04, 0, 0, 0, 0.275, 0.255, 0.28); b.p(gBox(0.24, 0.19, 0.28, 0.07), 0x8a4a34, FUR, 0, -0.03, 0.34); b.p(gSph(1, 12, 8), 0x050404, [0.08, 0], 0, 0.045, 0.485, 0, 0, 0, 0.062, 0.042, 0.035);
      for (const s of [-1, 1]) { b.p(gSph(0.036, 12, 10), 0xff3020, [0.2, 0, 5], s * 0.115, 0.095, 0.275); b.bx(0.14, 0.035, 0.06, 0x1a0806, FUR, s * 0.115, 0.150, 0.265, 0.3, 0, s * -0.40); b.p(gSph(1, 14, 10), C, FUR, s * 0.20, 0.25, -0.02, 0, 0, 0, 0.095, 0.095, 0.045); b.p(gSph(1, 12, 8), 0x2a0c0a, FUR, s * 0.20, 0.25, 0.022, 0, 0, 0, 0.056, 0.056, 0.022); } b.st.push(b.M.clone().scale(new THREE.Vector3(2.4, 2.2, 1.9))); teeth(b, 5, 0.040, 0.135, 0.235, -0.064, 0.040, false); b.st.pop();
    },
    jw(b) { b.p(gBox(0.20, 0.07, 0.30, 0.03), 0x3a1410, FUR, 0, -0.05, 0.22); b.p(gBox(0.12, 0.02, 0.24, 0.01), 0xd0404a, LK, 0, -0.008, 0.22); b.st.push(b.M.clone().scale(new THREE.Vector3(2.2, 2.2, 1.9))); teeth(b, 4, 0.036, 0.10, 0.185, 0.004, 0.034, true); b.st.pop(); },
    up(b, f) { b.p(gCyl(f ? 0.19 : 0.22, 0.14, 0.56, 14), 0x4a1512, FUR, 0, -0.24, 0); b.p(gSph(1, 14, 10), 0x4a1512, FUR, 0, -0.02, 0, 0, 0, 0, 0.21, 0.24, 0.23); },
    lo(b) { b.p(gCyl(0.145, 0.12, 0.50, 14), 0x3c110e, FUR, 0, -0.24, 0); b.p(gSph(1, 14, 10), 0x2a0c0a, FUR, 0, -0.50, 0.05, 0, 0, 0, 0.155, 0.075, 0.21); for (const s of [-1.5, -0.5, 0.5, 1.5]) b.p(gCone(0.024, 0.15, 7), 0xff4030, [0.3, 0, 2.6], s * 0.065, -0.52, 0.30, PI / 2 + 0.25); },
    tl(b) { b.p(gSph(0.11, 12, 8), 0x36100e, FUR, 0, 0, 0); },
  },
  schwein: {
    by: 0.42, L: [0.10, 0.09], lx: 0.14, fz: 0.17, hz: -0.17, neck: [0, 0, 0.2], head: [0, 0, 0.1], tail: [0, 0, 0], r: 0.40, h: 0.85, mass: 0.7, gait: 0.6, hop: true,
    torso(b) {
      const P = 0xff7fa8, G = [0.10, 0]; b.p(gSph(1, 24, 16), P, G, 0, 0, 0, 0, 0, 0, 0.30, 0.28, 0.37); b.p(gCyl(0.105, 0.115, 0.12, 18), P, G, 0, 0.0, 0.39, PI / 2); b.p(gTor(0.10, 0.018, 8, 18), 0xe0608c, G, 0, 0, 0.45); for (const s of [-1, 1]) { b.p(gSph(1, 8, 6), 0x5a1430, G, s * 0.038, 0.0, 0.452, 0, 0, 0, 0.020, 0.030, 0.012); b.p(gSph(0.050, 14, 10), WHT, G, s * 0.115, 0.115, 0.285); b.p(gSph(0.024, 10, 8), 0x10060a, G, s * 0.108, 0.112, 0.330); b.bx(0.12, 0.026, 0.03, 0x7a1a3c, G, s * 0.118, 0.182, 0.300, 0.2, 0, s * -0.5); b.p(gCone(0.075, 0.15, 10), P, G, s * 0.17, 0.27, 0.13, 0.3, 0, s * -0.45); b.bx(0.03, 0.05, 0.02, WHT, G, s * 0.028, -0.115, 0.40, 0.2); }
      b.bx(0.035, 0.02, 0.18, 0x12060a, SP, 0, 0.275, -0.02); b.p(gTor(0.055, 0.013, 6, 14, 5), 0xe0608c, G, 0, 0.05, -0.385, 0, PI / 2); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; b.p(gSph(1, 8, 6), 0xffe040, G, s * 0.275, 0.02 + Math.sin(a) * 0.055, -0.04 + Math.cos(a) * 0.055, 0, 0, 0, 0.018, 0.028, 0.028); } for (const s of [-1, 1]) for (const z of [0.17, -0.17]) b.p(gCyl(0.075, 0.062, 0.20, 12), P, G, s * 0.15, -0.27, z);
    },
  },
};
export function makeTier(kind) {
  const D = ART[kind], M0 = propMaterial(), mat = M0.clone(); mat.onBeforeCompile = M0.onBeforeCompile; mat.customProgramCacheKey = M0.customProgramCacheKey; mat.emissive = new THREE.Color(0, 0, 0); mat.userData = Object.assign({}, M0.userData);
  const root = new THREE.Group(), body = new THREE.Group(), geos = [], mk = (f, g) => { if (!f) return; const m = oneMesh(f); m.material = mat; m.frustumCulled = false; g.add(m); geos.push(m.geometry); }; root.add(body); const G = (p, par) => { const g = new THREE.Group(); if (p) g.position.set(...p); par.add(g); return g; };
  const neck = G(D.neck, body), head = G(D.head, neck), jaw = G([0, -0.045, 0.05], head), tail = G(D.tail, body), legs = []; mk(D.torso, body); if (D.nk) mk(D.nk, neck); if (D.hd) mk(D.hd, head); if (D.jw) mk(D.jw, jaw); if (D.tl) mk(D.tl, tail);
  if (D.up) for (const [x, z, f] of [[1, D.fz, 1], [-1, D.fz, 1], [1, D.hz, 0], [-1, D.hz, 0]]) { const u = G([x * D.lx, -0.02, z], body), l = G([0, -D.L[0], 0], u); mk((b) => D.up(b, f), u); mk(D.lo, l); legs.push({ u, l, f, x }); }
  if (kind === 'baer') { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.34), signMat('-88%', { bg: '#b01218', color: '#ffffff', w: 128, h: 320 })); s.position.set(0, -0.62, 0.342); s.rotation.x = 0.12; neck.add(s); }
  const bones = []; for (let i = 0; i < 80; i++) bones.push(body); bones[B.head] = head; bones[B.haR] = head; bones[B.haL] = head; const rest = bones.map((b) => b.position.clone());
  const u = { uBlood: { value: 0 }, uFlash: { value: 0 }, uGhost: { value: 0 }, uFlashC: { value: new THREE.Color(1, 1, 1) }, uGlow: { value: new THREE.Color(0, 0, 0) }, uWound: { value: Array.from({ length: 5 }, () => new THREE.Vector4()) } };
  return { kind, D, root, body, neck, head, jaw, tail, legs, mat, bones, rest, u, cfg: { girth: 1, belly: 0, h: 1, fem: false, hunch: 0, lid: 0 }, type: null, dispose() { root.removeFromParent(); mat.dispose(); for (const g of geos) g.dispose(); } };
}

// Bewegungen: k läuft von 0 bis 1, o sammelt die Haltung
const S = (a) => Math.sin(a), up = (k, a = 0.25, b = 0.75) => smooth(0, a, k) * (1 - smooth(b, 1, k));
const ACT = {
  duck: (k, o) => { const s = smooth(0, 0.6, k); o.crouch += 0.95 * s; o.neck += 0.20 * s; o.jaw += 0.42 * s; o.shake += 0.02 * s; o.z -= 0.18 * s; },
  biss: (k, o) => { const a = smooth(0, 0.22, k) * (1 - smooth(0.45, 1, k)); o.z += 0.42 * a; o.neck += 0.25 * a; o.jaw += k < 0.3 ? 1.0 * smooth(0, 0.18, k) : 1.0 * (1 - smooth(0.3, 0.38, k)); o.roll += S(k * 9) * 0.10 * a; },
  sprung: (k, o) => { const a = up(k, 0.15, 0.8); o.pitch += -0.45 * (1 - k * 1.8) * a; o.lf -= 1.0 * a; o.lh += 0.9 * a; o.jaw += 1.0 * a; o.neck -= 0.2 * a; },
  hieb: (k, o) => { const a = up(k, 0.3, 0.6); o.pitch -= 0.55 * a; o.y += 0.12 * a; o.lf -= 1.3 * a * (1 - k); o.jaw += 0.7 * a; o.roll += S(k * PI * 2) * 0.16; },
  zuck: (k, o) => { const a = 1 - k; o.roll += S(k * 26) * 0.18 * a; o.neck -= 0.35 * a; o.crouch += 0.25 * a; o.jaw += 0.5 * a; },
  taumel: (k, o) => { o.crouch += 0.5; o.roll += S(k * TAU) * 0.16; o.neck += 0.35 + S(k * TAU * 2) * 0.12; o.yaw += S(k * TAU) * 0.5; o.jaw += 0.45; },
  tot: (k, o) => { const a = smooth(0, 1, k); o.dead += a; o.jaw += 0.55 * a; o.neck += 0.25 * a; o.lf -= 0.35 * a; o.lh += 0.35 * a; },
  lachen: (k, o) => { const w = Math.abs(S(k * TAU * 3)); o.neck -= 0.28 + w * 0.14; o.jaw += 0.20 + w * 0.45; o.crouch += 0.12 * w; o.roll += S(k * TAU) * 0.05; },
  fressen: (k, o) => { o.neck += 1.05 + S(k * TAU * 4) * 0.10; o.hd += 0.4; o.jaw += 0.25 + 0.35 * Math.abs(S(k * TAU * 5)); o.yaw += S(k * TAU * 3) * 0.35; o.crouch += 0.35; o.roll += S(k * TAU * 3) * 0.05; },
  sitz: (k, o) => { o.pitch -= 0.50; o.y -= 0.10; o.sit += 1; o.neck += 0.28 + S(k * TAU) * 0.03; o.jaw += 0.10 + 0.06 * S(k * TAU * 4); },
  heulen: (k, o) => { const a = up(k, 0.3, 0.8); o.neck -= 0.75 * a; o.jaw += 0.8 * a; o.pitch -= 0.10 * a; o.shake += 0.012 * a; },
  wild: (k, o) => { o.lf += S(k * TAU * 4) * 0.8; o.lh -= S(k * TAU * 4) * 0.8; o.jaw += 0.9; o.yaw += S(k * TAU * 3) * 0.4; o.roll += S(k * TAU * 2) * 0.2; },
};
const MAP = { wind: 'duck', windHigh: 'duck', jabL: 'biss', crossR: 'biss', stab: 'biss', swingR: 'hieb', swingL: 'hieb', smash: 'sprung', kick: 'biss', shove: 'biss', hitF: 'zuck', hitL: 'zuck', hitR: 'zuck', gut: 'zuck', dazed: 'taumel', cower: 'duck', laugh: 'lachen', talk1: 'lachen', talk2: 'lachen', point: 'heulen', cheer: 'heulen', flail: 'wild', panic: 'wild', drink: 'taumel' }, LOOP = { taumel: 1.8, lachen: 1.3, fressen: 2.2, sitz: 3, wild: 1.2 }, DUR = { tot: 0.55, heulen: 1.4, duck: 0.6 };
export class TierAnim {
  constructor(ch) { Object.assign(this, { ch, vx: 0, vz: 0, lookYaw: 0, lookPitch: 0, ly: 0, lp: 0, time: Math.random() * 9, phase: Math.random(), talk: 0, hold: null, aim: 0, aimPitch: 0, airborne: 0, step: 0, lean: 0, leanZ: 0, wind: 0, recoil: 0, a: null, current: null, actions: [], s: {} }); for (const k of ['crouch', 'neck', 'hd', 'jaw', 'pitch', 'roll', 'yaw', 'lf', 'lh', 'y', 'z', 'shake', 'dead', 'sit']) this.s[k] = 0; this.o = Object.assign({}, this.s); this.sq = 0; }
  play(n, p = {}) { const m = MAP[n] || n, f = ACT[m]; if (!f) return null; const c = getClip(n), loop = p.loop !== undefined ? p.loop : !!LOOP[m]; this.a = { n, m, f, t: 0, dur: LOOP[m] || DUR[m] || (c && c.dur) || 0.6, speed: p.speed || 1, loop, hold: m === 'tot' || (c && c.hold) || m === 'duck' }; this.current = n; return this.a; }
  stop() { this.a = null; this.current = null; }
  isPlaying(n) { return !!this.a && this.a.n === n; }
  get busy() { return !!this.a && !this.a.loop; }
  setFace() {} faceUpdate() {}
  update(dt) {
    const { ch } = this, D = ch.D, o = this.o, s = this.s, L = D.L; for (const k in o) o[k] = 0; this.time += dt; if (this.a) { const a = this.a; a.t += dt * a.speed; let k = a.t / a.dur; if (k >= 1) { if (a.loop) { a.t %= a.dur; k = a.t / a.dur; } else if (a.hold) k = 1; else { this.a = null; this.current = null; } } if (this.a) a.f(k, o); }
    for (const k in o) s[k] = damp(s[k], o[k], k === 'jaw' ? 26 : 15, dt); if (this.talk > 0) { this.talk -= dt; s.jaw = Math.max(s.jaw, 0.15 + 0.4 * Math.abs(S(this.time * 15))); }
    const sp = Math.hypot(this.vx, this.vz), mv = smooth(0.15, 0.9, sp) * (1 - s.dead), run = smooth(3, 5.5, sp), f = sp > 0.01 ? this.vz / sp : 1, old = this.phase; this.phase = (this.phase + sp * dt / (D.gait * lerp(1, 1.7, run))) % 1; this.step = Math.floor(old * 2) !== Math.floor(this.phase * 2) && sp > 0.5 ? 1 : 0; const ph = this.phase * TAU, br = S(this.time * 2.1);
    this.ly = damp(this.ly, clamp(this.lookYaw, -1.0, 1.0), 7, dt); this.lp = damp(this.lp, clamp(this.lookPitch, -0.5, 0.5), 7, dt); const live = 1 - s.dead, drop = clamp(s.crouch, 0, 1.2) * (L[0] + L[1]) * 0.30;
    if (D.hop) { const j = mv > 0.05 ? Math.abs(S(ph)) : 0; ch.body.position.set(0, D.by + j * 0.22 + s.y - s.crouch * 0.10, s.z); ch.body.scale.set(1 + s.crouch * 0.12 - j * 0.05, 1 - s.crouch * 0.22 + j * 0.08, 1 + s.crouch * 0.12); ch.body.rotation.set(s.pitch + (mv ? S(ph * 2) * 0.12 : 0) + s.neck * 0.3, s.yaw * 0.4, s.roll + this.leanZ + s.dead * 1.5 + br * 0.015); }
    else {
      const bob = Math.abs(S(ph)) * 0.05 * mv + run * S(ph) * 0.05; ch.body.position.set(S(this.time * 61) * s.shake, lerp(D.by - drop + bob + s.y + br * 0.006, D.r * 0.46, s.dead), s.z); ch.body.rotation.set((s.pitch + S(ph + 0.6) * 0.13 * run * mv) * live, 0, s.roll + this.leanZ + s.dead * 1.52, 'YXZ');
      ch.neck.rotation.set(s.neck * 0.7 + this.lp * 0.4 + S(ph * 2) * 0.05 * mv - s.pitch * 0.5, this.ly * 0.5 * live + s.yaw * 0.6, 0); ch.head.rotation.set(-s.neck * 0.25 + s.hd + this.lp * 0.4 - s.pitch * 0.5 * (1 - s.sit * 0.2), this.ly * 0.5 * live + s.yaw * 0.5, S(this.time * 0.7) * 0.05); ch.jaw.rotation.x = clamp(s.jaw, 0, 1.1); ch.tail.rotation.set(-0.3 * mv - s.crouch * 0.5, S(this.time * (3 + run * 5)) * 0.35 * live, 0);
      const a = Math.acos(clamp(1 - drop / (L[0] + L[1]), 0.2, 1)); for (const [i, q] of ch.legs.entries()) { const off = run > 0.5 ? [0, 0.12, 0.5, 0.62][i] : [0, 0.5, 0.5, 0][i], w = (this.phase + off) * TAU, sw = S(w), kn = Math.max(0, Math.cos(w)); let U = -sw * lerp(0.42, 0.85, run) * mv * f, Lo = kn * lerp(0.55, 1.05, run) * mv; if (q.f) { U += a + s.lf - s.pitch * live; Lo += -2 * a + Math.max(0, -s.lf) * 0.35; } else { U += -a + s.lh - s.pitch * live; Lo += 2 * a + Math.max(0, s.lh) * 0.3; if (s.sit > 0.01) { U = lerp(U, -1.15 - s.pitch, s.sit); Lo = lerp(Lo, 1.75, s.sit); } } q.u.rotation.x = U; q.l.rotation.x = Lo; q.u.rotation.z = q.x * 0.05; }
    }
    const U = ch.u, F = U.uFlash.value, G = U.uGlow.value; ch.mat.emissive.setRGB(G.r + F * 0.8, G.g + F * 0.8, G.b + F * 0.75); ch.root.visible = U.uGhost.value < 0.5;
  }
}
void BLK; void STL; void MT;
