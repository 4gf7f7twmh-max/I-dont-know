// Obsidian-Canvas (.canvas, JSON Canvas 1.0) als Dateien im Vault, ohne Index; Versionen in canvas_reihen/_versionen.
import { existsSync, readFileSync, writeFileSync, renameSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { randomBytes } from 'node:crypto';
import { CanvasVersionen } from './canvas-versionen.js';
import { GedaechtnisFehler } from '../gedaechtnis/store.js';

const KNOTEN_TYPEN = new Set(['text', 'file', 'link', 'group']);
const SEITEN = new Set(['top', 'right', 'bottom', 'left']);
export const neueKnotenId = () => randomBytes(8).toString('hex');

export function pruefeCanvas(daten) {
  if (!daten || typeof daten !== 'object') throw new GedaechtnisFehler('Canvas muss ein Objekt sein');
  const nodes = Array.isArray(daten.nodes) ? daten.nodes : [];
  const edges = Array.isArray(daten.edges) ? daten.edges : [];
  const ids = new Set();
  const outNodes = nodes.map((n) => {
    const k = { ...n };
    if (!KNOTEN_TYPEN.has(k.type)) throw new GedaechtnisFehler(`Unbekannter Knotentyp „${k.type}“`);
    k.id = String(k.id || neueKnotenId());
    if (ids.has(k.id)) throw new GedaechtnisFehler(`Doppelte Knoten-ID ${k.id}`);
    ids.add(k.id);
    for (const f of ['x', 'y']) k[f] = Math.round(Number(k[f]) || 0);
    k.width = Math.max(20, Math.round(Number(k.width) || 250));
    k.height = Math.max(20, Math.round(Number(k.height) || 60));
    if (k.type === 'text') k.text = String(k.text ?? '');
    if (k.type === 'file' && !k.file) throw new GedaechtnisFehler('Datei-Knoten ohne file');
    if (k.type === 'link' && !k.url) throw new GedaechtnisFehler('Link-Knoten ohne url');
    return k;
  });
  const outEdges = edges.map((e) => {
    const k = { ...e, id: String(e.id || neueKnotenId()) };
    if (!ids.has(k.fromNode) || !ids.has(k.toNode)) throw new GedaechtnisFehler(`Kante ${k.id} zeigt auf einen fehlenden Knoten`);
    if (k.fromSide && !SEITEN.has(k.fromSide)) delete k.fromSide;
    if (k.toSide && !SEITEN.has(k.toSide)) delete k.toSide;
    return k;
  });
  return { ...daten, nodes: outNodes, edges: outEdges };
}

export class Canvasse {
  constructor(g, notizen) {
    this.g = g;
    this.notizen = notizen;
    this.versionen = new CanvasVersionen(g);
  }

  pfad(p) { return this.notizen.sichererPfad(p, { endung: '.canvas' }); }

  liste() {
    const out = [];
    const wurzel = this.notizen.wurzel;
    const lauf = (d) => {
      for (const n of readdirSync(d, { withFileTypes: true })) {
        if (n.name.startsWith('.')) continue;
        const p = join(d, n.name);
        if (n.isDirectory()) lauf(p);
        else if (n.name.endsWith('.canvas')) {
          const st = statSync(p);
          out.push({ pfad: relative(wurzel, p).split(sep).join('/'), geaendert: st.mtime.toISOString(), groesse: st.size });
        }
      }
    };
    lauf(wurzel);
    return out.sort((a, b) => a.pfad.localeCompare(b.pfad));
  }

  lesen(p) {
    const { rel, abs } = this.pfad(p);
    if (!existsSync(abs)) throw new GedaechtnisFehler(`Canvas ${rel} gibt es nicht`, 'nicht_gefunden');
    const text = readFileSync(abs, 'utf8');
    let daten;
    try { daten = text.trim() ? JSON.parse(text) : { nodes: [], edges: [] }; } catch (e) { throw new GedaechtnisFehler(`Canvas ${rel} ist kein gültiges JSON: ${e.message}`); }
    return { pfad: rel, daten: { nodes: daten.nodes || [], edges: daten.edges || [], ...daten } };
  }

  #schreiben(abs, rel, daten, opts) {
    const text = JSON.stringify(daten, null, '\t');
    mkdirSync(dirname(abs), { recursive: true });
    const tmp = join(dirname(abs), `.${randomBytes(4).toString('hex')}.myzel-tmp`);
    writeFileSync(tmp, text);
    renameSync(tmp, abs);
    this.versionen.merken(rel, text, opts);
    return { pfad: rel, daten };
  }

  anlegen(p, daten = { nodes: [], edges: [] }, { herkunft = 'mensch', quelle, grund } = {}) {
    const { rel, abs } = this.pfad(p);
    if (existsSync(abs)) throw new GedaechtnisFehler(`Canvas ${rel} gibt es schon`, 'vorhanden');
    return this.#schreiben(abs, rel, pruefeCanvas(daten), { herkunft, quelle, grund });
  }

  speichern(p, daten, { herkunft = 'mensch', quelle, grund } = {}) {
    const { rel, abs } = this.pfad(p);
    return this.#schreiben(abs, rel, pruefeCanvas(daten), { herkunft, quelle, grund });
  }

  /** Knoten/Kanten hinzufügen; Knoten ohne Lage landen rechts neben dem Bestehenden. */
  ergaenzen(p, { nodes = [], edges = [] } = {}, opts = {}) {
    const { daten } = this.lesen(p);
    let maxX = daten.nodes.reduce((m, n) => Math.max(m, (n.x || 0) + (n.width || 0)), 0);
    let y = 0;
    const neu = nodes.map((n) => {
      const k = { id: neueKnotenId(), width: 260, height: 80, ...n };
      if (n.x == null) { k.x = maxX + 80; k.y = y; y += (k.height || 80) + 40; }
      return k;
    });
    if (!daten.nodes.length) maxX = 0;
    return this.speichern(p, { ...daten, nodes: [...daten.nodes, ...neu], edges: [...daten.edges, ...edges] }, opts);
  }

  wiederherstellen(p, versionId, opts = {}) {
    const v = this.versionen.version(versionId);
    if (!v) throw new GedaechtnisFehler('Version nicht gefunden', 'nicht_gefunden');
    return this.speichern(p, JSON.parse(v.text), { herkunft: 'mensch', grund: `Version ${v.nummer} wiederhergestellt`, ...opts });
  }

  umbenennen(alt, neu) {
    const a = this.pfad(alt), n = this.pfad(neu);
    if (existsSync(n.abs)) throw new GedaechtnisFehler(`${n.rel} gibt es schon`, 'vorhanden');
    mkdirSync(dirname(n.abs), { recursive: true });
    renameSync(a.abs, n.abs);
    this.versionen.umbenennen(a.rel, n.rel);
    return { pfad: n.rel };
  }

  loeschen(p) {
    const { rel, abs } = this.pfad(p);
    if (!existsSync(abs)) return false;
    const ziel = join(this.notizen.wurzel, '.trash', ...rel.split('/'));
    mkdirSync(dirname(ziel), { recursive: true });
    renameSync(abs, existsSync(ziel) ? ziel.replace(/\.canvas$/, ` ${Date.now()}.canvas`) : ziel);
    this.versionen.geloescht(rel);
    return true;
  }
}
