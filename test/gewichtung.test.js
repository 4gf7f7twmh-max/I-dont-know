import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Gedaechtnis } from '../src/gedaechtnis/store.js';
import { relevanzVon, relevanzDetails, abrufMerken, relevanzSetzen, normalisiereStufe, nutzungFaktor, vernetzungFaktor, NUTZUNG_MAX, VERNETZUNG_MAX } from '../src/gedaechtnis/gewichtung.js';

test('Relevanz wird nie gespeichert; Abruf hebt Relevanz und ändert rev nicht', () => {
  const g = new Gedaechtnis(':memory:');
  const e = g.speichern({ art: 'fakt', titel: 'A' });
  const r1 = relevanzVon(g, e);
  const vorher = g.holenRoh(e.id);
  const seqVorher = g.aenderungenSeit(0).length;
  abrufMerken(g, [e.id]); abrufMerken(g, [e.id]);
  const nachher = g.holenRoh(e.id);
  assert.equal(nachher.rev, vorher.rev);
  assert.equal(nachher.geaendert_am, vorher.geaendert_am);
  assert.equal(g.aenderungenSeit(0).length, seqVorher);
  assert.ok(relevanzVon(g, e) > r1);
  assert.equal(JSON.stringify(g.holen(e.id).metadaten).includes('relevanz'), false);
  g.schliessen();
});

test('Zerfall, Stufen, Aliase, Gültigkeit', () => {
  const g = new Gedaechtnis(':memory:');
  const alt = g.speichern({ art: 'aufgabe', titel: 'Alt', erstellt_am: '2020-01-01T00:00:00Z' });
  const neu = g.speichern({ art: 'aufgabe', titel: 'Neu' });
  assert.ok(relevanzVon(g, neu) > relevanzVon(g, alt));
  const d = relevanzDetails(g, alt);
  assert.ok(d.zerfall >= 0.25 && d.zerfall < 0.3, 'Boden 0,25');
  assert.equal(normalisiereStufe('wichtig'), 'hoch');
  assert.equal(normalisiereStufe('immer'), 'dauerhaft');
  relevanzSetzen(g, alt.id, 'dauerhaft');
  assert.equal(relevanzDetails(g, g.holen(alt.id)).zerfall, 1, 'dauerhaft zerfällt nie');
  const v = g.speichern({ art: 'fakt', titel: 'Vorbei', metadaten: { zeit: { gueltig_bis: '2001' } } });
  assert.equal(relevanzDetails(g, v).gueltigkeit, 0.3);
  assert.ok(nutzungFaktor(1e9) <= NUTZUNG_MAX && vernetzungFaktor(1e9) <= VERNETZUNG_MAX);
  assert.throws(() => normalisiereStufe('egal'));
  g.schliessen();
});
