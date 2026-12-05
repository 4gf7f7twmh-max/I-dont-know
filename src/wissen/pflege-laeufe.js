// Jede Ausführung der Notizpflege als pflege_laeufe mit Schritten, rückgängig machbar.
import { neueId, jetzt, GedaechtnisFehler } from '../gedaechtnis/store.js';

export class PflegeLaeufe {
  constructor(g, notizen) { this.g = g; this.notizen = notizen; }

  starten(art, beschreibung = '', herkunft = 'mensch') {
    const lauf = { id: neueId('p'), art, beschreibung, herkunft, schritte: [] };
    return {
      lauf,
      schritt: (s) => { lauf.schritte.push({ ...s, zeit: jetzt() }); },
      abschliessen: () => {
        this.g.db.prepare('INSERT INTO pflege_laeufe (id, art, beschreibung, herkunft, schritte, status, erstellt_am) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .run(lauf.id, art, beschreibung, herkunft, JSON.stringify(lauf.schritte), 'ausgefuehrt', jetzt());
        return this.holen(lauf.id);
      },
    };
  }

  holen(id) {
    const r = this.g.db.prepare('SELECT * FROM pflege_laeufe WHERE id = ?').get(id);
    return r ? { ...r, schritte: JSON.parse(r.schritte) } : null;
  }

  liste({ limit = 50 } = {}) {
    return this.g.db.prepare('SELECT * FROM pflege_laeufe ORDER BY erstellt_am DESC LIMIT ?').all(limit).map((r) => ({ ...r, schritte: JSON.parse(r.schritte) }));
  }

  /** Macht die Schritte in umgekehrter Reihenfolge rückgängig. */
  rueckgaengig(id) {
    const lauf = this.holen(id);
    if (!lauf) throw new GedaechtnisFehler(`Lauf ${id} nicht gefunden`, 'nicht_gefunden');
    if (lauf.status === 'rueckgaengig') throw new GedaechtnisFehler('Lauf ist schon rückgängig gemacht');
    const fehler = [];
    for (const s of [...lauf.schritte].reverse()) {
      try {
        switch (s.typ) {
          case 'notiz_angelegt': this.notizen.loeschen(s.id, { herkunft: 'myzel' }); break;
          case 'notiz_geaendert': {
            const n = this.notizen.lesen(s.id);
            if (n) this.notizen.speichern(s.id, s.vorher, { herkunft: 'myzel', grund: `Pflege-Lauf ${id} rückgängig` });
            break;
          }
          case 'notiz_geloescht': {
            let n;
            try { n = this.notizen.wiederherstellen(s.pfad, { herkunft: 'myzel' }); }
            catch { n = this.notizen.anlegen({ pfad: s.pfad, text: s.vorher, herkunft: 'myzel', grund: `Pflege-Lauf ${id} rückgängig` }); }
            if (n.id !== s.id) fehler.push(`${s.pfad}: neue ID ${n.id}`);
            break;
          }
          case 'notiz_umbenannt': this.notizen.umbenennen(s.id, s.von, { linksAnpassen: true, herkunft: 'myzel' }); break;
          case 'verknuepfung_status':
            if (s.vorher == null) this.g.entknuepfen(s.von_id, s.zu_id, s.beziehung);
            else this.g.verknuepfungStatusSetzen(s.von_id, s.zu_id, s.beziehung, s.vorher);
            break;
          case 'paar_status':
            this.g.db.prepare('UPDATE notiz_paare SET status = ?, entschieden_am = NULL WHERE a_id = ? AND b_id = ? AND art = ?').run(s.vorher || 'offen', s.a_id, s.b_id, s.art);
            break;
          case 'canvas_angelegt': this.notizen.canvasse?.loeschen(s.pfad); break;
          default: fehler.push(`unbekannter Schritt ${s.typ}`);
        }
      } catch (e) { fehler.push(`${s.typ}: ${e.message}`); }
    }
    const status = fehler.length ? 'teilweise' : 'rueckgaengig';
    this.g.db.prepare('UPDATE pflege_laeufe SET status = ?, rueckgaengig_am = ? WHERE id = ?').run(status, jetzt(), id);
    return { ...this.holen(id), fehler };
  }
}
