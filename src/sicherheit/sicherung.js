// Einzelsicherung (konsistente Kopie per VACUUM INTO), Export als JSON oder Markdown.
// Mit MYZEL_PASSWORT wird die ganze Datei verschlüsselt (scrypt + AES-256-GCM, Kennung MYZELBK1).
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, statSync, rmSync, chmodSync } from 'node:fs';
import { join, basename } from 'node:path';
import { dateiVerschluesseln, dateiEntschluesseln, istVerschluesselteDatei } from './verschluesselung.js';
import { DatabaseSync } from '../gedaechtnis/store.js';
import { dateiName } from '../wissen/notizen.js';
import { APP_VERSION } from '../konfiguration.js';

export const BEHALTEN = 20;
export const zeitStempel = (d = new Date()) => d.toISOString().replace(/[:.]/g, '-');
const sql = (s) => `'${String(s).replace(/'/g, "''")}'`;

/** Konsistente Kopie der offenen Datenbank; prüft die Kopie mit integrity_check. */
export function kopiereDatenbank(g, ziel) {
  if (existsSync(ziel)) rmSync(ziel);
  g.db.exec(`VACUUM INTO ${sql(ziel)}`);
  const db = new DatabaseSync(ziel, { readOnly: true });
  try {
    const r = db.prepare('PRAGMA integrity_check').get();
    if (Object.values(r)[0] !== 'ok') throw new Error(`Sicherung beschädigt: ${Object.values(r)[0]}`);
  } finally { db.close(); }
  try { chmodSync(ziel, 0o600); } catch { /* egal */ }
  return ziel;
}

export class Sicherung {
  constructor({ g, konfig, env = process.env }) {
    this.g = g;
    this.konfig = konfig;
    this.env = env;
    this.ordner = join(konfig.home, 'sicherungen');
  }

  #ordnerAnlegen() { mkdirSync(this.ordner, { recursive: true, mode: 0o700 }); try { chmodSync(this.ordner, 0o700); } catch { /* egal */ } }

  erstellen({ passwort = this.env.MYZEL_PASSWORT } = {}) {
    this.#ordnerAnlegen();
    const name = `myzel-${zeitStempel()}.db`;
    const roh = join(this.ordner, name);
    kopiereDatenbank(this.g, roh);
    let pfad = roh;
    if (passwort) {
      pfad = `${roh}.enc`;
      writeFileSync(pfad, dateiVerschluesseln(readFileSync(roh), passwort), { mode: 0o600 });
      rmSync(roh);
    }
    this.aufraeumen();
    return { pfad, groesse: statSync(pfad).size, verschluesselt: !!passwort };
  }

  liste() {
    if (!existsSync(this.ordner)) return [];
    return readdirSync(this.ordner).filter((n) => /^myzel-.*\.db(\.enc)?$/.test(n))
      .map((n) => { const st = statSync(join(this.ordner, n)); return { pfad: join(this.ordner, n), name: n, groesse: st.size, zeit: st.mtime.toISOString(), verschluesselt: n.endsWith('.enc') }; })
      .sort((a, b) => b.name.localeCompare(a.name));
  }

  /** Die neuesten BEHALTEN Sicherungen bleiben. */
  aufraeumen(behalten = BEHALTEN) {
    const weg = this.liste().slice(behalten);
    for (const s of weg) rmSync(s.pfad, { force: true });
    return weg.length;
  }

  /** Schreibt eine Sicherung als entschlüsselte DB-Datei nach ziel (für die vorgemerkte Wiederherstellung). */
  static entpacken(datei, ziel, { passwort } = {}) {
    let puffer = readFileSync(datei);
    if (istVerschluesselteDatei(puffer)) {
      if (!passwort) throw new Error('Diese Sicherung ist verschlüsselt: MYZEL_PASSWORT fehlt');
      puffer = dateiEntschluesseln(puffer, passwort);
    }
    if (puffer.subarray(0, 15).toString() !== 'SQLite format 3') throw new Error(`${basename(datei)} ist keine SQLite-Datenbank`);
    writeFileSync(ziel, puffer, { mode: 0o600 });
    return ziel;
  }

  /** Merkt eine Einzelsicherung zum Einspielen beim nächsten Start vor. */
  vormerken(datei) {
    if (!existsSync(datei)) throw new Error(`Sicherung ${datei} gibt es nicht`);
    const v = { art: 'datei', pfad: datei, vorgemerkt_am: new Date().toISOString() };
    writeFileSync(join(this.konfig.home, 'wiederherstellen.json'), JSON.stringify(v, null, 2), { mode: 0o600 });
    return v;
  }

  /** Export: JSON (vollständig) oder Markdown; private Einträge nur mit mitPrivat. */
  exportieren({ format = 'json', mitPrivat = false, ziel } = {}) {
    const maxVertraulich = mitPrivat ? 'privat' : 'intern';
    const eintraege = this.g.alleEintraege({ maxVertraulich });
    const ids = new Set(eintraege.map((e) => e.id));
    if (format === 'json') {
      const daten = {
        format: 'myzel-export', version: 1, app: APP_VERSION, exportiert_am: new Date().toISOString(), mit_privat: mitPrivat,
        eintraege,
        verknuepfungen: this.g.alleVerknuepfungen().filter((v) => ids.has(v.von_id) && ids.has(v.zu_id)),
      };
      const text = JSON.stringify(daten, null, 2);
      if (ziel) writeFileSync(ziel, text, { mode: 0o600 });
      return { format, anzahl: eintraege.length, ziel: ziel || null, text: ziel ? undefined : text };
    }
    if (format === 'md') {
      const ordner = ziel || join(this.ordner, `export-${zeitStempel()}`);
      mkdirSync(ordner, { recursive: true, mode: 0o700 });
      const vergeben = new Set();
      for (const e of eintraege) {
        let name = dateiName(e.titel || e.id) || e.id;
        for (let i = 2; vergeben.has(`${e.art}/${name}`.toLowerCase()); i++) name = `${dateiName(e.titel || e.id)} ${i}`;
        vergeben.add(`${e.art}/${name}`.toLowerCase());
        mkdirSync(join(ordner, e.art), { recursive: true });
        const kopf = ['---', `id: ${e.id}`, `art: ${e.art}`, `projekt: ${JSON.stringify(e.projekt)}`, `quelle: ${JSON.stringify(e.quelle)}`,
          `vertraulich: ${e.vertraulich}`, `erstellt: ${e.erstellt_am}`, `geaendert: ${e.geaendert_am}`,
          e.tags?.length ? `tags: [${e.tags.map((t) => JSON.stringify(t)).join(', ')}]` : null, '---'].filter(Boolean).join('\n');
        writeFileSync(join(ordner, e.art, `${name}.md`), `${kopf}\n\n# ${e.titel}\n\n${e.inhalt || ''}\n`, { mode: 0o600 });
      }
      return { format, anzahl: eintraege.length, ziel: ordner };
    }
    throw new Error(`Unbekanntes Exportformat ${format} (json oder md)`);
  }
}
