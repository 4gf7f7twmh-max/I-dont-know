// Markdown → sicheres HTML für Lesemodus und Vorschau (ohne Imports, wird in die Oberfläche eingesetzt).
// Zuerst wird alles maskiert; erzeugt werden nur bekannte Elemente. Links mit javascript: werden verworfen.

export function maskiere(t) {
  return String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function sichereUrl(u) {
  const s = String(u || '').trim();
  if (/^(https?:|mailto:|#|\/)/i.test(s) || !/^[a-z][a-z0-9+.-]*:/i.test(s)) return s;
  return '#';
}

const BILD = /\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i;
const AUDIO = /\.(mp3|wav|m4a|ogg|flac)$/i;
const VIDEO = /\.(mp4|webm|mov)$/i;

/** Inline-Formatierung auf bereits maskiertem Text. */
function inline(text, o) {
  const code = [];
  let t = text.replace(/`([^`]+)`/g, (_, c) => { code.push(c); return `\u0000${code.length - 1}\u0000`; });
  // Einbettungen ![[Ziel|Breite]]
  t = t.replace(/!\[\[([^\]|#]+)(#[^\]|]*)?(?:\|([^\]]*))?\]\]/g, (_, ziel, anker, alias) => {
    const roh = ziel.trim();
    const url = o.anhangUrl ? o.anhangUrl(roh) : null;
    if (url && BILD.test(roh)) return `<img src="${maskiere(url)}" alt="${roh}"${/^\d+$/.test(alias || '') ? ` width="${alias}"` : ''} loading="lazy">`;
    if (url && AUDIO.test(roh)) return `<audio controls src="${maskiere(url)}"></audio>`;
    if (url && VIDEO.test(roh)) return `<video controls src="${maskiere(url)}"></video>`;
    if (url && /\.pdf$/i.test(roh)) return `<a class="anhang" href="${maskiere(url)}" target="_blank" rel="noopener">${roh}</a>`;
    return `<span class="einbettung" data-ziel="${roh}${anker || ''}">↪ ${alias || roh}${anker || ''}</span>`;
  });
  // Wikilinks [[Ziel#Anker|Alias]]
  t = t.replace(/\[\[([^\]|#]+)?(#[^\]|]*)?(?:\|([^\]]*))?\]\]/g, (_, ziel = '', anker = '', alias) => {
    const z = ziel.trim();
    const vorhanden = o.linkVorhanden ? o.linkVorhanden(z) : true;
    return `<a class="wikilink${vorhanden ? '' : ' platzhalter'}" data-ziel="${z}${anker}" href="#">${alias || (z + anker) || anker}</a>`;
  });
  t = t.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, url) => `<img src="${maskiere(sichereUrl(o.anhangUrl && !/^https?:/i.test(url) ? o.anhangUrl(decodeURIComponent(url)) || url : url))}" alt="${alt}" loading="lazy">`);
  t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, txt, url) => {
    const u = sichereUrl(url.replace(/&amp;/g, '&'));
    const extern = /^https?:/i.test(u);
    return `<a href="${maskiere(u)}"${extern ? ' target="_blank" rel="noopener noreferrer"' : ''}>${txt}</a>`;
  });
  t = t.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, (_, vor, url) => `${vor}<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`);
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/__([^_]+)__/g, '<strong>$1</strong>');
  t = t.replace(/(^|[^*\w])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>').replace(/(^|[^_\w])_([^_\s][^_]*)_(?!\w)/g, '$1<em>$2</em>');
  t = t.replace(/~~([^~]+)~~/g, '<del>$1</del>').replace(/==([^=]+)==/g, '<mark>$1</mark>');
  t = t.replace(/(^|\s)#([\p{L}\p{N}_][\p{L}\p{N}_/-]*)/gu, (_, vor, tag) => `${vor}<a class="tag" data-tag="${tag}" href="#">#${tag}</a>`);
  t = t.replace(/\s\^([\w-]+)$/, ' <span class="block-id">^$1</span>');
  return t.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${code[i]}</code>`);
}

/**
 * @param {string} text Markdown (Frontmatter wird übersprungen)
 * @param {{ anhangUrl?: (ziel) => string|null, linkVorhanden?: (ziel) => boolean }} o
 */
export function markdownZuHtml(text, o = {}) {
  let quelle = String(text ?? '').replace(/\r\n?/g, '\n');
  quelle = quelle.replace(/^---\n[\s\S]*?\n---\n?/, '');
  const zeilen = quelle.split('\n');
  const out = [];
  let i = 0;
  const absatz = [];
  const absatzEnde = () => { if (absatz.length) { out.push(`<p>${absatz.map((z) => inline(maskiere(z), o)).join('<br>')}</p>`); absatz.length = 0; } };
  while (i < zeilen.length) {
    const z = zeilen[i];
    const zaun = /^(\s*)(```|~~~)\s*([\w+-]*)/.exec(z);
    if (zaun) {
      absatzEnde();
      const ende = zaun[2];
      const sprache = zaun[3];
      const block = [];
      i++;
      while (i < zeilen.length && !zeilen[i].trim().startsWith(ende)) block.push(zeilen[i++]);
      i++;
      out.push(`<pre><code${sprache ? ` class="sprache-${maskiere(sprache)}"` : ''}>${maskiere(block.join('\n'))}</code></pre>`);
      continue;
    }
    if (/^\s*$/.test(z)) { absatzEnde(); i++; continue; }
    const h = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(z);
    if (h) {
      absatzEnde();
      const id = h[2].toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
      out.push(`<h${h[1].length} id="${maskiere(id)}">${inline(maskiere(h[2]), o)}</h${h[1].length}>`);
      i++; continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(z)) { absatzEnde(); out.push('<hr>'); i++; continue; }
    if (/^>/.test(z)) {
      absatzEnde();
      const block = [];
      while (i < zeilen.length && /^>/.test(zeilen[i])) block.push(zeilen[i++].replace(/^>\s?/, ''));
      const callout = /^\[!(\w+)\]([+-]?)\s*(.*)$/.exec(block[0] || '');
      if (callout) {
        const art = callout[1].toLowerCase();
        out.push(`<div class="callout callout-${maskiere(art)}"><div class="callout-titel">${inline(maskiere(callout[3] || callout[1]), o)}</div>${markdownZuHtml(block.slice(1).join('\n'), o)}</div>`);
      } else out.push(`<blockquote>${markdownZuHtml(block.join('\n'), o)}</blockquote>`);
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(z) && /^\s*\|?\s*:?-{2,}/.test(zeilen[i + 1] || '')) {
      absatzEnde();
      const zelle = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const kopf = zelle(z);
      const ausrichtung = zelle(zeilen[i + 1]).map((c) => (c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : ''));
      i += 2;
      const reihen = [];
      while (i < zeilen.length && /^\s*\|.*\|\s*$/.test(zeilen[i])) reihen.push(zelle(zeilen[i++]));
      const td = (tag, c, k) => `<${tag}${ausrichtung[k] ? ` style="text-align:${ausrichtung[k]}"` : ''}>${inline(maskiere(c), o)}</${tag}>`;
      out.push(`<table><thead><tr>${kopf.map((c, k) => td('th', c, k)).join('')}</tr></thead><tbody>${reihen.map((r) => `<tr>${r.map((c, k) => td('td', c, k)).join('')}</tr>`).join('')}</tbody></table>`);
      continue;
    }
    const li = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(z);
    if (li) {
      absatzEnde();
      const geordnet = /\d/.test(li[2]);
      const punkte = [];
      while (i < zeilen.length) {
        const m = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(zeilen[i]);
        if (!m) { if (/^\s{2,}\S/.test(zeilen[i]) && punkte.length) { punkte[punkte.length - 1].text += `\n${zeilen[i].trim()}`; i++; continue; } break; }
        punkte.push({ tiefe: Math.floor(m[1].replace(/\t/g, '    ').length / 2), text: m[3] });
        i++;
      }
      const baue = (liste, ab, tiefe) => {
        let html = `<${geordnet ? 'ol' : 'ul'}>`;
        let k = ab;
        while (k < liste.length && liste[k].tiefe >= tiefe) {
          if (liste[k].tiefe > tiefe) { const [inner, weiter] = baue(liste, k, liste[k].tiefe); html = html.replace(/<\/li>$/, `${inner}</li>`); k = weiter; continue; }
          const aufgabe = /^\[([ xX])\]\s+(.*)$/s.exec(liste[k].text);
          html += aufgabe
            ? `<li class="aufgabe${aufgabe[1] !== ' ' ? ' erledigt' : ''}"><input type="checkbox" disabled${aufgabe[1] !== ' ' ? ' checked' : ''}> ${inline(maskiere(aufgabe[2]), o).replace(/\n/g, '<br>')}</li>`
            : `<li>${inline(maskiere(liste[k].text), o).replace(/\n/g, '<br>')}</li>`;
          k++;
        }
        return [`${html}</${geordnet ? 'ol' : 'ul'}>`, k];
      };
      out.push(baue(punkte, 0, punkte[0].tiefe)[0]);
      continue;
    }
    absatz.push(z);
    i++;
  }
  absatzEnde();
  return out.join('\n');
}

/** Gliederung (Überschriften) für die Seitenleiste. */
export function gliederung(text) {
  const out = [];
  let imCode = false;
  for (const z of String(text || '').split('\n')) {
    if (/^\s*(```|~~~)/.test(z)) imCode = !imCode;
    const h = !imCode && /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(z);
    if (h) out.push({ ebene: h[1].length, text: h[2], id: h[2].toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') });
  }
  return out;
}
