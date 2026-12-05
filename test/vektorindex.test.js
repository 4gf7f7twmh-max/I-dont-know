import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { Gedaechtnis } from '../src/gedaechtnis/store.js';
import { VektorSuche } from '../src/gedaechtnis/vektoren.js';
import { tempHome } from './hilfen/temp.js';

const texte = ['Apfelkuchen backen', 'Birnen ernten', 'Kirschbaum schneiden', 'Datenbank sichern', 'Wanderung im Harz', 'Apfelbaum pflanzen'];

async function treffer(g) {
  for (const t of texte) if (!g.findeNachTitel(t).length) g.speichern({ art: 'notiz', titel: t, inhalt: t });
  const vs = new VektorSuche(g);
  await vs.aktualisieren();
  return (await vs.vektorSuche('Apfel', { limit: 3 })).filter((e) => e.aehnlichkeit > 0.1).map((e) => e.titel);
}

test('Gleiche Treffer mit und ohne Erweiterung', async () => {
  const mit = new Gedaechtnis(':memory:');
  const ohne = new Gedaechtnis(':memory:', { sqliteVec: false });
  assert.ok(mit.sqliteVecGeladen, mit.sqliteVecFehler || '');
  assert.equal(ohne.sqliteVecGeladen, false);
  assert.deepEqual(await treffer(mit), await treffer(ohne));
  mit.schliessen(); ohne.schliessen();
});

test('MYZEL_OHNE_SQLITE_VEC=1 schaltet ab', () => {
  const g = new Gedaechtnis(':memory:', { env: { MYZEL_OHNE_SQLITE_VEC: '1' } });
  assert.equal(g.sqliteVecGeladen, false);
  g.schliessen();
});

test('DB mit vec0 lässt sich ohne Erweiterung öffnen, beschreiben und sichern', async () => {
  const t = tempHome();
  try {
    const pfad = join(t.home, 'v.db');
    const g = new Gedaechtnis(pfad);
    await treffer(g);
    assert.ok(g.db.prepare("SELECT count(*) n FROM sqlite_master WHERE sql LIKE '%vec0%'").get().n >= 1);
    g.schliessen();
    const o = new Gedaechtnis(pfad, { sqliteVec: false });
    o.speichern({ art: 'fakt', titel: 'neu', inhalt: 'x' });
    const vs = new VektorSuche(o);
    await vs.aktualisieren();
    assert.equal((await vs.vektorSuche('Apfel', { limit: 1 }))[0].titel.startsWith('Apfel'), true);
    assert.equal(o.db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    o.db.exec(`VACUUM INTO '${join(t.home, 'kopie.db')}'`);
    o.schliessen();
    // wieder mit Erweiterung: Index holt den neuen Eintrag nach
    const g2 = new Gedaechtnis(pfad);
    const vs2 = new VektorSuche(g2);
    const r = await vs2.vektorSuche('neu', { limit: 1 });
    assert.equal(r[0].titel, 'neu');
    g2.schliessen();
  } finally { t.aufraeumen(); }
});
