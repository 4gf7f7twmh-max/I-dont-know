// Vektoren für Notizen: ähnliche Notizen für Bezüge und Duplikate.
import { vektorAusBlob, kosinus, trigrammVektor } from './vektoren.js';

/** Alle Notiz-Vektoren des aktuellen Modells (ohne Private). */
export function notizVektoren(g, modell) {
  const out = new Map();
  for (const r of g.db.prepare(`SELECT v.eintrag_id, v.vektor FROM vektoren v JOIN eintraege e ON e.id = v.eintrag_id
    WHERE v.modell = ? AND e.art = 'notiz' AND e.vertraulich != 'privat'`).iterate(modell)) out.set(r.eintrag_id, vektorAusBlob(r.vektor));
  return out;
}

/** Paare mit Ähnlichkeit ≥ schwelle, a_id < b_id. */
export function aehnlichePaare(g, modell, { schwelle = 0.8, max = 500, nurIds } = {}) {
  let vek = notizVektoren(g, modell);
  if (!vek.size) {
    // ohne gespeicherte Vektoren: Trigramm über Titel und Inhalt
    vek = new Map();
    for (const r of g.db.prepare("SELECT id, titel, inhalt FROM eintraege WHERE art = 'notiz' AND vertraulich != 'privat'").iterate()) vek.set(r.id, trigrammVektor(`${r.titel}\n${r.inhalt}`));
  }
  const ids = [...vek.keys()].sort();
  const paare = [];
  for (let i = 0; i < ids.length; i++) {
    if (nurIds && !nurIds.has(ids[i])) {
      // nur Paare, an denen eine der gewünschten Notizen beteiligt ist
    }
    for (let j = i + 1; j < ids.length; j++) {
      if (nurIds && !nurIds.has(ids[i]) && !nurIds.has(ids[j])) continue;
      const s = kosinus(vek.get(ids[i]), vek.get(ids[j]));
      if (s >= schwelle) paare.push({ a_id: ids[i], b_id: ids[j], aehnlichkeit: s });
    }
  }
  return paare.sort((x, y) => y.aehnlichkeit - x.aehnlichkeit).slice(0, max);
}
