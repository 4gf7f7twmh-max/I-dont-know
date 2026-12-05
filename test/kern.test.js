import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Gedaechtnis } from '../src/gedaechtnis/store.js';
import { VektorSuche } from '../src/gedaechtnis/vektoren.js';
import { Orchestrator, bauePrompt, quellenListe, MAX_KONTEXT_ZEICHEN } from '../src/kern/orchestrator.js';
import { kategorie, waehleAgenten } from '../src/kern/router.js';
import { leseFreigabezeit, sperreBis, istLimit } from '../src/kern/limits.js';
import { AttrappeAdapter } from '../src/agenten/weitere-adapter.js';
import { standardKonfiguration } from '../src/konfiguration.js';

function attrappe(name, einst = {}) { return new AttrappeAdapter(name, { typ: 'attrappe', inAutomatik: true, ...einst }); }

test('Limits: Dauer, Uhrzeit, Zeitstempel, Standard 1 h, höchstens 8 Tage', () => {
  const jetzt = new Date('2026-12-05T10:00:00Z');
  assert.equal(leseFreigabezeit('Rate limit reached, try again in 3 hours', jetzt).toISOString(), '2026-12-05T13:00:00.000Z');
  assert.equal(leseFreigabezeit('Bitte warte 2 Stunden 30 Minuten', jetzt).toISOString(), '2026-12-05T12:30:00.000Z');
  assert.equal(leseFreigabezeit('resets at 2026-12-06T08:00:00Z', jetzt).toISOString(), '2026-12-06T08:00:00.000Z');
  const uhr = leseFreigabezeit('limit resets at 5pm', jetzt);
  assert.equal(uhr.getHours(), 17);
  assert.equal(sperreBis('usage limit', jetzt).getTime() - jetzt.getTime(), 3600_000);
  assert.equal(sperreBis('try again in 30 days', jetzt).getTime() - jetzt.getTime(), 8 * 86400_000);
  assert.ok(istLimit('429 Too Many Requests'));
  assert.equal(istLimit('Syntaxfehler'), false);
});

test('Router: Kategorien mit Umlauten', () => {
  assert.equal(kategorie('Schreib mir eine E-Mail an den Vermieter').kategorie, 'text');
  assert.equal(kategorie('Warum lohnt sich eine Wärmepumpe? Vorteile und Nachteile').kategorie, 'analyse');
  assert.equal(kategorie('Finde heraus, was ein Flug nach Rom kostet').kategorie, 'recherche');
  assert.equal(kategorie('Fix den Bug in meiner Python-Funktion').kategorie, 'code');
  assert.equal(kategorie('Hallo').kategorie, 'allgemein');
  assert.equal(kategorie('x', { privat: true }).kategorie, 'privat');
});

test('Router verteilt allgemeine Fragen auf wenig genutzte Agenten; privat nur lokal', async () => {
  const g = new Gedaechtnis(':memory:');
  const adapter = new Map([
    ['a', attrappe('a', { staerken: ['code', 'allgemein'] })],
    ['b', attrappe('b', { staerken: ['recherche', 'allgemein'] })],
    ['lokal', Object.assign(attrappe('lokal', { staerken: ['lokal'] }), { lokal: true })],
  ]);
  let r = await waehleAgenten({ adapter, g }, { aufgabe: 'Hallo' });
  assert.deepEqual(r.map((x) => x.name), ['a', 'b', 'lokal']);
  g.nutzungProtokollieren({ agent: 'a', erfolg: true });
  r = await waehleAgenten({ adapter, g }, { aufgabe: 'Hallo' });
  assert.deepEqual(r.map((x) => x.name), ['b', 'a', 'lokal']);
  r = await waehleAgenten({ adapter, g }, { aufgabe: 'Geheim', privat: true });
  assert.deepEqual(r.map((x) => x.name), ['lokal']);
  g.sperreSetzen('b', new Date(Date.now() + 3600_000), 'Limit');
  r = await waehleAgenten({ adapter, g }, { aufgabe: 'Hallo' });
  assert.ok(!r.some((x) => x.name === 'b'));
  g.schliessen();
});

test('Prompt: Aufbau, Budget, genannte Quellen', () => {
  const vw = [{ id: 'e_1', art: 'fakt', titel: 'Brockenhöhe', inhalt: '1141 m', quelle: 'mensch', geaendert_am: '2026-01-01T00:00:00Z' }];
  const p = bauePrompt({ agent: 'claude', aufgabe: 'Wie hoch?', vorwissen: vw, rolle: { anweisung: 'Sei knapp.' } });
  assert.match(p, /^Du bist "claude", ein Teil von Myzel/);
  assert.match(p, /## Deine Rolle\n\nSei knapp\./);
  assert.match(p, /### \[fakt\] Brockenhöhe \(e_1, von mensch, 2026-01-01\)/);
  assert.ok(p.trim().endsWith('## Aufgabe\n\nWie hoch?'));
  const viel = Array.from({ length: 30 }, (_, i) => ({ ...vw[0], id: `e_${i}`, inhalt: 'x'.repeat(3000) }));
  assert.ok(bauePrompt({ agent: 'a', aufgabe: 'q', vorwissen: viel }).length < MAX_KONTEXT_ZEICHEN + 2000);
  assert.deepEqual(quellenListe(vw, 'Laut Brockenhöhe …').map((q) => q.genannt), [true]);
});

test('Orchestrator mit Attrappe: Ergebnis beantwortet Aufgabe; Wiederholung aus dem Gedächtnis', async () => {
  const g = new Gedaechtnis(':memory:');
  const vs = new VektorSuche(g);
  const a = attrappe('attrappe', { antwort: 'Der Brocken ist 1141 m hoch.' });
  const nach = [];
  const o = new Orchestrator({ g, vektor: vs, adapter: new Map([['attrappe', a]]), konfig: standardKonfiguration('/h'), nachAntwort: (r) => nach.push(r) });
  g.speichern({ art: 'fakt', titel: 'Brocken', inhalt: 'Höchster Berg im Harz' });
  await vs.aktualisieren();
  const r = await o.frage({ aufgabe: 'Wie hoch ist der Brocken?' });
  assert.equal(r.agent, 'attrappe');
  assert.equal(r.ergebnis.titel, 'Antwort von attrappe: Wie hoch ist der Brocken?');
  assert.ok(g.verknuepfung(r.ergebnis.id, r.aufgabe.id, 'beantwortet'));
  assert.equal(r.aufgabe.status, 'erledigt');
  assert.match(a.aufrufe[0].prompt, /Höchster Berg im Harz/);
  const r2 = await o.frage({ aufgabe: 'Wie hoch ist der Brocken' });
  assert.equal(r2.ausGedaechtnis, true);
  assert.equal(a.aufrufe.length, 1);
  const r3 = await o.frage({ aufgabe: 'Wie hoch ist der Brocken?', neu: true });
  assert.equal(r3.ausGedaechtnis, false);
  assert.equal(r3.aufgabe.id, r.aufgabe.id);
  await new Promise((res) => setTimeout(res, 10));
  assert.ok(nach.length >= 1);
  g.schliessen();
});

test('Fehler → Limit sperrt → nächster Agent', async () => {
  const g = new Gedaechtnis(':memory:');
  const kaputt = attrappe('kaputt', { fehler: 'Rate limit: try again in 3 hours' });
  const gut = attrappe('gut', { antwort: 'ok' });
  const o = new Orchestrator({ g, adapter: new Map([['kaputt', kaputt], ['gut', gut]]), konfig: {} });
  const r = await o.frage({ aufgabe: 'Eine Frage ohne Doppel' });
  assert.equal(r.agent, 'gut');
  const s = g.sperre('kaputt');
  assert.ok(s);
  const h = (Date.parse(s.bis) - Date.now()) / 3600_000;
  assert.ok(h > 2.9 && h <= 3.01, String(h));
  assert.equal(r.versuche[0].limit, true);
  g.schliessen();
});
