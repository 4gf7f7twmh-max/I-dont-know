// Notiz-Graph für die Anzeige (⌘4): nur lesend. Gruppen aus der gespeicherten Netz-Hierarchie.
import { zielKlein } from './markdown.js';

export function notizGraph(g, { hierarchie = null, mitPlatzhaltern = true, mitTags = false, mitAnhaengen = false, projekt, ordner, mitPrivaten = false } = {}) {
  const w = [];
  const a = [];
  if (!mitPrivaten) w.push("e.vertraulich != 'privat'");
  if (projekt) { w.push('e.projekt = ?'); a.push(projekt); }
  if (ordner) { w.push("n.pfad_klein LIKE ? ESCAPE '\\'"); a.push(`${ordner.toLowerCase().replace(/[\\%_]/g, '\\$&')}/%`); }
  const rows = g.db.prepare(`SELECT n.eintrag_id AS id, n.pfad, e.titel, e.tags, e.projekt, e.geaendert_am, e.metadaten FROM notizen n
    JOIN eintraege e ON e.id = n.eintrag_id ${w.length ? `WHERE ${w.join(' AND ')}` : ''}`).all(...a);
  const knoten = new Map();
  for (const r of rows) {
    const meta = JSON.parse(r.metadaten || '{}');
    knoten.set(r.id, { id: r.id, titel: r.titel, pfad: r.pfad, art: 'notiz', tags: JSON.parse(r.tags), projekt: r.projekt, geaendert: r.geaendert_am, entitaet: meta.entitaet?.typ || null, grad: 0 });
  }
  const kanten = [];
  const kantenSchl = new Set();
  const kante = (von, zu, art, extra = {}) => {
    const k = `${von}|${zu}|${art}`;
    if (kantenSchl.has(k) || von === zu) return;
    kantenSchl.add(k);
    kanten.push({ von, zu, art, ...extra });
    if (knoten.has(von)) knoten.get(von).grad++;
    if (knoten.has(zu)) knoten.get(zu).grad++;
  };
  for (const l of g.db.prepare('SELECT von_id, ziel, ziel_klein, ziel_id, art, property FROM links').iterate()) {
    if (!knoten.has(l.von_id)) continue;
    if (l.art === 'anhang') {
      if (!mitAnhaengen) continue;
      const id = `anhang:${l.ziel_klein}`;
      if (!knoten.has(id)) knoten.set(id, { id, titel: l.ziel, art: 'anhang', grad: 0 });
      kante(l.von_id, id, 'anhang');
      continue;
    }
    if (l.property === 'ki-verwandt') continue;
    if (l.ziel_id && knoten.has(l.ziel_id)) kante(l.von_id, l.ziel_id, l.art === 'einbettung' ? 'einbettung' : 'link');
    else if (!l.ziel_id && mitPlatzhaltern && l.ziel) {
      const id = `platzhalter:${zielKlein(l.ziel)}`;
      if (!knoten.has(id)) knoten.set(id, { id, titel: l.ziel, art: 'platzhalter', grad: 0 });
      kante(l.von_id, id, 'link');
    }
  }
  // KI-Bezüge und andere Verknüpfungen zwischen Notizen (nur aktiv/vorschlag)
  for (const v of g.db.prepare("SELECT von_id, zu_id, beziehung, herkunft, status, grund FROM verknuepfungen WHERE status != 'abgelehnt' AND grund IS NOT 'aus-text'").iterate()) {
    if (knoten.has(v.von_id) && knoten.has(v.zu_id)) kante(v.von_id, v.zu_id, v.herkunft === 'ki' ? 'ki' : 'verknuepfung', { beziehung: v.beziehung, status: v.status });
  }
  if (mitTags) {
    for (const k of [...knoten.values()]) {
      for (const t of k.tags || []) {
        const id = `tag:${t}`;
        if (!knoten.has(id)) knoten.set(id, { id, titel: `#${t}`, art: 'tag', grad: 0 });
        kante(k.id, id, 'tag');
      }
    }
  }
  const gruppen = hierarchie ? hierarchie.gruppen() : null;
  if (gruppen) for (const k of knoten.values()) { const z = gruppen.zuordnung[k.id]; if (z) { k.thema = z.thema; k.bereich = z.bereich; } }
  return {
    knoten: [...knoten.values()], kanten,
    gruppen: gruppen ? { bereiche: gruppen.bereiche, themen: gruppen.themen } : null,
  };
}

/** Nachbarschaft einer Notiz bis Tiefe n. */
export function notizNachbarn(g, id, { tiefe = 1, ...opts } = {}) {
  const graph = notizGraph(g, opts);
  const nach = new Map();
  for (const k of graph.kanten) {
    if (!nach.has(k.von)) nach.set(k.von, new Set());
    if (!nach.has(k.zu)) nach.set(k.zu, new Set());
    nach.get(k.von).add(k.zu); nach.get(k.zu).add(k.von);
  }
  const drin = new Set([id]);
  let rand = [id];
  for (let t = 0; t < tiefe; t++) {
    const neu = [];
    for (const n of rand) for (const m of nach.get(n) || []) if (!drin.has(m)) { drin.add(m); neu.push(m); }
    rand = neu;
  }
  return { knoten: graph.knoten.filter((k) => drin.has(k.id)), kanten: graph.kanten.filter((k) => drin.has(k.von) && drin.has(k.zu)), gruppen: graph.gruppen };
}
