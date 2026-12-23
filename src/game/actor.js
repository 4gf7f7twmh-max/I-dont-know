// Grundlage aller Figuren: Bewegung, Treffer, Umfallen, Sterben, Zerlegen.
import * as THREE from '../../vendor/three.module.min.js';
import { createCharacter, B } from '../gfx/character.js';
import { Animator, Ragdoll, HOLD, getClip } from '../gfx/anim.js';
import { makeTier, TierAnim } from '../gfx/tier.js';
import { weaponMesh } from './weapons.js';
import { clamp, damp, angleDamp, wrapPi, pick, lerp, TAU } from '../core/util.js';
import { soften } from '../story/barks.js';

const V = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), RS = () => Math.random() * 2 - 1, R = Math.random;
let NID = 1;
export class Actor {
  constructor(cfg, o = {}) {
    this.id = o.id || 'a' + NID++; this.ch = cfg.tier ? makeTier(cfg.tier) : createCharacter(cfg); this.an = cfg.tier ? new TierAnim(this.ch) : new Animator(this.ch); this.cfg = this.ch.cfg; this.pos = this.ch.root.position; this.vel = new THREE.Vector3(); this.imp = new THREE.Vector3(); this.wish = new THREE.Vector3(); this.center = new THREE.Vector3();
    const c = this.cfg; this.yaw = o.yaw || 0; this.r = 0.27 * clamp(c.girth + c.belly * 0.15, 0.95, 1.5) * c.h; this.h = 1.78 * c.h; this.name = o.name || ''; this.team = o.team || 'x'; this.maxHp = this.hp = o.hp || 100; this.poise = o.poise || 20; this.stag = 0; this.mass = o.mass || clamp(c.girth * c.h, 0.8, 1.7);
    this.state = 'free'; this.st = 0; this.dead = false; this.gone = false; this.inv = 0; this.accel = 11; this.turn = 12; this.grounded = true; this.wounds = 0; this.bloody = 0; this.talkT = 0; this.voice = o.voice || { p: c.fem ? 1.45 : 1, r: 1 }; this.lookAt = null; this.noclip = false; this.immortal = !!o.immortal; this.weapon = null; this.ghost = 0; this.hitFlash = 0;
    if (o.weapon) this.setWeapon(o.weapon); this.ch.root.rotation.y = this.yaw;
  }
  get alive() { return !this.dead && !this.gone; }
  get fighting() { return this.alive && this.state !== 'script'; }
  place(x, z, yaw, y) { const g = y !== undefined ? y : this.L ? this.L.world.ground(x, z, 3, 0.5) : 0; this.pos.set(x, g < -50 ? 0 : g, z); if (yaw !== undefined) { this.yaw = yaw; this.ch.root.rotation.y = yaw; } this.vel.set(0, 0, 0); this.imp.set(0, 0, 0); this.center.set(x, this.pos.y + 1, z); return this; }
  setWeapon(id, hold) {
    if (this.wmesh) { this.wmesh.removeFromParent(); this.wmesh = null; } this.weapon = id; const m = id && weaponMesh(id); if (m) { this.ch.bones[B.haR].add(m); this.wmesh = m; } this.an.hold = hold !== undefined ? HOLD[hold] : id ? HOLD.club : null; return this;
  }
  dropWeapon() { if (!this.wmesh) return; const m = this.wmesh; this.wmesh = null; const p = m.getWorldPosition(new THREE.Vector3()); m.removeFromParent(); if (this.L) this.L.looseWeapon && this.L.looseWeapon(m, p, this); }
  hold(n) { this.an.hold = HOLD[n] || null; }
  setState(s, t = 0) { this.state = s; this.st = 0; this.sd = t; }
  face(x, z, dt, k) { const y = Math.atan2(x - this.pos.x, z - this.pos.z); this.yaw = dt ? angleDamp(this.yaw, y, k || this.turn, dt) : y; }
  dirTo(a, out = V3) { return out.set((a.pos || a).x - this.pos.x, 0, (a.pos || a).z - this.pos.z).normalize(); }
  distTo(a) { const p = a.pos || a; return Math.hypot(p.x - this.pos.x, p.z - this.pos.z); }
  angleTo(a) { const p = a.pos || a; return wrapPi(Math.atan2(p.x - this.pos.x, p.z - this.pos.z) - this.yaw); }
  forward(out = V3) { return out.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  bone(n, out = new THREE.Vector3()) { return this.ch.bones[B[n]].getWorldPosition(out); }
  headPos(out = new THREE.Vector3()) { this.ch.bones[B.head].getWorldPosition(out); out.y += 0.1; return out; }
  sound(n, v) { if (this.L) this.L.sound(n, this.center, v); }
  // ---- Schaden -------------------------------------------------------------
  damage(d) {
    if (this.dead || this.gone || this.inv > 0) return 0; if (this.state === 'script' && !d.force) return 0; const f = this.filter ? this.filter(d) : true; if (f !== true) return f || 0;
    const L = this.L, g = L.g, dir = d.dir || V.set(0, 0, 1), amt = d.amount * (this.armor || 1); this.hp -= amt; this.lastHit = d; this.stag += amt * (d.stun || 1); this.hitFlash = 0.5; this.sinceHit = 0;
    const part = d.part || 'chest', hy = part === 'head' ? this.h * 0.9 : part === 'leg' ? this.h * 0.35 : this.h * 0.68, hp = V2.set(this.pos.x - dir.x * this.r * 0.7, this.pos.y + hy, this.pos.z - dir.z * this.r * 0.7); if (this.rag) hp.copy(this.center);
    const bl = d.bloodless ? 0 : clamp(amt / 16, 0.35, 3); if (bl) { L.fx.blood(hp, dir, bl, 2.6 + (d.push || 1) * 0.35); this.wound(part, dir, clamp(0.045 + amt * 0.0016, 0.05, 0.13)); this.bloody = Math.min(this.isBoss ? 0.32 : this.isPlayer ? 0.42 : 0.8, this.bloody + amt / 260); this.ch.u.uBlood.value = this.bloody * (g.opt.gore ? 1 : 0); if (part === 'head' && amt > 9 && R() < 0.35) L.fx.teeth(this.headPos(V), dir, 1 + (R() * 3 | 0)); }
    if (g.onHit) g.onHit(this, d, amt, hp); this.voiceHit(amt);
    if (this.hp <= 0) { if (this.immortal || (this.onZero && this.onZero(d) === false)) { this.hp = Math.max(1, this.hp); } else { this.die(d); return amt; } }
    this.react(d, amt); return amt;
  }
  voiceHit(amt) { if ((this.vt || 0) > this.L.time) return; this.vt = this.L.time + 0.35; if (this.L.g.audio) this.L.g.audio.grunt(this.voice, this.center, clamp(amt / 30, 0.3, 1)); }
  wound(part, dir, r) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), lx = dir.x * c - dir.z * s, lz = dir.x * s + dir.z * c, y = part === 'head' ? 1.56 + RS() * 0.07 : part === 'leg' ? 0.55 : 1.2 + RS() * 0.16, k = part === 'head' ? 0.10 : 0.14 + this.cfg.belly * 0.05; this.ch.u.uWound.value[this.wounds++ % 5].set(-lx * k + RS() * 0.05, y, -lz * k, r); }
  react(d, amt) {
    const dir = d.dir || V.set(0, 0, 1); if (this.superarmor && !d.break) { this.imp.addScaledVector(dir, (d.push || 0) * 0.15 / this.mass); return; }
    if (this.state === 'down' && this.rag) { this.rag.impulseAll(V.copy(dir).multiplyScalar((d.push || 2) * 0.6).setY((d.up || 1.5)), 1); if (!this.fair) this.sd = Math.max(this.sd, this.st + 0.8); return; }
    if ((d.knock && this.stag > this.poise * 0.6 || this.stag > this.poise * 2.2) && !(this.fair && this.L.time < (this.knockAt || 0))) { this.stag = 0; this.knock(dir, d.push || 4, d.up || 1.5); return; }
    this.imp.addScaledVector(dir, (d.push || 1.5) / this.mass); if (this.stag >= this.poise && this.state !== 'dazed') { this.stag = 0; this.flinch(dir, d); }
  }
  flinch(dir, d) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), lx = dir.x * c - dir.z * s, lz = dir.x * s + dir.z * c, n = d && d.part !== 'head' && R() < 0.5 && lz < 0 ? 'gut' : Math.abs(lx) > 0.6 ? (lx > 0 ? 'hitL' : 'hitR') : 'hitF'; this.cancel(); this.an.play(n); this.setState('hit', getClip(n).dur * 0.8); this.an.setFace('pain'); }
  cancel() { this.atk = null; }
  knock(dir, push = 4, up = 1.5, time) { this.cancel(); this.an.stop(); this.an.setFace('pain'); this.rag = new Ragdoll(this.ch, V.copy(dir).multiplyScalar(push / this.mass).clone(), 1.5, up / Math.sqrt(this.mass)); this.setState('down', time || 1.1 + R() * 0.6); this.knockAt = this.L.time + 5; this.sound('sturz', 0.6); }
  getup() { const p = this.rag.get('hips', V); this.pos.x = p.x; this.pos.z = p.z; const g = this.L.world.ground(p.x, p.z, p.y + 0.3, 0.6); if (g > -50) this.pos.y = g; const c = this.rag.get('chest', V2), h = this.rag.get('hips', V3); this.yaw = Math.atan2(h.x - c.x, h.z - c.z); this.ch.root.rotation.y = this.yaw; this.rag = null; this.resetHip(); this.vel.set(0, 0, 0); this.imp.set(0, 0, 0); this.L.world.resolve(this.pos, this.r, this.h); this.an.play('getup', { speed: this.getupSpeed || 1.1 }); this.setState('getup', 0.75 / (this.getupSpeed || 1.1)); if (this.fair) this.inv = Math.max(this.inv, 1.2); }
  resetHip() { const b = this.ch.bones; for (let i = 0; i < b.length; i++) b[i].position.copy(this.ch.rest[i]); }
  daze(t = 4) { this.cancel(); this.an.play('dazed'); this.an.setFace('high'); this.setState('dazed', t); this.dazedOnce = true; if (this.L.g.audio) this.sound('zwitscher', 0.5); }
  die(d = {}) {
    if (this.dead) return; const L = this.L, g = L.g, dir = (d.dir || V3.set(RS(), 0, RS()).normalize()).clone(); this.dead = true; this.hp = 0; this.cancel(); this.setState('dead'); this.an.stop(); this.an.setFace('dead'); this.an.update(0.001); this.hitFlash = 0.35;
    const push = (d.push || 3) * 0.85, up = d.up || 1.2; if (!this.rag) this.rag = new Ragdoll(this.ch, dir.clone().multiplyScalar(push / Math.sqrt(this.mass)), 2 + push * 0.4, up); else this.rag.impulseAll(dir.clone().multiplyScalar(push).setY(up)); this.sound('sturz', 0.7);
    if (!d.clean) { this.cutBy(d, dir); L.fx.after(0.9, () => { if (!this.gone && this.center.y > -5) L.fx.puddle(this.center.x, this.center.y, this.center.z, 1.0 + R() * 0.7); }); }
    this.dropWeapon(); if (this.onDie) this.onDie(d); g.onKill && g.onKill(this, d);
  }
  cutBy(d, dir) { // welche Waffe trennt was ab
    const g = this.L.g.opt.gore; if (!g) return; const k = d.kind, p = g === 2 ? 1.6 : 1, v = (u) => new THREE.Vector3(dir.x * u + RS() * 1.5, 3 + R() * 2.5, dir.z * u + RS() * 1.5);
    if (d.maske !== undefined) { ['head', 'armL', 'armR', 'legL', 'legR'].forEach((t, i) => { if (d.maske & 1 << i) this.sever(t, v(3)); }); if (d.maske) this.L.fx.meat(this.center, 14, 4); return; } if (this.whole) return; // Mehrspieler: Schnitt steht schon fest
    if (k === 'saege') { if (R() < 0.5 * p) this.sever(pick(['armL', 'armR', 'head']), v(2)); if (R() < 0.5 * p) this.sever(pick(['legL', 'legR']), v(1.5)); this.L.fx.meat(this.center, 14, 4); }
    else if (k === 'rakete' || k === 'explosion') { for (const q of ['head', 'armL', 'armR', 'legL', 'legR']) if (R() < 0.55 * p) this.sever(q, v(5)); this.L.fx.meat(this.center, 26, 7); }
    else if (k === 'muenz') { if (R() < 0.5 * p) this.sever(pick(['head', 'armL', 'armR', 'legL', 'legR']), v(4)); this.L.fx.meat(this.center, 10, 4, dir); this.L.fx.coins(this.center, 10, 3); }
    else if (k === 'golf') { if (d.part === 'head' && R() < 0.5 * p) this.sever('head', v(7).setY(5.5)); }
    else if (k === 'beil' && R() < 0.4 * p) this.sever(pick(['armL', 'armR']), v(2)); else if (d.crit && R() < 0.35 * p) this.sever('head', v(3));
  }
  sever(part, vel) {
    if (this.cut && this.cut[part]) return null; (this.cut = this.cut || {})[part] = true; const L = this.L, jn = { head: 'neck', armL: 'uaL', armR: 'uaR', legL: 'thL', legR: 'thR' }[part], bone = this.ch.bones[B[jn]], joint = this.ch.bones[B[{ head: 'head', armL: 'faL', armR: 'faR', legL: 'snL', legR: 'snR' }[part]]];
    const g = L.fx.gib(this.ch, part, vel); this.sound('knochen', 1); if (part === 'armR' && this.wmesh) this.dropWeapon();
    L.fx.spurt((p, d) => { if (this.gone) return false; bone.getWorldPosition(V); joint.getWorldPosition(p); d.copy(p).sub(V).normalize(); if (part === 'head') d.y += 0.6; }, part === 'head' ? 3.4 : 2.4, part === 'head' ? 1.5 : 1); L.fx.meat(joint.getWorldPosition(new THREE.Vector3()), 4, 2.4); if (L.g.onSever) L.g.onSever(this, part); return g;
  }
  // ---- Ablauf ---------------------------------------------------------------
  think() {}
  play(n, o) { return this.an.play(n, o); }
  update(dt) {
    if (this.gone) return; this.st += dt; if (this.inv > 0) this.inv -= dt; this.sinceHit = (this.sinceHit || 0) + dt; this.stag = Math.max(0, this.stag - dt * this.poise * 0.55); if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt * 5); this.ch.u.uFlash.value = this.hitFlash * 0.8;
    if (this.state === 'hit' && this.st > this.sd) { this.setState('free'); this.an.setFace(this.mood || 'neutral'); } else if (this.state === 'getup' && this.st > this.sd) { this.setState('free'); this.an.setFace(this.mood || 'neutral'); } else if (this.state === 'dazed' && this.st > this.sd) { this.an.stop(); this.setState('free'); this.an.setFace(this.mood || 'neutral'); if (this.hp < this.maxHp * 0.3 && !this.isBoss) this.hp = this.maxHp * 0.3; }
    if (this.rag) { this.ragUpdate(dt); return; } if (!this.dead) { if (this.guide) this.guide(dt); else this.think(dt); } if (this.gone || this.rag) return; this.move(dt); this.pose(dt);
  }
  ragUpdate(dt) {
    const W = this.L.world, r = this.rag, p = this.center, ox = p.x, oy = p.y, oz = p.z; r.update(dt, W); r.get('chest', p); const vx = (p.x - ox) / Math.max(dt, 0.004), vz = (p.z - oz) / Math.max(dt, 0.004), sp = Math.hypot(vx, vz);
    if (sp > 2.4 && sp < 60 && r.age < 3) { const h = W.ray(ox, oy, oz, vx / sp, 0, vz / sp, 0.55, (b) => b.kind === 'glass'); if (h && h.box.pane) { if (this.L.breakPane(h.box.pane, V.set(vx, 0, vz))) { r.impulseAll(V.set(vx * 0.35, 0.8, vz * 0.35)); this.threw = true; } } }
    if (this.state === 'down') { this.an.faceUpdate(dt); if (this.st > this.sd && (r.sleep > 0.05 || this.st > this.sd + 1.2) && p.y > -1) this.getup(); }
    this.hazards(p, sp); if (p.y < this.L.world.killY + 1 || (p.y < -3 && !this.fell)) { if (!this.dead && this.L.rescue && this.L.rescue(this)) return; this.fell = true; if (!this.dead) { this.hp = 0; this.die({ kind: 'fenster', dir: V.set(0, 0, 1), push: 0.1, clean: true, from: this.lastHit && this.lastHit.from }); } else if (this.L.g.onFell) this.L.g.onFell(this); }
    if (p.y < W.killY) this.L.remove(this);
  }
  hazards(p, sp) { for (const h of this.L.hazards) { if (!h.on || (this.dead && !h.dead) || this.noHazard) continue; if (Math.hypot(p.x - h.x, p.z - h.z) < h.r + 0.25 && p.y > h.y - 0.6 && p.y < h.y + h.h) { if (h.min && sp < h.min) continue; if (h.fn) h.fn(this, h); } } }
  move(dt) {
    const L = this.L, W = L.world, v = this.vel, k = this.grounded ? this.accel : 2.5; const ok = this.state === 'free' || this.moving; v.x = damp(v.x, ok ? this.wish.x : 0, k, dt); v.z = damp(v.z, ok ? this.wish.z : 0, k, dt);
    const ix = this.imp.x, iz = this.imp.z, is = Math.hypot(ix, iz); if (!this.noclip) { const ox = this.pos.x, oz = this.pos.z; this.pos.x += (v.x + ix) * dt; this.pos.z += (v.z + iz) * dt; if (this.isBoss && W.noFloor && !W.hasFloor(this.pos.x, this.pos.z)) { this.pos.x = ox; this.pos.z = oz; } const hit = W.resolve(this.pos, this.r, this.h, 0.36, this.over || 0); if (hit && is > 4.2) this.slam(hit, is); if (hit && hit.kind === 'glass' && hit.pane && is > 3.2) L.breakPane(hit.pane, V.set(ix, 0, iz)); } else { this.pos.x += v.x * dt; this.pos.z += v.z * dt; }
    const f = Math.exp(-dt * (this.grounded ? 5.5 : 0.8)); this.imp.x *= f; this.imp.z *= f;
    if (this.fixedY === undefined) { const g = W.ground(this.pos.x, this.pos.z, this.pos.y, 0.42, 0.1); v.y -= 15 * dt; this.pos.y += v.y * dt; if (this.pos.y <= g || (this.grounded && v.y <= 0 && this.pos.y - g < 0.3)) { const fall = v.y; this.pos.y = damp(this.pos.y < g ? this.pos.y : this.pos.y, g, 25, dt); if (this.pos.y < g + 0.004) this.pos.y = g; v.y = 0; if (!this.grounded && fall < -7 && this.onLand) this.onLand(-fall); this.grounded = true; } else this.grounded = false; if (this.pos.y < -2.5 && !this.fell) { if (L.rescue && L.rescue(this)) return; this.fell = true; this.knock(V.set(v.x, 0, v.z).normalize(), 2, 0); this.hp = 0; this.die({ kind: 'fenster', dir: V.set(0, 0, 1), push: 0.1, clean: true, from: this.lastHit && this.lastHit.from }); } }
    // Figuren drängen sich nicht ineinander
    if (!this.noclip && this.state !== 'script') for (const a of L.actors) { if (a === this || a.dead || a.gone || a.noclip || a.rag) continue; const dx = this.pos.x - a.pos.x, dz = this.pos.z - a.pos.z, rr = this.r + a.r, d2 = dx * dx + dz * dz; if (d2 < rr * rr && d2 > 1e-6 && Math.abs(this.pos.y - a.pos.y) < 1.5) { const d = Math.sqrt(d2), q = (rr - d) * 0.5 * (a.mass / (a.mass + this.mass)) * 2; this.pos.x += dx / d * q; this.pos.z += dz / d * q; } }
    this.center.set(this.pos.x, this.pos.y + this.h * 0.55, this.pos.z); if (L.hazards.length && (is > 2 || this.walkIn)) this.hazards(this.center, is);
  }
  slam(b, sp) { if (this.slamT > this.L.time) return; this.slamT = this.L.time + 0.4; if (b.kind === 'glass') return; this.sound('dumpf', clamp(sp / 9, 0.3, 1)); const d = V2.copy(this.imp).setY(0).normalize(); this.imp.multiplyScalar(-0.25); if (this.isEnemy) { this.damage({ amount: sp * 1.7, dir: d.clone().negate(), kind: 'wand', from: this.lastHit && this.lastHit.from, push: 0, knock: sp > 6.5, up: 1, part: 'head', stun: 3 }); this.L.fx.puff(this.center, 0x8a8578, 0.5, 0.3, 0.7, 3); } }
  pose(dt) {
    const a = this.an, c = Math.cos(this.yaw), s = Math.sin(this.yaw), v = this.vel; a.vx = v.x * c - v.z * s; a.vz = v.x * s + v.z * c; a.airborne = damp(a.airborne, this.grounded ? 0 : 1, 10, dt);
    if (this.lookAt) { const p = this.lookAt.center || this.lookAt, dx = p.x - this.pos.x, dz = p.z - this.pos.z; a.lookYaw = wrapPi(Math.atan2(dx, dz) - this.yaw); a.lookPitch = -Math.atan2((p.y + (this.lookAt.h ? this.lookAt.h * 0.35 : 0)) - this.pos.y - this.h * 0.9, Math.hypot(dx, dz)); } else { a.lookYaw = damp(a.lookYaw, 0, 6, dt); a.lookPitch = damp(a.lookPitch, 0, 6, dt); }
    this.ch.root.rotation.y = this.yaw; a.update(dt); if (a.step && this.grounded) this.footstep();
  }
  footstep() { const L = this.L; if (this.stepSound !== false) L.sound(L.stepSnd || 'schritt', this.pos, this.isPlayer ? 0.35 : 0.14); if (L.puddles) for (const p of L.puddles) if (Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < p.r) this.feet = 7; if (this.feet > 0) { this.feet--; this.side = -(this.side || 1); const f = this.forward(V); L.fx.foot(this.pos.x + f.z * 0.09 * this.side, this.pos.y, this.pos.z - f.x * 0.09 * this.side, -this.yaw + Math.PI); } }
  // Kurzer Ausruf über dem Kopf
  bark(t, dur) { if (!t || !this.L || !this.L.g.hud) return; if (this.L.g.opt.soft) t = soften(t); const s = dur || clamp(t.length * 0.065, 1.3, 4); this.an.talk = Math.min(s, 2.4); this.L.g.hud.bubble(this, t, s); if (this.L.g.audio) this.L.g.audio.speak(this.voice, t, this.center, 0.7); }
  dispose() { this.gone = true; if (this.wmesh) this.wmesh.removeFromParent(); this.ch.dispose(); }
}
