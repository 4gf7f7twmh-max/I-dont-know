// Tiere als Gegner: Bosslogik mit Tierkörper, ohne Stoffpuppe.
import * as THREE from '../../vendor/three.module.min.js';
import { Boss, BM } from './boss.js';
import { pick } from '../core/util.js';
const V = new THREE.Vector3(), R = Math.random;
const BITE = { clip: 'stab', wind: 0.36, k: 1, reach: 1.75, push: 3, part: 'chest', snd: 'schmatz', lunge: 7 }, PAW = { clip: 'swingR', wind: 0.55, k: 1.3, reach: 2.7, push: 7, arc: 1.2, part: 'chest', snd: 'schlag', heavy: true, knock: true, up: 3 };
export const BEAST = {
  hyaene: { hp: 420, dmg: 13, speed: 5.2, rest: [0.35, 1.0], poise: 60, openT: 2.0, keep: 2.6, snd: 'hyaene', lines: null, moves: { biss: { w: 3, max: 3.0, run: BM.combo([BITE, BITE]) }, sprung: { w: 3, min: 3, max: 9, cd: 3.2, run: BM.leap({ wind: 0.55, time: 0.5, h: 1.5, r: 1.7, dmg: 20, snd: 'dumpf', rec: 0.5, col: 0xffc040 }) }, hetze: { w: 1.4, min: 4, max: 14, cd: 7, run: BM.charge({ wind: 0.6, speed: 10.5, time: 1.1, dmg: 16, home: 2.4, clip: 'windHigh', kind: 'hyaene', hitSnd: 'schmatz', stun: 1.8 }) }, lachen: { w: 0.8, cd: 14, run: BM.call((b) => { b.sound('hyaene', 1); b.hp = Math.min(b.maxHp, b.hp + 12); }, 'laugh', 1.4) } } },
  baer: { hp: 900, dmg: 20, speed: 3.0, rest: [0.7, 1.4], poise: 130, openT: 2.6, keep: 2.6, snd: 'knurren', moves: { tatze: { w: 3, max: 3.4, run: BM.combo([PAW, Object.assign({}, PAW, { clip: 'swingL', wind: 0.4 })]) }, sprung: { w: 2, min: 3.5, max: 11, cd: 5, run: BM.leap({ wind: 0.8, time: 0.75, h: 3.0, r: 4.0, dmg: 28, col: 0xff3020 }) }, sturm: { w: 2, min: 4, cd: 6, run: BM.charge({ wind: 0.9, speed: 10.5, time: 1.5, dmg: 26, r: 1.7, clip: 'windHigh', home: 0.9, stun: 3.0, push: 12 }) } } },
  schwein: { hp: 24, dmg: 8, speed: 3.3, rest: [0.9, 2.2], poise: 30, openT: 1.0, keep: 2.2, snd: 'quietsch', small: true, moves: { hops: { w: 1, max: 4.2, run: BM.leap({ wind: 0.42, time: 0.42, h: 1.2, r: 1.15, dmg: 8, snd: 'tock', rec: 0.4, col: 0xff90b8, knock: false }) } } },
};
export class Beast extends Boss {
  constructor(kind, o = {}) {
    const T = BEAST[kind]; super({ tier: kind }, Object.assign({ base: 'tier' }, T, o)); this.kind = kind; const D = this.ch.D; this.r = D.r; this.h = D.h; this.mass = D.mass; this.small = !!T.small; if (this.small) { this.isBoss = false; this.vip = false; this.noLoot = false; this.cash = 50 + ((R() * 200) | 0); } this.sndN = T.snd; this.stepSound = !this.small; this.turn = kind === 'baer' ? 5 : 9;
  }
  setWeapon() { return this; }
  hold() {}
  headPos(out = new THREE.Vector3()) { this.ch.root.updateWorldMatrix(false, false); if (this.small) return out.copy(this.pos).setY(this.pos.y + 0.8); this.ch.head.getWorldPosition(out); return out; }
  voiceHit() { if ((this.vt || 0) > this.L.time) return; this.vt = this.L.time + 0.5; this.sound(this.sndN, 0.6); }
  bark(t) { if (this.L && this.L.g.hud) this.L.g.hud.bubble(this, t, 1.6); this.an.talk = 0.8; }
  knock(dir, push = 4) { this.cancel(); this.imp.addScaledVector(dir, push * 0.8 / this.mass); this.an.play('hitF', { speed: 0.8 }); this.setState('hit', 0.45); }
  flinch(dir) { this.imp.addScaledVector(dir, 1.5 / this.mass); this.an.play('hitF'); this.setState('hit', 0.3); }
  onZero(d) { return this.small ? true : super.onZero(d); }
  die(d = {}) {
    if (this.dead) return; const L = this.L, g = L.g; this.dead = true; this.hp = 0; this.cancel(); this.setState('dead'); this.wish.set(0, 0, 0); if (this.small) { L.fx.debris(this.center, 22, 4, 0xff7fa8, 0.06); L.fx.coins(this.center, 16, 4); L.sound('glas', this.center, 0.9); L.sound('muenz', this.center, 0.7); g.onKill && g.onKill(this, d); if (this.onDie) this.onDie(d); L.fx.after(0.01, () => { if (!this.gone) L.remove(this); }); return; }
    this.an.play('tot'); this.sound(this.sndN, 1); L.fx.after(0.7, () => { if (!this.gone) L.fx.puddle(this.pos.x, this.pos.y, this.pos.z, 1.5); }); g.onKill && g.onKill(this, d);
  }
  dropWeapon() {} sever() { return null; } cutBy() {}
}
export { pick, V, BITE };
