import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { markdownZuHtml, gliederung } from '../src/web/markdown-ansicht.js';
import { sucheInListe, markiere } from '../src/web/palette-logik.js';
import { kosmosLayout, gruppenAlsCluster, louvain } from '../src/web/graph-logik.js';
import { universumLagen, sichtbareElemente, zoomStufe, ZOOM_GRENZEN, MAX_EINZELN, mische } from '../src/web/universum-logik.js';
import { tafelOeffnen, tafelSchliessen, tafelLayout, MAX_KARTEN } from '../src/web/tafel-logik.js';
import { baueOberflaeche, PLATZHALTER } from '../src/web/oberflaeche.js';
import { baueNetz } from '../src/web/netz.js';
import { starteMyzel } from '../src/app.js';
import { tempHome } from './hilfen/temp.js';

const datei = (n) => readFileSync(new URL(`../src/web/${n}`, import.meta.url), 'utf8');

test('Markdown-Ansicht: Wikilinks, Callouts, Aufgaben, keine javascript:-Links, Text maskiert', () => {
  const html = markdownZuHtml('# Titel\n\n[[Ziel|Anzeige]] und [x](javascript:alert(1)) <script>x</script>\n\n> [!warning] Achtung\n> Text\n\n- [x] fertig\n- [ ] offen', { linkVorhanden: () => false });
  assert.match(html, /class="wikilink[^"]*platzhalter/);
  assert.match(html, /Anzeige/);
  assert.doesNotMatch(html, /javascript:/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /callout-warning/);
  assert.match(html, /erledigt/);
  assert.deepEqual(gliederung('# A\ntext\n## B\n```\n# kein\n```').map((g) => g.text), ['A', 'B']);
});

test('Palette: bester Treffer zuerst, Markierung maskiert', () => {
  const liste = [{ titel: 'Projektplan' }, { titel: 'Plan B' }, { titel: 'Einkauf' }];
  assert.equal(sucheInListe('plan', liste)[0].titel, 'Plan B');
  assert.equal(sucheInListe('xyz', liste).length, 0);
  assert.doesNotMatch(markiere('a', '<a>'), /<a>/);
});

test('Graph-Layout deterministisch, Gruppen aus Hierarchie, Louvain nur als Notbehelf', () => {
  const knoten = Array.from({ length: 30 }, (_, i) => ({ id: `n${i}`, titel: `N${i}`, art: 'notiz', grad: 1 }));
  const kanten = knoten.slice(1).map((k, i) => ({ von: `n${i}`, zu: k.id }));
  const a = kosmosLayout(knoten, kanten), b = kosmosLayout(knoten, kanten);
  assert.deepEqual([...a.lage], [...b.lage]);
  const gruppen = { themen: [{ id: 't1', name: 'Eins' }], bereiche: [] };
  const c = gruppenAlsCluster(gruppen, knoten.map((k) => ({ ...k, thema: 't1' })));
  assert.equal(c.get('n3').name, 'Eins');
  assert.equal(gruppenAlsCluster(null, knoten), null);
  assert.ok(louvain(knoten, kanten).size > 0);
});

test('Universum: Zoomstufen, deterministische Lagen, Obergrenze, Übergang', () => {
  assert.equal(zoomStufe(ZOOM_GRENZEN.mittel - 0.01), 'weit');
  assert.equal(zoomStufe(ZOOM_GRENZEN.mittel), 'mittel');
  assert.equal(zoomStufe(ZOOM_GRENZEN.nah), 'nah');
  const netz = {
    knoten: Array.from({ length: MAX_EINZELN + 50 }, (_, i) => ({ id: `e${i}`, titel: `E${i}`, art: 'fakt', thema: i % 2 ? 't1' : 't2', bereich: 'b1' })),
    faeden: [{ von: 'e0', zu: 'e1' }],
    gruppen: { bereiche: [{ id: 'b1', name: 'B', anzahl: 10 }], themen: [{ id: 't1', name: 'T1', eltern: 'b1', anzahl: 5 }, { id: 't2', name: 'T2', eltern: 'b1', anzahl: 5 }] },
  };
  const l1 = universumLagen(netz), l2 = universumLagen(netz);
  assert.deepEqual(l1.eintraege.get('e7'), l2.eintraege.get('e7'));
  assert.equal(sichtbareElemente(netz, l1, 'weit').punkte.length, 1);
  assert.equal(sichtbareElemente(netz, l1, 'mittel').punkte.length, 2);
  assert.equal(sichtbareElemente(netz, l1, 'nah').punkte.length, MAX_EINZELN);
  assert.deepEqual(mische({ x: 0, y: 0, skala: 1 }, { x: 10, y: 0, skala: 4 }, 1), { x: 10, y: 0, skala: 4 });
});

test('Tafel: höchstens vier Karten, Schließen, Layout passt in die Breite', () => {
  let s = [];
  for (const id of ['a', 'b', 'c', 'd', 'e']) s = tafelOeffnen(s, id);
  assert.equal(s.length, MAX_KARTEN);
  assert.ok(!s.includes('a'));
  s = tafelSchliessen(s, 'e');
  assert.equal(s.length, MAX_KARTEN - 1);
  for (const k of tafelLayout(s, 900)) assert.ok(k.x >= 0 && k.x + k.breite <= 900 + 1);
});

test('Visualisierungen schreiben nicht: keine Schreibaufrufe, kein fetch in den Visualisierungsmodulen', () => {
  for (const n of ['graph-logik.js', 'universum-logik.js', 'universum-gl.js', 'tafel-logik.js', 'netz.js']) {
    const t = datei(n);
    assert.doesNotMatch(t, /\bfetch\s*\(/, n);
    assert.doesNotMatch(t, /['"](POST|PUT|DELETE|PATCH)['"]/, n);
    assert.doesNotMatch(t, /\.(speichern|aktualisieren|loeschen|verknuepfen|einstellungSetzen)\s*\(/, n);
    assert.doesNotMatch(t, /\b(INSERT|UPDATE|DELETE)\s/i, n);
  }
  // In der Oberfläche rufen die Abschnitte Netz und Graph nur GET-Routen auf (Ausnahme: Hierarchie neu ableiten auf Knopfdruck).
  const html = datei('oberflaeche.html');
  const netzTeil = html.slice(html.indexOf('// ---------- Netz'), html.indexOf('// ---------- Fragen'));
  const graphTeil = html.slice(html.indexOf('// ---------- Graph'), html.indexOf('// ---------- Canvas'));
  for (const [name, teil] of [['netz', netzTeil], ['graph', graphTeil]]) {
    const schreibend = [...teil.matchAll(/api\(([^)]*?)methode: '(POST|PUT|DELETE)'/g)].map((m) => m[1]);
    assert.ok(schreibend.every((x) => x.includes('/api/hierarchie')), `${name}: ${schreibend}`);
  }
});

test('Netz-Gruppen sind die gespeicherte Hierarchie, Abfrage ändert die Datenbank nicht', async () => {
  const t = tempHome();
  const ohneKi = { verfuegbar: async () => false, modelle: async () => [], erzeugen: async () => { throw new Error('aus'); }, einbetten: async () => { throw new Error('aus'); } };
  const m = await starteMyzel({ env: { MYZEL_HOME: t.home }, werkzeuge: { ollamaClient: ohneKi } });
  try {
    for (let i = 0; i < 20; i++) m.gedaechtnis.speichern({ art: 'fakt', titel: `${i % 2 ? 'Kochen' : 'Rechnen'} ${i}`, inhalt: i % 2 ? 'Nudeln Tomaten Sauce kochen' : 'Integral Ableitung Gleichung rechnen', quelle: 'test' });
    await m.hierarchie.aktualisieren({ erzwingen: true });
    const gespeichert = m.hierarchie.gruppen();
    const zaehle = () => m.gedaechtnis.db.prepare('SELECT (SELECT count(*) FROM eintraege) + (SELECT count(*) FROM verknuepfungen) + (SELECT count(*) FROM einstellungen) AS n').get().n;
    const vorher = zaehle();
    const netz = baueNetz(m.gedaechtnis, { hierarchie: m.hierarchie });
    assert.equal(zaehle(), vorher);
    assert.deepEqual(netz.gruppen.bereiche.map((b) => b.id), gespeichert.bereiche.map((b) => b.id));
    assert.deepEqual(netz.gruppen.themen.map((x) => x.id), gespeichert.themen.map((x) => x.id));
    for (const k of netz.knoten) if (gespeichert.zuordnung[k.id]) assert.equal(k.thema, gespeichert.zuordnung[k.id].thema);
  } finally { await m.schliessen(); t.aufraeumen(); }
});

test('Oberfläche: alle Platzhalter ersetzt, Schlüssel eingesetzt, kein export im Skript', () => {
  const html = baueOberflaeche({ schluessel: 'abc123' });
  for (const p of Object.keys(PLATZHALTER)) assert.ok(!html.includes(p), p);
  assert.ok(!html.includes('__MYZEL_SCHLUESSEL__'));
  assert.match(html, /const SCHLUESSEL = 'abc123'/);
  assert.doesNotMatch(html, /^export /m);
  for (const taste of ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',']) assert.match(html, new RegExp(`data-taste="${taste === ',' ? ',' : taste}"`));
});
