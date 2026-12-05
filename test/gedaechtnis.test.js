import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { Gedaechtnis, ftsAbfrage, ftsPhrase, neueId, GedaechtnisFehler } from '../src/gedaechtnis/store.js';
import { SchluesselFehler, PLATZHALTER_FALSCH, PLATZHALTER_FEHLT } from '../src/sicherheit/verschluesselung.js';
import { tempHome } from './hilfen/temp.js';
import { join } from 'node:path';
import { statSync } from 'node:fs';

test('neue DB steht auf Schema 6, Zeitspalten vorhanden', () => {
  const g = new Gedaechtnis(':memory:');
  assert.equal(g.version, 6);
  const sp = g.db.prepare('PRAGMA table_info(verknuepfungen)').all().map((s) => s.name);
  for (const s of ['herkunft', 'status', 'grund', 'staerke', 'gueltig_ab', 'gueltig_bis', 'beendet_am']) assert.ok(sp.includes(s), s);
  g.schliessen();
});

test('IDs sind zeitlich sortierbar', () => {
  assert.match(neueId(), /^e_[0-9a-z]+_[0-9a-f]{6}$/);
});

test('CHECK-Constraints greifen', () => {
  const g = new Gedaechtnis(':memory:');
  assert.throws(() => g.speichern({ art: 'quatsch', titel: 'x' }), GedaechtnisFehler);
  assert.throws(() => g.db.prepare("INSERT INTO eintraege (id, art, titel, erstellt_am, geaendert_am) VALUES ('a','quatsch','t','x','x')").run(), /CHECK/);
  assert.throws(() => g.db.prepare("INSERT INTO eintraege (id, art, titel, vertraulich, erstellt_am, geaendert_am) VALUES ('a','fakt','t','geheim','x','x')").run(), /CHECK/);
  g.schliessen();
});

test('speichern, holen, aktualisieren, löschen nimmt Verknüpfungen mit', () => {
  const g = new Gedaechtnis(':memory:');
  const a = g.speichern({ art: 'aufgabe', titel: 'Frage', inhalt: 'Wie geht das?', status: 'offen' });
  const b = g.speichern({ art: 'ergebnis', titel: 'Antwort', inhalt: 'So.' });
  g.verknuepfen(b.id, a.id, 'beantwortet');
  assert.equal(g.verknuepfungenVon(a.id).length, 1);
  const a2 = g.aktualisieren(a.id, { status: 'erledigt', metadaten: { x: 1 } });
  assert.equal(a2.status, 'erledigt');
  assert.notEqual(a2.rev, a.rev);
  assert.throws(() => g.aktualisieren(a.id, { titel: 'y' }, { basisRev: a.rev }), /geändert/);
  g.loeschen(a.id);
  assert.equal(g.holen(a.id), null);
  assert.equal(g.alleVerknuepfungen().length, 0);
  assert.ok(g.aenderungenSeit(0).length >= 3);
  g.schliessen();
});

test('FTS-Trigger halten den Index aktuell', () => {
  const g = new Gedaechtnis(':memory:');
  const e = g.speichern({ art: 'fakt', titel: 'Alt', inhalt: 'Zebrastreifen' });
  assert.equal(g.suchen('Zebrastreifen').length, 1);
  g.aktualisieren(e.id, { inhalt: 'Giraffenhals' });
  assert.equal(g.suchen('Zebrastreifen').length, 0);
  assert.equal(g.suchen('Giraffenhals').length, 1);
  g.loeschen(e.id);
  assert.equal(g.suchen('Giraffenhals').length, 0);
  g.schliessen();
});

test('Volltext: Präfix, Umlaut ohne Punkte, UND dann ODER, bm25', () => {
  const g = new Gedaechtnis(':memory:');
  g.speichern({ art: 'fakt', titel: 'Datenbankentscheidung', inhalt: 'Wir nehmen SQLite' });
  g.speichern({ art: 'fakt', titel: 'Müllabfuhr', inhalt: 'Dienstags' });
  assert.equal(g.suchen('Datenbank')[0].titel, 'Datenbankentscheidung');
  assert.equal(g.suchen('muell')[0].titel, 'Müllabfuhr');
  assert.equal(g.suchen('mull')[0].titel, 'Müllabfuhr');
  assert.equal(g.suchen('Müll')[0].titel, 'Müllabfuhr');
  assert.equal(g.suchen('Müll Raumschiff').length, 1, 'ODER als Rückfall');
  assert.ok(g.suchen('SQLite')[0].ausschnitt.includes('«'));
  assert.equal(ftsAbfrage('wie ist der Müll'), '"müll"*');
  assert.equal(ftsAbfrage('muell'), '("muell"* OR "mull"*)');
  assert.equal(ftsPhrase('eins'), null);
  assert.equal(ftsPhrase('Eins, zwei'), '"eins zwei"');
  g.schliessen();
});

test('Phrase nur ab 2 Wörtern', () => {
  const g = new Gedaechtnis(':memory:');
  g.speichern({ art: 'notiz', titel: 'N', inhalt: 'der rote Faden zieht sich durch' });
  g.speichern({ art: 'notiz', titel: 'M', inhalt: 'der Faden ist rot' });
  assert.equal(g.suchenPhrase('roter').length, 0);
  assert.equal(g.suchenPhrase('rote Faden').length, 1);
  g.schliessen();
});

test('Privater Inhalt ist in der DB nicht lesbar', () => {
  const k = randomBytes(32);
  const g = new Gedaechtnis(':memory:', { schluessel: k });
  const e = g.speichern({ art: 'fakt', titel: 'Geheim', inhalt: 'PIN 1234', vertraulich: 'privat' });
  assert.equal(e.inhalt, 'PIN 1234');
  assert.match(g.holenRoh(e.id).inhalt, /^enc:v1:/);
  assert.equal(g.suchen('Geheim').length, 0, 'Standard schließt Private aus');
  const p = g.suchen('Geheim', { maxVertraulich: 'privat' });
  assert.equal(p.length, 1);
  assert.equal(p[0].ausschnitt, '');
  assert.equal(g.aenderungenSeit(0).filter((a) => a.schluessel === e.id).length, 0, 'nie im Änderungsprotokoll');
  g.schliessen();
});

test('Falscher Schlüssel bricht keine Liste ab und überschreibt das Chiffrat nicht', () => {
  const t = tempHome();
  try {
    const pfad = join(t.home, 'm.db');
    const g1 = new Gedaechtnis(pfad, { schluessel: randomBytes(32) });
    const e = g1.speichern({ art: 'fakt', titel: 'Geheim', inhalt: 'PIN', vertraulich: 'privat' });
    const chiffrat = g1.holenRoh(e.id).inhalt;
    g1.schliessen();
    const g2 = new Gedaechtnis(pfad, { schluessel: randomBytes(32) });
    const liste = g2.neueste({ maxVertraulich: 'privat' });
    assert.equal(liste[0].inhalt, PLATZHALTER_FALSCH);
    g2.aktualisieren(e.id, { titel: 'Neu', inhalt: PLATZHALTER_FALSCH });
    assert.equal(g2.holenRoh(e.id).inhalt, chiffrat);
    assert.throws(() => g2.aktualisieren(e.id, { vertraulich: 'intern' }), SchluesselFehler);
    g2.schliessen();
    const g3 = new Gedaechtnis(pfad, { schluessel: null });
    assert.equal(g3.holen(e.id).inhalt, PLATZHALTER_FEHLT);
    assert.throws(() => g3.aktualisieren(e.id, { inhalt: 'neu' }), SchluesselFehler);
    g3.schliessen();
    assert.equal((statSync(pfad).mode & 0o777).toString(8), '600');
  } finally { t.aufraeumen(); }
});

test('Einstellungen, Sperren, Nutzung, hängende Aufgaben', () => {
  const g = new Gedaechtnis(':memory:');
  g.einstellungSetzen('favoriten', ['a']);
  assert.deepEqual(g.einstellung('favoriten'), ['a']);
  g.sperreSetzen('claude', new Date(Date.now() + 3600_000), 'Limit');
  assert.ok(g.sperre('claude'));
  g.sperreSetzen('codex', new Date(Date.now() - 1000), 'alt');
  assert.equal(g.sperre('codex'), null);
  g.nutzungProtokollieren({ agent: 'claude', erfolg: true, dauer_ms: 10 });
  assert.equal(g.nutzungSeit('claude', new Date(Date.now() - 60000).toISOString()), 1);
  const a = g.speichern({ art: 'aufgabe', titel: 'x', status: 'laeuft' });
  g.db.prepare('UPDATE eintraege SET geaendert_am = ? WHERE id = ?').run(new Date(Date.now() - 7 * 3600_000).toISOString(), a.id);
  const b = g.speichern({ art: 'aufgabe', titel: 'y', status: 'laeuft' });
  assert.equal(g.haengendeAufgabenBeenden(6), 1);
  assert.equal(g.holen(a.id).status, 'fehlgeschlagen');
  assert.equal(g.holen(b.id).status, 'laeuft');
  g.schliessen();
});

test('Transaktion rollt zurück, auch verschachtelt', () => {
  const g = new Gedaechtnis(':memory:');
  assert.throws(() => g.transaktion(() => { g.speichern({ art: 'fakt', titel: 'a' }); throw new Error('x'); }));
  assert.equal(g.statistik().eintraege, 0);
  g.transaktion(() => {
    g.speichern({ art: 'fakt', titel: 'b' });
    try { g.transaktion(() => { g.speichern({ art: 'fakt', titel: 'c' }); throw new Error('innen'); }); } catch { /* ok */ }
  });
  assert.equal(g.statistik().eintraege, 1);
  g.schliessen();
});
