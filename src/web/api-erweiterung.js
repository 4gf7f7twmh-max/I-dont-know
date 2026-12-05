// Plugins, Agentenrechte, Zugriffsprotokoll, MCP-Einrichtung.
import { alleRechte, rechteSetzen, rechteZuruecksetzen, protokoll } from '../mcp/rechte.js';
import { mcpEinrichten } from '../mcp/einrichten.js';
import { zahl, muss } from './router.js';

export function routenErweiterung(r) {
  r.get('/api/plugins', ({ myzel: m }) => m.plugins.liste().map(({ ordner, ...p }) => p));
  r.post('/api/plugins/:name/aktiv', ({ myzel: m, params, body: b }) => m.plugins.aktivSetzen(params.name, !!b.aktiv));
  r.post('/api/plugins/:name/aufrufen', async ({ myzel: m, params, body: b }) => m.plugins.aufrufen(params.name, muss(b.werkzeug, 'werkzeug'), b.args || {}));
  r.delete('/api/plugins/:name', ({ myzel: m, params }) => ({ entfernt: m.plugins.entfernen(params.name) }));

  r.get('/api/rechte', ({ myzel: m }) => alleRechte(m.gedaechtnis));
  r.put('/api/rechte/:agent', ({ myzel: m, params, body: b }) => rechteSetzen(m.gedaechtnis, params.agent, b || {}));
  r.delete('/api/rechte/:agent', ({ myzel: m, params }) => rechteZuruecksetzen(m.gedaechtnis, params.agent));
  r.get('/api/protokoll', ({ myzel: m, query: q }) => protokoll(m.gedaechtnis, { agent: q.agent || undefined, limit: zahl(q.limit, 200, 5000) }));

  r.post('/api/mcp/einrichten', ({ myzel: m, body: b }) => mcpEinrichten({ konfig: m.konfig, probelauf: b.probelauf !== false, rueckgaengig: !!b.rueckgaengig }));
}
