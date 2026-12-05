import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ladeKonfiguration, mischeKonfiguration, standardKonfiguration, schreibeStartKonfiguration } from '../src/konfiguration.js';
import { tempHome } from './hilfen/temp.js';
import { readFileSync } from 'node:fs';

test('Standardwerte', () => {
  const k = ladeKonfiguration({ env: { MYZEL_HOME: '/tmp/x' }, eigene: {} });
  assert.equal(k.datenbank, '/tmp/x/myzel.db');
  assert.equal(k.web.port, 4747);
  assert.equal(k.einbetter, 'lokal');
  assert.deepEqual(Object.keys(k.agenten).slice(0, 2), ['claude', 'codex:konto1']);
  assert.equal(k.ki.kontext, 8192);
});

test('Mischen: Abschnitte flach, Agenten je Agent, null entfernt', () => {
  const k = mischeKonfiguration(standardKonfiguration('/h'), {
    web: { port: 5000 }, agenten: { claude: { befehl: '/opt/claude' }, gemini: null, neu: { typ: 'ollama' } }, rollen: { autor: null },
  });
  assert.equal(k.web.port, 5000);
  assert.equal(k.agenten.claude.befehl, '/opt/claude');
  assert.equal(k.agenten.claude.typ, 'claude-code');
  assert.equal(k.agenten.gemini, undefined);
  assert.equal(k.agenten.neu.typ, 'ollama');
  assert.equal(k.rollen.autor, undefined);
  assert.ok(k.rollen.planer);
  assert.equal(k.vault.abgleichSekunden, 5);
});

test('MYZEL_DB und MYZEL_VAULT überschreiben', () => {
  const k = ladeKonfiguration({ env: { MYZEL_HOME: '/h', MYZEL_DB: ':memory:', MYZEL_VAULT: '/v' }, eigene: {} });
  assert.equal(k.datenbank, ':memory:');
  assert.equal(k.vault.ordner, '/v');
});

test('Startkonfiguration wird einmal angelegt', () => {
  const t = tempHome();
  try {
    const a = schreibeStartKonfiguration(t.home, { projekt: 'p' });
    assert.ok(a.neu);
    assert.equal(schreibeStartKonfiguration(t.home).neu, false);
    const d = JSON.parse(readFileSync(a.pfad, 'utf8'));
    assert.equal(d.projekt, 'p');
    assert.equal(ladeKonfiguration({ env: t.env }).agenten.ollama.aktiv, false);
  } finally { t.aufraeumen(); }
});
