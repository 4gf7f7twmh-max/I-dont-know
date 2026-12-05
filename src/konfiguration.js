// Konfiguration: ~/.myzel/config.json wird mit den Standardwerten gemischt.
// Abschnitte flach gemischt, rollen je Rolle, agenten je Agent; null entfernt einen Agenten/eine Rolle.
import { homedir } from 'node:os';
import { join } from 'node:path';
import { readFileSync, writeFileSync, existsSync, mkdirSync, chmodSync } from 'node:fs';

export const APP_VERSION = '0.11.0';

export const STANDARD_KI = {
  kontext: 8192,
  keepAlive: '10m',
  modelle: { lokal: 'qwen3:4b', server: 'qwen3:8b', einbettung: 'qwen3-embedding:0.6b' },
};

export function myzelHome(env = process.env) {
  return env.MYZEL_HOME || join(homedir(), '.myzel');
}

export function standardKonfiguration(home) {
  return {
    datenbank: join(home, 'myzel.db'),
    projekt: 'allgemein',
    zeitlimitSekunden: 600,
    agenten: {
      claude: { typ: 'claude-code', befehl: 'claude', aktiv: true },
      'codex:konto1': { typ: 'codex', befehl: 'codex', codexHome: join(home, 'codex', 'konto1'), aktiv: true },
      'codex:konto2': { typ: 'codex', befehl: 'codex', codexHome: join(home, 'codex', 'konto2'), aktiv: false },
      'codex:konto3': { typ: 'codex', befehl: 'codex', codexHome: join(home, 'codex', 'konto3'), aktiv: false },
      gemini: { typ: 'antigravity', befehl: 'agy', aktiv: true },
      'myzel-ki': { typ: 'myzel-ki', aktiv: true },
      ollama: { typ: 'ollama', modell: 'qwen3:4b', url: 'http://127.0.0.1:11434', aktiv: false },
      manuell: { typ: 'manuell', aktiv: true, hinweis: 'Für Perplexity, Grok oder jede Web-Oberfläche: Myzel kopiert den Prompt, du fügst die Antwort von Hand ein.' },
      attrappe: { typ: 'attrappe', aktiv: true },
    },
    einbetter: 'lokal',
    einbettungsModell: 'qwen3-embedding:0.6b',
    vorwissen: { tiefe: 3, umwege: 4 },
    ollamaUrl: 'http://127.0.0.1:11434',
    verschluesselung: { aktiv: true, schluesselOrt: 'datei' },
    web: { port: 4747 },
    vault: { ordner: join(home, 'vault'), abgleichSekunden: 5 },
    ki: {},
    wissen: { automatik: 'einfach', ordner: 'Myzel', maxNeu: 6 },
    server: { port: 4848, host: '0.0.0.0', nurPrivat: true },
    sync: { intervallSekunden: 10 },
    rollen: {
      rechercheur: { agent: 'gemini', anweisung: 'Du bist der Rechercheur. Sammle belastbare Fakten, nenne zu jeder Aussage die Quelle (URL) und trenne klar zwischen Belegtem und Vermutetem.' },
      entwickler: { agent: 'claude', anweisung: 'Du bist der Entwickler. Schreibe sauberen, getesteten Code und erkläre kurz, was er tut.' },
      autor: { agent: 'claude', anweisung: 'Du bist der Autor. Schreibe klar, freundlich und in kurzen Sätzen.' },
      pruefer: { agent: 'codex', anweisung: 'Du bist der Prüfer. Suche kritisch nach Fehlern, Lücken und Widersprüchen. Sag deutlich, was falsch ist und was stimmt.' },
      planer: { agent: 'claude', anweisung: 'Du bist der Planer. Zerlege Aufgaben in wenige, klar abgegrenzte Schritte.' },
      zusammenfasser: { agent: 'claude', anweisung: 'Du fasst Ergebnisse mehrerer Agenten zu einer klaren Antwort zusammen und markierst Widersprüche.' },
    },
    automatik: { pauseNachFehlerMinuten: 15, verteilungsfensterStunden: 5 },
    // Automatischer Import beim Start der App: Claude-Code-Verläufe und Export-Dateien (ChatGPT, Claude, Gemini)
    // aus den Ordnern; null bei ordner = Standard (~/.myzel/eingang und ~/Downloads).
    autoimport: { aktiv: true, claudeCode: true, ordner: null, intervallMinuten: 60 },
  };
}

const istObjekt = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

function mischeJe(standard = {}, eigene = {}) {
  const out = {};
  for (const [k, v] of Object.entries(standard)) out[k] = { ...v };
  for (const [k, v] of Object.entries(eigene || {})) {
    if (v === null) { delete out[k]; continue; }
    out[k] = istObjekt(v) ? { ...(out[k] || {}), ...v } : v;
  }
  return out;
}

export function mischeKonfiguration(standard, eigene = {}) {
  const out = { ...standard };
  for (const [k, v] of Object.entries(eigene || {})) {
    if (k === 'agenten' || k === 'rollen') { out[k] = mischeJe(standard[k], v); continue; }
    if (v === null) { delete out[k]; continue; }
    out[k] = istObjekt(v) && istObjekt(standard[k]) ? { ...standard[k], ...v } : v;
  }
  out.ki = { ...STANDARD_KI, ...(out.ki || {}), modelle: { ...STANDARD_KI.modelle, ...(out.ki?.modelle || {}) } };
  return out;
}

export function konfigPfad(home) { return join(home, 'config.json'); }

export function ladeKonfiguration({ env = process.env, eigene } = {}) {
  const home = myzelHome(env);
  let datei = {};
  if (eigene === undefined) {
    const pfad = konfigPfad(home);
    if (existsSync(pfad)) {
      try { datei = JSON.parse(readFileSync(pfad, 'utf8')); }
      catch (e) { throw new Error(`config.json ist kein gültiges JSON: ${e.message}`); }
    }
  } else datei = eigene;
  const konfig = mischeKonfiguration(standardKonfiguration(home), datei);
  konfig.home = home;
  if (env.MYZEL_DB) konfig.datenbank = env.MYZEL_DB;
  if (env.MYZEL_VAULT) konfig.vault = { ...konfig.vault, ordner: env.MYZEL_VAULT };
  return konfig;
}

export function sichereHome(home) {
  if (!existsSync(home)) mkdirSync(home, { recursive: true, mode: 0o700 });
  try { chmodSync(home, 0o700); } catch { /* fremdes Dateisystem */ }
}

export function speichereKonfiguration(home, daten) {
  sichereHome(home);
  writeFileSync(konfigPfad(home), JSON.stringify(daten, null, 2) + '\n', { mode: 0o600 });
}

export function leseEigeneKonfiguration(home) {
  const p = konfigPfad(home);
  if (!existsSync(p)) return {};
  return JSON.parse(readFileSync(p, 'utf8'));
}

/** Legt beim ersten `myzel einrichten` eine kleine Startdatei an. */
export function schreibeStartKonfiguration(home, { projekt = 'allgemein' } = {}) {
  const pfad = konfigPfad(home);
  if (existsSync(pfad)) return { pfad, neu: false };
  speichereKonfiguration(home, {
    projekt,
    agenten: {
      'codex:konto2': { aktiv: false },
      'codex:konto3': { aktiv: false },
      ollama: { aktiv: false },
    },
  });
  return { pfad, neu: true };
}
