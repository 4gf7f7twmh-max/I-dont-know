import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { Gedaechtnis } from '../src/gedaechtnis/store.js';
import { Notizen } from '../src/wissen/notizen.js';
import { Canvasse, pruefeCanvas } from '../src/wissen/canvas.js';
import { Basen } from '../src/wissen/basen.js';
import { werte, filterPasst } from '../src/wissen/ausdruck.js';
import { formatiere, kalenderwoche, fuelleVorlage } from '../src/wissen/datum.js';
import { Organisation } from '../src/wissen/organisation.js';
import { Anhaenge } from '../src/wissen/anhaenge.js';
import { notizGraph, notizNachbarn } from '../src/wissen/graph.js';
import { Wissenspflege } from '../src/wissen/pflege.js';
import { diff3, vereinige } from '../src/wissen/zusammenfuehren.js';
import { lohntExtraktion, istVerankert } from '../src/wissen/extraktion.js';
import { tempHome } from './hilfen/temp.js';

function aufbau() {
  const t = tempHome();
  const g = new Gedaechtnis(join(t.home, 'm.db'), { schluessel: randomBytes(32) });
  const vault = join(t.home, 'vault');
  const n = new Notizen(g, { ordner: vault });
  return { t, g, n, vault, ende: () => { g.schliessen(); t.aufraeumen(); } };
}

test('Canvas: anlegen, ergänzen, Versionen, wiederherstellen, umbenennen, löschen', () => {
  const { g, n, vault, ende } = aufbau();
  try {
    const c = new Canvasse(g, n);
    c.anlegen('Plan', { nodes: [{ id: 'a', type: 'text', text: 'Start', x: 0, y: 0 }], edges: [] });
    assert.ok(existsSync(join(vault, 'Plan.canvas')));
    assert.throws(() => c.anlegen('Plan'), /gibt es schon/);
    c.ergaenzen('Plan', { nodes: [{ id: 'b', type: 'text', text: 'Weiter' }], edges: [{ fromNode: 'a', toNode: 'b' }] }, { herkunft: 'ki', grund: 'test' });
    const { daten } = c.lesen('Plan');
    assert.equal(daten.nodes.length, 2);
    assert.ok(daten.nodes[1].x > 0);
    const versionen = c.versionen.liste('Plan.canvas');
    assert.ok(versionen.length >= 1);
    const erste = versionen.at(-1);
    c.wiederherstellen('Plan', erste.id);
    assert.equal(c.lesen('Plan').daten.nodes.length, 1);
    c.umbenennen('Plan', 'Ordner/Plan2');
    assert.deepEqual(c.liste().map((x) => x.pfad), ['Ordner/Plan2.canvas']);
    assert.ok(c.versionen.liste('Ordner/Plan2.canvas').length >= 1);
    assert.equal(c.loeschen('Ordner/Plan2'), true);
    assert.equal(c.liste().length, 0);
    assert.throws(() => pruefeCanvas({ nodes: [{ id: 'x', type: 'text' }], edges: [{ fromNode: 'x', toNode: 'y' }] }), /fehlenden Knoten/);
    assert.throws(() => pruefeCanvas({ nodes: [{ type: 'blob' }] }), /Knotentyp/);
  } finally { ende(); }
});

test('Ausdrücke: Rechnen, Vergleiche, Funktionen, Filter', () => {
  const ctx = { file: { name: 'A', path: 'x/A.md', tags: ['arbeit'], hasTag: undefined }, note: { preis: 4, status: 'offen' }, formula: {} };
  assert.equal(werte('note.preis * 2 + 1', ctx), 9);
  assert.equal(werte('note.status == "offen" && note.preis > 3', ctx), true);
  assert.equal(filterPasst({ and: ['note.preis >= 4', { not: ['note.status == "zu"'] }] }, ctx), true);
  assert.equal(filterPasst({ or: ['note.preis > 10', 'note.status == "zu"'] }, ctx), false);
  assert.equal(filterPasst(undefined, ctx), true);
});

test('Datum und Vorlagen', () => {
  const d = new Date(2026, 0, 5, 9, 7);
  assert.equal(formatiere(d, 'YYYY-MM-DD'), '2026-01-05');
  assert.equal(kalenderwoche(new Date(2026, 0, 1)), 1);
  assert.equal(fuelleVorlage('{{title}} am {{date}} um {{time}}', { titel: 'T', jetzt: d }), 'T am 2026-01-05 um 09:07');
});

test('Basen: Ansicht mit Filter, Formel und Sortierung', () => {
  const { g, n, ende } = aufbau();
  try {
    n.anlegen({ titel: 'Apfel', frontmatter: { preis: 3, typ: 'obst' }, koerper: 'x' });
    n.anlegen({ titel: 'Birne', frontmatter: { preis: 5, typ: 'obst' }, koerper: 'x' });
    n.anlegen({ titel: 'Brot', frontmatter: { preis: 2, typ: 'back' }, koerper: 'x' });
    const b = new Basen(g, n);
    b.anlegen('Obst', { filters: 'note.typ == "obst"', formulas: { doppelt: 'note.preis * 2' }, views: [{ type: 'table', name: 'Teuer zuerst', order: ['file.name', 'formula.doppelt'], sort: [{ property: 'formula.doppelt', direction: 'DESC' }] }] });
    const r = b.auswerten('Obst');
    assert.deepEqual(r.fehler, []);
    assert.deepEqual(r.zeilen.map((z) => z.werte['file.name']), ['Birne', 'Apfel']);
    assert.equal(r.zeilen[0].werte['formula.doppelt'], 10);
    assert.deepEqual(b.liste().map((x) => x.pfad), ['Obst.base']);
  } finally { ende(); }
});

test('Organisation: Tagesnotiz, Vorlage, Favoriten, Verlauf', () => {
  const { g, n, ende } = aufbau();
  try {
    const o = new Organisation(g, n);
    const t1 = o.tagesnotiz('2026-03-02');
    assert.equal(t1.neu, true);
    assert.equal(t1.pfad, 'Tagesnotizen/2026-03-02.md');
    assert.equal(o.tagesnotiz('2026-03-02').neu, false);
    const v = n.anlegen({ pfad: 'Vorlagen/Besprechung', text: '# {{title}}\n\nDatum: {{date}}\n' });
    assert.equal(o.vorlagen()[0].id, v.id);
    const neu = o.ausVorlage(v.id, { titel: 'Runde', jetzt: new Date(2026, 2, 3) });
    assert.match(n.lesen(neu.id).text, /# Runde\n\nDatum: 2026-03-03/);
    o.favoritSetzen(neu.id);
    assert.equal(o.favoriten()[0].titel, 'Runde');
    o.geoeffnet(v.id); o.geoeffnet(neu.id); o.geoeffnet(v.id);
    assert.deepEqual(o.verlauf().map((x) => x.id), [v.id, neu.id]);
  } finally { ende(); }
});

test('Anhänge: speichern ohne Überschreiben, Signatur, Lesen, Pfadschutz', () => {
  const { n, vault, ende } = aufbau();
  try {
    const a = new Anhaenge(n, { geheimnis: 'g1' });
    const p1 = a.speichern('bild.png', Buffer.from([1, 2, 3]));
    const p2 = a.speichern('bild.png', Buffer.from([4]));
    assert.equal(p1.pfad, 'Anhänge/bild.png');
    assert.equal(p2.pfad, 'Anhänge/bild 1.png');
    assert.equal(a.finde('bild.png'), 'Anhänge/bild.png');
    const s = a.signatur(p1.pfad);
    assert.equal(a.pruefeSignatur(p1.pfad, s), true);
    assert.equal(a.pruefeSignatur(p1.pfad, 'x'.repeat(32)), false);
    assert.equal(a.lesen(p1.pfad).mime, 'image/png');
    assert.throws(() => a.speichern('boese.exe', Buffer.from([1])), /nicht unterstützt/);
    assert.throws(() => a.lesen('../../etc/passwd'));
    mkdirSync(join(vault, '.obsidian'), { recursive: true });
    writeFileSync(join(vault, '.obsidian', 'app.json'), JSON.stringify({ attachmentFolderPath: 'Medien' }));
    assert.equal(a.ordner(), 'Medien');
  } finally { ende(); }
});

test('Graph: Notizen, Links, Platzhalter, Nachbarn', () => {
  const { g, n, ende } = aufbau();
  try {
    const a = n.anlegen({ titel: 'A', koerper: 'zu [[B]] und [[Fehlt]]' });
    const b = n.anlegen({ titel: 'B', koerper: 'zu [[C]]' });
    const c = n.anlegen({ titel: 'C', koerper: '' });
    const gr = notizGraph(g);
    const ids = gr.knoten.map((k) => k.id);
    for (const id of [a.id, b.id, c.id]) assert.ok(ids.includes(id));
    assert.ok(gr.knoten.some((k) => k.art === 'platzhalter'));
    assert.ok(gr.kanten.some((k) => k.von === a.id && k.zu === b.id));
    const nb1 = notizNachbarn(g, a.id, { tiefe: 1 }).knoten.map((k) => k.id);
    assert.ok(nb1.includes(b.id) && !nb1.includes(c.id));
    const nb2 = notizNachbarn(g, a.id, { tiefe: 2 }).knoten.map((k) => k.id);
    assert.ok(nb2.includes(c.id));
  } finally { ende(); }
});

test('diff3: getrennte Änderungen werden vereinigt, Konflikt wird erkannt', () => {
  const basis = 'a\nb\nc\nd\n';
  const r = diff3(basis, 'A\nb\nc\nd\n', 'a\nb\nc\nD\n');
  assert.equal(r.konflikt, false);
  assert.equal(r.text, 'A\nb\nc\nD\n');
  assert.equal(diff3(basis, 'X\nb\nc\nd\n', 'Y\nb\nc\nd\n').konflikt, true);
  assert.match(vereinige('Eins\n', 'Zwei\n'), /Eins[\s\S]*Zwei/);
});

test('Extraktion: kurze Antworten und Höflichkeit lohnen nicht, Verankerung prüft Wörter', () => {
  assert.equal(lohntExtraktion('Danke', 'Gern geschehen.'), false);
  const antwort = 'Die Rotationsachse des Teleskops wird mit einem Schrittmotor gesteuert, der über eine Spindel läuft und präzise justiert wird.';
  assert.equal(lohntExtraktion('Wie wird das Teleskop bewegt?', antwort), true);
  assert.equal(istVerankert({ titel: 'Teleskop-Steuerung', inhalt: 'Schrittmotor mit Spindel steuert die Rotationsachse.' }, 'Teleskop', antwort), true);
  assert.equal(istVerankert({ titel: 'Quantencomputer', inhalt: 'Supraleitende Qubits brauchen Kühlung.' }, 'Teleskop', antwort), false);
});

test('Wissenspflege: Antwort erzeugt Notiz in Myzel/ mit ki-verwandt statt [[Link]]', async () => {
  const { g, n, vault, ende } = aufbau();
  try {
    const vorhanden = n.anlegen({ titel: 'Schrittmotoren', koerper: 'Grundlagen zu Schrittmotoren und Spindeln.' });
    const antwort = 'Die Rotationsachse des Teleskops wird mit einem Schrittmotor gesteuert, der über eine Spindel läuft und präzise justiert wird.';
    const ki = {
      verfuegbar: async () => true,
      json: async () => ({ notizen: [
        { titel: 'Teleskop-Steuerung', inhalt: 'Ein Schrittmotor mit Spindel steuert die Rotationsachse des Teleskops.', tags: ['teleskop'], bezuege: ['Schrittmotoren'] },
        { titel: 'Erfunden', inhalt: 'Supraleitende Qubits brauchen flüssiges Helium.' },
      ] }),
    };
    const p = new Wissenspflege({ g, notizen: n, ki, konfig: { wissen: { automatik: 'einfach' } } });
    const bericht = await p.verarbeite({ aufgabe: { titel: 'Teleskop', inhalt: 'Wie wird das Teleskop bewegt?' }, text: antwort });
    assert.equal(bericht.neu.length, 1);
    assert.equal(bericht.verworfen, 1);
    const datei = readFileSync(join(vault, 'Myzel', 'Teleskop-Steuerung.md'), 'utf8');
    assert.match(datei, /ki-verwandt:\n\s+- "\[\[Schrittmotoren\]\]"/);
    const koerper = datei.split(/^---$/m).slice(2).join('---');
    assert.doesNotMatch(koerper, /\[\[/);
    const k = g.verknuepfung(bericht.neu[0], vorhanden.id, 'verwandt');
    assert.ok(k);
    assert.equal(k.herkunft, 'ki');
    // privat und aus werden übersprungen
    assert.equal((await p.verarbeiteJetzt({ aufgabe: { vertraulich: 'privat', inhalt: 'x' }, text: antwort })).uebersprungen, 'privat');
    const p2 = new Wissenspflege({ g, notizen: n, ki, konfig: { wissen: { automatik: 'vorschlaege' } } });
    const b2 = await p2.verarbeiteJetzt({ aufgabe: { inhalt: 'Wie wird das Teleskop bewegt?' }, text: antwort });
    assert.equal(b2.vorschlaege, 1);
    assert.equal(p2.vorschlaege().length, 1);
  } finally { ende(); }
});
