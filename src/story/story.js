// Regie: Drehbücher sind async-Funktionen, gewartet wird auf die Spielzeit.
import * as THREE from '../../vendor/three.module.min.js';
import { Actor } from '../game/actor.js';
import { Enemy } from '../game/enemies.js';
import { Beast, BEAST } from '../game/beast.js';
import { CAST, praktikant, extra, raffke, KUNDEN_LOOK } from '../gfx/cast.js';
import { soften } from './barks.js';
import { el, clamp, damp, angleDamp, wrapPi, pick } from '../core/util.js';

export const ABORT = { abort: true }, DEATH = { abort: true, death: true }, RETRY = { abort: true, retry: true };
const NOP = () => {};
const V = new THREE.Vector3(), R = Math.random;
export const WHO = {
  raffke: { name: 'Raffke', c: 'gelb', v: null }, off: { name: 'Raffke, im freien Fall', c: 'gelb' }, aas: { name: 'Dr. Aas', c: 'weiss', v: { p: 0.80, r: 0.86, old: 1 } }, didi: { name: 'Didi Pumpe', c: 'cyan', v: { p: 1.12, r: 1.12 } }, nadja: { name: 'Nadja Luft', c: 'mag', v: { p: 1.62, r: 1.1 } }, stempel: { name: 'Oberregierungsrätin Stempel', c: 'gruen', v: { p: 1.18, r: 0.86 } }, manni: { name: 'Mett-Manni Kutter', c: 'rot', v: { p: 0.62, r: 0.9, rauh: 1 } }, erna: { name: 'Erna Kowalski', c: 'cyan', v: { p: 1.72, r: 0.82, old: 1 } }, brueller: { name: 'Bernd Brüller', c: 'cyan', v: { p: 1.22, r: 1.28 } }, dunst: { name: 'Prof. Dr. Dunst', c: 'gruen', v: { p: 1.42, r: 1.2 } }, rabatz: { name: 'Ronny Rabatz', c: 'rot', v: { p: 0.88, r: 1.1, rauh: 1 } }, geier: { name: 'Gisela Geier', c: 'cyan', v: { p: 1.3, r: 0.6 } }, hai: { name: 'Der Hai', c: 'rot', v: { p: 0.72, r: 0.92 } }, prakt: { name: 'Praktikant', c: 'weiss', v: { p: 1.5, r: 1.15 } }, torben: { name: 'Praktikant 23', c: 'weiss', v: { p: 1.45, r: 1 } }, stimme: { name: 'Durchsage', c: 'weiss', v: { p: 1.3, r: 0.9 } },
};
export class Npc extends Actor {
  constructor(look, o) { super(look, Object.assign({ team: 'n' }, o)); this.canHit = o.canHit === true; this.isNpc = true; this.state = 'script'; this.turn = 7; this.stepSound = true; }
  idle(n, o) { this.an.play(n, Object.assign({ loop: true }, o)); return this; }
}
export class Story {
  constructor(game, dom) {
    this.g = game; game.story = this; this.dom = dom; this.W = []; this.A = {}; this.fast = false; this.auto = false; this.cutOn = false; this.token = 0; this.kills = [];
    dom.textContent = ''; this.eFade = el('div.fade'); this.eCard = el('div.card'); this.eSub = el('div.sub'); this.eCh = el('div.choice'); this.eSkip = el('div.skip', 'X  ÜBERSPRINGEN'); this.eSkip.style.display = 'none'; dom.append(this.eFade, this.eSkip, this.eSub, this.eCh, this.eCard); this.fest = new Set(dom.children); this.fadeV = 0; this.fadeT = 0; this.fadeS = 4;
  }
  get P() { return this.g.player; } get L() { return this.g.level; }
  V3(x, y, z) { return new THREE.Vector3(x, y, z); }
  // ---- Ablauf -------------------------------------------------------------------
  hold(f) { const p = new Promise((res, rej) => this.W.push({ f, res, rej })); p.catch(NOP); return p; }
  update(dt, raw) {
    const I = this.g.input; if (!this.noSkip && I.peek('skip')) { if (this.cutOn) { I.hit('skip'); this.fast = true; this.g.audio.hush(); } else if (this.onSkip) { I.hit('skip'); this.skipLine = true; this.g.audio.hush(); this.onSkip(); } } this.fadeV = damp(this.fadeV, this.fadeT, this.fadeS, raw); if (Math.abs(this.fadeV - this.fadeT) < 0.004) this.fadeV = this.fadeT; if (this.fv !== this.fadeV) { this.fv = this.fadeV; this.eFade.style.opacity = this.fadeV.toFixed(3); }
    const L = this.W; for (let i = 0; i < L.length; i++) { const w = L[i]; let r; try { r = w.f(dt, raw); } catch (e) { L.splice(i--, 1); w.rej(e); continue; } if (r) { L.splice(L.indexOf(w), 1); i--; w.res(r); } }
  }
  abort(why = ABORT) { const L = this.W.splice(0); this.token++; this.clearUi(); for (const w of L) w.rej(why); this.g.audio.hush(); }
  // Räumt auch Telefonkasten, Kurstafeln und Minispiele weg, falls eine Szene mittendrin abgebrochen wurde
  clearUi() { for (const e of [...this.dom.children]) if (!this.fest.has(e)) e.remove(); this.eSub.textContent = ''; this.eCh.textContent = ''; this.eCard.className = 'card'; this.eCard.textContent = ''; this.eSkip.style.display = 'none'; this.cutOn = false; this.fast = false; this.g.hud.cine(false); this.g.locked = false; }
  begin() { this.g.engine.fx.trip = 0; this.A = {}; this.W.length = 0; this.onSkip = null; this.skipLine = false; this.partner = null; this.g.lastFoe = null; this.g.onKillHook = null; this.g.noLoot = false; this.clearUi(); }
  wait(t) { if (this.auto) t = Math.min(t, 0.1); let q = 0; return this.hold((dt) => (q += dt) >= t || (this.fast && this.cutOn)); }
  real(t) { if (this.auto) t = Math.min(t, 0.1); let q = 0; return this.hold((dt, raw) => (q += raw) >= t || (this.fast && this.cutOn)); }
  until(f, max = 1e9) { let q = 0; return this.hold((dt) => { q += dt; return f() ? 1 : q > max ? -1 : 0; }).then((r) => r === 1); }
  // ---- Figuren --------------------------------------------------------------------
  look(key) { const m = key.match(/^(prakt|bewerber|broker|blutegel|security|metzger|rentner|pruefer|gast|leiharbeiter)(\d+)$/); if (m) return m[1] === 'prakt' ? praktikant(+m[2]) : extra(m[1], +m[2]); if (key === 'raffke') return raffke(this.g.run.fem, this.g.run.look); if (KUNDEN_LOOK[key]) return Object.assign({ key: 'k_' + key }, KUNDEN_LOOK[key]); return Object.assign({ key }, CAST[key.replace(/\d+$/, '')]); }
  npc(key, x, z, yaw = 0, o = {}) {
    const id = o.id || key; let a = this.A[id]; if (a && !a.gone && !a.dead) { a.guide = null; a.moving = false; a.wish.set(0, 0, 0); return a.place(x, z, yaw, o.y); } const w = WHO[key] || (key.startsWith('prakt') ? WHO.prakt : null) || {}, cfg = o.look || this.look(key); a = new Npc(cfg, Object.assign({ name: w.name || 'Mitarbeiter', voice: w.v || { p: cfg.fem ? 1.45 : 0.95, r: 1 } }, o)); a.who = key; this.L.add(a); a.place(x, z, yaw, o.y); this.A[id] = a; if (o.idle) a.idle(o.idle); if (o.face) a.an.setFace(a.mood = o.face); return a;
  }
  enemy(type, x, z, o = {}) { const e = BEAST[type] ? new Beast(type, o) : new Enemy(type, o.n === undefined ? (R() * 7) | 0 : o.n, Object.assign({ aware: true, yaw: o.yaw }, o)); this.L.add(e); e.place(x, z, o.yaw || 0, o.y); if (o.hpK) e.hp = e.maxHp = e.maxHp * o.hpK; if (o.weapon) e.setWeapon(o.weapon); return e; }
  put(a) { if (a && !a.gone) this.L.remove(a); for (const k in this.A) if (this.A[k] === a) delete this.A[k]; }
  act(w) { if (!w) return null; if (typeof w !== 'string') return w; if (w === 'raffke') return this.P; return this.A[w] && !this.A[w].gone ? this.A[w] : null; }
  // Gehen, notfalls ankommen lassen
  go(w, x, z, o = {}) {
    const a = this.act(w); if (!a) return Promise.resolve(); const L = this.L, sp = o.speed || (o.run ? 4.6 : 1.7); let q = 0, st = 0; const lim = o.max || 14, ST = new THREE.Vector3(); a.moving = true; if (a.state !== 'script') a.setState('script');
    const done = () => { a.guide = null; a.moving = false; a.wish.set(0, 0, 0); if (o.yaw !== undefined) a.turnTo = o.yaw; }; a.guide = (dt) => { q += dt; const dx = x - a.pos.x, dz = z - a.pos.z, d = Math.hypot(dx, dz); if (d < (o.near || 0.14)) { done(); a.arr = q; return; } let ux = dx / d, uz = dz / d; if (d > 1.2 && !a.noclip && !o.direct) { const F = L.world.field('go' + a.id, x, z, L.time); if (L.world.steer(F, a.pos.x, a.pos.z, ST) && ST.lengthSq() > 0.01) { ux = ST.x; uz = ST.z; } } const k = sp * clamp(d * 3 + 0.25); a.wish.set(ux * k, 0, uz * k); if (o.back !== true) a.yaw = angleDamp(a.yaw, Math.atan2(ux, uz), 9, dt); if (a.vel.lengthSq() < 0.04) st += dt; }; const tk = a.guide;
    return this.hold(() => { if (a.gone || a.dead || a.rag) return 1; if (a.guide !== tk) return 1; if (q > lim || st > 1.6 || (this.fast && this.cutOn) || this.auto) { a.place(x, z, o.yaw === undefined ? a.yaw : o.yaw, o.y); done(); return 1; } return 0; });
  }
  turn(w, to, t = 0.35) { const a = this.act(w), b = this.act(to); if (!a) return; const y = typeof to === 'number' ? to : Math.atan2((b.pos || b).x - a.pos.x, (b.pos || b).z - a.pos.z); let q = 0; const L = this.L, f = (dt) => { q += dt; a.yaw = angleDamp(a.yaw, y, 11, dt); if (q > t * 2.5 || a.gone || a.guide) L.ticks.splice(L.ticks.indexOf(f), 1); }; if (this.fast) a.yaw = y; else L.tick(f); }
  faceOff(a, b) { a = this.act(a); b = this.act(b); if (a && b) { this.turn(a, b); this.turn(b, a); a.lookAt = b; b.lookAt = a; } }
  // ---- Szenen ------------------------------------------------------------------------
  cut(on, o = {}) {
    const g = this.g, p = this.P; this.cutOn = on; this.fast = false; g.locked = on; g.hud.cine(on); this.eSkip.style.display = on && !this.noSkip ? '' : 'none'; this.dom.classList.toggle('play', !on); if (p) { if (on) { if (p.gierT > 0) { p.gierT = 0; p.gier = 0; g.setGier(p, false); } if (p.rag) { p.getup(); } p.cancel(); p.setState('script'); p.wish.set(0, 0, 0); p.vel.set(0, 0, 0); p.imp.set(0, 0, 0); p.an.stop(); if (o.weapon !== true) { p.setWeapon(null); p.an.hold = null; } p.fightT = 0; } else { p.an.stop(); p.an.setFace('neutral'); p.lookAt = null; p.guide = null; p.moving = false; p.setState('free'); p.equip(p.cur); } } if (!on) { this.eSub.textContent = ''; g.cam.follow(true); if (p && o.behind !== false) g.cam.behind(p, 0.14); g.input.flush(); } this.last = null;
  }
  shot(s) { this.g.cam.shot(s); this.last = null; this.manual = s.keep !== false; return this; }
  auto2() { this.manual = false; }
  frame(a, b, kind) { const g = this.g; if (kind === false) return; if (kind && typeof kind === 'object') { this.shot(kind); return; } if (this.manual && !kind) return; this.manual = false; const id = a.id + (b ? b.id : '') + (kind || ''); if (this.last === id && !kind && (this.same = (this.same || 0) + 1) < 2) return; this.same = 0; this.last = id; g.cam.talk(a, b, kind || 'auto'); }
  async say(who, text, o = {}) {
    if (this.fast && this.cutOn) return; const g = this.g, a = this.act(who), w = WHO[typeof who === 'string' ? who : who.who] || WHO[a && a.who] || {}; if (g.opt.soft) text = soften(text); const me = a && a === this.P, name = o.name || (a && !me && a.name) || w.name || '', to = o.to ? this.act(o.to) : a === this.P ? this.partner : this.P; if (a && !me) this.partner = a; if (this.cutOn && a && o.cam !== false) this.frame(a, to && to !== a ? to : null, o.cam);
    if (a) { if (o.face) a.an.setFace(o.face); if (o.play) a.an.play(o.play); if (to && to !== a && o.lookAt !== false) a.lookAt = to; } const v = o.v || (a && a.voice) || w.v || (this.P && this.P.voice) || { p: 1, r: 1 }, sd = g.audio.speak(v, text, o.off ? null : a ? a.center : null, o.vol || 1, true), dur = o.dur || Math.max(sd, text.length * 0.05) + 0.55; if (a) a.an.talk = Math.min(dur - 0.45, sd); this.sub(name, text, w.c || (me ? 'gelb' : 'weiss'));
    let q = 0; const min = 0.18, I = g.input; I.edge.delete('ok'); I.edge.delete('attack'); this.skipLine = false; await this.hold((dt, raw) => { q += raw; if (a) a.an.laut = g.audio.pegel(); if (this.fast && this.cutOn) return 1; if (this.skipLine) { this.skipLine = false; return 1; } if (this.auto) return q > 0.05; if (q < min) return 0; if (this.cutOn && (I.hit('attack') || I.hit('ok'))) return 1; return q >= dur && (g.opt.subs !== 2 || !this.cutOn); }); this.eSub.textContent = ''; g.audio.hush(); if (a) { a.an.talk = 0; a.an.laut = -1; if (o.face && o.keep !== true) a.an.setFace(a.mood || 'neutral'); }
  }
  sub(name, text, c) { this.eSub.textContent = ''; const b = el('b', name.toUpperCase()); b.style.color = 'var(--' + c + ')'; if (name) this.eSub.append(b); this.eSub.append(el('p', el('span', text))); }
  vo(text, o) { return this.say('off', text, Object.assign({ off: true, cam: false, v: this.P ? this.P.voice : { p: this.g.run && this.g.run.fem ? 1.35 : 1, r: 1.05 } }, o)); }
  // Vier Farbtasten wie auf der Fernbedienung
  choice(q, opts, o = {}) {
    const g = this.g, I = g.input, C = ['rot', 'gruen', 'gelb', 'blau', 'cyan', 'mag'], L = opts.map((x) => (typeof x === 'string' ? { t: x } : x)); this.fast = false; this.eSub.textContent = ''; const box = this.eCh; box.textContent = ''; if (q) box.append(el('p', el('span', g.opt.soft ? soften(q) : q))); let sel = 0, res = null, t = 0; const list = el('div.opts'), els = L.map((x, i) => { const b = el('button.opt' + (i === 3 ? '.b' : ''), el('i', String(i + 1)), el('span', g.opt.soft ? soften(x.t) : x.t), x.s ? el('small', x.s) : null); b.style.setProperty('--f', 'var(--' + C[i] + ')'); if (x.off) { b.classList.add('off'); b.disabled = true; } b.onclick = () => { if (t > 0.25 && !x.off) res = i; }; b.onmouseenter = () => mark(i); list.append(b); return b; }); const frei = (i, d) => { let n = i; for (let k = 0; k < L.length && L[n].off; k++) n = (n + d + L.length) % L.length; return n; }, mark = (i) => { if (L[i].off) return; sel = i; els.forEach((e, k) => e.classList.toggle('sel', k === i)); }; box.append(list); const tb = o.time ? el('div.timebar') : null; if (tb) box.append(tb); mark(0); I.flush(); let ay = 0, my = 0;
    return this.hold((dt, raw) => { t += raw; if (this.auto) { res = typeof this.auto === 'function' ? this.auto(q, L) : (R() * L.length) | 0; res = frei(res, 1); } else { for (let i = 0; i < L.length; i++) if (I.hit('w' + (i + 1)) && !L[i].off) res = i; const y = I.axis.y, k = I.keys; const up = y > 0.5 || k.has('ArrowUp'), dn = y < -0.5 || k.has('ArrowDown'); if (up !== dn) { if (!ay) { mark(frei((sel + (dn ? 1 : -1) + L.length) % L.length, dn ? 1 : -1)); g.audio.play('klick'); } ay = 1; } else ay = 0; if (I.locked && t > 0.3) { my += I.ly; if (Math.abs(my) > 0.075) { const n = clamp(sel + Math.sign(my), 0, L.length - 1), m2 = L[n].off ? frei(n, Math.sign(my)) : n; if (n !== sel && (m2 - sel) * my > 0) { mark(m2); g.audio.play('klick'); } my = 0; } } if (I.wheel) { mark(frei((sel + (I.wheel > 0 ? 1 : -1) + L.length) % L.length, I.wheel > 0 ? 1 : -1)); I.wheel = 0; g.audio.play('klick'); } if (t > 0.35 && (I.hit('ok') || I.hit('attack'))) res = sel; else if (t <= 0.35) { I.edge.delete('ok'); I.edge.delete('attack'); } if (tb) { tb.style.transform = `scaleX(${clamp(1 - t / o.time)})`; if (t > o.time) res = o.def === undefined ? L.length - 1 : o.def; } } if (res === null) return 0; box.textContent = ''; g.audio.play('weiter'); return res + 1; }).then((r) => r - 1);
  }
  fade(on, t = 0.5) { this.fadeT = on ? 1 : 0; this.fadeS = 3.2 / Math.max(0.05, t); if (this.auto || t <= 0) { this.fadeV = this.fadeT; return Promise.resolve(); } return this.hold(() => Math.abs(this.fadeV - this.fadeT) < 0.02 || (this.fast && this.cutOn && !on)); }
  async card(k, h, p, t = 3) { const c = this.eCard; c.textContent = ''; c.append(el('div', el('div.k', k), el('h1', h), p ? el('p', p) : null)); c.classList.add('on'); await this.real(t); c.classList.remove('on'); await this.real(0.35); }
  toast(t, c) { this.g.hud.toast(t, c); }
  // ---- Spiel ---------------------------------------------------------------------------
  obj(text, goal) { this.g.hud.objective(text || ''); this.L.goal = goal ? (Array.isArray(goal) ? { x: goal[0], z: goal[1], near: goal[2] } : goal) : null; }
  reach(x, z, r = 1.2, text) { if (text) this.obj(text, [x, z, r]); return this.until(() => this.P && !this.P.dead && Math.hypot(this.P.pos.x - x, this.P.pos.z - z) < r && Math.abs(this.P.pos.y - (this.L.goal && this.L.goal.y || this.P.pos.y)) < 2).then((r2) => { if (text) this.obj(''); return r2; }); }
  use(x, z, label, o = {}) { let hit = null; const i = this.L.interact(x, z, label, (p) => { hit = p; }, o); if (o.obj) this.obj(o.obj, { x, z, y: o.y, near: 0.6 }); return this.until(() => hit).then(() => { i.on = false; const a = this.L.interacts; a.splice(a.indexOf(i), 1); if (o.obj) this.obj(''); return hit; }); }
  // Welle für Welle: [[typ, x, z, optionen], ...]
  async fight(waves, o = {}) {
    if (typeof waves[0][0] === 'string') waves = [waves]; const g = this.g; g.audio.level(o.level || 2); const all = []; let left = 0; g.lastFoe = () => (left > 0 ? 9 : all.filter((e) => e.alive).length); if (o.obj) this.obj(o.obj); const cnt = o.count ? this.counter(o.count) : null; for (let w = 0; w < waves.length; w++) { left = waves.length - w - 1; for (const [t, x, z, q] of waves[w]) { const e = this.enemy(t, x, z, q); all.push(e); if (o.each) o.each(e, w); if (waves[w].length > 3) await this.wait(0.12); } if (o.wave) o.wave(w); const lim = left ? (o.next === undefined ? 1 : o.next) : 0; await this.until(() => all.filter((e) => e.alive && !e.neutral).length <= lim); } void cnt;
    g.lastFoe = null; if (o.after !== false) { await this.wait(o.after || 1.1); } g.audio.level(o.end === undefined ? 1 : o.end); if (o.obj) this.obj(''); return all;
  }
  counter() { return null; }
  // Endgegner bis zur Aufgabe
  async boss(b, name, sub, o = {}) { const g = this.g, d = g.opt.diff; const happen = d === 2 ? [0.5] : d === 1 ? [0.75, 0.5, 0.25] : [0.8, 0.6, 0.4, 0.2], k = [0.8, 0.85, 0.95][d]; b.maxHp = Math.round(b.maxHp * [1.5, 1.9, 2.1][d] * (o.zaeh || 1)); b.hp = b.maxHp; b.T.dmg *= k; b.dk = k; g.hud.setBoss(b, name, sub); g.audio.level(3); if (o.obj) this.obj(o.obj); g.lastFoe = null; await this.until(() => { if (happen.length && b.hp / b.maxHp < happen[0]) { happen.shift(); if (this.P.hp < this.P.maxHp * 0.85) this.L.shots.pickup('mett', b.center.x, b.center.y, b.center.z, { v: new THREE.Vector3(R() * 5 - 2.5, 4.5, R() * 5 - 2.5), life: 40 }); } return b.beaten || b.dead; }); this.obj(''); g.hud.setBoss(null); for (const e of this.L.actors.slice()) if (e.isEnemy && !e.isBoss && e.alive) e.damage({ amount: 9999, dir: e.dirTo(this.P, new THREE.Vector3()).negate(), kind: 'sturz', push: 3, up: 2, bloodless: true }); this.L.shots.a.forEach((s) => { s.life = 0; }); await this.wait(o.after || 1.0); g.audio.level(1); }
  heal() { const p = this.P; if (p) p.hp = Math.max(p.hp, p.maxHp * 0.75); }
  flag(k, v) { const f = this.g.run.flags; if (v !== undefined) f[k] = v; return f[k]; }
  tut(id, text, dur) { this.g.hud.hint(id, text, dur || 8); }
}
export { V, wrapPi, pick };
