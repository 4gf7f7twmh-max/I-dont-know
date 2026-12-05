// Tägliche Vollsicherung: DB per VACUUM INTO + Vault + inhalt.json nach sicherungen/voll/<id>/.
// Wiederherstellen wird vorgemerkt (wiederherstellen.json) und beim nächsten Start vor dem Öffnen der DB eingespielt.
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync, cpSync, renameSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { kopiereDatenbank, zeitStempel, Sicherung } from './sicherung.js';
import { APP_VERSION } from '../konfiguration.js';

export const VOLL_BEHALTEN = 7;
export const VOLL_ABSTAND_STUNDEN = 24;
const vollOrdner = (home) => join(home, 'sicherungen', 'voll');
const merkDatei = (home) => join(home, 'wiederherstellen.json');

export function vollsicherungErstellen({ g, home, vault, behalten = VOLL_BEHALTEN }) {
  const id = zeitStempel();
  const ordner = join(vollOrdner(home), id);
  mkdirSync(ordner, { recursive: true, mode: 0o700 });
  try {
    kopiereDatenbank(g, join(ordner, 'myzel.db'));
    let notizen = 0;
    if (vault && existsSync(vault)) {
      cpSync(vault, join(ordner, 'vault'), { recursive: true, filter: (q) => !q.endsWith('.myzel-tmp') });
      notizen = g.db.prepare('SELECT COUNT(*) AS n FROM notizen').get().n;
    }
    const inhalt = {
      id, zeit: new Date().toISOString(), app: APP_VERSION,
      schema: g.db.prepare('PRAGMA user_version').get().user_version,
      eintraege: g.db.prepare('SELECT COUNT(*) AS n FROM eintraege').get().n,
      notizen, mit_vault: !!(vault && existsSync(vault)),
    };
    writeFileSync(join(ordner, 'inhalt.json'), JSON.stringify(inhalt, null, 2), { mode: 0o600 });
    vollsicherungenAufraeumen(home, behalten);
    return { ...inhalt, ordner };
  } catch (e) {
    rmSync(ordner, { recursive: true, force: true });
    throw e;
  }
}

export function vollsicherungen(home) {
  const o = vollOrdner(home);
  if (!existsSync(o)) return [];
  const out = [];
  for (const id of readdirSync(o)) {
    try { out.push({ ...JSON.parse(readFileSync(join(o, id, 'inhalt.json'), 'utf8')), ordner: join(o, id) }); } catch { /* unvollständig */ }
  }
  return out.sort((a, b) => b.id.localeCompare(a.id));
}

export function vollsicherungenAufraeumen(home, behalten = VOLL_BEHALTEN) {
  const weg = vollsicherungen(home).slice(behalten);
  for (const v of weg) rmSync(v.ordner, { recursive: true, force: true });
  return weg.length;
}

export function vollsicherungFaellig(home, { stunden = VOLL_ABSTAND_STUNDEN, jetzt = Date.now() } = {}) {
  const letzte = vollsicherungen(home)[0];
  return !letzte || jetzt - Date.parse(letzte.zeit) >= stunden * 3600_000;
}

export function vollsicherungVormerken(home, id) {
  const v = vollsicherungen(home).find((x) => x.id === id);
  if (!v) throw new Error(`Vollsicherung ${id} gibt es nicht`);
  const m = { art: 'voll', id, vorgemerkt_am: new Date().toISOString() };
  writeFileSync(merkDatei(home), JSON.stringify(m, null, 2), { mode: 0o600 });
  return m;
}

export function vorgemerkt(home) {
  try { return JSON.parse(readFileSync(merkDatei(home), 'utf8')); } catch { return null; }
}

export function vormerkungAufheben(home) { rmSync(merkDatei(home), { force: true }); }

/**
 * Vor dem Öffnen der DB: vorgemerkte Sicherung einspielen. Der bisherige Stand wandert nach
 * <home>/.sicherung-<zeit>/ (nichts wird still gelöscht).
 */
export function vorgemerktWiederherstellen({ home, datenbank, vault, env = process.env }) {
  const m = vorgemerkt(home);
  if (!m) return null;
  const ablage = join(home, `.sicherung-${zeitStempel()}`);
  mkdirSync(ablage, { recursive: true, mode: 0o700 });
  const wegraeumen = () => {
    for (const end of ['', '-wal', '-shm']) if (existsSync(datenbank + end)) renameSync(datenbank + end, join(ablage, `myzel.db${end}`));
  };
  mkdirSync(dirname(datenbank), { recursive: true });
  if (m.art === 'voll') {
    const v = vollsicherungen(home).find((x) => x.id === m.id);
    if (!v) { vormerkungAufheben(home); return { fehler: `Vollsicherung ${m.id} gibt es nicht mehr` }; }
    wegraeumen();
    cpSync(join(v.ordner, 'myzel.db'), datenbank);
    if (v.mit_vault && vault) {
      if (existsSync(vault)) renameSync(vault, join(ablage, 'vault'));
      cpSync(join(v.ordner, 'vault'), vault, { recursive: true });
    }
  } else if (m.art === 'datei') {
    const tmp = join(ablage, 'einspielen.db');
    Sicherung.entpacken(m.pfad, tmp, { passwort: env.MYZEL_PASSWORT });
    wegraeumen();
    renameSync(tmp, datenbank);
  } else {
    vormerkungAufheben(home);
    return { fehler: `Unbekannte Vormerkung ${m.art}` };
  }
  vormerkungAufheben(home);
  return { ...m, eingespielt_am: new Date().toISOString(), alter_stand: ablage, groesse: statSync(datenbank).size };
}
