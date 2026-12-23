// Ablauf: Titelbild, Laden, Kampagne mit Sturzabschnitten, Kapiteln, Zeitung und Quartalsbericht, Pause.
import * as THREE from '../../vendor/three.module.min.js';
import { ABORT, DEATH, RETRY } from './story.js';
import { newRun } from '../core/save.js';
import { buildFall, Fall } from '../levels/fall.js';
import { paper, snap } from '../ui/paper.js';
import { CHAPTERS } from './chapters.js';
import { clamp, pick } from '../core/util.js';
import { PERKS } from '../ui/menu.js';

const frame = () => new Promise((r) => { let d = false; const f = () => { if (!d) { d = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 120); });
export class Flow {
  constructor(g, S, menu, save) {
    this.g = g; this.S = S; this.menu = menu; this.save = save; this.tok = 0; this.playing = false; this.host = document.getElementById('game2');
    g.onDeath = () => { if (this.playing && !this.mp) S.abort(DEATH); }; g.onFrame = (raw) => this.tick(raw); g.input.onLockChange = (l) => { if (!l && this.playing && !menu.isOpen && !g.paused && !this.busy) this.pause(); };
    addEventListener('blur', () => { if (this.playing && !this.mp && !menu.isOpen && !g.paused && !this.busy && !S.auto) this.pause(); });
    Object.assign(menu.api, { cont: () => this.start(save.run), neu: (fem, diff) => { save.run = newRun(fem, diff); save.write(); this.start(save.run); }, kapitel: (n) => { const r = newRun(save.run ? save.run.fem : menu.nw && menu.nw.fem, save.opt.diff); this.outfit(r, n); save.run = r; save.write(); this.start(r); }, titel: CHAPTERS.slice(0, 7).map((c) => c.titel), look: (fem) => this.titleLook(fem) });
  }
  tick(raw) { const m = this.menu, I = this.g.input; m.tick(raw); if (this.playing && !m.isOpen && !this.busy && I.peek('pause')) { I.hit('pause'); if (!this.g.paused) this.pause(); } }
  // Ausrüstung für den direkten Einstieg in ein Kapitel
  outfit(r, n) { r.ch = n; r.beat = -1; const A = { 2: ['telefon', 'golf'], 3: ['tacker', 'sekt'], 4: ['saege'], 5: ['muenz'], 6: ['rakete'] }, M = { tacker: 90, sekt: 3, saege: 100, muenz: 10, rakete: 3 }; for (let i = 2; i <= n; i++) for (const w of A[i] || []) { r.arms[w] = true; if (M[w]) r.ammo[w] = M[w]; } r.cash = [0, 0, 140000, 2.4e6, 12e6, 21e6, 38e6, 44e6, 50e6][n]; r.perks = ['fell', 'ellbogen', 'spesen', 'gier', 'provision', 'mett'].slice(0, n - 1); r.stats.interns = [0, 0, 1, 7, 11, 14, 17, 19, 23][n]; r.flags = { erna: 'alles', manni: 'buch', schirm: n > 5 ? 'gold' : undefined }; }
  // ---- Laden -----------------------------------------------------------------------
  async load(fn, text) {
    const t = this.tok, g = this.g, S = this.S; this.busy = true; g.input.capture = true; this.menu.hide(); this.menu.lade(text); await frame(); await frame(); if (t !== this.tok) throw ABORT; if (this.playing && this.run && g.audio.c) { const n = this.run.ch; g.audio.bank('tel'); if (g.opt.soft) g.audio.bank('w'); await Promise.race([g.audio.bank('s' + n), new Promise((r) => setTimeout(r, 7000))]); g.audio.bank('s' + (n + 1)); for (const c of [CHAPTERS[n - 1], CHAPTERS[n]]) if (c && c.music) g.audio.music1.lade(c.music); if (t !== this.tok) throw ABORT; } if (g.paused) g.pause(false); g.clearLevel(); S.begin(); await frame(); if (t !== this.tok) throw ABORT; const x = fn(); g.difficulty(); g.locked = true; S.fadeV = S.fadeT = 1; S.fv = 1; S.eFade.style.opacity = 1; g.step(0.016); try { g.draw(0.016); } catch { /* Bild folgt */ } await frame(); if (t !== this.tok) throw ABORT; this.menu.ladeEnde(); this.busy = false; return x;
  }
  grab() { const I = this.g.input; I.capture = true; I.wantLock = true; if (!this.S.auto) I.lock(); I.flush(); }
  // ---- Titelbild ---------------------------------------------------------------------
  async title(first) {
    const t = ++this.tok, g = this.g, S = this.S; this.playing = false; this.mp = null; this.cur = null; this.host.textContent = ''; this.host.classList.remove('on'); g.hud.show(false); g.hud.root.classList.remove('fall'); g.hud.cine(false); g.run = null; if (g.paused) g.pause(false); g.input.wantLock = false; g.input.unlock(); this.menu.mode = '';
    try { await this.load(() => this.titleScene(this.save.run ? this.save.run.fem : false)); } catch (e) { if (e === ABORT) return; throw e; } if (t !== this.tok) return; S.fadeT = 0; S.fadeS = 2; g.input.capture = false; g.input.wantLock = false; if (first && !this.adult) this.menu.alter(() => { this.adult = true; g.audio.music('warten', 0); this.menu.start(); }); else this.menu.home();
  }
  titleScene(fem) {
    const g = this.g, L = buildFall(g); g.setLevel(L); g.run = { fem, look: 'gold', arms: { faust: true }, ammo: {}, perks: [], flags: {} }; const p = g.spawnPlayer(0, 0, 0, { look: 'gold' }); g.run = null; p.an.setFace('scream'); const F = this.F = new Fall(g, L, { h0: 168, h1: 60, len: 1e7, speed: 25, spawn: false, steer: false, hud: false, dir: 0 }); F.mood = 'scream'; F.ease = (k) => 0.5 - 0.5 * Math.cos(k * 1e7 / 2600); const X = 23.4; F.p.set(X, 0, 4.2); F.free = true; L.fw.rate = 1.1; L.fw.area = (v) => v.set(34 + Math.random() * 70, 4 + Math.random() * 60, -110 + Math.random() * 90); let q = 0; F.auto = (t) => [Math.sin(t * 0.5) * 0.10 - (F.p.x - X) * 0.4, Math.sin(t * 0.37) * 0.08 - (F.p.z - 4.2) * 0.4]; F.camFn = (raw, c) => { q += raw; const s = Math.sin(q * 0.21); c.pos.set(X - 0.95 + s * 0.35, -1.55 + Math.sin(q * 0.17) * 0.2, 7.3 + Math.cos(q * 0.13) * 0.25); c.look.set(X - 1.75 + s * 0.1, 0.70, 3.4); c.roll = Math.sin(q * 0.31) * 0.05 - 0.10; return 56; }; return L;
  }
  titleLook(fem) { if (this.playing || !this.F || !this.g.level) return; const g = this.g, L = g.level, old = g.player, F = this.F; g.run = { fem, look: 'gold', arms: { faust: true }, ammo: {}, perks: [], flags: {} }; L.remove(old); const p = g.spawnPlayer(0, 0, 0, { look: 'gold' }); g.run = null; F.a = p; p.setState('script'); p.noclip = true; p.fixedY = 0; p.stepSound = false; p.an.play('skydive', { loop: true }); p.an.wind = 1; p.ch.root.rotation.order = 'YXZ'; p.yaw = Math.PI; p.an.setFace('scream'); g.cam.mode = 'free'; }
  // ---- Kampagne ------------------------------------------------------------------------
  start(run) { if (!run) return; const t = ++this.tok; this.S.abort(ABORT); this.menu.mode = ''; this.menu.hide(); this.grab(); this.campaign(run, t).catch((e) => { if (e === ABORT) return; console.error(e); this.fehler = e; }); }
  chk(t) { if (t !== this.tok) throw ABORT; }
  async campaign(run, t) {
    const g = this.g, S = this.S, save = this.save; this.run = g.run = run; g.cash = run.cash; this.playing = true; g.stats = run.cs ? Object.assign(g.blank(), run.cs) : g.blank(); g.seenHints = {}; g.hud.shownCash = g.cash;
    while (run.ch <= CHAPTERS.length) {
      const C = CHAPTERS[run.ch - 1]; this.cur = C; if (run.beat < 0) { await this.sturz(C, t); run.beat = 0; run.look = C.look || run.look; run.cs = null; g.stats = g.blank(); run.intern0 = run.stats.interns; save.open = Math.max(save.open, Math.min(7, run.ch)); save.write(); }
      const leer = C.beats && await this.chapter(C, t); this.chk(t); if (C.ende) { this.playing = false; await C.ende(S, g, this); this.chk(t); return this.title(); } await this.after(C, t, leer); run.ch++; run.beat = -1; run.hp = 100; run.zu = false; save.write();
    }
  }
  // Liefert true, wenn das Kapitel schon fertig gespielt war und deshalb kein Raum geladen wurde
  async chapter(C, t) {
    const g = this.g, S = this.S, run = this.run; let fresh = true; while (run.beat < C.beats.length) {
      const B = C.beats[run.beat]; try {
        const bau = B.build || C.build; if (fresh || bau !== this.bau) { this.bau = bau; await this.load(() => { const L = bau(g, run); g.setLevel(L); const [x, z, y] = B.at || C.at || [0, 0, 0]; g.spawnPlayer(x, z, y); }, B.lade || C.titel); g.hud.show(true); g.input.capture = true; g.cam.follow(true); g.audio.music(B.music || C.music, C.lv === undefined ? 1 : C.lv); } this.chk(t); if (S.cutOn) S.cut(false); g.locked = false; if (fresh && (run.beat > 0 || B.hell)) { S.fadeT = 0; S.fadeS = 4; } g.store(); run.cs = g.stats; this.save.write(); g.seenHints = g.seenHints || {}; await B.run(S, g.level, g, fresh, run); this.chk(t); fresh = false; run.beat++; if (g.player && !g.player.dead) g.store();
      } catch (e) { if (e !== DEATH && e !== RETRY) throw e; this.chk(t); if (e === DEATH) { run.stats.deaths++; await this.tod(t); } this.chk(t); g.cash = run.cash; run.hp = 100; for (const [w, n] of [['tacker', 45], ['muenz', 6], ['saege', 50], ['rakete', 2]]) if (run.arms[w]) run.ammo[w] = Math.max(run.ammo[w] || 0, n); fresh = true; }
    }
    this.save.write(); return fresh;
  }
  tod() { return new Promise((res) => { const g = this.g, w = g.input.wantLock; this.busy = true; g.hud.show(false); this.menu.tot({ name: g.player ? g.player.name : 'Raffke', weiter: () => { this.busy = false; g.input.capture = true; g.input.wantLock = w; g.input.lock(); res(); }, ende: () => { this.busy = false; this.stop(); this.title(); res(); } }); if (this.S.auto) setTimeout(() => { this.menu.mode = ''; this.menu.hide(); this.busy = false; res(); }, 10); }); }
  // Sturzabschnitt vor jedem Kapitel
  async sturz(C, t) {
    const g = this.g, S = this.S, run = this.run, o = C.fall; if (!o) return; let F; await this.load(() => { const L = buildFall(g, o); g.setLevel(L); const lk = run.look; g.spawnPlayer(0, 0, Math.PI, { look: 'gold' }); run.look = lk; F = this.F = new Fall(g, L, Object.assign({ host: S.dom }, o)); }, o.lade || 'Sturz wird fortgesetzt'); g.audio.music('fall', o.lv === undefined ? 1 : o.lv); S.dom.classList.add('play'); g.locked = true; S.onSkip = () => { F.len = Math.min(F.len, Math.max(F.d + 60, F.len - 170)); }; if (S.auto) { F.bot = true; F.len = Math.min(F.len, S.fallLen || 260); }
    try { await o.run(S, F, g, run); this.chk(t); await S.until(() => F.done); if (o.out) await o.out(S, F, g, run); else { await S.fade(true, 0.5); } } finally { S.onSkip = null; if (g.level === F.L) F.end(); } this.chk(t);
  }
  async after(C, t, leer) {
    const g = this.g, S = this.S, run = this.run; const st = g.stats, sum = run.stats, zeitung = C.paper && !run.zu; if (leer && zeitung) await this.load(() => { const B = C.beats[C.beats.length - 1], L = (this.bau = B.build || C.build)(g, run), [x, z, y] = B.at || C.at || [0, 0, 0]; g.setLevel(L); g.spawnPlayer(x, z, y); }, C.titel); const foto = zeitung ? (C.foto && C.foto(g, S), snap(g)) : null; g.audio.music('warten', 0); g.hud.show(false); if (zeitung) { this.busy = true; const P = typeof C.paper === 'function' ? C.paper(run, g) : C.paper; g.audio.play('papier', null, 1); await paper(this.host, Object.assign({ foto, auto: S.auto }, P)); this.busy = false; this.chk(t); }
    if (!run.zu) { for (const k of ['kills', 'fin', 'windows', 'cash', 'heads', 'time']) sum[k] = (sum[k] || 0) + (st[k] || 0); for (const k in st.names) sum.names[k] = (sum.names[k] || 0) + st.names[k]; if (!leer) g.store(); run.zu = true; } run.cash = g.cash; const B = this.save.best; B.kills = Math.max(B.kills || 0, sum.kills); B.cash = Math.max(B.cash || 0, g.cash); this.save.write();
    if (C.id < 7) { this.busy = true; const q = this.menu.bericht({ nr: C.id, titel: C.titel, datum: C.datum, stats: Object.assign({}, st, { deaths: st.deaths }), prakt: run.stats.interns }); if (S.auto) { this.menu.mode = ''; this.menu.hide(); const k = Object.keys(PERKS).filter((x) => !run.perks.includes(x)); run.perks.push(pick(k)); } else await q; this.busy = false; this.chk(t); this.grab(); }
  }
  // ---- Pause -------------------------------------------------------------------------------
  pause() {
    const g = this.g, S = this.S, run = this.run; if (!this.playing || g.paused) return; if (!this.mp) g.pause(true); this.pauseAt = performance.now(); const C = this.cur, info = C && run ? [`{o} Kapitel ${Math.min(7, run.ch)}: ${C.titel}`, `{o} Praktikanten verbraucht: ${run.stats.interns}`] : []; const back = () => { if (g.paused) g.pause(false); g.input.capture = true; g.input.wantLock = true; g.input.lock(); g.input.flush(); };
    this.menu.pause({ weiter: back, neu: this.mp || !run || run.beat < 0 ? null : () => { back(); S.abort(RETRY); }, ende: () => { this.stop(); this.title(); }, info });
  }
  stop() { this.tok++; this.playing = false; if (paper.skip) paper.skip(); if (this.mp) { this.mp.leave(); this.mp = null; } this.S.abort(ABORT); this.menu.hide(); if (this.g.paused) this.g.pause(false); this.busy = false; }
}
export { THREE, clamp };
