// Bad Rendite bei Nacht: Hochhausfassade mit Zimmern hinter den Scheiben, Stadt, Himmel, Straße, Feuerwerk.
import * as THREE from '../../vendor/three.module.min.js';
import { makeRng, clamp, TAU, PI } from '../core/util.js';
import { canvasTex } from './textures.js';

const V = new THREE.Vector3(), R = Math.random;
export const CITY = { time: { value: 0 }, scroll: { value: 0 }, flash: { value: new THREE.Color(0, 0, 0) }, fog: { value: new THREE.Color(0x0d0a1e) }, fogR: { value: new THREE.Vector2(40, 190) }, top: { value: 1e5 } };
const COMMON = /* glsl */`
precision highp float;
uniform float uTime; uniform vec3 uFlash, uFog; uniform vec2 uFogR;
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 fogIt(vec3 c, float d){ return mix(c, uFog + uFlash * 0.05, smoothstep(uFogR.x, uFogR.y, d)); }
vec3 lampCol(float k){ return k < .45 ? vec3(1.0, .72, .38) : k < .75 ? vec3(1.0, .88, .66) : k < .9 ? vec3(.62, .82, 1.0) : vec3(.55, 1.0, .7); }`;
const FACADE_V = /* glsl */`varying vec3 vW; varying vec3 vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
const FACADE_F = COMMON + /* glsl */`
varying vec3 vW; varying vec3 vN; uniform float uScroll, uTop; uniform vec2 uCell; uniform float uLit;
void main(){
  if (vW.y > uTop) discard;
  vec3 rd = normalize(vW - cameraPosition); float dist = distance(vW, cameraPosition);
  vec3 T = abs(vN.z) > .5 ? vec3(1., 0., 0.) : vec3(0., 0., 1.);
  vec2 p = vec2(dot(vW, T), vW.y - uScroll), c = floor(p / uCell), f = p - c * uCell;
  float seed = h2(c + 17.3), seed2 = h2(c * 1.7 + 4.1), seed3 = h2(c.yx + 91.7);
  float inX = min(f.x, uCell.x - f.x), fw = fwidth(p.x) + fwidth(p.y) * .5;
  float glass = smoothstep(.055, .055 + fw, inX) * smoothstep(.62, .62 + fw, f.y) * smoothstep(.10, .10 + fw, uCell.y - f.y);
  // Zimmer hinter der Scheibe
  vec3 d = vec3(dot(rd, T), rd.y, -abs(dot(rd, vN))); float D = 3.6 + seed2 * 3.0; vec3 o = vec3(f, 0.);
  vec3 room = vec3(uCell.x, uCell.y - .2, D);
  float tx = d.x > 0. ? (room.x - o.x) / d.x : -o.x / min(d.x, -1e-4), ty = d.y > 0. ? (room.y - o.y) / d.y : -o.y / min(d.y, -1e-4), tz = room.z / max(-d.z, 1e-4);
  float t = min(tx, min(ty, tz)); vec3 q = o + d * t; float dep = -q.z;
  float lit = step(1. - uLit, seed); vec3 lc = lampCol(seed2);
  float party = step(.93, seed3), tv = step(.86, seed3) * (1. - party);
  if (party > .5) lc = .5 + .5 * cos(uTime * 7. + seed * 40. + vec3(0., 2.1, 4.2)); if (tv > .5) lc = vec3(.35, .5, 1.) * (.5 + .5 * h1(floor(uTime * 9.) + seed * 99.));
  vec3 wall = mix(vec3(.62, .55, .44), .35 + .45 * vec3(h1(seed * 9.), h1(seed * 19.), h1(seed * 29.)), .45); vec3 col;
  if (t == ty) col = d.y < 0. ? wall * .45 * (.8 + .2 * step(.5, fract(q.x * 2.))) : vec3(.8); else if (t == tz) { col = wall; vec2 w = q.xy; if (abs(w.x - room.x * .5) < .42 && abs(w.y - 1.75) < .3) col = mix(vec3(.12, .10, .08), vec3(h1(seed3 * 7.), h1(seed3 * 11.), h1(seed3 * 13.)), step(abs(w.x - room.x * .5), .37) * step(abs(w.y - 1.75), .25)); } else col = wall * .8;
  vec3 L = vec3(room.x * .5, room.y - .25, -D * .45); float ld = distance(q, L); col *= lc * (1.9 / (1. + ld * ld * .55)) ; if (t == ty && d.y > 0. && length((q.xz - L.xz) * vec2(1., 1.)) < .34) col = lc * 5.;
  // Schreibtisch und Mensch als Schattenriss
  float dz = 1.1 + seed3 * .9, tp = dz / max(-d.z, 1e-4); if (tp < t && seed3 < .8) { vec2 w = (o + d * tp).xy; float cx = room.x * (.3 + .4 * seed2), wob = sin(uTime * (1. + seed * 2.) + seed * 50.) * .05; float desk = step(abs(w.x - cx), .75) * step(w.y, .78) * step(.70, w.y) + step(abs(abs(w.x - cx) - .68), .04) * step(w.y, .75);
    float up = step(.6, seed); vec2 hd = w - vec2(cx + wob, up > .5 ? 1.62 : 1.28); float man = step(length(hd * vec2(1., .85)), .13) + step(length((hd - vec2(0., -.42)) * vec2(1., .55)), .24) + (up > .5 ? step(abs(hd.x), .15) * step(hd.y, -.4) : 0.); if (party > .5) man += step(abs(abs(hd.x) - .22 - .12 * (hd.y + .1)), .045) * step(-.2, hd.y) * step(hd.y, .35);
    col = mix(col, vec3(.02, .018, .03) + lc * .05, clamp(max(desk * step(seed3, .55), man * step(seed3, .62)), 0., 1.)); }
  float blind = step(.72, h1(seed * 77.)) * step(uCell.y - .1 - (uCell.y - .7) * (.25 + .6 * seed3), f.y); col = mix(col, lc * .42 * (.55 + .45 * step(.4, fract(f.y * 11.))), blind * .92);
  vec3 dark = vec3(.012, .014, .028); col = mix(dark + col * .035, col * .88, lit);
  // Spiegelung von Himmel und Feuerwerk
  vec3 n = vN; vec3 r = reflect(rd, n); float fr = .05 + .95 * pow(1. - max(dot(-rd, n), 0.), 4.); float hz = smoothstep(-.5, .35, r.y); vec3 sky = mix(vec3(.10, .07, .16), vec3(.035, .04, .12), hz); float bld = step(.35, h2(floor(vec2(atan(r.x, r.z) * 26., r.y * 40.)))) * step(r.y, .05); sky += vec3(.5, .36, .2) * bld * .22; sky += uFlash * (.10 + .5 * h2(c + floor(uTime * 3.)) * .4);
  col = mix(col, sky, clamp(fr, 0., .9));
  // Rahmen und Brüstung
  vec3 st = vec3(.030, .027, .036) * (1. + .5 * h2(floor(p * 7.))); st += uFlash * .035; float gold = step(inX, .055) * step(.62, f.y); st = mix(st, vec3(.30, .19, .055) * (.35 + .4 * fr) + uFlash * .06, gold); st *= .55 + .45 * smoothstep(0., .5, f.y);
  float line = smoothstep(.0, .035 + fw, abs(f.y - .62)); st *= line; col = mix(st, col, glass); float ao = 1. - .55 * smoothstep(.5, .0, uCell.y - .1 - f.y) * glass; col *= ao;
  gl_FragColor = vec4(fogIt(col, dist), 1.);
}`;
const CITY_V = /* glsl */`attribute vec4 aTone; varying vec3 vW, vL, vN; varying vec4 vT; void main(){ vec4 l = instanceMatrix * vec4(position, 1.0); vL = l.xyz; vN = normal; vT = aTone; vec4 w = modelMatrix * l; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const CITY_F = COMMON + /* glsl */`
varying vec3 vW, vL, vN; varying vec4 vT;
void main(){
  float dist = distance(vW, cameraPosition); vec3 col = vT.rgb * (.35 + .4 * step(.5, abs(vN.x))) + uFlash * .02 * (.5 + .5 * abs(vN.z));
  if (abs(vN.y) < .5) { vec2 p = vec2(abs(vN.x) > .5 ? vL.z : vL.x, vL.y), g = vec2(2.2 + vT.a, 3.3); vec2 c = floor(p / g), f = fract(p / g); float s = h2(c + vT.a * 91.), a = step(.18, f.x) * step(f.x, .82) * step(.28, f.y) * step(f.y, .84); float fd = smoothstep(260., 60., dist); vec3 w = lampCol(h2(c * 1.3 + 7.)) * (.5 + s); if (h2(c + 3.) > .985) w = (.5 + .5 * cos(uTime * 6. + s * 30. + vec3(0., 2., 4.))) * 1.6; col += w * a * step(.58, s) * (.45 + .55 * fd); }
  else { col += vec3(.05, .03, .06); vec2 q = abs(fract(vL.xz * .13) - .5); col *= .6 + .4 * step(.1, min(q.x, q.y)); }
  col += vec3(.30, .14, .05) * exp(-max(vL.y, 0.) * .055) * .55;
  gl_FragColor = vec4(fogIt(col, dist), 1.);
}`;
const SKY_F = COMMON + /* glsl */`
varying vec3 vD;
void main(){ vec3 d = normalize(vD); float y = d.y; vec3 c = mix(vec3(.17, .07, .11), vec3(.020, .024, .075), smoothstep(-.06, .5, y)); c = mix(c, uFog, smoothstep(.02, -.25, y)); vec2 g = floor(d.xz / (abs(y) + .25) * 90.); float s = h2(g); c += step(.9965, s) * smoothstep(.1, .5, y) * (.4 + .6 * sin(uTime * 3. + s * 900.)) * .7; c += uFlash * (.05 + .10 * smoothstep(.0, .5, y)); vec3 m = normalize(vec3(.42, .60, -.68)); float k = dot(d, m); c += vec3(1., .93, .75) * (smoothstep(.9988, .9991, k) * 2.2 + pow(max(k, 0.), 260.) * .22); gl_FragColor = vec4(c, 1.); }`;
const mat = (vs, fs, u = {}, o = {}) => new THREE.ShaderMaterial(Object.assign({ vertexShader: vs, fragmentShader: fs, uniforms: Object.assign({ uTime: CITY.time, uFlash: CITY.flash, uFog: CITY.fog, uFogR: CITY.fogR }, u), toneMapped: false }, o));
export function makeSky(scene) { const m = new THREE.Mesh(new THREE.SphereGeometry(380, 24, 16), mat('varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }', SKY_F, {}, { side: THREE.BackSide, depthWrite: false })); m.frustumCulled = false; m.renderOrder = -10; scene.add(m); return m; }
export function facadeMat(o = {}) { return mat(FACADE_V, FACADE_F, { uScroll: o.scroll || CITY.scroll, uTop: CITY.top, uCell: { value: new THREE.Vector2(o.w || 2.2, o.h || 3.5) }, uLit: { value: o.lit === undefined ? 0.5 : o.lit } }); }
export function makeCity(scene, o = {}) {
  const r = makeRng(o.seed || 44), n = o.n || 210, geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), tone = new Float32Array(n * 4), m = new THREE.InstancedMesh(geo, mat(CITY_V, CITY_F), n), M = new THREE.Matrix4(); let i = 0, guard = 0; const S = 21, hole = o.hole || ((x, z) => Math.abs(x) < 34 && z > -30 && z < 52);
  while (i < n && guard++ < 6000) { const gx = r.int(-11, 11), gz = r.int(-11, 11), x = gx * S + r.range(-2, 2), z = gz * S + r.range(-2, 2) + 10; if (hole(x, z)) continue; const far = Math.hypot(x, z) / 230, h = r.range(14, 60) + (r.chance(0.28) ? r.range(20, 90) : 0) * (1 - far * 0.4), w = r.range(9, 16), d = r.range(9, 16); M.makeScale(w, h, d).setPosition(x, 0, z); m.setMatrixAt(i, M); const t = r.range(0.010, 0.035); tone.set([t * 1.2, t, t * 1.5, r()], i * 4); i++; }
  m.count = i; geo.setAttribute('aTone', new THREE.InstancedBufferAttribute(tone, 4)); m.frustumCulled = false; const G = new THREE.Group(); G.add(m); scene.add(G); return G;
}
// Der Platz vor dem Haus, von oben. Hier endet alles.
export function streetTex() {
  return canvasTex(2048, 2048, (g, w) => {
    const r = makeRng(12), k = w / 160, X = (x) => (x + 80) * k, Z = (z) => (z + 80) * k; g.fillStyle = '#17161c'; g.fillRect(0, 0, w, w); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,240,220'},.06)`; g.fillRect(r() * w, r() * w, 3, 3); }
    const road = (x0, z0, x1, z1) => { g.fillStyle = '#0f0f14'; g.fillRect(X(x0), Z(z0), (x1 - x0) * k, (z1 - z0) * k); }; road(-80, 26, 80, 44); road(-46, -80, -30, 80); road(30, -80, 46, 80); g.fillStyle = '#cfc9b0'; for (let i = -80; i < 80; i += 6) { g.fillRect(X(i), Z(34.7), 3 * k, 0.5 * k); g.fillRect(X(-38.3), Z(i), 0.5 * k, 3 * k); g.fillRect(X(37.7), Z(i), 0.5 * k, 3 * k); } for (let i = 0; i < 9; i++) g.fillRect(X(-6 + i * 1.5), Z(27), 0.8 * k, 16 * k);
    g.fillStyle = '#2b2732'; g.fillRect(X(-28), Z(0), 56 * k, 25 * k); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 2; for (let x = -28; x <= 28; x += 2) { g.beginPath(); g.moveTo(X(x), Z(0)); g.lineTo(X(x), Z(25)); g.stroke(); } for (let z = 0; z <= 25; z += 2) { g.beginPath(); g.moveTo(X(-28), Z(z)); g.lineTo(X(28), Z(z)); g.stroke(); }
    // Einfahrt der Feuerwehr
    g.save(); g.fillStyle = '#e8e2d0'; g.font = `900 ${3.4 * k}px "Arial Black", Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FEUERWEHR', X(0), Z(9.5)); g.fillText('ZUFAHRT', X(0), Z(13.5)); g.strokeStyle = '#e8b020'; g.lineWidth = 0.4 * k; g.strokeRect(X(-14), Z(4), 28 * k, 14 * k); for (let i = -14; i < 14; i += 2) { g.beginPath(); g.moveTo(X(i), Z(18)); g.lineTo(X(i + 2), Z(16)); g.stroke(); } g.restore();
    // Laternen, parkende Autos, Menschen
    const glow = (x, z, rad, c) => { const q = g.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), rad * k); q.addColorStop(0, c); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = q; g.fillRect(X(x - rad), Z(z - rad), rad * 2 * k, rad * 2 * k); g.globalCompositeOperation = 'source-over'; };
    for (let i = -72; i < 80; i += 18) { glow(i, 24.6, 9, 'rgba(255,170,80,.5)'); glow(i + 9, 46, 9, 'rgba(255,170,80,.45)'); glow(-47.5, i, 8, 'rgba(255,170,80,.4)'); glow(47.5, i, 8, 'rgba(255,170,80,.4)'); }
    const car = (x, z, a, c) => { g.save(); g.translate(X(x), Z(z)); g.rotate(a); g.fillStyle = c; g.fillRect(-2.2 * k, -0.9 * k, 4.4 * k, 1.8 * k); g.fillStyle = '#0a0c12'; g.fillRect(-1.1 * k, -0.75 * k, 2.3 * k, 1.5 * k); g.fillStyle = '#fff4c0'; g.fillRect(2.0 * k, -0.8 * k, 0.3 * k, 0.4 * k); g.fillRect(2.0 * k, 0.4 * k, 0.3 * k, 0.4 * k); g.restore(); }; const cc = ['#7a1a1a', '#2a4a7a', '#d8d4c8', '#1a1a1e', '#8a7a3a', '#3a5a3a']; for (let i = 0; i < 46; i++) { const v = r() < 0.4; car(v ? r.pick([-44.6, -31.4, 31.4, 44.6]) : r.range(-78, 78), v ? r.range(-78, 78) : r.pick([27.2, 42.8]), v ? PI / 2 : 0, r.pick(cc)); }
    car(-9, 21.5, 0.1, '#e8e4d8'); g.fillStyle = '#20b020'; g.fillRect(X(-10.4), Z(20.9), 3 * k, 0.5 * k); for (let i = 0; i < 130; i++) { const x = r.range(-26, 26), z = r.range(19, 25.6); g.fillStyle = r.pick(['#d8b090', '#2a2a34', '#a03030', '#e0d8c0', '#30508a', '#c09030']); g.beginPath(); g.arc(X(x), Z(z), 0.36 * k, 0, 7); g.fill(); g.fillStyle = '#1a120c'; g.beginPath(); g.arc(X(x), Z(z), 0.18 * k, 0, 7); g.fill(); }
  }, { clamp: true, aniso: 16 });
}
export function makeStreet(scene) { const t = streetTex(), m = new THREE.Mesh(new THREE.PlaneGeometry(160, 160).rotateX(-PI / 2), mat('varying vec2 vU; varying vec3 vW; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', COMMON + 'varying vec2 vU; varying vec3 vW; uniform sampler2D tM; void main(){ vec3 c = texture2D(tM, vU).rgb; c = c * c * 1.5 + uFlash * .03; float dist = distance(vW, cameraPosition); gl_FragColor = vec4(mix(c, uFog + uFlash * .05, smoothstep(uFogR.x * 1.6, uFogR.y * 1.35, dist) * .85), 1.); }', { tM: { value: t } })); m.frustumCulled = false; scene.add(m); m.tex = t; return m; }

// ---- Feuerwerk ----------------------------------------------------------------
const COLS = [[1, 0.25, 0.12], [1, 0.75, 0.2], [0.3, 1, 0.45], [0.35, 0.6, 1], [1, 0.35, 0.9], [1, 0.95, 0.8]];
export class Fireworks {
  constructor(scene, n = 2600) {
    this.n = n; this.i = 0; this.pos = new Float32Array(n * 3).fill(0); this.col = new Float32Array(n * 4); this.vel = new Float32Array(n * 3); this.life = new Float32Array(n * 2); const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(this.col, 4)); this.m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uH: { value: 700 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, vertexShader: 'attribute vec4 aCol; varying vec4 vC; uniform float uH; void main(){ vC = aCol; vec4 p = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = aCol.a <= 0.0 ? 0.0 : clamp(uH * 0.5 / max(-p.z, 1.0), 1.6, 26.0); }', fragmentShader: 'varying vec4 vC; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = max(0., 1. - d); gl_FragColor = vec4(vC.rgb * vC.a * (a * a * 5. + smoothstep(.35, .0, d) * 5.), 1.); }' })); this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m); this.rockets = []; this.next = 0.5; this.rate = 1; this.flash = new THREE.Color(0, 0, 0); this.area = null; this.onBurst = null;
  }
  spark(x, y, z, vx, vy, vz, c, life, k = 1) { const i = this.i = (this.i + 1) % this.n; this.pos.set([x, y, z], i * 3); this.vel.set([vx, vy, vz], i * 3); this.col.set([c[0] * k, c[1] * k, c[2] * k, 1], i * 4); this.life[i * 2] = this.life[i * 2 + 1] = life; }
  burst(p, o = {}) { const c = o.col || COLS[(R() * COLS.length) | 0], c2 = R() < 0.4 ? COLS[(R() * COLS.length) | 0] : c, N = o.n || 90, sp = (o.sp || 15) * (0.8 + R() * 0.5), kind = R(); for (let i = 0; i < N; i++) { const a = R() * TAU, u = R() * 2 - 1, s = Math.sqrt(1 - u * u), k = kind < 0.25 ? 1 : kind < 0.5 ? (i % 2 ? 1 : 0.5) : 0.35 + R() * 0.65, v = sp * k; this.spark(p.x, p.y, p.z, Math.cos(a) * s * v, u * v + 1.5, Math.sin(a) * s * v, i % 2 ? c : c2, (o.life || 1.7) * (0.7 + R() * 0.6), 1.1); } const q = o.flash === undefined ? 1 : o.flash; this.flash.r += c[0] * q; this.flash.g += c[1] * q; this.flash.b += c[2] * q; if (this.onBurst) this.onBurst(p, c); }
  rocket(p, v, t, o) { this.rockets.push({ p: p.clone(), v: v.clone(), t, o }); }
  update(dt, h) {
    const P = this.pos, W = this.vel, L = this.life, C = this.col, dr = Math.exp(-dt * 1.35), up = this.lift || 0; for (let i = 0; i < this.n; i++) { if (L[i * 2] <= 0) continue; L[i * 2] -= dt; const k = i * 3; W[k] *= dr; W[k + 1] = W[k + 1] * dr - 3.4 * dt; W[k + 2] *= dr; P[k] += W[k] * dt; P[k + 1] += (W[k + 1] + up) * dt; P[k + 2] += W[k + 2] * dt; const u = Math.max(0, L[i * 2] / L[i * 2 + 1]); C[i * 4 + 3] = u > 0.25 ? 1 : u * 4 * (R() < 0.7 ? 1 : 0.3); if (L[i * 2] <= 0) C[i * 4 + 3] = 0; }
    for (let j = this.rockets.length - 1; j >= 0; j--) { const q = this.rockets[j]; q.t -= dt; q.p.addScaledVector(q.v, dt); q.p.y += up * dt; this.spark(q.p.x, q.p.y, q.p.z, (R() - 0.5) * 1.5, -4, (R() - 0.5) * 1.5, [1, 0.7, 0.35], 0.45, 0.7); if (q.t <= 0) { this.burst(q.p, q.o); this.rockets.splice(j, 1); } }
    if (this.area && this.rate > 0 && (this.next -= dt) <= 0) { this.next = (0.25 + R() * 0.8) / this.rate; const a = this.area(V); this.rocket(V.set(a.x, a.y - 26, a.z), new THREE.Vector3((R() - 0.5) * 4, 24, (R() - 0.5) * 4), 1.0 + R() * 0.3, {}); }
    const f = Math.exp(-dt * 4.2); this.flash.multiplyScalar(f); CITY.flash.value.copy(this.flash); this.g.attributes.position.needsUpdate = true; this.g.attributes.aCol.needsUpdate = true; if (h) this.m.material.uniforms.uH.value = h;
  }
  dispose() { this.m.removeFromParent(); this.g.dispose(); this.m.material.dispose(); }
}
void clamp;
