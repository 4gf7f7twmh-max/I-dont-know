// Prüflauf (npm test): Syntax aller Module, jedes Kapitel automatisch durchgespielt, zwei Mitspieler über den eigenen Server und über den nachgebauten Plattformraum.
// Braucht Playwright mit Chromium (nur zum Testen, das Spiel selbst kommt ohne aus). Dauert etwa anderthalb Minuten.
// Nur ein Teil: node tools/test.mjs syntax | kapitel | netz
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..'), TEIL = process.argv[2], N = Math.max(2, Math.min(4, os.cpus().length)), OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'kurssturz-'));
const lauf = (args, env = {}, ms = 150000) => new Promise((res) => { const c = spawn(process.execPath, args, { cwd: ROOT, env: { ...process.env, OUT, ...env } }); let s = ''; const uhr = setTimeout(() => { s += '\nZEIT ABGELAUFEN'; c.kill(); }, ms); c.stdout.on('data', (d) => { s += d; }); c.stderr.on('data', (d) => { s += d; }); c.on('close', (code) => { clearTimeout(uhr); res({ code, s }); }); });
const dateien = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? dateien(d + '/' + e.name) : /\.m?js$/.test(e.name) ? [d + '/' + e.name] : []));
const jobs = []; let gut = 0, schlecht = 0;
const melde = (ok, name, text = '') => { if (ok) gut++; else schlecht++; console.log((ok ? 'ok      ' : 'FEHLER  ') + name + (text ? '\n        ' + text.trim().split('\n').slice(0, 12).join('\n        ') : '')); };

if (!TEIL || TEIL === 'syntax') jobs.push(async () => { const L = [...dateien('src'), ...dateien('server'), ...dateien('tools')], F = []; for (let i = 0; i < L.length; i += 8) for (const [k, r] of (await Promise.all(L.slice(i, i + 8).map((f) => lauf(['--check', f])))).entries()) if (r.code) F.push(L[i + k] + '\n' + r.s); melde(!F.length, `Syntax von ${L.length} Dateien`, F.join('\n')); });
let browser = true; try { createRequire(import.meta.url)('playwright'); } catch { browser = false; }
if (!browser && TEIL !== 'syntax') console.log('Playwright fehlt, die Prüfungen im Browser entfallen.');
if (browser && (!TEIL || TEIL === 'kapitel')) for (let k = 1; k <= 8; k++) jobs.push(async () => { const { s } = await lauf(['tools/play.mjs', 'tools/t/durch.mjs', '320', '180'], { KAP: k, WAHL: 'zufall', MAX: 90 }), fehler = s.split('\n').filter((l) => /FEHLER|\[error\]|\[pageerror\]|STECKT FEST|ABGELAUFEN|fehlende Geräusche/.test(l)).join('\n'), fertig = k === 8 ? /Kampagne zu Ende/.test(s) : new RegExp(`Kapitel ${k + 1} Abschnitt`).test(s); melde(!fehler && fertig, `Kapitel ${k} bis zum Ende`, fehler || (fertig ? '' : s.slice(-600))); });
if (browser && (!TEIL || TEIL === 'netz')) for (const [name, env] of [['über den eigenen Server', { NETZ: 'ws' }], ['über den Vorraum der Plattform (Nachbau)', { NETZ: 'claude', RAUM: 'ohne' }]]) jobs.push(async () => { const { code, s } = await lauf(['tools/zwei.mjs'], { ...env, MODE: 0, KURZ: 1 }); melde(code === 0, 'Zwei Mitspieler ' + name, code ? s.split('\n').filter((l) => /FEHLER|error/.test(l)).join('\n') || s.slice(-600) : ''); });

const t0 = Date.now(); await Promise.all(Array.from({ length: N }, async () => { while (jobs.length) await jobs.shift()(); }));
fs.rmSync(OUT, { recursive: true, force: true }); console.log(`${gut} in Ordnung, ${schlecht} Fehler, ${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exit(schlecht ? 1 : 0);
