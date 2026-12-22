// Bewegliche Gegenstände: Stühle, Monitore, Flaschen. Treten, greifen, werfen, zerbrechen.
import * as THREE from '../../vendor/three.module.min.js';
import { DYN, dynGeometry, propMaterial } from '../gfx/kit.js';
import { TAU, PI, clamp, damp } from '../core/util.js';

const V = new THREE.Vector3(), V2 = new THREE.Vector3(), Q = new THREE.Quaternion(), S1 = new THREE.Vector3(1, 1, 1), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), RS = () => Math.random() * 2 - 1, geos = new Map();
const MAX = 40;
export class Props {
  constructor(level) { this.L = level; this.types = new Map(); this.items = []; this.nid = 1; }
  mesh(t) { let m = this.types.get(t); if (!m) { if (!geos.has(t)) geos.set(t, dynGeometry(t)); m = new THREE.InstancedMesh(geos.get(t), propMaterial(), MAX); m.count = 0; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.userData.items = []; this.L.scene.add(m); this.types.set(t, m); } return m; }
  add(t, x, y, z, yaw = 0, o = {}) {
    const m = this.mesh(t), D = DYN[t]; if (m.userData.items.length >= MAX) return null;
    const i = Object.assign({ id: this.nid++, t, D, p: new THREE.Vector3(x, y + D.y, z), v: new THREE.Vector3(), q: new THREE.Quaternion().setFromAxisAngle(UP, yaw), w: new THREE.Vector3(), r: D.r, hp: D.hp, rest: true, still: 0, held: null, owner: null, hot: 0, dirty: true }, o); m.userData.items.push(i); this.items.push(i); return i;
  }
  remove(i) { const a = this.mesh(i.t).userData.items, k = a.indexOf(i); if (k >= 0) { a.splice(k, 1); for (const q of a) q.dirty = true; } const j = this.items.indexOf(i); if (j >= 0) this.items.splice(j, 1); i.gone = true; }
  kick(i, v, owner) { i.v.add(v); i.w.set(RS() * 9 + v.z * 3, RS() * 6, RS() * 9 - v.x * 3); i.rest = false; i.still = 0; i.owner = owner || null; i.hot = owner ? 1.6 : 0; }
  // Treffer in der Umgebung
  blast(p, r, k, owner, dmg = 0) { for (const i of this.items.slice()) { if (i.held) continue; V.copy(i.p).sub(p); const d = V.length(); if (d > r + i.r) continue; V.normalize(); V.y = Math.max(0.35, V.y); this.kick(i, V.multiplyScalar(k * (1 - d / (r + i.r) * 0.6) / Math.sqrt(i.D.m / 3 + 0.4)), owner); if (dmg) this.hurt(i, dmg); } }
  hurt(i, d) { i.hp -= d; if (i.hp <= 0 && i.D.shatter) this.shatter(i); }
  shatter(i) {
    if (i.gone) return; const fx = this.L.fx, p = i.p, k = i.D.shatter; V.copy(i.v).multiplyScalar(0.12); if (i.held) i.held.drop && i.held.drop(true); this.remove(i);
    if (k === 'glas') { fx.bottle(p, V, i.t === 'flasche' ? 0x2f6a3a : 0xf0f0ea); this.L.sound('glas', p); } else if (k === 'crt') { fx.debris(p, 18, 3, [0xc8c2ae, 0x8e897a, 0x2a2a2a], 0.07); fx.glass(p, 0, 0.4, 0.3, null, 26); fx.sparks(p, UP, 22, 0x80d0ff, 5); fx.puff(p, 0x40403c, 0.5, 0.5, 1); this.L.rig && this.L.rig.flash(p, 0x80c0ff, 16, 0.14); this.L.sound('crt', p); } else { fx.debris(p, 14, 2.4, [0x9a5230, 0x7a3f22], 0.05); fx.debris(p, 16, 2, 0x24160c, 0.03); this.L.sound('ton', p); }
  }
  nearest(x, y, z, r, f) { let b = null, bd = r; for (const i of this.items) { if (i.held || (f && !f(i))) continue; const d = Math.hypot(i.p.x - x, (i.p.y - y) * 0.6, i.p.z - z); if (d < bd) { bd = d; b = i; } } return b; }
  update(dt) {
    const W = this.L.world, A = this.L.actors;
    for (let n = this.items.length - 1; n >= 0; n--) {
      const i = this.items[n]; if (!i) continue; if (i.held) { i.dirty = true; continue; } if (i.hot > 0) i.hot -= dt; const sp = i.v.length();
      for (const a of A) { // Figuren schieben oder werden getroffen
        if (a.gone || a.noclip || (a === i.owner && i.hot > 1.2)) continue; const dx = i.p.x - a.pos.x, dz = i.p.z - a.pos.z, rr = i.r + a.r, d2 = dx * dx + dz * dz; if (d2 > rr * rr || i.p.y > a.pos.y + a.h || i.p.y < a.pos.y - 0.3) continue;
        if (i.hot > 0 && sp > 4 && a !== i.owner && !a.dead && a.canHit !== false) { V.copy(i.v).setY(0).normalize(); const dmg = (i.D.dmg || i.D.m * 2.2) * clamp(sp / 9, 0.5, 1.4); a.damage({ amount: dmg, from: i.owner, dir: V.clone(), kind: 'wurf', prop: i.t, heavy: i.D.m > 5, push: 2 + i.D.m * 0.25, y: i.p.y }); i.hot = 0; i.v.multiplyScalar(-0.2); i.v.y = 1.5; if (i.D.shatter) { this.shatter(i); break; } }
        else if (!a.dead) { const d = Math.sqrt(d2) || 0.01, k = (rr - d); i.p.x += dx / d * k; i.p.z += dz / d * k; if (i.rest) { i.rest = false; i.still = 0; } const as = Math.hypot(a.vel.x, a.vel.z); i.v.x += dx / d * as * 0.25; i.v.z += dz / d * as * 0.25; i.w.y += RS() * as; }
      }
      if (i.gone || i.rest) continue; i.dirty = true; i.v.y -= 13 * dt; i.p.addScaledVector(i.v, dt); const w = i.w, q = i.q; Q.set(w.x * dt * 0.5, w.y * dt * 0.5, w.z * dt * 0.5, 0).multiply(q); q.set(q.x + Q.x, q.y + Q.y, q.z + Q.z, q.w + Q.w).normalize();
      V.copy(i.p); if (W.pushSphere(V, i.r)) {
        V2.subVectors(V, i.p); const l = V2.length() || 1; V2.divideScalar(l); const d = i.v.dot(V2); if (d < 0) { if (d < -1.6) { this.L.sound(i.D.snd || 'holz', i.p, clamp(-d / 8, 0.15, 1)); if (i.D.shatter && d < -5) { this.shatter(i); continue; } if (Math.abs(V2.y) < 0.4) { const h = W.ray(i.p.x, i.p.y, i.p.z, -V2.x, 0, -V2.z, i.r + 0.3); if (h && h.box.pane && d < -3.5) this.L.breakPane(h.box.pane, i.v); } } i.v.addScaledVector(V2, -(1 + 0.32) * d); } i.p.copy(V); const f = Math.exp(-dt * (i.t === 'stuhl' && i.v.y < 0.3 ? 3.5 : 7)); i.v.x *= f; i.v.z *= f; i.w.multiplyScalar(Math.exp(-dt * 7)); if (V2.y > 0.6) { i.w.x = damp(i.w.x, i.v.z / i.r * 0.8, 5, dt); i.w.z = damp(i.w.z, -i.v.x / i.r * 0.8, 5, dt); }
        if (i.v.length() < 0.35) { i.still += dt; if (i.still > 0.25) { i.rest = true; i.v.set(0, 0, 0); i.w.set(0, 0, 0); } } else i.still = 0;
      }
      if (i.p.y < W.killY) this.remove(i);
    }
    for (const m of this.types.values()) { const a = m.userData.items; let dirty = m.count !== a.length; m.count = a.length; m.visible = a.length > 0; for (let k = 0; k < a.length; k++) if (a[k].dirty) { M.compose(a[k].p, a[k].q, S1); M.toArray(m.instanceMatrix.array, k * 16); a[k].dirty = false; dirty = true; } if (dirty) m.instanceMatrix.needsUpdate = true; }
  }
  dispose() { for (const m of this.types.values()) { m.removeFromParent(); m.dispose(); } this.types.clear(); this.items.length = 0; }
}
