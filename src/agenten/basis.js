// Basisklasse für Agenten-Adapter.
import { spawn } from 'node:child_process';
import { existsSync, statSync, accessSync, constants } from 'node:fs';
import { join, delimiter, isAbsolute } from 'node:path';
import { homedir } from 'node:os';

export class AgentFehler extends Error {
  constructor(meldung, { code = 'fehler', ausgabe = '', limit = false } = {}) {
    super(meldung); this.name = 'AgentFehler'; this.code = code; this.ausgabe = ausgabe; this.limit = limit;
  }
}

/** Modellnamen streng prüfen: keine eingeschmuggelten Schalter. */
export function pruefeModell(modell) {
  if (modell == null || modell === '') return null;
  const m = String(modell).trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._:\/\-\[\]]{0,99}$/.test(m)) throw new AgentFehler(`Ungültiger Modellname „${m}“`, { code: 'ungueltig' });
  return m;
}

export function pruefeAufwand(aufwand, erlaubt) {
  if (aufwand == null || aufwand === '') return null;
  const a = String(aufwand).trim().toLowerCase();
  if (erlaubt && !erlaubt.includes(a)) throw new AgentFehler(`Unbekannter Aufwand „${a}“. Erlaubt: ${erlaubt.join(', ')}`, { code: 'ungueltig' });
  if (!/^[a-z0-9-]{1,20}$/.test(a)) throw new AgentFehler(`Ungültiger Aufwand „${a}“`, { code: 'ungueltig' });
  return a;
}

/** Ersetzt {prompt}, {modell}, {aufwand}, {ausgabedatei} in einer Argumentliste. Leere Gruppen fallen weg. */
export function setzeEin(vorlage, werte) {
  const out = [];
  for (const teil of vorlage) {
    if (Array.isArray(teil)) {
      const fehlt = teil.some((t) => /\{(\w+)\}/.test(t) && [...t.matchAll(/\{(\w+)\}/g)].some((m) => werte[m[1]] == null || werte[m[1]] === ''));
      if (!fehlt) out.push(...setzeEin(teil, werte));
      continue;
    }
    out.push(String(teil).replace(/\{(\w+)\}/g, (_, k) => (werte[k] ?? '')));
  }
  return out;
}

export function findeBefehl(befehl, env = process.env, zusatz = []) {
  if (!befehl) return null;
  if (isAbsolute(befehl)) return istAusfuehrbar(befehl) ? befehl : null;
  const pfade = [...(env.PATH || '').split(delimiter), ...zusatz, join(homedir(), '.local', 'bin'), '/opt/homebrew/bin', '/usr/local/bin'];
  for (const p of pfade) {
    if (!p) continue;
    const kandidat = join(p, befehl);
    if (istAusfuehrbar(kandidat)) return kandidat;
  }
  return null;
}

function istAusfuehrbar(p) {
  try { if (!existsSync(p) || !statSync(p).isFile()) return false; accessSync(p, constants.X_OK); return true; } catch { return false; }
}

export class Adapter {
  constructor(name, einst = {}, { env = process.env } = {}) {
    this.name = name;
    this.einst = einst;
    this.env = env;
    this.typ = einst.typ;
    this.staerken = einst.staerken || ['allgemein'];
    this.beschreibung = einst.beschreibung || '';
    this.lokal = false;
    this.automatisch = einst.automatisch !== false;
    this.aktiv = einst.aktiv !== false;
    this.zeitlimitMs = (einst.zeitlimitSekunden || 600) * 1000;
  }

  get anbieter() { return this.typ; }
  async verfuegbar() { return true; }
  async modelle() { return this.einst.modelle || []; }

  /** @returns {Promise<{ text: string, modell?: string, aufwand?: string, roh?: any }>} */
  async ausfuehren() { throw new AgentFehler('Nicht umgesetzt'); }

  /** Kindprozess mit Zeitlimit; SIGTERM, nach 5 s hart. */
  prozess(befehl, argumente, { cwd, signal, env = {}, eingabe, zeitlimitMs = this.zeitlimitMs } = {}) {
    return new Promise((resolve, reject) => {
      let kind;
      try {
        kind = spawn(befehl, argumente, { cwd, env: { ...this.env, ...env }, stdio: ['pipe', 'pipe', 'pipe'] });
      } catch (e) { reject(new AgentFehler(`${this.name}: Start fehlgeschlagen: ${e.message}`, { code: 'start' })); return; }
      let aus = '', fehler = '', beendet = false, hart;
      const stopp = (grund) => {
        if (beendet) return;
        kind.kill('SIGTERM');
        hart = setTimeout(() => { try { kind.kill('SIGKILL'); } catch { /* weg */ } }, 5000);
        reject(new AgentFehler(`${this.name}: ${grund}`, { code: grund === 'Zeitlimit überschritten' ? 'zeitlimit' : 'abgebrochen', ausgabe: aus + fehler }));
        beendet = true;
      };
      const timer = setTimeout(() => stopp('Zeitlimit überschritten'), zeitlimitMs);
      const ab = () => stopp('abgebrochen');
      signal?.addEventListener('abort', ab, { once: true });
      kind.stdout.on('data', (d) => { aus += d; });
      kind.stderr.on('data', (d) => { fehler += d; });
      kind.on('error', (e) => { if (beendet) return; beendet = true; clearTimeout(timer); reject(new AgentFehler(`${this.name}: ${e.code === 'ENOENT' ? `Befehl „${befehl}“ nicht gefunden` : e.message}`, { code: e.code === 'ENOENT' ? 'fehlt' : 'start' })); });
      kind.on('close', (code) => {
        clearTimeout(timer); clearTimeout(hart);
        signal?.removeEventListener('abort', ab);
        if (beendet) return;
        beendet = true;
        resolve({ code, aus, fehler });
      });
      if (eingabe != null) kind.stdin.end(eingabe); else kind.stdin.end();
    });
  }

  /** Prüft Exit-Code und typische Fehltexte. */
  pruefeLauf({ code, aus, fehler }) {
    if (code !== 0) {
      const text = (fehler || aus || '').trim();
      throw new AgentFehler(`${this.name} beendet mit Code ${code}: ${text.slice(0, 800)}`, { code: 'exit', ausgabe: text });
    }
  }

  info() {
    return { name: this.name, typ: this.typ, staerken: this.staerken, beschreibung: this.beschreibung, lokal: this.lokal, automatisch: this.automatisch, aktiv: this.aktiv };
  }
}
