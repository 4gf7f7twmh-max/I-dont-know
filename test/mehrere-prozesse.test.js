// App, CLI und MCP laufen als getrennte Prozesse auf derselben Datenbank (WAL) und demselben Vault.
// Geprüft: gleichzeitiger Start mit Migration auf frischer DB, parallele Schreiber ohne „database is locked“,
// alle Einträge kommen an, Notizen aus mehreren Prozessen landen im Vault.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { tempHome } from './hilfen/temp.js';

const REPO = resolve(import.meta.dirname, '..');
const SCHREIBER = `
  const { starteMyzel } = await import(${JSON.stringify(join(REPO, 'src/app.js'))});
  const ohneKi = { verfuegbar: async () => false, modelle: async () => [], erzeugen: async () => { throw new Error('aus'); }, einbetten: async () => { throw new Error('aus'); } };
  const m = await starteMyzel({ env: process.env, werkzeuge: { ollamaClient: ohneKi } });
  const nr = process.env.NR;
  for (let i = 0; i < 25; i++) m.gedaechtnis.speichern({ art: 'fakt', titel: 'Prozess ' + nr + ' Eintrag ' + i, inhalt: 'Inhalt ' + nr + '/' + i, quelle: 'prozess-' + nr });
  m.notizen.anlegen({ titel: 'Notiz aus Prozess ' + nr, koerper: 'Text ' + nr, herkunft: 'mensch' });
  await m.schliessen();
`;

function lauf(cmd, args, env) {
  return new Promise((ok) => {
    const p = spawn(cmd, args, { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let aus = '', fehler = '';
    p.stdout.on('data', (d) => { aus += d; });
    p.stderr.on('data', (d) => { fehler += d; });
    p.on('exit', (code) => ok({ code, aus, fehler }));
  });
}

test('Gleichzeitiger Start auf frischer DB, parallele Schreiber, CLI daneben', { timeout: 120_000 }, async () => {
  const t = tempHome();
  try {
    const env = { ...process.env, MYZEL_HOME: t.home, NODE_NO_WARNINGS: '1' };
    delete env.MYZEL_DB; delete env.MYZEL_VAULT;
    const jobs = [];
    for (let nr = 0; nr < 5; nr++) jobs.push(lauf(process.execPath, ['--input-type=module', '-e', SCHREIBER], { ...env, NR: String(nr) }));
    for (let nr = 0; nr < 3; nr++) jobs.push(lauf(process.execPath, [join(REPO, 'bin/myzel.js'), 'merke', `CLI-Eintrag ${nr}`], env));
    const ergebnisse = await Promise.all(jobs);
    for (const r of ergebnisse) {
      assert.equal(r.code, 0, r.fehler);
      assert.doesNotMatch(r.fehler, /locked|busy/i);
    }
    const db = new DatabaseSync(join(t.home, 'myzel.db'), { readOnly: true });
    try {
      assert.equal(db.prepare('PRAGMA journal_mode').get().journal_mode, 'wal');
      assert.equal(db.prepare('PRAGMA user_version').get().user_version, 6);
      assert.equal(Object.values(db.prepare('PRAGMA integrity_check').get())[0], 'ok');
      assert.equal(db.prepare("SELECT count(*) n FROM eintraege WHERE quelle LIKE 'prozess-%' AND art = 'fakt'").get().n, 5 * 25);
      assert.equal(db.prepare("SELECT count(*) n FROM eintraege WHERE titel LIKE 'CLI-Eintrag%'").get().n, 3);
      assert.equal(db.prepare("SELECT count(*) n FROM notizen").get().n, 5);
    } finally { db.close(); }
    const dateien = readdirSync(join(t.home, 'vault')).filter((n) => n.startsWith('Notiz aus Prozess'));
    assert.equal(dateien.length, 5);
    // Ein weiterer Prozess sieht alles (Suche über CLI)
    const suche = await lauf(process.execPath, [join(REPO, 'bin/myzel.js'), 'suche', 'Prozess'], env);
    assert.equal(suche.code, 0, suche.fehler);
    assert.match(suche.aus, /Prozess \d Eintrag/);
  } finally { t.aufraeumen(); }
});
