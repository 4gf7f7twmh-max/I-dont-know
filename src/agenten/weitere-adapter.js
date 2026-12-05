// Weitere Adapter: Ollama (HTTP), myzel-ki (über KiVerwaltung), manuell, attrappe.
import { Adapter, AgentFehler, pruefeModell } from './basis.js';
import { OllamaClient } from '../ki/ollama.js';

export class OllamaAdapter extends Adapter {
  constructor(name, einst, opts = {}) {
    super(name, { staerken: ['lokal'], beschreibung: `Ollama lokal (${einst.modell || 'qwen3:4b'})`, ...einst }, opts);
    this.lokal = true;
    this.client = opts.client || new OllamaClient({ url: einst.url || 'http://127.0.0.1:11434', kontext: einst.kontext || 8192 });
  }
  async verfuegbar() { return this.client.verfuegbar(); }
  async modelle() { try { return (await this.client.modelle()).map((m) => m.name); } catch { return []; } }
  async ausfuehren({ prompt, signal, modell } = {}) {
    const m = pruefeModell(modell) || this.einst.modell || 'qwen3:4b';
    try {
      const r = await this.client.erzeugen({ modell: m, prompt, signal, zeitlimitMs: this.zeitlimitMs });
      return { text: r.text, modell: m };
    } catch (e) { throw new AgentFehler(`${this.name}: ${e.message}`, { code: 'agent' }); }
  }
}

export class MyzelKiAdapter extends Adapter {
  constructor(name, einst, opts = {}) {
    super(name, { staerken: ['lokal'], beschreibung: 'Lokale KI von Myzel (Ollama über die KI-Verwaltung)', ...einst }, opts);
    this.lokal = true;
    this.ki = opts.ki || null;
  }
  async verfuegbar() { return !!this.ki && this.ki.verfuegbar(); }
  async ausfuehren({ prompt, signal, modell } = {}) {
    if (!this.ki) throw new AgentFehler(`${this.name}: keine lokale KI eingerichtet`, { code: 'fehlt' });
    try {
      const r = await this.ki.erzeugen({ prompt, signal, modell: pruefeModell(modell) || undefined });
      return { text: r.text, modell: r.modell };
    } catch (e) { throw new AgentFehler(`${this.name}: ${e.message}`, { code: 'agent' }); }
  }
}

/** Text wird kopiert, die Antwort von Hand eingefügt (Web-Oberflächen wie Perplexity, Grok). Nicht automatisch. */
export class ManuellAdapter extends Adapter {
  constructor(name, einst, opts) {
    super(name, { staerken: [], beschreibung: einst.hinweis || 'Von Hand', ...einst }, opts);
    this.automatisch = false;
    this.manuell = true;
  }
  async ausfuehren({ antwort } = {}) {
    if (!antwort?.trim()) throw new AgentFehler('Für „manuell“ bitte die Antwort von Hand einfügen', { code: 'manuell' });
    return { text: antwort.trim() };
  }
}

/** Nur für Tests (in der Automatik nur mit inAutomatik). */
export class AttrappeAdapter extends Adapter {
  constructor(name, einst, opts) {
    super(name, { staerken: ['allgemein'], beschreibung: 'Attrappe für Tests', ...einst }, opts);
    this.automatisch = !!einst.inAutomatik;
    this.attrappe = true;
    this.aufrufe = [];
  }
  async ausfuehren(args = {}) {
    this.aufrufe.push(args);
    const e = this.einst;
    if (typeof e.antwort === 'function') return { text: await e.antwort(args), modell: args.modell || 'attrappe' };
    if (e.fehler) throw new AgentFehler(typeof e.fehler === 'string' ? e.fehler : 'Attrappe meldet Fehler', { code: 'agent', ausgabe: e.fehler });
    if (e.verzoegerungMs) await new Promise((r) => setTimeout(r, e.verzoegerungMs));
    const frage = (args.prompt || '').split('## Aufgabe').pop().trim().split('\n')[0];
    return { text: e.antwort || `Attrappe antwortet auf: ${frage}`, modell: args.modell || 'attrappe', aufwand: args.aufwand };
  }
}
