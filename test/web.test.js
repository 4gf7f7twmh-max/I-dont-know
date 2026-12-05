import { test } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { starteMyzel } from '../src/app.js';
import { starteWeb } from '../src/web/server.js';
import { AttrappeAdapter } from '../src/agenten/weitere-adapter.js';
import { miniPdf } from './hilfen/mini-pdf.js';
import { tempHome } from './hilfen/temp.js';

const ohneKi = { verfuegbar: async () => false, modelle: async () => [], erzeugen: async () => { throw new Error('aus'); }, einbetten: async () => { throw new Error('aus'); } };

function anfrage(port, { methode = 'GET', pfad = '/', kopf = {}, koerper } = {}) {
  return new Promise((ok, fehler) => {
    const daten = koerper == null ? null : Buffer.isBuffer(koerper) ? koerper : Buffer.from(JSON.stringify(koerper));
    const req = request({ host: '127.0.0.1', port, method: methode, path: pfad, headers: { ...(daten && !Buffer.isBuffer(koerper) ? { 'content-type': 'application/json' } : {}), ...kopf } }, (res) => {
      const teile = [];
      res.on('data', (c) => teile.push(c));
      res.on('end', () => { const text = Buffer.concat(teile).toString('utf8'); let json = null; try { json = JSON.parse(text); } catch { /* kein JSON */ } ok({ status: res.statusCode, kopf: res.headers, text, json }); });
    });
    req.on('error', fehler);
    if (daten) req.write(daten);
    req.end();
  });
}

async function aufbau() {
  const t = tempHome();
  const attrappe = new AttrappeAdapter('attrappe', { antwort: 'Die Antwort der Attrappe lautet 42.' });
  const m = await starteMyzel({ env: { MYZEL_HOME: t.home }, werkzeuge: { ollamaClient: ohneKi }, agentenErsatz: { attrappe } });
  const w = await starteWeb(m, { port: 0 });
  const api = (pfad, opts = {}) => anfrage(w.port, { pfad, ...opts, kopf: { 'x-myzel-schluessel': w.schluessel, ...(opts.kopf || {}) } });
  return { t, m, w, api, ende: async () => { await w.schliessen(); await w.zustand.myzel.schliessen(); t.aufraeumen(); } };
}

test('Sicherheit: ohne Token 401, falsches Token 403, fremder Host abgelehnt, keine CORS-Header, nur 127.0.0.1', async () => {
  const { w, api, ende } = await aufbau();
  try {
    assert.equal(w.server.address().address, '127.0.0.1');
    assert.equal((await anfrage(w.port, { pfad: '/api/status' })).status, 401);
    assert.equal((await anfrage(w.port, { pfad: '/api/status', kopf: { 'x-myzel-schluessel': 'falsch' } })).status, 403);
    const fremd = await anfrage(w.port, { pfad: '/api/status', kopf: { host: 'boese.example:4747', 'x-myzel-schluessel': w.schluessel } });
    assert.equal(fremd.status, 403);
    assert.equal((await anfrage(w.port, { pfad: '/', kopf: { host: `evil.test:${w.port}` } })).status, 403);
    const origin = await api('/api/status', { kopf: { origin: 'https://boese.example' } });
    assert.equal(origin.status, 403);
    const ok = await api('/api/status');
    assert.equal(ok.status, 200);
    for (const k of Object.keys(ok.kopf)) assert.ok(!k.startsWith('access-control-'), k);
    const opt = await api('/api/status', { methode: 'OPTIONS' });
    assert.ok(!opt.kopf['access-control-allow-origin']);
    const seite = await anfrage(w.port, { pfad: '/' });
    assert.equal(seite.status, 200);
    assert.match(seite.text, new RegExp(w.schluessel));
    assert.match(seite.kopf['content-security-policy'], /frame-ancestors 'none'/);
    assert.equal((await anfrage(w.port, { pfad: '/datei/Anh%C3%A4nge/x.png?s=falsch' })).status, 403);
  } finally { await ende(); }
});

test('API: Eintrag, Suche, Frage als Hintergrundauftrag, Notiz mit Konflikt, Canvas, Anhang, Import, Sicherung, Netz, Graph', async () => {
  const { m, api, ende } = await aufbau();
  try {
    const e = (await api('/api/eintrag', { methode: 'POST', koerper: { titel: 'Heizung', inhalt: 'Die Heizung wird im Oktober entlüftet.', art: 'fakt' } })).json;
    assert.ok(e.id);
    assert.equal((await api('/api/suche?q=Heizung&modus=volltext')).json.treffer[0].id, e.id);
    assert.equal((await api(`/api/eintrag/${e.id}`)).json.titel, 'Heizung');
    assert.equal((await api('/api/eintrag/gibtsnicht')).status, 404);
    const a = (await api('/api/frage', { methode: 'POST', koerper: { aufgabe: 'Was ist die Antwort?', agent: 'attrappe' } })).json;
    let stand;
    for (let i = 0; i < 100; i++) { stand = (await api(`/api/auftrag/${a.id}`)).json; if (stand.status !== 'laeuft') break; await new Promise((r) => setTimeout(r, 20)); }
    assert.equal(stand.status, 'fertig', stand.fehler);
    assert.match(stand.ergebnis.text, /42/);
    assert.equal(stand.ergebnis.agent, 'attrappe');
    const n = (await api('/api/notiz', { methode: 'POST', koerper: { titel: 'Werkstatt', koerper: 'Bohrer liegt im Regal.' } })).json;
    const gelesen = (await api(`/api/notiz?ref=${encodeURIComponent('Werkstatt')}`)).json;
    assert.equal(gelesen.id, n.id);
    assert.equal((await api('/api/notiz', { methode: 'PUT', koerper: { ref: n.id, text: 'neu', basis_rev: gelesen.rev } })).status, 200);
    const konflikt = await api('/api/notiz', { methode: 'PUT', koerper: { ref: n.id, text: 'alt', basis_rev: gelesen.rev } });
    assert.equal(konflikt.status, 409);
    assert.ok(konflikt.json.aktuelle_rev);
    assert.equal((await api('/api/notiz', { methode: 'PUT', koerper: { ref: '../../etc/passwd', text: 'x' } })).status, 404);
    assert.equal((await api('/api/canvas', { methode: 'POST', koerper: { pfad: 'Tafel', daten: { nodes: [{ id: 'a', type: 'text', text: 'x' }], edges: [] } } })).status, 200);
    assert.equal((await api('/api/canvas/datei?pfad=Tafel.canvas')).json.daten.nodes.length, 1);
    const anh = (await api('/api/anhang?name=bild.png', { methode: 'POST', koerper: Buffer.from([137, 80, 78, 71]), kopf: { 'content-type': 'application/octet-stream' } })).json;
    const datei = await api(anh.url);
    assert.equal(datei.status, 200);
    assert.equal(datei.kopf['content-type'], 'image/png');
    const pdf = (await api('/api/import/dokument?name=bericht.pdf', { methode: 'POST', koerper: miniPdf(['Hallo aus dem PDF']), kopf: { 'content-type': 'application/pdf' } })).json;
    assert.equal(pdf.pfad, 'Quellen/Testdokument.md');
    assert.equal((await api('/api/import/chat', { methode: 'POST', koerper: { daten: [{ uuid: 'u', name: 'Chat', chat_messages: [{ sender: 'human', text: 'Hi du' }, { sender: 'assistant', text: 'Hallo zurück' }] }] } })).json.neu, 1);
    assert.ok((await api('/api/sicherung', { methode: 'POST' })).json.pfad);
    assert.ok((await api('/api/sicherung/voll', { methode: 'POST' })).json.id);
    assert.equal((await api('/api/sicherungen')).json.voll.length, 1);
    const netz = (await api('/api/netz')).json;
    assert.ok(netz.knoten.some((k) => k.id === e.id));
    assert.ok(!netz.knoten.some((k) => k.art === 'aufgabe' && k.quelle === 'myzel'));
    assert.ok((await api('/api/graph')).json.knoten.some((k) => k.id === n.id));
    assert.equal((await api('/api/hierarchie', { methode: 'POST', koerper: { erzwingen: true } })).json.neu, true);
    assert.ok((await api('/api/agenten')).json.some((x) => x.name === 'attrappe'));
    assert.equal((await api('/api/rechte')).status, 200);
    assert.equal((await api('/api/gibtsnicht')).status, 404);
    assert.equal((await api('/api/status', { methode: 'DELETE' })).status, 405);
    const k = (await api('/api/konfiguration')).json;
    assert.equal(k.wirksam.home, undefined);
    assert.ok(k.wirksam.pfade.vault);
    const neu = await api('/api/konfiguration', { methode: 'PUT', koerper: { eigene: { projekt: 'haus' } } });
    assert.equal(neu.json.wirksam.projekt, 'haus');
    assert.equal((await api('/api/status')).json.projekt, 'haus');
    void m;
  } finally { await ende(); }
});
