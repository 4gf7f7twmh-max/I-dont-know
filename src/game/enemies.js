// Gegner: Typen, Verhalten, Angriffe. Angriffe laufen als Generatoren, ein Bild pro Schritt.
import * as THREE from '../../vendor/three.module.min.js';
import { Actor } from './actor.js';
import { extra } from '../gfx/cast.js';
import { getClip } from '../gfx/anim.js';
import { rollator } from '../gfx/fahrzeug.js';
import { BARKS, COWER } from '../story/barks.js';
import { clamp, damp, pick, wrapPi, angleDamp, rnd, PI } from '../core/util.js';

const V = new THREE.Vector3(), V2 = new THREE.Vector3(), ST = new THREE.Vector3(), R = Math.random, RS = () => Math.random() * 2 - 1;
// Einzelne Angriffe. wind = Ausholzeit, reach = Reichweite, arc = halber Winkel
export const MOVES = {
  jab: { clip: 'jabL', wind: 0.34, k: 1, reach: 1.45, push: 1.4, part: 'head', snd: 'faust' }, cross: { clip: 'crossR', wind: 0.42, k: 1.25, reach: 1.55, push: 2.4, part: 'head', snd: 'faust' },
  kick: { clip: 'kick', wind: 0.46, k: 1.4, reach: 1.7, push: 5, part: 'chest', snd: 'faust' }, swing: { clip: 'swingR', wind: 0.46, k: 1.2, reach: 1.8, push: 2.6, part: 'head', arc: 1.0, snd: 'schlag' },
  back: { clip: 'swingL', wind: 0.22, k: 1.0, reach: 1.8, push: 2.4, part: 'head', arc: 1.0, snd: 'schlag' }, slam: { clip: 'smash', windClip: 'windHigh', wind: 0.62, k: 1.9, reach: 1.95, push: 3, knock: true, part: 'head', snd: 'schlag', heavy: true },
  stab: { clip: 'stab', wind: 0.30, k: 1.1, reach: 1.75, push: 1.2, part: 'chest', snd: 'stich', lunge: 6 }, shove: { clip: 'shove', wind: 0.34, k: 0.6, reach: 1.5, push: 7, part: 'chest', snd: 'dumpf' },
};
export const TYPES = {
  tier: { hp: 100, dmg: 10, speed: 4, moves: ['jab'], cash: [0, 0], coward: 0 }, chef: { hp: 100, dmg: 10, speed: 3, moves: ['jab'], cash: [0, 0], coward: 0 },
  bewerber: { hp: 42, dmg: 7, speed: 3.1, moves: ['jab', 'cross', 'jab', 'shove'], cash: [15, 60], coward: 0.5 },
  broker: { hp: 56, dmg: 9, speed: 3.2, moves: ['jab', 'cross', 'kick'], armed: { telefon: 0.35, sekt: 0.12 }, cash: [80, 400], coward: 0.4 },
  gast: { hp: 50, dmg: 9, speed: 3.0, moves: ['jab', 'cross', 'kick', 'shove'], armed: { sekt: 0.4 }, cash: [200, 900], coward: 0.45 },
  leiharbeiter: { hp: 60, dmg: 9, speed: 3.0, moves: ['swing', 'jab', 'cross'], armed: { knueppel: 0.4 }, cash: [4, 5], coward: 0.35 },
  blutegel: { hp: 72, dmg: 11, speed: 3.9, moves: ['stab', 'swing', 'kick', 'stab'], weapon: 'oeffner', dodge: 0.38, tempo: 1.15, cash: [300, 1200], coward: 0.1 },
  security: { hp: 118, dmg: 14, speed: 2.8, moves: ['swing', 'back', 'slam', 'kick'], weapon: 'knueppel', block: 0.6, poise: 44, cash: [11, 88], coward: 0.12 },
  metzger: { hp: 95, dmg: 14, speed: 2.9, moves: ['swing', 'slam', 'swing'], weapon: 'beil', poise: 34, ranged: { type: 'beil', min: 5, max: 14, cd: 6, dmg: 16, snd: 'wusch' }, cash: [100, 500], coward: 0.08 },
  rentner: { hp: 52, dmg: 9, speed: 1.75, moves: ['swing', 'slam', 'back'], weapon: 'stock', ranged: { type: 'kukident', min: 4, max: 15, cd: 5.5, dmg: 24 }, cash: [5, 90], coward: 0.12 },
  strickerin: { base: 'rentner', hp: 46, dmg: 8, speed: 1.7, moves: ['stab'], weapon: 'nadel', ranged: { type: 'nadel', min: 3, max: 18, cd: 2.6, dmg: 9, n: 2 }, cash: [5, 90], coward: 0.12 },
  rollator: { base: 'rentner', hp: 74, dmg: 20, speed: 2.0, moves: ['charge'], prop: 'rollator', cash: [5, 120], coward: 0, poise: 60 },
  pruefer: { hp: 68, dmg: 10, speed: 3.2, moves: ['swing', 'slam', 'jab'], weapon: 'stempelchen', ranged: { type: 'ordner', min: 5, max: 16, cd: 4.2, dmg: 13 }, cash: [20, 40], coward: 0.2 },
};

export class Director { // verteilt Angriffsrechte, damit nicht alle gleichzeitig zuschlagen
  constructor() { this.max = 2; this.rmax = 1; this.set = new Map(); this.rset = new Map(); this.dmg = 1; this.hp = 1; }
  tick(now) { for (const m of [this.set, this.rset]) for (const [a, t] of m) if (a.dead || a.gone || now > t) m.delete(a); }
  take(a, now, ranged, dur = 3.2) { const m = ranged ? this.rset : this.set; if (m.has(a)) { return true; } if (m.size >= (ranged ? this.rmax : this.max)) return false; m.set(a, now + dur); return true; }
  free(a) { this.set.delete(a); this.rset.delete(a); }
}

export class Enemy extends Actor {
  constructor(type, n = 0, o = {}) {
    const T = TYPES[type] || TYPES.broker, look = o.look || extra(T.base || type, n % 7); super(look, Object.assign({ hp: T.hp, poise: T.poise || 20, team: 'e', weapon: T.weapon, voice: { p: (look.fem ? 1.4 : 0.92) + (n % 7) * 0.05, r: 1, old: (T.base || type) === 'rentner' } }, o));
    this.type = type; this.T = T; this.isEnemy = true; this.aware = !!o.aware; this.cd = 0.6 + R(); this.rcd = 1.5 + R() * 3; this.orbit = R() < 0.5 ? 1 : -1; this.tempo = T.tempo || 1; this.seen = 0; this.see = false; this.mood = 'angry'; this.cash = Math.round(rnd.range(...T.cash)); this.barkT = 2 + R() * 5; this.home = null; this.turn = 9; this.walkIn = true;
    if (!T.weapon && T.armed) { let k = R(); for (const w in T.armed) { k -= T.armed[w]; if (k < 0) { this.setWeapon(w); break; } } } if (!this.weapon) this.hold('fists'); if (T.prop && this.addProp) this.addProp(T.prop);
  }
  addProp() { const m = this.propMesh = rollator(); this.ch.root.add(m); this.hold('carry'); }
  get diff() { return this.L.director; }
  alert(bark) { if (this.aware || this.dead) return; this.aware = true; this.an.setFace(this.mood); if (bark !== false && R() < 0.4) this.say('los'); }
  say(k) { const g = this.L.g, now = this.L.time; if (g.barkAt > now || this.dead) return; const b = BARKS[this.T.base || this.type]; if (!b || !b[k]) return; g.barkAt = now + 1.6 + R() * 1.6; this.bark(g.bag ? g.bag(b[k]) : pick(b[k])); }
  cancel() { super.cancel(); this.co = null; this.ch.u.uGlow.value.setRGB(0, 0, 0); if (this.L) this.diff.free(this); this.moving = false; }
  onFinisher() { this.cancel(); }
  findTarget() { let b = null, bd = 1e9; for (const a of this.L.actors) { if (a.team === this.team || !a.alive || a.canHit === false || a.team === 'n') continue; const d = this.distTo(a) * (a.isPlayer ? 1 : 1.3); if (d < bd) { bd = d; b = a; } } return b; }
  filter(d) { // Blocken
    if (!this.aware) this.alert(false); if (d.kind === 'wand') return true;
    if (this.T.block && this.state === 'free' && !this.co && d.melee && !d.guard && !d.knock && R() < this.T.block) { const f = this.forward(V); if (f.x * d.dir.x + f.z * d.dir.z < -0.3) { this.sound('klack', 0.9); this.an.play('cover'); this.imp.addScaledVector(d.dir, 1.5); this.L.fx.sparks(this.headPos(V2), d.dir.clone().negate(), 8, 0xffe0a0, 3); if (this.L.g.hud) this.L.g.hud.pop(this.headPos(V2), 'GEBLOCKT', 'block'); this.cd = Math.min(this.cd, 0.25); return 0.01; } }
    // Angeschlagen statt tot: Vorlage für die fristlose Kündigung
    if (this.hp - d.amount <= 0 && !this.dazedOnce && !d.finisher && !d.crit && d.melee && d.kind !== 'saege' && !this.rag && R() < (this.L.g.dazeP || 0.5) && this.pos.y > -1) { this.hp = 2; const dd = Object.assign({}, d, { amount: 0 }); this.L.fx.blood(this.headPos(V2), d.dir, 1.4, 4); if (this.L.g.onHit) this.L.g.onHit(this, dd, d.amount, V2.clone()); this.imp.addScaledVector(d.dir, 1.6); this.daze(4.6); return d.amount; }
    return true;
  }
  react(d, amt) { super.react(d, amt); if (R() < 0.22) this.say('aua'); if (!this.dead && this.hp < this.maxHp * 0.32 && !this.brave && R() < this.T.coward * 0.6) { this.flee = 5 + R() * 4; this.say('weg'); } }
  // Wegsuche: direkt bei Sicht, sonst über das Wegfeld
  go(x, z, sp, dt, t) {
    const W = this.L.world, dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz); if (d < 0.15) { this.wish.set(0, 0, 0); return true; }
    if (this.see && d < 7 && this.clear(dx / d, dz / d, Math.min(d, 1.6))) ST.set(dx / d, 0, dz / d); else { const F = W.field(t ? t.id : this.id, x, z, this.L.time); if (!W.steer(F, this.pos.x, this.pos.z, ST)) ST.set(dx / d, 0, dz / d); if (ST.lengthSq() < 0.01) ST.set(dx / d, 0, dz / d); }
    // Nachbarn ausweichen
    for (const a of this.L.actors) { if (a === this || a.dead || a.team !== this.team) continue; const ax = this.pos.x - a.pos.x, az = this.pos.z - a.pos.z, q = ax * ax + az * az; if (q < 1.5 && q > 0.001) { const k = (1.5 - q) * 0.4 / Math.sqrt(q); ST.x += ax * k; ST.z += az * k; } } ST.normalize(); this.wish.set(ST.x * sp, 0, ST.z * sp); return false;
  }
  clear(dx, dz, l) { return !this.L.world.ray(this.pos.x, this.pos.y + 0.5, this.pos.z, dx, 0, dz, l + this.r, (b) => b.on && b.y1 > this.pos.y + 0.4 && !b.ramp); }
  think(dt) {
    if (this.state === 'script') { this.wish.set(0, 0, 0); return; } if (this.co) { const r = this.co.next(dt); if (r.done) { this.co = null; this.moving = false; if (this.state === 'attack') this.setState('free'); this.diff.free(this); } return; }
    if (this.state !== 'free') { this.wish.set(0, 0, 0); return; } const t = this.target = this.findTarget(), L = this.L, now = L.time;
    if (!t || !this.aware) { this.wish.set(0, 0, 0); this.lookAt = null; if (t && this.auto !== false && this.distTo(t) < 9 && L.world.sees(this.pos.x, 1.5, this.pos.z, t.pos.x, 1.5, t.pos.z)) this.alert(); return; }
    this.cd -= dt; this.rcd -= dt; this.lookAt = t; const d = this.distTo(t), T = this.T; if ((this.seen -= dt) <= 0) { this.seen = 0.2 + R() * 0.15; this.see = L.world.sees(this.pos.x, this.pos.y + 1.5, this.pos.z, t.pos.x, t.pos.y + 1.4, t.pos.z); }
    if ((this.barkT -= dt) < 0) { this.barkT = 5 + R() * 8; if (d < 9) this.say('los'); }
    if (this.flee > 0) { this.flee -= dt; if (d < 6.5) { const a = Math.atan2(this.pos.x - t.pos.x, this.pos.z - t.pos.z); let ok = false; for (const o of [0, 0.7, -0.7, 1.4, -1.4]) if (this.clear(Math.sin(a + o), Math.cos(a + o), 1.4)) { this.wish.set(Math.sin(a + o) * T.speed * 1.25, 0, Math.cos(a + o) * T.speed * 1.25); this.yaw = angleDamp(this.yaw, a + o, 9, dt); ok = true; break; } if (!ok) { this.wish.set(0, 0, 0); if (!this.an.isPlaying('cower')) { this.an.play('cower'); this.an.setFace('fear'); this.bark(pick(COWER)); this.setState('dazed', 5); this.dazedOnce = true; } } else this.an.setFace('fear'); } else this.wish.set(0, 0, 0); return; }
    if (T.ranged && this.rcd <= 0 && this.see && d > T.ranged.min && d < T.ranged.max && this.diff.take(this, now, true, 2.5)) { this.rcd = T.ranged.cd * (0.8 + R() * 0.6); this.co = this.throwMove(T.ranged, t); return; }
    const charge = T.moves[0] === 'charge'; if (charge) { if (this.cd <= 0 && this.see && d < 11 && d > 2 && this.diff.take(this, now)) { this.co = this.charge(t); return; } this.face(t.pos.x, t.pos.z, dt); if (d > 7 || !this.see) this.go(t.pos.x, t.pos.z, T.speed, dt, t); else this.wish.set(0, 0, 0); return; }
    const mine = this.cd <= 0 && d < 5.5 && this.diff.take(this, now);
    if (mine && d < 2.3 && this.see) { const m = MOVES[pick(T.moves)]; this.co = this.strike(m, t); return; }
    this.face(t.pos.x, t.pos.z, dt); const sp = T.speed * (this.slow || 1);
    if (mine || d > 4.4 || !this.see) this.go(t.pos.x, t.pos.z, sp * (d > 6 ? 1.18 : 1), dt, t);
    else { // Kreisen und lauern
      const ax = (t.pos.x - this.pos.x) / d, az = (t.pos.z - this.pos.z) / d, w = d < 2.5 ? -1 : d > 3.6 ? 0.7 : 0; if (R() < dt * 0.3) this.orbit *= -1; let wx = ax * w + az * this.orbit * 0.55, wz = az * w - ax * this.orbit * 0.55; const l = Math.hypot(wx, wz) || 1; if (!this.clear(wx / l, wz / l, 0.8)) { this.orbit *= -1; wx = wz = 0; } this.wish.set(wx * sp * 0.6, 0, wz * sp * 0.6);
    }
  }
  glow(r, g, b) { this.ch.u.uGlow.value.setRGB(r, g, b); }
  *windup(clipName, time, t, heavy) { this.setState('attack'); this.wish.set(0, 0, 0); const c = getClip(clipName); this.an.play(clipName, { speed: c.dur / Math.max(0.1, time) }); let q = 0; while (q < time) { const dt = yield; q += dt; const p = Math.sin(clamp(q / time) * PI); if (heavy) this.glow(0.55 * p, 0.10 * p, 0); else this.glow(0.22 * p, 0.03 * p, 0.0); if (t) this.face(t.pos.x, t.pos.z, dt, q > time * 0.75 ? 3 : 10); } this.glow(0, 0, 0); }
  *strike(m, t) {
    const k = this.tempo * (this.L.director.tempo || 1); if (R() < 0.3) this.say('hit'); yield* this.windup(m.windClip || 'wind', m.wind / k, t, m.heavy); const C = getClip(m.clip), sp = 1.0 * k; this.an.play(m.clip, { speed: sp }); this.sound('wusch', 0.4); let q = 0, done = false; const end = C.dur / sp * 0.9;
    while (q < end) { const dt = yield; q += dt; if (q < C.hit / sp) { const d = this.distTo(t); this.moving = true; this.forward(V); const l = clamp((d - m.reach * 0.75) * 9, 0, m.lunge || 4.5); this.wish.set(V.x * l, 0, V.z * l); } else { this.wish.set(0, 0, 0); this.moving = false; if (!done) { done = true; this.swat(m); } } }
    if (!this.dead && m.next !== false && R() < 0.28 && this.distTo(t) < 2.2 && this.T.moves.includes('back')) yield* this.strike(Object.assign({ next: false }, MOVES.back), t); this.cd = (0.7 + R() * 1.3) / (this.L.director.rate || 1);
  }
  // trifft alles Feindliche vor sich
  swat(m, k = 1) { let n = 0; for (const a of this.L.actors.slice()) { if (a.team === this.team || !a.alive || a.canHit === false) continue; const d = this.distTo(a); if (d > m.reach + a.r * 0.6 || Math.abs(this.angleTo(a)) > (m.arc || 0.75) || Math.abs(a.pos.y - this.pos.y) > 1.3) continue; const r = a.damage({ amount: this.T.dmg * m.k * k * this.L.director.dmg, from: this, dir: this.dirTo(a, new THREE.Vector3()), kind: this.weapon || 'faust', part: m.part, push: m.push, up: m.up, knock: m.knock, melee: true }); if (r) { n++; this.sound(m.snd || 'faust', 0.9); } } if (!n) this.L.props.blast(V.copy(this.center).addScaledVector(this.forward(V2), 0.8), 0.7, 3); return n; }
  *throwMove(w, t) {
    const hand = this.wmesh; yield* this.windup('wind', 0.55, t, true); if (w.type === 'beil' && hand) hand.visible = false; this.an.play('throw', { speed: 1.3 }); let q = 0, n = 0; const N = w.n || 1; if (R() < 0.4) this.say('hit');
    while (q < 0.5) { const dt = yield; q += dt; this.face(t.pos.x, t.pos.z, dt, 5); if (n < N && q > 0.13 + n * 0.14) { n++; this.launch(w, t, n); } } if (hand) { yield* this.pause(0.8); if (this.wmesh === hand) hand.visible = true; } this.cd = Math.max(this.cd, 0.5);
  }
  launch(w, t, n) {
    const S = this.L.shots, p = this.headPos(new THREE.Vector3()).addScaledVector(this.forward(V), 0.35), q = new THREE.Vector3(t.pos.x + t.vel.x * 0.35, t.pos.y + 1.15, t.pos.z + t.vel.z * 0.35), d = p.distanceTo(q), dmg = w.dmg * this.L.director.dmg; this.sound(w.snd || 'wusch', 0.7);
    if (w.type === 'kukident') { q.y = t.pos.y + 0.1; q.x += RS() * 0.8; q.z += RS() * 0.8; const T = clamp(d / 9, 0.6, 1.3); S.fire({ type: 'kukident', p, v: S.lob(p, q, T, 10), grav: 10, owner: this, fuse: T + 0.75, boom: 2.6, dmg, kind: 'explosion', life: 6, onFuse: (s) => { this.L.fx.puff(s.p, 0xaef0f4, 1.4, 0.7, 1.6, 9, { sp: 2 }); this.L.sound('sprudel', s.p, 1); }, trail: (s) => { if (R() < 0.4) this.L.fx.puff(s.p, 0xaef0f4, 0.16, 0.5, 0.5, 1); }, snd: 'klack' }); }
    else if (w.type === 'nadel') { q.x += RS() * 0.35; q.z += RS() * 0.35; const v = q.sub(p).normalize().multiplyScalar(17); S.fire({ type: 'nadel', p, v, grav: 1.5, owner: this, dmg, point: true, stick: true, push: 0.8, r: 0.06, kind: 'nadel', snd: 'tock' }); }
    else { const T = clamp(d / 14, 0.25, 1.1); S.fire({ type: w.type, p, v: S.lob(p, q, T, 9), grav: 9, owner: this, dmg, push: 3.5, spin: 16, kind: w.type, r: 0.12, snd: w.type === 'beil' ? 'klirr' : 'papier', stick: w.type === 'beil', gone: w.type === 'ordner' ? (s) => { this.L.fx.paper(s.p, 14, 3, 3); this.sound('papier', 0.7); } : null, breaks: w.type === 'ordner' }); }
  }
  *pause(t) { let q = 0; while (q < t) q += yield; }
  *charge(t) {
    yield* this.windup('point', 0.75, t, true); this.say('hit'); const d = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); let q = 0; this.moving = true; const hit = new Set(); this.sound('rollator', 0.9);
    while (q < 1.5) { const dt = yield; q += dt; this.wish.set(d.x * 8.6, 0, d.z * 8.6); this.vel.x = d.x * 8.6 * clamp(q * 5); this.vel.z = d.z * 8.6 * clamp(q * 5); if (R() < 0.4) this.L.fx.sparks(V.set(this.pos.x, 0.05, this.pos.z), V2.set(-d.x, 0.4, -d.z), 2, 0xffc060, 4);
      for (const a of this.L.actors.slice()) { if (a === this || !a.alive || hit.has(a) || a.canHit === false || this.distTo(a) > 1.15) continue; hit.add(a); a.damage({ amount: this.T.dmg * (a.team === this.team ? 0.6 : this.L.director.dmg), from: this, dir: d.clone(), kind: 'rollator', part: 'chest', push: 8, up: 3, knock: true, melee: true, stun: 3 }); this.sound('blech', 1); }
      if (q > 0.15 && this.L.world.ray(this.pos.x, 0.6, this.pos.z, d.x, 0, d.z, 0.85, (b) => b.on && b.y1 > 0.5)) { this.sound('blech', 1); this.L.g.shake && this.L.g.shake(0.25, this.pos); this.wish.set(0, 0, 0); this.vel.set(0, 0, 0); this.moving = false; this.damage({ amount: 8, dir: d.clone().negate(), kind: 'wand', part: 'head', push: 1 }); if (!this.dead) { this.daze(2.6); this.dazedOnce = false; } return; } }
    this.moving = false; this.wish.set(0, 0, 0); this.cd = 1.4 + R();
  }
  threat(from) { // Spieler holt aus
    if (this.T.dodge && this.state === 'free' && !this.co && R() < this.T.dodge) this.co = this.sidestep(from);
  }
  *sidestep(from) { const a = Math.atan2(this.pos.x - from.pos.x, this.pos.z - from.pos.z) + (R() < 0.5 ? 0.9 : -0.9); this.imp.set(Math.sin(a) * 7.5, 0, Math.cos(a) * 7.5); this.inv = 0.28; this.sound('wusch', 0.3); this.cd = 0.15; yield* this.pause(0.3); }
  onDie(d) { this.co = null; this.diff.free(this); this.lookAt = null; this.wish.set(0, 0, 0); this.L.g.loot && this.L.g.loot(this, d); if (this.propMesh) { this.propMesh.removeFromParent(); } }
}
