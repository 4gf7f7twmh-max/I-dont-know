// Browser-Erweiterung: API-Routen, Herkunftsprüfung, Kopieren durch die App, Lesen der Chat-Seiten.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { starteMyzel } from '../src/app.js';
import { starteWeb } from '../src/web/server.js';
import { erweiterungKopieren } from '../src/desktop.js';
import { tempHome } from './hilfen/temp.js';

const ohneKi = { verfuegbar: async () => false, modelle: async () => [], erzeugen: async () => { throw new Error('aus'); }, einbetten: async () => { throw new Error('aus'); } };
const ERW = new URL('../erweiterung/', import.meta.url).pathname;
const HERKUNFT = `chrome-extension://${'abcdefghijklmnop'.repeat(2)}`;

function anfrage(port, { methode = 'GET', pfad, kopf = {}, koerper } = {}) {
  return new Promise((ok, fehler) => {
    const daten = koerper == null ? null : Buffer.from(JSON.stringify(koerper));
    const req = request({ host: '127.0.0.1', port, method: methode, path: pfad, headers: { ...(daten ? { 'content-type': 'application/json' } : {}), ...kopf } }, (res) => {
      const teile = [];
      res.on('data', (c) => teile.push(c));
      res.on('end', () => { let json = null; try { json = JSON.parse(Buffer.concat(teile).toString('utf8')); } catch { /* leer */ } ok({ status: res.statusCode, json, kopf: res.headers }); });
    });
    req.on('error', fehler);
    if (daten) req.write(daten);
    req.end();
  });
}

test('Erweiterung: Gespräch und Markierung speichern, nur mit Schlüssel, nur unter /api/erweiterung', async () => {
  const t = tempHome();
  const m = await starteMyzel({ env: { MYZEL_HOME: t.home }, werkzeuge: { ollamaClient: ohneKi } });
  const w = await starteWeb(m, { port: 0 });
  const vomBrowser = (pfad, opts = {}) => anfrage(w.port, { pfad, ...opts, kopf: { origin: HERKUNFT, 'sec-fetch-site': 'cross-site', 'x-myzel-schluessel': w.schluessel, ...(opts.kopf || {}) } });
  try {
    const gespraech = { plattform: 'chatgpt', id: 'abc-123', titel: 'Sauerteig', url: 'https://chatgpt.com/c/abc-123',
      nachrichten: [{ rolle: 'mensch', text: 'Wie lange gärt Sauerteig?' }, { rolle: 'ki', text: 'Etwa zwölf Stunden.' }] };
    const r1 = await vomBrowser('/api/erweiterung/gespraech', { methode: 'POST', koerper: gespraech });
    assert.equal(r1.status, 200, JSON.stringify(r1.json));
    assert.equal(r1.json.neu, 1);
    assert.equal(r1.kopf['access-control-allow-origin'], undefined);
    assert.equal((await vomBrowser('/api/erweiterung/gespraech', { methode: 'POST', koerper: gespraech })).json.unveraendert, 1);
    const r3 = await vomBrowser('/api/erweiterung/gespraech', { methode: 'POST', koerper: { ...gespraech, nachrichten: [...gespraech.nachrichten, { rolle: 'mensch', text: 'Und bei Kälte?' }] } });
    assert.equal(r3.json.aktualisiert, 1);
    const e = m.gedaechtnis.holen(r1.json.ids[0]);
    assert.equal(e.quelle, 'chatgpt');
    assert.equal(e.art, 'kontext');
    assert.match(e.inhalt, /Und bei Kälte/);

    const mk = await vomBrowser('/api/erweiterung/markierung', { methode: 'POST', koerper: { text: 'Myzel ist ein Pilzgeflecht.', url: 'https://example.org/pilze', titel: 'Pilze' } });
    assert.equal(mk.status, 200);
    assert.equal(m.gedaechtnis.holen(mk.json.id).quelle, 'browser');

    assert.equal((await vomBrowser('/api/erweiterung/status')).json.ok, true);
    assert.equal((await vomBrowser('/api/erweiterung/gespraech', { methode: 'POST', koerper: { ...gespraech, plattform: 'irgendwas' } })).status, 400);
    // ohne Schlüssel 401, Erweiterung außerhalb von /api/erweiterung 403, fremde Webseite 403
    assert.equal((await anfrage(w.port, { pfad: '/api/erweiterung/status', kopf: { origin: HERKUNFT } })).status, 401);
    assert.equal((await vomBrowser('/api/status')).status, 403);
    assert.equal((await anfrage(w.port, { pfad: '/api/erweiterung/status', kopf: { origin: 'https://boese.example', 'x-myzel-schluessel': w.schluessel } })).status, 403);
    assert.equal((await anfrage(w.port, { pfad: '/api/erweiterung/status', kopf: { origin: 'chrome-extension://kurz', 'x-myzel-schluessel': w.schluessel } })).status, 403);
  } finally { await w.schliessen(); await m.schliessen(); t.aufraeumen(); }
});

test('Erweiterung: Manifest gültig, die App kopiert sie an einen festen Ort', () => {
  const manifest = JSON.parse(readFileSync(join(ERW, 'manifest.json'), 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  for (const datei of [manifest.background.service_worker, manifest.options_page, ...manifest.content_scripts[0].js]) assert.ok(existsSync(join(ERW, datei)), datei);
  const t = tempHome();
  try {
    const ziel = erweiterungKopieren(ERW, t.home);
    assert.equal(ziel, join(t.home, 'erweiterung'));
    assert.ok(existsSync(join(ziel, 'manifest.json')));
    assert.throws(() => erweiterungKopieren(t.home, t.home), /Erweiterung fehlt/);
  } finally { t.aufraeumen(); }
});

// Minimales DOM für die Seitenleser: Elemente mit Attributen, Klassen, Kindern und innerText.
function el(tag, attrs = {}, kinder = [], text = '') {
  const e = { tagName: tag.toUpperCase(), attrs, kinder, eltern: null };
  for (const k of kinder) k.eltern = e;
  e.getAttribute = (n) => attrs[n] ?? null;
  e.alle = () => [e, ...kinder.flatMap((k) => k.alle())];
  e.passt = (sel) => sel.split(',').some((s) => {
    s = s.trim();
    let m;
    if ((m = s.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/))) return m[1] in attrs && (m[2] == null || attrs[m[1]] === m[2]);
    if ((m = s.match(/^\.([\w-]+)$/))) return (attrs.class || '').split(' ').includes(m[1]);
    return e.tagName.toLowerCase() === s.toLowerCase();
  });
  e.matches = e.passt;
  e.querySelectorAll = (sel) => e.alle().slice(1).filter((x) => x.passt(sel));
  e.querySelector = (sel) => e.querySelectorAll(sel)[0] || null;
  e.contains = (x) => { for (let y = x; y; y = y.eltern) if (y === e) return true; return false; };
  Object.defineProperty(e, 'innerText', { get: () => [text, ...kinder.map((k) => k.innerText)].filter(Boolean).join('\n') });
  return e;
}
function leser() {
  const ctx = {};
  runInNewContext(`${readFileSync(join(ERW, 'plattformen.js'), 'utf8')}; this.P = globalThis.MyzelPlattformen;`, ctx);
  // Ergebnisse aus dem vm-Kontext in Objekte dieses Kontexts umwandeln (anderer Array-Prototyp)
  return { lese: (doc, loc) => JSON.parse(JSON.stringify(ctx.P.lese(doc, loc))) };
}
const ort = (url) => { const u = new URL(url); return { hostname: u.hostname, pathname: u.pathname, origin: u.origin }; };

test('Seitenleser: ChatGPT, Gemini, Claude; fremde Seiten und Startseiten ergeben nichts', () => {
  const P = leser();
  const chatgpt = el('body', {}, [
    el('div', { 'data-message-author-role': 'user' }, [], 'Wie lange gärt Sauerteig?'),
    el('div', { 'data-message-author-role': 'assistant' }, [el('div', { 'data-message-author-role': 'assistant' }, [], 'Etwa zwölf Stunden.')]),
    el('div', { 'data-message-author-role': 'system' }, [], 'intern'),
  ]);
  chatgpt.title = 'Sauerteig | ChatGPT';
  const g1 = P.lese(chatgpt, ort('https://chatgpt.com/c/abc-123'));
  assert.equal(g1.plattform, 'chatgpt');
  assert.equal(g1.id, 'abc-123');
  assert.equal(g1.titel, 'Sauerteig');
  assert.deepEqual(g1.nachrichten.map((n) => [n.rolle, n.text]), [['mensch', 'Wie lange gärt Sauerteig?'], ['ki', 'Etwa zwölf Stunden.']]);

  const gemini = el('body', {}, [
    el('user-query', {}, [el('div', { class: 'query-text' }, [], 'Was ist ein Myzel?')], ''),
    el('model-response', {}, [el('message-content', {}, [], 'Ein Pilzgeflecht.')]),
  ]);
  gemini.title = 'Gemini';
  const g2 = P.lese(gemini, ort('https://gemini.google.com/app/f00ba7'));
  assert.equal(g2.titel, '');
  assert.deepEqual(g2.nachrichten.map((n) => [n.rolle, n.text]), [['mensch', 'Was ist ein Myzel?'], ['ki', 'Ein Pilzgeflecht.']]);

  const claude = el('body', {}, [
    el('div', { 'data-testid': 'user-message' }, [], 'Hallo'),
    el('div', { class: 'font-claude-response' }, [el('p', { class: 'font-claude-message' }, [], 'Hallo zurück.')]),
  ]);
  const g3 = P.lese(claude, ort('https://claude.ai/chat/1234-abcd'));
  assert.deepEqual(g3.nachrichten.map((n) => n.rolle), ['mensch', 'ki']);

  assert.equal(P.lese(chatgpt, ort('https://chatgpt.com/')), null);
  assert.equal(P.lese(chatgpt, ort('https://example.org/c/abc')), null);
});
