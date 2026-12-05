// Daten für die Netz-Ansicht (⌘1): Einträge als Knoten, Verknüpfungen als Fäden, Gruppen aus der
// gespeicherten Hierarchie. Nur lesend.
import { relevanzVon } from '../gedaechtnis/gewichtung.js';

export const MAX_NETZ = 3000;

export function netzGruppen(hierarchie) {
  if (!hierarchie) return null;
  const gr = hierarchie.gruppen();
  if (!gr.themen.length) return null;
  const knapp = (c) => ({ id: c.id, name: c.name, farbton: c.farbton, eltern: c.eltern || null, anzahl: c.anzahl, begriffe: c.begriffe });
  return { bereiche: gr.bereiche.map(knapp), themen: gr.themen.map(knapp), zuordnung: gr.zuordnung };
}

export function baueNetz(g, { projekt, limit = MAX_NETZ, mitPrivaten = false, hierarchie = null, art } = {}) {
  const w = ["NOT (art = 'aufgabe' AND quelle = 'myzel')"], a = [];
  if (!mitPrivaten) w.push("vertraulich != 'privat'");
  if (projekt) { w.push('projekt = ?'); a.push(projekt); }
  if (art) { w.push('art = ?'); a.push(art); }
  const rows = g.db.prepare(`SELECT id, art, titel, projekt, quelle, vertraulich, metadaten, erstellt_am, geaendert_am, tags FROM eintraege WHERE ${w.join(' AND ')}
    ORDER BY geaendert_am DESC LIMIT ?`).all(...a, Math.min(limit, MAX_NETZ));
  const gruppen = netzGruppen(hierarchie);
  const knoten = rows.map((r) => {
    const e = { ...r, metadaten: JSON.parse(r.metadaten || '{}'), tags: JSON.parse(r.tags || '[]') };
    const z = gruppen?.zuordnung[r.id];
    return {
      id: r.id, art: r.art, titel: r.titel, projekt: r.projekt, quelle: r.quelle, privat: r.vertraulich === 'privat',
      erstellt: r.erstellt_am, geaendert: r.geaendert_am, relevanz: Number(relevanzVon(g, e).toFixed(3)),
      thema: z?.thema || null, bereich: z?.bereich || null, entitaet: e.metadaten.entitaet?.typ || null,
    };
  });
  const ids = new Set(knoten.map((k) => k.id));
  const grad = new Map();
  const faeden = [];
  for (const v of g.db.prepare("SELECT von_id, zu_id, beziehung, herkunft, status, grund, gueltig_bis FROM verknuepfungen WHERE status != 'abgelehnt'").iterate()) {
    if (!ids.has(v.von_id) || !ids.has(v.zu_id)) continue;
    faeden.push({ von: v.von_id, zu: v.zu_id, beziehung: v.beziehung, herkunft: v.herkunft, status: v.status, beendet: !!v.gueltig_bis, ausText: v.grund === 'aus-text' });
    grad.set(v.von_id, (grad.get(v.von_id) || 0) + 1);
    grad.set(v.zu_id, (grad.get(v.zu_id) || 0) + 1);
  }
  for (const k of knoten) k.grad = grad.get(k.id) || 0;
  return { knoten, faeden, gruppen: gruppen ? { bereiche: gruppen.bereiche, themen: gruppen.themen } : null, gekappt: rows.length >= Math.min(limit, MAX_NETZ) };
}
