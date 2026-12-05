// Klasse Gedaechtnis: einziger SQLite-Zugriff.
// Ver-/Entschlüsselt private Inhalte transparent und schreibt das Änderungsprotokoll.
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdirSync, existsSync, chmodSync } from 'node:fs';
import { dirname } from 'node:path';
import { MIGRATIONEN, ARTEN, BEZIEHUNGEN, HERKUNFT, VERKNUEPFUNG_STATUS, VERTRAULICHKEIT, STATUS, AUS_TEXT } from './schema.js';
import { FUELLWOERTER } from './begriffe.js';
import {
  verschluesseln, entschluesselnOderPlatzhalter, istVerschluesselt, istPlatzhalter, SchluesselFehler,
} from '../sicherheit/verschluesselung.js';

// node:sqlite meldet eine ExperimentalWarning; gezielt unterdrücken, alles andere durchlassen.
const originalEmit = process.emitWarning;
if (!originalEmit.__myzel) {
  const gefiltert = function (warnung, ...rest) {
    const text = typeof warnung === 'string' ? warnung : warnung?.message;
    const typ = typeof rest[0] === 'string' ? rest[0] : rest[0]?.type || warnung?.name;
    if (typ === 'ExperimentalWarning' && /SQLite/i.test(text || '')) return;
    return originalEmit.call(process, warnung, ...rest);
  };
  gefiltert.__myzel = true;
  process.emitWarning = gefiltert;
}
const { DatabaseSync } = process.getBuiltinModule
  ? process.getBuiltinModule('node:sqlite')
  : createRequire(import.meta.url)('node:sqlite');

export { DatabaseSync };

export class GedaechtnisFehler extends Error {
  constructor(meldung, code = 'ungueltig') { super(meldung); this.name = 'GedaechtnisFehler'; this.code = code; }
}

export function neueId(praefix = 'e') {
  return `${praefix}_${Date.now().toString(36)}_${randomBytes(3).toString('hex')}`;
}
export const neueRev = () => randomBytes(8).toString('hex');
export const neueAenderungsId = () => `c_${Date.now().toString(36)}_${randomBytes(6).toString('hex')}`;
export const jetzt = () => new Date().toISOString();

function suchWoerter(text) {
  return String(text || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2);
}

/** FTS5-Abfrage: Präfixsuche je Wort, ue/oe/ae zusätzlich ohne e. */
export function ftsAbfrage(text, verbinder = 'AND') {
  let w = suchWoerter(text);
  const ohne = w.filter((x) => !FUELLWOERTER.has(x));
  if (ohne.length) w = ohne;
  w = [...new Set(w)];
  if (!w.length) return null;
  const teile = w.map((wort) => {
    const ohneE = wort.replace(/([aou])e/g, '$1');
    return ohneE !== wort && ohneE.length >= 2 ? `("${wort}"* OR "${ohneE}"*)` : `"${wort}"*`;
  });
  return teile.join(verbinder === 'OR' ? ' OR ' : ' AND ');
}

/** Phrase ab 2 Wörtern, höchstens 64. */
export function ftsPhrase(text) {
  const w = String(text || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (w.length < 2) return null;
  return `"${w.slice(0, 64).join(' ')}"`;
}

export const ZEIT_SPALTEN = ['gueltig_ab', 'gueltig_bis', 'beendet_am'];

function schlafe(ms) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); }

function istBusy(e) { return /SQLITE_BUSY|database is locked/i.test(String(e?.message || e?.errstr || e)); }

export function vertraulichErlaubt(max = 'intern') {
  const i = VERTRAULICHKEIT.indexOf(max);
  return VERTRAULICHKEIT.slice(0, (i < 0 ? 1 : i) + 1);
}

const json = (t, std) => { try { return t == null ? std : JSON.parse(t); } catch { return std; } };

export class Gedaechtnis {
  /**
   * @param {string|DatabaseSync} db Pfad, ':memory:' oder offene Verbindung
   * @param {{schluessel?: Buffer|null, sqliteVec?: boolean, geraet?: string}} opts
   */
  constructor(db = ':memory:', { schluessel = null, sqliteVec = true, env = process.env } = {}) {
    this.schluessel = schluessel;
    this.pfad = typeof db === 'string' ? db : null;
    this.sqliteVecGeladen = false;
    this.sqliteVecFehler = null;
    if (typeof db === 'string') {
      if (db !== ':memory:') {
        const ordner = dirname(db);
        if (!existsSync(ordner)) mkdirSync(ordner, { recursive: true, mode: 0o700 });
      }
      this.db = new DatabaseSync(db, { allowExtension: true });
      // sqlite-vec nur hier laden, danach ist das Laden von Erweiterungen gesperrt.
      if (sqliteVec !== false && env.MYZEL_OHNE_SQLITE_VEC !== '1') {
        try {
          const pfad = ladeSqliteVecPfad();
          this.db.loadExtension(pfad);
          this.sqliteVecGeladen = true;
        } catch (e) { this.sqliteVecFehler = e.message; }
      }
      try { this.db.enableLoadExtension(false); } catch { /* ältere Node-Versionen */ }
    } else {
      this.db = db;
    }
    this.tiefe = 0;
    this.#oeffnen();
    if (this.pfad && this.pfad !== ':memory:') { try { chmodSync(this.pfad, 0o600); } catch { /* egal */ } }
    this.geraet = this.einstellung('geraet_id', null) || this.#neuesGeraet();
  }

  #neuesGeraet() {
    const id = neueId('g');
    this.db.prepare('INSERT OR IGNORE INTO einstellungen (schluessel, wert) VALUES (?, ?)').run('geraet_id', JSON.stringify(id));
    return this.einstellung('geraet_id', id);
  }

  #oeffnen() {
    const d = this.db;
    d.exec('PRAGMA foreign_keys = ON');
    d.exec('PRAGMA busy_timeout = 5000');
    for (let i = 0; i < 50; i++) {
      try { d.exec('PRAGMA journal_mode = WAL'); break; }
      catch (e) { if (!istBusy(e) || i === 49) throw e; schlafe(50 + i * 10); }
    }
    this.#migrieren();
    this.#zeitSpaltenSichern();
  }

  get version() { return this.db.prepare('PRAGMA user_version').get().user_version; }

  #migrieren() {
    if (this.version >= MIGRATIONEN.length) return;
    // Nur ein Prozess migriert: BEGIN IMMEDIATE und danach erneut prüfen.
    for (let versuch = 0; ; versuch++) {
      try { this.db.exec('BEGIN IMMEDIATE'); break; }
      catch (e) { if (!istBusy(e) || versuch > 100) throw e; schlafe(50); }
    }
    try {
      let v = this.version;
      while (v < MIGRATIONEN.length) {
        this.db.exec(MIGRATIONEN[v]);
        v++;
        this.db.exec(`PRAGMA user_version = ${v}`);
      }
      this.db.exec('COMMIT');
    } catch (e) {
      try { this.db.exec('ROLLBACK'); } catch { /* schon zurückgerollt */ }
      throw e;
    }
  }

  #zeitSpaltenSichern() {
    const fehlend = () => {
      const da = new Set(this.db.prepare('PRAGMA table_info(verknuepfungen)').all().map((s) => s.name));
      return ZEIT_SPALTEN.filter((s) => !da.has(s));
    };
    if (!fehlend().length) return;
    this.transaktion(() => {
      for (const s of fehlend()) this.db.exec(`ALTER TABLE verknuepfungen ADD COLUMN ${s} TEXT`);
    });
  }

  schliessen() { try { this.db.close(); } catch { /* schon zu */ } }

  /** Transaktion, verschachtelbar (Savepoints). */
  transaktion(fn) {
    if (this.tiefe > 0) {
      const name = `sp_${this.tiefe}`;
      this.db.exec(`SAVEPOINT ${name}`);
      this.tiefe++;
      try { const r = fn(); this.db.exec(`RELEASE ${name}`); return r; }
      catch (e) { this.db.exec(`ROLLBACK TO ${name}`); this.db.exec(`RELEASE ${name}`); throw e; }
      finally { this.tiefe--; }
    }
    for (let versuch = 0; ; versuch++) {
      try { this.db.exec('BEGIN IMMEDIATE'); break; }
      catch (e) { if (!istBusy(e) || versuch > 100) throw e; schlafe(30); }
    }
    this.tiefe = 1;
    try { const r = fn(); this.db.exec('COMMIT'); return r; }
    catch (e) { try { this.db.exec('ROLLBACK'); } catch { /* egal */ } throw e; }
    finally { this.tiefe = 0; }
  }

  // ---------- Zeilen umwandeln ----------
  zeile(r, { entschluesseln = true } = {}) {
    if (!r) return null;
    const e = { ...r };
    e.tags = json(r.tags, []);
    e.metadaten = json(r.metadaten, {});
    if (entschluesseln && istVerschluesselt(r.inhalt)) {
      const { text, ok } = entschluesselnOderPlatzhalter(r.inhalt, this.schluessel);
      e.inhalt = text;
      if (!ok) e.schluesselFehlt = true;
    }
    return e;
  }

  inhaltFuerSpeicher(vertraulich, inhalt) {
    if (vertraulich !== 'privat') return inhalt;
    if (istPlatzhalter(inhalt)) throw new SchluesselFehler('Platzhalter darf nicht gespeichert werden', 'fehlt');
    return verschluesseln(inhalt, this.schluessel);
  }

  // ---------- Änderungsprotokoll ----------
  protokolliere({ objekt, schluessel, typ, basis_rev = null, rev = null, daten = null, herkunft = null }) {
    const id = neueAenderungsId();
    this.db.prepare(`INSERT INTO aenderungen (aenderung_id, objekt, schluessel, typ, basis_rev, rev, daten, geraet, herkunft, zeit)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(id, objekt, schluessel, typ, basis_rev, rev,
      daten == null ? null : JSON.stringify(daten), this.geraet, herkunft, jetzt());
    return id;
  }

  aenderungenSeit(seq = 0, { limit = 500, zustand } = {}) {
    const sql = `SELECT * FROM aenderungen WHERE seq > ? ${zustand ? 'AND zustand = ?' : ''} ORDER BY seq LIMIT ?`;
    const args = zustand ? [seq, zustand, limit] : [seq, limit];
    return this.db.prepare(sql).all(...args).map((a) => ({ ...a, daten: json(a.daten, null) }));
  }

  aenderungenMarkieren(ids, zustand) {
    const st = this.db.prepare('UPDATE aenderungen SET zustand = ? WHERE aenderung_id = ?');
    this.transaktion(() => { for (const id of ids) st.run(zustand, id); });
  }

  #protokollDaten(e) {
    const { rowid, schluesselFehlt, ...rest } = e;
    return rest;
  }

  // ---------- Einträge ----------
  speichern({
    id, art = 'kontext', titel, inhalt = '', projekt = 'allgemein', tags = [], quelle = 'mensch',
    vertraulich = 'intern', status = null, metadaten = {}, erstellt_am, geaendert_am, herkunft = null,
  } = {}) {
    if (!ARTEN.includes(art)) throw new GedaechtnisFehler(`Unbekannte Art "${art}". Erlaubt: ${ARTEN.join(', ')}`);
    if (!titel || !String(titel).trim()) throw new GedaechtnisFehler('Titel fehlt');
    if (!VERTRAULICHKEIT.includes(vertraulich)) throw new GedaechtnisFehler(`Unbekannte Vertraulichkeit "${vertraulich}"`);
    if (status != null && !STATUS.includes(status)) throw new GedaechtnisFehler(`Unbekannter Status "${status}"`);
    if (!Array.isArray(tags)) tags = String(tags).split(',').map((t) => t.trim()).filter(Boolean);
    const zeit = jetzt();
    const e = {
      id: id || neueId('e'), art, titel: String(titel).trim(), inhalt: String(inhalt ?? ''),
      projekt: projekt || 'allgemein', tags: JSON.stringify(tags), quelle: quelle || 'mensch', vertraulich, status,
      metadaten: JSON.stringify(metadaten || {}), erstellt_am: erstellt_am || zeit, geaendert_am: geaendert_am || erstellt_am || zeit,
      rev: neueRev(),
    };
    const gespeichert = this.inhaltFuerSpeicher(vertraulich, e.inhalt);
    this.transaktion(() => {
      this.db.prepare(`INSERT INTO eintraege (id, art, titel, inhalt, projekt, tags, quelle, vertraulich, status, metadaten, erstellt_am, geaendert_am, rev)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(e.id, e.art, e.titel, gespeichert, e.projekt, e.tags, e.quelle,
        e.vertraulich, e.status, e.metadaten, e.erstellt_am, e.geaendert_am, e.rev);
      if (vertraulich !== 'privat') {
        this.protokolliere({ objekt: 'eintrag', schluessel: e.id, typ: 'anlegen', rev: e.rev, daten: this.#protokollDaten(this.zeile(e)), herkunft });
      }
    });
    return this.holen(e.id);
  }

  holen(id, opts) {
    return this.zeile(this.db.prepare('SELECT * FROM eintraege WHERE id = ?').get(id), opts);
  }

  holenRoh(id) { return this.db.prepare('SELECT * FROM eintraege WHERE id = ?').get(id) || null; }

  holenMehrere(ids, opts) {
    if (!ids.length) return [];
    const st = this.db.prepare('SELECT * FROM eintraege WHERE id = ?');
    return ids.map((id) => this.zeile(st.get(id), opts)).filter(Boolean);
  }

  findeNachTitel(titel, { art, maxVertraulich = 'privat' } = {}) {
    const erlaubt = vertraulichErlaubt(maxVertraulich);
    const rows = this.db.prepare(`SELECT * FROM eintraege WHERE lower(titel) = lower(?) ${art ? 'AND art = ?' : ''}
      AND vertraulich IN (${erlaubt.map(() => '?').join(',')}) ORDER BY geaendert_am DESC`)
      .all(...[titel, ...(art ? [art] : []), ...erlaubt]);
    return rows.map((r) => this.zeile(r));
  }

  /**
   * Aktualisiert Felder. metadaten wird flach gemischt (null entfernt einen Schlüssel).
   * Das Chiffrat wird nie mit einem Platzhalter überschrieben.
   */
  aktualisieren(id, felder = {}, { basisRev, herkunft = null, zeitBehalten = false } = {}) {
    return this.transaktion(() => {
      const alt = this.holenRoh(id);
      if (!alt) throw new GedaechtnisFehler(`Eintrag ${id} nicht gefunden`, 'nicht_gefunden');
      if (basisRev && basisRev !== alt.rev) throw new GedaechtnisFehler(`Eintrag ${id} wurde inzwischen geändert`, 'konflikt');
      const neu = { ...alt };
      if (felder.art !== undefined) {
        if (!ARTEN.includes(felder.art)) throw new GedaechtnisFehler(`Unbekannte Art "${felder.art}"`);
        neu.art = felder.art;
      }
      if (felder.titel !== undefined) {
        if (!String(felder.titel).trim()) throw new GedaechtnisFehler('Titel fehlt');
        neu.titel = String(felder.titel).trim();
      }
      for (const f of ['projekt', 'quelle']) if (felder[f] !== undefined) neu[f] = felder[f];
      if (felder.status !== undefined) {
        if (felder.status != null && !STATUS.includes(felder.status)) throw new GedaechtnisFehler(`Unbekannter Status "${felder.status}"`);
        neu.status = felder.status;
      }
      if (felder.tags !== undefined) neu.tags = JSON.stringify(Array.isArray(felder.tags) ? felder.tags : String(felder.tags).split(',').map((t) => t.trim()).filter(Boolean));
      if (felder.metadaten !== undefined) {
        const m = { ...json(alt.metadaten, {}) };
        for (const [k, v] of Object.entries(felder.metadaten || {})) { if (v === null) delete m[k]; else m[k] = v; }
        neu.metadaten = JSON.stringify(m);
      }
      if (felder.vertraulich !== undefined && !VERTRAULICHKEIT.includes(felder.vertraulich)) throw new GedaechtnisFehler(`Unbekannte Vertraulichkeit "${felder.vertraulich}"`);
      const neueVertr = felder.vertraulich ?? alt.vertraulich;
      const altVerschl = istVerschluesselt(alt.inhalt);
      const inhaltGegeben = felder.inhalt !== undefined && !istPlatzhalter(felder.inhalt);
      if (inhaltGegeben) {
        neu.inhalt = this.inhaltFuerSpeicher(neueVertr, String(felder.inhalt));
      } else if (neueVertr !== alt.vertraulich) {
        // Vertraulichkeit ändert sich ohne neuen Text: alten Klartext brauchen.
        if (altVerschl) {
          const { text, ok } = entschluesselnOderPlatzhalter(alt.inhalt, this.schluessel);
          if (!ok) throw new SchluesselFehler('Ohne passenden Schlüssel lässt sich die Vertraulichkeit nicht ändern', this.schluessel ? 'falsch' : 'fehlt');
          neu.inhalt = this.inhaltFuerSpeicher(neueVertr, text);
        } else neu.inhalt = this.inhaltFuerSpeicher(neueVertr, alt.inhalt);
      }
      neu.vertraulich = neueVertr;
      neu.rev = neueRev();
      if (!zeitBehalten) neu.geaendert_am = jetzt();
      this.db.prepare(`UPDATE eintraege SET art=?, titel=?, inhalt=?, projekt=?, tags=?, quelle=?, vertraulich=?, status=?, metadaten=?, geaendert_am=?, rev=? WHERE id=?`)
        .run(neu.art, neu.titel, neu.inhalt, neu.projekt, neu.tags, neu.quelle, neu.vertraulich, neu.status, neu.metadaten, neu.geaendert_am, neu.rev, id);
      if (neu.vertraulich !== 'privat') {
        this.protokolliere({ objekt: 'eintrag', schluessel: id, typ: 'aendern', basis_rev: alt.rev, rev: neu.rev, daten: this.#protokollDaten(this.zeile(neu)), herkunft });
      }
      return this.holen(id);
    });
  }

  loeschen(id, { herkunft = null } = {}) {
    return this.transaktion(() => {
      const alt = this.holenRoh(id);
      if (!alt) return false;
      this.db.prepare('DELETE FROM eintraege WHERE id = ?').run(id);
      if (alt.vertraulich !== 'privat') this.protokolliere({ objekt: 'eintrag', schluessel: id, typ: 'loeschen', basis_rev: alt.rev, herkunft });
      return true;
    });
  }

  /** Übernimmt einen Eintrag unverändert (Sync, Import, Wiederherstellen). */
  uebernehmeEintrag(e, { protokoll = false } = {}) {
    const vorhanden = this.holenRoh(e.id);
    const tags = typeof e.tags === 'string' ? e.tags : JSON.stringify(e.tags || []);
    const meta = typeof e.metadaten === 'string' ? e.metadaten : JSON.stringify(e.metadaten || {});
    const inhalt = e.vertraulich === 'privat' && !istVerschluesselt(e.inhalt) ? this.inhaltFuerSpeicher('privat', e.inhalt) : e.inhalt;
    const werte = [e.art, e.titel, inhalt ?? '', e.projekt || 'allgemein', tags, e.quelle || 'mensch', e.vertraulich || 'intern',
      e.status ?? null, meta, e.erstellt_am || jetzt(), e.geaendert_am || jetzt(), e.rev || neueRev()];
    this.transaktion(() => {
      if (vorhanden) {
        this.db.prepare('UPDATE eintraege SET art=?, titel=?, inhalt=?, projekt=?, tags=?, quelle=?, vertraulich=?, status=?, metadaten=?, erstellt_am=?, geaendert_am=?, rev=? WHERE id=?')
          .run(...werte, e.id);
      } else {
        this.db.prepare('INSERT INTO eintraege (art, titel, inhalt, projekt, tags, quelle, vertraulich, status, metadaten, erstellt_am, geaendert_am, rev, id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)')
          .run(...werte, e.id);
      }
      if (protokoll && e.vertraulich !== 'privat') {
        this.protokolliere({ objekt: 'eintrag', schluessel: e.id, typ: vorhanden ? 'aendern' : 'anlegen', basis_rev: vorhanden?.rev, rev: werte[11], daten: this.#protokollDaten(this.holen(e.id)) });
      }
    });
    return this.holen(e.id);
  }

  alleEintraege({ art, projekt, maxVertraulich = 'privat', entschluesseln = true, limit = -1 } = {}) {
    const erlaubt = vertraulichErlaubt(maxVertraulich);
    const w = [`vertraulich IN (${erlaubt.map(() => '?').join(',')})`];
    const a = [...erlaubt];
    if (art) { w.push(`art IN (${[].concat(art).map(() => '?').join(',')})`); a.push(...[].concat(art)); }
    if (projekt) { w.push('projekt = ?'); a.push(projekt); }
    return this.db.prepare(`SELECT * FROM eintraege WHERE ${w.join(' AND ')} ORDER BY erstellt_am, id LIMIT ?`).all(...a, limit)
      .map((r) => this.zeile(r, { entschluesseln }));
  }

  #filter({ projekt, art, maxVertraulich = 'intern', ohneIds } = {}, praefix = 'e.') {
    const erlaubt = vertraulichErlaubt(maxVertraulich);
    const w = [`${praefix}vertraulich IN (${erlaubt.map(() => '?').join(',')})`];
    const a = [...erlaubt];
    if (projekt) { w.push(`${praefix}projekt = ?`); a.push(projekt); }
    if (art) { const arten = [].concat(art); w.push(`${praefix}art IN (${arten.map(() => '?').join(',')})`); a.push(...arten); }
    if (ohneIds?.length) { w.push(`${praefix}id NOT IN (${ohneIds.map(() => '?').join(',')})`); a.push(...ohneIds); }
    return { sql: w.join(' AND '), args: a };
  }

  #fts(abfrage, opts, limit) {
    const f = this.#filter(opts);
    const rows = this.db.prepare(`SELECT e.*, bm25(eintraege_fts, 5.0, 1.0, 2.0) AS rang,
        snippet(eintraege_fts, 1, '«', '»', ' … ', 12) AS ausschnitt
      FROM eintraege_fts JOIN eintraege e ON e.rowid = eintraege_fts.rowid
      WHERE eintraege_fts MATCH ? AND ${f.sql} ORDER BY rang LIMIT ?`).all(abfrage, ...f.args, limit);
    return rows.map((r) => {
      const e = this.zeile(r);
      if (r.vertraulich === 'privat') e.ausschnitt = '';
      return e;
    });
  }

  /** Volltext: erst UND, ohne Treffer ODER. Ohne Suchwörter → neueste(). */
  suchen(text, { limit = 10, ...opts } = {}) {
    const und = ftsAbfrage(text, 'AND');
    if (!und) return this.neueste({ limit, ...opts });
    let r = this.#fts(und, opts, limit);
    if (!r.length) {
      const oder = ftsAbfrage(text, 'OR');
      if (oder !== und) r = this.#fts(oder, opts, limit);
    }
    return r;
  }

  suchenPhrase(text, { limit = 10, ...opts } = {}) {
    const p = ftsPhrase(text);
    if (!p) return [];
    return this.#fts(p, opts, limit);
  }

  /** Einfaches Vorwissen ohne Vektoren (VektorSuche.kontextFuer ist die volle Fassung). */
  kontextFuer(aufgabe, { limit = 8, ...opts } = {}) { return this.suchen(aufgabe, { limit, ...opts }); }

  neueste({ limit = 10, ...opts } = {}) {
    const f = this.#filter(opts, '');
    return this.db.prepare(`SELECT * FROM eintraege WHERE ${f.sql} ORDER BY erstellt_am DESC, id DESC LIMIT ?`).all(...f.args, limit).map((r) => this.zeile(r));
  }

  projekte() {
    return this.db.prepare(`SELECT projekt, count(*) AS anzahl, max(geaendert_am) AS zuletzt FROM eintraege GROUP BY projekt ORDER BY zuletzt DESC`).all().map((r) => ({ ...r }));
  }

  statistik({ projekt } = {}) {
    const w = projekt ? 'WHERE projekt = ?' : '';
    const a = projekt ? [projekt] : [];
    const arten = Object.fromEntries(this.db.prepare(`SELECT art, count(*) n FROM eintraege ${w} GROUP BY art`).all(...a).map((r) => [r.art, r.n]));
    const z = (sql, ...args) => this.db.prepare(sql).get(...args).n;
    return {
      eintraege: z(`SELECT count(*) n FROM eintraege ${w}`, ...a),
      arten,
      privat: z(`SELECT count(*) n FROM eintraege WHERE vertraulich = 'privat' ${projekt ? 'AND projekt = ?' : ''}`, ...a),
      verknuepfungen: z('SELECT count(*) n FROM verknuepfungen'),
      notizen: z('SELECT count(*) n FROM notizen'),
      vektoren: z('SELECT count(*) n FROM vektoren'),
      projekte: z('SELECT count(DISTINCT projekt) n FROM eintraege'),
      schema: this.version,
      sqliteVec: this.sqliteVecGeladen,
    };
  }

  // ---------- Verknüpfungen ----------
  verknuepfen(von_id, zu_id, beziehung = 'verwandt', {
    herkunft = 'myzel', status = 'aktiv', grund = null, staerke = null, gueltig_ab = null, gueltig_bis = null, beendet_am = null, protokoll = true,
  } = {}) {
    if (!BEZIEHUNGEN.includes(beziehung)) throw new GedaechtnisFehler(`Unbekannte Beziehung "${beziehung}". Erlaubt: ${BEZIEHUNGEN.join(', ')}`);
    if (!HERKUNFT.includes(herkunft)) throw new GedaechtnisFehler(`Unbekannte Herkunft "${herkunft}"`);
    if (!VERKNUEPFUNG_STATUS.includes(status)) throw new GedaechtnisFehler(`Unbekannter Status "${status}"`);
    if (von_id === zu_id) throw new GedaechtnisFehler('Ein Eintrag kann nicht mit sich selbst verknüpft werden');
    return this.transaktion(() => {
      const von = this.holenRoh(von_id), zu = this.holenRoh(zu_id);
      if (!von || !zu) throw new GedaechtnisFehler(`Eintrag ${!von ? von_id : zu_id} nicht gefunden`, 'nicht_gefunden');
      this.db.prepare(`INSERT INTO verknuepfungen (von_id, zu_id, beziehung, erstellt_am, herkunft, status, grund, staerke, gueltig_ab, gueltig_bis, beendet_am)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (von_id, zu_id, beziehung) DO UPDATE SET herkunft = excluded.herkunft, status = excluded.status,
          grund = coalesce(excluded.grund, grund), staerke = coalesce(excluded.staerke, staerke),
          gueltig_ab = coalesce(excluded.gueltig_ab, gueltig_ab), gueltig_bis = coalesce(excluded.gueltig_bis, gueltig_bis),
          beendet_am = coalesce(excluded.beendet_am, beendet_am)`)
        .run(von_id, zu_id, beziehung, jetzt(), herkunft, status, grund, staerke, gueltig_ab, gueltig_bis, beendet_am);
      const k = this.verknuepfung(von_id, zu_id, beziehung);
      if (protokoll && grund !== AUS_TEXT && von.vertraulich !== 'privat' && zu.vertraulich !== 'privat') {
        this.protokolliere({ objekt: 'verknuepfung', schluessel: `${von_id}|${zu_id}|${beziehung}`, typ: 'setzen', daten: k, herkunft });
      }
      return k;
    });
  }

  verknuepfung(von_id, zu_id, beziehung) {
    const r = this.db.prepare('SELECT * FROM verknuepfungen WHERE von_id = ? AND zu_id = ? AND beziehung = ?').get(von_id, zu_id, beziehung);
    return r ? { ...r } : null;
  }

  entknuepfen(von_id, zu_id, beziehung, { protokoll = true } = {}) {
    return this.transaktion(() => {
      const r = this.db.prepare('DELETE FROM verknuepfungen WHERE von_id = ? AND zu_id = ? AND beziehung = ?').run(von_id, zu_id, beziehung);
      if (r.changes && protokoll) this.protokolliere({ objekt: 'verknuepfung', schluessel: `${von_id}|${zu_id}|${beziehung}`, typ: 'loeschen' });
      return r.changes > 0;
    });
  }

  verknuepfungStatusSetzen(von_id, zu_id, beziehung, status) {
    if (!VERKNUEPFUNG_STATUS.includes(status)) throw new GedaechtnisFehler(`Unbekannter Status "${status}"`);
    const r = this.db.prepare('UPDATE verknuepfungen SET status = ? WHERE von_id = ? AND zu_id = ? AND beziehung = ?').run(status, von_id, zu_id, beziehung);
    return r.changes > 0;
  }

  verknuepfungZeitSetzen(von_id, zu_id, beziehung, { gueltig_ab, gueltig_bis, beendet_am } = {}) {
    const sets = [], args = [];
    if (gueltig_ab !== undefined) { sets.push('gueltig_ab = ?'); args.push(gueltig_ab); }
    if (gueltig_bis !== undefined) { sets.push('gueltig_bis = ?'); args.push(gueltig_bis); }
    if (beendet_am !== undefined) { sets.push('beendet_am = ?'); args.push(beendet_am); }
    if (!sets.length) return false;
    const r = this.db.prepare(`UPDATE verknuepfungen SET ${sets.join(', ')} WHERE von_id = ? AND zu_id = ? AND beziehung = ?`).run(...args, von_id, zu_id, beziehung);
    if (r.changes) this.protokolliere({ objekt: 'verknuepfung', schluessel: `${von_id}|${zu_id}|${beziehung}`, typ: 'setzen', daten: this.verknuepfung(von_id, zu_id, beziehung) });
    return r.changes > 0;
  }

  verknuepfungenVon(id, { richtung = 'beide', status } = {}) {
    const st = status ? ' AND status = ?' : '';
    const a = status ? [status] : [];
    const raus = richtung !== 'ein' ? this.db.prepare(`SELECT * FROM verknuepfungen WHERE von_id = ?${st}`).all(id, ...a) : [];
    const rein = richtung !== 'aus' ? this.db.prepare(`SELECT * FROM verknuepfungen WHERE zu_id = ?${st}`).all(id, ...a) : [];
    return [...raus.map((r) => ({ ...r, richtung: 'aus' })), ...rein.map((r) => ({ ...r, richtung: 'ein' }))];
  }

  alleVerknuepfungen() { return this.db.prepare('SELECT * FROM verknuepfungen').all().map((r) => ({ ...r })); }

  // ---------- Agenten ----------
  nutzungProtokollieren({ agent, aufgabe_id = null, erfolg, dauer_ms = 0, fehler = null }) {
    this.db.prepare('INSERT INTO agent_nutzung (agent, aufgabe_id, erfolg, dauer_ms, fehler, zeitpunkt) VALUES (?, ?, ?, ?, ?, ?)')
      .run(agent, aufgabe_id, erfolg ? 1 : 0, Math.round(dauer_ms), fehler, jetzt());
  }

  nutzungSeit(agent, seitIso) {
    return this.db.prepare('SELECT count(*) n FROM agent_nutzung WHERE agent = ? AND zeitpunkt >= ?').get(agent, seitIso).n;
  }

  letzterFehler(agent) {
    const r = this.db.prepare('SELECT * FROM agent_nutzung WHERE agent = ? ORDER BY id DESC LIMIT 1').get(agent);
    return r && !r.erfolg ? { ...r } : null;
  }

  nutzung({ seitIso } = {}) {
    const w = seitIso ? 'WHERE zeitpunkt >= ?' : '';
    return this.db.prepare(`SELECT agent, count(*) AS aufrufe, sum(erfolg) AS erfolge, avg(dauer_ms) AS dauer_ms, max(zeitpunkt) AS zuletzt
      FROM agent_nutzung ${w} GROUP BY agent ORDER BY aufrufe DESC`).all(...(seitIso ? [seitIso] : [])).map((r) => ({ ...r }));
  }

  sperre(agent) {
    const r = this.db.prepare('SELECT * FROM agent_sperren WHERE agent = ?').get(agent);
    if (!r) return null;
    if (r.bis <= jetzt()) { this.db.prepare('DELETE FROM agent_sperren WHERE agent = ?').run(agent); return null; }
    return { ...r };
  }

  sperreSetzen(agent, bis, grund = null) {
    const bisIso = bis instanceof Date ? bis.toISOString() : bis;
    this.db.prepare(`INSERT INTO agent_sperren (agent, bis, grund, gesetzt_am) VALUES (?, ?, ?, ?)
      ON CONFLICT (agent) DO UPDATE SET bis = excluded.bis, grund = excluded.grund, gesetzt_am = excluded.gesetzt_am`).run(agent, bisIso, grund, jetzt());
  }

  sperreAufheben(agent) { this.db.prepare('DELETE FROM agent_sperren WHERE agent = ?').run(agent); }

  /** Hängende Aufgaben (status laeuft, älter als `stunden`) beenden. */
  haengendeAufgabenBeenden(stunden = 6) {
    const grenze = new Date(Date.now() - stunden * 3600_000).toISOString();
    const r = this.db.prepare(`UPDATE eintraege SET status = 'fehlgeschlagen', geaendert_am = ?, rev = lower(hex(randomblob(8)))
      WHERE art = 'aufgabe' AND status = 'laeuft' AND geaendert_am < ?`).run(jetzt(), grenze);
    return r.changes;
  }

  // ---------- Einstellungen ----------
  einstellung(schluessel, standard = null) {
    const r = this.db.prepare('SELECT wert FROM einstellungen WHERE schluessel = ?').get(schluessel);
    return r ? json(r.wert, standard) : standard;
  }

  einstellungSetzen(schluessel, wert) {
    if (wert === undefined || wert === null) { this.db.prepare('DELETE FROM einstellungen WHERE schluessel = ?').run(schluessel); return; }
    this.db.prepare(`INSERT INTO einstellungen (schluessel, wert) VALUES (?, ?) ON CONFLICT (schluessel) DO UPDATE SET wert = excluded.wert`)
      .run(schluessel, JSON.stringify(wert));
  }

  // ---------- Cluster (Schema 6) ----------
  clusterLesen() {
    const cluster = this.db.prepare('SELECT * FROM cluster ORDER BY reihe').all().map((c) => ({ ...c, begriffe: json(c.begriffe, []) }));
    const mitglieder = this.db.prepare('SELECT * FROM cluster_mitglieder ORDER BY reihe').all().map((m) => ({ ...m }));
    return { cluster, mitglieder, stand: this.einstellung('netz_hierarchie_stand', null) };
  }

  clusterErsetzen({ cluster = [], mitglieder = [], stand = null }) {
    this.transaktion(() => {
      this.db.exec('DELETE FROM cluster; DELETE FROM cluster_mitglieder;');
      const c = this.db.prepare('INSERT INTO cluster (id, ebene, eltern, name, oberbegriff, begriffe, farbton, anzahl, reihe) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
      cluster.forEach((k, i) => c.run(k.id, k.ebene, k.eltern ?? null, k.name, k.oberbegriff ?? null, JSON.stringify(k.begriffe || []), k.farbton ?? null, k.anzahl, k.reihe ?? i));
      const m = this.db.prepare('INSERT INTO cluster_mitglieder (eintrag, thema, bereich, reihe) VALUES (?, ?, ?, ?)');
      mitglieder.forEach((x, i) => m.run(x.eintrag, x.thema, x.bereich, x.reihe ?? i));
      this.einstellungSetzen('netz_hierarchie_stand', stand);
    });
  }

  // ---------- Abgleich-Zähler für abgeleitete Modelle ----------
  datenStand() {
    const dv = this.db.prepare('PRAGMA data_version').get().data_version;
    const tc = this.db.prepare('SELECT total_changes() AS n').get().n;
    return `${dv}:${tc}`;
  }
}

let sqliteVecPfad;
function ladeSqliteVecPfad() {
  if (sqliteVecPfad) return sqliteVecPfad;
  const require = createRequire(import.meta.url);
  const sv = require('sqlite-vec');
  sqliteVecPfad = sv.getLoadablePath();
  return sqliteVecPfad;
}
