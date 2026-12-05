// Relevanz berechnen (nie speichern), Abrufe zählen. Konzept nach mem0, eigener Code.
import { eintragZeitStatus } from './zeit.js';
import { GedaechtnisFehler } from './store.js';

export const ART_GRUNDWERTE = { fakt: 0.8, kontext: 0.8, notiz: 0.7, recherche: 0.7, ergebnis: 0.6, aufgabe: 0.4 };
export const HALBWERTSZEITEN = { aufgabe: 30, ergebnis: 90, recherche: 120, kontext: 180, fakt: 365, notiz: 365 }; // Tage
export const STUFEN = {
  dauerhaft: { faktor: 1.25, halbwert: Infinity },
  hoch: { faktor: 1.15, halbwert: 4 },
  normal: { faktor: 1, halbwert: 1 },
  niedrig: { faktor: 0.6, halbwert: 0.5 },
};
export const STUFEN_ALIASE = { wichtig: 'hoch', langfristig: 'dauerhaft', immer: 'dauerhaft', unwichtig: 'niedrig' };
export const GUELTIGKEITS_FAKTOREN = { gilt: 1, kuenftig: 0.6, vorbei: 0.3 };
export const VERDICHTET_FAKTOR = 0.3;
export const ZERFALL_BODEN = 0.25;
export const NUTZUNG_MAX = 1.25;
export const VERNETZUNG_MAX = 1.2;

const TAG = 86400_000;

export function sichereAbrufTabelle(g) {
  if (g._abrufTabelle) return;
  g.db.exec(`CREATE TABLE IF NOT EXISTS relevanz_abrufe (
    eintrag_id TEXT PRIMARY KEY REFERENCES eintraege(id) ON DELETE CASCADE,
    anzahl INTEGER NOT NULL DEFAULT 0,
    zuletzt TEXT NOT NULL
  )`);
  g._abrufTabelle = true;
}

export function normalisiereStufe(s) {
  if (s == null || s === '') return 'normal';
  const k = String(s).toLowerCase().trim();
  const stufe = STUFEN_ALIASE[k] || k;
  if (!STUFEN[stufe]) throw new GedaechtnisFehler(`Unbekannte Relevanz "${s}". Erlaubt: ${Object.keys(STUFEN).join(', ')}`);
  return stufe;
}

/** Abrufe ändern weder rev noch geaendert_am noch das Änderungsprotokoll. */
export function abrufMerken(g, ids) {
  if (!ids?.length) return;
  sichereAbrufTabelle(g);
  const st = g.db.prepare(`INSERT INTO relevanz_abrufe (eintrag_id, anzahl, zuletzt) VALUES (?, 1, ?)
    ON CONFLICT (eintrag_id) DO UPDATE SET anzahl = anzahl + 1, zuletzt = excluded.zuletzt`);
  const t = new Date().toISOString();
  try { g.transaktion(() => { for (const id of new Set(ids)) { if (g.holenRoh(id)) st.run(id, t); } }); }
  catch { /* Abrufe sind Nebensache */ }
}

export function abrufe(g, id) {
  sichereAbrufTabelle(g);
  const r = g.db.prepare('SELECT anzahl, zuletzt FROM relevanz_abrufe WHERE eintrag_id = ?').get(id);
  return r ? { anzahl: r.anzahl, zuletzt: r.zuletzt } : { anzahl: 0, zuletzt: null };
}

function grad(g, id) {
  return g.db.prepare("SELECT count(*) n FROM verknuepfungen WHERE (von_id = ? OR zu_id = ?) AND status = 'aktiv'").get(id, id).n;
}

/** Monoton steigend mit Abrufen, gedeckelt bei NUTZUNG_MAX. */
export const nutzungFaktor = (anzahl) => 1 + (NUTZUNG_MAX - 1) * (1 - 1 / (1 + anzahl / 4));
/** Monoton steigend mit dem Grad, gedeckelt bei VERNETZUNG_MAX. */
export const vernetzungFaktor = (n) => 1 + (VERNETZUNG_MAX - 1) * (1 - 1 / (1 + n / 5));

export function relevanzDetails(g, e, { stichtag = new Date() } = {}) {
  const stufeName = (() => { try { return normalisiereStufe(e.metadaten?.relevanz); } catch { return 'normal'; } })();
  const stufe = STUFEN[stufeName];
  const grundwert = ART_GRUNDWERTE[e.art] ?? 0.6;
  const ab = abrufe(g, e.id);
  const t = stichtag instanceof Date ? stichtag.getTime() : new Date(stichtag).getTime();
  const letzte = Math.max(Date.parse(e.geaendert_am) || 0, ab.zuletzt ? Date.parse(ab.zuletzt) : 0);
  const alter = Math.max(0, (t - letzte) / TAG);
  const hw = (HALBWERTSZEITEN[e.art] ?? 180) * stufe.halbwert;
  const zerfall = hw === Infinity ? 1 : ZERFALL_BODEN + (1 - ZERFALL_BODEN) * Math.pow(0.5, alter / hw);
  const nutzung = nutzungFaktor(ab.anzahl);
  const zeitStatus = eintragZeitStatus(e, stichtag);
  const gueltigkeit = GUELTIGKEITS_FAKTOREN[zeitStatus];
  const verdichtet = e.metadaten?.verdichtet_in ? VERDICHTET_FAKTOR : 1;
  const vernetzung = vernetzungFaktor(grad(g, e.id));
  const relevanz = Math.min(1, grundwert * stufe.faktor * zerfall * nutzung * gueltigkeit * verdichtet * vernetzung);
  return { relevanz, stufe: stufeName, grundwert, faktor: stufe.faktor, alterTage: alter, halbwertszeit: hw, zerfall, abrufe: ab.anzahl, nutzung, zeitStatus, gueltigkeit, verdichtet, vernetzung };
}

export function relevanzVon(g, e, opts) { return relevanzDetails(g, e, opts).relevanz; }

export function relevanzSetzen(g, id, stufe, { herkunft = 'mensch' } = {}) {
  const s = normalisiereStufe(stufe);
  return g.aktualisieren(id, { metadaten: { relevanz: s === 'normal' ? null : s } }, { herkunft });
}
