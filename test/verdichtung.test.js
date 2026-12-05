import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Gedaechtnis } from '../src/gedaechtnis/store.js';
import { verdichtungVorschlagen, verdichtungAnwenden, verdichtungZuruecknehmen } from '../src/gedaechtnis/verdichtung.js';
import { relevanzVon } from '../src/gedaechtnis/gewichtung.js';

test('Verdichtung lässt Quellen bestehen, Zurücknehmen stellt Rang wieder her', async () => {
  const g = new Gedaechtnis(':memory:');
  const a = g.speichern({ art: 'fakt', titel: 'Kaffeemaschine entkalken', inhalt: 'Alle 4 Wochen mit Zitronensäure entkalken.' });
  const b = g.speichern({ art: 'fakt', titel: 'Kaffeemaschine entkalken', inhalt: 'Kaffeemaschine alle vier Wochen entkalken, Zitronensäure nehmen.' });
  g.speichern({ art: 'fakt', titel: 'Fahrrad ölen', inhalt: 'Kette monatlich ölen.' });
  const vorher = relevanzVon(g, g.holen(a.id));
  const v = await verdichtungVorschlagen(g);
  assert.equal(v.length, 1);
  assert.deepEqual(v[0].quellen.sort(), [a.id, b.id].sort());
  const neu = verdichtungAnwenden(g, { vorschlag: v[0].id });
  assert.ok(g.holen(a.id) && g.holen(b.id), 'Quellen bestehen');
  assert.ok(g.verknuepfung(neu.id, a.id, 'basiert_auf'));
  const danach = relevanzVon(g, g.holen(a.id));
  assert.ok(danach < vorher * 0.5);
  verdichtungZuruecknehmen(g, neu.id);
  assert.equal(g.holen(neu.id), null);
  assert.ok(Math.abs(relevanzVon(g, g.holen(a.id)) - vorher) < 0.05);
  await assert.rejects(async () => verdichtungAnwenden(g, { quellen: [a.id] }));
  g.schliessen();
});
