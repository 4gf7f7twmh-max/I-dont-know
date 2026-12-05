// Adapter für die Abo-Kommandozeilen: Claude Code, Codex CLI, Antigravity (agy), Gemini CLI.
// Alle Argumente lassen sich in config.json je Agent überschreiben:
// argumente, modellArgumente, aufwandArgumente, aufwandStufen, modelle.
import { mkdtempSync, readFileSync, rmSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join } from 'node:path';
import { Adapter, AgentFehler, setzeEin, findeBefehl, pruefeModell, pruefeAufwand } from './basis.js';

export class CliAdapter extends Adapter {
  constructor(name, einst, opts) {
    super(name, einst, opts);
    this.befehl = einst.befehl;
  }

  get standardArgumente() { return ['{prompt}']; }
  get standardModellArgumente() { return []; }
  get standardAufwandArgumente() { return []; }
  get standardAufwandStufen() { return null; }

  argumente({ prompt, modell, aufwand, ausgabedatei }) {
    const m = pruefeModell(modell ?? this.einst.modell);
    const a = pruefeAufwand(aufwand ?? this.einst.aufwand, this.einst.aufwandStufen || this.standardAufwandStufen);
    const vorlage = [
      ...(m ? (this.einst.modellArgumente || this.standardModellArgumente) : []),
      ...(a ? (this.einst.aufwandArgumente || this.standardAufwandArgumente) : []),
      ...(this.einst.argumente || this.standardArgumente),
    ];
    return { args: setzeEin(vorlage, { prompt, modell: m, aufwand: a, ausgabedatei }), modell: m, aufwand: a };
  }

  befehlPfad() { return findeBefehl(this.befehl, this.env, this.zusatzPfade?.() || []); }

  async verfuegbar() { return !!this.befehlPfad(); }

  prozessEnv() { return {}; }

  async ausfuehren({ prompt, cwd, signal, modell, aufwand } = {}) {
    const pfad = this.befehlPfad();
    if (!pfad) throw new AgentFehler(`${this.name}: Befehl „${this.befehl}“ nicht gefunden`, { code: 'fehlt' });
    const { args, modell: m, aufwand: a } = this.argumente({ prompt, modell, aufwand });
    const lauf = await this.prozess(pfad, args, { cwd, signal, env: this.prozessEnv() });
    return { ...this.auswerten(lauf), modell: m, aufwand: a };
  }

  auswerten(lauf) {
    this.pruefeLauf(lauf);
    return { text: lauf.aus.trim() };
  }
}

export class ClaudeCodeAdapter extends CliAdapter {
  constructor(name, einst, opts) {
    super(name, { staerken: ['code', 'text', 'analyse', 'allgemein'], beschreibung: 'Claude Code (Abo-Login)', ...einst }, opts);
  }
  get standardArgumente() { return ['-p', '{prompt}', '--output-format', 'json']; }
  get standardModellArgumente() { return ['--model', '{modell}']; }
  get standardAufwandArgumente() { return ['--effort', '{aufwand}']; }
  get standardAufwandStufen() { return ['low', 'medium', 'high', 'xhigh', 'max']; }
  async modelle() { return this.einst.modelle || ['opus', 'sonnet', 'haiku']; }
  auswerten(lauf) {
    let j = null;
    try { j = JSON.parse(lauf.aus); } catch { /* kein JSON */ }
    if (j && typeof j === 'object') {
      if (j.is_error) throw new AgentFehler(`${this.name}: ${String(j.result || j.error || 'Fehler').slice(0, 800)}`, { code: 'agent', ausgabe: String(j.result || '') });
      if (lauf.code !== 0 && !j.result) this.pruefeLauf(lauf);
      return { text: String(j.result ?? '').trim(), roh: { kosten: j.total_cost_usd, dauerMs: j.duration_ms, sitzung: j.session_id } };
    }
    this.pruefeLauf(lauf);
    return { text: lauf.aus.trim() };
  }
}

export class CodexAdapter extends CliAdapter {
  constructor(name, einst, opts) {
    super(name, { staerken: ['code', 'analyse', 'allgemein'], beschreibung: 'Codex CLI (ChatGPT-Abo)', ...einst }, opts);
    this.codexHome = einst.codexHome;
  }
  get standardArgumente() { return ['exec', '--skip-git-repo-check', '--output-last-message', '{ausgabedatei}', '{prompt}']; }
  get standardModellArgumente() { return ['-m', '{modell}']; }
  get standardAufwandArgumente() { return ['-c', 'model_reasoning_effort="{aufwand}"']; }
  get standardAufwandStufen() { return ['minimal', 'low', 'medium', 'high', 'xhigh']; }
  prozessEnv() { return this.codexHome ? { CODEX_HOME: this.codexHome } : {}; }
  argumente(werte) {
    // exec muss vor den Schaltern stehen
    const r = super.argumente(werte);
    if (!this.einst.argumente && r.args.includes('exec') && r.args[0] !== 'exec') {
      r.args = ['exec', ...r.args.filter((x, i) => !(x === 'exec' && i === r.args.indexOf('exec')))];
    }
    return r;
  }
  async verfuegbar() {
    if (!this.befehlPfad()) return false;
    if (this.codexHome && !existsSync(this.codexHome)) return false;
    if (this.codexHome && !existsSync(join(this.codexHome, 'auth.json'))) return false;
    return true;
  }
  async modelle() {
    if (this.einst.modelle) return this.einst.modelle;
    try {
      const cache = JSON.parse(readFileSync(join(this.codexHome || join(homedir(), '.codex'), 'models_cache.json'), 'utf8'));
      const liste = Array.isArray(cache) ? cache : cache.models || cache.data || [];
      return liste.map((m) => (typeof m === 'string' ? m : m.slug || m.id || m.name)).filter(Boolean);
    } catch { return []; }
  }
  async ausfuehren({ prompt, cwd, signal, modell, aufwand } = {}) {
    const pfad = this.befehlPfad();
    if (!pfad) throw new AgentFehler(`${this.name}: Befehl „${this.befehl}“ nicht gefunden`, { code: 'fehlt' });
    if (this.codexHome) mkdirSync(this.codexHome, { recursive: true });
    const tmp = mkdtempSync(join(tmpdir(), 'myzel-codex-'));
    const ausgabedatei = join(tmp, 'antwort.txt');
    try {
      const { args, modell: m, aufwand: a } = this.argumente({ prompt, modell, aufwand, ausgabedatei });
      const lauf = await this.prozess(pfad, args, { cwd: cwd || tmp, signal, env: this.prozessEnv() });
      this.pruefeLauf(lauf);
      const text = existsSync(ausgabedatei) ? readFileSync(ausgabedatei, 'utf8').trim() : lauf.aus.trim();
      if (!text) throw new AgentFehler(`${this.name}: leere Antwort`, { code: 'leer', ausgabe: lauf.fehler });
      return { text, modell: m, aufwand: a };
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
}

export class AntigravityAdapter extends CliAdapter {
  constructor(name, einst, opts) {
    super(name, { staerken: ['recherche', 'text', 'allgemein'], beschreibung: 'Antigravity CLI (Google-Login)', ...einst }, opts);
  }
  zusatzPfade() { return [join(homedir(), '.local', 'bin')]; }
  get standardArgumente() { return ['-p', '{prompt}']; }
  get standardModellArgumente() { return ['--model', '{modell}']; }
  get standardAufwandArgumente() { return []; } // Aufwand steckt im Modellnamen
  async modelle() {
    if (this.einst.modelle) return this.einst.modelle;
    const pfad = this.befehlPfad();
    if (!pfad) return [];
    try {
      const lauf = await this.prozess(pfad, ['models'], { zeitlimitMs: 20_000 });
      return lauf.aus.split(/\s+/).filter((m) => /^gemini-/.test(m));
    } catch { return []; }
  }
  async ausfuehren({ prompt, cwd, signal, modell } = {}) {
    // ohne cwd in leerem Temp-Ordner, damit agy keine fremden Dateien liest
    const tmp = cwd ? null : mkdtempSync(join(tmpdir(), 'myzel-agy-'));
    try { return await super.ausfuehren({ prompt, cwd: cwd || tmp, signal, modell, aufwand: null }); }
    finally { if (tmp) rmSync(tmp, { recursive: true, force: true }); }
  }
}

export class GeminiAdapter extends CliAdapter {
  constructor(name, einst, opts) {
    super(name, { staerken: ['recherche', 'text', 'allgemein'], beschreibung: 'Gemini CLI (nur mit API-Schlüssel/Firmenlizenz)', ...einst }, opts);
  }
  get standardArgumente() { return ['-p', '{prompt}']; }
  get standardModellArgumente() { return ['-m', '{modell}']; }
  async modelle() {
    if (this.einst.modelle) return this.einst.modelle;
    const pfad = this.befehlPfad();
    if (!pfad) return [];
    try { const l = await this.prozess(pfad, ['--list-models'], { zeitlimitMs: 20_000 }); return l.aus.split(/\s+/).filter((m) => /^gemini-/.test(m)); } catch { return []; }
  }
}
