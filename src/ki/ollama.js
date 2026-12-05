// Ollama-Client: /api/generate, /api/embed, /api/tags.

export class OllamaFehler extends Error {
  constructor(meldung, status) { super(meldung); this.name = 'OllamaFehler'; this.status = status; }
}

export function ohneDenken(text) {
  return String(text || '').replace(/<think>[\s\S]*?<\/think>/g, '').replace(/^[\s\S]*<\/think>/, '').trim();
}

export class OllamaClient {
  constructor({ url = 'http://127.0.0.1:11434', fetch: f = globalThis.fetch, kontext = 8192, keepAlive = '10m' } = {}) {
    this.url = url.replace(/\/$/, '');
    this.fetch = f;
    this.kontext = kontext;
    this.keepAlive = keepAlive;
    this.immerDenkend = new Set(); // Modelle, die think:false nicht annehmen
  }

  async #anfrage(pfad, { methode = 'POST', daten, zeitlimitMs = 600_000, signal } = {}) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(new Error('Zeitlimit')), zeitlimitMs);
    const ab = () => ctrl.abort(signal.reason);
    signal?.addEventListener('abort', ab, { once: true });
    try {
      const r = await this.fetch(this.url + pfad, {
        method: methode, signal: ctrl.signal,
        headers: daten ? { 'content-type': 'application/json' } : undefined,
        body: daten ? JSON.stringify(daten) : undefined,
      });
      const text = await r.text();
      if (!r.ok) throw new OllamaFehler(`Ollama ${pfad}: ${r.status} ${text.slice(0, 300)}`, r.status);
      return text ? JSON.parse(text) : {};
    } catch (e) {
      if (e instanceof OllamaFehler) throw e;
      throw new OllamaFehler(`Ollama nicht erreichbar (${this.url}): ${e.message}`);
    } finally { clearTimeout(t); signal?.removeEventListener('abort', ab); }
  }

  async verfuegbar({ zeitlimitMs = 1500 } = {}) {
    try { await this.#anfrage('/api/tags', { methode: 'GET', zeitlimitMs }); return true; } catch { return false; }
  }

  async modelle() {
    const r = await this.#anfrage('/api/tags', { methode: 'GET', zeitlimitMs: 5000 });
    return (r.models || []).map((m) => ({ name: m.name || m.model, groesse: m.size, geaendert: m.modified_at }));
  }

  async erzeugen({ modell, prompt, system, format, optionen = {}, signal, zeitlimitMs } = {}) {
    const daten = {
      model: modell, prompt, system, stream: false, keep_alive: this.keepAlive,
      options: { num_ctx: this.kontext, ...optionen },
    };
    if (format) daten.format = format;
    if (!this.immerDenkend.has(modell)) daten.think = false;
    let r;
    try { r = await this.#anfrage('/api/generate', { daten, signal, zeitlimitMs }); }
    catch (e) {
      if (daten.think === false && /think/i.test(e.message)) {
        this.immerDenkend.add(modell);
        delete daten.think;
        r = await this.#anfrage('/api/generate', { daten, signal, zeitlimitMs });
      } else throw e;
    }
    return { text: ohneDenken(r.response), modell: r.model || modell, dauerMs: r.total_duration ? r.total_duration / 1e6 : undefined };
  }

  async einbetten(modell, texte, { signal } = {}) {
    const r = await this.#anfrage('/api/embed', { daten: { model: modell, input: texte, keep_alive: this.keepAlive }, signal, zeitlimitMs: 120_000 });
    if (!Array.isArray(r.embeddings) || r.embeddings.length !== texte.length) throw new OllamaFehler('Ollama lieferte keine passenden Einbettungen');
    return r.embeddings;
  }
}
