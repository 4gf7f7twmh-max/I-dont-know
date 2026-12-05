// Vorwissen „um drei Ecken“: von den direkten Treffern aus über Links, Backlinks,
// Verknüpfungen und Tags weitergehen, jeweils mit dem Weg als Quelle.
import { AUS_TEXT } from '../gedaechtnis/schema.js';
import { eintragGiltAm, kanteGiltAm } from '../gedaechtnis/zeit.js';

export const KANTEN_GEWICHT = {
  link: 1, einbettung: 1, rueckLink: 0.9, property: 0.9, ki: 0.7, kiVorschlag: 0.4,
  verknuepfung: 0.7, verknuepfungVorschlag: 0.4, tag: 0.35,
};
export const SCHRITT = 0.75;            // je Schritt; drei Links weit bleiben ≈ 0,42
export const NUR_HERKUNFT = new Set(['beantwortet', 'basiert_auf']); // diesen Kanten wird NICHT gefolgt
export const MAX_TAG_GROESSE = 12;      // Tags mit mehr Einträgen sind kein Weg
export const MAX_NACHBARN = 40;

function nachbarn(g, id, { stichtag, tagGroesse }) {
  const out = [];
  for (const l of g.db.prepare("SELECT ziel_id, art FROM links WHERE von_id = ? AND ziel_id IS NOT NULL AND art != 'anhang'").all(id)) {
    if (l.ziel_id === id) continue;
    out.push({ id: l.ziel_id, gewicht: l.art === 'einbettung' ? KANTEN_GEWICHT.einbettung : l.art === 'property' ? KANTEN_GEWICHT.property : KANTEN_GEWICHT.link, art: l.art === 'property' ? 'property' : 'link' });
  }
  for (const l of g.db.prepare("SELECT von_id FROM links WHERE ziel_id = ? AND art IN ('link','einbettung','markdown')").all(id)) {
    if (l.von_id !== id) out.push({ id: l.von_id, gewicht: KANTEN_GEWICHT.rueckLink, art: 'rückverweis' });
  }
  for (const k of g.db.prepare("SELECT * FROM verknuepfungen WHERE (von_id = ? OR zu_id = ?) AND status != 'abgelehnt'").all(id, id)) {
    if (NUR_HERKUNFT.has(k.beziehung) || k.grund === AUS_TEXT) continue;
    if (k.beendet_am || !kanteGiltAm(k, stichtag)) continue;
    const ki = k.herkunft === 'ki';
    const vorschlag = k.status === 'vorschlag';
    const gewicht = ki ? (vorschlag ? KANTEN_GEWICHT.kiVorschlag : KANTEN_GEWICHT.ki) : (vorschlag ? KANTEN_GEWICHT.verknuepfungVorschlag : KANTEN_GEWICHT.verknuepfung);
    out.push({ id: k.von_id === id ? k.zu_id : k.von_id, gewicht, art: k.beziehung });
  }
  const e = g.holenRoh(id);
  if (e) {
    for (const tag of JSON.parse(e.tags || '[]')) {
      const n = tagGroesse(tag);
      if (n > MAX_TAG_GROESSE || n < 2) continue;
      for (const r of g.db.prepare("SELECT e.id FROM eintraege e, json_each(e.tags) t WHERE t.value = ? AND e.id != ?").all(tag, id)) {
        out.push({ id: r.id, gewicht: KANTEN_GEWICHT.tag, art: `#${tag}` });
      }
    }
  }
  // stärkste je Nachbar, höchstens MAX_NACHBARN
  const best = new Map();
  for (const n of out) if (!best.has(n.id) || best.get(n.id).gewicht < n.gewicht) best.set(n.id, n);
  return [...best.values()].sort((a, b) => b.gewicht - a.gewicht).slice(0, MAX_NACHBARN);
}

/**
 * @returns Einträge mit `umweg: { wert, weg: [{ id, titel, art }] }`
 */
export function umwegeFuer(g, treffer, { tiefe = 3, umwege = 4, stichtag = new Date(), erlaubtPrivat = false } = {}) {
  if (!umwege || !treffer?.length) return [];
  const tagCache = new Map();
  const tagGroesse = (t) => {
    if (!tagCache.has(t)) tagCache.set(t, g.db.prepare('SELECT count(*) n FROM eintraege e, json_each(e.tags) t WHERE t.value = ?').get(t).n);
    return tagCache.get(t);
  };
  const start = new Set(treffer.map((t) => t.id));
  const beste = new Map(); // id → { wert, weg }
  let rand = treffer.map((t) => ({ id: t.id, wert: 1, weg: [{ id: t.id, titel: t.titel }] }));
  const ok = (e) => e && (erlaubtPrivat || e.vertraulich !== 'privat') && eintragGiltAm(e, stichtag)
    && !(e.art === 'aufgabe' && e.quelle === 'myzel') && !e.metadaten?.zeit?.beendet_am;
  for (let s = 1; s <= tiefe && rand.length; s++) {
    const neu = [];
    for (const r of rand) {
      for (const nb of nachbarn(g, r.id, { stichtag, tagGroesse })) {
        if (start.has(nb.id) || r.weg.some((w) => w.id === nb.id)) continue;
        const wert = r.wert * nb.gewicht * SCHRITT;
        const vorher = beste.get(nb.id);
        if (vorher && vorher.wert >= wert) continue;
        const e = g.holen(nb.id);
        if (!ok(e)) continue;
        const weg = [...r.weg, { id: nb.id, titel: e.titel, art: nb.art }];
        beste.set(nb.id, { wert, weg, e });
        neu.push({ id: nb.id, wert, weg });
      }
    }
    rand = neu.sort((a, b) => b.wert - a.wert).slice(0, 60);
  }
  return [...beste.values()].sort((a, b) => b.wert - a.wert).slice(0, umwege)
    .map(({ wert, weg, e }) => ({ ...e, grund: 'umweg', umweg: { wert, weg } }));
}
