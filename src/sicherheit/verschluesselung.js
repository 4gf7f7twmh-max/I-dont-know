// Feldverschlüsselung privater Inhalte (AES-256-GCM) und Dateiverschlüsselung für Sicherungen.
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, chmodSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

export const PRAEFIX = 'enc:v1:';
export const PLATZHALTER_FEHLT = '[verschlüsselt, Schlüssel fehlt]';
export const PLATZHALTER_FALSCH = '[verschlüsselt, Schlüssel passt nicht]';
export const DATEI_KENNUNG = 'MYZELBK1';

export class SchluesselFehler extends Error {
  constructor(meldung, art = 'falsch') { super(meldung); this.name = 'SchluesselFehler'; this.art = art; }
}

export const istVerschluesselt = (t) => typeof t === 'string' && t.startsWith(PRAEFIX);
export const istPlatzhalter = (t) => t === PLATZHALTER_FEHLT || t === PLATZHALTER_FALSCH;

export function verschluesseln(text, schluessel) {
  if (!schluessel) throw new SchluesselFehler('Kein Schlüssel zum Verschlüsseln vorhanden', 'fehlt');
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', schluessel, iv);
  const daten = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return PRAEFIX + Buffer.concat([iv, c.getAuthTag(), daten]).toString('base64');
}

export function entschluesseln(text, schluessel) {
  if (!istVerschluesselt(text)) return text;
  if (!schluessel) throw new SchluesselFehler('Schlüssel fehlt', 'fehlt');
  const roh = Buffer.from(text.slice(PRAEFIX.length), 'base64');
  try {
    const d = createDecipheriv('aes-256-gcm', schluessel, roh.subarray(0, 12));
    d.setAuthTag(roh.subarray(12, 28));
    return Buffer.concat([d.update(roh.subarray(28)), d.final()]).toString('utf8');
  } catch {
    throw new SchluesselFehler('Schlüssel passt nicht', 'falsch');
  }
}

/** Entschlüsselt oder liefert den Platzhalter; bricht keine Liste ab. */
export function entschluesselnOderPlatzhalter(text, schluessel) {
  try { return { text: entschluesseln(text, schluessel), ok: true }; }
  catch (e) {
    if (e instanceof SchluesselFehler) return { text: e.art === 'fehlt' ? PLATZHALTER_FEHLT : PLATZHALTER_FALSCH, ok: false };
    throw e;
  }
}

const KEYCHAIN_DIENST = 'de.myzel.schluessel';

export function ladeOderErzeugeSchluessel(home, { ort = 'datei', aktiv = true } = {}) {
  if (!aktiv) return null;
  if (ort === 'schluesselbund' && process.platform === 'darwin') {
    try {
      const hex = execFileSync('security', ['find-generic-password', '-s', KEYCHAIN_DIENST, '-w'], { encoding: 'utf8' }).trim();
      if (/^[0-9a-f]{64}$/.test(hex)) return Buffer.from(hex, 'hex');
    } catch { /* noch nicht vorhanden */ }
    const neu = randomBytes(32);
    execFileSync('security', ['add-generic-password', '-s', KEYCHAIN_DIENST, '-a', 'myzel', '-w', neu.toString('hex'), '-U']);
    return neu;
  }
  const pfad = join(home, 'schluessel');
  if (existsSync(pfad)) {
    const hex = readFileSync(pfad, 'utf8').trim();
    if (!/^[0-9a-f]{64}$/.test(hex)) throw new SchluesselFehler(`Schlüsseldatei ${pfad} ist beschädigt`, 'falsch');
    try { chmodSync(pfad, 0o600); } catch { /* egal */ }
    return Buffer.from(hex, 'hex');
  }
  const neu = randomBytes(32);
  writeFileSync(pfad, neu.toString('hex') + '\n', { mode: 0o600 });
  return neu;
}

// Ganze Dateien (Sicherungen): scrypt + AES-256-GCM, Kennung MYZELBK1.
export function dateiVerschluesseln(puffer, passwort) {
  const salz = randomBytes(16), iv = randomBytes(12);
  const schluessel = scryptSync(passwort, salz, 32);
  const c = createCipheriv('aes-256-gcm', schluessel, iv);
  const daten = Buffer.concat([c.update(puffer), c.final()]);
  return Buffer.concat([Buffer.from(DATEI_KENNUNG), salz, iv, c.getAuthTag(), daten]);
}

export function istVerschluesselteDatei(puffer) {
  return puffer.length > 8 && puffer.subarray(0, 8).toString() === DATEI_KENNUNG;
}

export function dateiEntschluesseln(puffer, passwort) {
  if (!istVerschluesselteDatei(puffer)) throw new Error('Keine verschlüsselte Myzel-Sicherung');
  const salz = puffer.subarray(8, 24), iv = puffer.subarray(24, 36), tag = puffer.subarray(36, 52);
  const d = createDecipheriv('aes-256-gcm', scryptSync(passwort, salz, 32), iv);
  d.setAuthTag(tag);
  try { return Buffer.concat([d.update(puffer.subarray(52)), d.final()]); }
  catch { throw new SchluesselFehler('Passwort passt nicht', 'falsch'); }
}
