// Spielkern: Schleife, Zeitlupe, Trefferreaktionen, Geld, Beute, Tod.
import * as THREE from '../../vendor/three.module.min.js';
import { Engine } from '../core/engine.js';
import { Input } from '../core/input.js';
import { Audio } from '../core/audio.js';
import { Cam } from './cam.js';
import { Player } from './player.js';
import { KILLNAMES, MULTI, WEAPONS } from './weapons.js';
import { raffke } from '../gfx/cast.js';
import { Hud } from '../ui/hud.js';
import { Bag, clamp, damp, lerp, money, num, pick } from '../core/util.js';

const V = new THREE.Vector3(), R = Math.random;
const PARTS = { head: 'kopf' };
const NEWSKILL = ['RAFF +{n} %  Mitarbeiter {w}. Anleger erfreut.', 'EILMELDUNG: {w}. RAFF steigt auf Jahreshoch.', 'RAFF +{n} %  Personalie: {w}.'];
export class Game {
  constructor(canvas, hudRoot, save) {
    this.save = save; this.opt = save.opt; this.canvas = canvas; this.engine = new Engine(canvas); this.input = new Input(canvas); this.audio = new Audio(this); this.cam = new Cam(this); this.hud = new Hud(this, hudRoot); this.level = null; this.player = null; this.locked = true; this.running = false; this.paused = false; this.time = 0; this.barkAt = 0; this.quipAt = 0; this.bags = new Map(); this.stopT = 0; this.slowK = 1; this.slowT = 0; this.gierOn = false; this.hurtV = 0; this.cash = 0; this.run = null; this.dazeP = 0.5; this.multiT = 0; this.multi = 0; this.tasks = []; this.corpses = []; this.input.sens = this.opt.sens; this.input.invert = this.opt.invert; this.dedT = 0; this.simK = 1; this.uiOpen = 0; this.want = { trip: 0, gray: 0, speed: 0 }; this.stats = this.blank();
    this.pickQuality(); addEventListener('resize', () => this.engine.resize()); this.loop = this.loop.bind(this);
  }
  blank() { return { kills: 0, fin: 0, deaths: 0, windows: 0, cash: 0, heads: 0, hits: 0, hurt: 0, time: 0, multi: 0, names: {} }; }
  pickQuality() { let q = this.opt.quality; if (q === 'auto') { q = 'mid'; try { const gl = this.engine.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'), n = String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''); if (/RTX|RX \d{4}|Radeon Pro|M[1-9]( |$|,)|Apple M|GTX 1[06]|Arc/i.test(n)) q = 'high'; else if (/SwiftShader|llvmpipe|Basic Render|HD Graphics|GMA/i.test(n)) q = 'low'; } catch { /* Mittel passt fast immer */ } } if (this.engine.quality !== q || !this.engine.w) { this.engine.setQuality(q); if (this.level) this.level.setQuality(); } this.maxDead = { low: 6, mid: 10, high: 14 }[q]; }
  bag(list) { let b = this.bags.get(list); if (!b) this.bags.set(list, b = new Bag(list)); return b.next(); }
  // ---- Schauplatz und Figur ---------------------------------------------------
  setLevel(L) { if (this.level && this.level !== L) this.clearLevel(); this.level = L; this.corpses.length = 0; this.barkAt = this.quipAt = 0; L.use(); L.onWindow = (p) => { this.lastWindow = p; }; L.looseWeapon = (m, p, a) => this.looseWeapon(m, p, a); this.cam.snap = true; this.engine.fx.trip = 0; this.want.trip = 0; this.want.gray = 0; this.hurtV = 0; this.audio.clear(); }
  clearLevel() { if (!this.level) return; const L = this.level; this.level = null; this.player = null; this.hud.reset(); L.dispose(); this.gierOn = false; this.slowT = 0; this.slowK = 1; }
  spawnPlayer(x, z, yaw, o = {}) { const r = this.run || { fem: false, look: 'billig', arms: { faust: true }, ammo: {}, perks: [] }, cfg = raffke(r.fem, o.look || r.look || 'billig'), p = new Player(this, cfg, Object.assign({ name: r.fem ? 'Rica Raffke' : 'Rico Raffke', perk: this.perk() }, o)); this.level.add(p); this.level.players = [p]; p.place(x, z, yaw); p.arms = Object.assign({ faust: true }, r.arms); p.ammo = Object.assign({}, r.ammo); if (r.hp) p.hp = clamp(r.hp, 45, p.maxHp); p.gier = r.gier || 0; p.rendital = !!(r.flags && r.flags.rendital); this.player = p; p.equip(r.cur && p.arms[r.cur] ? r.cur : 'faust'); this.cam.behind(p); return p; }
  perk() { const P = { hp: 0, dmg: 1, ammo: 1, gier: 1, roll: 1, cash: 1, life: 0, heal: 1 }; for (const k of (this.run && this.run.perks) || []) { if (k === 'fell') P.hp += 35; if (k === 'ellbogen') P.dmg *= 1.25; if (k === 'spesen') { P.ammo *= 1.6; } if (k === 'gier') P.gier *= 1.5; if (k === 'abgang') P.roll *= 1.25; if (k === 'provision') P.cash *= 1.5; if (k === 'klein') P.life = 1; if (k === 'mett') P.heal *= 1.6; } const d = this.opt.diff; P.dmg *= [1.35, 1, 0.92][d] || 1; return P; }
  store() { const r = this.run, p = this.player; if (!r || !p) return; r.arms = Object.assign({}, p.arms); r.ammo = Object.assign({}, p.ammo); r.hp = Math.max(50, p.hp); r.gier = p.gierT > 0 ? 0 : p.gier; r.cur = p.cur; r.cash = this.cash; }
  difficulty(L = this.level) { const D = L.director, d = this.opt.diff; D.max = [1, 2, 3][d]; D.rmax = [1, 1, 2][d]; D.dmg = [0.55, 1, 1.45][d]; D.rate = [0.8, 1, 1.35][d]; D.tempo = [0.88, 1, 1.15][d]; this.dazeP = [0.65, 0.5, 0.4][d]; }
  // ---- Rückmeldungen aus dem Kampf ---------------------------------------------
  shake(k, p) { if (p) k *= clamp(1.3 - V.copy(p).distanceTo(this.cam.pos) / 18); if (k > 0) this.cam.shake(k); }
  kick(k) { this.cam.kickP = Math.min(0.12, this.cam.kickP + k); }
  slow(k, t) { if (this.mp) return; this.slowK = k; this.slowT = Math.max(this.slowT, t); }
  impact(p, dmg) { if (!p.isPlayer) return; this.stopT = Math.max(this.stopT, clamp(0.022 + dmg * 0.0013, 0.025, this.mp ? 0.045 : 0.095)); this.shake(clamp(0.07 + dmg * 0.006, 0.08, 0.45)); if (this.input.pad !== null) this.rumble(clamp(dmg / 50), 90); }
  rumble(k, ms) { try { const gp = navigator.getGamepads()[this.input.pad]; if (gp && gp.vibrationActuator) gp.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: k, weakMagnitude: k * 0.6 }); } catch { /* ohne Rütteln */ } }
  onHit(a, d, amt, pos) {
    const p = this.player, mine = d.from && d.from.isPlayer; if (a.isPlayer) return; if (!mine) return; const pc = Math.max(1, Math.round(amt / a.maxHp * 100)); this.stats.hits++; if (d.crit) this.stats.heads++; if (d.kind !== 'saege' || R() < 0.35) this.hud.pop(pos, '-' + Math.min(999, pc) + ' %', d.crit ? 'crit' : pc >= 40 ? 'hi' : ''); if (p) { p.chainT = Math.max(p.chainT, 3.4); if (d.kind !== 'finisher') p.addGier(amt * 0.08); }
    if (d.melee && this.opt.gore && R() < amt / 130) this.hud.lens(1);
  }
  onSever(a, part) { if (part === 'head' && a.lastHit && a.lastHit.from && a.lastHit.from.isPlayer) { this.stats.capitals = (this.stats.capitals || 0) + 1; this.cut = 0.3; } }
  onKill(a, d) {
    this.corpses.push(a); this.trimDead(); const by = d.from, mine = by && by.isPlayer; if (this.onKillHook) this.onKillHook(a, d); if (a.isPlayer || this.mp && !mine) return; if (!mine) { if (d.kind === 'ofen' || d.kind === 'strom') this.killTitle(a, d, 1); return; }
    const p = by, s = this.stats; s.kills++; if (d.kind === 'finisher' || d.finisher) s.fin++; p.chain++; p.chainT = 6.5; const m = Math.min(9, p.chain), c = this.mp ? 0 : Math.round((a.cash || 0) * m * p.perk.cash); if (c) { this.earn(c, null, p, a.center); if (this.opt.gore !== undefined) this.level.fx.money(a.center, Math.min(18, 4 + m * 2), 2.2, 3); } this.killTitle(a, d, m); const kind = d.crit && a.cut && a.cut.head ? 'kopf' : d.wkind || d.kind; s.names[kind] = (s.names[kind] || 0) + 1;
    this.multi = this.multiT > 0 ? this.multi + 1 : 1; this.multiT = 1.4; if (this.multi > 1) { const t = MULTI[Math.min(6, this.multi)]; this.hud.killName(t, 'x' + this.multi, true); s.multi = Math.max(s.multi, this.multi); p.quip('multi', 0.5); this.audio.play('kasse', null, 0.5); } else if (d.kind === 'fenster') { s.windows++; p.quip('fenster', 0.8); } else p.quip('kill', 0.25);
    if (this.cut > 0 || d.crit) { this.slow(0.32, 0.28); this.cut = 0; } if (this.lastFoe && this.lastFoe() === 0) this.slow(0.22, 0.85);
  }
  killTitle(a, d, m) { const cut = a.cut && a.cut.head && d.kind !== 'finisher', k = cut && R() < 0.6 ? 'kopf' : d.kind === 'finisher' && R() < 0.5 && KILLNAMES[d.wkind] ? d.wkind : d.kind, L = KILLNAMES[k] || KILLNAMES.sturz, t = this.bag(L); this.hud.killName(t, (a.name || '') + (a.name && m > 1 ? '  ' : '') + (m > 1 ? 'Provision x' + m : ''), d.kind === 'finisher'); if (R() < 0.22) this.hud.news1(pick(NEWSKILL).replace('{n}', (0.3 + R() * 4).toFixed(1).replace('.', ',')).replace('{w}', 'Vorgang "' + t + '" abgeschlossen')); }
  onFell(a) { if (a.lastHit && a.lastHit.from && a.lastHit.from.isPlayer && !a.fellCounted) { a.fellCounted = true; } }
  trimDead() { while (this.corpses.length > this.maxDead) { let i = 0; for (let k = 0; k < this.corpses.length - 3; k++) { const c = this.corpses[k]; if (c.gone || !this.visible(c.center)) { i = k; break; } } const c = this.corpses.splice(i, 1)[0]; if (!c.gone && !c.keep) this.level.remove(c); } }
  visible(p) { V.copy(p).project(this.engine.camera); return V.z < 1 && Math.abs(V.x) < 1.1 && Math.abs(V.y) < 1.1; }
  earn(n, label, p, pos) { if (p && !p.isPlayer) { p.cash = (p.cash || 0) + n; return; } this.cash += n; this.stats.cash += Math.max(0, n); if (pos && n >= 1) this.hud.pop(V.copy(pos).setY(pos.y + 0.5), '+' + num(n) + ' DM', 'cash'); if (label) this.hud.toast((n >= 0 ? '+' : '') + money(n) + '  ' + label, n >= 0 ? 'gold' : 'bad'); if (n > 0) this.audio.play('klimper', null, 0.35); }
  loot(a, d) {
    const p = this.player, L = this.level; if (!p || a.noLoot || this.noLoot) return; const S = L.shots, low = p.hp / p.maxHp, at = (t, o) => S.pickup(t, a.center.x, Math.max(a.pos.y, a.center.y - 0.4) + 0.4, a.center.z, Object.assign({ v: new THREE.Vector3((R() - 0.5) * 2.4, 3 + R(), (R() - 0.5) * 2.4), life: 22 }, o)); if (a.center.y < -1) return; const n = S.items.length; if (n > 9) return;
    if (R() < (low < 0.3 ? 0.55 : low < 0.6 ? 0.28 : 0.08)) at('mett'); else if (p.arms.tacker && p.ammo.tacker < 70 && R() < 0.35) at('klammern'); else if (p.arms.muenz && p.ammo.muenz < 12 && R() < 0.28) at('muenzen'); else if (p.arms.saege && p.ammo.saege < 45 && R() < 0.25) at('sprit'); else if (p.arms.rakete && p.ammo.rakete < 3 && R() < 0.14) at('rakete'); else if (a.weapon === 'sekt' && R() < 0.6) at('sekt', { scale: 1.2 });
  }
  looseWeapon(m, p, a) { this.level.scene.add(m); m.position.copy(p); const v = new THREE.Vector3((R() - 0.5) * 3, 2 + R() * 2, (R() - 0.5) * 3), w = new THREE.Vector3(R() * 12, R() * 6, R() * 12); let t = 0; const L = this.level, f = (dt) => { t += dt; if (v.lengthSq() > 0.001) { v.y -= 12 * dt; m.position.addScaledVector(v, dt); m.rotation.x += w.x * dt; m.rotation.y += w.y * dt; m.rotation.z += w.z * dt; const g = L.world.ground(m.position.x, m.position.z, m.position.y + 0.3, 0.6); if (m.position.y < g + 0.05) { if (v.y < -1.5) L.sound('klirr', m.position, 0.4); m.position.y = g + 0.05; v.set(v.x * 0.4, -v.y * 0.25, v.z * 0.4); w.multiplyScalar(0.4); if (Math.abs(v.y) < 0.5) { v.set(0, 0, 0); m.rotation.x = Math.PI / 2; } } } if (t > 14) { m.removeFromParent(); L.ticks.splice(L.ticks.indexOf(f), 1); } }; L.tick(f); }
  playerHurt(r, d) { this.hurtV = Math.min(0.8, this.hurtV + 0.10 + r / 70); this.shake(clamp(r / 40, 0.1, 0.55)); this.hud.hurt(); this.stats.hurt += r; this.audio.play('aua', null, 0.5); if (this.opt.gore && r > 9) this.hud.lens(1); this.engine.fx.ca = Math.min(0.6, this.engine.fx.ca + r / 60); this.player.chain = Math.max(0, this.player.chain - 1); }
  playerDied(p, d) { this.stats.deaths++; if (this.mp) return this.mp.ichTot(p, d); this.slow(0.25, 1.6); this.want.gray = 1; this.cam.mode = 'dead'; this.hud.objective(''); this.audio.play('tod', null, 1); this.audio.duck(0.25, 3); if (this.onDeath) this.after(1.5, () => this.onDeath(p, d)); }
  setGier(p, on) { if (!p.isPlayer) return; this.gierOn = on; this.engine.flashCol.setRGB(1, 0.8, 0.2); this.engine.fx.flash = on ? 0.6 : 0; if (on) this.hud.banner('GIERRAUSCH', null, 1.1, 'gold'); this.audio.mood(on ? 1 : 0); }
  finisher(p, v, on) { if (!p.isPlayer) return; this.cam.finisher(p, v, on); this.finOn = on; if (on) { this.slow(0.5, 0.18); this.hud.unhint('finish'); this.usedFin = true; } else { this.shake(0.3); this.hud.lens(3); } }
  follow(p, t) { this.cam.followObj(p, t); }
  after(t, f) { const q = { t, f }; this.tasks.push(q); return q; } // Echtzeit
  // ---- Eingabe ---------------------------------------------------------------------
  control() {
    const I = this.input, p = this.player, c = p.ctl; c.attack = c.aimEdge = c.roll = c.use = c.finish = c.gier = c.melee = false; c.weapon = null; c.next = 0; c.fire = c.aim = c.sprint = false; c.mx = c.mz = 0; if (this.bot && this.bot(p, c, this.dt)) return; if (this.locked || !I.enabled || p.dead) return;
    const y = this.cam.yaw, s = Math.sin(y), k = Math.cos(y), ax = I.axis.x, ay = I.axis.y; c.mx = s * ay - k * ax; c.mz = k * ay + s * ax; c.yaw = y; c.pitch = this.cam.pitch - (p.W.ranged && !this.cam.fp ? 0.0 : 0); c.attack = I.hit('attack'); c.fire = I.down('attack'); c.aim = I.down('aim'); c.aimEdge = I.hit('aim'); c.roll = I.hit('roll'); c.sprint = I.down('sprint'); c.use = I.hit('use'); c.finish = I.hit('finish'); c.gier = I.hit('gier'); c.melee = I.hit('melee'); for (let i = 1; i <= 8; i++) if (I.hit('w' + i)) c.weapon = ['faust', 'telefon', 'tacker', 'golf', 'sekt', 'muenz', 'saege', 'rakete'][i - 1]; if (I.wheel) { c.next = I.wheel > 0 ? 1 : -1; I.wheel = 0; } if (I.hit('next')) c.next = 1;
  }
  // ---- Schleife -----------------------------------------------------------------------
  start() { if (this.running) return; this.running = true; this.last = performance.now(); requestAnimationFrame(this.loop); }
  loop(now) { if (!this.running) return; requestAnimationFrame(this.loop); const ms = now - this.last; this.last = now; if (ms <= 0) return; this.frame(Math.min(ms / 1000, 0.1)); if (!this.paused && ms < 250 && document.visibilityState === 'visible') this.engine.adapt(ms); }
  frame(raw) { this.input.poll(raw); if (this.onFrame) this.onFrame(raw); if (this.level) { if (!this.paused) this.step(raw); if (this.level && (!this.paused || this.pauseDraw)) { this.pauseDraw = false; this.draw(raw); } } this.audio.update(raw); this.input.endFrame(); }
  step(raw) {
    const E = this.engine, fx = E.fx, L = this.level; this.time += raw; this.stats.time += raw; for (let i = this.tasks.length - 1; i >= 0; i--) { const q = this.tasks[i]; if ((q.t -= raw) <= 0) { this.tasks.splice(i, 1); q.f(); if (this.level !== L) return; } }
    let k = this.simK; if (this.slowT > 0) { this.slowT -= raw; k *= this.slowK; if (this.slowT <= 0) this.slowK = 1; } if (this.gierOn && !this.mp) k *= 0.42; if (this.stopT > 0) { this.stopT -= raw; k *= 0.04; } if (this.multiT > 0) this.multiT -= raw * Math.max(0.3, k); const dt = raw * k, p = this.player; if (p) p.timeK = this.gierOn && !this.locked ? (this.mp ? 1.25 : 2.0) : 1; this.dt = dt; this.k = k;
    if (p) this.control(); const n = Math.max(1, Math.ceil(raw * Math.min(1, k + 0.2) / 0.034)); for (let i = 0; i < n && this.level === L; i++) { L.update(dt / n); if (p) { const c = p.ctl; c.attack = c.aimEdge = c.roll = c.use = c.finish = c.gier = c.melee = false; c.weapon = null; c.next = 0; } } if (this.level !== L) return;
    if (this.story) this.story.update(dt, raw); if (this.level !== L) return; if (this.mp) this.mp.update(dt, raw); this.cam.update(dt, raw); this.hud.update(dt, raw);
    this.hurtV = damp(this.hurtV, p && !p.dead && p.hp / p.maxHp < 0.3 ? 0.36 + Math.sin(this.time * 5) * 0.08 : 0, 2.2, raw); fx.hurt = this.hurtV; fx.ca = damp(fx.ca, this.gierOn ? 0.25 : 0, 5, raw); fx.flash = Math.max(0, fx.flash - raw * 3.2); fx.trip = damp(fx.trip, this.want.trip, 1.4, raw); fx.gray = damp(fx.gray, this.want.gray, 3, raw); fx.speed = damp(fx.speed, this.want.speed + (this.gierOn ? 0.5 : 0) + (p && p.running && !this.locked ? 0.12 : 0), 5, raw);
    const nah = this.cam.mode !== 'follow' && this.cam.look ? E.camera.position.distanceTo(this.cam.look) : 0; fx.dof = damp(fx.dof, nah > 0.3 && nah < 7 ? 1 - Math.max(0, nah - 4) / 3 : 0, 5, raw); if (nah > 0.3) fx.foc = damp(fx.foc, nah, 9, raw);
    const f = p ? p.center : this.focus || V.set(0, 0, 0); L.light(raw, this.cam.mode === 'follow' || !this.cam.look ? f : V.copy(this.cam.look), E.camera); this.audio.listen(E.camera, k);
  }
  draw(raw) { this.engine.dunst(this.level.rig); this.engine.render(this.level.scene, this.engine.camera, raw); }
  pause(on) { if (this.paused === on) return; this.paused = on; this.pauseDraw = true; this.audio.pause(on); this.input.flush(); }
}
export { WEAPONS, PARTS, lerp };
