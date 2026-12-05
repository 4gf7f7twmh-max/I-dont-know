// KiVerwaltung: lokales Sprachmodell über Ollama, Modellwahl, Warteschlange, num_ctx.
import { OllamaClient } from './ollama.js';
import { STANDARD_KI } from '../konfiguration.js';

export class KiVerwaltung {
  constructor(konfig = {}, { client, rolle = 'einzeln' } = {}) {
    this.konfig = konfig;
    this.ki = { ...STANDARD_KI, ...(konfig.ki || {}), modelle: { ...STANDARD_KI.modelle, ...(konfig.ki?.modelle || {}) } };
    this.rolle = rolle;
    this.client = client || new OllamaClient({ url: konfig.ollamaUrl || 'http://127.0.0.1:11434', kontext: this.ki.kontext, keepAlive: this.ki.keepAlive });
    this.kette = Promise.resolve();
    this.wartend = 0;
    this.letzterFehler = null;
    this.verfuegbarCache = { zeit: 0, wert: false };
  }

  get modell() { return this.rolle === 'server' ? this.ki.modelle.server : this.ki.modelle.lokal; }

  async verfuegbar({ frisch = false } = {}) {
    if (!frisch && Date.now() - this.verfuegbarCache.zeit < 30_000) return this.verfuegbarCache.wert;
    const wert = await this.client.verfuegbar();
    this.verfuegbarCache = { zeit: Date.now(), wert };
    return wert;
  }

  async modelle() { try { return await this.client.modelle(); } catch { return []; } }

  /** Warteschlange: immer nur ein Aufruf an das lokale Modell. */
  #einreihen(fn) {
    this.wartend++;
    const lauf = this.kette.then(fn, fn);
    this.kette = lauf.catch(() => {}).finally(() => { this.wartend--; });
    return lauf;
  }

  erzeugen({ prompt, system, format, modell, signal, optionen } = {}) {
    return this.#einreihen(async () => {
      try {
        const r = await this.client.erzeugen({ modell: modell || this.modell, prompt, system, format, signal, optionen });
        this.letzterFehler = null;
        return r;
      } catch (e) { this.letzterFehler = e.message; throw e; }
    });
  }

  /** JSON nach Schema; ungültiges JSON → null. */
  async json(prompt, { system, schema, modell, signal } = {}) {
    const r = await this.erzeugen({ prompt, system, format: schema || 'json', modell, signal, optionen: { temperature: 0.1 } });
    const t = r.text.trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
    try { return JSON.parse(t); }
    catch {
      const m = t.match(/\{[\s\S]*\}/);
      if (m) { try { return JSON.parse(m[0]); } catch { /* ungültig */ } }
      return null;
    }
  }

  async zusammenfassen(text, { modell } = {}) {
    const r = await this.erzeugen({
      modell,
      system: 'Du fasst deutsche Notizen sachlich und knapp zusammen. Keine Einleitung, keine Wertung, nichts erfinden.',
      prompt: `Fasse die folgenden Einträge zu einem Eintrag zusammen. Behalte alle Fakten, Zahlen und Quellen.\n\n${text}`,
    });
    return r.text.trim();
  }

  status() {
    return { modell: this.modell, rolle: this.rolle, kontext: this.ki.kontext, wartend: this.wartend, fehler: this.letzterFehler, url: this.client.url };
  }
}
