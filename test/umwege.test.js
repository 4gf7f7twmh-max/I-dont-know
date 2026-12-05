import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Gedaechtnis } from '../src/gedaechtnis/store.js';
import { umwegeFuer } from '../src/wissen/umwege.js';

test('Umwege folgen Verknüpfungen bis 3 Schritte, nicht beantwortet/basiert_auf', () => {
  const g = new Gedaechtnis(':memory:');
  const a = g.speichern({ art: 'fakt', titel: 'A' });
  const b = g.speichern({ art: 'fakt', titel: 'B' });
  const c = g.speichern({ art: 'fakt', titel: 'C' });
  const d = g.speichern({ art: 'fakt', titel: 'D' });
  const e = g.speichern({ art: 'fakt', titel: 'E' });
  const frage = g.speichern({ art: 'aufgabe', titel: 'Alte Frage' });
  g.verknuepfen(a.id, b.id, 'verwandt');
  g.verknuepfen(b.id, c.id, 'gehoert_zu');
  g.verknuepfen(c.id, d.id, 'verwandt');
  g.verknuepfen(d.id, e.id, 'verwandt');
  g.verknuepfen(a.id, frage.id, 'beantwortet');
  const u = umwegeFuer(g, [a], { tiefe: 3, umwege: 10 });
  const ids = u.map((x) => x.id);
  assert.deepEqual(ids, [b.id, c.id, d.id]);
  assert.ok(!ids.includes(frage.id));
  assert.deepEqual(u[2].umweg.weg.map((w) => w.titel), ['A', 'B', 'C', 'D']);
  assert.ok(Math.abs(u[2].umweg.wert - Math.pow(0.7 * 0.75, 3)) < 1e-9);
  // beendete Kante ist kein Weg
  g.verknuepfungZeitSetzen(a.id, b.id, 'verwandt', { gueltig_bis: '2020', beendet_am: '2020-01-01T00:00:00Z' });
  assert.equal(umwegeFuer(g, [a]).length, 0);
  g.schliessen();
});

test('Tags als schwacher Weg, große Tags nicht', () => {
  const g = new Gedaechtnis(':memory:');
  const a = g.speichern({ art: 'notiz', titel: 'A', tags: ['selten'] });
  const b = g.speichern({ art: 'notiz', titel: 'B', tags: ['selten'] });
  for (let i = 0; i < 13; i++) g.speichern({ art: 'notiz', titel: `X${i}`, tags: ['haeufig'] });
  const u = umwegeFuer(g, [a]);
  assert.deepEqual(u.map((x) => x.id), [b.id]);
  assert.equal(umwegeFuer(g, [g.findeNachTitel('X1')[0]]).length, 0);
  g.schliessen();
});
