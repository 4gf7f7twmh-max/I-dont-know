// Reine Textfunktionen für Entitäts-Notizen (Ordner Entitäten/).
//
// ---
// myzel-id: e_…
// entitaet: person
// ---
// ## Beobachtungen
//
// - [rolle] Entwickelt ein Projekt #projekt (seit 2026)
// - Nutzt einen Laptop (seit 2024, bis 2026-11-30)
//
// ## Beziehungen
//
// - entwickelt [[Projekt X]]
// - arbeitet_mit [[Werkzeug Y]] (über MCP)
//
// Beobachtung = Listenpunkt (optional [kategorie] vorn, #tags, Kontext (…) am Ende; Zeit im Kontext: seit, ab, bis).
// Beziehung = Listenpunkt unter „Beziehungen“: <typ> [[Ziel]] (kontext). Englische Überschriften werden erkannt.
import { kontextZeit } from './zeit.js';

export const UEBERSCHRIFT_BEOBACHTUNGEN = 'Beobachtungen';
export const UEBERSCHRIFT_BEZIEHUNGEN = 'Beziehungen';
const NAMEN = {
  beobachtungen: /^(beobachtungen|observations)$/i,
  beziehungen: /^(beziehungen|relations|relationen)$/i,
};

function findeAbschnitt(zeilen, art) {
  const start = zeilen.findIndex((z) => { const m = z.match(/^#{1,6}\s+(.+?)\s*#*\s*$/); return m && NAMEN[art].test(m[1].trim()); });
  if (start < 0) return null;
  const ebene = zeilen[start].match(/^(#+)/)[1].length;
  let ende = zeilen.length;
  for (let i = start + 1; i < zeilen.length; i++) {
    const m = zeilen[i].match(/^(#{1,6})\s/);
    if (m && m[1].length <= ebene) { ende = i; break; }
  }
  return { start, ende };
}

const LISTE = /^\s*[-*+]\s+(.*)$/;

export function parseBeobachtung(zeile) {
  let t = zeile.trim();
  let kategorie = null, kontext = null;
  const k = t.match(/^\[([^\]]+)\]\s*/);
  if (k) { kategorie = k[1].trim(); t = t.slice(k[0].length); }
  const kx = t.match(/\s*\(([^()]*)\)\s*$/);
  if (kx) { kontext = kx[1].trim(); t = t.slice(0, kx.index); }
  const tags = [...t.matchAll(/(^|\s)#([\p{L}\p{N}_\-/]+)/gu)].map((m) => m[2]).filter((x) => !/^\d+$/.test(x));
  return { text: t.trim(), kategorie, kontext, tags, zeit: kontextZeit(kontext) };
}

export function formatBeobachtung({ text, kategorie, kontext }) {
  return `- ${kategorie ? `[${kategorie}] ` : ''}${String(text).trim()}${kontext ? ` (${kontext})` : ''}`;
}

export function beobachtungenLesen(koerper) {
  const zeilen = String(koerper || '').split('\n');
  const a = findeAbschnitt(zeilen, 'beobachtungen');
  if (!a) return [];
  const out = [];
  for (let i = a.start + 1; i < a.ende; i++) {
    const m = zeilen[i].match(LISTE);
    if (m && m[1].trim()) out.push({ ...parseBeobachtung(m[1]), zeile: i + 1, roh: m[1] });
  }
  return out;
}

const BEZ = /^([\p{L}\p{N}_\-:]+)\s+\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\](?:\s*\(([^()]*)\))?\s*$/u;

export function parseBeziehung(zeile) {
  const m = String(zeile).trim().match(BEZ);
  if (!m) return null;
  const kontext = m[3]?.trim() || null;
  return { typ: m[1], ziel: m[2].trim(), kontext, zeit: kontextZeit(kontext) };
}

export function formatBeziehung({ typ, ziel, kontext }) {
  return `- ${typ} [[${ziel}]]${kontext ? ` (${kontext})` : ''}`;
}

export function beziehungenLesen(koerper) {
  const zeilen = String(koerper || '').split('\n');
  const a = findeAbschnitt(zeilen, 'beziehungen');
  if (!a) return [];
  const out = [];
  for (let i = a.start + 1; i < a.ende; i++) {
    const m = zeilen[i].match(LISTE);
    if (!m) continue;
    const b = parseBeziehung(m[1]);
    if (b) out.push({ ...b, zeile: i + 1 });
  }
  return out;
}

function fuegeInAbschnittEin(koerper, art, zeile) {
  const zeilen = String(koerper || '').replace(/\s+$/, '').split('\n');
  const a = findeAbschnitt(zeilen, art);
  if (!a) {
    const titel = art === 'beobachtungen' ? UEBERSCHRIFT_BEOBACHTUNGEN : UEBERSCHRIFT_BEZIEHUNGEN;
    const teile = zeilen.join('\n').trim() ? [zeilen.join('\n'), ''] : [];
    // Beobachtungen vor Beziehungen
    if (art === 'beobachtungen') {
      const bz = findeAbschnitt(zeilen, 'beziehungen');
      if (bz) {
        const vor = zeilen.slice(0, bz.start).join('\n').replace(/\s+$/, '');
        const nach = zeilen.slice(bz.start).join('\n');
        return `${vor ? vor + '\n\n' : ''}## ${titel}\n\n${zeile}\n\n${nach}\n`;
      }
    }
    return `${teile.join('\n')}## ${titel}\n\n${zeile}\n`;
  }
  let letzte = a.start;
  for (let i = a.start + 1; i < a.ende; i++) if (zeilen[i].match(LISTE)) letzte = i;
  if (letzte === a.start) {
    zeilen.splice(a.start + 1, 0, '', zeile);
  } else zeilen.splice(letzte + 1, 0, zeile);
  return zeilen.join('\n') + '\n';
}

export function beobachtungHinzufuegen(koerper, beobachtung) {
  const b = typeof beobachtung === 'string' ? parseBeobachtung(beobachtung) : beobachtung;
  const vorhanden = beobachtungenLesen(koerper).some((x) => x.text.toLowerCase() === b.text.toLowerCase() && (x.kontext || '') === (b.kontext || ''));
  if (vorhanden) return koerper;
  return fuegeInAbschnittEin(koerper, 'beobachtungen', formatBeobachtung(b));
}

function zeileEntfernen(koerper, zeilenNr) {
  const z = String(koerper).split('\n');
  z.splice(zeilenNr - 1, 1);
  return z.join('\n');
}

export function beobachtungEntfernen(koerper, text) {
  const t = String(text).trim().toLowerCase();
  const b = beobachtungenLesen(koerper).find((x) => x.text.toLowerCase() === t || x.roh.trim().toLowerCase() === t);
  return b ? zeileEntfernen(koerper, b.zeile) : koerper;
}

function kontextMit(kontext, zusatz) {
  return kontext ? `${kontext}, ${zusatz}` : zusatz;
}

/** Beendet die alte Beobachtung (bis) und fügt die neue an (seit). */
export function beobachtungErsetzen(koerper, alt, neu, { datum = new Date().toISOString().slice(0, 10) } = {}) {
  const t = String(alt).trim().toLowerCase();
  const b = beobachtungenLesen(koerper).find((x) => x.text.toLowerCase() === t);
  if (!b) return { text: koerper, gefunden: false };
  const zeilen = koerper.split('\n');
  zeilen[b.zeile - 1] = formatBeobachtung({ text: b.text, kategorie: b.kategorie, kontext: kontextMit(b.kontext, `bis ${datum}`) });
  const nb = typeof neu === 'string' ? parseBeobachtung(neu) : neu;
  const text = fuegeInAbschnittEin(zeilen.join('\n'), 'beobachtungen', formatBeobachtung({ ...nb, kategorie: nb.kategorie ?? b.kategorie, kontext: kontextMit(nb.kontext, `seit ${datum}`) }));
  return { text, gefunden: true };
}

export function beziehungHinzufuegen(koerper, { typ, ziel, kontext }) {
  const vorhanden = beziehungenLesen(koerper).some((x) => x.typ === typ && x.ziel.toLowerCase() === String(ziel).toLowerCase() && !x.zeit.gueltig_bis);
  if (vorhanden) return koerper;
  return fuegeInAbschnittEin(koerper, 'beziehungen', formatBeziehung({ typ, ziel, kontext }));
}

export function beziehungEntfernen(koerper, { typ, ziel }) {
  const b = beziehungenLesen(koerper).find((x) => (!typ || x.typ === typ) && x.ziel.toLowerCase() === String(ziel).toLowerCase());
  return b ? zeileEntfernen(koerper, b.zeile) : koerper;
}

export function beziehungBeenden(koerper, { typ, ziel, datum = new Date().toISOString().slice(0, 10) }) {
  const b = beziehungenLesen(koerper).find((x) => x.typ === typ && x.ziel.toLowerCase() === String(ziel).toLowerCase() && !x.zeit.gueltig_bis);
  if (!b) return { text: koerper, gefunden: false };
  const zeilen = koerper.split('\n');
  zeilen[b.zeile - 1] = formatBeziehung({ typ: b.typ, ziel: b.ziel, kontext: kontextMit(b.kontext, `bis ${datum}`) });
  return { text: zeilen.join('\n'), gefunden: true };
}

export function entitaetsKoerper({ beobachtungen = [], beziehungen = [] } = {}) {
  let k = '';
  for (const b of beobachtungen) k = beobachtungHinzufuegen(k, b);
  for (const b of beziehungen) k = beziehungHinzufuegen(k, b);
  return k || `## ${UEBERSCHRIFT_BEOBACHTUNGEN}\n\n`;
}
