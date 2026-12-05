// netzHybrid: RRF(Volltext, Phrase, Vektor, Netz) × Relevanz, mit Erklärung je Treffer.
// Konzept nach Cognee, eigener Code.
import { rrf } from './vektoren.js';
import { relevanzVon } from './gewichtung.js';
import { eintragGiltAm } from './zeit.js';
import { vertraulichErlaubt } from './store.js';

export const NETZ_STANDARD = { saat: 5, schritte: 2, daempfung: 0.5, netzGewicht: 0.7, k: 60 };
export const RELEVANZ_ANTEIL = 0.3;

export async function netzHybrid(vs, frage, {
  limit = 10, projekt, art, maxVertraulich = 'intern', stichtag, anteil = RELEVANZ_ANTEIL, ...einst
} = {}) {
  const p = { ...NETZ_STANDARD, ...einst };
  const g = vs.g;
  const listen = await vs.hybridListen(frage, { limit: limit * 2, projekt, art, maxVertraulich });
  const stufe1 = rrf(listen, p.k);
  const netzListe = [];
  const netzInfo = new Map();
  if (vs.netzmodell && stufe1.length) {
    const start = new Map();
    for (const e of stufe1.slice(0, p.saat)) {
      if (e.vertraulich === 'privat') continue; // Private kommen nie über das Netz
      start.set(e.id, e.punkte * (0.5 + 0.5 * relevanzVon(g, e)));
    }
    const akt = vs.netzmodell.ausbreitung(start, { schritte: p.schritte, daempfung: p.daempfung, stichtag });
    const erlaubt = new Set(vertraulichErlaubt(maxVertraulich === 'privat' ? 'intern' : maxVertraulich));
    const arten = art ? new Set([].concat(art)) : null;
    const kandidaten = [];
    for (const [id, a] of akt) {
      const e = g.holen(id);
      if (!e || !erlaubt.has(e.vertraulich)) continue;
      if (projekt && e.projekt !== projekt) continue;
      if (arten && !arten.has(e.art)) continue;
      if (stichtag && !eintragGiltAm(e, stichtag)) continue;
      // Reihung nach Startwert (der Quelle) plus Aktivierung
      const wert = (start.get(a.ueber) || 0) + a.wert;
      kandidaten.push({ e, wert, a });
    }
    kandidaten.sort((x, y) => y.wert - x.wert);
    for (const { e, wert, a } of kandidaten.slice(0, limit * 2)) {
      netzListe.push(e);
      netzInfo.set(e.id, { ueber: a.ueber, titel: g.holen(a.ueber)?.titel || null, beziehung: a.beziehung, wert });
    }
  }
  const alle = rrf([...listen, { name: 'netz', eintraege: netzListe, gewicht: p.netzGewicht }], p.k);
  const bewertet = alle.map((e) => {
    const relevanz = relevanzVon(g, e, { stichtag: stichtag ? new Date(stichtag) : undefined });
    const wert = e.punkte * ((1 - anteil) + anteil * relevanz);
    const out = { ...e, relevanz, wert };
    if (netzInfo.has(e.id) && e.treffer.includes('netz')) out.netz = netzInfo.get(e.id);
    return out;
  });
  bewertet.sort((a, b) => b.wert - a.wert);
  return bewertet.slice(0, limit);
}
