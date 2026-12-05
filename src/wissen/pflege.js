// Wissenspflege nach jeder Antwort: das lokale Modell extrahiert Notizen nach festem Schema.
// Stufe wissen.automatik: aus | vorschlaege | einfach (Standard) | voll. Ordner Myzel, höchstens maxNeu neue Notizen.
// KI-Bezüge stehen nur in der Property ki-verwandt, nie als [[Link]] im Text.
import { lohntExtraktion, istVerankert } from './extraktion.js';
import { neueId, jetzt } from '../gedaechtnis/store.js';
import { trenneFrontmatter, setzeFrontmatterFeld } from './markdown.js';

export const STUFEN = ['aus', 'vorschlaege', 'einfach', 'voll'];

export const SCHEMA = {
  type: 'object',
  properties: {
    notizen: {
      type: 'array',
      items: {
        type: 'object',
        properties: { titel: { type: 'string' }, inhalt: { type: 'string' }, tags: { type: 'array', items: { type: 'string' } }, bezuege: { type: 'array', items: { type: 'string' } } },
        required: ['titel', 'inhalt'],
      },
    },
  },
  required: ['notizen'],
};

const SYSTEM = 'Du pflegst ein persönliches Wissensnetz aus Markdown-Notizen. Du extrahierst nur dauerhaft nützliches Wissen aus einem Frage-Antwort-Paar. Nichts erfinden, nichts aus eigenem Wissen ergänzen. Antworte nur mit JSON nach Schema.';

export class Wissenspflege {
  constructor({ g, notizen, ki, vektor = null, konfig = {} }) {
    this.g = g;
    this.notizen = notizen;
    this.ki = ki;
    this.vektor = vektor;
    this.konfig = konfig;
    this.warteschlange = Promise.resolve();
    this.letzte = null;
  }

  get stufe() { const s = this.konfig.wissen?.automatik ?? 'einfach'; return STUFEN.includes(s) ? s : 'einfach'; }
  get ordner() { return this.konfig.wissen?.ordner || 'Myzel'; }
  get maxNeu() { return this.konfig.wissen?.maxNeu ?? 6; }

  /** Nicht blockierend: reiht ein und kehrt sofort zurück. */
  verarbeite(antwort) {
    const lauf = this.warteschlange.then(() => this.verarbeiteJetzt(antwort)).catch((e) => ({ fehler: e.message }));
    this.warteschlange = lauf;
    return lauf;
  }

  #passendeNotizen(text) {
    const r = this.g.suchen(text, { limit: 8, art: 'notiz' });
    return r.map((e) => e.titel);
  }

  async verarbeiteJetzt({ aufgabe, ergebnis, text } = {}) {
    const stufe = this.stufe;
    const frage = aufgabe?.inhalt || aufgabe?.titel || '';
    const antwort = text || ergebnis?.inhalt || '';
    const bericht = { stufe, neu: [], ergaenzt: [], vorschlaege: 0, verworfen: 0, uebersprungen: null };
    this.letzte = bericht;
    if (stufe === 'aus') { bericht.uebersprungen = 'aus'; return bericht; }
    if (aufgabe?.vertraulich === 'privat' || ergebnis?.vertraulich === 'privat') { bericht.uebersprungen = 'privat'; return bericht; }
    if (!lohntExtraktion(frage, antwort)) { bericht.uebersprungen = 'zu kurz'; return bericht; }
    if (!this.ki || !(await this.ki.verfuegbar())) { bericht.uebersprungen = 'kein lokales Modell'; return bericht; }
    const titel = this.#passendeNotizen(`${frage} ${antwort.slice(0, 500)}`);
    const prompt = `Frage:\n${frage}\n\nAntwort:\n${antwort.slice(0, 6000)}\n\nVorhandene Notizen mit passenden Titeln: ${titel.length ? titel.map((t) => `„${t}“`).join(', ') : '(keine)'}\n\nExtrahiere höchstens ${this.maxNeu} Notizen. Jede Notiz hat einen kurzen, eindeutigen Titel (Thema, nicht Frage), einen sachlichen Inhalt in Markdown, optional Tags und unter „bezuege“ Titel vorhandener Notizen, die inhaltlich dazugehören. Wenn eine Notiz zu einer vorhandenen gehört, nimm deren Titel exakt.`;
    const j = await this.ki.json(prompt, { system: SYSTEM, schema: SCHEMA });
    const liste = Array.isArray(j?.notizen) ? j.notizen : [];
    for (const n of liste.slice(0, this.maxNeu)) {
      if (!n?.titel?.trim() || !n?.inhalt?.trim()) { bericht.verworfen++; continue; }
      if (!istVerankert(n, frage, antwort)) { bericht.verworfen++; continue; }
      if (stufe === 'vorschlaege') {
        this.g.db.prepare('INSERT INTO vorschlaege (id, art, daten, quelle, status, erstellt_am) VALUES (?, ?, ?, ?, ?, ?)')
          .run(neueId('v'), 'notiz', JSON.stringify({ ...n, aufgabe: aufgabe?.id, ergebnis: ergebnis?.id }), 'ki', 'offen', jetzt());
        bericht.vorschlaege++;
        continue;
      }
      try {
        const r = await this.#anwenden(n, { aufgabe, ergebnis, stufe });
        (r.neu ? bericht.neu : bericht.ergaenzt).push(r.id);
      } catch (e) { bericht.verworfen++; bericht.fehler = e.message; }
    }
    return bericht;
  }

  async #gleicheNotiz(n) {
    const z = this.notizen.finde(n.titel);
    if (z) return z.eintrag_id;
    if (this.vektor && !this.vektor.einbetter.lokal) {
      try {
        const r = await this.vektor.vektorSuche(`${n.titel}\n${n.inhalt}`, { limit: 1, art: 'notiz' });
        if (r[0] && r[0].aehnlichkeit >= 0.9) return r[0].id;
      } catch { /* ohne Bedeutung */ }
    }
    return null;
  }

  async #anwenden(n, { aufgabe, ergebnis, stufe }) {
    const vorhanden = await this.#gleicheNotiz(n);
    const bezuege = [...new Set((n.bezuege || []).map((b) => String(b).trim()).filter(Boolean))]
      .map((b) => this.notizen.finde(b)).filter(Boolean).filter((z) => z.eintrag_id !== vorhanden);
    const kiVerwandt = bezuege.map((z) => `[[${z.pfad.replace(/\.md$/i, '').split('/').pop()}]]`);
    const quelle = ergebnis?.quelle || 'ki';
    if (vorhanden) {
      const alt = this.notizen.lesen(vorhanden);
      if (alt.text.includes(n.inhalt.trim().slice(0, 80))) return { id: vorhanden, neu: false };
      let text = `${alt.text.replace(/\s+$/, '')}\n\n${n.inhalt.trim()}\n`;
      if (kiVerwandt.length) {
        const fm = trenneFrontmatter(text).frontmatter;
        text = setzeFrontmatterFeld(text, 'ki-verwandt', [...new Set([...(fm['ki-verwandt'] || []), ...kiVerwandt])]);
      }
      this.notizen.speichern(vorhanden, text, { basisRev: alt.rev, herkunft: 'ki', quelle, grund: `Wissenspflege aus ${ergebnis?.id || 'Antwort'}` });
      this.#bezuegeStatus(vorhanden, bezuege, stufe);
      return { id: vorhanden, neu: false };
    }
    const frontmatter = { tags: (n.tags || []).map((t) => String(t).replace(/^#/, '')).filter(Boolean), 'ki-verwandt': kiVerwandt.length ? kiVerwandt : undefined };
    if (!frontmatter.tags.length) delete frontmatter.tags;
    const neu = this.notizen.anlegen({ titel: n.titel, ordner: this.ordner, koerper: `${n.inhalt.trim()}\n`, frontmatter, herkunft: 'ki', quelle, grund: `Wissenspflege aus ${ergebnis?.id || 'Antwort'}` });
    if (aufgabe?.id && this.g.holenRoh(aufgabe.id)) { try { this.g.verknuepfen(neu.id, aufgabe.id, 'basiert_auf', { herkunft: 'ki', grund: 'wissenspflege' }); } catch { /* egal */ } }
    if (ergebnis?.id && this.g.holenRoh(ergebnis.id)) { try { this.g.verknuepfen(neu.id, ergebnis.id, 'basiert_auf', { herkunft: 'ki', grund: 'wissenspflege' }); } catch { /* egal */ } }
    this.#bezuegeStatus(neu.id, bezuege, stufe, true);
    return { id: neu.id, neu: true };
  }

  /** einfach: Bezüge unter neuen aktiv, zu Notizen des Menschen nur Vorschlag; voll: überall aktiv. */
  #bezuegeStatus(id, bezuege, stufe, istNeu = false) {
    for (const z of bezuege) {
      const k = this.g.verknuepfung(id, z.eintrag_id, 'verwandt');
      if (!k || k.status === 'abgelehnt') continue;
      const ziel = this.g.holen(z.eintrag_id);
      const vomMenschen = ziel && !['ki', 'myzel'].includes(ziel.quelle) && !(ziel.metadaten?.pfad || '').startsWith(`${this.ordner}/`);
      const aktiv = stufe === 'voll' || (istNeu && !vomMenschen);
      if (aktiv && k.status !== 'aktiv') this.g.verknuepfungStatusSetzen(id, z.eintrag_id, 'verwandt', 'aktiv');
    }
  }

  vorschlaege() {
    return this.g.db.prepare("SELECT * FROM vorschlaege WHERE art = 'notiz' AND status = 'offen' ORDER BY erstellt_am DESC").all().map((r) => ({ ...r, daten: JSON.parse(r.daten) }));
  }

  async vorschlagEntscheiden(id, annehmen) {
    const r = this.g.db.prepare('SELECT * FROM vorschlaege WHERE id = ?').get(id);
    if (!r) throw new Error('Vorschlag nicht gefunden');
    let ergebnis = null;
    if (annehmen) {
      const d = JSON.parse(r.daten);
      ergebnis = await this.#anwenden(d, { aufgabe: d.aufgabe ? this.g.holen(d.aufgabe) : null, ergebnis: d.ergebnis ? this.g.holen(d.ergebnis) : null, stufe: 'einfach' });
    }
    this.g.db.prepare('UPDATE vorschlaege SET status = ? WHERE id = ?').run(annehmen ? 'angenommen' : 'abgelehnt', id);
    return ergebnis;
  }
}
