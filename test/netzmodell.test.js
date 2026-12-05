import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { Gedaechtnis } from '../src/gedaechtnis/store.js';
import { Netzmodell, kantenGewicht, BEZIEHUNGS_GEWICHTE } from '../src/gedaechtnis/netzmodell.js';
import { tempHome } from './hilfen/temp.js';

test('Kantengewicht = Beziehung × Status × Herkunft (× 0,5 wenn beendet)', () => {
  assert.equal(kantenGewicht({ beziehung: 'ersetzt', status: 'aktiv', herkunft: 'mensch' }), 1);
  assert.ok(Math.abs(kantenGewicht({ beziehung: 'verwandt', status: 'vorschlag', herkunft: 'ki' }) - 0.6 * 0.5 * 0.8) < 1e-9);
  assert.ok(Math.abs(kantenGewicht({ beziehung: 'verlinkt', status: 'aktiv', herkunft: 'datei', beendet_am: 'x' }) - 0.4) < 1e-9);
  assert.equal(kantenGewicht({ beziehung: 'verwandt', grund: 'memory:arbeitet_bei', status: 'aktiv', herkunft: 'mensch' }), BEZIEHUNGS_GEWICHTE.typisiert);
});

test('Modell ohne Private, abgelehnte Kanten fehlen', () => {
  const g = new Gedaechtnis(':memory:', { schluessel: randomBytes(32) });
  const a = g.speichern({ art: 'fakt', titel: 'A' });
  const b = g.speichern({ art: 'fakt', titel: 'B' });
  const p = g.speichern({ art: 'fakt', titel: 'P', vertraulich: 'privat', inhalt: 'x' });
  g.verknuepfen(a.id, b.id, 'verwandt', { status: 'abgelehnt' });
  g.verknuepfen(a.id, p.id, 'verwandt');
  const n = new Netzmodell(g);
  n.abgleichen();
  assert.equal(n.graph.hasNode(p.id), false);
  assert.equal(n.graph.size, 0);
  g.schliessen();
});

test('Änderung aus zweiter Verbindung wird erkannt', () => {
  const t = tempHome();
  try {
    const pfad = join(t.home, 'n.db');
    const g1 = new Gedaechtnis(pfad);
    const g2 = new Gedaechtnis(pfad);
    const n = new Netzmodell(g1);
    g1.speichern({ art: 'fakt', titel: 'Eins' });
    assert.equal(n.statistik().knoten, 1);
    assert.equal(n.abgleichen(), false, 'ohne Änderung kein Abgleich');
    g2.speichern({ art: 'fakt', titel: 'Zwei' });
    assert.equal(n.statistik().knoten, 2);
    g1.schliessen(); g2.schliessen();
  } finally { t.aufraeumen(); }
});

test('Ausbreitung findet Antwort zur gefundenen Frage; Wege; Nachbarn; Stichtag', () => {
  const g = new Gedaechtnis(':memory:');
  const frage = g.speichern({ art: 'aufgabe', titel: 'Wie hoch ist der Brocken?' });
  const antwort = g.speichern({ art: 'ergebnis', titel: 'Antwort', inhalt: '1141 m' });
  const quelle = g.speichern({ art: 'recherche', titel: 'Harz-Lexikon' });
  g.verknuepfen(antwort.id, frage.id, 'beantwortet');
  g.verknuepfen(antwort.id, quelle.id, 'basiert_auf');
  const n = new Netzmodell(g);
  const akt = n.ausbreitung(new Map([[frage.id, 1]]));
  assert.ok(akt.has(antwort.id));
  assert.ok(akt.get(antwort.id).wert > 0);
  assert.equal(akt.get(quelle.id).ueber, frage.id);
  const w = n.weg(frage.id, quelle.id);
  assert.deepEqual(w.knoten.map((k) => k.id), [frage.id, antwort.id, quelle.id]);
  assert.equal(n.nachbarn(frage.id, { tiefe: 2 }).length, 2);
  assert.equal(n.nachbarn(frage.id, { richtung: 'aus' }).length, 0);
  // Stichtag vor dem Ende einer Kante
  g.verknuepfungZeitSetzen(antwort.id, quelle.id, 'basiert_auf', { gueltig_bis: '2020-01-01', beendet_am: new Date().toISOString() });
  assert.equal(n.nachbarn(antwort.id, { stichtag: new Date() }).length, 1);
  assert.equal(n.zentralitaet()[0].id, antwort.id);
  g.schliessen();
});
