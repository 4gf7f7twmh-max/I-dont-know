// Verfahren themen-v1: Cluster-Hierarchie Bereich → Thema → Eintrag.
// Nähe aus gespeicherten Vektoren, Titel-Trigrammen (auch für Private, ohne Inhalt),
// echten Verknüpfungen (stark) und gleichem Projekt (schwach); z-standardisiert.
// Hierarchisches Clustern (Average Linkage, Nearest-Neighbor-Chain, O(n²)), zweimal geschnitten.
import { FUELLWOERTER } from '../gedaechtnis/begriffe.js';

export const VERFAHREN = 'themen-v1';
export const MAX_BEREICHE = 10;
export const BEREICH_SCHWELLE = 0.4;  // Standardabweichungen über dem Durchschnitt
export const THEMA_SCHWELLE = 1.0;
export const FARBTOENE = [212, 190, 234, 200, 250, 180, 222, 262, 196, 242];
export const GEWICHTE = { bedeutung: 0.85, titel: 0.15, faden: 1.6, projekt: 0.25 };

function titelTrigramme(titel) {
  const s = new Set();
  for (const w of String(titel || '').toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').split(/[^\p{L}\p{N}]+/u)) {
    if (w.length < 2) continue;
    const p = ` ${w} `;
    for (let i = 0; i + 3 <= p.length; i++) s.add(p.slice(i, i + 3));
  }
  return s;
}

function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let n = 0;
  const [k, g] = a.size < b.size ? [a, b] : [b, a];
  for (const x of k) if (g.has(x)) n++;
  return n / (a.size + b.size - n);
}

function zStandard(werte) {
  let s = 0, q = 0;
  for (const v of werte) { s += v; q += v * v; }
  const m = s / werte.length;
  const sd = Math.sqrt(Math.max(q / werte.length - m * m, 1e-12));
  for (let i = 0; i < werte.length; i++) werte[i] = (werte[i] - m) / sd;
  return werte;
}

const idx = (n, i, j) => (i < j ? i * n - (i * (i + 1)) / 2 + (j - i - 1) : j * n - (j * (j + 1)) / 2 + (i - j - 1));

/**
 * Nähe-Matrix (obere Dreiecksmatrix als Float32Array).
 * knoten: [{ id, titel, projekt, vektor?: Float32Array }], faeden: [[a, b]] (Indizes)
 */
export function naeheMatrix(knoten, faeden = [], { mitBedeutung } = {}) {
  const n = knoten.length;
  const m = (n * (n - 1)) / 2;
  const titel = new Float32Array(m);
  const tri = knoten.map((k) => titelTrigramme(k.titel));
  const hatVek = mitBedeutung ?? knoten.some((k) => k.vektor);
  const bedeutung = hatVek ? new Float32Array(m) : null;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const p = idx(n, i, j);
    titel[p] = jaccard(tri[i], tri[j]);
    if (bedeutung) {
      const a = knoten[i].vektor, b = knoten[j].vektor;
      if (a && b && a.length === b.length) { let s = 0; for (let d = 0; d < a.length; d++) s += a[d] * b[d]; bedeutung[p] = s; }
    }
  }
  zStandard(titel);
  const out = new Float32Array(m);
  if (bedeutung) {
    zStandard(bedeutung);
    for (let p = 0; p < m; p++) out[p] = GEWICHTE.bedeutung * bedeutung[p] + GEWICHTE.titel * titel[p];
  } else out.set(titel);
  for (const [a, b] of faeden) if (a !== b) out[idx(n, a, b)] += GEWICHTE.faden;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (knoten[i].projekt && knoten[i].projekt === knoten[j].projekt) out[idx(n, i, j)] += GEWICHTE.projekt;
  return zStandard(out);
}

/** Average Linkage über Nearest-Neighbor-Chain. Liefert Verschmelzungen [{ a, b, naehe, neu }]. */
export function clustern(n, naehe) {
  if (n < 2) return [];
  // Ähnlichkeit → Abstand; Kopie, weil wir aktualisieren
  const d = new Float64Array(naehe.length);
  for (let p = 0; p < naehe.length; p++) d[p] = -naehe[p];
  const groesse = new Int32Array(n).fill(1);
  const aktiv = new Uint8Array(n).fill(1);
  const label = Array.from({ length: n }, (_, i) => i);
  const merges = [];
  let naechstes = n;
  const D = (i, j) => d[idx(n, i, j)];
  const kette = [];
  let rest = n;
  while (rest > 1) {
    if (!kette.length) { for (let i = 0; i < n; i++) if (aktiv[i]) { kette.push(i); break; } }
    const a = kette[kette.length - 1];
    let b = -1, best = Infinity;
    const vorher = kette.length > 1 ? kette[kette.length - 2] : -1;
    for (let j = 0; j < n; j++) {
      if (j === a || !aktiv[j]) continue;
      const w = D(a, j);
      if (w < best || (w === best && j === vorher)) { best = w; b = j; }
    }
    if (b === vorher) {
      kette.pop(); kette.pop();
      // a und b verschmelzen; Ergebnis bleibt in min(a,b)
      const [x, y] = a < b ? [a, b] : [b, a];
      merges.push({ a: label[x], b: label[y], naehe: -best, neu: naechstes, groesse: groesse[x] + groesse[y] });
      for (let k = 0; k < n; k++) {
        if (!aktiv[k] || k === x || k === y) continue;
        d[idx(n, x, k)] = (groesse[x] * D(x, k) + groesse[y] * D(y, k)) / (groesse[x] + groesse[y]);
      }
      groesse[x] += groesse[y];
      aktiv[y] = 0;
      label[x] = naechstes++;
      rest--;
    } else kette.push(b);
  }
  return merges;
}

/** Schneidet den Baum: Verschmelzungen mit Nähe ≥ schwelle gelten. Liefert Gruppen als Index-Listen. */
export function schneiden(n, merges, schwelle) {
  const uf = Array.from({ length: n }, (_, i) => i);
  const finde = (x) => { while (uf[x] !== x) { uf[x] = uf[uf[x]]; x = uf[x]; } return x; };
  const rep = new Map();
  const vertreter = (l) => (l < n ? l : rep.get(l));
  for (const m of merges) {
    const ra = vertreter(m.a), rb = vertreter(m.b);
    rep.set(m.neu, ra);
    if (m.naehe >= schwelle) uf[finde(rb)] = finde(ra);
  }
  const gruppen = new Map();
  for (let i = 0; i < n; i++) {
    const r = finde(i);
    if (!gruppen.has(r)) gruppen.set(r, []);
    gruppen.get(r).push(i);
  }
  return [...gruppen.values()];
}

function begriffeAus(titel) {
  return String(titel || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3 && !FUELLWOERTER.has(w) && !/^\d+$/.test(w));
}

/** Namen per TF-IDF aus Titeln. */
export function benenne(gruppen, knoten) {
  const df = new Map();
  for (const k of knoten) for (const w of new Set(begriffeAus(k.titel))) df.set(w, (df.get(w) || 0) + 1);
  const N = knoten.length;
  return gruppen.map((g) => {
    const tf = new Map();
    for (const i of g) for (const w of begriffeAus(knoten[i].titel)) tf.set(w, (tf.get(w) || 0) + 1);
    const liste = [...tf.entries()].map(([w, f]) => ({ w, s: f * (Math.log((N + 1) / ((df.get(w) || 0) + 1)) + 1) }))
      .filter((x) => g.length === 1 || tf.get(x.w) > 1 || tf.size <= 3)
      .sort((a, b) => b.s - a.s || a.w.localeCompare(b.w));
    const begriffe = liste.slice(0, 5).map((x) => x.w);
    const gross = (w) => w.charAt(0).toUpperCase() + w.slice(1);
    const name = begriffe.length ? begriffe.slice(0, 2).map(gross).join(' · ') : (knoten[g[0]].titel || 'Ohne Titel').slice(0, 40);
    return { name, oberbegriff: begriffe[0] ? gross(begriffe[0]) : null, begriffe };
  });
}

function hashZahl(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

function mittlereNaehe(n, naehe, a, b) {
  let s = 0, z = 0;
  for (const i of a) for (const j of b) { if (i !== j) { s += naehe[idx(n, i, j)]; z++; } }
  return z ? s / z : -Infinity;
}

/**
 * Ganze Ableitung. knoten: [{ id, titel, projekt, erstellt_am, vektor? }], faeden: [[idA, idB]]
 * @returns {{ cluster, mitglieder }}
 */
export function leiteHierarchieAb(knoten, faeden = [], opts = {}) {
  const n = knoten.length;
  if (!n) return { cluster: [], mitglieder: [] };
  const pos = new Map(knoten.map((k, i) => [k.id, i]));
  const fi = faeden.map(([a, b]) => [pos.get(a), pos.get(b)]).filter(([a, b]) => a != null && b != null);
  let themen;
  let naehe = null;
  if (n === 1) themen = [[0]];
  else {
    naehe = naeheMatrix(knoten, fi, opts);
    themen = schneiden(n, clustern(n, naehe), opts.themaSchwelle ?? THEMA_SCHWELLE);
  }
  // Bereiche: Themen mit mittlerer Nähe ≥ BEREICH_SCHWELLE zusammenlegen (Average Linkage über Themen)
  let bereiche = themen.map((t) => [t]);
  const nahe = (x, y) => mittlereNaehe(n, naehe, x.flat(), y.flat());
  const zusammen = (grenze, bisAnzahl) => {
    for (;;) {
      if (bereiche.length <= 1) return;
      let best = -Infinity, bi = -1, bj = -1;
      for (let i = 0; i < bereiche.length; i++) for (let j = i + 1; j < bereiche.length; j++) {
        const s = nahe(bereiche[i], bereiche[j]);
        if (s > best) { best = s; bi = i; bj = j; }
      }
      if (bisAnzahl != null ? bereiche.length <= bisAnzahl : best < grenze) return;
      bereiche[bi] = [...bereiche[bi], ...bereiche[bj]];
      bereiche.splice(bj, 1);
    }
  };
  if (naehe) {
    zusammen(opts.bereichSchwelle ?? BEREICH_SCHWELLE);
    if (bereiche.length > MAX_BEREICHE) zusammen(-Infinity, MAX_BEREICHE);
  }
  // Benennen, IDs und Farbtöne am ältesten Eintrag
  const aeltester = (liste) => liste.reduce((a, b) => ((knoten[a].erstellt_am || '') + knoten[a].id <= (knoten[b].erstellt_am || '') + knoten[b].id ? a : b));
  const themenNamen = benenne(themen, knoten);
  const themaInfo = new Map(themen.map((t, i) => [t, { ...themenNamen[i], id: `t:${knoten[aeltester(t)].id}` }]));
  const bereichNamen = benenne(bereiche.map((b) => b.flat()), knoten);
  const cluster = [], mitglieder = [];
  const sortiert = bereiche.map((b, i) => ({ b, name: bereichNamen[i], anzahl: b.flat().length })).sort((x, y) => y.anzahl - x.anzahl || x.name.name.localeCompare(y.name.name));
  sortiert.forEach(({ b, name, anzahl }, bi) => {
    const alt = knoten[aeltester(b.flat())].id;
    const bid = `b:${alt}`;
    const farbton = FARBTOENE[hashZahl(alt) % FARBTOENE.length];
    cluster.push({ id: bid, ebene: 'bereich', eltern: null, name: name.name, oberbegriff: name.oberbegriff, begriffe: name.begriffe, farbton, anzahl, reihe: bi });
    [...b].sort((x, y) => y.length - x.length).forEach((t) => {
      const ti = themaInfo.get(t);
      cluster.push({ id: ti.id, ebene: 'thema', eltern: bid, name: ti.name, oberbegriff: ti.oberbegriff, begriffe: ti.begriffe, farbton, anzahl: t.length, reihe: cluster.length });
      for (const i of t) mitglieder.push({ eintrag: knoten[i].id, thema: ti.id, bereich: bid, reihe: mitglieder.length });
    });
  });
  return { cluster, mitglieder };
}
