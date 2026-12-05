// KI-Bezüge zwischen Notizen vorschlagen (notiz_paare, art = bezug) und entscheiden.
// Angenommene Bezüge landen in der Property ki-verwandt, nie als [[Link]] im Text.
import { aehnlichePaare } from '../gedaechtnis/notizvektoren.js';
import { selteneGemeinsameBegriffe, inhaltsWoerter } from '../gedaechtnis/begriffe.js';
import { jetzt, GedaechtnisFehler } from '../gedaechtnis/store.js';
import { trenneFrontmatter, setzeFrontmatterFeld } from './markdown.js';

export const BEZUG_SCHWELLE = { lokal: 0.35, bedeutung: 0.75 };

function verbunden(g, a, b) {
  return !!g.db.prepare('SELECT 1 FROM verknuepfungen WHERE (von_id = ? AND zu_id = ?) OR (von_id = ? AND zu_id = ?) LIMIT 1').get(a, b, b, a)
    || !!g.db.prepare('SELECT 1 FROM links WHERE (von_id = ? AND ziel_id = ?) OR (von_id = ? AND ziel_id = ?) LIMIT 1').get(a, b, b, a);
}

export function bezuegeVorschlagen(g, vektor, { limit = 30, schwelle, nurIds } = {}) {
  const modell = vektor?.modell || 'myzel-trigramm-512';
  const lokal = !vektor || vektor.einbetter.lokal;
  const s = schwelle ?? (lokal ? BEZUG_SCHWELLE.lokal : BEZUG_SCHWELLE.bedeutung);
  const df = new Map();
  const alle = g.db.prepare("SELECT titel, inhalt FROM eintraege WHERE art = 'notiz' AND vertraulich != 'privat'").all();
  for (const r of alle) for (const w of new Set(inhaltsWoerter(`${r.titel} ${r.inhalt}`))) df.set(w, (df.get(w) || 0) + 1);
  const neu = [];
  for (const p of aehnlichePaare(g, modell, { schwelle: s, max: limit * 5, nurIds })) {
    if (p.aehnlichkeit >= 0.97) continue; // eher Duplikat
    if (verbunden(g, p.a_id, p.b_id)) continue;
    if (g.db.prepare("SELECT 1 FROM notiz_paare WHERE a_id = ? AND b_id = ? AND art = 'bezug'").get(p.a_id, p.b_id)) continue;
    const a = g.holen(p.a_id), b = g.holen(p.b_id);
    const begriffe = selteneGemeinsameBegriffe(`${a.titel} ${a.inhalt}`, `${b.titel} ${b.inhalt}`, df, alle.length, 4);
    if (!begriffe.length) continue;
    g.db.prepare("INSERT INTO notiz_paare (a_id, b_id, art, aehnlichkeit, modell, grund, status, erstellt_am) VALUES (?, ?, 'bezug', ?, ?, ?, 'offen', ?)")
      .run(p.a_id, p.b_id, p.aehnlichkeit, modell, `gemeinsam: ${begriffe.map((x) => x.wort).join(', ')}`, jetzt());
    neu.push({ ...p, grund: begriffe.map((x) => x.wort) });
    if (neu.length >= limit) break;
  }
  return neu;
}

export function offenePaare(g, art = 'bezug', { limit = 100 } = {}) {
  return g.db.prepare(`SELECT p.*, a.titel AS a_titel, b.titel AS b_titel FROM notiz_paare p JOIN eintraege a ON a.id = p.a_id JOIN eintraege b ON b.id = p.b_id
    WHERE p.art = ? AND p.status = 'offen' ORDER BY p.aehnlichkeit DESC LIMIT ?`).all(art, limit).map((r) => ({ ...r }));
}

/** angenommen → ki-verwandt in Notiz a eintragen, Kante aktiv; abgelehnt → Kante abgelehnt. */
export function bezugEntscheiden(g, notizen, a, b, entscheidung, { lauf } = {}) {
  const [x, y] = a < b ? [a, b] : [b, a];
  const p = g.db.prepare("SELECT * FROM notiz_paare WHERE a_id = ? AND b_id = ? AND art = 'bezug'").get(x, y);
  if (!['angenommen', 'abgelehnt'].includes(entscheidung)) throw new GedaechtnisFehler('Entscheidung: angenommen oder abgelehnt');
  if (p) {
    g.db.prepare("UPDATE notiz_paare SET status = ?, entschieden_am = ? WHERE a_id = ? AND b_id = ? AND art = 'bezug'").run(entscheidung, jetzt(), x, y);
    lauf?.schritt({ typ: 'paar_status', a_id: x, b_id: y, art: 'bezug', vorher: p.status });
  }
  const zielZeile = notizen.zeile(y);
  if (!zielZeile) throw new GedaechtnisFehler('Notiz nicht gefunden', 'nicht_gefunden');
  if (entscheidung === 'angenommen') {
    const n = notizen.lesen(x);
    const fm = trenneFrontmatter(n.text).frontmatter;
    const ziel = `[[${zielZeile.pfad.replace(/\.md$/i, '').split('/').pop()}]]`;
    const liste = [...new Set([...(Array.isArray(fm['ki-verwandt']) ? fm['ki-verwandt'] : fm['ki-verwandt'] ? [fm['ki-verwandt']] : []), ziel])];
    if (!(fm['ki-verwandt'] || []).includes?.(ziel)) {
      lauf?.schritt({ typ: 'notiz_geaendert', id: x, vorher: n.text });
      notizen.speichern(x, setzeFrontmatterFeld(n.text, 'ki-verwandt', liste), { basisRev: n.rev, herkunft: 'ki', grund: 'Bezug angenommen' });
    }
    const k = g.verknuepfung(x, y, 'verwandt');
    lauf?.schritt({ typ: 'verknuepfung_status', von_id: x, zu_id: y, beziehung: 'verwandt', vorher: k?.status ?? null });
    if (k) g.verknuepfungStatusSetzen(x, y, 'verwandt', 'aktiv');
    else g.verknuepfen(x, y, 'verwandt', { herkunft: 'ki', status: 'aktiv', grund: 'ki-verwandt' });
  } else {
    const k = g.verknuepfung(x, y, 'verwandt');
    if (k) { lauf?.schritt({ typ: 'verknuepfung_status', von_id: x, zu_id: y, beziehung: 'verwandt', vorher: k.status }); g.verknuepfungStatusSetzen(x, y, 'verwandt', 'abgelehnt'); }
  }
  return { a: x, b: y, entscheidung };
}
