import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFileSync, existsSync } from 'node:fs';
import { hauptprogramm, leseArgumente } from '../src/cli.js';
import { starteMyzel } from '../src/app.js';
import { tempHome } from './hilfen/temp.js';

const BIN = join(dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'myzel.js');
const ohneKi = { verfuegbar: async () => false, modelle: async () => [], erzeugen: async () => { throw new Error('aus'); }, einbetten: async () => { throw new Error('aus'); } };

async function cli(home, ...argv) {
  const aus = [], fehler = [];
  const code = await hauptprogramm(argv, { env: { MYZEL_HOME: home }, aus: (t) => aus.push(t), fehlerAus: (t) => fehler.push(t), starte: (o) => starteMyzel({ ...o, werkzeuge: { ollamaClient: ohneKi } }) });
  return { code, aus: aus.join('\n'), fehler: fehler.join('\n') };
}

test('Argumente: Positionen, --opt wert, --opt=wert, Schalter, Kurzformen', () => {
  assert.deepEqual(leseArgumente(['frage', 'Hallo Welt', '--agent', 'claude', '--privat', '-n', '5', '--modus=netz']), { pos: ['frage', 'Hallo Welt'], opt: { agent: 'claude', privat: true, limit: '5', modus: 'netz' } });
});

test('myzel merke + myzel suche finden den Eintrag in einem Temp-MYZEL_HOME (echter Prozess)', () => {
  const t = tempHome();
  try {
    const env = { ...process.env, MYZEL_HOME: t.home };
    const m = execFileSync('node', [BIN, 'merke', 'Fahrradschloss', 'Code ist im Passwortmanager hinterlegt', '--art', 'fakt'], { env, encoding: 'utf8' });
    assert.match(m, /Gemerkt: e_/);
    const s = execFileSync('node', [BIN, 'suche', 'Fahrradschloss'], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    assert.match(s, /fakt\s+Fahrradschloss/);
  } finally { t.aufraeumen(); }
});

test('CLI: frage über Attrappe, zeige, verlauf, vergiss, Notizen, Sicherung, Export, Rechte, Pflege', async () => {
  const t = tempHome();
  try {
    const f = await cli(t.home, 'frage', 'Wie heißt die Hauptstadt von Frankreich?', '--agent', 'attrappe', '--json');
    assert.equal(f.code, 0, f.fehler);
    const r = JSON.parse(f.aus);
    assert.equal(r.agent, 'attrappe');
    assert.match((await cli(t.home, 'zeige', r.ergebnis)).aus, /Antwort von attrappe/);
    assert.match((await cli(t.home, 'verlauf')).aus, /aufgabe/);
    assert.equal((await cli(t.home, 'merke', 'Doppelt', 'gleich')).code, 0);
    assert.match((await cli(t.home, 'merke', 'Doppelt', 'gleich')).aus, /verstärkt/);
    const id = (await cli(t.home, 'suche', 'Doppelt', '--json')).aus;
    assert.match((await cli(t.home, 'vergiss', JSON.parse(id)[0].id)).aus, /Vergessen/);
    assert.match((await cli(t.home, 'notiz', 'neu', 'Einkauf', 'Milch und [[Brot]]')).aus, /Einkauf.md/);
    assert.match((await cli(t.home, 'notiz', 'Einkauf')).aus, /Milch/);
    assert.match((await cli(t.home, 'tagesnotiz', '2026-12-05')).aus, /Tagesnotizen\/2026-12-05.md/);
    assert.match((await cli(t.home, 'sicherung')).aus, /Sicherung: .*\.db/);
    assert.match((await cli(t.home, 'sicherung', 'voll')).aus, /Vollsicherung/);
    assert.match((await cli(t.home, 'sicherung', 'liste')).aus, /voll\//);
    const ex = JSON.parse((await cli(t.home, 'export')).aus);
    assert.equal(ex.format, 'myzel-export');
    assert.match((await cli(t.home, 'rechte', 'irgendwer', '--schreiben', 'ergaenzen')).aus, /"schreiben": "ergaenzen"/);
    assert.match((await cli(t.home, 'rechte')).aus, /irgendwer\s+lesen ja, schreiben ergaenzen/);
    assert.match((await cli(t.home, 'pflege', 'regeln')).aus, /0 Regel/);
    assert.match((await cli(t.home, 'pflege', 'laeufe')).aus, /^$/);
    const datei = join(t.home, 'claude.json');
    writeFileSync(datei, JSON.stringify([{ uuid: 'x1', name: 'Test', created_at: '2026-01-01T00:00:00Z', chat_messages: [{ sender: 'human', text: 'Frage' }, { sender: 'assistant', text: 'Antwort' }] }]));
    assert.match((await cli(t.home, 'import', datei)).aus, /claude: 1 neu/);
    assert.equal((await cli(t.home, 'gibtsnicht')).code, 1);
    assert.equal((await cli(t.home, 'frage')).code, 1);
    const w = await cli(t.home, 'wiederherstellen', 'unbekannt.db');
    assert.equal(w.code, 1);
    assert.ok(!existsSync(join(t.home, 'wiederherstellen.json')));
  } finally { t.aufraeumen(); }
});
