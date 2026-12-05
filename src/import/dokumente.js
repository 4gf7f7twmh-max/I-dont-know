// Dokumente (PDF/MD/TXT/Webseite) als Notiz in Quellen/ mit typ: quelle; das Original (PDF/TXT) als Anhang.
import { readFileSync } from 'node:fs';
import { basename, extname } from 'node:path';

export const QUELLEN_ORDNER = 'Quellen';
export const MAX_ZEICHEN = 500_000;

export async function pdfText(puffer) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const aufgabe = pdfjs.getDocument({ data: new Uint8Array(puffer), useSystemFonts: true, isEvalSupported: false, disableFontFace: true, verbosity: 0 });
  const doc = await aufgabe.promise;
  const seiten = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const s = await doc.getPage(i);
    const t = await s.getTextContent();
    let zeile = '', text = '';
    for (const it of t.items) {
      zeile += it.str;
      if (it.hasEOL) { text += `${zeile}\n`; zeile = ''; }
    }
    seiten.push((text + zeile).trim());
  }
  const info = await doc.getMetadata().catch(() => null);
  const anzahl = doc.numPages;
  await (doc.destroy?.() ?? aufgabe.destroy());
  return { text: seiten.filter(Boolean).join('\n\n'), seiten: anzahl, titel: info?.info?.Title || null };
}

export function htmlZuText(html) {
  const titel = (/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] || '').replace(/\s+/g, ' ').trim();
  let h = String(html).replace(/<(script|style|noscript|svg|nav|footer|header)[\s\S]*?<\/\1>/gi, '');
  const haupt = /<(article|main)[^>]*>([\s\S]*?)<\/\1>/i.exec(h);
  if (haupt) h = haupt[2];
  h = h.replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, n, t) => `\n\n${'#'.repeat(Number(n))} ${t.replace(/<[^>]+>/g, '').trim()}\n\n`)
    .replace(/<li[^>]*>/gi, '\n- ').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|section|ul|ol|table|tr)>/gi, '\n\n')
    .replace(/<a [^>]*href="(https?:[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_, u, t) => `[${t.replace(/<[^>]+>/g, '').trim()}](${u})`)
    .replace(/<[^>]+>/g, '');
  const text = h.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .split('\n').map((z) => z.replace(/[ \t]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return { titel, text };
}

/**
 * Importiert eine Datei (Pfad oder { name, puffer }) oder eine URL.
 * Rückgabe: die angelegte Notiz plus anhang.
 */
export async function dokumentImportieren({ notizen, anhaenge }, quelle, { ordner = QUELLEN_ORDNER, titel, projekt, fetch: holen = globalThis.fetch } = {}) {
  let name, puffer, url = null;
  if (typeof quelle === 'string' && /^https?:\/\//i.test(quelle)) {
    url = quelle;
    const r = await holen(url, { headers: { 'user-agent': 'Myzel' }, redirect: 'follow' });
    if (!r.ok) throw new Error(`Webseite nicht erreichbar (${r.status})`);
    const typ = r.headers.get('content-type') || '';
    puffer = Buffer.from(await r.arrayBuffer());
    name = basename(new URL(url).pathname) || new URL(url).hostname;
    if (typ.includes('pdf') && !name.toLowerCase().endsWith('.pdf')) name += '.pdf';
    else if (!typ.includes('pdf') && !/\.(txt|md)$/i.test(name)) name = `${name}.html`;
  } else if (typeof quelle === 'string') {
    name = basename(quelle); puffer = readFileSync(quelle);
  } else { name = quelle.name; puffer = Buffer.from(quelle.puffer); }
  const ext = extname(name).toLowerCase();
  let text, vorschlag = basename(name, ext), seiten = null;
  if (ext === '.pdf') {
    const p = await pdfText(puffer);
    text = p.text; seiten = p.seiten; if (p.titel) vorschlag = p.titel;
  } else if (ext === '.md' || ext === '.markdown' || ext === '.txt') {
    text = puffer.toString('utf8').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
  } else if (ext === '.html' || ext === '.htm') {
    const h = htmlZuText(puffer.toString('utf8'));
    text = h.text; if (h.titel) vorschlag = h.titel;
  } else throw new Error(`Dateityp ${ext || '(ohne)'} wird nicht unterstützt (PDF, MD, TXT oder Webseite)`);
  if (!text?.trim()) throw new Error('Im Dokument wurde kein Text gefunden');
  let anhang = null;
  if (anhaenge && (ext === '.pdf' || ext === '.txt')) anhang = anhaenge.speichern(name, puffer);
  const frontmatter = { typ: 'quelle', quelle: url || name, importiert: new Date().toISOString().slice(0, 10) };
  if (seiten) frontmatter.seiten = seiten;
  if (projekt) frontmatter.projekt = projekt;
  const koerper = `${anhang ? `${anhang.link}\n\n` : ''}${text.slice(0, MAX_ZEICHEN).trim()}\n`;
  const n = notizen.anlegen({ titel: (titel || vorschlag).replace(/[\\/:*?"<>|#^\[\]]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120), ordner, koerper, frontmatter, herkunft: 'import', quelle: 'import', grund: `Import ${url || name}`, projekt });
  return { ...n, anhang };
}
