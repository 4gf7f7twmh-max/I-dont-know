// Tagesnotizen, Vorlagen, Favoriten, Verlauf. Einstellungen in einstellungen.organisation.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { formatiere, fuelleVorlage } from './datum.js';
import { GedaechtnisFehler } from '../gedaechtnis/store.js';

export const STANDARD_ORGANISATION = { tagesOrdner: 'Tagesnotizen', tagesFormat: 'YYYY-MM-DD', tagesVorlage: null, vorlagenOrdner: 'Vorlagen' };
export const MAX_VERLAUF = 50;

export class Organisation {
  constructor(g, notizen) { this.g = g; this.notizen = notizen; }

  einstellungen() { return { ...STANDARD_ORGANISATION, ...(this.g.einstellung('organisation', {}) || {}) }; }
  einstellungenSetzen(neu) { const e = { ...this.einstellungen(), ...neu }; this.g.einstellungSetzen('organisation', e); return e; }

  vorlagen() {
    const ordner = this.einstellungen().vorlagenOrdner;
    return this.notizen.liste({ ordner }).map((n) => ({ id: n.id, pfad: n.pfad, titel: n.titel }));
  }

  vorlageText(ref) {
    const n = this.notizen.lesen(ref);
    if (!n) throw new GedaechtnisFehler(`Vorlage ${ref} nicht gefunden`, 'nicht_gefunden');
    return n.text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, (fm) => fm.replace(/^myzel-id:.*\r?\n/m, ''));
  }

  /** Notiz aus Vorlage anlegen. */
  ausVorlage(vorlage, { titel, ordner = '', jetzt = new Date() } = {}) {
    const text = fuelleVorlage(this.vorlageText(vorlage), { titel, jetzt });
    return this.notizen.anlegen({ titel, ordner, text });
  }

  /** Tagesnotiz öffnen oder anlegen. */
  tagesnotiz(datum = new Date()) {
    const e = this.einstellungen();
    const d = typeof datum === 'string' ? new Date(`${datum}T12:00:00`) : datum;
    const name = formatiere(d, e.tagesFormat);
    const pfad = `${e.tagesOrdner ? `${e.tagesOrdner}/` : ''}${name}`;
    const vorhanden = this.notizen.finde(`${pfad}.md`);
    if (vorhanden) return { ...this.notizen.lesen(vorhanden.eintrag_id), neu: false };
    let text = `# ${formatiere(d, 'dddd, D. MMMM YYYY')}\n\n`;
    if (e.tagesVorlage) { try { text = fuelleVorlage(this.vorlageText(e.tagesVorlage), { titel: name, jetzt: d }); } catch { /* Standard */ } }
    return { ...this.notizen.anlegen({ pfad, text }), neu: true };
  }

  favoriten() {
    const ids = this.g.einstellung('favoriten', []) || [];
    return ids.map((id) => { const n = this.notizen.zeile(id); const e = this.g.holen(id); return n && e ? { id, pfad: n.pfad, titel: e.titel } : null; }).filter(Boolean);
  }

  favoritSetzen(id, an = true) {
    const ids = new Set(this.g.einstellung('favoriten', []) || []);
    if (an) ids.add(id); else ids.delete(id);
    this.g.einstellungSetzen('favoriten', [...ids]);
    return this.favoriten();
  }

  verlauf() {
    return (this.g.einstellung('verlauf', []) || []).map((v) => { const e = this.g.holen(v.id); return e ? { ...v, titel: e.titel } : null; }).filter(Boolean);
  }

  geoeffnet(id) {
    const v = (this.g.einstellung('verlauf', []) || []).filter((x) => x.id !== id);
    v.unshift({ id, zeit: new Date().toISOString() });
    this.g.einstellungSetzen('verlauf', v.slice(0, MAX_VERLAUF));
  }

  /** Obsidian-Einstellung für Tagesnotizen übernehmen, falls vorhanden. */
  obsidianUebernehmen() {
    try {
      const p = join(this.notizen.wurzel, '.obsidian', 'daily-notes.json');
      if (existsSync(p)) {
        const j = JSON.parse(readFileSync(p, 'utf8'));
        return this.einstellungenSetzen({ tagesOrdner: j.folder ?? STANDARD_ORGANISATION.tagesOrdner, tagesFormat: j.format || 'YYYY-MM-DD', tagesVorlage: j.template || null });
      }
    } catch { /* ohne Obsidian */ }
    return this.einstellungen();
  }
}
