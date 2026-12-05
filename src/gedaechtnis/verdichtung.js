// Redundantes zusammenfassen: Vorschlag → Anwenden (neuer Eintrag basiert_auf Quellen) → Zurücknehmen.
// Quellen bleiben, ihr Rang wird über verdichtet_in × 0,3 gesenkt. KI schreibt nie selbst ins Netz.
import { trigrammVektor, kosinus } from './vektoren.js';
import { GedaechtnisFehler, neueId, jetzt } from './store.js';

export const VERDICHTBAR = ['fakt', 'kontext', 'recherche', 'ergebnis'];
export const AEHNLICH_AB = 0.6;

function text(e) { return `${e.titel}\n${e.inhalt || ''}`; }

function auszug(gruppe) {
  const sortiert = [...gruppe].sort((a, b) => (b.inhalt || '').length - (a.inhalt || '').length);
  const zeilen = [];
  const gesehen = new Set();
  for (const e of sortiert) {
    for (const z of String(e.inhalt || '').split('\n').map((x) => x.trim()).filter(Boolean)) {
      const k = z.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
      if (gesehen.has(k)) continue;
      gesehen.add(k);
      zeilen.push(z);
    }
  }
  return zeilen.join('\n');
}

/** Gruppen ähnlicher Einträge gleicher Art und gleichen Projekts. */
export async function verdichtungVorschlagen(g, { projekt, art, limit = 10, ki = null, schwelle = AEHNLICH_AB, speichern = true } = {}) {
  const arten = art ? [art] : VERDICHTBAR;
  const vorschlaege = [];
  for (const a of arten) {
    const liste = g.alleEintraege({ art: a, projekt, maxVertraulich: 'intern' }).filter((e) => !e.metadaten?.verdichtet_in && !e.metadaten?.zeit?.beendet_am);
    const vek = liste.map((e) => trigrammVektor(text(e)));
    const benutzt = new Set();
    for (let i = 0; i < liste.length; i++) {
      if (benutzt.has(i)) continue;
      const gruppe = [i];
      for (let j = i + 1; j < liste.length; j++) {
        if (benutzt.has(j) || liste[j].projekt !== liste[i].projekt) continue;
        if (kosinus(vek[i], vek[j]) >= schwelle) gruppe.push(j);
      }
      if (gruppe.length < 2) continue;
      gruppe.forEach((x) => benutzt.add(x));
      const eintraege = gruppe.map((x) => liste[x]);
      let inhalt = auszug(eintraege);
      let verfahren = 'auszug';
      if (ki) {
        try {
          inhalt = (await ki.zusammenfassen(eintraege.map((e) => `## ${e.titel}\n${e.inhalt}`).join('\n\n'))) || inhalt;
          verfahren = 'ki-lokal';
        } catch { /* Auszug bleibt */ }
      }
      vorschlaege.push({ art: a, projekt: eintraege[0].projekt, quellen: eintraege.map((e) => e.id), titel: eintraege[0].titel, inhalt, verfahren });
      if (vorschlaege.length >= limit) break;
    }
    if (vorschlaege.length >= limit) break;
  }
  if (speichern) {
    for (const v of vorschlaege) {
      v.id = neueId('v');
      g.db.prepare('INSERT INTO vorschlaege (id, art, daten, quelle, status, erstellt_am) VALUES (?, ?, ?, ?, ?, ?)')
        .run(v.id, 'verdichtung', JSON.stringify(v), v.verfahren, 'offen', jetzt());
    }
  }
  return vorschlaege;
}

export function verdichtungAnwenden(g, { vorschlag, quellen, titel, inhalt, quelle = 'myzel' } = {}) {
  let v = null;
  if (vorschlag) {
    const r = g.db.prepare("SELECT * FROM vorschlaege WHERE id = ? AND art = 'verdichtung'").get(vorschlag);
    if (!r) throw new GedaechtnisFehler(`Vorschlag ${vorschlag} nicht gefunden`, 'nicht_gefunden');
    v = JSON.parse(r.daten);
  }
  const ids = quellen || v?.quellen;
  if (!ids || ids.length < 2) throw new GedaechtnisFehler('Mindestens zwei Quellen nötig');
  return g.transaktion(() => {
    const q = ids.map((id) => { const e = g.holen(id); if (!e) throw new GedaechtnisFehler(`Eintrag ${id} nicht gefunden`, 'nicht_gefunden'); return e; });
    if (q.some((e) => !VERDICHTBAR.includes(e.art))) throw new GedaechtnisFehler(`Verdichtbar sind nur ${VERDICHTBAR.join(', ')}`);
    if (q.some((e) => e.vertraulich === 'privat')) throw new GedaechtnisFehler('Private Einträge werden nicht verdichtet');
    const arten = new Set(q.map((e) => e.art));
    const neu = g.speichern({
      art: arten.size === 1 ? q[0].art : 'fakt', titel: titel || v?.titel || q[0].titel, inhalt: inhalt ?? v?.inhalt ?? '',
      projekt: q[0].projekt, tags: [...new Set(q.flatMap((e) => e.tags))], quelle,
      metadaten: { verdichtung: { quellen: ids, am: jetzt(), verfahren: v?.verfahren || 'mensch' } },
    });
    for (const e of q) {
      g.verknuepfen(neu.id, e.id, 'basiert_auf', { herkunft: 'myzel', grund: 'verdichtung' });
      g.aktualisieren(e.id, { metadaten: { verdichtet_in: neu.id } }, { zeitBehalten: true });
    }
    if (vorschlag) g.db.prepare("UPDATE vorschlaege SET status = 'angenommen' WHERE id = ?").run(vorschlag);
    return g.holen(neu.id);
  });
}

export function verdichtungZuruecknehmen(g, id) {
  return g.transaktion(() => {
    const e = g.holen(id);
    if (!e?.metadaten?.verdichtung) throw new GedaechtnisFehler(`${id} ist keine Verdichtung`, 'ungueltig');
    for (const q of e.metadaten.verdichtung.quellen) {
      const s = g.holen(q);
      if (s?.metadaten?.verdichtet_in === id) g.aktualisieren(q, { metadaten: { verdichtet_in: null } }, { zeitBehalten: true });
    }
    g.loeschen(id);
    return { zurueckgenommen: id, quellen: e.metadaten.verdichtung.quellen };
  });
}
