import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Gedaechtnis } from '../src/gedaechtnis/store.js';
import { vergleiche, istZeitabhaengig, speichernOhneDoppelte, normalisiere } from '../src/gedaechtnis/doppelte.js';

test('„… für Kyoto …“ ≠ „… für Schottland …“', () => {
  assert.equal(vergleiche('Was kostet eine Reise für Kyoto im Frühling?', 'Was kostet eine Reise für Schottland im Frühling?', { art: 'aufgabe' }).gleich, false);
  assert.equal(vergleiche('Wie viel kostet ein Flug nach Kyoto?', 'wieviel kostet ein Flug nach Kyoto', { art: 'aufgabe' }).gleich, true);
  assert.equal(vergleiche('Was kostet eine Reise nach Kyoto im Frühling', 'Was kostet eine Reise nach Kyotto im Frühling', { art: 'aufgabe' }).gleich, true, 'Tippfehler erlaubt');
  assert.equal(normalisiere('Wie viel?'), 'wieviel');
});

test('Zeitabhängig', () => {
  assert.ok(istZeitabhaengig('Wie ist das Wetter heute?'));
  assert.ok(istZeitabhaengig('Was sind die neuesten Nachrichten'));
  assert.equal(istZeitabhaengig('Wie hoch ist der Brocken?'), false);
});

test('speichernOhneDoppelte verstärkt; nie über Projekte oder privat hinweg', () => {
  const g = new Gedaechtnis(':memory:');
  const a = speichernOhneDoppelte(g, { art: 'fakt', titel: 'Der Brocken ist 1141 Meter hoch', quelle: 'claude' });
  const b = speichernOhneDoppelte(g, { art: 'fakt', titel: 'Der Brocken ist 1141 Meter hoch!', quelle: 'gemini' });
  assert.equal(b.doppelt, true);
  assert.equal(b.eintrag.id, a.eintrag.id);
  assert.equal(b.eintrag.metadaten.wiederholt, 1);
  assert.deepEqual(b.eintrag.metadaten.bestaetigt_von, ['gemini']);
  const c = speichernOhneDoppelte(g, { art: 'fakt', titel: 'Der Brocken ist 1141 Meter hoch', projekt: 'anderes' });
  assert.equal(c.doppelt, false);
  g.schliessen();
});
