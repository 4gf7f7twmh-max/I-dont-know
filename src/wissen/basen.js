// Ansichten (.base, Obsidian Bases) als Dateien im Vault; Auswertung mit Filtern und Formeln.
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, renameSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { randomBytes } from 'node:crypto';
import YAML from 'yaml';
import { filterPasst, werte } from './ausdruck.js';
import { GedaechtnisFehler } from '../gedaechtnis/store.js';

export class Basen {
  constructor(g, notizen) { this.g = g; this.notizen = notizen; }

  pfad(p) { return this.notizen.sichererPfad(p, { endung: '.base' }); }

  liste() {
    const out = [];
    const lauf = (d) => {
      for (const n of readdirSync(d, { withFileTypes: true })) {
        if (n.name.startsWith('.')) continue;
        const p = join(d, n.name);
        if (n.isDirectory()) lauf(p);
        else if (n.name.endsWith('.base')) out.push({ pfad: relative(this.notizen.wurzel, p).split(sep).join('/'), geaendert: statSync(p).mtime.toISOString() });
      }
    };
    lauf(this.notizen.wurzel);
    return out.sort((a, b) => a.pfad.localeCompare(b.pfad));
  }

  lesen(p) {
    const { rel, abs } = this.pfad(p);
    if (!existsSync(abs)) throw new GedaechtnisFehler(`Ansicht ${rel} gibt es nicht`, 'nicht_gefunden');
    const text = readFileSync(abs, 'utf8');
    let daten;
    try { daten = YAML.parse(text) || {}; } catch (e) { throw new GedaechtnisFehler(`Ansicht ${rel} ist kein gültiges YAML: ${e.message}`); }
    if (!Array.isArray(daten.views) || !daten.views.length) daten.views = [{ type: 'table', name: 'Tabelle' }];
    return { pfad: rel, text, daten };
  }

  speichern(p, daten) {
    const { rel, abs } = this.pfad(p);
    const text = typeof daten === 'string' ? daten : YAML.stringify(daten);
    YAML.parse(text);
    mkdirSync(dirname(abs), { recursive: true });
    const tmp = join(dirname(abs), `.${randomBytes(4).toString('hex')}.myzel-tmp`);
    writeFileSync(tmp, text);
    renameSync(tmp, abs);
    return this.lesen(rel);
  }

  anlegen(p, daten = { views: [{ type: 'table', name: 'Tabelle', order: ['file.name'] }] }) {
    const { rel, abs } = this.pfad(p);
    if (existsSync(abs)) throw new GedaechtnisFehler(`Ansicht ${rel} gibt es schon`, 'vorhanden');
    return this.speichern(rel, daten);
  }

  /** Kontext je Notiz für die Ausdrücke. */
  #dateien() {
    const rows = this.g.db.prepare(`SELECT n.eintrag_id, n.pfad, n.eigenschaften, e.tags, e.erstellt_am, e.geaendert_am, e.vertraulich FROM notizen n JOIN eintraege e ON e.id = n.eintrag_id`).all();
    const links = new Map();
    for (const l of this.g.db.prepare("SELECT von_id, ziel FROM links WHERE art IN ('link','einbettung','markdown','property')").iterate()) {
      if (!links.has(l.von_id)) links.set(l.von_id, []);
      links.get(l.von_id).push(l.ziel.replace(/\.md$/i, ''));
    }
    return rows.map((r) => {
      const teile = r.pfad.split('/');
      const name = teile.pop();
      const note = JSON.parse(r.eigenschaften);
      return {
        id: r.eintrag_id,
        note,
        file: {
          __datei: true, name: name.replace(/\.md$/i, ''), basename: name.replace(/\.md$/i, ''), path: r.pfad, folder: teile.join('/'), ext: 'md',
          tags: JSON.parse(r.tags), links: links.get(r.eintrag_id) || [], ctime: new Date(r.erstellt_am), mtime: new Date(r.geaendert_am),
        },
      };
    });
  }

  /** Wertet eine Ansicht aus: { ansicht, spalten, zeilen, fehler }. */
  auswerten(p, { ansicht } = {}) {
    const { daten } = this.lesen(p);
    const view = (ansicht != null ? daten.views.find((v, i) => v.name === ansicht || String(i) === String(ansicht)) : null) || daten.views[0];
    const formeln = daten.formulas || {};
    const fehler = [];
    const zeilen = [];
    for (const d of this.#dateien()) {
      const ctx = { file: d.file, note: d.note, formula: {} };
      for (const [name, f] of Object.entries(formeln)) {
        try { ctx.formula[name] = werte(String(f), ctx); } catch (e) { ctx.formula[name] = null; if (fehler.length < 20) fehler.push(`Formel ${name}: ${e.message}`); }
      }
      try {
        if (!filterPasst(daten.filters, ctx) || !filterPasst(view.filters, ctx)) continue;
      } catch (e) { if (fehler.length < 20) fehler.push(`Filter: ${e.message}`); continue; }
      zeilen.push({ id: d.id, ctx });
    }
    const spalten = view.order?.length ? view.order : ['file.name', ...Object.keys(formeln).map((f) => `formula.${f}`)];
    const wert = (ctx, spalte) => { try { const v = werte(spalte, ctx); return v instanceof Date ? v.toISOString() : v; } catch { return null; } };
    let liste = zeilen.map((z) => ({ id: z.id, pfad: z.ctx.file.path, werte: Object.fromEntries(spalten.map((s) => [s, wert(z.ctx, s)])) }));
    const sort = view.sort || [];
    for (const s of [...sort].reverse()) {
      const feld = s.property || s.column || s;
      const ab = String(s.direction || 'ASC').toUpperCase() === 'DESC' ? -1 : 1;
      liste.sort((a, b) => {
        const x = a.werte[feld] ?? wert(zeilen.find((z) => z.id === a.id).ctx, feld), y = b.werte[feld] ?? wert(zeilen.find((z) => z.id === b.id).ctx, feld);
        return (x > y ? 1 : x < y ? -1 : 0) * ab;
      });
    }
    if (!sort.length) liste.sort((a, b) => a.pfad.localeCompare(b.pfad));
    if (view.limit) liste = liste.slice(0, view.limit);
    const namen = daten.properties || {};
    return {
      ansicht: { name: view.name, type: view.type || 'table' },
      ansichten: daten.views.map((v) => v.name),
      spalten: spalten.map((s) => ({ id: s, name: namen[s]?.displayName || s.replace(/^(note|formula|file)\./, '') })),
      zeilen: liste,
      fehler,
    };
  }
}
