// Duplikate unter Notizen finden (notiz_paare, art = doppelt) und zusammenführen.
// Die ältere Notiz bleibt, die jüngere wandert in den Papierkorb, ihr Titel wird Alias, Links zeigen weiter.
import { aehnlichePaare } from '../gedaechtnis/notizvektoren.js';
import { jetzt, GedaechtnisFehler } from '../gedaechtnis/store.js';
import { trenneFrontmatter, setzeFrontmatterFeld } from './markdown.js';
import { vereinige } from './zusammenfuehren.js';

export const DOPPELT_SCHWELLE = { lokal: 0.85, bedeutung: 0.93 };

export function duplikateFinden(g, vektor, { limit = 30, schwelle } = {}) {
  const modell = vektor?.modell || 'myzel-trigramm-512';
  const s = schwelle ?? (!vektor || vektor.einbetter.lokal ? DOPPELT_SCHWELLE.lokal : DOPPELT_SCHWELLE.bedeutung);
  const neu = [];
  for (const p of aehnlichePaare(g, modell, { schwelle: s, max: limit * 3 })) {
    if (g.db.prepare("SELECT 1 FROM notiz_paare WHERE a_id = ? AND b_id = ? AND art = 'doppelt'").get(p.a_id, p.b_id)) continue;
    g.db.prepare("INSERT INTO notiz_paare (a_id, b_id, art, aehnlichkeit, modell, grund, status, erstellt_am) VALUES (?, ?, 'doppelt', ?, ?, ?, 'offen', ?)")
      .run(p.a_id, p.b_id, p.aehnlichkeit, modell, 'ähnlicher Inhalt', jetzt());
    neu.push(p);
    if (neu.length >= limit) break;
  }
  return neu;
}

function reihenfolge(g, a, b) {
  const ea = g.holen(a), eb = g.holen(b);
  if (!ea || !eb) throw new GedaechtnisFehler('Notiz nicht gefunden', 'nicht_gefunden');
  return ea.erstellt_am <= eb.erstellt_am ? [ea, eb] : [eb, ea];
}

export function duplikateVorschau(g, notizen, a, b) {
  const [bleibt, geht] = reihenfolge(g, a, b);
  const nb = notizen.lesen(bleibt.id), ng = notizen.lesen(geht.id);
  const fmB = trenneFrontmatter(nb.text).frontmatter, fmG = trenneFrontmatter(ng.text).frontmatter;
  let text = vereinige(nb.text, ng.koerper);
  const aliase = [...new Set([...(fmB.aliases || []), ...(fmG.aliases || []), ng.titel])].filter((x) => x !== nb.titel);
  text = setzeFrontmatterFeld(text, 'aliases', aliase);
  const tags = [...new Set([...(fmB.tags || []), ...(fmG.tags || [])])];
  if (tags.length) text = setzeFrontmatterFeld(text, 'tags', tags);
  return { bleibt: { id: bleibt.id, titel: nb.titel, pfad: nb.pfad }, geht: { id: geht.id, titel: ng.titel, pfad: ng.pfad }, text };
}

export function duplikateZusammenfuehren(g, notizen, a, b, { lauf } = {}) {
  const v = duplikateVorschau(g, notizen, a, b);
  const nb = notizen.lesen(v.bleibt.id), ng = notizen.lesen(v.geht.id);
  lauf?.schritt({ typ: 'notiz_geaendert', id: v.bleibt.id, vorher: nb.text });
  // Verknüpfungen der jüngeren Notiz übernehmen
  for (const k of g.verknuepfungenVon(v.geht.id)) {
    if (k.grund === 'aus-text') continue;
    const [von, zu] = k.richtung === 'aus' ? [v.bleibt.id, k.zu_id] : [k.von_id, v.bleibt.id];
    if (von === zu) continue;
    try { g.verknuepfen(von, zu, k.beziehung, { herkunft: k.herkunft, status: k.status, grund: k.grund }); } catch { /* egal */ }
  }
  lauf?.schritt({ typ: 'notiz_geloescht', id: v.geht.id, pfad: ng.pfad, vorher: ng.text });
  notizen.loeschen(v.geht.id, { herkunft: 'ki' });
  notizen.speichern(v.bleibt.id, v.text, { basisRev: nb.rev, herkunft: 'ki', grund: `Duplikat „${v.geht.titel}“ zusammengeführt` });
  const [x, y] = a < b ? [a, b] : [b, a];
  g.db.prepare("UPDATE notiz_paare SET status = 'angenommen', entschieden_am = ? WHERE a_id = ? AND b_id = ? AND art = 'doppelt'").run(jetzt(), x, y);
  return { bleibt: v.bleibt, geloescht: v.geht };
}
