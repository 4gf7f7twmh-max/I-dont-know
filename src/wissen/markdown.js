// Parser/Schreiber für Obsidian-kompatibles Markdown:
// Frontmatter (YAML), [[Links]], Einbettungen, Markdown-Links, Tags, Aliase, Block-IDs.
import YAML from 'yaml';
import { createHash } from 'node:crypto';

export const textHash = (t) => createHash('sha256').update(String(t)).digest('hex').slice(0, 32);

export const ANHANG_ENDUNGEN = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif', 'pdf', 'mp3', 'wav', 'm4a', 'ogg', 'flac', 'webm', 'mp4', 'mov', 'mkv', 'ogv', 'canvas', 'base']);
/** Properties, deren Links keine typisierte Beziehung ergeben. */
export const PROPERTY_OHNE_RELATION = new Set(['ki-verwandt', 'myzel-id', 'aliases', 'alias', 'tags', 'tag', 'cssclasses']);

const FM = /^---\r?\n([\s\S]*?)\r?\n(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/;

export function trenneFrontmatter(text) {
  const s = String(text ?? '');
  const m = s.match(FM);
  if (!m) return { frontmatter: {}, roh: null, koerper: s, koerperZeile: 0, fehler: null };
  let frontmatter = {}, fehler = null;
  try { frontmatter = YAML.parse(m[1], { uniqueKeys: false }) ?? {}; if (typeof frontmatter !== 'object' || Array.isArray(frontmatter)) frontmatter = {}; }
  catch (e) { fehler = e.message; }
  return { frontmatter, roh: m[1], koerper: s.slice(m[0].length), koerperZeile: m[0].split('\n').length - 1, fehler };
}

/** Setzt/entfernt ein Frontmatter-Feld und lässt den Rest der Datei (Reihenfolge, Kommentare) unberührt. */
export function setzeFrontmatterFeld(text, schluessel, wert) {
  const s = String(text ?? '');
  const m = s.match(FM);
  if (!m) {
    if (wert === undefined || wert === null) return s;
    const doc = new YAML.Document({ [schluessel]: wert });
    return `---\n${doc.toString().trimEnd()}\n---\n${s}`;
  }
  const doc = YAML.parseDocument(m[1]);
  if (doc.errors.length) throw new Error(`Frontmatter ist kein gültiges YAML: ${doc.errors[0].message}`);
  if (wert === undefined || wert === null) doc.delete(schluessel); else doc.set(schluessel, wert);
  const neu = doc.toString().trimEnd();
  const rest = s.slice(m[0].length);
  if (!neu || neu === '{}') return rest;
  return `---\n${neu}\n---\n${rest}`;
}

export function setzeFrontmatterFelder(text, felder) {
  let t = text;
  for (const [k, v] of Object.entries(felder)) t = setzeFrontmatterFeld(t, k, v);
  return t;
}

export function schreibeNotiz(frontmatter = {}, koerper = '') {
  const fm = Object.fromEntries(Object.entries(frontmatter).filter(([, v]) => v !== undefined && v !== null));
  if (!Object.keys(fm).length) return koerper;
  return `---\n${YAML.stringify(fm).trimEnd()}\n---\n${koerper}`;
}

const liste = (v) => (v == null ? [] : Array.isArray(v) ? v : String(v).split(',')).map((x) => String(x).trim()).filter(Boolean);

export function zielKlein(ziel) {
  let z = String(ziel || '').trim().replace(/\\/g, '/');
  try { z = decodeURIComponent(z); } catch { /* bleibt */ }
  z = z.replace(/^\.\//, '').replace(/\.md$/i, '');
  return z.toLowerCase().normalize('NFC');
}

const endung = (z) => { const m = String(z).match(/\.([a-z0-9]+)$/i); return m ? m[1].toLowerCase() : ''; };

/** Ersetzt Code-Blöcke, Inline-Code und %%Kommentare%% durch Leerzeichen (Zeilen bleiben erhalten). */
export function maskiereCode(text) {
  const zeilen = String(text).split('\n');
  let zaun = null;
  let kommentar = false;
  const out = zeilen.map((z) => {
    const m = z.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (zaun) {
      if (m && m[1][0] === zaun[0] && m[1].length >= zaun.length && !z.slice(z.indexOf(m[1]) + m[1].length).trim()) zaun = null;
      return ' '.repeat(z.length);
    }
    if (m) { zaun = m[1]; return ' '.repeat(z.length); }
    let r = '';
    for (let i = 0; i < z.length; i++) {
      if (z.startsWith('%%', i)) { kommentar = !kommentar; r += '  '; i++; continue; }
      r += kommentar ? ' ' : z[i];
    }
    // Inline-Code
    return r.replace(/(`+)([\s\S]*?)\1/g, (x) => ' '.repeat(x.length));
  });
  return out.join('\n');
}

const WIKI = /(!?)\[\[([^\[\]\n|]+?)(?:\|([^\[\]\n]*))?\]\]/g;
const MDLINK = /(!?)\[([^\]\n]*)\]\(<?([^)\s>]+(?:%20[^)\s>]*)*)>?(?:\s+"[^"]*")?\)/g;
const TAG = /(^|[\s(,;])#([\p{L}\p{N}_\-/]+)/gu;
const BLOCK = /\s\^([A-Za-z0-9-]+)\s*$/;

function zerlegeZiel(roh) {
  let ziel = roh.trim(), anker = null;
  const h = ziel.indexOf('#');
  if (h >= 0) { anker = ziel.slice(h + 1).trim() || null; ziel = ziel.slice(0, h).trim(); }
  return { ziel, anker };
}

export function findeLinks(koerper, zeilenVersatz = 0) {
  const links = [];
  const maskiert = maskiereCode(koerper);
  maskiert.split('\n').forEach((zeile, i) => {
    for (const m of zeile.matchAll(WIKI)) {
      const { ziel, anker } = zerlegeZiel(m[2]);
      if (!ziel && !anker) continue;
      const e = endung(ziel);
      const art = m[1] ? (e && e !== 'md' ? 'anhang' : 'einbettung') : (e && e !== 'md' && ANHANG_ENDUNGEN.has(e) ? 'anhang' : 'link');
      links.push({ ziel: ziel || '', anker, alias: m[3] ?? null, art, property: null, zeile: zeilenVersatz + i + 1 });
    }
    for (const m of zeile.matchAll(MDLINK)) {
      const href = m[3];
      if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('#')) continue;
      let dekodiert = href;
      try { dekodiert = decodeURIComponent(href); } catch { /* bleibt */ }
      const { ziel, anker } = zerlegeZiel(dekodiert);
      const e = endung(ziel);
      const art = e && e !== 'md' ? 'anhang' : 'markdown';
      links.push({ ziel, anker, alias: m[2] || null, art, property: null, zeile: zeilenVersatz + i + 1 });
    }
  });
  return links;
}

export function findeTags(koerper) {
  const tags = new Set();
  const maskiert = maskiereCode(koerper);
  for (const zeile of maskiert.split('\n')) {
    if (/^\s{0,3}#{1,6}\s/.test(zeile) && !/\s#[\p{L}]/u.test(zeile.replace(/^\s{0,3}#{1,6}\s/, ' '))) continue;
    for (const m of zeile.matchAll(TAG)) {
      const t = m[2].replace(/\/+$/, '');
      if (!t || /^\d+$/.test(t)) continue;
      tags.add(t);
    }
  }
  return [...tags];
}

export function findeBlockIds(koerper) {
  const ids = [];
  maskiereCode(koerper).split('\n').forEach((z, i) => { const m = z.match(BLOCK); if (m) ids.push({ id: m[1], zeile: i + 1 }); });
  return ids;
}

function propertyLinks(frontmatter) {
  const out = [];
  for (const [k, v] of Object.entries(frontmatter || {})) {
    for (const wert of Array.isArray(v) ? v : [v]) {
      if (typeof wert !== 'string') continue;
      for (const m of wert.matchAll(WIKI)) {
        const { ziel, anker } = zerlegeZiel(m[2]);
        out.push({ ziel, anker, alias: m[3] ?? null, art: 'property', property: k, zeile: null });
      }
    }
  }
  return out;
}

/** Zerlegt eine Notiz vollständig. */
export function parse(text) {
  const { frontmatter, koerper, koerperZeile, fehler } = trenneFrontmatter(text);
  const fmTags = liste(frontmatter.tags ?? frontmatter.tag).map((t) => t.replace(/^#/, ''));
  const tags = [...new Set([...fmTags, ...findeTags(koerper)])];
  const aliase = liste(frontmatter.aliases ?? frontmatter.alias);
  const links = [...findeLinks(koerper, koerperZeile), ...propertyLinks(frontmatter)];
  return { frontmatter, koerper, tags, aliase, links, blockIds: findeBlockIds(koerper), fehler };
}

/** Ersetzt Wikilinks auf `alt` durch `neu` (beim Umbenennen), außerhalb von Code. */
export function ersetzeLinkZiel(text, alt, neu) {
  const altK = zielKlein(alt);
  const maske = maskiereCode(text);
  let out = '', pos = 0;
  for (const m of maske.matchAll(WIKI)) {
    const { ziel, anker } = zerlegeZiel(m[2]);
    const k = zielKlein(ziel);
    const passt = k === altK || k === altK.split('/').pop();
    if (!passt) continue;
    out += text.slice(pos, m.index) + `${m[1]}[[${neu}${anker ? '#' + anker : ''}${m[3] != null ? '|' + m[3] : ''}]]`;
    pos = m.index + m[0].length;
  }
  return out + text.slice(pos);
}
