// Rechte je Agent (agent_rechte) und Zugriffsprotokoll (agent_protokoll, höchstens 5000 Zeilen).
// Schreibstufen: nein | ergaenzen | aendern. Ehrliche Grenze: Der Agentname ist Selbstauskunft.
import { jetzt } from '../gedaechtnis/store.js';

export const SCHREIBSTUFEN = ['nein', 'ergaenzen', 'aendern'];
export const MAX_PROTOKOLL = 5000;
export const BEKANNTE_FAMILIE = ['claude-code', 'codex', 'antigravity', 'claude-desktop'];
export const FAMILIEN_ALIASE = { claude: 'claude-code', 'claude-code': 'claude-code', codex: 'codex', antigravity: 'antigravity', agy: 'antigravity', gemini: 'antigravity', 'claude-desktop': 'claude-desktop', desktop: 'claude-desktop' };
export const STANDARD_BEKANNT = { lesen: true, schreiben: 'ergaenzen', loeschen: false, privat: false, ordner: [], projekte: [] };
export const STANDARD_UNBEKANNT = { lesen: true, schreiben: 'nein', loeschen: false, privat: false, ordner: [], projekte: [] };

export class RechteFehler extends Error {
  constructor(m) { super(m); this.name = 'RechteFehler'; this.code = 'keine_rechte'; }
}

export function familie(agent) {
  const a = String(agent || '').toLowerCase().trim();
  const basis = a.split(/[:@/]/)[0];
  return FAMILIEN_ALIASE[a] || FAMILIEN_ALIASE[basis] || null;
}

export function sichereTabellen(g) {
  g.db.exec(`CREATE TABLE IF NOT EXISTS agent_rechte (agent TEXT PRIMARY KEY, rechte TEXT NOT NULL, geaendert_am TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS agent_protokoll (nr INTEGER PRIMARY KEY AUTOINCREMENT, zeit TEXT NOT NULL, agent TEXT NOT NULL, werkzeug TEXT NOT NULL,
      art TEXT, ziel TEXT, erlaubt INTEGER NOT NULL, hinweis TEXT, vorher TEXT);
    CREATE INDEX IF NOT EXISTS idx_agent_protokoll_agent ON agent_protokoll (agent, nr);`);
}

function normalisiere(r) {
  const out = { ...STANDARD_UNBEKANNT, ...r };
  if (!SCHREIBSTUFEN.includes(out.schreiben)) out.schreiben = 'nein';
  out.ordner = (out.ordner || []).map((o) => String(o).replace(/^\/+|\/+$/g, '')).filter(Boolean);
  out.projekte = (out.projekte || []).map(String).filter(Boolean);
  out.lesen = out.lesen !== false; out.loeschen = !!out.loeschen; out.privat = !!out.privat;
  return out;
}

export function rechteFuer(g, agent) {
  sichereTabellen(g);
  const name = String(agent || 'unbekannt');
  const fam = familie(name);
  const basis = fam ? STANDARD_BEKANNT : STANDARD_UNBEKANNT;
  const zeile = g.db.prepare('SELECT rechte FROM agent_rechte WHERE agent = ?').get(name)
    || (fam ? g.db.prepare('SELECT rechte FROM agent_rechte WHERE agent = ?').get(fam) : null);
  return { agent: name, familie: fam, ...normalisiere({ ...basis, ...(zeile ? JSON.parse(zeile.rechte) : {}) }), eigene: !!zeile };
}

export function rechteSetzen(g, agent, rechte) {
  sichereTabellen(g);
  const alt = rechteFuer(g, agent);
  const { agent: _a, familie: _f, eigene: _e, ...rest } = { ...alt, ...rechte };
  const neu = normalisiere(rest);
  g.db.prepare('INSERT INTO agent_rechte (agent, rechte, geaendert_am) VALUES (?, ?, ?) ON CONFLICT(agent) DO UPDATE SET rechte = excluded.rechte, geaendert_am = excluded.geaendert_am')
    .run(String(agent), JSON.stringify(neu), jetzt());
  return rechteFuer(g, agent);
}

export function rechteZuruecksetzen(g, agent) {
  sichereTabellen(g);
  g.db.prepare('DELETE FROM agent_rechte WHERE agent = ?').run(String(agent));
  return rechteFuer(g, agent);
}

export function alleRechte(g) {
  sichereTabellen(g);
  const namen = new Set([...BEKANNTE_FAMILIE, ...g.db.prepare('SELECT agent FROM agent_rechte').all().map((r) => r.agent),
    ...g.db.prepare('SELECT DISTINCT agent FROM agent_protokoll').all().map((r) => r.agent)]);
  return [...namen].sort().map((a) => rechteFuer(g, a));
}

/**
 * Prüft eine Aktion. aktion: lesen | anlegen | ergaenzen | aendern | loeschen.
 * ziel: { eintrag?, pfad?, projekt?, quelle? } (quelle = eigene Quelle des Agenten).
 * Gibt { erlaubt, grund } zurück.
 */
export function darf(rechte, aktion, ziel = {}) {
  const e = ziel.eintrag;
  const pfad = ziel.pfad ?? e?.metadaten?.pfad ?? null;
  const projekt = ziel.projekt ?? e?.projekt ?? null;
  if (!rechte.lesen) return { erlaubt: false, grund: 'kein Leserecht' };
  if (e?.vertraulich === 'privat' && !rechte.privat) return { erlaubt: false, grund: 'private Einträge sind gesperrt' };
  if (rechte.projekte.length && projekt && !rechte.projekte.includes(projekt)) return { erlaubt: false, grund: `Projekt ${projekt} ist nicht freigegeben` };
  if (rechte.ordner.length && pfad && !rechte.ordner.some((o) => pfad === o || pfad.startsWith(`${o}/`))) return { erlaubt: false, grund: `Ordner von ${pfad} ist nicht freigegeben` };
  if (aktion === 'lesen') return { erlaubt: true };
  const eigen = !!(e && ziel.quelle && e.quelle === ziel.quelle);
  if (aktion === 'anlegen' || aktion === 'ergaenzen') {
    return rechte.schreiben === 'nein' ? { erlaubt: false, grund: 'Schreibstufe „nein“' } : { erlaubt: true };
  }
  if (aktion === 'aendern') {
    if (rechte.schreiben === 'aendern') return { erlaubt: true };
    if (rechte.schreiben === 'ergaenzen' && (eigen || !e)) return { erlaubt: true };
    return { erlaubt: false, grund: rechte.schreiben === 'nein' ? 'Schreibstufe „nein“' : 'fremden Text überschreiben braucht „ändern“' };
  }
  if (aktion === 'loeschen') {
    if (!rechte.loeschen) return { erlaubt: false, grund: 'kein Löschrecht' };
    if (e && !eigen && rechte.schreiben !== 'aendern') return { erlaubt: false, grund: 'Fremdes löschen braucht zusätzlich „ändern“' };
    return { erlaubt: true };
  }
  return { erlaubt: false, grund: `unbekannte Aktion ${aktion}` };
}

export function protokolliere(g, { agent, werkzeug, art = null, ziel = null, erlaubt = true, hinweis = null, vorher = null }) {
  sichereTabellen(g);
  g.db.prepare('INSERT INTO agent_protokoll (zeit, agent, werkzeug, art, ziel, erlaubt, hinweis, vorher) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(jetzt(), String(agent), werkzeug, art, ziel == null ? null : String(ziel).slice(0, 300), erlaubt ? 1 : 0, hinweis ? String(hinweis).slice(0, 500) : null, vorher ? String(vorher).slice(0, 4000) : null);
  const n = g.db.prepare('SELECT MAX(nr) AS m FROM agent_protokoll').get().m;
  if (n > MAX_PROTOKOLL) g.db.prepare('DELETE FROM agent_protokoll WHERE nr <= ?').run(n - MAX_PROTOKOLL);
}

export function protokoll(g, { agent, limit = 200 } = {}) {
  sichereTabellen(g);
  return g.db.prepare(`SELECT * FROM agent_protokoll ${agent ? 'WHERE agent = ?' : ''} ORDER BY nr DESC LIMIT ?`).all(...(agent ? [agent, limit] : [limit])).map((r) => ({ ...r, erlaubt: !!r.erlaubt }));
}
