import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { Gedaechtnis } from '../src/gedaechtnis/store.js';
import { Notizen } from '../src/wissen/notizen.js';
import { Canvasse } from '../src/wissen/canvas.js';
import { Notizpflege } from '../src/wissen/notizpflege.js';
import { tempHome } from './hilfen/temp.js';

function aufbau() {
  const t = tempHome();
  const g = new Gedaechtnis(join(t.home, 'm.db'), { schluessel: randomBytes(32) });
  const vault = join(t.home, 'vault');
  const n = new Notizen(g, { ordner: vault });
  const canvasse = new Canvasse(g, n);
  const p = new Notizpflege({ g, notizen: n, vektor: null, canvasse, hierarchie: null, ki: null });
  return { t, g, n, p, vault, canvasse, ende: () => { g.schliessen(); t.aufraeumen(); } };
}

test('Bezug vorschlagen, annehmen (ki-verwandt), rückgängig machen', () => {
  const { g, n, p, ende } = aufbau();
  try {
    const a = n.anlegen({ titel: 'Sauerteig ansetzen', koerper: 'Roggenmehl und Wasser mischen, Anstellgut täglich füttern, Gärung bei Wärme beobachten.' });
    const b = n.anlegen({ titel: 'Sauerteigbrot backen', koerper: 'Anstellgut mit Roggenmehl und Wasser zum Teig verarbeiten, Gärung abwarten, dann backen.' });
    n.anlegen({ titel: 'Steuererklärung', koerper: 'Belege sammeln, Formulare ausfüllen, Frist im Juli beachten.' });
    const neu = p.bezuegeVorschlagen({ schwelle: 0.2 });
    assert.equal(neu.length, 1);
    assert.deepEqual([neu[0].a_id, neu[0].b_id].sort(), [a.id, b.id].sort());
    assert.equal(p.offeneBezuege().length, 1);
    const r = p.bezugEntscheiden(a.id, b.id, 'angenommen');
    const x = r.a;
    const text = n.lesen(x).text;
    assert.match(text, /ki-verwandt:/);
    assert.doesNotMatch(text.split(/^---$/m).slice(2).join(''), /\[\[/);
    assert.equal(g.verknuepfung(r.a, r.b, 'verwandt').status, 'aktiv');
    assert.equal(p.offeneBezuege().length, 0);
    const lauf = p.rueckgaengig(r.lauf);
    assert.equal(lauf.status, 'rueckgaengig');
    assert.doesNotMatch(n.lesen(x).text, /ki-verwandt/);
    assert.equal(p.offeneBezuege().length, 1);
    assert.throws(() => p.rueckgaengig(r.lauf), /schon/);
  } finally { ende(); }
});

test('Duplikate zusammenführen: ältere bleibt, Alias, Papierkorb, rückgängig', () => {
  const { g, n, p, vault, ende } = aufbau();
  try {
    const alt = n.anlegen({ titel: 'Router Einstellungen', koerper: 'WLAN-Kanal 6, WPA3 aktivieren, Firmware monatlich prüfen.' });
    const c = n.anlegen({ titel: 'Verweis', koerper: 'siehe [[Router Konfiguration]]' });
    const jung = n.anlegen({ titel: 'Router Konfiguration', koerper: 'WLAN-Kanal 6, WPA3 aktivieren, Firmware monatlich prüfen. Gastnetz trennen.' });
    g.db.prepare('UPDATE eintraege SET erstellt_am = ? WHERE id = ?').run('2020-01-01T00:00:00.000Z', alt.id);
    const funde = p.duplikateFinden({ schwelle: 0.6 });
    assert.equal(funde.length, 1);
    const v = p.duplikateVorschau(alt.id, jung.id);
    assert.equal(v.bleibt.id, alt.id);
    const r = p.duplikateZusammenfuehren(alt.id, jung.id);
    const text = n.lesen(alt.id).text;
    assert.match(text, /aliases:\n\s+- Router Konfiguration/);
    assert.match(text, /Gastnetz trennen/);
    assert.ok(!existsSync(join(vault, 'Router Konfiguration.md')));
    assert.ok(existsSync(join(vault, '.trash', 'Router Konfiguration.md')));
    // der Link über den Alias zeigt auf die bleibende Notiz
    assert.ok(g.verknuepfung(c.id, alt.id, 'verlinkt'));
    const u = p.rueckgaengig(r.lauf);
    assert.deepEqual(u.fehler, []);
    assert.ok(existsSync(join(vault, 'Router Konfiguration.md')));
    assert.equal(n.lesen(jung.id).titel, 'Router Konfiguration');
    assert.doesNotMatch(n.lesen(alt.id).text, /Gastnetz/);
  } finally { ende(); }
});

test('Regeln: Probelauf ändert nichts, Ausführen und rückgängig', () => {
  const { n, p, vault, ende } = aufbau();
  try {
    const a = n.anlegen({ pfad: 'Eingang/Idee', koerper: 'eine Idee #roh' });
    p.regelnSetzen([{ name: 'Eingang sortieren', wenn: { ordner: 'Eingang' }, dann: { tagHinzu: 'idee', tagEntfernen: 'roh', verschiebeNach: 'Ideen' } }]);
    const plan = p.probelauf();
    assert.deepEqual(plan.map((s) => s.aktion), ['tagHinzu', 'tagEntfernen', 'verschieben']);
    assert.ok(existsSync(join(vault, 'Eingang', 'Idee.md')));
    const r = p.ausfuehren();
    assert.deepEqual(r.fehler, []);
    const nachher = n.lesen(a.id);
    assert.equal(nachher.pfad, 'Ideen/Idee.md');
    assert.match(nachher.text, /- idee/);
    assert.doesNotMatch(nachher.text, /#roh/);
    p.rueckgaengig(r.lauf);
    const zurueck = n.lesen(a.id);
    assert.equal(zurueck.pfad, 'Eingang/Idee.md');
    assert.match(readFileSync(join(vault, 'Eingang', 'Idee.md'), 'utf8'), /#roh/);
    assert.throws(() => p.regelnSetzen([{ name: 'x' }]), /wenn/);
  } finally { ende(); }
});

test('KI-Canvas ordnet passende Notizen an und lässt sich rückgängig machen', async () => {
  const { n, p, canvasse, ende } = aufbau();
  try {
    const a = n.anlegen({ titel: 'Kompost anlegen', koerper: 'Kompost aus Gartenabfällen schichten. Siehe [[Kompost wenden]].' });
    n.anlegen({ titel: 'Kompost wenden', koerper: 'Kompost alle vier Wochen wenden.' });
    n.anlegen({ titel: 'Steuer', koerper: 'Belege.' });
    const r = await p.canvasErzeugenKi({ thema: 'Kompost' });
    const { daten } = canvasse.lesen(r.pfad);
    const dateien = daten.nodes.filter((k) => k.type === 'file').map((k) => k.file);
    assert.ok(dateien.includes('Kompost anlegen.md') && dateien.includes('Kompost wenden.md'));
    assert.ok(!dateien.includes('Steuer.md'));
    assert.equal(daten.edges.length, 1);
    assert.ok(a.id);
    p.rueckgaengig(r.lauf);
    assert.equal(canvasse.liste().length, 0);
    assert.equal(p.laeufeListe()[0].status, 'rueckgaengig');
  } finally { ende(); }
});
