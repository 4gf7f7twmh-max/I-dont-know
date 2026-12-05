import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { Gedaechtnis } from '../src/gedaechtnis/store.js';
import { Notizen } from '../src/wissen/notizen.js';
import { Wissensgraph } from '../src/gedaechtnis/wissensgraph.js';
import { tempHome } from './hilfen/temp.js';

test('Ohne Vault: Entität = fakt mit metadaten.entitaet, Relation = Verknüpfung', async () => {
  const g = new Gedaechtnis(':memory:');
  const w = new Wissensgraph(g, { quelle: 'claude' });
  w.createEntities([{ name: 'Anna', entityType: 'person', observations: ['Mag Tee'] }, { name: 'Firma', entityType: 'organisation' }]);
  w.createRelations([{ from: 'Anna', to: 'Firma', relationType: 'arbeitet bei' }, { from: 'Anna', to: 'Firma', relationType: 'gehoert_zu' }]);
  const anna = w.finde('Anna');
  assert.equal(anna.art, 'fakt');
  assert.equal(anna.metadaten.entitaet.typ, 'person');
  assert.equal(g.verknuepfung(anna.id, w.finde('Firma').id, 'verwandt').grund, 'memory:arbeitet_bei');
  assert.ok(g.verknuepfung(anna.id, w.finde('Firma').id, 'gehoert_zu'));
  w.addObservations([{ entityName: 'Anna', contents: ['Wohnt in Berlin', 'Mag Tee'] }]);
  assert.deepEqual(w.openNodes(['Anna']).entities[0].observations, ['Mag Tee', 'Wohnt in Berlin']);
  const graph = w.readGraph();
  assert.equal(graph.entities.length, 2);
  assert.equal(graph.relations.length, 2);
  w.beobachtungErsetzen('Anna', 'Wohnt in Berlin', 'Wohnt in Hamburg');
  assert.match(w.finde('Anna').inhalt, /Berlin \(bis/);
  w.deleteRelations([{ from: 'Anna', to: 'Firma', relationType: 'arbeitet_bei' }]);
  assert.equal(g.verknuepfung(anna.id, w.finde('Firma').id, 'verwandt'), null);
  w.deleteObservations([{ entityName: 'Anna', observations: ['Mag Tee'] }]);
  assert.doesNotMatch(w.finde('Anna').inhalt, /Mag Tee/);
  assert.equal((await w.searchNodes('Anna')).entities[0].name, 'Anna');
  w.deleteEntities(['Firma']);
  assert.equal(w.finde('Firma'), null);
  g.schliessen();
});

test('Mit Vault: Entität = Notiz in Entitäten/, Beziehungszeile ergibt Verknüpfung', () => {
  const t = tempHome();
  try {
    const g = new Gedaechtnis(join(t.home, 'm.db'));
    const n = new Notizen(g, { ordner: join(t.home, 'vault') });
    const w = new Wissensgraph(g, { notizen: n });
    w.createEntities([{ name: 'Anna', entityType: 'person', observations: ['[rolle] Entwicklerin'] }, { name: 'X', entityType: 'projekt' }]);
    w.createRelations([{ from: 'Anna', to: 'X', relationType: 'arbeitet_bei' }]);
    const anna = w.finde('Anna');
    assert.equal(n.lesen(anna.id).pfad, 'Entitäten/Anna.md');
    assert.match(n.lesen(anna.id).koerper, /- arbeitet_bei \[\[X\]\]/);
    assert.equal(g.verknuepfung(anna.id, w.finde('X').id, 'verwandt').grund, 'memory:arbeitet_bei');
    const k = w.relationBeenden('Anna', 'X', 'arbeitet_bei', { bis: '2026-12-01' });
    assert.equal(k.gueltig_bis, '2026-12-01');
    assert.deepEqual(w.alsEntitaet(w.finde('Anna')).observations, ['[rolle] Entwicklerin']);
    g.schliessen();
  } finally { t.aufraeumen(); }
});
