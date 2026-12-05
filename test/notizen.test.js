import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, readFileSync, existsSync, renameSync, symlinkSync, mkdirSync, unlinkSync, utimesSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { Gedaechtnis } from '../src/gedaechtnis/store.js';
import { Notizen, KonfliktFehler, PfadFehler } from '../src/wissen/notizen.js';
import { tempHome } from './hilfen/temp.js';

function aufbau() {
  const t = tempHome();
  const g = new Gedaechtnis(join(t.home, 'm.db'), { schluessel: randomBytes(32) });
  const n = new Notizen(g, { ordner: join(t.home, 'vault') });
  return { t, g, n, ende: () => { g.schliessen(); t.aufraeumen(); } };
}

test('anlegen schreibt Datei mit myzel-id, Eintrag, Version und Links', () => {
  const { g, n, t, ende } = aufbau();
  try {
    const a = n.anlegen({ titel: 'Projekt X', koerper: 'Über das Projekt. #arbeit' });
    const datei = readFileSync(join(t.home, 'vault', 'Projekt X.md'), 'utf8');
    assert.match(datei, new RegExp(`myzel-id: ${a.id}`));
    const b = n.anlegen({ titel: 'Notiz B', koerper: 'Siehe [[Projekt X]] und [[Fehlt]].' });
    assert.equal(g.holen(b.id).art, 'notiz');
    assert.deepEqual(g.holen(a.id).tags, ['arbeit']);
    assert.ok(g.verknuepfung(b.id, a.id, 'verlinkt'));
    assert.equal(g.verknuepfung(b.id, a.id, 'verlinkt').grund, 'aus-text');
    assert.deepEqual(n.backlinks(a.id).map((x) => x.id), [b.id]);
    assert.equal(n.platzhalter()[0].name, 'Fehlt');
    // Fehlt wird angelegt → Link löst sich auf
    const f = n.anlegen({ titel: 'Fehlt', koerper: '' });
    assert.ok(g.verknuepfung(b.id, f.id, 'verlinkt'));
    assert.equal(n.platzhalter().length, 0);
    assert.equal(n.versionen(a.id).length, 1);
  } finally { ende(); }
});

test('Speichern auf alter Revision → KonfliktFehler; Versionen zählen hoch', () => {
  const { n, ende } = aufbau();
  try {
    const a = n.anlegen({ titel: 'K', koerper: 'eins' });
    const b = n.speichern(a.id, a.text.replace('eins', 'zwei'), { basisRev: a.rev });
    assert.equal(b.version, 2);
    assert.throws(() => n.speichern(a.id, a.text.replace('eins', 'drei'), { basisRev: a.rev }), KonfliktFehler);
    assert.match(n.lesen(a.id).text, /zwei/);
    const c = n.ergaenzen(a.id, 'Nachtrag', { ueberschrift: 'Mehr' });
    assert.match(c.text, /## Mehr\n\nNachtrag/);
  } finally { ende(); }
});

test('Datei extern geändert → nach Abgleich in DB; neue Datei bekommt myzel-id', () => {
  const { g, n, t, ende } = aufbau();
  try {
    const a = n.anlegen({ titel: 'Extern', koerper: 'alt' });
    const pfad = join(t.home, 'vault', 'Extern.md');
    writeFileSync(pfad, readFileSync(pfad, 'utf8').replace('alt', 'Leuchtturmwärter'));
    const zukunft = new Date(Date.now() + 5000);
    utimesSync(pfad, zukunft, zukunft);
    writeFileSync(join(t.home, 'vault', 'Neu von außen.md'), 'Hallo [[Extern]]');
    const s = n.abgleichen();
    assert.equal(s.geaendert, 1);
    assert.equal(s.neu, 1);
    assert.equal(g.suchen('Leuchtturmwärter')[0].id, a.id);
    assert.equal(n.versionen(a.id)[0].herkunft, 'datei');
    assert.match(readFileSync(join(t.home, 'vault', 'Neu von außen.md'), 'utf8'), /myzel-id: e_/);
    assert.equal(n.backlinks(a.id).length, 1);
    assert.deepEqual(n.abgleichen(), { neu: 0, geaendert: 0, umbenannt: 0, geloescht: 0, fehler: [] });
  } finally { ende(); }
});

test('Umbenennen (auch von außen) behält myzel-id; Löschen in den Papierkorb', () => {
  const { g, n, t, ende } = aufbau();
  try {
    const a = n.anlegen({ titel: 'Alt', koerper: 'x' });
    const b = n.anlegen({ titel: 'Verweis', koerper: 'auf [[Alt]]' });
    const r = n.umbenennen(a.id, 'Ordner/Neu');
    assert.equal(r.id, a.id);
    assert.equal(r.pfad, 'Ordner/Neu.md');
    assert.match(n.lesen(b.id).text, /\[\[Neu\]\]/);
    assert.ok(g.verknuepfung(b.id, a.id, 'verlinkt'));
    // von außen
    renameSync(join(t.home, 'vault', 'Ordner', 'Neu.md'), join(t.home, 'vault', 'Finder.md'));
    const s = n.abgleichen();
    assert.equal(s.umbenannt, 1);
    assert.equal(n.lesen(a.id).pfad, 'Finder.md');
    assert.equal(g.holen(a.id).titel, 'Finder');
    n.loeschen(a.id);
    assert.equal(g.holen(a.id), null);
    assert.ok(existsSync(join(t.home, 'vault', '.trash', 'Finder.md')));
    assert.ok(n.versionen(a.id).length >= 1, 'Versionen bleiben');
    const w = n.wiederherstellen('Finder.md');
    assert.equal(w.id, a.id);
    // von außen gelöscht
    unlinkSync(join(t.home, 'vault', 'Finder.md'));
    assert.equal(n.abgleichen().geloescht, 1);
  } finally { ende(); }
});

test('Pfadschutz: .., versteckte Ordner, Symlink nach außen', () => {
  const { n, t, ende } = aufbau();
  try {
    assert.throws(() => n.sichererPfad('../x'), PfadFehler);
    assert.throws(() => n.sichererPfad('.obsidian/x'), PfadFehler);
    assert.throws(() => n.sichererPfad('a/.git/x'), PfadFehler);
    mkdirSync(join(t.home, 'draussen'));
    symlinkSync(join(t.home, 'draussen'), join(t.home, 'vault', 'link'));
    assert.throws(() => n.sichererPfad('link/x'), PfadFehler);
    assert.throws(() => n.anlegen({ pfad: 'link/boese', koerper: 'x' }), PfadFehler);
    assert.equal(n.sichererPfad('a/b').rel, 'a/b.md');
  } finally { ende(); }
});

test('Entitätsnotiz: Beziehungszeile ergibt verwandt mit memory-Grund; Property-Links typisiert; ki-verwandt als Vorschlag', () => {
  const { g, n, ende } = aufbau();
  try {
    const x = n.anlegen({ titel: 'X', koerper: '' });
    const p = n.anlegen({ titel: 'Anna', ordner: 'Entitäten', frontmatter: { entitaet: 'person', autor: '[[X]]', 'ki-verwandt': ['[[X]]'] }, koerper: '## Beziehungen\n\n- arbeitet_bei [[X]] (ab 2025-01)\n- kennt [[X]]\n' });
    const k = g.verknuepfung(p.id, x.id, 'verwandt');
    assert.ok(k);
    assert.match(k.grund, /^(memory:arbeitet_bei\|kennt|property:autor)$/);
    assert.equal(g.holen(p.id).metadaten.entitaet.typ, 'person');
    const nur = n.anlegen({ titel: 'Bob', koerper: '## Beziehungen\n\n- arbeitet_bei [[X]] (ab 2025-01)\n' });
    const kb = g.verknuepfung(nur.id, x.id, 'verwandt');
    assert.equal(kb.grund, 'memory:arbeitet_bei');
    assert.equal(kb.gueltig_ab, '2025-01');
    const ki = n.anlegen({ titel: 'KI', frontmatter: { 'ki-verwandt': ['[[X]]'] }, koerper: 'Text' });
    const kk = g.verknuepfung(ki.id, x.id, 'verwandt');
    assert.equal(kk.herkunft, 'ki');
    assert.equal(kk.status, 'vorschlag');
    assert.doesNotMatch(n.lesen(ki.id).koerper, /\[\[/);
  } finally { ende(); }
});

test('Private Notiz: DB-Inhalt und Versionen verschlüsselt', () => {
  const { g, n, ende } = aufbau();
  try {
    const a = n.anlegen({ titel: 'Tagebuch', koerper: 'sehr geheim', vertraulich: 'privat' });
    assert.match(g.holenRoh(a.id).inhalt, /^enc:v1:/);
    const v = g.db.prepare('SELECT text FROM versionen WHERE eintrag_id = ?').get(a.id);
    assert.match(v.text, /^enc:v1:/);
    assert.match(n.lesen(a.id).text, /sehr geheim/);
    assert.equal(g.aenderungenSeit(0).filter((x) => x.schluessel === a.id).length, 0);
  } finally { ende(); }
});
