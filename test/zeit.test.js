import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Gedaechtnis } from '../src/gedaechtnis/store.js';
import { datumBereich, giltAm, zeitStatus, kontextZeit, faktErsetzen, relationBeenden, zeitVerlauf, eintragGiltAm } from '../src/gedaechtnis/zeit.js';

test('Datumsformate und ganze Tage/Monate/Jahre', () => {
  assert.equal(datumBereich('2025').bisExkl.toISOString().slice(0, 10), '2026-01-01');
  assert.equal(datumBereich('2025-06').bisExkl.toISOString().slice(0, 10), '2025-07-01');
  assert.equal(datumBereich('30.06.2025').von.toISOString().slice(0, 10), '2025-06-30');
  assert.equal(datumBereich('06.2025').von.toISOString().slice(0, 10), '2025-06-01');
  assert.ok(datumBereich('2025-06-30T12:00:00Z').genau);
  assert.equal(datumBereich('quatsch'), null);
  assert.ok(giltAm({ gueltig_bis: '2025-06' }, new Date('2025-06-30T23:00:00Z')), 'bis einschließlich 30.6.');
  assert.equal(giltAm({ gueltig_bis: '2025-06' }, new Date('2025-07-01T00:00:00Z')), false);
  assert.equal(giltAm({ gueltig_bis: '2025-06-30T12:00:00Z' }, new Date('2025-06-30T12:00:00Z')), false, 'Zeitstempel exklusiv');
  assert.equal(zeitStatus({ gueltig_ab: '2999' }), 'kuenftig');
  assert.equal(zeitStatus({}), 'gilt');
});

test('Kontext-Zeitangaben', () => {
  assert.deepEqual(kontextZeit('(seit 2024, bis 2026-11-30)'), { gueltig_ab: '2024', gueltig_bis: '2026-11-30' });
  assert.deepEqual(kontextZeit('(ab 2025-01)'), { gueltig_ab: '2025-01' });
});

test('fakt_ersetzen: Altes bleibt mit gueltig_bis, Stichtag zeigt alten Stand', () => {
  const g = new Gedaechtnis(':memory:');
  const alt = g.speichern({ art: 'fakt', titel: 'Wohnort', inhalt: 'Berlin' });
  const { alt: a, neu } = faktErsetzen(g, alt.id, { inhalt: 'Hamburg' }, { ab: '2026-03-01' });
  assert.equal(a.metadaten.zeit.gueltig_bis, '2026-02-28');
  assert.equal(a.metadaten.zeit.abgeloest_durch, neu.id);
  assert.ok(g.holen(alt.id), 'nichts gelöscht');
  assert.equal(eintragGiltAm(a, '2026-02-15'), true);
  assert.equal(eintragGiltAm(a, '2026-03-02'), false);
  assert.equal(eintragGiltAm(neu, '2026-02-15'), false);
  assert.ok(g.verknuepfung(neu.id, alt.id, 'ersetzt'));
  const v = zeitVerlauf(g, neu.id);
  assert.equal(v.fruehereFassungen[0].id, alt.id);
  g.schliessen();
});

test('relation_beenden setzt gueltig_bis und beendet_am', () => {
  const g = new Gedaechtnis(':memory:');
  const a = g.speichern({ art: 'fakt', titel: 'A' });
  const b = g.speichern({ art: 'fakt', titel: 'B' });
  g.verknuepfen(a.id, b.id, 'verwandt');
  const k = relationBeenden(g, a.id, b.id, 'verwandt', { bis: '2026-01' });
  assert.equal(k.gueltig_bis, '2026-01');
  assert.ok(k.beendet_am);
  g.schliessen();
});
