// Abgeleitetes, nur lesendes Rechenmodell des Netzes (graphology).
// Gewichte, Nachbarschaft, Wege (Dijkstra), Ausbreitung, Zentralität, Platzhalter.
// Algorithmen selbst geschrieben, damit Filter für Privatsphäre, Typ und Richtung in jedem Schritt greifen.
import graphology from 'graphology';
import { kanteGiltAm, eintragGiltAm } from './zeit.js';

const { MultiDirectedGraph } = graphology;

export const BEZIEHUNGS_GEWICHTE = {
  ersetzt: 1, basiert_auf: 0.9, beantwortet: 0.9, eingebettet: 0.85, gehoert_zu: 0.8, verlinkt: 0.8, typisiert: 0.75,
  widerspricht: 0.7, verwandt: 0.6, semantisch: 0.5, thematisch: 0.45, projekt: 0.3, zeitlich: 0.2,
};
export const STATUS_FAKTOREN = { aktiv: 1, vorschlag: 0.5 }; // abgelehnt: nicht im Modell
export const HERKUNFT_FAKTOREN = { mensch: 1, datei: 1, import: 0.9, myzel: 0.9, ki: 0.8, automatisch: 0.7 };
export const BEENDET_FAKTOR = 0.5;
export const PLATZHALTER_STAERKE = 0.6;
export const MIN_GEWICHT = 0.01;

export const istPlatzhalter = (id) => typeof id === 'string' && id.startsWith('platzhalter:');

export function kantenTyp(k) {
  if (k.beziehung === 'verwandt' && k.grund && /^(memory|property):/.test(k.grund)) return 'typisiert';
  return k.beziehung;
}

export function kantenGewicht(k) {
  if (k.platzhalter) return PLATZHALTER_STAERKE;
  let g = (BEZIEHUNGS_GEWICHTE[kantenTyp(k)] ?? 0.5) * (STATUS_FAKTOREN[k.status] ?? 1) * (HERKUNFT_FAKTOREN[k.herkunft] ?? 0.9);
  if (k.beendet_am || k.gueltig_bis) g *= BEENDET_FAKTOR;
  if (typeof k.staerke === 'number' && k.staerke > 0 && k.staerke < 1) g *= k.staerke;
  return Math.max(MIN_GEWICHT, g);
}

class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(x) { const a = this.a; a.push(x); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop() {
    const a = this.a; const top = a[0]; const last = a.pop();
    if (a.length) { a[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } }
    return top;
  }
}

export class Netzmodell {
  constructor(gedaechtnis) {
    this.g = gedaechtnis;
    this.graph = new MultiDirectedGraph();
    this.stand = null;
    this.knotenRev = new Map();
    this.abgleiche = 0;
  }

  /** Abgleich über PRAGMA data_version / total_changes, inkrementell. */
  abgleichen() {
    const stand = this.g.datenStand();
    if (stand === this.stand) return false;
    this.stand = stand;
    this.abgleiche++;
    const gr = this.graph;
    // Knoten
    const gesehen = new Set();
    for (const r of this.g.db.prepare("SELECT id, titel, art, projekt, quelle, rev, erstellt_am, geaendert_am, metadaten FROM eintraege WHERE vertraulich != 'privat'").iterate()) {
      gesehen.add(r.id);
      if (this.knotenRev.get(r.id) === r.rev && gr.hasNode(r.id)) continue;
      let meta = {};
      try { meta = JSON.parse(r.metadaten); } catch { /* leer */ }
      const attr = { titel: r.titel, art: r.art, projekt: r.projekt, quelle: r.quelle, erstellt_am: r.erstellt_am, geaendert_am: r.geaendert_am, metadaten: { zeit: meta.zeit, relevanz: meta.relevanz, verdichtet_in: meta.verdichtet_in } };
      if (gr.hasNode(r.id)) gr.replaceNodeAttributes(r.id, attr); else gr.addNode(r.id, attr);
      this.knotenRev.set(r.id, r.rev);
    }
    for (const id of [...gr.nodes()]) {
      if (!gesehen.has(id) && !istPlatzhalter(id)) { gr.dropNode(id); this.knotenRev.delete(id); }
    }
    // Kanten
    const kanten = new Set();
    for (const k of this.g.db.prepare("SELECT * FROM verknuepfungen WHERE status != 'abgelehnt'").iterate()) {
      if (!gr.hasNode(k.von_id) || !gr.hasNode(k.zu_id)) continue;
      const schl = `${k.von_id}|${k.zu_id}|${k.beziehung}`;
      kanten.add(schl);
      const attr = { ...k, typ: kantenTyp(k) };
      attr.gewicht = kantenGewicht(attr);
      attr.kosten = 1 / attr.gewicht;
      if (gr.hasEdge(schl)) gr.replaceEdgeAttributes(schl, attr);
      else gr.addDirectedEdgeWithKey(schl, k.von_id, k.zu_id, attr);
    }
    // Platzhalter: Links auf nicht vorhandene Notizen, nur hier, nie als Eintrag oder Datei
    const platz = new Set();
    for (const l of this.g.db.prepare("SELECT von_id, ziel, ziel_klein, art FROM links WHERE ziel_id IS NULL AND art IN ('link','einbettung','property','markdown')").iterate()) {
      if (!gr.hasNode(l.von_id)) continue;
      const pid = `platzhalter:${l.ziel_klein}`;
      if (!gr.hasNode(pid)) gr.addNode(pid, { titel: l.ziel, art: 'platzhalter', platzhalter: true });
      platz.add(pid);
      const schl = `${l.von_id}|${pid}|verlinkt`;
      kanten.add(schl);
      if (!gr.hasEdge(schl)) {
        gr.addDirectedEdgeWithKey(schl, l.von_id, pid, { von_id: l.von_id, zu_id: pid, beziehung: 'verlinkt', typ: 'verlinkt', platzhalter: true, status: 'aktiv', herkunft: 'datei', gewicht: PLATZHALTER_STAERKE, kosten: 1 / PLATZHALTER_STAERKE });
      }
    }
    for (const e of [...gr.edges()]) if (!kanten.has(e)) gr.dropEdge(e);
    for (const n of [...gr.nodes()]) if (istPlatzhalter(n) && !platz.has(n)) gr.dropNode(n);
    return true;
  }

  #knotenOk(id, { stichtag, mitPlatzhaltern = true } = {}) {
    const a = this.graph.getNodeAttributes(id);
    if (a.platzhalter) return mitPlatzhaltern;
    if (stichtag != null) {
      const t = (stichtag instanceof Date ? stichtag : new Date(stichtag)).toISOString();
      if (a.erstellt_am > t && !/^\d{4}(-\d{2}){0,2}$/.test(String(stichtag))) return false;
      if (!eintragGiltAm(a, stichtag)) return false;
    }
    return true;
  }

  #kanteOk(attr, { stichtag, typen } = {}) {
    if (typen && !typen.includes(attr.typ) && !typen.includes(attr.beziehung)) return false;
    if (stichtag != null) {
      if (!kanteGiltAm(attr, stichtag)) return false;
      if (attr.beendet_am && attr.gueltig_bis == null) return false;
    }
    return true;
  }

  /** Nachbarn eines Knotens mit Filtern: [{ id, kante, gewicht, richtung }] */
  kantenVon(id, { richtung = 'beide', ...filter } = {}) {
    const out = [];
    const gr = this.graph;
    if (!gr.hasNode(id)) return out;
    if (richtung !== 'ein') gr.forEachOutEdge(id, (k, a, _q, ziel) => { if (this.#kanteOk(a, filter) && this.#knotenOk(ziel, filter)) out.push({ id: ziel, kante: k, attr: a, gewicht: a.gewicht, richtung: 'aus' }); });
    if (richtung !== 'aus') gr.forEachInEdge(id, (k, a, quelle) => { if (this.#kanteOk(a, filter) && this.#knotenOk(quelle, filter)) out.push({ id: quelle, kante: k, attr: a, gewicht: a.gewicht, richtung: 'ein' }); });
    return out;
  }

  knoten(id) { this.abgleichen(); return this.graph.hasNode(id) ? { id, ...this.graph.getNodeAttributes(id) } : null; }

  nachbarn(id, { tiefe = 1, limit = 50, ...filter } = {}) {
    this.abgleichen();
    if (!this.graph.hasNode(id)) return [];
    const besucht = new Map([[id, { tiefe: 0, gewicht: 1, ueber: [] }]]);
    let rand = [id];
    for (let t = 1; t <= tiefe && rand.length; t++) {
      const neu = [];
      for (const n of rand) {
        const basis = besucht.get(n);
        for (const nb of this.kantenVon(n, filter)) {
          const gw = basis.gewicht * nb.gewicht;
          const vorher = besucht.get(nb.id);
          if (!vorher) { besucht.set(nb.id, { tiefe: t, gewicht: gw, ueber: [...basis.ueber, { von: n, beziehung: nb.attr.beziehung, richtung: nb.richtung }] }); neu.push(nb.id); }
          else if (vorher.tiefe === t && gw > vorher.gewicht) { vorher.gewicht = gw; }
        }
      }
      rand = neu;
    }
    besucht.delete(id);
    return [...besucht.entries()].map(([nid, v]) => ({ id: nid, titel: this.graph.getNodeAttribute(nid, 'titel'), art: this.graph.getNodeAttribute(nid, 'art'), ...v }))
      .sort((a, b) => a.tiefe - b.tiefe || b.gewicht - a.gewicht).slice(0, limit);
  }

  /** Kürzester Weg nach Kosten = 1 / Gewicht. */
  weg(von, zu, { maxKosten = Infinity, ...filter } = {}) {
    this.abgleichen();
    const gr = this.graph;
    if (!gr.hasNode(von) || !gr.hasNode(zu)) return null;
    const dist = new Map([[von, 0]]), vor = new Map();
    const h = new Heap(); h.push([0, von]);
    while (h.size) {
      const [d, n] = h.pop();
      if (d > (dist.get(n) ?? Infinity)) continue;
      if (n === zu) break;
      if (d > maxKosten) break;
      for (const nb of this.kantenVon(n, { mitPlatzhaltern: false, ...filter })) {
        const nd = d + nb.attr.kosten;
        if (nd < (dist.get(nb.id) ?? Infinity)) { dist.set(nb.id, nd); vor.set(nb.id, { von: n, kante: nb }); h.push([nd, nb.id]); }
      }
    }
    if (!dist.has(zu)) return null;
    const knoten = [zu], kanten = [];
    let cur = zu;
    while (cur !== von) { const v = vor.get(cur); kanten.unshift({ von_id: v.kante.attr.von_id, zu_id: v.kante.attr.zu_id, beziehung: v.kante.attr.beziehung, gewicht: v.kante.gewicht }); cur = v.von; knoten.unshift(cur); }
    return { knoten: knoten.map((id) => ({ id, titel: gr.getNodeAttribute(id, 'titel') })), kanten, kosten: dist.get(zu) };
  }

  /**
   * Ausbreitung (spreading activation) von Startwerten aus.
   * @returns Map id → { wert, ueber, titel }
   */
  ausbreitung(startwerte, { schritte = 2, daempfung = 0.5, ...filter } = {}) {
    this.abgleichen();
    const akt = new Map();
    let rand = new Map();
    for (const [id, wert] of startwerte) if (this.graph.hasNode(id)) { rand.set(id, { wert, ueber: id }); }
    for (let s = 0; s < schritte && rand.size; s++) {
      const neu = new Map();
      for (const [id, { wert, ueber }] of rand) {
        for (const nb of this.kantenVon(id, { mitPlatzhaltern: false, ...filter })) {
          if (startwerte.has(nb.id)) continue;
          const w = wert * nb.gewicht * daempfung;
          if (w <= 0) continue;
          const vorher = akt.get(nb.id);
          const quelle = s === 0 ? id : ueber;
          if (!vorher) akt.set(nb.id, { wert: w, ueber: quelle, beziehung: nb.attr.beziehung });
          else { vorher.wert += w; if (w > (vorher.bester || 0)) { vorher.ueber = quelle; vorher.bester = w; } }
          const n = neu.get(nb.id);
          if (!n || n.wert < w) neu.set(nb.id, { wert: w, ueber: quelle });
        }
      }
      rand = neu;
    }
    for (const [id, v] of akt) { v.titel = this.graph.getNodeAttribute(id, 'titel'); delete v.bester; }
    return akt;
  }

  /** Gewichteter Grad als einfache Zentralität. */
  zentralitaet({ limit = 20, ...filter } = {}) {
    this.abgleichen();
    const out = [];
    this.graph.forEachNode((id, a) => {
      if (a.platzhalter || !this.#knotenOk(id, filter)) return;
      let s = 0;
      for (const nb of this.kantenVon(id, filter)) s += nb.gewicht;
      out.push({ id, titel: a.titel, art: a.art, wert: s });
    });
    return out.sort((x, y) => y.wert - x.wert).slice(0, limit);
  }

  platzhalter() {
    this.abgleichen();
    const out = [];
    this.graph.forEachNode((id, a) => {
      if (!a.platzhalter) return;
      const von = this.graph.inNeighbors(id);
      out.push({ id, name: a.titel, verweise: von.length, von: von.map((v) => ({ id: v, titel: this.graph.getNodeAttribute(v, 'titel') })) });
    });
    return out.sort((x, y) => y.verweise - x.verweise);
  }

  statistik() {
    this.abgleichen();
    let platz = 0;
    this.graph.forEachNode((_id, a) => { if (a.platzhalter) platz++; });
    return { knoten: this.graph.order - platz, platzhalter: platz, kanten: this.graph.size, abgleiche: this.abgleiche };
  }
}
