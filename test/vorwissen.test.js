import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { Gedaechtnis } from '../src/gedaechtnis/store.js';
import { VektorSuche } from '../src/gedaechtnis/vektoren.js';
import { Netzmodell } from '../src/gedaechtnis/netzmodell.js';
import { netzHybrid } from '../src/gedaechtnis/hybridsuche.js';
import { abrufe } from '../src/gedaechtnis/gewichtung.js';

async function aufbau() {
  const g = new Gedaechtnis(':memory:', { schluessel: randomBytes(32) });
  const vs = new VektorSuche(g, undefined, { netzmodell: new Netzmodell(g) });
  return { g, vs };
}

test('netzHybrid: jeder Treffer hat treffer; Netz-Treffer haben netz.ueber; Private nie über Netz', async () => {
  const { g, vs } = await aufbau();
  const frage = g.speichern({ art: 'aufgabe', titel: 'Wie hoch ist der Brocken im Harz?' });
  const antwort = g.speichern({ art: 'ergebnis', titel: 'Antwort von claude', inhalt: 'Rund elfhundert Meter.' });
  const geheim = g.speichern({ art: 'fakt', titel: 'Notiz', inhalt: 'privat', vertraulich: 'privat' });
  g.verknuepfen(antwort.id, frage.id, 'beantwortet');
  g.verknuepfen(geheim.id, frage.id, 'verwandt');
  await vs.aktualisieren();
  const r = await netzHybrid(vs, 'Brocken Harz');
  assert.ok(r.every((t) => Array.isArray(t.treffer) && t.treffer.length));
  const a = r.find((t) => t.id === antwort.id);
  assert.ok(a, 'Antwort über das Netz gefunden');
  assert.ok(a.treffer.includes('netz'));
  assert.equal(a.netz.ueber, frage.id);
  assert.ok(!r.some((t) => t.id === geheim.id));
  g.schliessen();
});

test('kontextFuer: dauerhaft zuerst, nur Gültiges, ohne interne Aufgaben und Verdichtetes; Abruf gemerkt', async () => {
  const { g, vs } = await aufbau();
  const d = g.speichern({ art: 'fakt', titel: 'Ich heiße Alex', metadaten: { relevanz: 'dauerhaft' } });
  g.speichern({ art: 'fakt', titel: 'Brocken alt', inhalt: 'Brocken Höhe 1142', metadaten: { zeit: { gueltig_bis: '2001' } } });
  const gilt = g.speichern({ art: 'fakt', titel: 'Brocken Höhe', inhalt: 'Brocken 1141 m' });
  g.speichern({ art: 'aufgabe', titel: 'Brocken intern', quelle: 'myzel' });
  g.speichern({ art: 'fakt', titel: 'Brocken verdichtet', metadaten: { verdichtet_in: 'e_x' } });
  await vs.aktualisieren();
  const k = await vs.kontextFuer('Wie hoch ist der Brocken?', { limit: 8 });
  assert.equal(k[0].id, d.id);
  const titel = k.map((e) => e.titel);
  assert.ok(titel.includes('Brocken Höhe'));
  assert.ok(!titel.includes('Brocken alt'));
  assert.ok(!titel.includes('Brocken intern'));
  assert.ok(!titel.includes('Brocken verdichtet'));
  assert.equal(abrufe(g, gilt.id).anzahl, 1);
  g.schliessen();
});
