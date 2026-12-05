// Setzt die importfreien Module per Textersetzung in oberflaeche.html ein.
// „export“ am Zeilenanfang wird entfernt, „</script“ maskiert. Deshalb: eingesetzte Module ohne Imports.
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_VERSION } from '../konfiguration.js';

const HIER = dirname(fileURLToPath(import.meta.url));
export const PLATZHALTER = {
  '/*__GRAPH_LOGIK__*/': 'graph-logik.js',
  '/*__PALETTE_LOGIK__*/': 'palette-logik.js',
  '/*__MARKDOWN_ANSICHT__*/': 'markdown-ansicht.js',
  '/*__TAFEL_LOGIK__*/': 'tafel-logik.js',
  '/*__UNIVERSUM_LOGIK__*/': 'universum-logik.js',
  '/*__UNIVERSUM_GL__*/': 'universum-gl.js',
  '/*__ORGANISATION_UI__*/': 'oberflaeche-organisation.js',
  '/*__GEDAECHTNIS_UI__*/': 'oberflaeche-gedaechtnis.js',
  '/*__PFLEGE_UI__*/': 'oberflaeche-pflege.js',
  '/*__ERWEITERUNG_UI__*/': 'oberflaeche-erweiterung.js',
  '/*__EDITOR__*/': 'editor-bundle.js',
};

export function modulEinsetzbar(text) {
  return text
    .replace(/^export\s+(default\s+)?(?=(async\s+)?(function|class|const|let|var)\b)/gm, '')
    .replace(/^export\s*\{[^}]*\};?\s*$/gm, '')
    .replace(/<\/script/gi, '<\\/script');
}

let zwischenspeicher = null;

function stempel() {
  return ['oberflaeche.html', ...Object.values(PLATZHALTER)].map((d) => { const p = join(HIER, d); return existsSync(p) ? statSync(p).mtimeMs : 0; }).join('|');
}

export function baueOberflaeche({ schluessel }) {
  const s = stempel();
  if (!zwischenspeicher || zwischenspeicher.stempel !== s) {
    let html = readFileSync(join(HIER, 'oberflaeche.html'), 'utf8');
    for (const [platz, datei] of Object.entries(PLATZHALTER)) {
      const p = join(HIER, datei);
      const inhalt = existsSync(p) ? modulEinsetzbar(readFileSync(p, 'utf8')) : `/* ${datei} fehlt */`;
      html = html.split(platz).join(inhalt);
    }
    zwischenspeicher = { stempel: s, html: html.split('__MYZEL_VERSION__').join(APP_VERSION) };
  }
  return zwischenspeicher.html.split('__MYZEL_SCHLUESSEL__').join(schluessel);
}
