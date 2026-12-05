// Cluster-Hierarchie ableiten (Verfahren in web/themen.js), speichern, nur bei geänderter Prüfsumme neu.
import { createHash } from 'node:crypto';
import { leiteHierarchieAb, VERFAHREN } from '../web/themen.js';
import { vektorAusBlob, LOKAL_MODELL } from './vektoren.js';

export const MAX_KNOTEN = 3000;

export class Hierarchie {
  constructor(g, { vektor = null } = {}) {
    this.g = g;
    this.vektor = vektor;
    this.laeuft = false;
  }

  get modell() { return this.vektor?.modell || null; }

  #eintraege() {
    return this.g.db.prepare(`SELECT id, titel, projekt, erstellt_am, geaendert_am, vertraulich FROM eintraege
      WHERE NOT (art = 'aufgabe' AND quelle = 'myzel') ORDER BY erstellt_am DESC, id LIMIT ?`).all(MAX_KNOTEN).map((r) => ({ ...r }));
  }

  #faeden() {
    return this.g.db.prepare("SELECT von_id, zu_id, beziehung FROM verknuepfungen WHERE status != 'abgelehnt' ORDER BY von_id, zu_id, beziehung").all().map((r) => ({ ...r }));
  }

  /** Prüfsumme: Einträge (id/geändert/Titel), Fäden ohne „herkunft“, Vektormodell, Verfahren. */
  pruefsumme(eintraege = this.#eintraege(), faeden = this.#faeden()) {
    const h = createHash('sha256');
    h.update(`${VERFAHREN}\n${this.modell}\n`);
    for (const e of [...eintraege].sort((a, b) => a.id.localeCompare(b.id))) h.update(`${e.id}|${e.geaendert_am}|${e.titel}\n`);
    for (const f of faeden) h.update(`${f.von_id}>${f.zu_id}:${f.beziehung}\n`);
    return h.digest('hex').slice(0, 32);
  }

  /** Leitet neu ab, wenn sich die Prüfsumme geändert hat. Liefert { neu, stand }. */
  aktualisieren({ erzwingen = false } = {}) {
    if (this.laeuft) return { neu: false, laeuft: true };
    this.laeuft = true;
    try {
      const eintraege = this.#eintraege();
      const faeden = this.#faeden();
      const stand = this.pruefsumme(eintraege, faeden);
      const alt = this.g.einstellung('netz_hierarchie_stand', null);
      if (!erzwingen && alt === stand) return { neu: false, stand };
      const modell = this.modell;
      const vektoren = new Map();
      if (modell) {
        for (const r of this.g.db.prepare('SELECT eintrag_id, vektor FROM vektoren WHERE modell = ?').iterate(modell)) vektoren.set(r.eintrag_id, vektorAusBlob(r.vektor));
      }
      const mitBedeutung = !!modell && modell !== LOKAL_MODELL && vektoren.size > 0;
      const knoten = eintraege.map((e) => ({ id: e.id, titel: e.titel, projekt: e.projekt, erstellt_am: e.erstellt_am, vektor: mitBedeutung && e.vertraulich !== 'privat' ? vektoren.get(e.id) : undefined }));
      const { cluster, mitglieder } = leiteHierarchieAb(knoten, faeden.map((f) => [f.von_id, f.zu_id]), { mitBedeutung });
      this.g.clusterErsetzen({ cluster, mitglieder, stand });
      return { neu: true, stand, bereiche: cluster.filter((c) => c.ebene === 'bereich').length, themen: cluster.filter((c) => c.ebene === 'thema').length };
    } finally { this.laeuft = false; }
  }

  lesen() { return this.g.clusterLesen(); }

  /** Gruppen für Visualisierungen: { bereiche, themen, zuordnung: id → { thema, bereich } } */
  gruppen() {
    const { cluster, mitglieder } = this.lesen();
    return {
      bereiche: cluster.filter((c) => c.ebene === 'bereich'),
      themen: cluster.filter((c) => c.ebene === 'thema'),
      zuordnung: Object.fromEntries(mitglieder.map((m) => [m.eintrag, { thema: m.thema, bereich: m.bereich }])),
    };
  }
}
