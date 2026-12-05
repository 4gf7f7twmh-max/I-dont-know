// Versionen für Canvas (Schema 5): je Datei eine Reihe, je Speichern eine Version.
// Schnell aufeinanderfolgende Speicherungen derselben Herkunft werden gesammelt.
import { createHash } from 'node:crypto';
import { neueId, jetzt } from '../gedaechtnis/store.js';

export const SAMMEL_FENSTER_MS = 60_000;
const hash = (t) => createHash('sha256').update(t).digest('hex').slice(0, 32);

export class CanvasVersionen {
  constructor(g) { this.g = g; }

  reihe(pfad, { anlegen = true } = {}) {
    const k = pfad.toLowerCase().normalize('NFC');
    let r = this.g.db.prepare('SELECT * FROM canvas_reihen WHERE pfad_klein = ?').get(k);
    if (!r && anlegen) {
      const id = neueId('c');
      this.g.db.prepare('INSERT INTO canvas_reihen (id, pfad, pfad_klein, erstellt_am) VALUES (?, ?, ?, ?)').run(id, pfad, k, jetzt());
      r = this.g.db.prepare('SELECT * FROM canvas_reihen WHERE id = ?').get(id);
    }
    return r ? { ...r } : null;
  }

  merken(pfad, text, { herkunft = 'mensch', quelle = null, grund = null } = {}) {
    let daten = {};
    try { daten = JSON.parse(text); } catch { /* ungültiges JSON trotzdem sichern */ }
    const r = this.reihe(pfad);
    const h = hash(text);
    const letzte = this.g.db.prepare('SELECT * FROM canvas_versionen WHERE reihe = ? ORDER BY id DESC LIMIT 1').get(r.id);
    if (letzte?.hash === h) return { ...letzte, unveraendert: true };
    const zeit = jetzt();
    const knoten = Array.isArray(daten.nodes) ? daten.nodes.length : null;
    const kanten = Array.isArray(daten.edges) ? daten.edges.length : null;
    if (letzte && letzte.herkunft === herkunft && Date.now() - Date.parse(letzte.zeit) < SAMMEL_FENSTER_MS) {
      this.g.db.prepare('UPDATE canvas_versionen SET text = ?, hash = ?, knoten = ?, kanten = ?, zeit = ?, sammeln = sammeln + 1, pfad = ? WHERE id = ?')
        .run(text, h, knoten, kanten, zeit, pfad, letzte.id);
      return { ...this.g.db.prepare('SELECT * FROM canvas_versionen WHERE id = ?').get(letzte.id) };
    }
    const nummer = (letzte?.nummer || 0) + 1;
    this.g.db.prepare(`INSERT INTO canvas_versionen (reihe, nummer, pfad, text, hash, herkunft, quelle, grund, geraet, sammeln, knoten, kanten, erstellt_am, zeit)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`).run(r.id, nummer, pfad, text, h, herkunft, quelle, grund, this.g.geraet, knoten, kanten, zeit, zeit);
    return { reihe: r.id, nummer, hash: h };
  }

  umbenennen(alt, neu) {
    const r = this.reihe(alt, { anlegen: false });
    if (r) this.g.db.prepare('UPDATE canvas_reihen SET pfad = ?, pfad_klein = ? WHERE id = ?').run(neu, neu.toLowerCase().normalize('NFC'), r.id);
  }

  geloescht(pfad) {
    const r = this.reihe(pfad, { anlegen: false });
    if (r) this.g.db.prepare('UPDATE canvas_reihen SET geloescht_am = ?, pfad_klein = NULL WHERE id = ?').run(jetzt(), r.id);
  }

  liste(pfad) {
    const r = this.reihe(pfad, { anlegen: false });
    if (!r) return [];
    return this.g.db.prepare('SELECT id, nummer, hash, herkunft, quelle, grund, sammeln, knoten, kanten, zeit FROM canvas_versionen WHERE reihe = ? ORDER BY id DESC').all(r.id).map((v) => ({ ...v }));
  }

  version(id) { const v = this.g.db.prepare('SELECT * FROM canvas_versionen WHERE id = ?').get(id); return v ? { ...v } : null; }
}
