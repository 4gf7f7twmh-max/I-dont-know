// Hintergrundaufträge für lange Agentenläufe: die Oberfläche fragt jede Sekunde den Stand ab.
import { randomBytes } from 'node:crypto';

export const AUFBEWAHREN_MS = 30 * 60_000;
export const MAX_AUFTRAEGE = 200;

export class Auftraege {
  constructor() { this.liste = new Map(); }

  starten(art, arbeit) {
    this.#aufraeumen();
    const id = `a_${randomBytes(6).toString('hex')}`;
    const steuerung = new AbortController();
    const a = { id, art, status: 'laeuft', gestartet: new Date().toISOString(), ende: null, schritte: [], ergebnis: null, fehler: null, steuerung };
    this.liste.set(id, a);
    const melde = (s) => { a.schritte.push({ zeit: new Date().toISOString(), ...s }); };
    Promise.resolve().then(() => arbeit({ signal: steuerung.signal, melde }))
      .then((r) => { a.ergebnis = r; a.status = steuerung.signal.aborted ? 'abgebrochen' : 'fertig'; })
      .catch((e) => { a.fehler = e.message; a.status = steuerung.signal.aborted ? 'abgebrochen' : 'fehler'; a.versuche = e.versuche; })
      .finally(() => { a.ende = new Date().toISOString(); });
    return this.stand(id);
  }

  stand(id) {
    const a = this.liste.get(id);
    if (!a) return null;
    const { steuerung, ...rest } = a;
    return rest;
  }

  abbrechen(id) {
    const a = this.liste.get(id);
    if (!a || a.status !== 'laeuft') return false;
    a.steuerung.abort();
    return true;
  }

  laufende() { return [...this.liste.values()].filter((a) => a.status === 'laeuft').map((a) => this.stand(a.id)); }

  async alleBeendet() { while (this.laufende().length) await new Promise((r) => setTimeout(r, 20)); }

  #aufraeumen() {
    const grenze = Date.now() - AUFBEWAHREN_MS;
    for (const [id, a] of this.liste) if (a.ende && Date.parse(a.ende) < grenze) this.liste.delete(id);
    while (this.liste.size >= MAX_AUFTRAEGE) {
      const fertig = [...this.liste.values()].find((a) => a.status !== 'laeuft');
      if (!fertig) break;
      this.liste.delete(fertig.id);
    }
  }
}
