import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { Gedaechtnis } from '../src/gedaechtnis/store.js';
import { Notizen } from '../src/wissen/notizen.js';
import { Sicherung } from '../src/sicherheit/sicherung.js';
import { vollsicherungErstellen, vollsicherungen, vollsicherungVormerken, vorgemerktWiederherstellen, vollsicherungFaellig } from '../src/sicherheit/vollsicherung.js';
import { tempHome } from './hilfen/temp.js';

function aufbau() {
  const t = tempHome();
  const schluessel = randomBytes(32);
  const datenbank = join(t.home, 'myzel.db');
  const vault = join(t.home, 'vault');
  const g = new Gedaechtnis(datenbank, { schluessel });
  const konfig = { home: t.home, datenbank, vault: { ordner: vault } };
  return { t, g, schluessel, datenbank, vault, konfig };
}

test('Sicherung: Kopie, Verschlüsselung mit Passwort, neueste 20 bleiben, vormerken und einspielen', () => {
  const { t, g, schluessel, datenbank, konfig } = aufbau();
  try {
    g.speichern({ art: 'fakt', titel: 'Vorher', inhalt: 'gesichert' });
    const s = new Sicherung({ g, konfig, env: {} });
    const a = s.erstellen();
    assert.equal(a.verschluesselt, false);
    assert.equal(readFileSync(a.pfad).subarray(0, 15).toString(), 'SQLite format 3');
    const b = s.erstellen({ passwort: 'geheim' });
    assert.equal(readFileSync(b.pfad).subarray(0, 8).toString(), 'MYZELBK1');
    for (let i = 0; i < 21; i++) writeFileSync(join(t.home, 'sicherungen', `myzel-0000-${String(i).padStart(2, '0')}.db`), 'x');
    s.aufraeumen();
    assert.equal(s.liste().length, 20);
    assert.ok(existsSync(b.pfad));
    s.vormerken(b.pfad);
    g.speichern({ art: 'fakt', titel: 'Nachher', inhalt: 'nicht gesichert' });
    g.schliessen();
    assert.throws(() => vorgemerktWiederherstellen({ home: t.home, datenbank, env: {} }), /MYZEL_PASSWORT/);
    const r = vorgemerktWiederherstellen({ home: t.home, datenbank, env: { MYZEL_PASSWORT: 'geheim' } });
    assert.equal(r.art, 'datei');
    assert.ok(existsSync(join(r.alter_stand, 'myzel.db')));
    const g2 = new Gedaechtnis(datenbank, { schluessel });
    assert.equal(g2.findeNachTitel('Vorher').length, 1);
    assert.equal(g2.findeNachTitel('Nachher').length, 0);
    g2.schliessen();
    assert.equal(vorgemerktWiederherstellen({ home: t.home, datenbank }), null);
  } finally { t.aufraeumen(); }
});

test('Export: JSON ohne Private, mit --mit-privat vollständig; Markdown-Ordner', () => {
  const { t, g, konfig } = aufbau();
  try {
    g.speichern({ art: 'fakt', titel: 'Offen', inhalt: 'a' });
    g.speichern({ art: 'fakt', titel: 'Geheim', inhalt: 'b', vertraulich: 'privat' });
    const s = new Sicherung({ g, konfig, env: {} });
    const ohne = JSON.parse(s.exportieren({ format: 'json' }).text);
    assert.deepEqual(ohne.eintraege.map((e) => e.titel), ['Offen']);
    const mit = JSON.parse(s.exportieren({ format: 'json', mitPrivat: true }).text);
    assert.equal(mit.eintraege.length, 2);
    assert.equal(mit.eintraege.find((e) => e.titel === 'Geheim').inhalt, 'b');
    const md = s.exportieren({ format: 'md', ziel: join(t.home, 'md') });
    assert.deepEqual(readdirSync(join(md.ziel, 'fakt')), ['Offen.md']);
    assert.throws(() => s.exportieren({ format: 'pdf' }), /Exportformat/);
    g.schliessen();
  } finally { t.aufraeumen(); }
});

test('Vollsicherung: DB + Vault + inhalt.json; vorgemerkt beim nächsten Start eingespielt', () => {
  const { t, g, schluessel, datenbank, vault } = aufbau();
  try {
    const n = new Notizen(g, { ordner: vault });
    n.anlegen({ titel: 'Alt', koerper: 'Stand der Sicherung' });
    assert.equal(vollsicherungFaellig(t.home), true);
    const v = vollsicherungErstellen({ g, home: t.home, vault });
    assert.equal(v.notizen, 1);
    assert.ok(existsSync(join(v.ordner, 'vault', 'Alt.md')));
    assert.equal(vollsicherungFaellig(t.home), false);
    assert.equal(vollsicherungen(t.home).length, 1);
    n.anlegen({ titel: 'Neu', koerper: 'danach' });
    vollsicherungVormerken(t.home, v.id);
    g.schliessen();
    const r = vorgemerktWiederherstellen({ home: t.home, datenbank, vault });
    assert.equal(r.art, 'voll');
    assert.ok(existsSync(join(r.alter_stand, 'vault', 'Neu.md')));
    assert.ok(!existsSync(join(vault, 'Neu.md')));
    const g2 = new Gedaechtnis(datenbank, { schluessel });
    const n2 = new Notizen(g2, { ordner: vault });
    n2.abgleichen();
    assert.deepEqual(n2.liste().map((x) => x.titel), ['Alt']);
    g2.schliessen();
  } finally { t.aufraeumen(); }
});
