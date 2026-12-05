// Plugins, Agentenrechte, Zugriffsprotokoll, MCP-Einrichtung.
import { alleRechte, rechteSetzen, rechteZuruecksetzen, protokoll } from '../mcp/rechte.js';
import { mcpEinrichten } from '../mcp/einrichten.js';
import { zahl, muss, HttpFehler } from './router.js';
import { gespraecheImportieren } from '../import/chat-exporte.js';

const PLATTFORMEN = new Set(['chatgpt', 'gemini', 'claude', 'perplexity', 'grok']);
const kurz = (t, n) => String(t ?? '').slice(0, n);

export function routenErweiterung(r) {
  r.get('/api/plugins', ({ myzel: m }) => m.plugins.liste().map(({ ordner, ...p }) => p));
  r.post('/api/plugins/:name/aktiv', ({ myzel: m, params, body: b }) => m.plugins.aktivSetzen(params.name, !!b.aktiv));
  r.post('/api/plugins/:name/aufrufen', async ({ myzel: m, params, body: b }) => m.plugins.aufrufen(params.name, muss(b.werkzeug, 'werkzeug'), b.args || {}));
  r.delete('/api/plugins/:name', ({ myzel: m, params }) => ({ entfernt: m.plugins.entfernen(params.name) }));

  r.get('/api/rechte', ({ myzel: m }) => alleRechte(m.gedaechtnis));
  r.put('/api/rechte/:agent', ({ myzel: m, params, body: b }) => rechteSetzen(m.gedaechtnis, params.agent, b || {}));
  r.delete('/api/rechte/:agent', ({ myzel: m, params }) => rechteZuruecksetzen(m.gedaechtnis, params.agent));
  r.get('/api/protokoll', ({ myzel: m, query: q }) => protokoll(m.gedaechtnis, { agent: q.agent || undefined, limit: zahl(q.limit, 200, 5000) }));

  // Browser-Erweiterung: Gespräch von einer Chat-Seite und markierter Text aus beliebigen Seiten.
  r.get('/api/erweiterung/status', ({ myzel: m }) => ({ ok: true,  projekt: m.konfig.projekt }));
  r.post('/api/erweiterung/gespraech', async ({ myzel: m, body: b }) => {
    const plattform = String(muss(b.plattform, 'plattform'));
    if (!PLATTFORMEN.has(plattform)) throw new HttpFehler(400, `Unbekannte Plattform ${plattform}`);
    const nachrichten = (Array.isArray(b.nachrichten) ? b.nachrichten : []).slice(0, 2000)
      .map((n) => ({ rolle: n.rolle === 'mensch' ? 'mensch' : 'ki', text: kurz(n.text, 100_000).trim() }))
      .filter((n) => n.text);
    if (!nachrichten.length) return { neu: 0, aktualisiert: 0, unveraendert: 0, ids: [] };
    const jetzt = new Date().toISOString();
    const r = gespraecheImportieren(m.gedaechtnis, [{
      quelle: plattform, id: kurz(muss(b.id, 'id'), 200), titel: kurz(b.titel, 200), url: kurz(b.url, 500), zeit: jetzt, geaendert: jetzt, nachrichten,
    }], { projekt: m.konfig.projekt, tags: ['browser'] });
    if (r.neu || r.aktualisiert) m.vektor.imHintergrund().catch(() => {});
    return r;
  });
  r.post('/api/erweiterung/markierung', ({ myzel: m, body: b }) => {
    const text = kurz(muss(b.text, 'text'), 50_000).trim();
    const titel = kurz(b.titel || text.split('\n')[0], 120).trim() || 'Markierung';
    return m.gedaechtnis.speichern({
      art: 'recherche', titel, inhalt: b.url ? `${text}\n\nQuelle: ${kurz(b.url, 500)}` : text, projekt: m.konfig.projekt,
      quelle: 'browser', tags: ['browser', 'markierung'], metadaten: { ...(b.url ? { quellen: [kurz(b.url, 500)] } : {}) }, herkunft: 'mensch',
    });
  });

  r.post('/api/mcp/einrichten', ({ myzel: m, body: b }) => mcpEinrichten({ konfig: m.konfig, probelauf: b.probelauf !== false, rueckgaengig: !!b.rueckgaengig }));
}
