// Automatischer Import beim Start der App und danach in Abständen:
// 1. Claude-Code-Verläufe aus ~/.claude/projects (je Frage samt Antworttexten ein Gespräch).
// 2. Export-Dateien von ChatGPT, Claude (claude.ai) und Gemini (Google Takeout) in den Eingangsordnern,
//    auch als ZIP. ChatGPT und Gemini bieten keine Schnittstelle für den Verlauf; der Mensch fordert den
//    Export an und lädt ihn herunter, Myzel liest ihn dann von selbst ein.
// Unveränderte Dateien (Größe + Änderungszeit) werden übersprungen; der Import selbst ist idempotent (import_id).
import { readdirSync, readFileSync, statSync, openSync, readSync, closeSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';
import { homedir } from 'node:os';
import { inflateRawSync } from 'node:zlib';
import { erkenneFormat, chatExportImportieren } from './chat-exporte.js';

const EXPORT_JSON = /(conversations|activit|aktivit)[^/]*\.json$/i;
const MAX_ZIP = 4 * 1024 ** 3 - 1;
const MAX_EINTRAG = 512 * 1024 ** 2;

export function standardOrdner(home) {
  return [join(home, 'eingang'), join(homedir(), 'Downloads')];
}

// ---------- ZIP lesen (nur zentrales Verzeichnis + gewünschte Einträge, ohne Fremdpaket) ----------
function lese(fd, laenge, position) {
  const b = Buffer.alloc(laenge);
  readSync(fd, b, 0, laenge, position);
  return b;
}

/** Gibt die Einträge eines ZIP zurück, deren Name zum Filter passt: [{ name, daten }]. */
export function zipEintraege(pfad, filter = () => true) {
  const groesse = statSync(pfad).size;
  if (groesse < 22 || groesse > MAX_ZIP) return [];
  const fd = openSync(pfad, 'r');
  try {
    const endeLaenge = Math.min(groesse, 22 + 65535);
    const ende = lese(fd, endeLaenge, groesse - endeLaenge);
    let eocd = -1;
    for (let i = ende.length - 22; i >= 0; i--) if (ende.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) return [];
    const anzahl = ende.readUInt16LE(eocd + 10);
    const cdGroesse = ende.readUInt32LE(eocd + 12);
    const cdStart = ende.readUInt32LE(eocd + 16);
    if (cdStart === 0xffffffff || cdStart + cdGroesse > groesse) return []; // ZIP64 wird nicht gelesen
    const cd = lese(fd, cdGroesse, cdStart);
    const out = [];
    let p = 0;
    for (let n = 0; n < anzahl && p + 46 <= cd.length; n++) {
      if (cd.readUInt32LE(p) !== 0x02014b50) break;
      const methode = cd.readUInt16LE(p + 10);
      const gepackt = cd.readUInt32LE(p + 20);
      const entpackt = cd.readUInt32LE(p + 24);
      const nl = cd.readUInt16LE(p + 28), xl = cd.readUInt16LE(p + 30), kl = cd.readUInt16LE(p + 32);
      const lokal = cd.readUInt32LE(p + 42);
      const name = cd.toString('utf8', p + 46, p + 46 + nl);
      p += 46 + nl + xl + kl;
      if (name.endsWith('/') || !filter(name) || entpackt > MAX_EINTRAG) continue;
      const kopf = lese(fd, 30, lokal);
      if (kopf.readUInt32LE(0) !== 0x04034b50) continue;
      const start = lokal + 30 + kopf.readUInt16LE(26) + kopf.readUInt16LE(28);
      const roh = lese(fd, gepackt, start);
      if (methode === 0) out.push({ name, daten: roh });
      else if (methode === 8) out.push({ name, daten: inflateRawSync(roh) });
    }
    return out;
  } finally { closeSync(fd); }
}

// ---------- Claude Code ----------
export function projektAusOrdner(ordner) {
  const ohne = ordner.replace(/^-Users-[^-]+-/, '').replace(/^-home-[^-]+-/, '').replace(/^Library-Mobile-Documents-com-apple-CloudDocs-/, '')
    .replace(/^Library-Application-Support-/, '').replace(/^(Projects|Projekte)-/, '');
  return ohne.toLowerCase().replace(/[^a-z0-9äöüß]+/g, '-').replace(/^-|-$/g, '') || 'claude-code';
}

function bereinigen(text) {
  return String(text || '')
    .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '')
    .replace(/<local-command-[a-z]+>[\s\S]*?<\/local-command-[a-z]+>/g, '')
    .replace(/<command-[a-z]+>[\s\S]*?<\/command-[a-z]+>/g, '')
    .replace(/<\/?pasted_content[^>]*>/g, '')
    .trim();
}
const texteAus = (inhalt) => (typeof inhalt === 'string' ? [inhalt] : Array.isArray(inhalt) ? inhalt.filter((t) => t?.type === 'text').map((t) => t.text) : []);

/** Wandelt eine Claude-Code-Verlaufsdatei (.jsonl) in Gespräche im claude.ai-Exportformat um. */
export function claudeCodeSitzung(text, sitzung) {
  const zeilen = text.split('\n').filter(Boolean).map((z) => { try { return JSON.parse(z); } catch { return null; } }).filter(Boolean);
  let titel = null;
  for (const z of zeilen) if (z.type === 'custom-title' && (z.customTitle || z.title)) titel = z.customTitle || z.title;
  const abschnitte = [];
  for (const z of zeilen) {
    if (z.isSidechain || z.isMeta) continue;
    if (z.type === 'user') {
      const inhalt = z.message?.content;
      if (Array.isArray(inhalt) && inhalt.some((t) => t?.type === 'tool_result')) continue;
      const frage = bereinigen(texteAus(inhalt).join('\n\n'));
      if (!frage || /^(\[Request interrupted|Caveat:)/.test(frage)) continue;
      abschnitte.push({ frage, zeit: z.timestamp, antworten: [] });
    } else if (z.type === 'assistant' && abschnitte.length) {
      const t = bereinigen(texteAus(z.message?.content).join('\n\n'));
      if (t) abschnitte.at(-1).antworten.push({ text: t, zeit: z.timestamp });
    }
  }
  titel ||= abschnitte[0]?.frage.split('\n')[0].slice(0, 60) || sitzung;
  // Die Nummer zählt alle Abschnitte (wie beim ersten Import), gefiltert wird erst danach:
  // so bleibt import_id stabil und ein erneuter Import erzeugt keine Doppelten.
  return abschnitte
    .map((a, i) => ({ ...a, nr: i + 1 }))
    .filter((a) => !a.frage.startsWith('<bash-') && a.antworten.length && !a.antworten.every((x) => /^(Not logged in|You've hit your)/.test(x.text)))
    .map((a) => ({
      uuid: `claude-code:${sitzung}:${a.nr}`,
      name: `${titel} · ${a.frage.replace(/\s+/g, ' ').slice(0, 70)}`,
      created_at: a.zeit,
      updated_at: a.antworten.at(-1).zeit || a.zeit,
      chat_messages: [{ sender: 'human', text: a.frage, created_at: a.zeit }, ...a.antworten.map((x) => ({ sender: 'assistant', text: x.text, created_at: x.zeit }))],
    }));
}

function jsonlDateien(ordner) {
  const out = [];
  for (const n of readdirSync(ordner, { withFileTypes: true })) {
    const p = join(ordner, n.name);
    if (n.isDirectory() && n.name !== 'subagents') out.push(...jsonlDateien(p));
    else if (n.isFile() && n.name.endsWith('.jsonl')) out.push(p);
  }
  return out;
}

// ---------- Eingangsordner ----------
function kandidaten(ordner, tiefe = 4, out = [], fehler = []) {
  if (!existsSync(ordner) || out.length > 5000) return out;
  let liste;
  try { liste = readdirSync(ordner, { withFileTypes: true }); } catch (e) {
    // Unter macOS verweigert der Datenschutz z. B. den Ordner Downloads mit EPERM: melden statt still übergehen.
    if (e.code === 'EPERM' || e.code === 'EACCES') fehler.push(`${ordner}: kein Lesezugriff (Systemeinstellungen > Datenschutz & Sicherheit > Dateien und Ordner)`);
    return out;
  }
  for (const n of liste) {
    if (n.name.startsWith('.') || n.name === 'node_modules') continue;
    const p = join(ordner, n.name);
    if (n.isDirectory() && tiefe > 0) kandidaten(p, tiefe - 1, out, fehler);
    else if (n.isFile() && (/\.zip$/i.test(n.name) || EXPORT_JSON.test(n.name))) out.push(p);
  }
  return out;
}

function exporteAus(pfad) {
  if (/\.zip$/i.test(pfad)) {
    return zipEintraege(pfad, (name) => EXPORT_JSON.test(name)).map((e) => { try { return JSON.parse(e.daten.toString('utf8')); } catch { return null; } });
  }
  try { return [JSON.parse(readFileSync(pfad, 'utf8'))]; } catch { return []; }
}

/**
 * Führt den automatischen Import aus. Gibt { gespraeche: {neu, aktualisiert}, dateien: [...], fehler: [...] } zurück.
 * optionen: claudeCode (true), claudeOrdner, ordner (Eingangsordner), projekt, alle (Merker ignorieren).
 */
export function autoImport(g, { home, claudeCode = true, claudeOrdner = join(homedir(), '.claude', 'projects'), ordner = standardOrdner(home), projekt = 'allgemein', alle = false } = {}) {
  const merker = alle ? {} : { ...(g.einstellung('autoimport_dateien', {}) || {}) };
  const bericht = { neu: 0, aktualisiert: 0, dateien: [], fehler: [] };
  const geaendert = (p) => {
    const s = statSync(p);
    const kennung = `${s.size}:${Math.round(s.mtimeMs)}`;
    if (merker[p] === kennung) return null;
    return kennung;
  };
  const zaehlen = (r, datei) => {
    bericht.neu += r.neu; bericht.aktualisiert += r.aktualisiert;
    if (r.neu || r.aktualisiert) bericht.dateien.push({ datei, format: r.format, neu: r.neu, aktualisiert: r.aktualisiert });
  };

  if (claudeCode && existsSync(claudeOrdner)) {
    for (const projektOrdner of readdirSync(claudeOrdner)) {
      const wurzel = join(claudeOrdner, projektOrdner);
      try { if (!statSync(wurzel).isDirectory()) continue; } catch { continue; }
      for (const datei of jsonlDateien(wurzel)) {
        try {
          const kennung = geaendert(datei);
          if (!kennung) continue;
          const gespraeche = claudeCodeSitzung(readFileSync(datei, 'utf8'), basename(datei, '.jsonl'));
          if (gespraeche.length) zaehlen(chatExportImportieren(g, gespraeche, { projekt: projektAusOrdner(projektOrdner), format: 'claude' }), datei);
          merker[datei] = kennung;
        } catch (e) { bericht.fehler.push(`${datei}: ${e.message}`); }
      }
    }
  }

  for (const o of ordner) {
    for (const datei of kandidaten(o, o.endsWith('Downloads') ? 2 : 4, [], bericht.fehler)) {
      try {
        const kennung = geaendert(datei);
        if (!kennung) continue;
        for (const daten of exporteAus(datei)) {
          if (daten && erkenneFormat(daten)) zaehlen(chatExportImportieren(g, daten, { projekt }), datei);
        }
        merker[datei] = kennung;
      } catch (e) { bericht.fehler.push(`${datei}: ${e.message}`); }
    }
  }

  g.einstellungSetzen('autoimport_dateien', merker);
  g.einstellungSetzen('autoimport_letzter', { zeit: new Date().toISOString(), neu: bericht.neu, aktualisiert: bericht.aktualisiert, fehler: bericht.fehler.length });
  return bericht;
}
