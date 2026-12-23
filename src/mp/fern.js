// Ferngesteuerte Figuren: Zustand einpacken, prüfen, auspacken und glätten.
// Eine ferne Figur ist ein normaler Player oder Enemy, dessen Denken, Laufen und Leiden überschrieben sind.
// Nimmt man die Überschreibungen weg, denkt sie wieder selbst. So wechselt der Gastgeber, ohne dass jemand neu gebaut wird.
import * as THREE from '../../vendor/three.module.min.js';
import { Actor } from '../game/actor.js';
import { MODELS, WEAPONS, KILLNAMES } from '../game/weapons.js';
import { HOLD, FACES, clipNames } from '../gfx/anim.js';
import { raffke } from '../gfx/cast.js';
import { angleDamp, clamp, damp, wrapPi } from '../core/util.js';

const V = new THREE.Vector3(), V2 = new THREE.Vector3(), R = Math.random, RS = () => Math.random() * 2 - 1, q = Math.round;
export const ZUSTAND = ['free', 'attack', 'roll', 'hit', 'down', 'getup', 'dazed', 'finish', 'dead', 'charge', 'script'], TEILE = ['head', 'armL', 'armR', 'legL', 'legR'], NE = 17;
const MOD = [null, ...Object.keys(MODELS)], CL = [null, ...clipNames()], HK = Object.keys(HOLD), FK = Object.keys(FACES), idx = (L) => new Map(L.map((x, i) => [x, i])), ZI = idx(ZUSTAND), MI = idx(MOD), CI = idx(CL), FI = idx(FK), HI = idx(HK.map((k) => HOLD[k]));
export const F = { ziel: 1, feuer: 2, gier: 4, rennt: 8, traegt: 16, sicher: 32, gehalten: 64, schutz: 128 };
// ---- Prüfen: alles aus dem Netz ist fremd -------------------------------------------------------
export const Z = (x, lo, hi, d = 0) => (typeof x === 'number' && x === x ? (x < lo ? lo : x > hi ? hi : x) : d);
export const TXT = (s, n) => (typeof s === 'string' ? s.replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, n) : '');
export const ID = (s) => (typeof s === 'string' && /^[a-z0-9]{1,10}$/.test(s) ? s : null);
export const ART = (k) => (typeof k === 'string' && Object.hasOwn(KILLNAMES, k) ? k : 'sturz');
export const maskeVon = (a) => TEILE.reduce((m, t, i) => m | (a.cut && a.cut[t] ? 1 << i : 0), 0);

export function packen(a) {
  const an = a.an, p = a.rag ? a.center : a.pos, v = a.vel, i = a.imp, tot = a.dead;
  const f = (an.aim > 0.5 ? F.ziel : 0) | (a.sawOn || a.L && a.L.time - (a.schussT || -9) < 0.22 ? F.feuer : 0) | (a.gierT > 0 ? F.gier : 0) | (a.running ? F.rennt : 0) | (a.held ? F.traegt : 0) | (a.inv > 0 ? F.sicher : 0) | (a.gehalten ? F.gehalten : 0) | (a.schutz > 0 ? F.schutz : 0);
  return [q(p.x * 100), q(p.y * 100), q(p.z * 100), q(wrapPi(a.yaw) * 100), q((v.x + i.x) * 10), q((v.z + i.z) * 10), tot ? 8 : ZI.get(a.state) || 0, MI.get(a.weapon) || 0, tot ? 0 : Math.max(1, Math.ceil(clamp(a.hp / a.maxHp) * 100)), CI.get(an.current) || 0, q((an.tempo || 1) * 100), an.seq || 0, f, q(clamp(an.aimPitch, -1.4, 1.4) * 100), a.life || 0, HI.get(an.hold) || 0, FI.get(an.faceName) || 0];
}
export function lesen(E, o = 0) {
  if (!Array.isArray(E) || E.length < o + NE) return null; const n = (i, lo, hi) => Z(E[o + i], lo, hi), I = (i, hi) => n(i, 0, hi) | 0;
  return { x: n(0, -6000, 6000) / 100, y: n(1, -8000, 3000) / 100, z: n(2, -6000, 6000) / 100, yaw: n(3, -400, 400) / 100, vx: n(4, -250, 250) / 10, vz: n(5, -250, 250) / 10, s: ZUSTAND[I(6, ZUSTAND.length - 1)], w: MOD[I(7, MOD.length - 1)], hp: n(8, 0, 100) / 100, c: CL[I(9, CL.length - 1)], sp: n(10, 10, 600) / 100, cs: I(11, 1023), f: I(12, 255), p: n(13, -150, 150) / 100, life: I(14, 1e6), h: HK[I(15, HK.length - 1)], fc: FK[I(16, FK.length - 1)] };
}
// Aussehen der Spieler: vier Garderoben, acht Stoffe, damit zwei Protze auseinanderzuhalten sind
export const GARDEROBE = ['billig', 'business', 'protz', 'gold']; const STOFF = [null, 0x1f5a4a, 0x7a2a5a, 0x2a4a9a, 0xa0561a, 0x3c3c46, 0x9a2418, 0x4a7a2a];
export function aussehen(look, fem, v) { const c = raffke(!!fem, GARDEROBE[look] || 'billig'); if (v) { c.key += '_v' + v; c.jacket = STOFF[v]; if (c.pants === null) c.pants = STOFF[v]; } return c; }

// ---- Überschreibungen ------------------------------------------------------------------------------
const FERN = {
  think() {}, die() {}, react() {}, hazards() {}, canTake() { return false; },
  guide(dt) { // Dauerfeuer und Säge nachstellen, das wird nicht einzeln gemeldet
    const n = this.n; this.nAge += dt; if (!n || this.finBy || !(n.f & F.feuer)) return; this.fcool = (this.fcool || 0) - dt;
    if (this.weapon === 'tacker') { if (this.fcool > 0) return; const W = WEAPONS.tacker, L = this.L; this.fcool = W.rate; this.an.recoil = W.recoil; this.sound('tacker', 0.8); const m = this.muzzle ? this.muzzle(W) : this.bone('haR'), cp = Math.cos(n.p), d = V.set(Math.sin(this.yaw) * cp + RS() * 0.02, -Math.sin(n.p) + RS() * 0.02, Math.cos(this.yaw) * cp + RS() * 0.02), h = L.world.ray(m.x, m.y, m.z, d.x, d.y, d.z, W.range), t = h ? h.t : W.range; V2.copy(m).addScaledVector(d, t); L.fx.tracer(m, V2, 0xdfe8ff, 0.007); if (h && R() < 0.5) L.fx.sparks(V2, V.set(h.nx, h.ny, h.nz), 3, 0xffd9a0, 3); }
    else if (this.weapon === 'saege') { if (this.wmesh) this.wmesh.position.set(RS(), RS(), RS()).multiplyScalar(0.009); if (this.fcool <= 0) { this.fcool = 0.42; this.sound('saegestart', 0.4); } }
  },
  move(dt) {
    const n = this.n, p = this.pos; if (n && !this.finBy) {
      const k = Math.min(this.nAge, 0.25), x = n.x + n.vx * k, z = n.z + n.vz * k, dx = x - p.x, dz = z - p.z; if (dx * dx + dz * dz > 12) p.set(x, n.y, z); else { const u = 1 - Math.exp(-13 * dt); p.x += dx * u; p.z += dz * u; p.y = Math.abs(n.y - p.y) > 1.5 ? n.y : damp(p.y, n.y, 16, dt); }
      this.vel.x = damp(this.vel.x, n.vx, 12, dt); this.vel.z = damp(this.vel.z, n.vz, 12, dt); this.yaw = angleDamp(this.yaw, n.yaw, 16, dt);
    } this.grounded = true; this.center.set(p.x, p.y + this.h * 0.55, p.z);
  },
  ragUpdate(dt) {
    const L = this.L, W = L.world, r = this.rag, p = this.center, ox = p.x, oy = p.y, oz = p.z, n = this.n; r.update(dt, W); r.get('chest', p); const vx = (p.x - ox) / Math.max(dt, 0.004), vz = (p.z - oz) / Math.max(dt, 0.004), sp = Math.hypot(vx, vz); this.an.faceUpdate(dt);
    if (sp > 2.4 && sp < 60 && r.age < 3) { const h = W.ray(ox, oy, oz, vx / sp, 0, vz / sp, 0.55, (b) => b.kind === 'glass'); if (h && h.box.pane) L.breakPane(h.box.pane, V.set(vx, 0, vz)); }
    if (n && !this.dead && !this.finBy) { const dx = n.x - p.x, dy = n.y - p.y, dz = n.z - p.z, d = Math.hypot(dx, dz), k = d > 4 ? 1 : 1 - Math.exp(-(d > 0.5 ? 4 : 1.5) * dt); schiebe(r, dx * k, Math.abs(dy) > 1.5 ? dy * k : 0, dz * k); }
    if (p.y < W.killY) L.remove(this);
  },
  // Treffer durch jemanden auf diesem Rechner: Bild und Ton sofort, über Leben und Tod entscheidet der Besitzer
  damage(d) {
    const n = this.n, L = this.L, fin = !!d.finisher; if (this.dead || this.gone || !this.mp.scharf) return 0; if (!fin && (this.finBy || n && (n.f & (F.sicher | F.gehalten)) || this.state === 'finish')) return 0;
    const g = L.g, dir = d.dir || V.set(0, 0, 1), amt = d.amount, part = d.part || 'chest', hy = part === 'head' ? this.h * 0.9 : part === 'leg' ? this.h * 0.35 : this.h * 0.68, hp = new THREE.Vector3(this.pos.x - dir.x * this.r * 0.7, this.pos.y + hy, this.pos.z - dir.z * this.r * 0.7); if (this.rag) hp.copy(this.center); this.lastHit = d; this.schub = { dir: dir.clone(), push: d.push || 3, up: d.up || 1.4 }; this.hitFlash = 0.5;
    if (!d.bloodless) zeichne(this, part, dir, Math.min(amt, 60), hp, d.push); if (g.onHit) g.onHit(this, d, Math.min(amt, this.maxHp), hp); this.voiceHit(amt); if (this.rag && !fin) this.rag.impulseAll(V.copy(dir).multiplyScalar((d.push || 2) * 0.5).setY(d.up || 1.2)); this.mp.treffer(this, d, amt); if (fin) { d.maske = maskeVon(this); sterben(this, d); } return amt;
  },
};
export function zeichne(a, part, dir, amt, p, push = 1) { const L = a.L; L.fx.blood(p, dir, clamp(amt / 16, 0.35, 3), 2.6 + push * 0.35); a.wound(part, dir, clamp(0.045 + amt * 0.0016, 0.05, 0.13)); a.bloody = Math.min(a.isBoss ? 0.32 : 0.8, a.bloody + amt / 260); a.ch.u.uBlood.value = a.bloody * (L.g.opt.gore ? 1 : 0); if (part === 'head' && amt > 9 && R() < 0.35) L.fx.teeth(a.headPos(V2), dir, 1 + (R() * 3 | 0)); }
const schiebe = (r, x, y, z) => { if (r.sleep > 0.7 && x * x + z * z > 0.0004) r.sleep = 0; for (let i = 0; i < r.p.length; i += 3) { r.p[i] += x; r.q[i] += x; r.p[i + 1] += y; r.q[i + 1] += y; r.p[i + 2] += z; r.q[i + 2] += z; } };

export function fern(a, mp) { a.mine = false; a.mp = mp; a.nAge = 0; a.cs = -1; a.co = null; a.finBy = null; a.noHazard = true; Object.assign(a, FERN); return a; }
export function eigen(a) { for (const k in FERN) if (Object.hasOwn(a, k)) delete a[k]; a.mine = true; a.finBy = null; a.noHazard = false; a.n = null; a.inv = 0; a.an.stop(); a.gehalten = null; a.imp.set(0, 0, 0); a.wish.set(0, 0, 0); if (a.dead) return a; if (a.rag) a.setState('down', 0.5); else a.setState('free'); return a; }

// Neuer Stand vom Besitzer
export function anwenden(a, n) {
  a.n = n; a.nAge = 0; if (a.dead) return; a.hp = n.hp * a.maxHp; a.gierT = n.f & F.gier ? 1 : 0; a.running = !!(n.f & F.rennt); a.ghost = n.f & F.schutz ? 0.45 : 0; if (a.finBy || n.s === 'dead') return;
  if (n.s === 'down' && !a.rag) { const s = a.schub || { dir: V.set(-Math.sin(n.yaw), 0, -Math.cos(n.yaw)).clone(), push: 3, up: 1.4 }; a.pos.set(n.x, a.pos.y, n.z); a.knock(s.dir, s.push, s.up, 99); } else if (n.s !== 'down' && a.rag) { a.rag = null; a.resetHip(); a.pos.set(n.x, n.y, n.z); a.yaw = n.yaw; a.ch.root.rotation.y = a.yaw; a.vel.set(0, 0, 0); }
  const s = n.f & F.gehalten ? 'finish' : n.s; if (a.state !== s) a.setState(s, 99); if (n.w !== a.weapon) { a.setWeapon(n.w); if (n.w === 'saege') a.sound('saegestart', 0.6); } a.an.hold = HOLD[n.h] || null; a.an.aim = n.f & F.ziel ? 1 : 0; a.an.aimPitch = n.p; if (a.an.faceName !== n.fc) a.an.setFace(n.fc);
  if (n.cs !== a.cs) { const erst = a.cs < 0; a.cs = n.cs; if (n.c) { if (!a.rag) a.an.play(n.c, { speed: n.sp, at: erst ? 0.2 : 0 }); } else a.an.stop(); }
}
// Tod einer fernen Figur, Schnittkanten wie beim Besitzer
export function sterben(a, d, maske) { if (a.dead || a.gone) return; if (maske !== undefined) d.maske = maske; a.finBy = null; a.todAt = performance.now(); if (a.rag && a.state === 'finish') a.setState('down', 99); Actor.prototype.die.call(a, d); a.ghost = 0; if (a.ch.u.uGhost) a.ch.u.uGhost.value = 0; }
