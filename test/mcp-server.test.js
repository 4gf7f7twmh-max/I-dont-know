import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { starteMyzel } from '../src/app.js';
import { baueMcpServer, SERVER_NAME, SERVER_VERSION } from '../src/mcp/server.js';
import { rechteSetzen, protokoll, rechteFuer, MAX_PROTOKOLL, protokolliere } from '../src/mcp/rechte.js';
import { tempHome } from './hilfen/temp.js';

const ohneKi = { verfuegbar: async () => false, modelle: async () => [], erzeugen: async () => { throw new Error('aus'); }, einbetten: async () => { throw new Error('aus'); } };

async function verbinde(myzel, agent) {
  const { server } = baueMcpServer(myzel, { agent, quelle: agent });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await server.connect(a);
  const client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(b);
  const rufe = async (name, args = {}) => {
    const r = await client.callTool({ name, arguments: args });
    const text = r.content[0].text;
    return r.isError ? { fehler: text } : JSON.parse(text);
  };
  return { client, rufe, server };
}

test('MCP-Server: 57 Werkzeuge, Speichern, Suchen, Notizen, Memory, Rechte und Protokoll', async () => {
  const t = tempHome();
  const m = await starteMyzel({ env: { MYZEL_HOME: t.home }, werkzeuge: { ollamaClient: ohneKi } });
  try {
    const { client, rufe } = await verbinde(m, 'claude');
    assert.deepEqual(client.getServerVersion(), { name: SERVER_NAME, version: SERVER_VERSION });
    assert.match(client.getInstructions(), /gedaechtnis_kontext/);
    const { tools } = await client.listTools();
    assert.equal(tools.length, 57);
    const r = await rufe('myzel_rechte');
    assert.equal(r.schreiben, 'ergaenzen');
    assert.equal(r.familie, 'claude-code');
    const s = await rufe('gedaechtnis_speichern', { art: 'fakt', titel: 'Serverport', inhalt: 'Der Webserver von Myzel lauscht auf Port 4747.', quellen: ['https://beispiel.invalid'] });
    assert.equal(s.doppelt, false);
    assert.equal((await rufe('gedaechtnis_speichern', { art: 'fakt', titel: 'Serverport', inhalt: 'Der Webserver von Myzel lauscht auf Port 4747.' })).doppelt, true);
    const such = await rufe('gedaechtnis_suchen', { frage: 'Webserver Port' });
    assert.equal(such.treffer[0].id, s.id);
    assert.equal((await rufe('gedaechtnis_holen', { id: s.id })).metadaten.quellen[0], 'https://beispiel.invalid');
    const ctxR = await rufe('gedaechtnis_kontext', { aufgabe: 'Auf welchem Port läuft der Webserver?' });
    assert.ok(ctxR.eintraege.some((e) => e.id === s.id));
    const n = await rufe('notiz_anlegen', { titel: 'Plan', text: 'Siehe [[Serverport]]', ordner: 'Projekte' });
    assert.equal(n.pfad, 'Projekte/Plan.md');
    assert.ok((await rufe('notiz_ergaenzen', { ref: 'Plan', text: 'Zweiter Punkt' })).rev);
    const gelesen = await rufe('notiz_lesen', { ref: 'Plan' });
    assert.match(gelesen.text, /Zweiter Punkt/);
    // eigene Notiz darf claude ändern, fremde nicht
    assert.ok((await rufe('notiz_aendern', { ref: 'Plan', text: 'Neu', basis_rev: gelesen.rev })).rev);
    m.notizen.anlegen({ titel: 'Vom Menschen', koerper: 'Text' });
    assert.match((await rufe('notiz_aendern', { ref: 'Vom Menschen', text: 'überschrieben' })).fehler, /ändern/);
    assert.match((await rufe('notiz_loeschen', { ref: 'Plan' })).fehler, /Löschrecht|darf/);
    assert.ok((await rufe('notiz_ergaenzen', { ref: 'Vom Menschen', text: 'ergänzt' })).rev);
    // Memory + Zeit
    await rufe('create_entities', { entities: [{ name: 'Anna', entityType: 'person', observations: ['Wohnt in Berlin'] }, { name: 'Firma X', entityType: 'organisation' }] });
    await rufe('create_relations', { relations: [{ from: 'Anna', to: 'Firma X', relationType: 'arbeitet_bei' }] });
    const graph = await rufe('read_graph');
    assert.equal(graph.entities.length, 2);
    await rufe('beobachtung_ersetzen', { entityName: 'Anna', alt: 'Wohnt in Berlin', neu: 'Wohnt in Hamburg' });
    assert.ok((await rufe('open_nodes', { names: ['Anna'] })).entities[0].observations.some((o) => /Hamburg/.test(o)));
    assert.match((await rufe('delete_entities', { entityNames: ['Anna'] })).fehler, /Löschrecht|darf/);
    // Pflege- und Canvas-Werkzeuge
    assert.ok(Array.isArray((await rufe('notiz_pflege_laeufe')).laeufe));
    const c = await rufe('canvas_anlegen', { pfad: 'Tafel', nodes: [{ id: 'a', type: 'text', text: 'x' }] });
    assert.equal(c.pfad, 'Tafel.canvas');
    assert.equal((await rufe('canvas_ergaenzen', { pfad: 'Tafel', nodes: [{ type: 'file', file: 'Projekte/Plan.md' }] })).knoten, 2);
    assert.equal((await rufe('gedaechtnis_statistik')).notizen.notizen >= 2, true);
    const p = protokoll(m.gedaechtnis, { agent: 'claude' });
    assert.ok(p.some((z) => z.werkzeug === 'notiz_aendern' && !z.erlaubt));
    assert.ok(p.some((z) => z.werkzeug === 'notiz_aendern' && z.erlaubt && z.vorher));
    assert.ok(!p.some((z) => z.werkzeug === 'myzel_rechte'));
    await client.close();
  } finally { await m.schliessen(); t.aufraeumen(); }
});

test('Rechte: Unbekannte dürfen nicht schreiben, Ordner und Projekte begrenzen, privat bleibt verborgen', async () => {
  const t = tempHome();
  const m = await starteMyzel({ env: { MYZEL_HOME: t.home }, werkzeuge: { ollamaClient: ohneKi } });
  try {
    m.gedaechtnis.speichern({ art: 'fakt', titel: 'Geheimnis', inhalt: 'Tresorcode', vertraulich: 'privat' });
    m.gedaechtnis.speichern({ art: 'fakt', titel: 'Tresor Standort', inhalt: 'Tresor im Keller', projekt: 'haus' });
    const fremd = await verbinde(m, 'irgendwer');
    assert.equal((await fremd.rufe('myzel_rechte')).schreiben, 'nein');
    assert.match((await fremd.rufe('gedaechtnis_speichern', { titel: 'x' })).fehler, /darf/);
    const treffer = (await fremd.rufe('gedaechtnis_suchen', { frage: 'Tresor', modus: 'volltext' })).treffer;
    assert.deepEqual(treffer.map((x) => x.titel), ['Tresor Standort']);
    rechteSetzen(m.gedaechtnis, 'irgendwer', { schreiben: 'ergaenzen', ordner: ['Erlaubt'], projekte: ['arbeit'] });
    assert.match((await fremd.rufe('notiz_anlegen', { titel: 'X', ordner: 'Anderswo' })).fehler, /Ordner/);
    assert.equal((await fremd.rufe('notiz_anlegen', { titel: 'X', ordner: 'Erlaubt', projekt: 'arbeit' })).pfad, 'Erlaubt/X.md');
    assert.equal((await fremd.rufe('gedaechtnis_suchen', { frage: 'Tresor', modus: 'volltext' })).treffer.length, 0);
    rechteSetzen(m.gedaechtnis, 'irgendwer', { privat: true, projekte: [] });
    assert.equal((await fremd.rufe('gedaechtnis_suchen', { frage: 'Geheimnis', modus: 'volltext' })).treffer[0].titel, 'Geheimnis');
    assert.equal(rechteFuer(m.gedaechtnis, 'codex:konto2').familie, 'codex');
    assert.equal(rechteFuer(m.gedaechtnis, 'agy').schreiben, 'ergaenzen');
    for (let i = 0; i < MAX_PROTOKOLL + 20; i++) protokolliere(m.gedaechtnis, { agent: 'last', werkzeug: 'x' });
    assert.equal(m.gedaechtnis.db.prepare('SELECT count(*) n FROM agent_protokoll').get().n <= MAX_PROTOKOLL, true);
  } finally { await m.schliessen(); t.aufraeumen(); }
});
