// Klasse Notizen: Datei UND DB in einer Transaktion. Der Text der Datei ist die Wahrheit.
// Schreiben atomar (Hilfsdatei → rename), Konflikterkennung über die Basis-Revision,
// Papierkorb vault/.trash, abgleichen() liest Änderungen von außen (Obsidian, Finder) ein.
import {
  existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, statSync, readdirSync, realpathSync, lstatSync, unlinkSync, rmSync,
} from 'node:fs';
import { join, dirname, basename, resolve, relative, sep, posix } from 'node:path';
import { randomBytes } from 'node:crypto';
import { parse, setzeFrontmatterFeld, trenneFrontmatter, zielKlein, textHash, ersetzeLinkZiel, PROPERTY_OHNE_RELATION } from './markdown.js';
import { neueRev, jetzt, neueAenderungsId, GedaechtnisFehler } from '../gedaechtnis/store.js';
import { BEZIEHUNGEN, AUS_TEXT } from '../gedaechtnis/schema.js';
import { beziehungenLesen } from '../gedaechtnis/markdown-gedaechtnis.js';
import { normalisiereStufe } from '../gedaechtnis/gewichtung.js';
import { verschluesseln, entschluesselnOderPlatzhalter } from '../sicherheit/verschluesselung.js';

export class KonfliktFehler extends Error {
  constructor(meldung, { aktuelleRev, aktuellerText } = {}) { super(meldung); this.name = 'KonfliktFehler'; this.code = 'konflikt'; this.aktuelleRev = aktuelleRev; this.aktuellerText = aktuellerText; }
}
export class PfadFehler extends Error {
  constructor(meldung) { super(meldung); this.name = 'PfadFehler'; this.code = 'pfad'; }
}

export const PAPIERKORB = '.trash';
const ID_FELD = 'myzel-id';
const UNGUELTIG = /[\\/:*?"<>|#^\[\]\u0000-\u001f]/g;

export function dateiName(titel) {
  const n = String(titel || '').replace(UNGUELTIG, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+/, '');
  return (n || 'Unbenannt').slice(0, 180);
}

const posixPfad = (p) => p.split(sep).join('/');
const titelAusPfad = (p) => basename(p).replace(/\.md$/i, '');

export class Notizen {
  /**
   * @param {import('../gedaechtnis/store.js').Gedaechtnis} g
   * @param {{ ordner: string, projekt?: string }} opts
   */
  constructor(g, { ordner, projekt = 'allgemein' } = {}) {
    if (!ordner) throw new Error('Vault-Ordner fehlt');
    this.g = g;
    this.ordner = resolve(ordner);
    this.projekt = projekt;
    mkdirSync(this.ordner, { recursive: true });
    this.wurzel = realpathSync(this.ordner);
    this.abgleichLaeuft = false;
    this.beobachter = new Set();
  }

  // ---------- Pfadschutz ----------
  /** Kein .., keine versteckten Ordner, keine Symlinks nach außen. Liefert { rel, abs }. */
  sichererPfad(eingabe, { endung = '.md', mussExistieren = false } = {}) {
    if (eingabe == null || eingabe === '') throw new PfadFehler('Pfad fehlt');
    let rel = String(eingabe).replace(/\\/g, '/').replace(/^\/+/, '').trim();
    if (rel.includes('\0')) throw new PfadFehler('Ungültiger Pfad');
    const teile = rel.split('/').filter((t) => t !== '' && t !== '.');
    if (!teile.length) throw new PfadFehler('Pfad fehlt');
    for (const t of teile) {
      if (t === '..') throw new PfadFehler('„..“ ist im Pfad nicht erlaubt');
      if (t.startsWith('.')) throw new PfadFehler('Versteckte Ordner und Dateien sind nicht erlaubt');
    }
    rel = teile.join('/');
    if (endung && !rel.toLowerCase().endsWith(endung)) rel += endung;
    const abs = resolve(this.wurzel, ...rel.split('/'));
    if (!abs.startsWith(this.wurzel + sep)) throw new PfadFehler('Pfad liegt außerhalb des Vaults');
    // Symlinks: den nächsten existierenden Vorfahren auflösen
    let p = abs;
    while (!existsSync(p) && p !== this.wurzel) p = dirname(p);
    const echt = realpathSync(p);
    if (echt !== this.wurzel && !echt.startsWith(this.wurzel + sep)) throw new PfadFehler('Symlink zeigt aus dem Vault hinaus');
    if (mussExistieren && !existsSync(abs)) throw new PfadFehler(`Datei ${rel} gibt es nicht`);
    return { rel, abs };
  }

  absolut(rel) { return this.sichererPfad(rel, { endung: '' }).abs; }

  // ---------- Hilfen ----------
  #schreibeAtomar(abs, text) {
    mkdirSync(dirname(abs), { recursive: true });
    const tmp = join(dirname(abs), `.${basename(abs)}.${randomBytes(4).toString('hex')}.myzel-tmp`);
    writeFileSync(tmp, text);
    try { renameSync(tmp, abs); } catch (e) { try { unlinkSync(tmp); } catch { /* weg */ } throw e; }
    return statSync(abs).mtimeMs;
  }

  zeile(id) { return this.g.db.prepare('SELECT * FROM notizen WHERE eintrag_id = ?').get(id) || null; }
  zeileNachPfad(rel) { return this.g.db.prepare('SELECT * FROM notizen WHERE pfad_klein = ?').get(rel.toLowerCase().normalize('NFC')) || null; }

  /** Findet eine Notiz über ID, Pfad, Titel oder Alias. */
  finde(ref) {
    if (!ref) return null;
    if (/^e_/.test(ref)) { const z = this.zeile(ref); if (z) return z; }
    const r = String(ref).replace(/\\/g, '/').replace(/^\/+/, '');
    const direkt = this.zeileNachPfad(r.toLowerCase().endsWith('.md') ? r : `${r}.md`);
    if (direkt) return direkt;
    const ziel = this.zielAufloesen(r);
    return ziel ? this.zeile(ziel) : null;
  }

  /** Link-Ziel → Eintrags-ID (voller Pfad, Dateiname, Alias). */
  zielAufloesen(ziel) {
    const k = zielKlein(ziel);
    if (!k) return null;
    const voll = this.g.db.prepare('SELECT eintrag_id FROM notizen WHERE pfad_klein = ?').get(`${k}.md`);
    if (voll) return voll.eintrag_id;
    const name = k.split('/').pop();
    const kandidaten = this.g.db.prepare("SELECT eintrag_id, pfad_klein FROM notizen WHERE pfad_klein = ? OR pfad_klein LIKE ? ESCAPE '\\' ORDER BY length(pfad_klein)")
      .all(`${name}.md`, `%/${name.replace(/[\\%_]/g, '\\$&')}.md`);
    if (kandidaten.length) return kandidaten[0].eintrag_id;
    for (const r of this.g.db.prepare("SELECT eintrag_id, aliase FROM notizen WHERE aliase != '[]'").iterate()) {
      if (JSON.parse(r.aliase).some((a) => zielKlein(a) === name)) return r.eintrag_id;
    }
    return null;
  }

  #metaAusFrontmatter(fm) {
    const meta = {};
    if (fm.relevanz != null) { try { meta.relevanz = normalisiereStufe(fm.relevanz); } catch { /* ignorieren */ } }
    if (fm.gueltig_ab != null || fm.gueltig_bis != null) meta.zeit = { gueltig_ab: fm.gueltig_ab != null ? String(fm.gueltig_ab) : null, gueltig_bis: fm.gueltig_bis != null ? String(fm.gueltig_bis) : null };
    if (fm.entitaet) meta.entitaet = { typ: String(fm.entitaet) };
    if (fm.typ === 'quelle') meta.quelle_dokument = true;
    if (fm.quelle && typeof fm.quelle === 'string' && /^https?:/.test(fm.quelle)) meta.quellen = [fm.quelle];
    return meta;
  }

  #felderAusText(rel, text) {
    const p = parse(text);
    const fm = p.frontmatter || {};
    const { [ID_FELD]: _id, ...eigenschaften } = fm;
    const vertraulich = ['oeffentlich', 'intern', 'privat'].includes(fm.vertraulich) ? fm.vertraulich : 'intern';
    return {
      p, eigenschaften, vertraulich,
      titel: titelAusPfad(rel),
      inhalt: p.koerper,
      projekt: fm.projekt ? String(fm.projekt) : null,
      tags: p.tags,
      meta: this.#metaAusFrontmatter(fm),
    };
  }

  #versionSchreiben(id, { version, rev, rel, text, hash, herkunft, quelle, aenderungId, grund, vertraulich }) {
    const gespeichert = vertraulich === 'privat' ? verschluesseln(text, this.g.schluessel) : text;
    this.g.db.prepare(`INSERT INTO versionen (eintrag_id, version, rev, pfad, text, hash, herkunft, quelle, aenderung_id, geraet, grund, zeit)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(id, version, rev, rel, gespeichert, hash, herkunft, quelle ?? null, aenderungId ?? null, this.g.geraet, grund ?? null, jetzt());
  }

  /** Links speichern, Ziele auflösen und abgeleitete Verknüpfungen setzen (gleiche Transaktion). */
  #linksAbleiten(id, p, koerper) {
    const g = this.g;
    g.db.prepare('DELETE FROM links WHERE von_id = ?').run(id);
    const ins = g.db.prepare('INSERT INTO links (von_id, ziel, ziel_klein, ziel_id, anker, alias, art, property, zeile) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
    const soll = new Map(); // schluessel → { zu, beziehung, grund, herkunft, status, zeit }
    const setze = (zu, beziehung, grund, extra = {}) => {
      if (!zu || zu === id) return;
      const k = `${zu}|${beziehung}`;
      const vorher = soll.get(k);
      if (vorher && beziehung === 'verwandt' && grund?.startsWith('memory:') && vorher.grund?.startsWith('memory:')) {
        const typen = new Set([...vorher.grund.slice(7).split('|'), grund.slice(7)]);
        vorher.grund = `memory:${[...typen].join('|')}`;
        return;
      }
      if (!vorher) soll.set(k, { zu, beziehung, grund, herkunft: 'datei', status: 'aktiv', ...extra });
    };
    const kiZiele = [];
    for (const l of p.links) {
      if (l.art === 'property' && l.property === 'ki-verwandt') { kiZiele.push(l); continue; }
      const zielId = l.art === 'anhang' ? null : (l.ziel ? this.zielAufloesen(l.ziel) : id);
      ins.run(id, l.ziel || '', zielKlein(l.ziel || ''), zielId, l.anker, l.alias, l.art, l.property, l.zeile);
      if (!zielId || zielId === id) continue;
      if (l.art === 'link' || l.art === 'markdown') setze(zielId, 'verlinkt', AUS_TEXT);
      else if (l.art === 'einbettung') setze(zielId, 'eingebettet', AUS_TEXT);
      else if (l.art === 'property' && !PROPERTY_OHNE_RELATION.has(l.property)) setze(zielId, 'verwandt', `property:${l.property}`);
    }
    for (const l of kiZiele) ins.run(id, l.ziel, zielKlein(l.ziel), this.zielAufloesen(l.ziel), l.anker, l.alias, 'property', 'ki-verwandt', null);
    // Beziehungen aus Entitäts-Notizen
    for (const b of beziehungenLesen(koerper)) {
      const zielId = this.zielAufloesen(b.ziel);
      if (!zielId) continue;
      if (BEZIEHUNGEN.includes(b.typ)) setze(zielId, b.typ, `memory:${b.typ}`, { zeit: b.zeit });
      else setze(zielId, 'verwandt', `memory:${b.typ}`, { zeit: b.zeit });
    }
    // Alte abgeleitete Kanten entfernen, neue setzen
    const alt = g.db.prepare(`SELECT * FROM verknuepfungen WHERE von_id = ? AND herkunft = 'datei'
      AND (grund = ? OR grund LIKE 'memory:%' OR grund LIKE 'property:%')`).all(id, AUS_TEXT);
    for (const k of alt) {
      const s = soll.get(`${k.zu_id}|${k.beziehung}`);
      if (!s) g.db.prepare('DELETE FROM verknuepfungen WHERE von_id = ? AND zu_id = ? AND beziehung = ?').run(k.von_id, k.zu_id, k.beziehung);
    }
    for (const s of soll.values()) {
      const vorhanden = g.verknuepfung(id, s.zu, s.beziehung);
      if (vorhanden && vorhanden.herkunft !== 'datei') continue; // von Hand/KI gesetzt: nicht überschreiben
      g.db.prepare(`INSERT INTO verknuepfungen (von_id, zu_id, beziehung, erstellt_am, herkunft, status, grund, gueltig_ab, gueltig_bis)
        VALUES (?, ?, ?, ?, 'datei', 'aktiv', ?, ?, ?)
        ON CONFLICT (von_id, zu_id, beziehung) DO UPDATE SET grund = excluded.grund, gueltig_ab = excluded.gueltig_ab, gueltig_bis = excluded.gueltig_bis`)
        .run(id, s.zu, s.beziehung, jetzt(), s.grund, s.zeit?.gueltig_ab ?? null, s.zeit?.gueltig_bis ?? null);
    }
    // KI-Bezüge (Property ki-verwandt): Herkunft ki, Status vorschlag; Entscheidungen bleiben
    const kiSoll = new Set();
    for (const l of kiZiele) {
      const zielId = this.zielAufloesen(l.ziel);
      if (!zielId || zielId === id) continue;
      kiSoll.add(zielId);
      const v = g.verknuepfung(id, zielId, 'verwandt');
      if (!v) g.db.prepare(`INSERT INTO verknuepfungen (von_id, zu_id, beziehung, erstellt_am, herkunft, status, grund) VALUES (?, ?, 'verwandt', ?, 'ki', 'vorschlag', 'ki-verwandt')`).run(id, zielId, jetzt());
    }
    for (const k of g.db.prepare("SELECT * FROM verknuepfungen WHERE von_id = ? AND grund = 'ki-verwandt' AND status != 'abgelehnt'").all(id)) {
      if (!kiSoll.has(k.zu_id)) g.db.prepare('DELETE FROM verknuepfungen WHERE von_id = ? AND zu_id = ? AND beziehung = ?').run(k.von_id, k.zu_id, k.beziehung);
    }
  }

  /** Offene Links anderer Notizen, die jetzt auf diese Notiz zeigen, neu auflösen. */
  #rueckAufloesen(id, rel, aliase = []) {
    const namen = new Set([zielKlein(rel), zielKlein(titelAusPfad(rel)), ...aliase.map(zielKlein)]);
    const betroffen = new Set();
    for (const n of namen) {
      for (const r of this.g.db.prepare('SELECT DISTINCT von_id FROM links WHERE ziel_klein = ? AND (ziel_id IS NULL OR ziel_id != ?)').all(n, id)) betroffen.add(r.von_id);
    }
    // auch Links, die bisher auf diese ID zeigten (Umbenennen)
    for (const r of this.g.db.prepare('SELECT DISTINCT von_id FROM links WHERE ziel_id = ?').all(id)) betroffen.add(r.von_id);
    for (const von of betroffen) {
      if (von === id) continue;
      const roh = this.g.holenRoh(von);
      const z = this.zeile(von);
      if (!roh || !z) continue;
      const text = this.#dateiText(z.pfad);
      if (text == null) continue;
      const p = parse(text);
      this.#linksAbleiten(von, p, p.koerper);
    }
  }

  #dateiText(rel) {
    try { return readFileSync(this.absolut(rel), 'utf8'); } catch { return null; }
  }

  #mitId(text, id) {
    const { frontmatter } = trenneFrontmatter(text);
    if (frontmatter[ID_FELD] === id) return text;
    return setzeFrontmatterFeld(text, ID_FELD, id);
  }

  #notizAenderungProtokollieren(id, typ, daten, vertraulich, basisRev, rev, herkunft) {
    if (vertraulich === 'privat') return null;
    return this.g.protokolliere({ objekt: 'notiz', schluessel: id, typ, basis_rev: basisRev, rev, daten, herkunft });
  }

  #melde(ereignis) { for (const f of this.beobachter) { try { f(ereignis); } catch { /* egal */ } } }
  beobachten(f) { this.beobachter.add(f); return () => this.beobachter.delete(f); }

  // ---------- Öffentliche API ----------

  /**
   * Legt eine Notiz an. `text` ist der volle Dateitext (mit oder ohne Frontmatter);
   * alternativ `koerper` + `frontmatter`.
   */
  anlegen({ pfad, titel, text, koerper = '', frontmatter = {}, ordner = '', herkunft = 'mensch', quelle = 'mensch', grund = null, projekt, vertraulich } = {}) {
    if (!pfad) {
      if (!titel) throw new GedaechtnisFehler('Titel oder Pfad fehlt');
      pfad = posix.join(ordner || '', dateiName(titel));
    }
    let { rel, abs } = this.sichererPfad(pfad);
    if (existsSync(abs) || this.zeileNachPfad(rel)) {
      // Namen eindeutig machen
      const basis = rel.replace(/\.md$/i, '');
      let i = 2;
      while (existsSync(this.sichererPfad(`${basis} ${i}`).abs) || this.zeileNachPfad(`${basis} ${i}.md`)) i++;
      ({ rel, abs } = this.sichererPfad(`${basis} ${i}`));
    }
    let voll = text != null ? String(text) : koerper;
    const fm = { ...frontmatter };
    if (projekt && projekt !== 'allgemein') fm.projekt = projekt;
    if (vertraulich && vertraulich !== 'intern') fm.vertraulich = vertraulich;
    for (const [k, v] of Object.entries(fm)) voll = setzeFrontmatterFeld(voll, k, v);
    const fmId = trenneFrontmatter(voll).frontmatter[ID_FELD];
    const id = fmId && /^e_[\w-]+$/.test(fmId) && !this.g.holenRoh(fmId) ? fmId : `e_${Date.now().toString(36)}_${randomBytes(3).toString('hex')}`;
    voll = this.#mitId(voll, id);
    const f = this.#felderAusText(rel, voll);
    const hash = textHash(voll);
    const ergebnis = this.g.transaktion(() => {
      const e = this.g.speichern({
        id, art: 'notiz', titel: f.titel, inhalt: f.inhalt, projekt: f.projekt || projekt || this.projekt, tags: f.tags,
        quelle, vertraulich: f.vertraulich, metadaten: { ...f.meta, pfad: rel }, herkunft,
      });
      this.g.db.prepare('INSERT INTO notizen (eintrag_id, pfad, pfad_klein, aliase, eigenschaften, hash, version, datei_mtime) VALUES (?, ?, ?, ?, ?, ?, 1, NULL)')
        .run(id, rel, rel.toLowerCase().normalize('NFC'), JSON.stringify(f.p.aliase), JSON.stringify(f.eigenschaften), hash);
      const aid = this.#notizAenderungProtokollieren(id, 'anlegen', { pfad: rel, text: voll, version: 1 }, f.vertraulich, null, e.rev, herkunft);
      this.#versionSchreiben(id, { version: 1, rev: e.rev, rel, text: voll, hash, herkunft, quelle, aenderungId: aid, grund, vertraulich: f.vertraulich });
      this.#linksAbleiten(id, f.p, f.inhalt);
      this.#rueckAufloesen(id, rel, f.p.aliase);
      const mtime = this.#schreibeAtomar(abs, voll);
      this.g.db.prepare('UPDATE notizen SET datei_mtime = ? WHERE eintrag_id = ?').run(mtime, id);
      return this.lesen(id);
    });
    this.#melde({ art: 'angelegt', id, pfad: rel });
    return ergebnis;
  }

  lesen(ref) {
    const z = this.finde(ref);
    if (!z) return null;
    const e = this.g.holen(z.eintrag_id);
    if (!e) return null;
    const text = this.#dateiText(z.pfad) ?? '';
    const { frontmatter, koerper } = trenneFrontmatter(text);
    const links = this.g.db.prepare('SELECT ziel, ziel_id, anker, alias, art, property, zeile FROM links WHERE von_id = ?').all(z.eintrag_id).map((l) => ({ ...l }));
    return {
      id: z.eintrag_id, pfad: z.pfad, titel: e.titel, text, frontmatter, koerper, rev: e.rev, version: z.version,
      projekt: e.projekt, tags: e.tags, vertraulich: e.vertraulich, aliase: JSON.parse(z.aliase), eigenschaften: JSON.parse(z.eigenschaften),
      metadaten: e.metadaten, quelle: e.quelle, erstellt_am: e.erstellt_am, geaendert_am: e.geaendert_am, links,
    };
  }

  /** Speichert den vollen Text, nur auf Basis der gelesenen Revision. */
  speichern(ref, text, { basisRev, herkunft = 'mensch', quelle, grund = null, erzwingen = false } = {}) {
    const z = this.finde(ref);
    if (!z) throw new GedaechtnisFehler(`Notiz ${ref} nicht gefunden`, 'nicht_gefunden');
    const id = z.eintrag_id;
    const ergebnis = this.g.transaktion(() => {
      const alt = this.g.holenRoh(id);
      if (!erzwingen && basisRev && basisRev !== alt.rev) {
        throw new KonfliktFehler(`Die Notiz „${alt.titel}“ wurde inzwischen geändert`, { aktuelleRev: alt.rev, aktuellerText: this.#dateiText(z.pfad) });
      }
      const voll = this.#mitId(String(text), id);
      const hash = textHash(voll);
      if (hash === z.hash && existsSync(this.absolut(z.pfad))) return this.lesen(id);
      this.#uebernehme(id, z, voll, { herkunft, quelle: quelle ?? alt.quelle, grund, basisRev: alt.rev });
      const mtime = this.#schreibeAtomar(this.absolut(z.pfad), voll);
      this.g.db.prepare('UPDATE notizen SET datei_mtime = ? WHERE eintrag_id = ?').run(mtime, id);
      return this.lesen(id);
    });
    this.#melde({ art: 'geaendert', id, pfad: z.pfad });
    return ergebnis;
  }

  /** DB-Seite einer Textänderung (ohne Datei schreiben). */
  #uebernehme(id, z, voll, { herkunft, quelle, grund, basisRev }) {
    const f = this.#felderAusText(z.pfad, voll);
    const hash = textHash(voll);
    const alteMeta = this.g.holen(id)?.metadaten || {};
    const metaUpdate = { pfad: z.pfad, relevanz: f.meta.relevanz ?? null, zeit: f.meta.zeit ?? (alteMeta.zeit?.abgeloest_durch ? alteMeta.zeit : null), entitaet: f.meta.entitaet ?? null };
    const e = this.g.aktualisieren(id, {
      titel: f.titel, inhalt: f.inhalt, tags: f.tags, vertraulich: f.vertraulich, ...(f.projekt ? { projekt: f.projekt } : {}),
      metadaten: metaUpdate,
    }, { herkunft });
    const version = z.version + 1;
    this.g.db.prepare('UPDATE notizen SET aliase = ?, eigenschaften = ?, hash = ?, version = ? WHERE eintrag_id = ?')
      .run(JSON.stringify(f.p.aliase), JSON.stringify(f.eigenschaften), hash, version, id);
    const aid = this.#notizAenderungProtokollieren(id, 'aendern', { pfad: z.pfad, text: voll, version }, f.vertraulich, basisRev, e.rev, herkunft);
    this.#versionSchreiben(id, { version, rev: e.rev, rel: z.pfad, text: voll, hash, herkunft, quelle, aenderungId: aid, grund, vertraulich: f.vertraulich });
    this.#linksAbleiten(id, f.p, f.inhalt);
    const alteAliase = JSON.parse(z.aliase || '[]');
    if (JSON.stringify(alteAliase) !== JSON.stringify(f.p.aliase)) this.#rueckAufloesen(id, z.pfad, f.p.aliase);
    return e;
  }

  /** Text ans Ende anhängen (oder unter eine Überschrift). */
  ergaenzen(ref, zusatz, { basisRev, herkunft = 'mensch', quelle, grund = null, ueberschrift } = {}) {
    const n = this.lesen(ref);
    if (!n) throw new GedaechtnisFehler(`Notiz ${ref} nicht gefunden`, 'nicht_gefunden');
    let text = n.text.replace(/\s*$/, '');
    if (ueberschrift) {
      const zeilen = text.split('\n');
      const i = zeilen.findIndex((z) => z.replace(/^#+\s*/, '').trim().toLowerCase() === ueberschrift.toLowerCase() && /^#+\s/.test(z));
      if (i >= 0) {
        let ende = zeilen.length;
        const ebene = zeilen[i].match(/^#+/)[0].length;
        for (let j = i + 1; j < zeilen.length; j++) { const m = zeilen[j].match(/^(#+)\s/); if (m && m[1].length <= ebene) { ende = j; break; } }
        zeilen.splice(ende, 0, String(zusatz).trim(), '');
        text = zeilen.join('\n');
      } else text += `\n\n## ${ueberschrift}\n\n${String(zusatz).trim()}`;
    } else text += `\n\n${String(zusatz).trim()}`;
    return this.speichern(n.id, text + '\n', { basisRev: basisRev ?? n.rev, herkunft, quelle, grund });
  }

  umbenennen(ref, neuerPfad, { linksAnpassen = true, herkunft = 'mensch' } = {}) {
    const z = this.finde(ref);
    if (!z) throw new GedaechtnisFehler(`Notiz ${ref} nicht gefunden`, 'nicht_gefunden');
    const { rel, abs } = this.sichererPfad(neuerPfad);
    if (rel.toLowerCase() === z.pfad.toLowerCase() && rel === z.pfad) return this.lesen(z.eintrag_id);
    if (existsSync(abs) && rel.toLowerCase() !== z.pfad.toLowerCase()) throw new GedaechtnisFehler(`${rel} gibt es schon`, 'vorhanden');
    const id = z.eintrag_id;
    const altTitel = titelAusPfad(z.pfad);
    const ergebnis = this.g.transaktion(() => {
      this.g.db.prepare('UPDATE notizen SET pfad = ?, pfad_klein = ? WHERE eintrag_id = ?').run(rel, rel.toLowerCase().normalize('NFC'), id);
      const e = this.g.aktualisieren(id, { titel: titelAusPfad(rel), metadaten: { pfad: rel } }, { herkunft });
      this.#notizAenderungProtokollieren(id, 'umbenennen', { von: z.pfad, nach: rel }, e.vertraulich, null, e.rev, herkunft);
      mkdirSync(dirname(abs), { recursive: true });
      renameSync(this.absolut(z.pfad), abs);
      this.#rueckAufloesen(id, rel, JSON.parse(z.aliase || '[]'));
      return id;
    });
    if (linksAnpassen) {
      const neuerName = titelAusPfad(rel);
      const quellen = this.g.db.prepare('SELECT DISTINCT von_id FROM links WHERE ziel_klein IN (?, ?)').all(zielKlein(z.pfad), zielKlein(altTitel));
      for (const { von_id } of quellen) {
        if (von_id === id) continue;
        const n = this.lesen(von_id);
        if (!n) continue;
        const neu = ersetzeLinkZiel(ersetzeLinkZiel(n.text, z.pfad.replace(/\.md$/i, ''), neuerName), altTitel, neuerName);
        if (neu !== n.text) this.speichern(von_id, neu, { herkunft: 'myzel', grund: `Umbenennen: ${altTitel} → ${neuerName}` });
      }
    }
    this.#melde({ art: 'umbenannt', id: ergebnis, von: z.pfad, pfad: rel });
    return this.lesen(ergebnis);
  }

  /** Löschen = verschieben nach vault/.trash; Versionen bleiben. */
  loeschen(ref, { herkunft = 'mensch' } = {}) {
    const z = this.finde(ref);
    if (!z) return false;
    const id = z.eintrag_id;
    this.g.transaktion(() => {
      const abs = this.absolut(z.pfad);
      const e = this.g.holenRoh(id);
      if (existsSync(abs)) {
        let ziel = join(this.wurzel, PAPIERKORB, ...z.pfad.split('/'));
        if (existsSync(ziel)) ziel = ziel.replace(/\.md$/i, ` ${new Date().toISOString().replace(/[:.]/g, '-')}.md`);
        mkdirSync(dirname(ziel), { recursive: true });
        renameSync(abs, ziel);
      }
      this.#notizAenderungProtokollieren(id, 'loeschen', { pfad: z.pfad }, e?.vertraulich, e?.rev, null, herkunft);
      this.g.loeschen(id, { herkunft });
    });
    this.#melde({ art: 'geloescht', id, pfad: z.pfad });
    return true;
  }

  papierkorb() {
    const wurzel = join(this.wurzel, PAPIERKORB);
    if (!existsSync(wurzel)) return [];
    const out = [];
    const lauf = (d) => {
      for (const n of readdirSync(d, { withFileTypes: true })) {
        const p = join(d, n.name);
        if (n.isDirectory()) lauf(p);
        else if (n.name.endsWith('.md')) out.push({ pfad: posixPfad(relative(wurzel, p)), geaendert: statSync(p).mtime.toISOString() });
      }
    };
    lauf(wurzel);
    return out.sort((a, b) => b.geaendert.localeCompare(a.geaendert));
  }

  wiederherstellen(papierkorbPfad, { herkunft = 'mensch' } = {}) {
    const teile = String(papierkorbPfad).split('/');
    if (teile.some((t) => t === '..' || t.startsWith('.'))) throw new PfadFehler('Ungültiger Pfad');
    const quelle = join(this.wurzel, PAPIERKORB, ...teile);
    if (!existsSync(quelle)) throw new GedaechtnisFehler('Datei nicht im Papierkorb', 'nicht_gefunden');
    const text = readFileSync(quelle, 'utf8');
    const n = this.anlegen({ pfad: teile.join('/').replace(/ \d{4}-\d{2}-\d{2}T[\d-]+Z?\.md$/, '.md'), text, herkunft });
    rmSync(quelle);
    return n;
  }

  versionen(ref) {
    const z = this.finde(ref);
    const id = z?.eintrag_id || ref;
    return this.g.db.prepare('SELECT id, version, rev, pfad, hash, herkunft, quelle, grund, zeit FROM versionen WHERE eintrag_id = ? ORDER BY version DESC').all(id).map((v) => ({ ...v }));
  }

  version(versionId) {
    const v = this.g.db.prepare('SELECT * FROM versionen WHERE id = ?').get(versionId);
    if (!v) return null;
    return { ...v, text: entschluesselnOderPlatzhalter(v.text, this.g.schluessel).text };
  }

  backlinks(ref) {
    const z = this.finde(ref);
    if (!z) return [];
    return this.g.db.prepare(`SELECT l.von_id AS id, n.pfad, e.titel, l.art, l.zeile, l.property FROM links l
      JOIN notizen n ON n.eintrag_id = l.von_id JOIN eintraege e ON e.id = l.von_id
      WHERE l.ziel_id = ? AND l.von_id != ? AND e.vertraulich != 'privat' ORDER BY e.titel`).all(z.eintrag_id, z.eintrag_id).map((r) => ({ ...r }));
  }

  platzhalter() {
    return this.g.db.prepare(`SELECT l.ziel_klein, min(l.ziel) AS name, count(DISTINCT l.von_id) AS verweise FROM links l
      WHERE l.ziel_id IS NULL AND l.art IN ('link','einbettung','property','markdown') AND l.ziel != '' GROUP BY l.ziel_klein ORDER BY verweise DESC, name`).all().map((r) => ({ ...r }));
  }

  liste({ ordner, projekt, limit = 1000, maxVertraulich = 'privat' } = {}) {
    const erlaubt = maxVertraulich === 'privat' ? ['oeffentlich', 'intern', 'privat'] : maxVertraulich === 'intern' ? ['oeffentlich', 'intern'] : ['oeffentlich'];
    const w = [`e.vertraulich IN (${erlaubt.map(() => '?').join(',')})`];
    const a = [...erlaubt];
    if (ordner) { w.push("n.pfad_klein LIKE ? ESCAPE '\\'"); a.push(`${ordner.toLowerCase().replace(/[\\%_]/g, '\\$&').replace(/\/$/, '')}/%`); }
    if (projekt) { w.push('e.projekt = ?'); a.push(projekt); }
    return this.g.db.prepare(`SELECT n.eintrag_id AS id, n.pfad, e.titel, e.projekt, e.tags, e.vertraulich, e.geaendert_am, n.version FROM notizen n
      JOIN eintraege e ON e.id = n.eintrag_id WHERE ${w.join(' AND ')} ORDER BY n.pfad_klein LIMIT ?`).all(...a, limit)
      .map((r) => ({ ...r, tags: JSON.parse(r.tags) }));
  }

  ordnerListe() {
    const out = new Set();
    for (const { pfad } of this.g.db.prepare('SELECT pfad FROM notizen').all()) {
      const teile = pfad.split('/'); teile.pop();
      for (let i = 1; i <= teile.length; i++) out.add(teile.slice(0, i).join('/'));
    }
    return [...out].sort();
  }

  // ---------- Abgleich mit dem Dateisystem ----------
  #dateienImVault() {
    const out = [];
    const lauf = (d) => {
      let eintraege;
      try { eintraege = readdirSync(d, { withFileTypes: true }); } catch { return; }
      for (const n of eintraege) {
        if (n.name.startsWith('.')) continue;
        const p = join(d, n.name);
        if (n.isSymbolicLink()) {
          try { const echt = realpathSync(p); if (!echt.startsWith(this.wurzel + sep)) continue; if (lstatSync(echt).isDirectory()) continue; } catch { continue; }
        }
        if (n.isDirectory()) lauf(p);
        else if (n.name.toLowerCase().endsWith('.md')) out.push(posixPfad(relative(this.wurzel, p)));
      }
    };
    lauf(this.wurzel);
    return out;
  }

  /** Liest Änderungen von außen ein. Liefert { neu, geaendert, umbenannt, geloescht }. */
  abgleichen() {
    if (this.abgleichLaeuft) return { neu: 0, geaendert: 0, umbenannt: 0, geloescht: 0 };
    this.abgleichLaeuft = true;
    const stat = { neu: 0, geaendert: 0, umbenannt: 0, geloescht: 0, fehler: [] };
    try {
      const dateien = this.#dateienImVault();
      const bekannt = new Map(this.g.db.prepare('SELECT * FROM notizen').all().map((z) => [z.pfad_klein, { ...z }]));
      const gesehen = new Set();
      const unbekannt = [];
      for (const rel of dateien) {
        const k = rel.toLowerCase().normalize('NFC');
        const z = bekannt.get(k);
        if (!z) { unbekannt.push(rel); continue; }
        gesehen.add(z.eintrag_id);
        let mtime;
        try { mtime = statSync(this.absolut(rel)).mtimeMs; } catch { continue; }
        if (z.datei_mtime && Math.abs(mtime - z.datei_mtime) < 1) continue;
        try {
          const text = readFileSync(this.absolut(rel), 'utf8');
          if (textHash(text) === z.hash) { this.g.db.prepare('UPDATE notizen SET datei_mtime = ? WHERE eintrag_id = ?').run(mtime, z.eintrag_id); continue; }
          this.g.transaktion(() => {
            const zAkt = this.zeile(z.eintrag_id);
            let voll = text;
            const fmId = trenneFrontmatter(text).frontmatter[ID_FELD];
            if (fmId !== z.eintrag_id) voll = this.#mitId(text, z.eintrag_id);
            this.#uebernehme(z.eintrag_id, zAkt, voll, { herkunft: 'datei', quelle: 'datei', grund: 'Änderung von außen', basisRev: this.g.holenRoh(z.eintrag_id).rev });
            let m = mtime;
            if (voll !== text) m = this.#schreibeAtomar(this.absolut(rel), voll);
            this.g.db.prepare('UPDATE notizen SET datei_mtime = ? WHERE eintrag_id = ?').run(m, z.eintrag_id);
          });
          stat.geaendert++;
          this.#melde({ art: 'geaendert', id: z.eintrag_id, pfad: rel, vonAussen: true });
        } catch (e) { stat.fehler.push(`${rel}: ${e.message}`); }
      }
      // Unbekannte Dateien: umbenannt (gleiche myzel-id) oder neu
      for (const rel of unbekannt) {
        try {
          const text = readFileSync(this.absolut(rel), 'utf8');
          const fmId = trenneFrontmatter(text).frontmatter[ID_FELD];
          const z = fmId ? this.zeile(fmId) : null;
          if (z && !gesehen.has(z.eintrag_id) && !dateien.some((d) => d.toLowerCase() === z.pfad_klein)) {
            this.g.transaktion(() => {
              this.g.db.prepare('UPDATE notizen SET pfad = ?, pfad_klein = ? WHERE eintrag_id = ?').run(rel, rel.toLowerCase().normalize('NFC'), z.eintrag_id);
              this.g.aktualisieren(z.eintrag_id, { titel: titelAusPfad(rel), metadaten: { pfad: rel } }, { herkunft: 'datei' });
              const zNeu = this.zeile(z.eintrag_id);
              if (textHash(text) !== z.hash) this.#uebernehme(z.eintrag_id, zNeu, text, { herkunft: 'datei', quelle: 'datei', grund: 'Umbenannt von außen', basisRev: null });
              this.g.db.prepare('UPDATE notizen SET datei_mtime = ? WHERE eintrag_id = ?').run(statSync(this.absolut(rel)).mtimeMs, z.eintrag_id);
              this.#rueckAufloesen(z.eintrag_id, rel, JSON.parse(zNeu.aliase || '[]'));
            });
            gesehen.add(z.eintrag_id);
            stat.umbenannt++;
            this.#melde({ art: 'umbenannt', id: z.eintrag_id, von: z.pfad, pfad: rel, vonAussen: true });
          } else {
            this.#importiereDatei(rel, text, z ? null : fmId);
            stat.neu++;
          }
        } catch (e) { stat.fehler.push(`${rel}: ${e.message}`); }
      }
      // Fehlende Dateien: von außen gelöscht
      for (const z of bekannt.values()) {
        if (gesehen.has(z.eintrag_id)) continue;
        if (existsSync(this.absolut(z.pfad))) continue;
        this.g.transaktion(() => {
          const e = this.g.holenRoh(z.eintrag_id);
          this.#notizAenderungProtokollieren(z.eintrag_id, 'loeschen', { pfad: z.pfad }, e?.vertraulich, e?.rev, null, 'datei');
          this.g.loeschen(z.eintrag_id, { herkunft: 'datei' });
        });
        stat.geloescht++;
        this.#melde({ art: 'geloescht', id: z.eintrag_id, pfad: z.pfad, vonAussen: true });
      }
    } finally { this.abgleichLaeuft = false; }
    return stat;
  }

  #importiereDatei(rel, text, wunschId) {
    const id = wunschId && !this.g.holenRoh(wunschId) ? wunschId : `e_${Date.now().toString(36)}_${randomBytes(3).toString('hex')}`;
    const voll = this.#mitId(text, id);
    const f = this.#felderAusText(rel, voll);
    const hash = textHash(voll);
    this.g.transaktion(() => {
      const e = this.g.speichern({ id, art: 'notiz', titel: f.titel, inhalt: f.inhalt, projekt: f.projekt || this.projekt, tags: f.tags, quelle: 'datei', vertraulich: f.vertraulich, metadaten: { ...f.meta, pfad: rel }, herkunft: 'datei' });
      this.g.db.prepare('INSERT INTO notizen (eintrag_id, pfad, pfad_klein, aliase, eigenschaften, hash, version, datei_mtime) VALUES (?, ?, ?, ?, ?, ?, 1, NULL)')
        .run(id, rel, rel.toLowerCase().normalize('NFC'), JSON.stringify(f.p.aliase), JSON.stringify(f.eigenschaften), hash);
      const aid = this.#notizAenderungProtokollieren(id, 'anlegen', { pfad: rel, text: voll, version: 1 }, f.vertraulich, null, e.rev, 'datei');
      this.#versionSchreiben(id, { version: 1, rev: e.rev, rel, text: voll, hash, herkunft: 'datei', quelle: 'datei', aenderungId: aid, grund: 'Neue Datei im Vault', vertraulich: f.vertraulich });
      this.#linksAbleiten(id, f.p, f.inhalt);
      this.#rueckAufloesen(id, rel, f.p.aliase);
      const m = voll !== text ? this.#schreibeAtomar(this.absolut(rel), voll) : statSync(this.absolut(rel)).mtimeMs;
      this.g.db.prepare('UPDATE notizen SET datei_mtime = ? WHERE eintrag_id = ?').run(m, id);
    });
    this.#melde({ art: 'angelegt', id, pfad: rel, vonAussen: true });
    return id;
  }

  /** Alle Links neu auflösen (nach Import/Wiederherstellen). */
  linksNeuAufloesen() {
    for (const z of this.g.db.prepare('SELECT * FROM notizen').all()) {
      const text = this.#dateiText(z.pfad);
      if (text == null) continue;
      const p = parse(text);
      this.g.transaktion(() => this.#linksAbleiten(z.eintrag_id, p, p.koerper));
    }
  }

  statistik() {
    return {
      notizen: this.g.db.prepare('SELECT count(*) n FROM notizen').get().n,
      links: this.g.db.prepare('SELECT count(*) n FROM links').get().n,
      offen: this.g.db.prepare("SELECT count(*) n FROM links WHERE ziel_id IS NULL AND art != 'anhang'").get().n,
      versionen: this.g.db.prepare('SELECT count(*) n FROM versionen').get().n,
      ordner: this.ordner,
    };
  }
}

export { neueRev, neueAenderungsId };
