import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, utimesSync, chmodSync } from 'node:fs';
import { join } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { Gedaechtnis } from '../src/gedaechtnis/store.js';
import { autoImport, zipEintraege, claudeCodeSitzung, projektAusOrdner } from '../src/import/automatisch.js';
import { tempHome } from './hilfen/temp.js';

// Kleiner ZIP-Schreiber für den Test (eine Datei je Eintrag, deflate).
function zip(dateien) {
  const lokal = [], zentral = [];
  let versatz = 0;
  for (const [name, inhalt] of Object.entries(dateien)) {
    const roh = Buffer.from(inhalt), gepackt = deflateRawSync(roh), n = Buffer.from(name);
    const k = Buffer.alloc(30); k.writeUInt32LE(0x04034b50, 0); k.writeUInt16LE(20, 4); k.writeUInt16LE(8, 8);
    k.writeUInt32LE(gepackt.length, 18); k.writeUInt32LE(roh.length, 22); k.writeUInt16LE(n.length, 26);
    const z = Buffer.alloc(46); z.writeUInt32LE(0x02014b50, 0); z.writeUInt16LE(20, 6); z.writeUInt16LE(8, 10);
    z.writeUInt32LE(gepackt.length, 20); z.writeUInt32LE(roh.length, 24); z.writeUInt16LE(n.length, 28); z.writeUInt32LE(versatz, 42);
    lokal.push(k, n, gepackt); zentral.push(z, n);
    versatz += 30 + n.length + gepackt.length;
  }
  const cd = Buffer.concat(zentral);
  const e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(zentral.length / 2, 8); e.writeUInt16LE(zentral.length / 2, 10);
  e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(versatz, 16);
  return Buffer.concat([...lokal, cd, e]);
}

const zeile = (o) => JSON.stringify(o);
const SITZUNG = [
  zeile({ type: 'custom-title', customTitle: 'Gartenplan' }),
  zeile({ type: 'user', timestamp: '2026-11-01T10:00:00Z', message: { content: 'Welche Tomaten passen auf den Balkon?<system-reminder>intern</system-reminder>' } }),
  zeile({ type: 'assistant', timestamp: '2026-11-01T10:00:05Z', message: { content: [{ type: 'tool_use', name: 'x' }, { type: 'text', text: 'Buschtomaten wie Balkonstar.' }] } }),
  zeile({ type: 'user', timestamp: '2026-11-01T10:01:00Z', message: { content: [{ type: 'tool_result', content: 'egal' }] } }),
  zeile({ type: 'user', timestamp: '2026-11-01T10:02:00Z', message: { content: '<bash-input>ls</bash-input><bash-stdout>a</bash-stdout>' } }),
  zeile({ type: 'assistant', timestamp: '2026-11-01T10:02:05Z', message: { content: [{ type: 'text', text: 'Ordner enthält a.' }] } }),
  zeile({ type: 'user', timestamp: '2026-11-01T10:03:00Z', isSidechain: true, message: { content: 'Unteragent' } }),
  zeile({ type: 'user', timestamp: '2026-11-01T10:04:00Z', message: { content: 'Und wann pflanzen?' } }),
  zeile({ type: 'assistant', timestamp: '2026-11-01T10:04:05Z', message: { content: [{ type: 'text', text: 'Nach den Eisheiligen, Mitte Mai.' }] } }),
].join('\n');

test('Claude-Code-Sitzung: nur Texte, stabile Nummern, Terminalbefehle ausgelassen', () => {
  const g = claudeCodeSitzung(SITZUNG, 's1');
  assert.deepEqual(g.map((x) => x.uuid), ['claude-code:s1:1', 'claude-code:s1:3']);
  assert.equal(g[0].name, 'Gartenplan · Welche Tomaten passen auf den Balkon?');
  assert.equal(g[0].chat_messages[1].text, 'Buschtomaten wie Balkonstar.');
  assert.ok(!JSON.stringify(g).includes('intern'));
  assert.equal(projektAusOrdner('-Users-alex-Projekt-Maus'), 'projekt-maus');
  assert.equal(projektAusOrdner('-Users-alex-Projects-greed-street'), 'greed-street');
});

test('ZIP lesen: nur passende Einträge, entpackt', () => {
  const t = tempHome();
  try {
    const p = join(t.home, 'a.zip');
    writeFileSync(p, zip({ 'conversations.json': '[1,2]', 'bilder/x.png': 'PNG' }));
    const e = zipEintraege(p, (n) => n.endsWith('.json'));
    assert.deepEqual(e.map((x) => [x.name, x.daten.toString()]), [['conversations.json', '[1,2]']]);
  } finally { t.aufraeumen(); }
});

test('Automatischer Import: Claude Code, ChatGPT-ZIP und Gemini-Takeout, ohne Doppelte', () => {
  const t = tempHome();
  const g = new Gedaechtnis(join(t.home, 'myzel.db'));
  try {
    const claude = join(t.home, 'claude-projects');
    mkdirSync(join(claude, '-Users-alex-Garten'), { recursive: true });
    const jsonl = join(claude, '-Users-alex-Garten', 's1.jsonl');
    writeFileSync(jsonl, SITZUNG);
    const eingang = join(t.home, 'eingang');
    mkdirSync(join(eingang, 'Takeout', 'Meine Aktivitäten', 'Gemini-Apps'), { recursive: true });
    writeFileSync(join(eingang, 'chatgpt-export.zip'), zip({
      'conversations.json': JSON.stringify([{ id: 'c1', title: 'Teleskop', create_time: 1700000000, current_node: 'n2', mapping: {
        n1: { id: 'n1', parent: null, message: { author: { role: 'user' }, content: { parts: ['Wie justiere ich die Montierung?'] } } },
        n2: { id: 'n2', parent: 'n1', message: { author: { role: 'assistant' }, content: { parts: ['Polhöhe einstellen.'] } } },
      } }]),
      'file-abc.png': 'x',
    }));
    writeFileSync(join(eingang, 'Takeout', 'Meine Aktivitäten', 'Gemini-Apps', 'MeineAktivitäten.json'),
      JSON.stringify([{ header: 'Gemini Apps', title: 'Prompted Was ist ein Myzel?', time: '2026-02-01T08:00:00Z', safeHtmlItem: [{ html: '<p>Ein Pilzgeflecht.</p>' }], products: ['Gemini Apps'] }]));
    writeFileSync(join(eingang, 'fremd.zip'), zip({ 'readme.txt': 'nichts' }));

    const r = autoImport(g, { home: t.home, claudeOrdner: claude, ordner: [eingang], projekt: 'allgemein' });
    assert.equal(r.neu, 4, JSON.stringify(r));
    assert.deepEqual(r.fehler, []);
    const projekte = Object.fromEntries(g.projekte().map((p) => [p.projekt, p.anzahl]));
    assert.equal(projekte.garten, 2);
    assert.equal(projekte.allgemein, 2);
    assert.equal(g.suchen('Montierung')[0].quelle, 'chatgpt');
    assert.equal(g.suchen('Pilzgeflecht')[0].quelle, 'gemini');

    // Zweiter Lauf: nichts Neues, unveränderte Dateien werden gar nicht gelesen
    assert.equal(autoImport(g, { home: t.home, claudeOrdner: claude, ordner: [eingang] }).neu, 0);

    // Sitzung wächst: nur das neue Gespräch kommt dazu, die alten behalten ihre import_id
    writeFileSync(jsonl, `${SITZUNG}\n${zeile({ type: 'user', timestamp: '2026-11-02T09:00:00Z', message: { content: 'Wie oft gießen?' } })}\n${zeile({ type: 'assistant', timestamp: '2026-11-02T09:00:05Z', message: { content: [{ type: 'text', text: 'Täglich morgens.' }] } })}`);
    utimesSync(jsonl, new Date(), new Date(Date.now() + 5000));
    const r3 = autoImport(g, { home: t.home, claudeOrdner: claude, ordner: [eingang] });
    assert.equal(r3.neu, 1);
    assert.equal(r3.aktualisiert, 0);

    // Ordner ohne Leserecht wird gemeldet, nicht still übergangen (als root greift chmod nicht)
    if (process.getuid?.() !== 0) {
      const gesperrt = join(t.home, 'gesperrt');
      mkdirSync(gesperrt);
      chmodSync(gesperrt, 0o000);
      try { assert.match(autoImport(g, { home: t.home, claudeCode: false, ordner: [gesperrt] }).fehler.join(), /kein Lesezugriff/); }
      finally { chmodSync(gesperrt, 0o700); }
    }
  } finally { g.schliessen(); t.aufraeumen(); }
});
