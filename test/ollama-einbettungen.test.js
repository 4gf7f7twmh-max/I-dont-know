import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Gedaechtnis } from '../src/gedaechtnis/store.js';
import { VektorSuche, OllamaEinbetter, erstelleEinbetter, LokalerEinbetter, LOKAL_MODELL } from '../src/gedaechtnis/vektoren.js';
import { OllamaClient } from '../src/ki/ollama.js';
import { starteAttrappeOllama } from './hilfen/attrappe-ollama.js';

test('Frage mit Einleitung, Dokument ohne (qwen3)', async () => {
  const o = await starteAttrappeOllama();
  try {
    const e = new OllamaEinbetter({ modell: 'qwen3-embedding:0.6b', client: new OllamaClient({ url: o.url }) });
    assert.equal(e.modell, 'ollama:qwen3-embedding:0.6b');
    await e.einbetten(['Dokumenttext']);
    await e.einbettenFrage('Suchfrage');
    const [dok, frage] = o.anfragen.filter((a) => a.pfad === '/api/embed');
    assert.equal(dok.daten.input[0], 'Dokumenttext');
    assert.match(frage.daten.input[0], /^Instruct: Given a web search query.*\nQuery: Suchfrage$/s);
    const n = new OllamaEinbetter({ modell: 'nomic-embed-text', client: new OllamaClient({ url: o.url }) });
    await n.einbetten(['x']);
    assert.equal(o.anfragen.at(-1).daten.input[0], 'search_document: x');
  } finally { await o.schliessen(); }
});

test('Modellwechsel mischt nichts; Umschalten mitten im Lauf hält Modell und Vektor zusammen', async () => {
  const o = await starteAttrappeOllama({ dim: 64 });
  try {
    const g = new Gedaechtnis(':memory:');
    for (let i = 0; i < 40; i++) g.speichern({ art: 'fakt', titel: `Fakt ${i}`, inhalt: `Inhalt ${i}` });
    const ollama = new OllamaEinbetter({ client: new OllamaClient({ url: o.url }) });
    const vs = new VektorSuche(g, new LokalerEinbetter());
    const lauf = vs.aktualisieren({ stapel: 8 });
    vs.einbetter = ollama; // Umschalten mitten im Lauf
    await lauf;
    const zeilen = g.db.prepare('SELECT modell, dimension, count(*) n FROM vektoren GROUP BY modell, dimension').all();
    assert.deepEqual(zeilen.map((z) => [z.modell, z.dimension, z.n]), [[LOKAL_MODELL, 512, 40]]);
    await vs.aktualisieren();
    const z2 = g.db.prepare('SELECT modell, dimension, count(*) n FROM vektoren GROUP BY modell, dimension ORDER BY modell').all();
    assert.deepEqual(z2.map((z) => [z.modell, z.dimension, z.n]), [[LOKAL_MODELL, 512, 40], ['ollama:qwen3-embedding:0.6b', 64, 40]]);
    const r = await vs.vektorSuche('Fakt 3', { limit: 3 });
    assert.ok(r.length > 0);
    assert.equal(vs.modellEntfernen(LOKAL_MODELL), 40);
    g.schliessen();
  } finally { await o.schliessen(); }
});

test('Ersatz und nachverbinden', async () => {
  const o = await starteAttrappeOllama();
  o.zustand.aus = true;
  try {
    const client = new OllamaClient({ url: o.url });
    const { einbetter, ersatzFuer } = await erstelleEinbetter({ einbetter: 'ollama' }, { client });
    assert.equal(einbetter.modell, LOKAL_MODELL);
    assert.ok(ersatzFuer);
    const g = new Gedaechtnis(':memory:');
    const vs = new VektorSuche(g, einbetter, { ersatzFuer });
    assert.equal(await vs.nachverbinden(), false);
    o.zustand.aus = false;
    assert.equal(await vs.nachverbinden(), true);
    assert.equal(vs.modell, 'ollama:qwen3-embedding:0.6b');
    // Ausfall während der Sitzung: kein Zurückschalten, hybrid nutzt Volltext
    g.speichern({ art: 'fakt', titel: 'Leuchtturm', inhalt: 'am Meer' });
    o.zustand.aus = true;
    const r = await vs.hybrid('Leuchtturm');
    assert.equal(r[0].titel, 'Leuchtturm');
    assert.equal(vs.modell, 'ollama:qwen3-embedding:0.6b');
    g.schliessen();
  } finally { await o.schliessen(); }
});
