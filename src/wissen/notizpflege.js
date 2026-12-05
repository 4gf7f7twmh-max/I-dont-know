// Notizpflege (Phase 4): Bezüge vorschlagen, Duplikate zusammenführen, Regeln, KI-Canvas.
// Jede Ausführung ist ein pflege_laeufe-Eintrag mit Schritten und lässt sich rückgängig machen.
import { PflegeLaeufe } from './pflege-laeufe.js';
import { bezuegeVorschlagen, bezugEntscheiden, offenePaare } from './ki-bezuege.js';
import { duplikateFinden, duplikateVorschau, duplikateZusammenfuehren } from './notiz-doppelte.js';
import { regeln, regelnSetzen, probelauf, ausfuehren } from './regeln.js';
import { canvasErzeugenKi } from './ki-canvas.js';

export class Notizpflege {
  constructor({ g, notizen, vektor, canvasse, hierarchie, ki }) {
    Object.assign(this, { g, notizen, vektor, canvasse, hierarchie, ki });
    this.laeufe = new PflegeLaeufe(g, notizen);
    this.notizen.canvasse = canvasse;
  }

  bezuegeVorschlagen(opts) { return bezuegeVorschlagen(this.g, this.vektor, opts); }
  offeneBezuege(opts) { return offenePaare(this.g, 'bezug', opts); }
  bezugEntscheiden(a, b, entscheidung, { herkunft = 'mensch' } = {}) {
    const l = this.laeufe.starten('bezug', `Bezug ${entscheidung}`, herkunft);
    const r = bezugEntscheiden(this.g, this.notizen, a, b, entscheidung, { lauf: l });
    return { ...r, lauf: l.abschliessen().id };
  }

  duplikateFinden(opts) { return duplikateFinden(this.g, this.vektor, opts); }
  offeneDuplikate(opts) { return offenePaare(this.g, 'doppelt', opts); }
  duplikateVorschau(a, b) { return duplikateVorschau(this.g, this.notizen, a, b); }
  duplikateZusammenfuehren(a, b, { herkunft = 'mensch' } = {}) {
    const l = this.laeufe.starten('duplikat', 'Duplikate zusammengeführt', herkunft);
    const r = duplikateZusammenfuehren(this.g, this.notizen, a, b, { lauf: l });
    return { ...r, lauf: l.abschliessen().id };
  }

  regeln() { return regeln(this.g); }
  regelnSetzen(liste) { return regelnSetzen(this.g, liste); }
  probelauf() { return probelauf(this.g, this.notizen); }
  ausfuehren({ herkunft = 'mensch' } = {}) {
    const plan = this.probelauf();
    const l = this.laeufe.starten('regeln', `${plan.length} Schritte aus Regeln`, herkunft);
    const r = ausfuehren(this.g, this.notizen, plan, { lauf: l });
    return { ...r, lauf: l.abschliessen().id };
  }

  async canvasErzeugenKi(opts) {
    const l = this.laeufe.starten('ki-canvas', `KI-Canvas ${opts?.thema || ''}`, 'ki');
    const r = await canvasErzeugenKi(this, opts);
    l.schritt({ typ: 'canvas_angelegt', pfad: r.pfad });
    return { ...r, lauf: l.abschliessen().id };
  }

  laeufeListe(opts) { return this.laeufe.liste(opts); }
  rueckgaengig(id) { return this.laeufe.rueckgaengig(id); }

  /** Hintergrund: neue Vorschläge sammeln (keine Änderungen an Notizen). */
  automatik() {
    try { return { bezuege: this.bezuegeVorschlagen({ limit: 10 }).length, duplikate: this.duplikateFinden({ limit: 10 }).length }; }
    catch (e) { return { fehler: e.message }; }
  }
}
