// Licht: vorberechnetes Lichtgitter (mit Wandschatten), Lampen-Pool in Spielernähe, Spiegelumgebung.
import * as THREE from '../../vendor/three.module.min.js';
import { clamp, damp, smooth, TAU } from '../core/util.js';

// ---- Lichtgitter: Draufsicht des Levels, jedes Material liest daraus sein Umgebungslicht -----
const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
export const LG = { uLG: { value: black }, uLGo: { value: new THREE.Vector4(0, 0, 0.001, 0.001) }, uLGk: { value: 1 } };

export function lit(mat, key = '') {
  const prev = Object.prototype.hasOwnProperty.call(mat, 'onBeforeCompile') ? mat.onBeforeCompile : null;
  mat.onBeforeCompile = (s, r) => {
    if (prev) prev.call(mat, s, r);
    Object.assign(s.uniforms, LG);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', 'uniform sampler2D uLG; uniform vec4 uLGo; uniform float uLGk;\n#include <common>')
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      { vec3 lgP = (vec4(-vViewPosition, 1.0) - viewMatrix[3]).xyz * mat3(viewMatrix); vec3 lgN = normal * mat3(viewMatrix);
        vec4 lgE = texture2D(uLG, (lgP.xz + lgN.xz * 0.25 - uLGo.xy) * uLGo.zw); irradiance += lgE.rgb * uLGk * (0.80 + 0.35 * lgN.y); }`);
  };
  mat.customProgramCacheKey = () => 'lg|' + key;
  return mat;
}

export function bakeLight(world, lights, b, o = {}) {
  const cell = Math.max(0.4, Math.max(b.x1 - b.x0, b.z1 - b.z0) / 128), W = Math.ceil((b.x1 - b.x0) / cell), H = Math.ceil((b.z1 - b.z0) / cell);
  let A = new Float32Array(W * H * 3);
  const k = o.k === undefined ? 0.5 : o.k, filter = (q) => q.bullets && !q.low && q.kind !== 'glass';
  for (const l of lights) {
    if (l.bake === false) continue;
    const R = l.range * 1.15, i0 = clamp(Math.floor((l.x - R - b.x0) / cell), 0, W), i1 = clamp(Math.ceil((l.x + R - b.x0) / cell), 0, W);
    const j0 = clamp(Math.floor((l.z - R - b.z0) / cell), 0, H), j1 = clamp(Math.ceil((l.z + R - b.z0) / cell), 0, H), oy = Math.min(l.y - 0.1, 2.3), h = Math.max(0.6, l.y - 0.7);
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
      const dx = b.x0 + (i + 0.5) * cell - l.x, dz = b.z0 + (j + 0.5) * cell - l.z, d2 = dx * dx + dz * dz + h * h, d = Math.sqrt(d2);
      if (d > R) continue;
      const fall = (1 - (d / R) ** 4) ** 2; let e = l.power / d2 * fall * (0.35 + 0.65 * h / d) * k; if (e < 0.004) continue;
      const L = Math.hypot(dx, 1.2 - oy, dz); if (L > 0.7 && world.ray(l.x, oy, l.z, dx / L, (1.2 - oy) / L, dz / L, L - 0.25, filter)) e *= 0.10;
      const q = (j * W + i) * 3; A[q] += l.color.r * e; A[q + 1] += l.color.g * e; A[q + 2] += l.color.b * e;
    }
  }
  const blur = (src, r) => { // zweimal eindimensional
    const T = new Float32Array(src.length), O = new Float32Array(src.length);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) for (let c = 0; c < 3; c++) { let s = 0, n = 0; for (let t = -r; t <= r; t++) { const x = i + t; if (x < 0 || x >= W) continue; const w = r + 1 - Math.abs(t); s += src[(j * W + x) * 3 + c] * w; n += w; } T[(j * W + i) * 3 + c] = s / n; }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) for (let c = 0; c < 3; c++) { let s = 0, n = 0; for (let t = -r; t <= r; t++) { const y = j + t; if (y < 0 || y >= H) continue; const w = r + 1 - Math.abs(t); s += T[(y * W + i) * 3 + c] * w; n += w; } O[(j * W + i) * 3 + c] = s / n; }
    return O;
  };
  A = blur(A, 1); const bounce = blur(A, Math.round(3.2 / cell)), px = new Uint16Array(W * H * 4), half = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < W * H; i++) { for (let c = 0; c < 3; c++) px[i * 4 + c] = half(Math.min(60, A[i * 3 + c] + bounce[i * 3 + c] * 0.35)); px[i * 4 + 3] = half(1); }
  const t = new THREE.DataTexture(px, W, H, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return { tex: t, o: new THREE.Vector4(b.x0, b.z0, 1 / (W * cell), 1 / (H * cell)) };
}
export function useGrid(g) { LG.uLG.value = g ? g.tex : black; if (g) LG.uLGo.value.copy(g.o); }

// ---- Lampen: nur die wichtigsten in der Nähe sind echte Lichter -------------
export class LightRig {
  constructor(scene, n, cfg = {}) {
    this.scene = scene; this.g = new THREE.Group(); scene.add(this.g); this.cfg = cfg; this.acc = 1; this.time = 0;
    const c = (v, d) => new THREE.Color(v === undefined ? d : v);
    this.hemi = new THREE.HemisphereLight(c(cfg.sky, 0x8090b0), c(cfg.ground, 0x40352a), cfg.amb === undefined ? 0.5 : cfg.amb); this.g.add(this.hemi);
    const k = this.key = new THREE.DirectionalLight(c(cfg.key, 0xffe6c0), cfg.keyK === undefined ? 1.3 : cfg.keyK); k.castShadow = cfg.shadow !== false;
    this.dir = new THREE.Vector3(...(cfg.dir || [0.35, 1, 0.45])).normalize(); const s = cfg.shadowSize || 1536; k.shadow.mapSize.set(s, s); const e = this.ext = cfg.ext || 11;
    Object.assign(k.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: 0.5, far: 40 }); k.shadow.bias = -0.0004; k.shadow.normalBias = 0.03; k.shadow.radius = 2.2; this.g.add(k, k.target);
    const f = this.fill = new THREE.DirectionalLight(c(cfg.fill, 0xfff4e8), cfg.fillK === undefined ? 0.55 : cfg.fillK); this.g.add(f, f.target); // weiches Licht aus Kamerarichtung
    this.slots = []; for (let i = 0; i < n; i++) { const p = new THREE.PointLight(0xffffff, 0, 8, 2); this.g.add(p); this.slots.push({ p, l: null, k: 0 }); }
    this.flashes = []; for (let i = 0; i < 2; i++) { const p = new THREE.PointLight(0xffffff, 0, 9, 2); this.g.add(p); this.flashes.push({ p, t: 0, d: 0.1, k: 0 }); }
  }
  flash(pos, color, power = 20, dur = 0.1, range = 9) { const f = this.flashes[this.fi = ((this.fi || 0) + 1) % 2]; f.p.position.copy(pos); f.p.color.set(color); f.p.distance = range; f.k = power; f.t = f.d = dur; }
  update(focus, lights, world, dt, cam) {
    this.time += dt; this.acc += dt; if (cam) { this.fill.position.copy(cam.position); this.fill.position.y += 0.6; this.fill.target.position.set(focus.x, focus.y + 1.2, focus.z); }
    // Schattenlicht folgt der Figur, auf Schattenkarten-Texel gerundet
    const tx = 2 * this.ext / this.key.shadow.mapSize.x * 4, fx = Math.round(focus.x / tx) * tx, fz = Math.round(focus.z / tx) * tx;
    this.key.target.position.set(fx, focus.y, fz); this.key.position.set(fx + this.dir.x * 18, focus.y + this.dir.y * 18, fz + this.dir.z * 18);
    if (this.acc > 0.2) {
      this.acc = 0; const L = this._L || (this._L = []); L.length = 0;
      for (const l of lights) { if (!l.on) continue; const dx = l.x - focus.x, dy = l.y - focus.y - 1.2, dz = l.z - focus.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > (l.range + 7) ** 2) continue; let s = l.power / (d2 + 2) * (l.prio || 1); if (world && d2 > 4 && !world.sees(focus.x, focus.y + 1.6, focus.z, l.x, Math.min(l.y - 0.2, focus.y + 2.4), l.z)) s *= 0.12; if (this.slots.some((q) => q.l === l)) s *= 1.35; l._s = s; L.push(l); }
      L.sort((a, b) => b._s - a._s); L.length = Math.min(L.length, this.slots.length);
      for (const q of this.slots) q.keep = q.l && L.includes(q.l); this.want = L.filter((l) => !this.slots.some((q) => q.l === l));
    }
    for (const q of this.slots) {
      if (q.l && !q.keep) { q.k -= dt * 5; if (q.k <= 0) { q.k = 0; q.l = null; } } if (!q.l && this.want && this.want.length) { q.l = this.want.shift(); q.keep = true; q.k = 0; } else if (q.l && q.keep) q.k = Math.min(1, q.k + dt * 4);
      const l = q.l; if (!l) { q.p.intensity = 0; continue; }
      q.p.position.set(l.x, l.y, l.z); q.p.color.copy(l.color); q.p.distance = l.range; let f = 1; if (l.flick) { const t = this.time * 9 + l.x * 3; f = 1 - l.flick * (0.5 + 0.5 * Math.sin(t) * Math.sin(t * 2.31 + 1) * Math.sin(t * 0.73)); } if (l.blink) f *= Math.sin(this.time * l.blink * TAU + l.x) > 0 ? 1 : 0.05; q.p.intensity = l.power * f * q.k * l.on;
    }
    for (const f of this.flashes) { f.t = Math.max(0, f.t - dt); f.p.intensity = f.k * (f.t / f.d); }
  }
  dispose() { this.key.dispose(); this.g.removeFromParent(); }
}

// ---- Spiegelumgebung für Metall und Glas -----------------------------------
export function makeEnv(renderer, o = {}) {
  const s = new THREE.Scene(), top = new THREE.Color(o.top || 0x3a4458), mid = new THREE.Color(o.mid || 0x20222c), bot = new THREE.Color(o.bottom || 0x14100c), g = new THREE.SphereGeometry(10, 24, 16), P = g.attributes.position, c = new Float32Array(P.count * 3), q = new THREE.Color();
  for (let i = 0; i < P.count; i++) { const y = P.getY(i) / 10; q.copy(mid).lerp(y > 0 ? top : bot, Math.abs(y)); c.set([q.r, q.g, q.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const lamps = o.lamps || [[0xffe0b0, 9, 0, 6, 0, 5, 0.6], [0x80b0ff, 5, -7, 2, 3, 0.8, 4], [0xff7040, 4, 7, 1, -2, 0.8, 4], [0xffffff, 6, 1, 5, -6, 4, 0.5]];
  for (const [col, k, x, y, z, w, h] of lamps) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, 0.03, 0.1, 40); pm.dispose(); s.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); return rt;
}

// ---- Sichtbare Lichtkegel ---------------------------------------------------
let beamGeo;
export class Beams {
  constructor(scene) { this.scene = scene; this.list = []; }
  add(pos, dir, len, rad, color, k = 0.16) {
    beamGeo = beamGeo || new THREE.CylinderGeometry(0.12, 1, 1, 22, 1, true).translate(0, -0.5, 0);
    const m = new THREE.Mesh(beamGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) }, k: { value: k }, t: { value: 0 } },
      vertexShader: 'varying float y; varying vec3 n, v; void main(){ y = -position.y; vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * vec3(position.x, 0.0, position.z)); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying float y; varying vec3 n, v; uniform vec3 c; uniform float k; void main(){ float f = pow(abs(dot(normalize(n), normalize(v))), 1.8); gl_FragColor = vec4(c * k * f * pow(1.0 - y, 1.35) * smoothstep(0.0, 0.04, y), 1.0); }' }));
    m.position.copy(pos); m.scale.set(rad, len, rad); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize()); m.renderOrder = 6; this.scene.add(m); const b = { m, k, dir: dir.clone(), sway: 0, ph: this.list.length }; this.list.push(b); return b;
  }
  update(t) { for (const b of this.list) if (b.sway) { const d = b.dir.clone(); d.x += Math.sin(t * b.speed + b.ph * 1.7) * b.sway; d.z += Math.cos(t * b.speed * 0.8 + b.ph) * b.sway; b.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize()); } }
}
