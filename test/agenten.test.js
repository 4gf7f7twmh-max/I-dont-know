import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ClaudeCodeAdapter, CodexAdapter, AntigravityAdapter } from '../src/agenten/cli-adapter.js';
import { setzeEin, pruefeModell, AgentFehler } from '../src/agenten/basis.js';
import { erstelleAdapter, loeseAgent } from '../src/agenten/register.js';
import { standardKonfiguration } from '../src/konfiguration.js';
import { tempHome } from './hilfen/temp.js';

const CLI = fileURLToPath(new URL('./hilfen/falsche-cli.mjs', import.meta.url));

test('setzeEin und strenge Modellnamen', () => {
  assert.deepEqual(setzeEin(['-p', '{prompt}', ['--model', '{modell}']], { prompt: 'x' }), ['-p', 'x']);
  assert.deepEqual(setzeEin(['-p', '{prompt}', ['--model', '{modell}']], { prompt: 'x', modell: 'm' }), ['-p', 'x', '--model', 'm']);
  assert.equal(pruefeModell('claude-opus-4.1'), 'claude-opus-4.1');
  assert.throws(() => pruefeModell('--dangerously-skip-permissions'), AgentFehler);
  assert.throws(() => pruefeModell('a b'), AgentFehler);
});

test('Claude Code: Argumente, JSON-Antwort, is_error', async () => {
  const a = new ClaudeCodeAdapter('claude', { typ: 'claude-code', befehl: CLI }, { env: { ...process.env, FALSCHE_CLI_ART: 'claude' } });
  assert.ok(await a.verfuegbar());
  const r = await a.ausfuehren({ prompt: 'Hallo', modell: 'sonnet', aufwand: 'high' });
  assert.deepEqual(JSON.parse(r.text.slice(5)), ['--model', 'sonnet', '--effort', 'high', '-p', 'Hallo', '--output-format', 'json']);
  await assert.rejects(a.ausfuehren({ prompt: 'x', aufwand: 'riesig' }), /Unbekannter Aufwand/);
  const f = new ClaudeCodeAdapter('claude', { typ: 'claude-code', befehl: CLI }, { env: { ...process.env, FALSCHE_CLI_ISERROR: '1' } });
  await assert.rejects(f.ausfuehren({ prompt: 'x' }), AgentFehler);
});

test('Codex: exec zuerst, Ausgabedatei, CODEX_HOME je Konto', async () => {
  const t = tempHome();
  try {
    const home = join(t.home, 'codex', 'konto1');
    mkdirSync(home, { recursive: true });
    writeFileSync(join(home, 'auth.json'), '{}');
    writeFileSync(join(home, 'models_cache.json'), JSON.stringify({ models: [{ slug: 'gpt-5' }] }));
    const a = new CodexAdapter('codex:konto1', { typ: 'codex', befehl: CLI, codexHome: home }, { env: { ...process.env, FALSCHE_CLI_ART: 'codex' } });
    assert.ok(await a.verfuegbar());
    assert.deepEqual(await a.modelle(), ['gpt-5']);
    const r = await a.ausfuehren({ prompt: 'Frage', modell: 'gpt-5', aufwand: 'high' });
    const args = JSON.parse(r.text.match(/ARGS:(\[.*\])/)[1]);
    assert.equal(args[0], 'exec');
    assert.deepEqual(args.slice(1, 5), ['-m', 'gpt-5', '-c', 'model_reasoning_effort="high"']);
    assert.ok(args.includes('--skip-git-repo-check'));
    assert.equal(args.at(-1), 'Frage');
    assert.match(r.text, new RegExp(`HOME:${home}`));
    const ohneLogin = new CodexAdapter('codex:konto2', { typ: 'codex', befehl: CLI, codexHome: join(t.home, 'leer') });
    assert.equal(await ohneLogin.verfuegbar(), false);
  } finally { t.aufraeumen(); }
});

test('Antigravity läuft ohne cwd in leerem Temp-Ordner', async () => {
  const a = new AntigravityAdapter('gemini', { typ: 'antigravity', befehl: CLI }, { env: { ...process.env, FALSCHE_CLI_ART: 'agy' } });
  const r = await a.ausfuehren({ prompt: 'x', modell: 'gemini-2.5-pro' });
  assert.match(r.text, /CWD:.*myzel-agy-/);
  assert.match(r.text, /"--model","gemini-2.5-pro","-p","x"/);
});

test('Register: Aliase, null entfernt', () => {
  const k = standardKonfiguration('/h');
  const ad = erstelleAdapter(k);
  assert.equal(loeseAgent(ad, 'codex').name, 'codex:konto1');
  assert.equal(loeseAgent(ad, 'agy').name, 'gemini');
  assert.equal(ad.get('manuell').automatisch, false);
  assert.equal(ad.get('attrappe').automatisch, false);
});
