import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  pfadAusAusgabe, pfadeMischen, loginPfad, portWaehlen, myzelAufPort, erstelleProtokoll,
  fensterZustandLesen, fensterZustandSchreiben, istEigeneAdresse, darfExternGeoeffnetWerden,
} from '../src/desktop.js';
import { tempHome } from './hilfen/temp.js';

test('PATH aus der Login-Shell: Profil-Ausgaben stören nicht, Doppelte fallen weg', async () => {
  assert.equal(pfadAusAusgabe('Willkommen!\n__MYZEL_PATH_ANFANG__/a:/b__MYZEL_PATH_ENDE__'), '/a:/b');
  assert.equal(pfadAusAusgabe('nichts'), null);
  assert.equal(pfadeMischen('/a:/b', '/b:/c', '/a'), '/a:/b:/c');
  const p = await loginPfad({ env: { PATH: '/usr/bin', HOME: '/h' }, shell: '/bin/zsh', ausfuehren: (_s, args, _o, fertig) => { assert.match(args[1], /\$\{PATH\}/); fertig(null, 'Hallo\n__MYZEL_PATH_ANFANG__/opt/homebrew/bin:/usr/bin__MYZEL_PATH_ENDE__'); } });
  assert.ok(p.startsWith('/opt/homebrew/bin:/usr/bin'));
  assert.ok(p.includes('/h/.local/bin'));
  const ohne = await loginPfad({ env: { PATH: '/usr/bin', HOME: '/h' }, ausfuehren: (_s, _a, _o, fertig) => fertig(new Error('kaputt'), '') });
  assert.ok(ohne.startsWith('/usr/bin'));
});

test('Port: Myzel auf dem Wunschport wird mitbenutzt, fremder Dienst führt zum Ausweichen', async () => {
  const myzel = createServer((_q, r) => { r.writeHead(200, { 'x-myzel-dienst': 'myzel' }); r.end(); });
  const fremd = createServer((_q, r) => { r.end('anderes'); });
  await new Promise((ok) => myzel.listen(0, '127.0.0.1', ok));
  await new Promise((ok) => fremd.listen(0, '127.0.0.1', ok));
  try {
    const pm = myzel.address().port, pf = fremd.address().port;
    assert.equal(await myzelAufPort(pm), true);
    assert.equal(await myzelAufPort(pf), false);
    assert.deepEqual(await portWaehlen(pm), { port: pm, vorhanden: true });
    const w = await portWaehlen(pf);
    assert.equal(w.vorhanden, false);
    assert.notEqual(w.port, pf);
  } finally { myzel.close(); fremd.close(); }
});

test('Protokoll rotiert ab der Grenze, Fensterzustand wird gemerkt', () => {
  const t = tempHome();
  try {
    const datei = join(t.home, 'app.log');
    const log = erstelleProtokoll(datei, { grenze: 200 });
    for (let i = 0; i < 20; i++) log.info(`Zeile ${i}`, { i });
    log.fehler(new Error('kaputt'));
    assert.ok(existsSync(`${datei}.1`));
    assert.match(readFileSync(datei, 'utf8'), /FEHLER Error: kaputt/);
    assert.deepEqual(fensterZustandLesen(t.home), { width: 1360, height: 880 });
    fensterZustandSchreiben(t.home, { x: 5, y: 6, width: 900, height: 700, maximiert: true });
    assert.equal(fensterZustandLesen(t.home).width, 900);
    writeFileSync(join(t.home, 'fenster.json'), '{kaputt');
    assert.equal(fensterZustandLesen(t.home).width, 1360);
  } finally { t.aufraeumen(); }
});

test('Navigation: nur die eigene Oberfläche bleibt im Fenster, sonst Standardbrowser für http(s)/mailto', () => {
  assert.equal(istEigeneAdresse('http://127.0.0.1:4747/#netz', 4747), true);
  assert.equal(istEigeneAdresse('http://127.0.0.1:4748/', 4747), false);
  assert.equal(istEigeneAdresse('http://localhost:4747/', 4747), false);
  assert.equal(darfExternGeoeffnetWerden('https://example.org'), true);
  assert.equal(darfExternGeoeffnetWerden('file:///etc/passwd'), false);
  assert.equal(darfExternGeoeffnetWerden('javascript:alert(1)'), false);
});
