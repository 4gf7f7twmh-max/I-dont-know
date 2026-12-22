// Effekte: Blut, Fleisch, Zähne, Glas, Geld, Papier, Funken, Rauch und Flecken, die bleiben.
import * as THREE from '../../vendor/three.module.min.js';
import { splatAtlas, softTex, billTex } from './textures.js';
import { charMaterial, gibGeometry, GIB_JOINT } from './character.js';
import { B } from './character.js';
import { lit } from './light.js';
import { TAU, PI, clamp, lerp, damp } from '../core/util.js';

const V = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), S = new THREE.Vector3(), M4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), Zp = new THREE.Vector3(0, 0, 1), COL = new THREE.Color();
const R = () => Math.random(), RS = () => Math.random() * 2 - 1;
const PARTY = [0xff2a6a, 0xffd23a, 0x2ad0ff, 0x6aff4a, 0xb04aff, 0xff8a2a];

class Pool {
  constructor(scene, geo, mat, max, o = {}) {
    this.max = max; this.items = []; this.free = []; this.k = 0; this.o = o; const m = this.mesh = new THREE.InstancedMesh(geo, mat, max); m.frustumCulled = false; m.castShadow = !!o.shadow; m.receiveShadow = !!o.recv; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.renderOrder = o.order || 0;
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage); scene.add(m);
  }
  spawn(x, y, z, vx, vy, vz, size, life, col) {
    let p; if (this.items.length >= this.max) p = this.items[this.k = (this.k + 1) % this.items.length]; else { p = this.free.pop() || { q: new THREE.Quaternion(), c: new THREE.Color() }; this.items.push(p); }
    p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.s = size; p.life = p.max = life; p.c.set(col === undefined ? 0xffffff : col); p.q.set(RS(), RS(), RS(), RS() + 0.01).normalize(); p.wx = RS() * 14; p.wy = RS() * 14; p.wz = RS() * 14; p.rest = false; p.lead = false; p.ph = R() * TAU; p.big = 0; return p;
  }
  step(dt, f) { const a = this.items; for (let i = a.length - 1; i >= 0; i--) { const p = a[i]; p.life -= dt; if (p.life <= 0 || f(p, dt) === false) { a[i] = a[a.length - 1]; a.pop(); this.free.push(p); } } }
  flush(mode) {
    const a = this.items, m = this.mesh, A = m.instanceMatrix.array, C = m.instanceColor.array; m.count = a.length; m.visible = a.length > 0; if (!a.length) return;
    for (let i = 0; i < a.length; i++) { const p = a[i]; V.set(p.x, p.y, p.z); if (mode === 'dir') { const l = Math.hypot(p.vx, p.vy, p.vz); if (l > 0.3) { V2.set(p.vx / l, p.vy / l, p.vz / l); Q.setFromUnitVectors(Zp, V2); } else Q.identity(); S.set(p.s, p.s, p.s * (1 + l * (this.o.stretch || 0.22))); } else { Q.copy(p.q); const k = p.life < 0.6 && !p.stay ? p.life / 0.6 : 1; S.setScalar(p.s * k); } M4.compose(V, Q, S); M4.toArray(A, i * 16); C[i * 3] = p.c.r; C[i * 3 + 1] = p.c.g; C[i * 3 + 2] = p.c.b; }
    m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
  }
  clear() { this.free.push(...this.items); this.items.length = 0; }
}
const spin = (p, dt) => { const h = dt * 0.5; Q2.set(p.wx * h, p.wy * h, p.wz * h, 0).multiply(p.q); p.q.x += Q2.x; p.q.y += Q2.y; p.q.z += Q2.z; p.q.w += Q2.w; p.q.normalize(); };

class Decals { // Ringpuffer aus flachen Vierecken auf Boden und Wänden
  constructor(scene, max) {
    this.max = max; this.i = 0; this.grow = []; const g = this.g = new THREE.BufferGeometry(); this.P = new Float32Array(max * 12); this.N = new Float32Array(max * 12); this.U = new Float32Array(max * 8); this.C = new Float32Array(max * 12); const ix = new Uint32Array(max * 6); for (let i = 0; i < max; i++) ix.set([0, 1, 2, 0, 2, 3].map((k) => k + i * 4), i * 6);
    const at = (a, n) => { const b = new THREE.BufferAttribute(a, n); b.setUsage(THREE.DynamicDrawUsage); return b; }; g.setAttribute('position', at(this.P, 3)); g.setAttribute('normal', at(this.N, 3)); g.setAttribute('uv', at(this.U, 2)); g.setAttribute('color', at(this.C, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    const m = this.mesh = new THREE.Mesh(g, lit(new THREE.MeshStandardMaterial({ map: splatAtlas(), vertexColors: true, roughness: 0.16, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'decal')); m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 2; scene.add(m);
  }
  add(x, y, z, nx, ny, nz, size, col, cell, rot, sx = 1) {
    const i = this.i; this.i = (i + 1) % this.max; const d = { i, x, y, z, nx, ny, nz, s: size, sx, rot: rot === undefined ? R() * TAU : rot, off: 0.004 + (i % 14) * 0.0005 }; this.grow = this.grow.filter((g) => g.i !== i); this.put(d); COL.set(col); for (let k = 0; k < 4; k++) this.C.set([COL.r, COL.g, COL.b], i * 12 + k * 3); const c = cell === undefined ? Math.floor(R() * 6) : cell, u = (c % 4) / 4, v = 1 - (Math.floor(c / 4) + 1) / 4, e = 0.004; this.U.set([u + e, v + e, u + 0.25 - e, v + e, u + 0.25 - e, v + 0.25 - e, u + e, v + 0.25 - e], i * 8);
    this.touch(i); return d;
  }
  put(d) { const { i, x, y, z, nx, ny, nz } = d; V3.set(nx, ny, nz); V.set(Math.abs(ny) > 0.9 ? 1 : 0, Math.abs(ny) > 0.9 ? 0 : 1, 0).cross(V3).normalize(); V2.copy(V3).cross(V); const c = Math.cos(d.rot), s = Math.sin(d.rot), h = d.s / 2, w = h * d.sx; let k = i * 12; for (const [a, b] of [[-w, -h], [w, -h], [w, h], [-w, h]]) { const u = a * c - b * s, v = a * s + b * c; this.P[k] = x + V.x * u + V2.x * v + nx * d.off; this.P[k + 1] = y + V.y * u + V2.y * v + ny * d.off; this.P[k + 2] = z + V.z * u + V2.z * v + nz * d.off; this.N[k] = nx; this.N[k + 1] = ny; this.N[k + 2] = nz; k += 3; } }
  touch(i) { const g = this.g.attributes; for (const [n, c] of [['position', 12], ['normal', 12], ['uv', 8], ['color', 12]]) { g[n].addUpdateRange(i * c, c); g[n].needsUpdate = true; } }
  update(dt) { for (let k = this.grow.length - 1; k >= 0; k--) { const g = this.grow[k]; g.t += dt; const f = Math.min(1, g.t / g.dur); g.s = lerp(g.from, g.to, 1 - (1 - f) ** 3); this.put(g); const a = this.g.attributes.position; a.addUpdateRange(g.i * 12, 12); a.needsUpdate = true; if (f >= 1) this.grow.splice(k, 1); } }
  clear() { this.P.fill(0); this.g.attributes.position.clearUpdateRanges(); this.g.attributes.position.needsUpdate = true; this.grow.length = 0; }
}

class Smoke { // weiche Wolken als Punkte
  constructor(scene, max) {
    this.max = max; this.a = []; const g = this.g = new THREE.BufferGeometry(); this.P = new Float32Array(max * 3); this.D = new Float32Array(max * 4); this.E = new Float32Array(max * 2); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); g.setAttribute('d', new THREE.BufferAttribute(this.D, 4)); g.setAttribute('e', new THREE.BufferAttribute(this.E, 2)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: softTex() }, h: { value: 500 }, amb: { value: new THREE.Color(0.5, 0.5, 0.55) } },
      vertexShader: 'attribute vec4 d; attribute vec2 e; varying vec4 vD; varying float vR; uniform float h; void main(){ vD = d; vR = e.y; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = min(900.0, e.x * h * projectionMatrix[1][1] / max(0.2, -p.z)); }',
      fragmentShader: 'varying vec4 vD; varying float vR; uniform sampler2D t; uniform vec3 amb; void main(){ vec2 q = gl_PointCoord - 0.5; float s = sin(vR), c = cos(vR); q = mat2(c, -s, s, c) * q; if (dot(q, q) > 0.25) discard; float glow = step(1.0, vD.a); float a = texture2D(t, q + 0.5).a * fract(vD.a * 0.999); gl_FragColor = vec4(vD.rgb * mix(amb, vec3(1.0), glow) * a, glow > 0.5 ? 0.0 : a); }' });
    this.pts = new THREE.Points(g, this.m); this.pts.frustumCulled = false; this.pts.renderOrder = 7; scene.add(this.pts);
  }
  spawn(o) { if (this.a.length >= this.max) this.a.shift(); this.a.push(o); }
  update(dt, h) {
    this.m.uniforms.h.value = h; const a = this.a; let n = 0; for (let i = a.length - 1; i >= 0; i--) { a[i].t += dt; if (a[i].t >= a[i].life) a.splice(i, 1); }
    for (const p of a) { const k = p.t / p.life; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 1 - dt * 1.6; p.vz *= 1 - dt * 1.6; p.vy *= 1 - dt * (p.drag || 0.7); this.P.set([p.x, p.y, p.z], n * 3); const al = p.a * Math.min(1, k * 8) * (1 - k); this.D.set([p.r, p.g, p.b, Math.min(0.98, al) + (p.glow ? 1 : 0)], n * 4); this.E.set([p.s0 + (p.s1 - p.s0) * Math.sqrt(k), p.rot + p.spin * p.t], n * 2); n++; }
    const g = this.g; g.setDrawRange(0, n); this.pts.visible = n > 0; for (const k of ['position', 'd', 'e']) g.attributes[k].needsUpdate = true;
  }
}

const WALLFILTER = (b) => b.on && b.kind !== 'glass' && b.bullets;
export class FX {
  constructor(level, k = 1) {
    this.L = level; this.scene = level.scene; this.world = level.world; this.k = k; this.gore = 1; const s = this.scene, n = (x) => Math.max(8, Math.round(x * k));
    const std = (o, key) => lit(new THREE.MeshStandardMaterial(o), key || 'fx');
    this.blood_ = new Pool(s, new THREE.IcosahedronGeometry(1, 0), std({ color: 0xffffff, roughness: 0.18, metalness: 0, emissive: 0x200000 }), n(700), { stretch: 0.16 });
    this.chunk = new Pool(s, new THREE.DodecahedronGeometry(1, 0), std({ color: 0xffffff, roughness: 0.3 }), n(150), { shadow: true });
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.4, 0, 0.6, -0.3, 0, 0.0, 0.7, 0], 3)); tri.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2));
    this.shard = new Pool(s, tri, std({ color: 0xffffff, roughness: 0.06, metalness: 0.65, side: THREE.DoubleSide, emissive: 0x0c1418 }), n(320));
    this.bill = new Pool(s, new THREE.PlaneGeometry(1, 0.5), std({ map: billTex(), roughness: 0.9, side: THREE.DoubleSide, emissive: 0x1a2a18 }), n(420));
    this.pap = new Pool(s, new THREE.PlaneGeometry(0.75, 1), std({ color: 0xffffff, roughness: 0.95, side: THREE.DoubleSide }), n(200));
    this.bit = new Pool(s, new THREE.BoxGeometry(1, 1, 1), std({ color: 0xffffff, roughness: 0.35 }), n(220), { shadow: true });
    this.coin = new Pool(s, new THREE.CylinderGeometry(1, 1, 0.16, 12), std({ color: 0xffffff, roughness: 0.22, metalness: 1 }), n(200));
    this.spark = new Pool(s, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), n(320), { stretch: 1.0, order: 8 });
    this.dec = new Decals(s, n(620)); this.smoke_ = new Smoke(s, n(170)); this.gibs = []; this.spurts = []; this.trails = []; this.rings = []; this.rain = 0; this.rainAt = null; this.time = 0; this.late = [];
    this.trGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5); this.ringGeo = new THREE.RingGeometry(0.82, 1, 48).rotateX(-PI / 2);
  }
  bloodCol() { return this.gore === 0 ? PARTY[Math.floor(R() * 6)] : R() < 0.5 ? 0x7a0306 : 0x930509; }
  splatCol() { return this.gore === 0 ? PARTY[Math.floor(R() * 6)] : R() < 0.5 ? 0x46020a : 0x5c0408; }
  // Fleck an Wand oder Boden in Richtung dir
  splat(x, y, z, dx, dy, dz, max, size, cell) {
    const h = this.world.ray(x, y, z, dx, dy, dz, max, WALLFILTER); if (!h) return false; const b = h.box; if (b.hx && !b.floor) { const m = Math.min(Math.abs(h.ny) > 0.5 ? Math.min(b.hx, b.hz) : Math.min(b.hy, Math.max(b.hx, b.hz)), 9) * 2.2; size = Math.min(size, Math.max(0.10, m)); }
    const g = Math.abs(h.ny) > 0.5; this.dec.add(h.x, h.y, h.z, h.nx, h.ny, h.nz, size, this.splatCol(), cell, g ? undefined : RS() * 0.4 + (cell >= 6 && cell < 11 ? -PI / 2 : 0)); return h;
  }
  blood(p, dir, amt = 1, speed = 4) {
    const g = this.gore === 2 ? 1.7 : 1, n = Math.round(16 * amt * g * this.k); const d = V3.copy(dir); if (d.lengthSq() < 0.01) d.set(0, 1, 0); d.normalize(); const dx = d.x, dy = d.y, dz = d.z;
    for (let i = 0; i < n; i++) { const s = speed * (0.25 + R() * 1.1), sp = 0.55; const q = this.blood_.spawn(p.x + RS() * 0.05, p.y + RS() * 0.05, p.z + RS() * 0.05, (dx + RS() * sp) * s, (dy + RS() * sp + 0.35) * s, (dz + RS() * sp) * s, 0.008 + R() * R() * 0.028 * (0.8 + amt * 0.2), 2.2, this.bloodCol()); q.lead = i % 3 === 0; }
    const m = Math.min(3, Math.ceil(amt * g)); const px = p.x, py = p.y, pz = p.z; for (let i = 0; i < m; i++) { V.set(dx + RS() * 0.35, dy + RS() * 0.35 - 0.12, dz + RS() * 0.35).normalize(); const vx = V.x, vy = V.y, vz = V.z; this.late.push({ t: 0.08 + R() * 0.12, f: () => this.splat(px, py, pz, vx, vy, vz, 2.6 + amt, 0.35 + R() * 0.55 * Math.min(2, amt * g), i % 2 ? 6 + Math.floor(R() * 5) : undefined) }); }
    if (this.gore) this.puff(p, 0x5a0408, 0.30 + amt * 0.08, 0.32, 0.5, 2);
  }
  puddle(x, y, z, size = 1.1, dur = 5) { const gy = this.world.ground(x, z, y + 0.3, 0.5); if (gy < -50) return; const d = this.dec.add(x, gy, z, 0, 1, 0, 0.1, this.gore === 0 ? PARTY[Math.floor(R() * 6)] : 0x3a0106, 11 + Math.floor(R() * 5)); d.t = 0; d.dur = dur; d.from = 0.12; d.to = size * (this.gore === 2 ? 1.5 : 1); this.dec.grow.push(d); }
  drip(x, y, z, size = 0.14) { this.splat(x, y + 0.2, z, 0, -1, 0, 3, size); }
  foot(x, y, z, yaw) { this.dec.add(x, y, z, 0, 1, 0, 0.26, 0x4a0308, 13, yaw, 0.42); }
  meat(p, n = 6, sp = 4, dir) { if (!this.gore) return this.confetti(p, n * 6); n = Math.round(n * this.k * (this.gore === 2 ? 1.6 : 1)); for (let i = 0; i < n; i++) { const c = R(); const q = this.chunk.spawn(p.x + RS() * 0.1, p.y + RS() * 0.1, p.z + RS() * 0.1, RS() * sp + (dir ? dir.x * sp : 0), R() * sp * 1.1 + 1, RS() * sp + (dir ? dir.z * sp : 0), 0.02 + R() * 0.045, 14 + R() * 8, c < 0.6 ? 0x7a0a10 : c < 0.8 ? 0xa8453a : 0xd9b8a0); q.lead = true; } }
  teeth(p, dir, n = 3) { for (let i = 0; i < n; i++) this.bit.spawn(p.x, p.y, p.z, dir.x * 2.4 + RS() * 1.6, 1.5 + R() * 2, dir.z * 2.4 + RS() * 1.6, 0.011 + R() * 0.006, 12, 0xf6efd8); }
  confetti(p, n = 30, sp = 5) { for (let i = 0; i < n * this.k; i++) { const q = this.pap.spawn(p.x, p.y, p.z, RS() * sp, R() * sp + 2, RS() * sp, 0.03 + R() * 0.03, 7 + R() * 5, PARTY[Math.floor(R() * 6)]); q.fl = 0.5; } }
  debris(p, n, sp, col, size = 0.05) { for (let i = 0; i < n * this.k; i++) this.bit.spawn(p.x + RS() * 0.1, p.y + RS() * 0.1, p.z + RS() * 0.1, RS() * sp, R() * sp, RS() * sp, size * (0.4 + R()), 6 + R() * 5, Array.isArray(col) ? col[Math.floor(R() * col.length)] : col); }
  glass(p, yaw, w, h, vel, n = 60) { const c = Math.cos(yaw), s = Math.sin(yaw); for (let i = 0; i < n * this.k; i++) { const u = RS() * w / 2, v = RS() * h / 2; const q = this.shard.spawn(p.x + u * c, p.y + v, p.z - u * s, (vel ? vel.x : 0) * (0.4 + R()) + RS() * 1.4, R() * 1.6 + (vel ? vel.y || 0 : 0), (vel ? vel.z : 0) * (0.4 + R()) + RS() * 1.4, 0.03 + R() * R() * 0.16, 9 + R() * 8, 0xbfe0ec); q.lead = false; } }
  bottle(p, dir, col = 0x2f6a3a) { for (let i = 0; i < 22 * this.k; i++) this.shard.spawn(p.x, p.y, p.z, (dir ? dir.x * 2 : 0) + RS() * 3, R() * 3, (dir ? dir.z * 2 : 0) + RS() * 3, 0.018 + R() * 0.035, 9 + R() * 4, col); for (let i = 0; i < 16 * this.k; i++) this.blood_.spawn(p.x, p.y, p.z, RS() * 3, R() * 4, RS() * 3, 0.006 + R() * 0.014, 1.2, 0xe8c860); }
  money(p, n = 20, sp = 3, up = 3) { for (let i = 0; i < n * this.k; i++) { const q = this.bill.spawn(p.x + RS() * 0.2, p.y + RS() * 0.2, p.z + RS() * 0.2, RS() * sp, R() * up + up * 0.4, RS() * sp, 0.15, 16 + R() * 10); q.fl = 1; } }
  paper(p, n = 12, sp = 3, up = 3) { for (let i = 0; i < n * this.k; i++) { const q = this.pap.spawn(p.x + RS() * 0.2, p.y + RS() * 0.2, p.z + RS() * 0.2, RS() * sp, R() * up + up * 0.4, RS() * sp, 0.28, 14 + R() * 10, R() < 0.8 ? 0xf3efe2 : 0xf0e2a8); q.fl = 1; } }
  coins(p, n = 14, sp = 3) { for (let i = 0; i < n * this.k; i++) this.coin.spawn(p.x, p.y, p.z, RS() * sp, 1.5 + R() * sp, RS() * sp, 0.016 + R() * 0.007, 9 + R() * 4, R() < 0.7 ? 0xe0b040 : 0xc9ccd2); }
  sparks(p, dir, n = 14, col = 0xffc060, sp = 6) { for (let i = 0; i < n * this.k; i++) { COL.set(col).multiplyScalar(3 + R() * 5); const q = this.spark.spawn(p.x, p.y, p.z, dir.x * sp * R() + RS() * sp * 0.6, dir.y * sp * R() + R() * sp * 0.6, dir.z * sp * R() + RS() * sp * 0.6, 0.007 + R() * 0.006, 0.2 + R() * 0.5); q.c.copy(COL); } }
  puff(p, col = 0xcfcabc, size = 0.6, a = 0.35, life = 1.2, n = 4, o = {}) { COL.set(col); for (let i = 0; i < n; i++) this.smoke_.spawn({ x: p.x + RS() * size * 0.3, y: p.y + RS() * size * 0.2, z: p.z + RS() * size * 0.3, vx: RS() * (o.sp || 0.8) + (o.dx || 0), vy: (o.up === undefined ? 0.5 : o.up) * (0.5 + R()), vz: RS() * (o.sp || 0.8) + (o.dz || 0), t: 0, life: life * (0.7 + R() * 0.6), a, s0: size * 0.5, s1: size * (o.grow || 1.9), r: COL.r, g: COL.g, b: COL.b, rot: R() * TAU, spin: RS() * 0.6, glow: o.glow }); }
  fireball(p, size = 1, n = 8) { this.puff(p, 0xff7a20, size, 0.9, 0.42, n, { glow: true, sp: 2.4, up: 1.4 }); this.puff(p, 0xffd070, size * 0.6, 0.9, 0.24, 4, { glow: true, sp: 1 }); this.puff(p, 0x2a2624, size * 1.4, 0.6, 1.9, n, { sp: 1.6, up: 1.2 }); this.sparks(p, UP, 26, 0xffa040, 8); this.L.rig && this.L.rig.flash(p, 0xff8a30, 60, 0.3, 14); this.dec.add(p.x, Math.max(0, this.world.ground(p.x, p.z, p.y + 0.5, 1)), p.z, 0, 1, 0, size * 2.2, 0x0c0a0a, 12); this.ring(p, size * 3.4, 0xffb060); }
  ring(p, r, col = 0xffffff, dur = 0.35) { COL.set(col).multiplyScalar(2); const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: COL, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.position.set(p.x, p.y + 0.06, p.z); m.renderOrder = 8; this.scene.add(m); this.rings.push({ m, r, t: 0, dur }); }
  tracer(a, b, col = 0xffe0a0, w = 0.012, life = 0.07) { COL.set(col).multiplyScalar(5); const m = new THREE.Mesh(this.trGeo, new THREE.MeshBasicMaterial({ color: COL, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.copy(a); m.lookAt(b); m.scale.set(w, w, a.distanceTo(b)); m.renderOrder = 8; this.scene.add(m); this.trails.push({ m, t: life, d: life }); }
  muzzle(p, dir, col = 0xffd080) { this.sparks(p, dir, 6, col, 7); this.puff(p, col, 0.22, 0.95, 0.07, 2, { glow: true, sp: 0.2, up: 0 }); this.L.rig && this.L.rig.flash(p, col, 14, 0.07); }
  spurt(getPos, dur = 2.5, k = 1) { this.spurts.push({ f: getPos, t: 0, dur, k, acc: 0 }); }
  // Körperteil abtrennen: unsichtbar am Körper, sichtbar als fliegendes Teil
  gib(ch, part, vel) {
    const G = gibGeometry(ch.type, part), jn = GIB_JOINT[part], b = ch.bones[B[jn]], m = new THREE.Mesh(G, charMaterial(ch.type.map)); m.material.userData.u.uBlood.value = this.gore ? 0.55 : 0; b.getWorldPosition(m.position); b.getWorldQuaternion(m.quaternion); m.scale.setScalar(ch.cfg.h); m.castShadow = true; this.scene.add(m);
    if (part === 'lower') b.scale.setScalar(1); else b.scale.setScalar(0.0001); if (this.gibs.length > 16) { const o = this.gibs.shift(); o.m.removeFromParent(); o.m.material.dispose(); }
    const g = { m, p: m.position, v: vel.clone(), w: new THREE.Vector3(RS() * 12, RS() * 12, RS() * 12), r: part === 'head' ? 0.13 : 0.08, t: 0, acc: 0, part, ch, rest: 0 }; if (part === 'head') { const c = new THREE.Vector3(0, 0.12, 0.01); g.c = c; } this.gibs.push(g); return g;
  }
  after(t, f) { this.late.push({ t, f }); }
  update(dt, viewH = 700) {
    this.time += dt; const W = this.world, gy = W.floorY;
    for (let i = this.late.length - 1; i >= 0; i--) { const l = this.late[i]; if ((l.t -= dt) <= 0) { this.late.splice(i, 1); l.f(); } }
    this.blood_.step(dt, (p) => {
      p.vy -= 11 * dt; const l = Math.hypot(p.vx, p.vy, p.vz) * dt; if (p.lead && l > 1e-4) { const k = dt / l, h = W.ray(p.x, p.y, p.z, p.vx * k, p.vy * k, p.vz * k, l + 0.02, WALLFILTER); if (h) { this.dec.add(h.x, h.y, h.z, h.nx, h.ny, h.nz, Math.min(0.42, 0.07 + p.s * 7 + R() * 0.08), this.splatCol(), Math.abs(h.ny) > 0.5 ? undefined : 6 + Math.floor(R() * 5), Math.abs(h.ny) > 0.5 ? undefined : -PI / 2 + RS() * 0.3); return false; } } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; return p.y > gy - 0.02 || !W.hasFloor(p.x, p.z);
    }); this.blood_.flush('dir');
    const solid = (bounce, rad, trail) => (p) => { if (p.rest) return p.y > W.killY; p.vy -= 13 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; spin(p, dt); V.set(p.x, p.y, p.z); const r = rad * p.s; const ox = p.x, oy = p.y, oz = p.z; if (W.pushSphere(V, r)) { const nx = V.x - ox, ny = V.y - oy, nz = V.z - oz, l = Math.hypot(nx, ny, nz) || 1, d = (p.vx * nx + p.vy * ny + p.vz * nz) / l; if (d < 0) { p.vx -= (1 + bounce) * d * nx / l; p.vy -= (1 + bounce) * d * ny / l; p.vz -= (1 + bounce) * d * nz / l; } p.x = V.x; p.y = V.y; p.z = V.z; p.vx *= 0.72; p.vz *= 0.72; p.wx *= 0.6; p.wy *= 0.6; p.wz *= 0.6; if (trail && p.lead && R() < 0.5) { this.dec.add(p.x, p.y - r * 0.9, p.z, 0, 1, 0, 0.08 + p.s * 4 * R(), this.splatCol()); } if (Math.hypot(p.vx, p.vy, p.vz) < 0.5 && ny > 0) p.rest = true; } return p.y > W.killY; };
    this.chunk.step(dt, solid(0.25, 0.8, true)); this.chunk.flush(); this.shard.step(dt, solid(0.35, 0.12)); this.shard.flush(); this.bit.step(dt, solid(0.35, 0.6)); this.bit.flush(); this.coin.step(dt, solid(0.45, 0.6)); this.coin.flush();
    const flut = (p) => { if (p.rest) return true; const t = this.time * 5 + p.ph; p.vx = damp(p.vx, Math.sin(t) * 0.5 * p.fl, 2.4, dt); p.vz = damp(p.vz, Math.cos(t * 0.83) * 0.5 * p.fl, 2.4, dt); p.vy = damp(p.vy, -0.9 - Math.sin(t * 1.3) * 0.45, 2.6, dt); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const k = dt * 0.4; p.wx *= 1 - k; p.wy *= 1 - k; p.wz *= 1 - k; spin(p, dt * 0.35); if (p.vy < 0) { const g = W.ground(p.x, p.z, p.y + 0.05, 0.1, 0.01); if (g > -50 && p.y < g + 0.012 + (p.ph % 1) * 0.012) { p.y = g + 0.008 + (p.ph % 1) * 0.012; p.q.setFromAxisAngle(V.set(1, 0, 0), -PI / 2 + RS() * 0.07); Q2.setFromAxisAngle(UP, p.ph * 7); p.q.premultiply(Q2); p.rest = true; } } return p.y > W.killY; };
    this.bill.step(dt, flut); this.bill.flush(); this.pap.step(dt, flut); this.pap.flush();
    this.spark.step(dt, (p) => { p.vy -= 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < gy + 0.01 && W.hasFloor(p.x, p.z)) { p.y = gy + 0.01; p.vy *= -0.4; p.vx *= 0.7; p.vz *= 0.7; } p.c.multiplyScalar(1 - dt * 2.5); return true; }); this.spark.flush('dir');
    if (this.rain > 0 && this.rainAt) { this.rainAcc = (this.rainAcc || 0) + dt * this.rain; while (this.rainAcc > 1) { this.rainAcc--; const q = this.bill.spawn(this.rainAt.x + RS() * 7, this.rainAt.y + 3 + R(), this.rainAt.z + RS() * 7, 0, -0.5, 0, 0.15, 14); q.fl = 1; } }
    for (let i = this.gibs.length - 1; i >= 0; i--) {
      const g = this.gibs[i]; g.t += dt; if (g.p.y < W.killY || g.t > 40) { g.m.removeFromParent(); g.m.material.dispose(); this.gibs.splice(i, 1); continue; } if (g.rest > 0.4) continue; g.v.y -= 13 * dt; g.p.addScaledVector(g.v, dt);
      Q.set(g.w.x * dt * 0.5, g.w.y * dt * 0.5, g.w.z * dt * 0.5, 0).multiply(g.m.quaternion); const mq = g.m.quaternion; mq.set(mq.x + Q.x, mq.y + Q.y, mq.z + Q.z, mq.w + Q.w).normalize(); V.copy(g.p); if (g.c) V.add(V2.copy(g.c).applyQuaternion(mq)); V3.copy(V); if (W.pushSphere(V, g.r)) { V3.subVectors(V, V3); const l = V3.length() || 1; V3.divideScalar(l); const d = g.v.dot(V3); if (d < 0) { g.v.addScaledVector(V3, -1.42 * d); if (d < -2 && this.onThud) this.onThud(g.p, -d); if (d < -1) this.dec.add(V.x, V.y - g.r * 0.98, V.z, 0, 1, 0, 0.2 + R() * 0.25, this.splatCol()); } g.p.add(V3.multiplyScalar(l)); g.v.multiplyScalar(0.94); g.w.x = damp(g.w.x, g.v.z / g.r, 6, dt); g.w.z = damp(g.w.z, -g.v.x / g.r, 6, dt); g.w.y *= 0.9; if (g.v.length() < 0.35) { g.rest += dt; g.w.multiplyScalar(0.8); } else g.rest = 0; }
      g.acc += dt; if (g.acc > 0.05 && g.t < 2 && g.v.length() > 1) { g.acc = 0; const q = this.blood_.spawn(g.p.x, g.p.y, g.p.z, g.v.x * 0.3 + RS(), g.v.y * 0.3 + RS(), g.v.z * 0.3 + RS(), 0.012 + R() * 0.012, 2, this.bloodCol()); q.lead = true; }
    }
    for (let i = this.spurts.length - 1; i >= 0; i--) { const s = this.spurts[i]; s.t += dt; if (s.t > s.dur) { this.spurts.splice(i, 1); continue; } const e = (0.35 + 0.65 * Math.abs(Math.sin(s.t * 7))) * (1 - s.t / s.dur); s.acc += dt * 60 * e * s.k * this.k * (this.gore === 2 ? 1.6 : 1); const P = s.f(V2, V3); if (P === false) { this.spurts.splice(i, 1); continue; } while (s.acc > 1) { s.acc--; const f = 1.6 + e * 3; const q = this.blood_.spawn(V2.x, V2.y, V2.z, V3.x * f + RS() * 0.5, V3.y * f + RS() * 0.5, V3.z * f + RS() * 0.5, 0.008 + R() * 0.018, 2, this.bloodCol()); q.lead = R() < 0.35; } }
    for (let i = this.trails.length - 1; i >= 0; i--) { const t = this.trails[i]; t.t -= dt; t.m.material.opacity = clamp(t.t / t.d); if (t.t <= 0) { t.m.removeFromParent(); t.m.material.dispose(); this.trails.splice(i, 1); } }
    for (let i = this.rings.length - 1; i >= 0; i--) { const t = this.rings[i]; t.t += dt; const k = t.t / t.dur; t.m.scale.setScalar(t.r * (1 - (1 - k) ** 2) + 0.05); t.m.material.opacity = 1 - k; if (k >= 1) { t.m.removeFromParent(); t.m.material.dispose(); this.rings.splice(i, 1); } }
    this.dec.update(dt); this.smoke_.update(dt, viewH);
  }
  clear() { for (const k of ['blood_', 'chunk', 'shard', 'bill', 'pap', 'bit', 'coin', 'spark']) this[k].clear(); for (const g of this.gibs) { g.m.removeFromParent(); g.m.material.dispose(); } this.gibs.length = 0; this.spurts.length = 0; this.dec.clear(); this.smoke_.a.length = 0; this.late.length = 0; }
  dispose() { this.clear(); for (const k of ['blood_', 'chunk', 'shard', 'bill', 'pap', 'bit', 'coin', 'spark']) { this[k].mesh.dispose(); this[k].mesh.geometry.dispose(); this[k].mesh.material.dispose(); } this.dec.g.dispose(); this.smoke_.g.dispose(); }
}
