import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { Gedaechtnis } from '../src/gedaechtnis/store.js';
import { Notizen } from '../src/wissen/notizen.js';
import { Anhaenge } from '../src/wissen/anhaenge.js';
import { chatExportImportieren, erkenneFormat } from '../src/import/chat-exporte.js';
import { dokumentImportieren, htmlZuText } from '../src/import/dokumente.js';
import { miniPdf } from './hilfen/mini-pdf.js';
import { tempHome } from './hilfen/temp.js';

const CHATGPT = [{
  id: 'c1', title: 'Teleskop', create_time: 1700000000, update_time: 1700000100, current_node: 'n3',
  mapping: {
    n0: { id: 'n0', parent: null, message: null },
    n1: { id: 'n1', parent: 'n0', message: { author: { role: 'system' }, content: { parts: ['sys'] } } },
    n2: { id: 'n2', parent: 'n1', message: { author: { role: 'user' }, content: { parts: ['Wie justiere ich die Montierung?'] }, create_time: 1700000001 } },
    n2b: { id: 'n2b', parent: 'n2', message: { author: { role: 'assistant' }, content: { parts: ['Verworfene Antwort'] } } },
    n3: { id: 'n3', parent: 'n2', message: { author: { role: 'assistant' }, content: { parts: ['Polhöhe einstellen, dann einnorden.'] }, create_time: 1700000002 } },
  },
}];
const CLAUDE = [{ uuid: 'u1', name: 'Brot', created_at: '2026-01-02T10:00:00Z', chat_messages: [
  { sender: 'human', text: 'Wie lange gärt Sauerteig?', created_at: '2026-01-02T10:00:00Z' },
  { sender: 'assistant', text: '', content: [{ type: 'text', text: 'Etwa 12 Stunden bei Raumtemperatur.' }] },
] }];
const GEMINI = [{ header: 'Gemini Apps', title: 'Prompted Was ist ein Myzel?', time: '2026-02-01T08:00:00Z', safeHtmlItem: [{ html: '<p>Das Geflecht eines Pilzes &amp; seine Fäden.</p>' }], products: ['Gemini Apps'] }];

function aufbau() {
  const t = tempHome();
  const g = new Gedaechtnis(join(t.home, 'm.db'), { schluessel: randomBytes(32) });
  const n = new Notizen(g, { ordner: join(t.home, 'vault') });
  return { t, g, n, ende: () => { g.schliessen(); t.aufraeumen(); } };
}

test('Chat-Exporte: Formate erkennen, aktuellen Zweig lesen, erneuter Import ohne Doppelte', () => {
  const { g, ende } = aufbau();
  try {
    assert.equal(erkenneFormat(CHATGPT), 'chatgpt');
    assert.equal(erkenneFormat(CLAUDE), 'claude');
    assert.equal(erkenneFormat(GEMINI), 'gemini');
    const r = chatExportImportieren(g, CHATGPT);
    assert.equal(r.neu, 1);
    const e = g.holen(r.ids[0]);
    assert.equal(e.quelle, 'chatgpt');
    assert.equal(e.metadaten.import_id, 'chatgpt:c1');
    assert.match(e.inhalt, /Polhöhe/);
    assert.doesNotMatch(e.inhalt, /Verworfene|sys/);
    assert.equal(e.erstellt_am, new Date(1700000000 * 1000).toISOString());
    assert.equal(chatExportImportieren(g, CHATGPT).unveraendert, 1);
    const geaendert = structuredClone(CHATGPT);
    geaendert[0].mapping.n3.message.content.parts = ['Polhöhe einstellen, einnorden, dann Sterne anfahren.'];
    assert.equal(chatExportImportieren(g, geaendert).aktualisiert, 1);
    assert.match(chatExportImportieren(g, CLAUDE).ids.map((id) => g.holen(id).inhalt).join(), /12 Stunden/);
    const gem = chatExportImportieren(g, GEMINI);
    assert.match(g.holen(gem.ids[0]).inhalt, /Geflecht eines Pilzes & seine/);
    assert.equal(g.suchen('Sauerteig').length, 1);
    assert.throws(() => chatExportImportieren(g, [{ foo: 1 }]), /Unbekanntes Exportformat/);
  } finally { ende(); }
});

test('Dokumente: PDF mit Anhang, Markdown, Webseite nach Quellen/ mit typ: quelle', async () => {
  const { t, g, n, ende } = aufbau();
  try {
    const a = new Anhaenge(n);
    const pdf = await dokumentImportieren({ notizen: n, anhaenge: a }, { name: 'bericht.pdf', puffer: miniPdf(['Erste Seite zum Kompost', 'Zweite Seite'], 'Kompostbericht') });
    assert.equal(pdf.pfad, 'Quellen/Kompostbericht.md');
    const text = readFileSync(join(t.home, 'vault', pdf.pfad), 'utf8');
    assert.match(text, /typ: quelle/);
    assert.match(text, /seiten: 2/);
    assert.match(text, /!\[\[bericht\.pdf\]\]/);
    assert.match(text, /Erste Seite zum Kompost[\s\S]*Zweite Seite/);
    assert.ok(existsSync(join(t.home, 'vault', 'Anhänge', 'bericht.pdf')));
    assert.equal(g.suchen('Kompost')[0].id, pdf.id);
    const md = await dokumentImportieren({ notizen: n, anhaenge: a }, { name: 'notiz.md', puffer: Buffer.from('---\na: 1\n---\nInhalt aus Markdown') });
    assert.match(n.lesen(md.id).text, /Inhalt aus Markdown/);
    assert.doesNotMatch(n.lesen(md.id).koerper, /a: 1/);
    const falsch = async () => ({ ok: true, status: 200, headers: new Map([['content-type', 'text/html']]), arrayBuffer: async () => Buffer.from('<html><head><title>Pilze</title></head><body><nav>Menü</nav><main><h1>Myzel</h1><p>Fäden im Boden.</p></main><script>x()</script></body></html>') });
    const web = await dokumentImportieren({ notizen: n, anhaenge: a }, 'https://beispiel.invalid/pilze', { fetch: falsch });
    const wt = n.lesen(web.id).text;
    assert.match(wt, /quelle: https:\/\/beispiel.invalid\/pilze/);
    assert.match(wt, /# Myzel\n\nFäden im Boden\./);
    assert.doesNotMatch(wt, /Menü|x\(\)/);
    await assert.rejects(dokumentImportieren({ notizen: n }, { name: 'x.exe', puffer: Buffer.from('a') }), /nicht unterstützt/);
    assert.equal(htmlZuText('<p>a &amp; b</p>').text, 'a & b');
  } finally { ende(); }
});
