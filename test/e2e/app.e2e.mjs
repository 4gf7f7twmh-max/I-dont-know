// Electron-App (Schritt 22): startet wie aus dem Finder (knapper PATH) und findet claude/codex/agy/ollama
// über die Login-Shell; eine zweite Instanz öffnet kein zweites Fenster; Beenden räumt auf.
// Unter Linux mit xvfb-run starten: xvfb-run -a npm run test:app
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tempHome } from '../hilfen/temp.js';

const require = createRequire(import.meta.url);
const { _electron } = require('playwright');
const REPO = resolve(import.meta.dirname, '../..');
const ELECTRON = require('electron');

function umgebung(t) {
  const bin = join(t.home, 'login-bin');
  mkdirSync(bin, { recursive: true });
  for (const n of ['claude', 'codex', 'agy', 'ollama']) { writeFileSync(join(bin, n), '#!/bin/sh\necho "1.0.0"\n'); chmodSync(join(bin, n), 0o755); }
  // Login-Shell-Attrappe: ergänzt den PATH wie ein ~/.zprofile und führt dann den Befehl aus.
  const shell = join(t.home, 'login-shell');
  writeFileSync(shell, `#!/bin/sh\nexport PATH="${bin}:$PATH"\nexec /bin/sh -c "$2"\n`);
  chmodSync(shell, 0o755);
  return {
    PATH: '/usr/bin:/bin', SHELL: shell, HOME: t.home, DISPLAY: process.env.DISPLAY || '', ...(process.env.XAUTHORITY ? { XAUTHORITY: process.env.XAUTHORITY } : {}),
    MYZEL_HOME: join(t.home, '.myzel'), MYZEL_APP_DATEN: join(t.home, 'profil'), MYZEL_APP_PORT: String(4800 + Math.floor(Math.random() * 100)),
  };
}

test('App startet ohne Login-PATH, findet die CLIs, zweite Instanz öffnet kein zweites Fenster', { timeout: 90_000 }, async () => {
  const t = tempHome();
  const env = umgebung(t);
  const app = await _electron.launch({ executablePath: ELECTRON, args: ['--no-sandbox', REPO], env });
  try {
    const fenster = await app.firstWindow();
    await fenster.waitForFunction(() => document.querySelector('#netz-hinweis')?.textContent.includes('Einträge'), null, { timeout: 30_000 });
    assert.equal(await fenster.title(), 'Myzel');

    const log = readFileSync(join(env.MYZEL_HOME, 'app.log'), 'utf8');
    for (const n of ['claude', 'codex', 'agy', 'ollama']) assert.match(log, new RegExp(`${n}=${join(t.home, 'login-bin', n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`), n);

    // Sicherheit des Fensters: kein Node im Renderer.
    assert.equal(await fenster.evaluate(() => typeof require), 'undefined');
    assert.equal(await fenster.evaluate(() => typeof process), 'undefined');

    // Zweite Instanz: beendet sich sofort, das erste Fenster bleibt das einzige.
    const zweite = spawn(ELECTRON, ['--no-sandbox', REPO], { env, stdio: 'ignore' });
    const code = await new Promise((ok) => { const z = setTimeout(() => { zweite.kill(); ok('haengt'); }, 20_000); zweite.on('exit', (c) => { clearTimeout(z); ok(c); }); });
    assert.notEqual(code, 'haengt');
    await new Promise((r) => setTimeout(r, 800));
    assert.equal(app.windows().length, 1);
    assert.match(readFileSync(join(env.MYZEL_HOME, 'app.log'), 'utf8'), /zweite Instanz/);
  } finally {
    await app.close();
    t.aufraeumen();
  }
});
