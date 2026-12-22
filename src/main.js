// Start: Spielstand, Spielkern, Regie, Menü, Ablauf.
import { Save } from './core/save.js';
import { Game } from './game/game.js';
import { Story } from './story/story.js';
import { Menu } from './ui/menu.js';
import { Flow } from './story/flow.js';
import { Arena } from './mp/arena.js';

const $ = (id) => document.getElementById(id);
addEventListener('unhandledrejection', (e) => { if (e.reason && e.reason.abort) e.preventDefault(); });
function fail(e) { console.error(e); const m = $('menu'); m.className = 'on black'; m.textContent = ''; const d = document.createElement('div'); d.className = 'vt mid'; d.textContent = 'STÖRUNG\n\nDein Browser zeigt kein 3D (WebGL 2).\nHardwarebeschleunigung einschalten\noder einen anderen Browser nehmen.\n\n' + String((e && e.message) || e).slice(0, 200); m.append(d); }
async function boot() {
  try { await Promise.race([document.fonts ? Promise.all(['16px VT', 'italic 900 16px SX', '900 16px SX', '600 16px SC'].map((f) => document.fonts.load(f))) : 0, new Promise((r) => setTimeout(r, 3000))]); } catch { /* Ersatzschrift */ }
  const save = new Save(), g = new Game($('c'), $('hud'), save), S = new Story(g, $('scene')), menu = new Menu(g, $('menu'), save), flow = new Flow(g, S, menu, save); g.cam.baseFov = save.opt.fov; flow.arena = new Arena(flow);
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => g.audio.unlock(), { capture: true }); document.addEventListener('visibilitychange', () => { if (g.audio.c) { if (document.hidden) g.audio.c.suspend().catch(() => {}); else g.audio.c.resume().catch(() => {}); } });
  window.KS = { g, S, menu, flow, save, step(n = 1, dt = 1 / 30) { for (let i = 0; i < n; i++) g.frame(dt); }, async sim(sec = 1, dt = 1 / 30, stop) { const n = Math.ceil(sec / dt); for (let i = 0; i < n; i++) { g.input.poll(dt); g.onFrame(dt); if (g.level && !g.paused) g.step(dt); g.input.endFrame(); for (let k = 0; k < 6; k++) await 0; if (i % 40 === 39) await new Promise((r) => setTimeout(r, 0)); if (stop && stop()) return i * dt; } return sec; }, draw() { if (g.level) g.draw(1 / 60); } }; g.start(); await flow.title(true); window.ready = true;
}
boot().catch(fail);
