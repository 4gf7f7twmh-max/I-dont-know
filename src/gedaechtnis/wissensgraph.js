// Sicht des MCP-Referenzservers „Memory“ auf das Netz. Keine zweite Datenhaltung.
// Entität = Eintrag (Name = Titel, Typ = metadaten.entitaet.typ, sonst Art),
// Beobachtung = Listenpunkt/Absatz im Inhalt, Relation = Verknüpfung
// (Typ aus BEZIEHUNGEN direkt, sonst verwandt + grund = memory:<typ>), Herkunft ki.
// Bei gleichen Titeln: Entität vor Notiz vor neuestem Eintrag.
import { BEZIEHUNGEN } from './schema.js';
import { GedaechtnisFehler } from './store.js';
import * as md from './markdown-gedaechtnis.js';
import { faktErsetzen, relationBeenden, zeitVerlauf } from './zeit.js';

export const ENTITAETEN_ORDNER = 'Entitäten';

function beobachtungenAus(e, notizText) {
  if (e.art === 'notiz') {
    const b = md.beobachtungenLesen(notizText ?? e.inhalt);
    if (b.length) return b.map((x) => md.formatBeobachtung(x).slice(2));
  }
  const zeilen = String(e.inhalt || '').split('\n');
  const liste = zeilen.map((z) => z.match(/^\s*[-*+]\s+(.*)$/)?.[1]).filter(Boolean);
  if (liste.length) return liste;
  return String(e.inhalt || '').split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
}

function relationsTyp(k) {
  if (k.grund?.startsWith('memory:')) return k.grund.slice(7);
  if (k.grund?.startsWith('property:')) return k.grund.slice(9);
  return k.beziehung;
}

export class Wissensgraph {
  constructor(g, { notizen = null, quelle = 'ki', projekt = 'allgemein', suche = null } = {}) {
    this.g = g;
    this.notizen = notizen;
    this.quelle = quelle;
    this.projekt = projekt;
    this.suche = suche;
  }

  /** Findet die Entität zu einem Namen. */
  finde(name, { maxVertraulich = 'intern' } = {}) {
    const kandidaten = this.g.findeNachTitel(String(name).trim(), { maxVertraulich });
    if (!kandidaten.length) return null;
    return kandidaten.find((e) => e.metadaten?.entitaet) || kandidaten.find((e) => e.art === 'notiz') || kandidaten[0];
  }

  #muss(name) {
    const e = this.finde(name);
    if (!e) throw new GedaechtnisFehler(`Entität „${name}“ nicht gefunden`, 'nicht_gefunden');
    return e;
  }

  alsEntitaet(e) {
    const text = e.art === 'notiz' && this.notizen ? this.notizen.lesen(e.id)?.koerper : undefined;
    return { name: e.titel, entityType: e.metadaten?.entitaet?.typ || e.art, observations: beobachtungenAus(e, text), id: e.id };
  }

  #notizText(e) { return this.notizen?.lesen(e.id); }

  #notizAendern(e, fn, grund) {
    const n = this.#notizText(e);
    const neu = fn(n.koerper);
    const text = n.text.slice(0, n.text.length - n.koerper.length) + neu;
    if (text !== n.text) this.notizen.speichern(e.id, text, { basisRev: n.rev, herkunft: 'ki', quelle: this.quelle, grund });
  }

  createEntities(entities = []) {
    const out = [];
    for (const { name, entityType = 'konzept', observations = [] } of entities) {
      if (!name?.trim()) continue;
      const vorhanden = this.finde(name);
      if (vorhanden) {
        if (observations.length) this.addObservations([{ entityName: name, contents: observations }]);
        continue; // wie der Referenzserver: vorhandene Entitäten werden nicht neu angelegt
      }
      if (this.notizen) {
        const n = this.notizen.anlegen({
          titel: name, ordner: ENTITAETEN_ORDNER, frontmatter: { entitaet: entityType },
          koerper: md.entitaetsKoerper({ beobachtungen: observations }), herkunft: 'ki', quelle: this.quelle, projekt: this.projekt,
        });
        out.push(this.alsEntitaet(this.g.holen(n.id)));
      } else {
        const e = this.g.speichern({
          art: 'fakt', titel: name, inhalt: observations.map((o) => `- ${o}`).join('\n'), quelle: this.quelle, projekt: this.projekt,
          metadaten: { entitaet: { typ: entityType } }, herkunft: 'ki',
        });
        out.push(this.alsEntitaet(e));
      }
    }
    return out;
  }

  createRelations(relations = []) {
    const out = [];
    for (const { from, to, relationType } of relations) {
      const typ = String(relationType || 'verwandt').trim().replace(/\s+/g, '_');
      const a = this.#muss(from), b = this.#muss(to);
      if (a.art === 'notiz' && this.notizen) {
        this.#notizAendern(a, (k) => md.beziehungHinzufuegen(k, { typ, ziel: b.titel }), `Relation ${typ}`);
      } else if (BEZIEHUNGEN.includes(typ)) {
        this.g.verknuepfen(a.id, b.id, typ, { herkunft: 'ki', grund: `memory:${typ}` });
      } else {
        const vorher = this.g.verknuepfung(a.id, b.id, 'verwandt');
        let grund = `memory:${typ}`;
        if (vorher?.grund?.startsWith('memory:')) grund = `memory:${[...new Set([...vorher.grund.slice(7).split('|'), typ])].join('|')}`;
        this.g.verknuepfen(a.id, b.id, 'verwandt', { herkunft: 'ki', grund });
      }
      out.push({ from: a.titel, to: b.titel, relationType: typ });
    }
    return out;
  }

  addObservations(liste = []) {
    const out = [];
    for (const { entityName, contents = [] } of liste) {
      const e = this.#muss(entityName);
      const vorher = new Set(this.alsEntitaet(e).observations.map((o) => o.toLowerCase()));
      const neu = contents.filter((c) => c && !vorher.has(String(c).toLowerCase()));
      if (!neu.length) { out.push({ entityName: e.titel, addedObservations: [] }); continue; }
      if (e.art === 'notiz' && this.notizen) {
        this.#notizAendern(e, (k) => neu.reduce((acc, c) => md.beobachtungHinzufuegen(acc, c), k), 'Beobachtungen ergänzt');
      } else {
        const inhalt = [String(e.inhalt || '').replace(/\s+$/, ''), ...neu.map((c) => `- ${c}`)].filter(Boolean).join('\n');
        this.g.aktualisieren(e.id, { inhalt }, { herkunft: 'ki' });
      }
      out.push({ entityName: e.titel, addedObservations: neu });
    }
    return out;
  }

  deleteEntities(namen = []) {
    const out = [];
    for (const name of namen) {
      const e = this.finde(name);
      if (!e) continue;
      if (e.art === 'notiz' && this.notizen) this.notizen.loeschen(e.id, { herkunft: 'ki' }); else this.g.loeschen(e.id, { herkunft: 'ki' });
      out.push(e.titel);
    }
    return out;
  }

  deleteObservations(liste = []) {
    for (const { entityName, observations = [] } of liste) {
      const e = this.finde(entityName);
      if (!e) continue;
      if (e.art === 'notiz' && this.notizen) {
        this.#notizAendern(e, (k) => observations.reduce((acc, o) => md.beobachtungEntfernen(acc, o), k), 'Beobachtungen entfernt');
      } else {
        const weg = new Set(observations.map((o) => String(o).trim().toLowerCase()));
        const inhalt = String(e.inhalt || '').split('\n').filter((z) => { const m = z.match(/^\s*[-*+]\s+(.*)$/); return !(m && weg.has(m[1].trim().toLowerCase())); }).join('\n');
        this.g.aktualisieren(e.id, { inhalt }, { herkunft: 'ki' });
      }
    }
    return true;
  }

  deleteRelations(relations = []) {
    for (const { from, to, relationType } of relations) {
      const a = this.finde(from), b = this.finde(to);
      if (!a || !b) continue;
      const typ = String(relationType || '').trim().replace(/\s+/g, '_');
      if (a.art === 'notiz' && this.notizen && md.beziehungenLesen(this.#notizText(a).koerper).some((x) => x.typ === typ)) {
        this.#notizAendern(a, (k) => md.beziehungEntfernen(k, { typ, ziel: b.titel }), `Relation ${typ} entfernt`);
      } else if (BEZIEHUNGEN.includes(typ)) {
        this.g.entknuepfen(a.id, b.id, typ);
      } else {
        const k = this.g.verknuepfung(a.id, b.id, 'verwandt');
        if (!k) continue;
        const typen = (k.grund?.startsWith('memory:') ? k.grund.slice(7).split('|') : []).filter((t) => t !== typ);
        if (typen.length) this.g.verknuepfen(a.id, b.id, 'verwandt', { herkunft: k.herkunft, grund: `memory:${typen.join('|')}` });
        else this.g.entknuepfen(a.id, b.id, 'verwandt');
      }
    }
    return true;
  }

  #relationenUnter(ids) {
    const set = new Set(ids);
    const out = [];
    for (const k of this.g.alleVerknuepfungen()) {
      if (k.status === 'abgelehnt' || !set.has(k.von_id) || !set.has(k.zu_id)) continue;
      out.push({ from: this.g.holen(k.von_id).titel, to: this.g.holen(k.zu_id).titel, relationType: relationsTyp(k), ...(k.gueltig_bis ? { gueltigBis: k.gueltig_bis } : {}) });
    }
    return out;
  }

  readGraph({ limit = 500 } = {}) {
    const rows = this.g.db.prepare(`SELECT id FROM eintraege WHERE vertraulich != 'privat' AND json_extract(metadaten, '$.entitaet') IS NOT NULL ORDER BY geaendert_am DESC LIMIT ?`).all(limit);
    const ents = this.g.holenMehrere(rows.map((r) => r.id));
    return { entities: ents.map((e) => this.alsEntitaet(e)), relations: this.#relationenUnter(ents.map((e) => e.id)) };
  }

  async searchNodes(query, { limit = 10 } = {}) {
    const treffer = this.suche ? await this.suche.netzHybrid(query, { limit }) : this.g.suchen(query, { limit });
    return { entities: treffer.map((e) => this.alsEntitaet(e)), relations: this.#relationenUnter(treffer.map((e) => e.id)) };
  }

  openNodes(namen = []) {
    const ents = namen.map((n) => this.finde(n)).filter(Boolean);
    return { entities: ents.map((e) => this.alsEntitaet(e)), relations: this.#relationenUnter(ents.map((e) => e.id)) };
  }

  // ---------- Zeit ----------
  beobachtungErsetzen(entityName, alt, neu) {
    const e = this.#muss(entityName);
    if (e.art === 'notiz' && this.notizen) {
      const n = this.#notizText(e);
      const r = md.beobachtungErsetzen(n.koerper, alt, neu);
      if (!r.gefunden) throw new GedaechtnisFehler(`Beobachtung „${alt}“ nicht gefunden`, 'nicht_gefunden');
      this.notizen.speichern(e.id, n.text.slice(0, n.text.length - n.koerper.length) + r.text, { basisRev: n.rev, herkunft: 'ki', quelle: this.quelle, grund: 'Beobachtung ersetzt' });
    } else {
      const r = md.beobachtungErsetzen(`## Beobachtungen\n\n${String(e.inhalt || '').split('\n').filter((z) => /^\s*[-*+]\s/.test(z)).join('\n')}\n`, alt, neu);
      if (!r.gefunden) throw new GedaechtnisFehler(`Beobachtung „${alt}“ nicht gefunden`, 'nicht_gefunden');
      this.g.aktualisieren(e.id, { inhalt: r.text.replace(/^## Beobachtungen\n\n/, '').trim() }, { herkunft: 'ki' });
    }
    return this.alsEntitaet(this.g.holen(e.id));
  }

  relationBeenden(from, to, relationType, { bis } = {}) {
    const a = this.#muss(from), b = this.#muss(to);
    const typ = String(relationType).trim().replace(/\s+/g, '_');
    if (a.art === 'notiz' && this.notizen) {
      const n = this.#notizText(a);
      const r = md.beziehungBeenden(n.koerper, { typ, ziel: b.titel, ...(bis ? { datum: bis } : {}) });
      if (r.gefunden) {
        this.notizen.speichern(a.id, n.text.slice(0, n.text.length - n.koerper.length) + r.text, { basisRev: n.rev, herkunft: 'ki', quelle: this.quelle, grund: 'Relation beendet' });
        const bez = BEZIEHUNGEN.includes(typ) ? typ : 'verwandt';
        const k = this.g.verknuepfung(a.id, b.id, bez);
        if (k) this.g.verknuepfungZeitSetzen(a.id, b.id, bez, { beendet_am: new Date().toISOString() });
        return this.g.verknuepfung(a.id, b.id, bez);
      }
    }
    return relationBeenden(this.g, a.id, b.id, BEZIEHUNGEN.includes(typ) ? typ : 'verwandt', { bis });
  }

  faktErsetzen(name, neuerInhalt, { ab } = {}) {
    const e = this.#muss(name);
    return faktErsetzen(this.g, e.id, { art: e.art === 'notiz' ? 'fakt' : undefined, inhalt: neuerInhalt, metadaten: e.metadaten?.entitaet ? { entitaet: e.metadaten.entitaet } : {} }, { ab, quelle: this.quelle });
  }

  zeitVerlauf(name) { return zeitVerlauf(this.g, this.#muss(name).id); }
}
