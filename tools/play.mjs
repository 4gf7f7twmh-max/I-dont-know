// Entwicklungswerkzeug: Spiel starten, Schritte ausführen, Bilder machen.
// node tools/play.mjs <schritte.mjs> [breite] [höhe]   schritte: export default async ({ pg, shot, ev, sleep }) => { ... }
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = process.env.OUT || '/tmp', [, , file, w = 960, h = 540] = process.argv;
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(p, (e, d) => { if (e) return r.writeHead(404).end(); r.writeHead(200, { 'Content-Type': T[path.extname(p)] || 'text/plain' }); r.end(d); }); }).listen(0);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const pg = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +(process.env.DPR || 1) }), t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a);
pg.on('console', (m) => { const t = m.text(); if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(t)) log('[' + m.type() + ']', t.slice(0, 1200)); }); pg.on('pageerror', (e) => log('[pageerror]', e.stack.slice(0, 1200)));
if (process.env.SAVE) await pg.addInitScript((s) => { localStorage.setItem('kurssturz.v1', s); }, process.env.SAVE);
await pg.goto(`http://localhost:${srv.address().port}/index.html`); await pg.waitForFunction('window.ready||document.querySelector("#menu.black .vt.mid") && window.err', null, { timeout: 90000 }).catch((e) => log(e.message)); log('bereit');
const ev = (s) => pg.evaluate(s), sim = (t, stop) => pg.evaluate(`KS.sim(${t}, 1/30${stop ? ', () => ' + stop : ''})`), shot = async (n) => { await pg.evaluate('KS.draw()'); await pg.screenshot({ path: `${OUT}/${n}.png` }); log('Bild', n); }, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try { const m = await import(path.resolve(file)); await m.default({ pg, shot, ev, sleep, log, sim }); } catch (e) { log('FEHLER', e.stack); }
await b.close(); srv.close();
