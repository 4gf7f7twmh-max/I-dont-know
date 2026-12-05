// Gültigkeit (Welt) getrennt von Systemzeit. Konzept nach Graphiti, eigener Code.
// Systemzeit: erstellt_am, beendet_am (wann das Netz das Ende erfahren hat).
// Gültigkeit: gueltig_ab, gueltig_bis (wann es in der Welt gilt). Fehlt eine Seite, ist sie offen.
import { GedaechtnisFehler, jetzt } from './store.js';

const utc = (j, m = 0, t = 1) => new Date(Date.UTC(j, m, t));

/**
 * Liest ein Datum und liefert den Bereich, den es abdeckt: { von, bisExkl, genau }.
 * JJJJ, JJJJ-MM, JJJJ-MM-TT, TT.MM.JJJJ, MM.JJJJ, ISO-Zeitstempel.
 * Ein Datum gilt den ganzen Tag/Monat/Jahr; ein Zeitstempel ist ein Punkt.
 */
export function datumBereich(eingabe) {
  if (eingabe == null || eingabe === '') return null;
  if (eingabe instanceof Date) return isNaN(eingabe) ? null : { von: eingabe, bisExkl: eingabe, genau: true };
  const s = String(eingabe).trim();
  let m;
  if ((m = s.match(/^(\d{4})$/))) return { von: utc(+m[1]), bisExkl: utc(+m[1] + 1) };
  if ((m = s.match(/^(\d{4})-(\d{1,2})$/))) return { von: utc(+m[1], +m[2] - 1), bisExkl: utc(+m[1], +m[2]) };
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) return { von: utc(+m[1], +m[2] - 1, +m[3]), bisExkl: utc(+m[1], +m[2] - 1, +m[3] + 1) };
  if ((m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/))) return { von: utc(+m[3], +m[2] - 1, +m[1]), bisExkl: utc(+m[3], +m[2] - 1, +m[1] + 1) };
  if ((m = s.match(/^(\d{1,2})\.(\d{4})$/))) return { von: utc(+m[2], +m[1] - 1), bisExkl: utc(+m[2], +m[1]) };
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
    const d = new Date(s);
    if (!isNaN(d)) return { von: d, bisExkl: d, genau: true };
  }
  return null;
}

export const parseDatum = (s) => datumBereich(s)?.von || null;

function stichtagDate(stichtag) {
  if (stichtag == null) return new Date();
  if (stichtag instanceof Date) return stichtag;
  const b = datumBereich(stichtag);
  if (!b) throw new GedaechtnisFehler(`Unbekanntes Datum "${stichtag}"`);
  // Ein Tag als Stichtag meint dessen Ende (alles, was an dem Tag galt)
  return b.genau ? b.von : new Date(b.bisExkl.getTime() - 1);
}

/** Gilt ein Zeitraum am Stichtag? */
export function giltAm({ gueltig_ab, gueltig_bis } = {}, stichtag) {
  return zeitStatus({ gueltig_ab, gueltig_bis }, stichtag) === 'gilt';
}

/** 'gilt' | 'kuenftig' | 'vorbei' */
export function zeitStatus({ gueltig_ab, gueltig_bis } = {}, stichtag) {
  const t = stichtagDate(stichtag).getTime();
  const ab = datumBereich(gueltig_ab);
  if (ab && t < ab.von.getTime()) return 'kuenftig';
  const bis = datumBereich(gueltig_bis);
  if (bis) {
    const ende = bis.genau ? bis.von.getTime() : bis.bisExkl.getTime();
    if (t >= ende) return 'vorbei';
  }
  return 'gilt';
}

export function zeitVonEintrag(e) {
  const z = e?.metadaten?.zeit || {};
  return { gueltig_ab: z.gueltig_ab ?? null, gueltig_bis: z.gueltig_bis ?? null, beendet_am: z.beendet_am ?? null };
}

export function eintragGiltAm(e, stichtag) { return giltAm(zeitVonEintrag(e), stichtag); }
export function eintragZeitStatus(e, stichtag) { return zeitStatus(zeitVonEintrag(e), stichtag); }

export function kanteGiltAm(k, stichtag) {
  if (stichtag != null) {
    const t = stichtagDate(stichtag).toISOString();
    if (k.erstellt_am && k.erstellt_am > t) return false;
  }
  return giltAm({ gueltig_ab: k.gueltig_ab, gueltig_bis: k.gueltig_bis }, stichtag);
}

/** Zeitangaben aus einem Kontext wie „(seit 2024, bis 2026-11-30)“ oder „ab 2025-01“. */
export function kontextZeit(text) {
  const out = {};
  const s = String(text || '');
  const datum = String.raw`(\d{4}-\d{1,2}-\d{1,2}(?:T[\d:.]+Z?)?|\d{4}-\d{1,2}|\d{1,2}\.\d{1,2}\.\d{4}|\d{1,2}\.\d{4}|\d{4})`;
  const ab = s.match(new RegExp(String.raw`\b(?:seit|ab|since|from)\s+` + datum, 'i'));
  const bis = s.match(new RegExp(String.raw`\b(?:bis|until|till|to)\s+` + datum, 'i'));
  if (ab) out.gueltig_ab = ab[1];
  if (bis) out.gueltig_bis = bis[1];
  return out;
}

function vortag(datum) {
  const b = datumBereich(datum);
  if (!b) return datum;
  if (b.genau) return b.von.toISOString();
  const d = new Date(b.von.getTime() - 86400_000);
  if (/^\d{4}$/.test(datum)) return String(+datum - 1);
  if (/^\d{4}-\d{1,2}$/.test(datum)) return d.toISOString().slice(0, 7);
  return d.toISOString().slice(0, 10);
}

/** Beendet den alten Fakt (gültig bis) und legt den neuen an (gültig ab). Nichts wird gelöscht. */
export function faktErsetzen(g, altId, neu = {}, { ab, quelle, herkunft = 'ki' } = {}) {
  return g.transaktion(() => {
    const alt = g.holen(altId);
    if (!alt) throw new GedaechtnisFehler(`Eintrag ${altId} nicht gefunden`, 'nicht_gefunden');
    const zeitpunkt = jetzt();
    const neuerEintrag = g.speichern({
      art: neu.art || alt.art, titel: neu.titel || alt.titel, inhalt: neu.inhalt ?? '', projekt: neu.projekt || alt.projekt,
      tags: neu.tags || alt.tags, quelle: quelle || neu.quelle || alt.quelle, vertraulich: neu.vertraulich || alt.vertraulich,
      metadaten: { ...(neu.metadaten || {}), zeit: { gueltig_ab: ab || zeitpunkt, ersetzt: alt.id } },
    });
    const altZeit = { ...(alt.metadaten.zeit || {}), gueltig_bis: ab ? vortag(ab) : zeitpunkt, beendet_am: zeitpunkt, abgeloest_durch: neuerEintrag.id };
    g.aktualisieren(alt.id, { metadaten: { zeit: altZeit } }, { herkunft });
    g.verknuepfen(neuerEintrag.id, alt.id, 'ersetzt', { herkunft, gueltig_ab: ab || zeitpunkt });
    return { alt: g.holen(alt.id), neu: g.holen(neuerEintrag.id) };
  });
}

export function relationBeenden(g, von, zu, beziehung, { bis } = {}) {
  const k = g.verknuepfung(von, zu, beziehung);
  if (!k) throw new GedaechtnisFehler('Verknüpfung nicht gefunden', 'nicht_gefunden');
  const zeitpunkt = jetzt();
  g.verknuepfungZeitSetzen(von, zu, beziehung, { gueltig_bis: bis || zeitpunkt, beendet_am: zeitpunkt });
  return g.verknuepfung(von, zu, beziehung);
}

/** Geschichte eines Eintrags: Anlage, Änderungen, Ersetzungen, Kanten mit Zeiten. */
export function zeitVerlauf(g, id) {
  const e = g.holen(id);
  if (!e) throw new GedaechtnisFehler(`Eintrag ${id} nicht gefunden`, 'nicht_gefunden');
  const ereignisse = [{ zeit: e.erstellt_am, art: 'angelegt', titel: e.titel }];
  const z = zeitVonEintrag(e);
  if (z.gueltig_ab) ereignisse.push({ zeit: z.gueltig_ab, art: 'gilt_ab' });
  if (z.gueltig_bis) ereignisse.push({ zeit: z.gueltig_bis, art: 'gilt_bis', durch: e.metadaten.zeit?.abgeloest_durch });
  for (const v of g.db.prepare('SELECT version, zeit, herkunft, grund FROM versionen WHERE eintrag_id = ? ORDER BY version').all(id)) {
    ereignisse.push({ zeit: v.zeit, art: 'version', version: v.version, herkunft: v.herkunft, grund: v.grund });
  }
  for (const k of g.verknuepfungenVon(id)) {
    const anderer = k.richtung === 'aus' ? k.zu_id : k.von_id;
    ereignisse.push({ zeit: k.gueltig_ab || k.erstellt_am, art: 'kante', beziehung: k.beziehung, richtung: k.richtung, mit: anderer, titel: g.holen(anderer)?.titel });
    if (k.gueltig_bis) ereignisse.push({ zeit: k.gueltig_bis, art: 'kante_beendet', beziehung: k.beziehung, mit: anderer });
  }
  // Kette der Fassungen
  const kette = [];
  let cur = e;
  const gesehen = new Set();
  while (cur?.metadaten?.zeit?.ersetzt && !gesehen.has(cur.id)) { gesehen.add(cur.id); cur = g.holen(cur.metadaten.zeit.ersetzt); if (cur) kette.push({ id: cur.id, titel: cur.titel }); }
  ereignisse.sort((a, b) => String(a.zeit).localeCompare(String(b.zeit)));
  return { eintrag: { id: e.id, titel: e.titel, ...z }, ereignisse, fruehereFassungen: kette };
}
