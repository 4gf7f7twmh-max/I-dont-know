// Schüsse, Würfe, Granaten, Explosionen und Aufsammelbares.
import * as THREE from '../../vendor/three.module.min.js';
import { oneGeometry, propMaterial, gBox, gCyl, gSph, gTor, gCone, STL, GLD, BLK, RED, WHT, WOD, WDD, MT, SP, RUB, WD, FAB } from '../gfx/kit.js';
import { weaponMesh } from './weapons.js';
import { TAU, PI, clamp, damp, wrapPi } from '../core/util.js';

const V = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), RS = () => Math.random() * 2 - 1, R = Math.random;
const M = {
  ordner: (b) => { b.bx(0.075, 0.31, 0.28, 0x23324a, SP, 0, 0, 0, 0, 0, 0, 0.004); b.bx(0.05, 0.12, 0.004, WHT, SP, 0, 0.035, 0.142, 0, 0, 0, 0); },
  beil: (b) => { b.p(gCyl(0.014, 0.016, 0.22, 10), WDD, WD, 0, -0.1, 0); b.p(gBox(0.008, 0.20, 0.13, 0.002), 0xc4c8cc, [0.18, 1], 0, 0.08, 0.045); },
  kukident: (b) => { b.p(gCyl(0.035, 0.035, 0.13, 14), 0x4ac0d0, SP, 0, 0, 0); b.p(gCyl(0.037, 0.037, 0.02, 14), WHT, SP, 0, 0.07, 0); b.p(gCyl(0.036, 0.036, 0.04, 14), WHT, SP, 0, 0, 0); b.p(gCyl(0.012, 0.012, 0.03, 8), RED, [0.4, 0, 3], 0, 0.09, 0); },
  nadel: (b) => { b.p(gCyl(0.005, 0.002, 0.34, 6), 0xd0d4d8, [0.2, 1], 0, 0, 0, PI / 2); b.p(gSph(0.012, 8, 6), RED, SP, 0, 0, -0.17); },
  rakete: (b) => { b.p(gCyl(0.05, 0.05, 0.34, 14), 0xd8d2c0, SP, 0, 0, 0, PI / 2); b.p(gCone(0.05, 0.13, 14), RED, SP, 0, 0, 0.235, PI / 2); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; b.p(gBox(0.008, 0.09, 0.10), RED, SP, Math.sin(a) * 0.07, Math.cos(a) * 0.07, -0.14, 0, 0, -a); } b.p(gCyl(0.03, 0.045, 0.05, 10), 0xffa040, [0.5, 0, 8], 0, 0, -0.19, PI / 2); },
  telefon: (b) => { b.p(gBox(0.20, 0.06, 0.20, 0.02), 0x2a2a30, SP, 0, 0, 0); b.p(gBox(0.05, 0.035, 0.22, 0.014), 0x2a2a30, SP, -0.07, 0.055, 0); },
  golfball: (b) => b.p(gSph(0.035, 10, 8), 0xffffff, [0.4, 0, 0.5], 0, 0, 0),
  wurst: (b) => { b.p(gSph(1, 10, 8), 0xa8452f, [0.3, 0], 0, 0, 0, 0, 0, 0, 0.045, 0.045, 0.15); },
  stempel: (b) => { b.p(gBox(0.30, 0.06, 0.20, 0.01), WOD, WD, 0, 0, 0); b.p(gCyl(0.03, 0.025, 0.14, 12), WOD, WD, 0, 0.1, 0); b.p(gBox(0.28, 0.02, 0.18), RED, [0.3, 0, 0.6], 0, -0.04, 0); },
  tinte: (b) => { b.p(gSph(0.11, 12, 9), 0x0c0c1c, [0.05, 0.2], 0, 0, 0); b.p(gSph(0.06, 9, 7), 0x0c0c1c, [0.05, 0.2], 0.06, 0.05, -0.05); },
  bon: (b) => b.p(gBox(0.16, 0.34, 0.01), 0xf6f0dc, [0.8, 0, 0.3], 0, 0, 0),
  flasche: (b) => { b.cy(0.042, 0.042, 0.20, 0x1f4a2a, [0.08, 0.1], 0, 0, 0); b.p(gCyl(0.014, 0.042, 0.07, 14), 0x1f4a2a, [0.08, 0.1], 0, 0.135, 0); b.cy(0.014, 0.014, 0.08, GLD, MT, 0, 0.20, 0); b.cy(0.0435, 0.0435, 0.08, 0xf0e6c0, FAB, 0, -0.01, 0); },
  kerze: (b) => { b.p(gBox(0.16, 0.42, 0.16), 0xff3040, [0.3, 0, 1.6], 0, 0, 0); b.p(gBox(0.03, 0.7, 0.03), 0xff3040, [0.3, 0, 1.6], 0, 0, 0); },
};
const P = {
  mett: (b) => { b.p(gSph(1, 14, 8), 0xd9a05a, FAB, 0, 0.02, 0, 0, 0, 0, 0.10, 0.045, 0.075); b.p(gSph(1, 14, 8), 0xc9574e, [0.4, 0], 0, 0.052, 0, 0, 0, 0, 0.092, 0.03, 0.068); for (let i = 0; i < 7; i++) b.p(gTor(0.018, 0.004, 5, 10), 0xf6f0e6, SP, Math.cos(i * 2.4) * 0.05, 0.078, Math.sin(i * 2.4) * 0.03, PI / 2 + 0.3 * RS()); },
  klammern: (b) => { b.bx(0.18, 0.07, 0.10, 0x2a5a9a, SP, 0, 0.04, 0, 0, 0, 0, 0.008); b.bx(0.182, 0.03, 0.102, WHT, SP, 0, 0.045, 0); for (let i = 0; i < 5; i++) b.bx(0.02, 0.03, 0.06, STL, MT, -0.06 + i * 0.03, 0.09, 0); },
  muenzen: (b) => { for (let i = 0; i < 4; i++) b.cy(0.03, 0.03, 0.05 + i * 0.012, i % 2 ? GLD : STL, MT, -0.075 + i * 0.05, 0.035, (i % 2) * 0.03); b.bx(0.22, 0.012, 0.09, WOD, WD, 0, 0.006, 0.01); },
  sprit: (b) => { b.bx(0.20, 0.24, 0.10, 0xb0151c, [0.4, 0.3], 0, 0.13, 0, 0, 0, 0, 0.015); b.cy(0.02, 0.02, 0.06, BLK, SP, 0.06, 0.27, 0); b.bx(0.10, 0.02, 0.03, 0xb0151c, SP, -0.02, 0.28, 0); },
  rakete: (b) => { b.p(gCyl(0.05, 0.05, 0.30, 14), 0xd8d2c0, SP, 0, 0.16, 0); b.p(gCone(0.05, 0.13, 14), RED, SP, 0, 0.375, 0); },
  koffer: (b) => { b.bx(0.44, 0.30, 0.13, 0x1a1a1c, [0.35, 0.1], 0, 0.16, 0, 0, 0, 0, 0.015); for (const s of [-1, 1]) b.bx(0.05, 0.03, 0.02, GLD, MT, s * 0.13, 0.27, 0.07); b.p(gTor(0.05, 0.012, 6, 14, PI), BLK, RUB, 0, 0.31, 0); b.bx(0.30, 0.03, 0.02, 0x7aa070, FAB, 0.02, 0.312, 0.03, 0, 0, 0.1); },
  rendital: (b) => { b.p(gCyl(0.03, 0.03, 0.09, 14), 0xffb030, [0.15, 0, 0.9], 0, 0.05, 0); b.p(gCyl(0.033, 0.033, 0.025, 14), WHT, SP, 0, 0.105, 0); b.p(gCyl(0.031, 0.031, 0.045, 14), WHT, SP, 0, 0.05, 0); },
  kaffee: (b) => { b.cy(0.04, 0.036, 0.09, WHT, [0.3, 0], 0, 0.045, 0); b.cy(0.034, 0.034, 0.004, 0x1c0d06, [0.15, 0], 0, 0.088, 0); b.cy(0.08, 0.06, 0.012, WHT, [0.3, 0], 0, 0.006, 0); },
};
const gc = new Map(), geo = (k, f) => { let g = gc.get(k); if (!g) gc.set(k, g = oneGeometry(f)); return g; };

export class Shots {
  constructor(level) { this.L = level; this.a = []; this.items = []; }
  // Strahl gegen Figuren (senkrechte Kapsel) und Welt
  cast(o, d, range, owner, thick = 0.05) {
    const h = this.L.world.ray(o.x, o.y, o.z, d.x, d.y, d.z, range); let best = h ? h.t : range, who = null, hy = 0;
    for (const a of this.L.actors) { if (a === owner || a.dead || a.gone || (owner && a.team === owner.team) || a.canHit === false) continue; const c = a.rag ? a.center : a.pos, r = (a.hitR || a.r) + thick, ox = o.x - c.x, oz = o.z - c.z, A = d.x * d.x + d.z * d.z; if (A < 1e-6) continue; const b = ox * d.x + oz * d.z, q = b * b - A * (ox * ox + oz * oz - r * r); if (q < 0) continue; const t = (-b - Math.sqrt(q)) / A; if (t < 0 || t > best) continue; const y = o.y + d.y * t - (a.rag ? c.y - 0.5 : c.y); if (y < -0.1 || y > (a.rag ? 1 : a.h) + 0.08) continue; best = t; who = a; hy = y / a.h; }
    return { t: best, who, hy, wall: who ? null : h, p: new THREE.Vector3(o.x + d.x * best, o.y + d.y * best, o.z + d.z * best) };
  }
  hitscan(owner, o, d, w, o2 = {}) {
    const L = this.L, h = this.cast(o, d, w.range, owner), from = o2.muzzle || o, dir = V3.set(d.x, 0, d.z).normalize().clone(); if (o2.tracer !== false) L.fx.tracer(from, h.p, w.fx === 'muenze' ? 0xffd070 : 0xdfe8ff, w.fx === 'muenze' ? 0.010 : 0.007);
    if (h.who) { const head = h.hy > 0.80, fall = clamp(1.25 - h.t / w.range, 0.35, 1); return { h, who: h.who, dmg: { amount: w.dmg * (o2.k || 1) * (head ? 2.1 : 1) * fall, from: owner, dir, kind: w.kind, part: head ? 'head' : h.hy < 0.45 ? 'leg' : 'chest', crit: head, push: w.push, up: 1.4 } }; }
    if (h.wall) { const b = h.wall.box; if (b.pane) L.breakPane(b.pane, V.copy(d).multiplyScalar(6)); else { V.set(h.wall.nx, h.wall.ny, h.wall.nz); L.fx.sparks(h.p, V, w.fx === 'muenze' ? 2 : 4, 0xffd9a0, 3); if (w.fx === 'muenze') { if (R() < 0.6) L.fx.coins(h.p, 1, 2.5); } else if (R() < 0.4) L.fx.debris(h.p, 1, 2, 0x8a8478, 0.02); if (R() < 0.3) L.sound(b.kind === 'metall' ? 'ping' : 'tock', h.p, 0.25); } const pr = L.props.nearest(h.p.x, h.p.y, h.p.z, 0.4); if (pr) { L.props.kick(pr, V.copy(d).multiplyScalar(3), null); L.props.hurt(pr, 8); } }
    else { const pr = L.props.items.find((i) => { V.copy(i.p).sub(o); const t = V.dot(d); return t > 0 && t < h.t && V.addScaledVector(d, -t).length() < i.r; }); if (pr) { L.props.kick(pr, V.copy(d).multiplyScalar(3), null); L.props.hurt(pr, 8); } }
    return { h };
  }
  fire(o) { // type, p, v, owner, dmg, grav, fuse, r, spin. bild: nur zu sehen, tut nicht weh (Schuss eines fernen Mitspielers)
    if (this.L.g.mp && !o.bild && o.owner && o.owner.mine) this.L.g.mp.geschoss(o);
    const m = new THREE.Mesh(geo('s' + o.type, M[o.type]), propMaterial()); m.castShadow = true; m.position.copy(o.p); m.scale.setScalar(o.scale || 1); this.L.scene.add(m); const s = Object.assign({ m, t: 0, grav: 9, spin: 12, life: 6, r: 0.1 }, o, { p: m.position, v: o.v.clone() }); s.ax = new THREE.Vector3(RS(), RS(), RS()).normalize(); if (s.point) m.lookAt(V.copy(s.p).add(s.v)); this.a.push(s); return s;
  }
  // Wurfparabel, die nach Zeit T ankommt
  lob(from, to, T, grav = 9) { return new THREE.Vector3((to.x - from.x) / T, (to.y - from.y) / T + 0.5 * grav * T, (to.z - from.z) / T); }
  boom(p, r, dmg, owner, kind = 'explosion', o = {}) {
    const L = this.L; if (!o.quiet) { L.fx.fireball(p, r * 0.42); L.sound('bumm', p, 1); L.g.shake && L.g.shake(0.9 * clamp(1.4 - V.copy(p).distanceTo(L.focus) / 16), p); }
    for (const a of L.actors.slice()) { if (a.dead ? !a.rag : false) continue; if (a.gone) continue; const c = a.center, d = Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z); if (d > r + a.r) continue; V.set(c.x - p.x, 0, c.z - p.z).normalize(); const k = 1 - d / (r + a.r); if (a.dead) { a.rag && a.rag.impulseAll(V2.copy(V).multiplyScalar(7 * k).setY(5 * k)); continue; } if (o.bild || owner && a !== owner && a.team === owner.team && !o.all) continue; a.damage({ amount: dmg * (0.35 + 0.65 * k) * (a === owner ? 0.35 : 1), from: owner, dir: V.clone(), kind, push: 9 * k + 2, up: 5 * k + 2, knock: true, part: 'chest', stun: 3, crit: true }); }
    L.props.blast(p, r * 1.2, 9, null, 40); for (const q of L.panes) if (!q.broken && q.pos.distanceTo(p) < r * 1.3) L.breakPane(q, V.copy(q.pos).sub(p).normalize().multiplyScalar(7));
  }
  update(dt) {
    const L = this.L, W = L.world;
    for (let i = this.a.length - 1; i >= 0; i--) {
      const s = this.a[i], p = s.p; s.t += dt; let end = s.t > s.life; s.v.y -= s.grav * dt; const l = s.v.length() * dt; let hit = null, who = null;
      if (l > 0 && !s.stuck) { V.copy(s.v).multiplyScalar(dt / l); const c = this.cast(p, V, l + s.r, s.owner, s.r); if (c.who) who = c.who; else if (c.wall) hit = c.wall; if (!who && !hit) p.addScaledVector(s.v, dt); else if (who) p.copy(c.p); }
      if (s.point) s.m.lookAt(V.copy(p).add(s.v)); else if (!s.stuck) { Q.setFromAxisAngle(s.ax, s.spin * dt); s.m.quaternion.premultiply(Q); } if (s.trail) s.trail(s, dt);
      if (who) { V.copy(s.v).setY(0).normalize(); if (s.bild) ; else if (s.onHit) s.onHit(who, s); else who.damage({ amount: s.dmg, from: s.owner, dir: V.clone(), kind: s.kind || 'wurf', push: s.push || 3, up: s.up, knock: s.knock, part: s.part || (R() < 0.4 ? 'head' : 'chest') }); end = !s.pierce; if (s.boom) { this.boom(p, s.boom, s.dmg, s.owner, s.kind, s); } else if (s.gone) s.gone(s); }
      else if (hit) { if (hit.box.pane && !hit.box.pane.broken) { L.breakPane(hit.box.pane, s.v); s.v.multiplyScalar(0.6); } else if (s.boom && s.fuse === undefined) { p.set(hit.x + hit.nx * 0.1, hit.y + hit.ny * 0.1, hit.z + hit.nz * 0.1); this.boom(p, s.boom, s.dmg, s.owner, s.kind, s); end = true; } else if (s.stick) { p.set(hit.x, hit.y, hit.z); s.stuck = true; s.grav = 0; s.v.set(0, 0, 0); s.life = s.t + 7; L.sound(s.snd || 'tock', p, 0.5); } else { p.set(hit.x + hit.nx * (s.r + 0.01), hit.y + hit.ny * (s.r + 0.01), hit.z + hit.nz * (s.r + 0.01)); const d = s.v.x * hit.nx + s.v.y * hit.ny + s.v.z * hit.nz; if (d < -1.4) L.sound(s.snd || 'tock', p, clamp(-d / 9, 0.1, 0.7)); V.set(hit.nx, hit.ny, hit.nz); s.v.addScaledVector(V, -1.42 * d).multiplyScalar(0.72); s.spin *= 0.6; s.bounce = (s.bounce || 0) + 1; if (s.breaks) { s.gone && s.gone(s); end = true; } else if (s.bounce > 5 && s.fuse === undefined) end = true; if (s.v.length() < 0.4 && s.fuse === undefined) end = true; } }
      if (s.fuse !== undefined) { s.fuse -= dt; if (s.fuse <= 0) { if (s.boom) this.boom(p, s.boom, s.dmg, s.owner, s.kind, s); if (s.onFuse) s.onFuse(s); end = true; } }
      if (end || p.y < W.killY) { s.m.removeFromParent(); this.a.splice(i, 1); }
    }
    const pl = L.players || (L.g.player ? [L.g.player] : []);
    for (let i = this.items.length - 1; i >= 0; i--) { const q = this.items[i]; q.t += dt; if (q.t < 0) continue; if (q.v) { q.v.y -= 11 * dt; q.p.addScaledVector(q.v, dt); W.resolve(q.p, 0.15, 0.3, 0.1); const gy = W.ground(q.p.x, q.p.z, q.p.y + 0.2, 0.4); if (q.p.y < gy + 0.12 && q.v.y < 0) { q.p.y = gy + 0.12; q.v = Math.abs(q.v.y) > 2 ? q.v.set(q.v.x * 0.4, -q.v.y * 0.35, q.v.z * 0.4) : null; if (!q.v) q.y = q.p.y; } } else q.p.y = q.y + 0.10 + Math.sin(q.t * 3) * 0.05; q.m.position.copy(q.p); q.m.rotation.y = q.t * 1.8; if (q.life && q.t > q.life) { this.drop(i); continue; } if (q.life && q.t > q.life - 3) q.m.visible = Math.sin(q.t * 18) > -0.3;
      for (const a of pl) if (a && a.alive && q.t > 0.35 && Math.hypot(a.pos.x - q.p.x, a.pos.z - q.p.z) < 0.95 && Math.abs(a.pos.y - q.p.y) < 1.4 && (!a.canTake || a.canTake(q.type, q))) { if (a.take) a.take(q.type, q); if (q.onTake) q.onTake(a); this.drop(i); break; } }
  }
  drop(i) { const q = this.items[i]; q.m.removeFromParent(); this.items.splice(i, 1); }
  pickup(type, x, y, z, o = {}) { const g = P[type] ? geo('p' + type, P[type]) : null, m = g ? new THREE.Mesh(g, propMaterial()) : o.mesh || weaponMesh(type); m.castShadow = true; m.scale.setScalar(o.scale || 1.7); this.L.scene.add(m); const q = Object.assign({ type, m, p: m.position, t: 0, y }, o); m.position.set(x, y + 0.12, z); if (!q.v && !o.fix) { const gy = this.L.world.ground(x, z, y + 0.5, 1); q.y = (gy > -50 ? gy : y) + 0.1; } this.items.push(q); return q; }
  clear() { for (const s of this.a) s.m.removeFromParent(); for (const q of this.items) q.m.removeFromParent(); this.a.length = this.items.length = 0; }
}
