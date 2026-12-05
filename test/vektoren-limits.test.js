import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { Gedaechtnis } from '../src/gedaechtnis/store.js';
import { VektorSuche, LokalerEinbetter, trigrammVektor, kosinus, rrf, textHash, LOKAL_MODELL } from '../src/gedaechtnis/vektoren.js';

test('Trigramm-Vektor: normiert, Wortformen ähnlich', () => {
  const a = trigrammVektor('Datenbanken');
  const b = trigrammVektor('Datenbank');
  const c = trigrammVektor('Gartenzwerg');
  assert.equal(a.length, 512);
  assert.ok(Math.abs(kosinus(a, a) - 1) < 1e-6);
  assert.ok(kosinus(a, b) > kosinus(a, c));
  assert.equal(kosinus([1, 2], [1, 2, 3]), 0);
});

test('rrf summiert gewichtet und merkt Listen', () => {
  const r = rrf([{ name: 'a', eintraege: [{ id: 1 }, { id: 2 }] }, { name: 'b', eintraege: [{ id: 2 }], gewicht: 1 }]);
  assert.equal(r[0].id, 2);
  assert.deepEqual(r[0].treffer.sort(), ['a', 'b']);
});

test('Private ohne Vektor; unveränderter Text wird nicht neu eingebettet', async () => {
  const g = new Gedaechtnis(':memory:', { schluessel: randomBytes(32) });
  const e = g.speichern({ art: 'fakt', titel: 'Kaffee', inhalt: 'Kaffee ist schwarz' });
  g.speichern({ art: 'fakt', titel: 'Geheim', inhalt: 'x', vertraulich: 'privat' });
  let gezaehlt = 0;
  const einb = new LokalerEinbetter();
  const orig = einb.einbetten.bind(einb);
  einb.einbetten = async (t) => { gezaehlt += t.length; return orig(t); };
  const vs = new VektorSuche(g, einb);
  const r1 = await vs.aktualisieren();
  assert.equal(r1.neu, 1);
  assert.equal(gezaehlt, 1);
  await vs.aktualisieren();
  assert.equal(gezaehlt, 1, 'nichts neu');
  const zeile = g.db.prepare('SELECT * FROM vektoren').get();
  assert.equal(zeile.modell, LOKAL_MODELL);
  assert.equal(zeile.text_hash.length, 32);
  g.aktualisieren(e.id, { inhalt: 'Kaffee ist braun' });
  await vs.aktualisieren();
  assert.equal(gezaehlt, 2);
  assert.equal(textHash('a'), textHash('a'));
  g.schliessen();
});

test('hybrid: Phrase-Liste fällt bei mehr als 3 Treffern weg', async () => {
  const g = new Gedaechtnis(':memory:');
  for (let i = 0; i < 5; i++) g.speichern({ art: 'notiz', titel: `N${i}`, inhalt: 'wie spät ist es heute' });
  g.speichern({ art: 'notiz', titel: 'Einzeln', inhalt: 'rote Ampel an der Kreuzung' });
  const vs = new VektorSuche(g);
  await vs.aktualisieren();
  const viele = await vs.hybrid('wie spät ist es heute');
  assert.ok(viele.every((t) => !t.treffer.includes('phrase')));
  const eine = await vs.hybrid('rote Ampel');
  assert.equal(eine[0].titel, 'Einzeln');
  assert.ok(eine[0].treffer.includes('phrase'));
  assert.ok(eine[0].treffer.includes('vektor'));
  g.schliessen();
});

test('Vektorfehler: hybrid fällt auf Volltext zurück', async () => {
  const g = new Gedaechtnis(':memory:');
  g.speichern({ art: 'fakt', titel: 'Bergsee', inhalt: 'kalt' });
  const vs = new VektorSuche(g, { modell: 'kaputt', lokal: false, einleitung: () => '', einbettenFrage: async () => { throw new Error('weg'); }, einbetten: async () => { throw new Error('weg'); } });
  const r = await vs.hybrid('Bergsee');
  assert.equal(r[0].titel, 'Bergsee');
  assert.match(vs.letzterFehler, /weg/);
  g.schliessen();
});
