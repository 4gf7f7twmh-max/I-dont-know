// Tastatur, Maus, Trackpad und Gamepad werden zu Aktionen.
import { clamp } from './util.js';
export const BIND = {
  attack: ['Mouse0', 'KeyJ'], aim: ['Mouse2', 'KeyK'], roll: ['Space'], sprint: ['ShiftLeft', 'ShiftRight'], use: ['KeyE'], finish: ['KeyF'], gier: ['KeyQ'], next: ['Tab', 'KeyR'], melee: ['KeyV'], pause: ['Escape', 'KeyP'], skip: ['KeyX'],
  w1: ['Digit1'], w2: ['Digit2'], w3: ['Digit3'], w4: ['Digit4'], w5: ['Digit5'], w6: ['Digit6'], w7: ['Digit7'], w8: ['Digit8'], ok: ['Enter', 'Space', 'KeyE'], tab: ['KeyT'], poebel: ['KeyB', 'KeyG'],
};
const PAD = { attack: 2, aim: 6, roll: 0, sprint: 10, use: 3, finish: 1, gier: 4, next: 5, pause: 9, ok: 0, skip: 8, fire: 7 };
export class Input {
  constructor(canvas) {
    this.c = canvas; this.keys = new Set(); this.edge = new Set(); this.look = { x: 0, y: 0 }; this.lx = this.ly = 0; this.axis = { x: 0, y: 0 }; this.wheel = 0; this.sens = 1; this.invert = false; this.locked = false; this.wantLock = false; this.lockFail = false; this.pad = null; this.padPrev = []; this.enabled = true; this.mouse = { x: 0.5, y: 0.5, over: false }; this.lastDevice = 'kbd'; this.capture = false; this.onLockChange = null; this.edgeT = {};
    const map = this.map = new Map(); for (const a in BIND) for (const k of BIND[a]) { if (!map.has(k)) map.set(k, []); map.get(k).push(a); }
    const press = (code) => { this.keys.add(code); for (const a of map.get(code) || []) { this.edge.add(a); this.edgeT[a] = performance.now(); } this.lastDevice = 'kbd'; };
    addEventListener('keydown', (e) => { if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (!e.repeat) press(e.code); if (this.capture && (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash', 'Quote', 'Backspace'].includes(e.code) || (e.ctrlKey && ['KeyS', 'KeyD', 'KeyF', 'KeyA', 'KeyE'].includes(e.code)))) e.preventDefault(); });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); });
    canvas.addEventListener('mousedown', (e) => { press('Mouse' + e.button); if (this.wantLock && !this.locked) this.lock(); e.preventDefault(); }); addEventListener('mouseup', (e) => this.keys.delete('Mouse' + e.button));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('contextmenu', (e) => { if (this.capture) e.preventDefault(); });
    addEventListener('mousemove', (e) => { const r = canvas.getBoundingClientRect(); this.mouse.x = clamp((e.clientX - r.left) / Math.max(1, r.width)); this.mouse.y = clamp((e.clientY - r.top) / Math.max(1, r.height)); this.mouse.over = true; if (!this.capture) return; const m = clamp(e.movementX || 0, -260, 260), n = clamp(e.movementY || 0, -260, 260); if (this.locked || this.lockFail) { this.look.x += m; this.look.y += n; } });
    document.addEventListener('mouseleave', () => { this.mouse.over = false; }); addEventListener('wheel', (e) => { if (this.capture) { this.wheel += Math.sign(e.deltaY); e.preventDefault(); } }, { passive: false });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; if (this.locked) this.lockFail = false; if (this.onLockChange) this.onLockChange(this.locked); }); document.addEventListener('pointerlockerror', () => { this.lockFail = true; });
    addEventListener('gamepadconnected', (e) => { this.pad = e.gamepad.index; }); addEventListener('gamepaddisconnected', () => { this.pad = null; });
  }
  lock() { if (this.locked) return; try { const p = this.c.requestPointerLock && this.c.requestPointerLock(); if (p && p.catch) p.catch(() => { this.lockFail = true; }); if (!this.c.requestPointerLock) this.lockFail = true; } catch { this.lockFail = true; } }
  unlock() { try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* egal */ } }
  down(a) { if (!this.enabled) return false; for (const k of BIND[a] || []) if (this.keys.has(k)) return true; return !!(this.padDown && this.padDown[a]); }
  hit(a) { if (!this.enabled) return false; if (this.edge.has(a)) { this.edge.delete(a); return true; } return false; }
  peek(a) { return this.edge.has(a); }
  poll(dt) {
    const k = this.keys, A = this.axis; A.x = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0); A.y = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0); this.lx = this.look.x * 0.0023 * this.sens; this.ly = this.look.y * 0.0023 * this.sens; this.look.x = this.look.y = 0;
    const ar = 2.3 * dt; if (k.has('ArrowLeft')) this.lx -= ar; if (k.has('ArrowRight')) this.lx += ar; if (k.has('ArrowUp')) this.ly -= ar * 0.6; if (k.has('ArrowDown')) this.ly += ar * 0.6;
    if (this.capture && this.lockFail && !this.locked && this.mouse.over) { const e = 0.09, m = this.mouse; if (m.x < e) this.lx -= (1 - m.x / e) * 3 * dt; if (m.x > 1 - e) this.lx += (1 - (1 - m.x) / e) * 3 * dt; } // ohne Mausfang: am Rand weiterdrehen
    this.padDown = null; const gp = this.pad !== null && navigator.getGamepads ? navigator.getGamepads()[this.pad] : null; if (gp) { const dz = (v) => (Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82); const x = dz(gp.axes[0] || 0), y = -dz(gp.axes[1] || 0); if (x || y) { A.x = x; A.y = y; this.lastDevice = 'pad'; } this.lx += dz(gp.axes[2] || 0) * 3.1 * dt; this.ly += dz(gp.axes[3] || 0) * 2.0 * dt; this.padDown = {}; for (const a in PAD) { const i = PAD[a], d = gp.buttons[i] && gp.buttons[i].pressed, n = a === 'fire' ? 'attack' : a; if (d) { this.padDown[n] = true; if (!this.padPrev[i]) { this.edge.add(n); this.lastDevice = 'pad'; } } } gp.buttons.forEach((b, i) => { this.padPrev[i] = b.pressed; }); const D = [[12, 'w1'], [13, 'w3'], [14, 'w2'], [15, 'w4']]; for (const [i, a] of D) { const d = gp.buttons[i] && gp.buttons[i].pressed; if (d && !this['d' + i]) this.edge.add(a); this['d' + i] = d; } }
    if (this.invert) this.ly = -this.ly; const l = Math.hypot(A.x, A.y); if (l > 1) { A.x /= l; A.y /= l; }
  }
  endFrame() { const n = performance.now(); for (const a of this.edge) if (n - (this.edgeT[a] || 0) > 60) this.edge.delete(a); this.wheel = 0; }
  flush() { this.edge.clear(); this.wheel = 0; }
}
