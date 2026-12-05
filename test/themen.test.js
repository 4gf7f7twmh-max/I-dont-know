import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leiteHierarchieAb, clustern, schneiden, MAX_BEREICHE } from '../src/web/themen.js';
import { Gedaechtnis } from '../src/gedaechtnis/store.js';
import { Hierarchie } from '../src/gedaechtnis/hierarchie.js';
import { VektorSuche } from '../src/gedaechtnis/vektoren.js';

const titel = [
  'Apfelkuchen Rezept', 'Apfelkuchen mit Zimt', 'Apfelkuchen backen Tipps',
  'Datenbank Indizes', 'Datenbank Sicherung', 'Datenbank Migration',
  'Wanderung Harz Brocken', 'Wanderung Harz Bodetal', 'Wanderung Harz Hexenstieg',
];

test('clustern + schneiden trennen klare Gruppen', () => {
  const knoten = titel.map((t, i) => ({ id: `e_${i}`, titel: t, erstellt_am: `2026-01-0${i + 1}` }));
  const { cluster, mitglieder } = leiteHierarchieAb(knoten);
  const themen = cluster.filter((c) => c.ebene === 'thema');
  assert.equal(themen.length, 3, JSON.stringify(themen.map((t) => t.name)));
  assert.ok(themen.some((t) => /Apfelkuchen/.test(t.name)));
  assert.ok(themen.some((t) => /Datenbank/.test(t.name)));
  const thema0 = mitglieder.find((m) => m.eintrag === 'e_0').thema;
  assert.equal(mitglieder.find((m) => m.eintrag === 'e_1').thema, thema0);
  assert.equal(thema0, 't:e_0', 'ID hängt am ältesten Eintrag');
  assert.ok(cluster.filter((c) => c.ebene === 'bereich').length <= MAX_BEREICHE);
  for (const c of cluster) assert.ok(Number.isInteger(c.farbton));
});

test('höchstens 10 Bereiche', () => {
  const knoten = Array.from({ length: 40 }, (_, i) => ({ id: `e_${String(i).padStart(2, '0')}`, titel: `Wort${i}x Thema${i}y` }));
  const { cluster } = leiteHierarchieAb(knoten);
  assert.ok(cluster.filter((c) => c.ebene === 'bereich').length <= 10);
});

test('schneiden respektiert die Schwelle', () => {
  const merges = clustern(3, Float32Array.from([2, -1, -1]));
  assert.equal(schneiden(3, merges, 1).length, 2);
  assert.equal(schneiden(3, merges, -5).length, 1);
});

test('Hierarchie wird nur bei geänderter Prüfsumme neu abgeleitet', async () => {
  const g = new Gedaechtnis(':memory:');
  for (const t of titel) g.speichern({ art: 'notiz', titel: t });
  const vs = new VektorSuche(g);
  await vs.aktualisieren();
  const h = new Hierarchie(g, { vektor: vs });
  const r1 = h.aktualisieren();
  assert.equal(r1.neu, true);
  assert.equal(h.aktualisieren().neu, false);
  assert.equal(h.lesen().mitglieder.length, titel.length);
  const e = g.speichern({ art: 'notiz', titel: 'Datenbank Replikation' });
  const r3 = h.aktualisieren();
  assert.equal(r3.neu, true);
  assert.ok(h.gruppen().zuordnung[e.id]);
  g.schliessen();
});
