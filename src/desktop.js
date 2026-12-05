// Hilfen für die Desktop-App (ohne Electron-Abhängigkeit, damit sie in Node testbar sind):
// PATH aus der Login-Shell, Port wählen, Protokolldatei mit Rotation, Fensterzustand.
import { execFile } from 'node:child_process';
import { request } from 'node:http';
import { createServer } from 'node:net';
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';

export const STANDARD_PORT = 4747;
export const LOG_GRENZE = 5 * 1024 * 1024;

const MARKE_A = '__MYZEL_PATH_ANFANG__';
const MARKE_E = '__MYZEL_PATH_ENDE__';

/** Liest den PATH zwischen den Marken aus der Ausgabe der Login-Shell (Profile dürfen Text ausgeben). */
export function pfadAusAusgabe(text) {
  const a = text.indexOf(MARKE_A), e = text.indexOf(MARKE_E);
  if (a < 0 || e < a) return null;
  return text.slice(a + MARKE_A.length, e).trim() || null;
}

/** Fügt zwei PATH-Werte zusammen, ohne Doppelte, Reihenfolge des ersten bleibt vorn. */
export function pfadeMischen(...pfade) {
  const out = [];
  for (const p of pfade) for (const teil of String(p || '').split(delimiter)) if (teil && !out.includes(teil)) out.push(teil);
  return out.join(delimiter);
}

/**
 * Beim Start aus dem Finder fehlt der PATH der Login-Shell (Homebrew, ~/.local/bin, nvm).
 * Holt ihn per „$SHELL -ilc“, Zeitlimit 5 s. Fehlt etwas, bleibt der bisherige PATH.
 */
export function loginPfad({ env = process.env, shell = env.SHELL || (process.platform === 'darwin' ? '/bin/zsh' : '/bin/bash'), zeitlimit = 5000, ausfuehren = execFile } = {}) {
  if (process.platform === 'win32') return Promise.resolve(env.PATH || '');
  return new Promise((ok) => {
    ausfuehren(shell, ['-ilc', `printf '%s' "${MARKE_A}\${PATH}${MARKE_E}"`], { timeout: zeitlimit, env: { ...env, TERM: 'dumb' } }, (fehler, stdout) => {
      const gefunden = fehler ? null : pfadAusAusgabe(String(stdout));
      const extra = [join(env.HOME || '', '.local/bin'), '/opt/homebrew/bin', '/usr/local/bin'];
      ok(pfadeMischen(gefunden, env.PATH, ...extra));
    });
  });
}

/** Antwortet auf dem Port ein Myzel-Dienst? (Kopfzeile x-myzel-dienst) */
export function myzelAufPort(port, { zeitlimit = 800 } = {}) {
  return new Promise((ok) => {
    const req = request({ host: '127.0.0.1', port, path: '/favicon.svg', method: 'GET', timeout: zeitlimit, headers: { host: `127.0.0.1:${port}` } }, (res) => {
      res.resume();
      ok(res.headers['x-myzel-dienst'] === 'myzel');
    });
    req.on('timeout', () => { req.destroy(); ok(false); });
    req.on('error', () => ok(false));
    req.end();
  });
}

export function portFrei(port) {
  return new Promise((ok) => {
    const s = createServer();
    s.once('error', () => ok(false));
    s.listen(port, '127.0.0.1', () => s.close(() => ok(true)));
  });
}

/**
 * Wählt den Port: läuft auf dem Wunschport schon Myzel, wird er mitbenutzt ({ vorhanden: true }),
 * ist er frei, wird er genommen, sonst weicht die App auf die nächsten 20 Ports aus.
 */
export async function portWaehlen(wunsch = STANDARD_PORT) {
  if (await myzelAufPort(wunsch)) return { port: wunsch, vorhanden: true };
  for (let p = wunsch; p < wunsch + 20; p++) {
    if (p !== wunsch && await myzelAufPort(p)) continue;
    if (await portFrei(p)) return { port: p, vorhanden: false };
  }
  return { port: 0, vorhanden: false };
}

/** Protokoll ~/.myzel/app.log, ab 5 MB nach app.log.1 rotiert. */
export function erstelleProtokoll(datei, { grenze = LOG_GRENZE } = {}) {
  mkdirSync(dirname(datei), { recursive: true, mode: 0o700 });
  const schreibe = (stufe, teile) => {
    try {
      if (existsSync(datei) && statSync(datei).size > grenze) renameSync(datei, `${datei}.1`);
      const text = teile.map((t) => (t instanceof Error ? t.stack || t.message : typeof t === 'string' ? t : JSON.stringify(t))).join(' ');
      appendFileSync(datei, `${new Date().toISOString()} ${stufe} ${text}\n`, { mode: 0o600 });
    } catch { /* Protokoll darf die App nie stoppen */ }
  };
  return { datei, info: (...t) => schreibe('INFO', t), warn: (...t) => schreibe('WARN', t), fehler: (...t) => schreibe('FEHLER', t) };
}

/** Fensterzustand (Lage, Größe, maximiert) in ~/.myzel/fenster.json. */
export function fensterZustandLesen(home, standard = { width: 1360, height: 880 }) {
  try {
    const z = JSON.parse(readFileSync(join(home, 'fenster.json'), 'utf8'));
    if (z && z.width >= 400 && z.height >= 300) return { ...standard, ...z };
  } catch { /* erster Start */ }
  return { ...standard };
}

export function fensterZustandSchreiben(home, z) {
  try { mkdirSync(home, { recursive: true, mode: 0o700 }); writeFileSync(join(home, 'fenster.json'), JSON.stringify(z), { mode: 0o600 }); } catch { /* egal */ }
}

/** Fremde Links öffnen im Standardbrowser; nur die eigene Oberfläche bleibt im Fenster. */
export function istEigeneAdresse(url, port) {
  try { const u = new URL(url); return u.protocol === 'http:' && u.hostname === '127.0.0.1' && Number(u.port) === Number(port); } catch { return false; }
}
export function darfExternGeoeffnetWerden(url) {
  try { return ['https:', 'http:', 'mailto:'].includes(new URL(url).protocol); } catch { return false; }
}

/** Welche Agenten-CLIs findet die App mit dem gegebenen PATH? */
export function findeProgramme(namen, pfad) {
  const out = {};
  for (const n of namen) {
    out[n] = null;
    for (const d of String(pfad || '').split(delimiter)) {
      if (!d) continue;
      const p = join(d, n);
      if (existsSync(p)) { out[n] = p; break; }
    }
  }
  return out;
}

/**
 * Kopiert die Chrome-Erweiterung an einen festen Ort (<home>/erweiterung). Chrome lädt entpackte Erweiterungen
 * von dort; der Ordner im App-Paket ändert sich mit jeder neuen App-Version, dieser bleibt.
 */
export function erweiterungKopieren(quelle, home) {
  if (!existsSync(join(quelle, 'manifest.json'))) throw new Error(`Erweiterung fehlt in ${quelle}`);
  const ziel = join(home, 'erweiterung');
  rmSync(ziel, { recursive: true, force: true });
  mkdirSync(ziel, { recursive: true });
  cpSync(quelle, ziel, { recursive: true });
  return ziel;
}
