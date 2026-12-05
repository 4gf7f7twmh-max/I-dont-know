import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { mcpEinrichten } from '../src/mcp/einrichten.js';
import { tempHome } from './hilfen/temp.js';

test('mcp einrichten: Probelauf ändert nichts, Eintragen erhält Fremdes, rückgängig entfernt nur Myzel', () => {
  const t = tempHome();
  try {
    const heim = join(t.home, 'heim');
    mkdirSync(heim, { recursive: true });
    writeFileSync(join(heim, '.claude.json'), JSON.stringify({ andere: 1, mcpServers: { fremd: { command: 'x' } } }));
    const codexHome = join(t.home, 'codex', 'konto1');
    mkdirSync(codexHome, { recursive: true });
    writeFileSync(join(codexHome, 'config.toml'), 'model = "o4"\n\n[mcp_servers.anders]\ncommand = "y"\n');
    const konfig = { agenten: { 'codex:konto1': { typ: 'codex', codexHome, aktiv: true }, 'codex:konto2': { typ: 'codex', codexHome: join(t.home, 'k2'), aktiv: false } } };
    const env = { HOME: heim };
    const probe = mcpEinrichten({ konfig, env, probelauf: true, repo: '/repo' });
    assert.deepEqual(probe.map((b) => b.aktion), ['aktualisiert', 'neu', 'aktualisiert']);
    assert.ok(!existsSync(join(heim, '.gemini')));
    mcpEinrichten({ konfig, env, repo: '/repo' });
    const claude = JSON.parse(readFileSync(join(heim, '.claude.json'), 'utf8'));
    assert.equal(claude.andere, 1);
    assert.equal(claude.mcpServers.fremd.command, 'x');
    assert.deepEqual(claude.mcpServers.myzel.args, ['/repo/bin/myzel.js', 'mcp']);
    assert.equal(claude.mcpServers.myzel.env.MYZEL_QUELLE, 'claude-code');
    assert.equal(JSON.parse(readFileSync(join(heim, '.gemini', 'config', 'mcp_config.json'), 'utf8')).mcpServers.myzel.env.MYZEL_QUELLE, 'gemini');
    const toml = readFileSync(join(codexHome, 'config.toml'), 'utf8');
    assert.match(toml, /\[mcp_servers\.myzel\]\ncommand = ".*"\nargs = \["\/repo\/bin\/myzel.js", "mcp"\]\nenv = \{ MYZEL_QUELLE = "codex:konto1" \}/);
    assert.match(toml, /\[mcp_servers\.anders\]/);
    assert.ok(existsSync(join(codexHome, 'config.toml.myzel-sicherung')));
    assert.deepEqual(mcpEinrichten({ konfig, env, repo: '/repo' }).map((b) => b.aktion), ['unveraendert', 'unveraendert', 'unveraendert']);
    mcpEinrichten({ konfig, env, rueckgaengig: true, repo: '/repo' });
    assert.equal(JSON.parse(readFileSync(join(heim, '.claude.json'), 'utf8')).mcpServers.myzel, undefined);
    const toml2 = readFileSync(join(codexHome, 'config.toml'), 'utf8');
    assert.doesNotMatch(toml2, /myzel/);
    assert.match(toml2, /model = "o4"[\s\S]*\[mcp_servers\.anders\]\ncommand = "y"/);
  } finally { t.aufraeumen(); }
});
