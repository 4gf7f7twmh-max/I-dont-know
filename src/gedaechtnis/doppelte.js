// Gleiche Fragen/Einträge erkennen, nur einmal speichern, Wiederholungen verstärken.
import { trigrammVektor, kosinus } from './vektoren.js';
import { FUELLWOERTER } from './begriffe.js';

export const SCHWELLE = { aufgabe: 0.9, standard: 0.93 };
export const UMFORMULIERUNG_SCHWELLE = 0.88; // mit Ollama-Vektoren: nur Hinweis / verwandt
const KURZ = 3;

export function normalisiere(text) {
  return String(text || '').toLowerCase().normalize('NFC')
    .replace(/\bwie\s+viel(e?)\b/g, 'wieviel$1')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ').trim();
}

const ZEIT = /\b(jetzt|heute|heutig\w*|aktuell\w*|gerade|momentan|derzeit|zurzeit|morgen|gestern|wetter|uhrzeit|wie\s+sp[äa]t|neueste\w*|neuste\w*|letzte\w*\s+(nachricht|news|stand)|diese\s+woche|dieses\s+jahr|now|today|tonight|current\w*|latest|weather|this\s+week|right\s+now)\b/iu;
export const istZeitabhaengig = (text) => ZEIT.test(String(text || ''));

function inhaltsWoerterVon(text) {
  return normalisiere(text).split(' ').filter((w) => w.length >= 2 && !FUELLWOERTER.has(w));
}

function abstand(a, b) {
  if (Math.abs(a.length - b.length) > 1) return 2;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return d[a.length][b.length];
}

function wortKommtVor(w, liste) {
  return liste.some((x) => x === w || (w.length >= 5 && x.length >= 5 && abstand(w, x) <= 1) || (w.length >= 6 && (x.startsWith(w.slice(0, -2)) || w.startsWith(x.slice(0, -2))) && Math.abs(w.length - x.length) <= 2));
}

/** Vergleicht zwei Texte; liefert { gleich, aehnlichkeit, grund }. */
export function vergleiche(a, b, { art = 'standard' } = {}) {
  const na = normalisiere(a), nb = normalisiere(b);
  if (!na || !nb) return { gleich: false, aehnlichkeit: 0 };
  if (na === nb) return { gleich: true, aehnlichkeit: 1, grund: 'gleich' };
  const wa = inhaltsWoerterVon(a), wb = inhaltsWoerterVon(b);
  if (wa.length < KURZ || wb.length < KURZ) return { gleich: false, aehnlichkeit: 0, grund: 'kurz' };
  const s = kosinus(trigrammVektor(na), trigrammVektor(nb));
  const schwelle = SCHWELLE[art] ?? SCHWELLE.standard;
  if (s < schwelle) return { gleich: false, aehnlichkeit: s };
  const alle = wa.every((w) => wortKommtVor(w, wb)) && wb.every((w) => wortKommtVor(w, wa));
  return { gleich: alle, aehnlichkeit: s, grund: alle ? 'aehnlich' : 'inhaltswort' };
}

function vergleichsText(e) {
  return e.art === 'aufgabe' ? e.titel + (e.inhalt && e.inhalt !== e.titel ? ` ${e.inhalt}` : '') : `${e.titel}\n${e.inhalt || ''}`;
}

/** Findet einen gleichen vorhandenen Eintrag. */
export function findeDoppelt(g, kandidat) {
  const art = kandidat.art || 'kontext';
  const projekt = kandidat.projekt || 'allgemein';
  const privat = kandidat.vertraulich === 'privat';
  const treffer = g.suchen(kandidat.titel, { limit: 20, art, projekt, maxVertraulich: privat ? 'privat' : 'intern' });
  for (const e of treffer) {
    if (e.projekt !== projekt) continue;
    if ((e.vertraulich === 'privat') !== privat) continue;
    if (e.metadaten?.zeit?.beendet_am) continue;
    const v = vergleiche(vergleichsText(kandidat), vergleichsText(e), { art: art === 'aufgabe' ? 'aufgabe' : 'standard' });
    if (v.gleich) return { eintrag: e, ...v };
  }
  return null;
}

/** Wiederholung zählen, Bestätiger merken. */
export function verstaerke(g, id, quelle) {
  const e = g.holen(id);
  const bestaetigt = new Set(e.metadaten?.bestaetigt_von || []);
  if (quelle) bestaetigt.add(quelle);
  return g.aktualisieren(id, { metadaten: { wiederholt: (e.metadaten?.wiederholt || 0) + 1, bestaetigt_von: [...bestaetigt] } }, { zeitBehalten: true });
}

export function speichernOhneDoppelte(g, eintrag) {
  const d = findeDoppelt(g, eintrag);
  if (d) return { eintrag: verstaerke(g, d.eintrag.id, eintrag.quelle), doppelt: true, aehnlichkeit: d.aehnlichkeit };
  return { eintrag: g.speichern(eintrag), doppelt: false };
}

/** Umformulierungen über Bedeutungsvektoren (nur Hinweis). */
export async function umformulierungen(vektorSuche, text, { ohne = [], limit = 3 } = {}) {
  if (!vektorSuche || vektorSuche.einbetter.lokal) return [];
  try {
    const r = await vektorSuche.vektorSuche(text, { limit: limit + ohne.length, art: 'aufgabe' });
    return r.filter((e) => !ohne.includes(e.id) && e.aehnlichkeit >= UMFORMULIERUNG_SCHWELLE).slice(0, limit);
  } catch { return []; }
}
