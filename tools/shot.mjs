// Entwicklungswerkzeug: Seite öffnen, optional Code ausführen, Bild speichern.
// node tools/shot.mjs <pfad?query> <bild.png> [breite] [höhe] [js-ausdruck]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'node:child_process';
const [, , url, out, w = 1280, h = 720, js] = process.argv;
const { default: http } = await import('node:http'); const fs = await import('node:fs'); const path = await import('node:path');
const ROOT = path.resolve(import.meta.dirname, '..');
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(p, (e, d) => { if (e) return r.writeHead(404).end(); r.writeHead(200, { 'Content-Type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(p)] || 'text/plain' }); r.end(d); }); }).listen(0);
const port = srv.address().port;
setTimeout(() => { console.log('ABBRUCH: 80 s sind um'); process.exit(1); }, 80000).unref();
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: { width: +w, height: +h } });
pg.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log('[' + m.type() + ']', m.text().slice(0, 900)); }); pg.on('pageerror', (e) => console.log('[pageerror]', e.stack));
await pg.goto(`http://localhost:${port}/${url}`); await pg.waitForFunction('window.ready||window.err', null, { timeout: 120000 }).catch((e) => console.log(e.message));
const err = await pg.evaluate('window.err'); if (err) console.log('ERR', err);
if (js) console.log('js:', JSON.stringify(await pg.evaluate(js)));
console.log('info', JSON.stringify(await pg.evaluate('window.shot?window.shot():null')), await pg.evaluate('window.buildMs'), JSON.stringify(await pg.evaluate('window.tris')));
await pg.screenshot({ path: out }); await b.close(); srv.close();
