// Gehhilfen im Fronteinsatz: der gepanzerte Rollator. Geometrie wird einmal gebaut und geteilt.
import * as THREE from '../../vendor/three.module.min.js';
import { oneGeometry, propMaterial, gCyl, gSph, gCone, gTor, STL, BLK, RED, GLD, WHT, MT, SP, FAB, RUB } from './kit.js';
import { PI } from '../core/util.js';

let geo = null;
export function rollator() {
  geo = geo || oneGeometry((b) => {
    const A = 0x9aa4b0, S = [0.35, 0.8];
    for (const s of [-1, 1]) {
      b.rod(s * 0.27, 0.10, 0.64, s * 0.27, 0.62, 0.52, 0.017, A, S); b.rod(s * 0.27, 0.62, 0.52, s * 0.27, 0.93, 0.34, 0.017, A, S); b.rod(s * 0.27, 0.93, 0.34, s * 0.27, 0.93, 0.18, 0.024, BLK, RUB); b.rod(s * 0.27, 0.62, 0.52, s * 0.27, 0.10, 0.24, 0.015, A, S); b.rod(s * 0.27, 0.90, 0.30, s * 0.27, 0.82, 0.18, 0.008, STL, MT);
      for (const z of [0.24, 0.64]) { b.cy(0.095, 0.095, 0.045, BLK, RUB, s * 0.27, 0.095, z, 0, 0, PI / 2, 16); b.cy(0.05, 0.05, 0.05, WHT, SP, s * 0.27, 0.095, z, 0, 0, PI / 2, 10); }
    }
    b.rod(-0.27, 0.62, 0.52, 0.27, 0.62, 0.52, 0.014, A, S); b.rod(-0.27, 0.3, 0.58, 0.27, 0.3, 0.58, 0.012, A, S); b.bx(0.44, 0.20, 0.24, 0x8a5a2a, FAB, 0, 0.47, 0.46, 0, 0, 0, 0.02); b.p(gSph(0.07, 10, 8), 0xd9a05a, FAB, -0.1, 0.60, 0.46); b.cy(0.035, 0.035, 0.13, 0x4ac0d0, SP, 0.08, 0.62, 0.44); b.cy(0.036, 0.036, 0.02, WHT, SP, 0.08, 0.69, 0.44); b.cy(0.035, 0.035, 0.13, 0x4ac0d0, SP, 0.16, 0.61, 0.48, 0.2);
    // Backblech als Bugpanzer, Kuchengabeln als Spieße
    b.bx(0.68, 0.50, 0.02, 0x6a7078, [0.35, 0.85], 0, 0.46, 0.74, -0.14, 0, 0, 0.006); b.bx(0.70, 0.03, 0.05, 0x4a5058, MT, 0, 0.71, 0.70, -0.14); for (const s of [-1, 1]) for (const y of [0.28, 0.62]) b.p(gSph(0.018, 7, 5), GLD, MT, s * 0.29, y, 0.755 - (y - 0.46) * 0.14);
    for (let i = 0; i < 5; i++) { const x = -0.24 + i * 0.12; b.rod(x, 0.36, 0.75, x, 0.38, 0.95, 0.007, STL, MT); b.p(gCone(0.011, 0.06, 6), STL, MT, x, 0.383, 0.98, PI / 2); } b.bx(0.30, 0.13, 0.012, RED, SP, 0, 0.58, 0.742, -0.14); b.bx(0.24, 0.02, 0.014, WHT, SP, 0, 0.60, 0.744, -0.14); b.bx(0.18, 0.02, 0.014, WHT, SP, 0, 0.56, 0.75, -0.14);
    b.p(gCyl(0.035, 0.03, 0.03, 12), GLD, MT, 0.20, 0.965, 0.30); b.p(gTor(0.034, 0.005, 6, 14), GLD, MT, 0.20, 0.955, 0.30, PI / 2);
  });
  const m = new THREE.Mesh(geo, propMaterial()); m.castShadow = true; m.receiveShadow = true; return m;
}
