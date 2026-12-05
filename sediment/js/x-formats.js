/* Erweiterungen 21: Import von Org-mode, reStructuredText, AsciiDoc, LaTeX, Textile, MediaWiki, RTF, BibTeX und RIS;
   Zitate [@schlüssel] mit Literaturverzeichnis, BibTeX-Export, Export als LaTeX und Org, KI-Anbindung. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const base = (n) => n.replace(/^.*[\\/]/, '').replace(/\.\w+$/, '');
  /** Inline-Code vor dem Umschreiben schützen. */
  function guard(s, rx, fn) { const keep = []; s = s.replace(rx, (...m) => { keep.push(fn(...m)); return `\u0000${keep.length - 1}\u0000`; }); return { s, back: (t) => t.replace(/\u0000(\d+)\u0000/g, (m, i) => keep[+i]) }; }
  const mdTable = (rows) => rows.length ? [`| ${rows[0].join(' | ')} |`, `| ${rows[0].map(() => '---').join(' | ')} |`, ...rows.slice(1).map(r => `| ${r.join(' | ')} |`)].join('\n') : '';
  const tidy = (t) => t.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
  /** Leerzeilen vor und nach Überschriften, Codeblöcken, Tabellen und zwischen Aufzählung und nummerierter Liste. */
  const blocks = (md) => { const L = md.split('\n'), o = []; let code = false; L.forEach((l, k) => { const prev = o[o.length - 1]; const isList = (x) => /^\s*(-|\d+\.) /.test(x || ''); if (/^```/.test(l)) { if (!code && prev && prev.trim()) o.push(''); o.push(l); code = !code; if (!code && L[k + 1] && L[k + 1].trim()) o.push(''); return; } if (code) { o.push(l); return; } if (prev && prev.trim() && ((/^#{1,6}\s/.test(l)) || (/^\|/.test(l) && !/^\|/.test(prev)) || (/^>/.test(l) && !/^>/.test(prev)) || (isList(l) && !isList(prev)) || (/^\d+\. /.test(l) && /^- /.test(prev)) || (!isList(l) && !/^\s/.test(l) && isList(prev) && l.trim()) || (/^#{1,6}\s/.test(prev)) || (!/^\|/.test(l) && /^\|/.test(prev)) || (!/^>/.test(l) && /^>/.test(prev)))) o.push(''); o.push(l); }); return o.join('\n'); };
  const withTitle = (title, body) => /^#\s/.test(body) ? body : `# ${title}\n\n${body}`;

  // ---------- Org-mode ----------
  S.fromOrg = (text, name = 'Org') => {
    let title = (text.match(/^#\+title:\s*(.+)$/im) || [])[1] || base(name); const out = []; let mode = null, tbl = null;
    const inl = (l) => { const g = guard(l, /=([^=\s][^=]*?)=|~([^~\s][^~]*?)~/g, (m, a, b) => '`' + (a || b) + '`'); return g.back(g.s.replace(/\[\[([^\]]+)\]\[([^\]]+)\]\]/g, (m, u, t) => /^https?:/.test(u) ? `[${t}](${u})` : `[[${t}]]`).replace(/\[\[(https?:[^\]]+)\]\]/g, '$1').replace(/\[\[([^\]]+)\]\]/g, '[[$1]]').replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s.,;:!?)]|$)/g, '$1**$2**').replace(/(^|[\s(])\/([^/\s][^/]*?)\/(?=[\s.,;:!?)]|$)/g, '$1*$2*').replace(/(^|[\s(])\+([^+\s][^+]*?)\+(?=[\s.,;:!?)]|$)/g, '$1~~$2~~')); };
    const flush = () => { if (tbl) { out.push(mdTable(tbl)); tbl = null; } };
    text.split(/\r?\n/).forEach(l => {
      if (mode === 'drawer') { if (/^\s*:END:\s*$/i.test(l)) mode = null; return; }
      if (mode === 'code') { if (/^\s*#\+end_(src|example)/i.test(l)) { out.push('```'); mode = null; } else out.push(l); return; }
      if (/^\s*:(PROPERTIES|LOGBOOK):\s*$/i.test(l)) { mode = 'drawer'; return; }
      if (/^\s*#\+begin_(src|example)/i.test(l)) { flush(); out.push('```'); mode = 'code'; return; }
      if (/^\s*#\+begin_quote/i.test(l)) { flush(); mode = 'quote'; return; }
      if (/^\s*#\+end_quote/i.test(l)) { mode = null; return; }
      if (/^\s*#\+/.test(l) || /^\s*#\s/.test(l)) return;
      const sch = l.match(/^\s*(SCHEDULED|DEADLINE):\s*<(\d{4}-\d\d-\d\d)[^>]*>/); if (sch) { for (let i = out.length - 1; i >= 0; i--) if (/^\s*- \[ \]/.test(out[i])) { out[i] += ` @${sch[2]}`; break; } return; }
      if (/^\s*\|/.test(l)) { if (/^\s*\|[-+]+\|?\s*$/.test(l)) return; (tbl = tbl || []).push(l.trim().replace(/^\||\|$/g, '').split('|').map(c => inl(c.trim()))); return; }
      flush();
      const h = l.match(/^(\*+)\s+(?:(TODO|DONE|NEXT|WAITING)\s+)?(?:\[#([ABC])\]\s+)?(.*?)(\s+:[\w:@]+:)?\s*$/);
      if (h) { const tags = h[5] ? ' ' + h[5].trim().split(':').filter(Boolean).map(t => '#' + t.toLowerCase()).join(' ') : ''; const pr = h[3] ? ' ' + '!'.repeat(4 - 'ABC'.indexOf(h[3]) - 1) : ''; if (h[2]) out.push(`${'  '.repeat(Math.max(0, h[1].length - 2))}- [${h[2] === 'DONE' ? 'x' : ' '}] ${inl(h[4])}${pr}${tags}`); else out.push(`${'#'.repeat(Math.min(6, h[1].length + 1))} ${inl(h[4])}${tags}`); return; }
      if (mode === 'quote') { out.push(l.trim() ? '> ' + inl(l.trim()) : ''); return; }
      out.push(inl(l.replace(/^(\s*)\+\s/, '$1- ').replace(/^(\s*)(\d+)\)\s/, '$1$2. ')));
    });
    flush(); return withTitle(title, tidy(blocks(out.join('\n'))));
  };

  // ---------- reStructuredText ----------
  S.fromRst = (text, name = 'RST') => {
    const L = text.split(/\r?\n/), out = [], levels = []; let title = null, i = 0;
    const inl = (l) => { const g = guard(l, /``([^`]+)``/g, (m, a) => '`' + a + '`'); return g.back(g.s.replace(/`([^`<]+?)\s*<(https?:[^>]+)>`__?/g, '[$1]($2)').replace(/:\w+:`([^`]+)`/g, '$1')); };
    const isAdorn = (s) => /^([=\-~^"'`#*+])\1{2,}\s*$/.test(s);
    while (i < L.length) {
      const l = L[i];
      if (isAdorn(l) && i + 2 < L.length && L[i + 1].trim() && isAdorn(L[i + 2]) && L[i + 2][0] === l[0]) { const key = 'o' + l[0], t = L[i + 1].trim(); if (!title && !levels.length) title = t; else { if (!levels.includes(key)) levels.push(key); out.push('#'.repeat(Math.min(6, levels.indexOf(key) + 2)) + ' ' + inl(t)); } i += 3; continue; }
      if (l.trim() && i + 1 < L.length && isAdorn(L[i + 1]) && L[i + 1].trim().length >= l.trim().length && !/^\s/.test(l)) { if (/^=+\s+=+/.test(L[i + 1])) { /* einfache Tabelle */ } else { const key = 'u' + L[i + 1][0]; if (!levels.includes(key)) levels.push(key); if (!title && levels.length === 1 && !out.some(x => x.trim())) { title = l.trim(); levels.length = 0; } else out.push('#'.repeat(Math.min(6, levels.indexOf(key) + 2)) + ' ' + inl(l.trim())); i += 2; continue; } }
      if (/^=+(\s+=+)+\s*$/.test(l)) { const rows = []; let j = i + 1; const cols = [...l.matchAll(/=+/g)].map(m => [m.index, m.index + m[0].length]); for (; j < L.length; j++) { if (/^=+(\s+=+)+\s*$/.test(L[j])) { if (j + 1 < L.length && L[j + 1].trim() && !/^=+(\s+=+)+\s*$/.test(L[j + 1])) continue; break; } if (!L[j].trim()) continue; rows.push(cols.map(([a], k) => L[j].slice(a, k + 1 < cols.length ? cols[k + 1][0] : undefined).trim()).map(inl)); } out.push(mdTable(rows)); i = j + 1; continue; }
      if (/::\s*$/.test(l) && !/^\.\.\s/.test(l)) { const pre = l.replace(/::\s*$/, l.trim() === '::' ? '' : ':'); if (pre.trim()) out.push(inl(pre)); let j = i + 1; while (j < L.length && !L[j].trim()) j++; const code = []; while (j < L.length && (/^\s+/.test(L[j]) || !L[j].trim())) { code.push(L[j].replace(/^ {3}/, '')); j++; } while (code.length && !code[code.length - 1].trim()) code.pop(); out.push('```', ...code, '```'); i = j; continue; }
      if (/^\.\.\s*$/.test(l)) { let j = i + 1; while (j < L.length && !L[j].trim()) j++; while (j < L.length && /^\s+\S/.test(L[j])) { out.push('> ' + inl(L[j].trim())); j++; } i = j; continue; }
      if (/^\.\.\s+(\w+::|_|\[)/.test(l)) { i++; while (i < L.length && /^\s+/.test(L[i])) i++; continue; }
      if (/^\s{3,}\S/.test(l) && out.length && !/^\s*([-*+]|\d+\.)\s/.test(l)) { out.push(/^\s*([-*+])\s+/.test(l) ? l : inl(l.replace(/^\s{3}(\s*)([-*+])\s+/, '$1  - ').replace(/^(\s*)-\s{2,}/, '$1- '))); i++; continue; }
      out.push(inl(l.replace(/^(\s*)([-*+])\s{2,}/, '$1$2 ').replace(/^ {3}(\s*)- /, '  $1- '))); i++;
    }
    return withTitle(title || base(name), tidy(out.join('\n').replace(/^(- .*)\n\n(?=\s+- )/gm, '$1\n').replace(/^(\s+- .*)\n\n(?=- )/gm, '$1\n')));
  };

  // ---------- AsciiDoc ----------
  S.fromAdoc = (text, name = 'AsciiDoc') => {
    const out = []; let title = null, mode = null, tbl = null, hdr = false;
    const inl = (l) => { const g = guard(l, /`([^`]+)`/g, (m, a) => '`' + a + '`'); return g.back(g.s.replace(/(https?:\/\/[^\s[]+)\[([^\]]*)\]/g, (m, u, t) => t ? `[${t}](${u})` : u).replace(/<<([^,>]+)(?:,([^>]+))?>>/g, (m, a, b) => `[[${b || a}]]`).replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s.,;:!?)]|$)/g, '$1**$2**').replace(/(^|[\s(])_([^_\s][^_]*?)_(?=[\s.,;:!?)]|$)/g, '$1*$2*').replace(/#([^#\s][^#]*?)#/g, '==$1==')); };
    text.split(/\r?\n/).forEach(l => {
      if (mode === 'code') { if (/^(\.{4,}|-{4,})\s*$/.test(l)) { out.push('```'); mode = null; } else out.push(l); return; }
      if (mode === 'table') { if (/^\|===\s*$/.test(l)) { out.push(mdTable(tbl)); tbl = null; mode = null; return; } if (!l.trim()) return; const cells = l.split('|').slice(1).map(c => inl(c.trim())); if (cells.length) { if (tbl.length && tbl[tbl.length - 1].length < tbl[0].length) tbl[tbl.length - 1].push(...cells); else tbl.push(cells); } return; }
      if (/^(\.{4,}|-{4,})\s*$/.test(l)) { out.push('```'); mode = 'code'; return; }
      if (/^_{4,}\s*$/.test(l)) { mode = mode === 'quote' ? null : 'quote'; return; }
      if (/^\|===\s*$/.test(l)) { mode = 'table'; tbl = []; return; }
      if (/^\[.*\]\s*$/.test(l) || /^:[\w-]+:/.test(l) || /^\/\//.test(l)) { hdr = /options="?header/.test(l) || hdr; return; }
      const h = l.match(/^(=+)\s+(.+)$/); if (h) { if (h[1].length === 1 && !title) { title = h[2].trim(); return; } out.push('#'.repeat(Math.min(6, h[1].length)) + ' ' + inl(h[2])); return; }
      const ul = l.match(/^(\*+)\s+(.*)$/); if (ul) { out.push('  '.repeat(ul[1].length - 1) + '- ' + inl(ul[2].replace(/^\[([ x*])\]\s*/, (m, c) => `[${c === ' ' ? ' ' : 'x'}] `))); return; }
      const ol = l.match(/^(\.+)\s+(.*)$/); if (ol) { out.push('  '.repeat(ol[1].length - 1) + '1. ' + inl(ol[2])); return; }
      if (mode === 'quote') { out.push(l.trim() ? '> ' + inl(l) : ''); return; }
      out.push(inl(l));
    });
    let md = out.join('\n'); md = md.replace(/^((?:\s*)1\. .*(?:\n\s*1\. .*)+)/gm, blk => { let n = 0; return blk.split('\n').map(x => /^1\. /.test(x) ? x.replace(/^1\./, `${++n}.`) : x).join('\n'); });
    return withTitle(title || base(name), tidy(md));
  };

  // ---------- LaTeX ----------
  S.fromLatex = (text, name = 'LaTeX') => {
    let t = text.replace(/(^|[^\\])%.*$/gm, '$1'); const title = ((t.match(/\\title\{([^}]*)\}/) || [])[1] || base(name)).trim();
    const doc = t.match(/\\begin\{document\}([\s\S]*?)\\end\{document\}/); t = doc ? doc[1] : t;
    const code = []; t = t.replace(/\\begin\{(verbatim|lstlisting|minted)\}(?:\{[^}]*\})?([\s\S]*?)\\end\{\1\}/g, (m, k, c) => { code.push(c.replace(/^\n|\n$/g, '')); return `\n\u0001${code.length - 1}\u0001\n`; });
    t = t.replace(/\\begin\{(longtable|tabular)\*?\}(?:\[[^\]]*\])?\{(?:[^{}]|\{[^{}]*\})*\}([\s\S]*?)\\end\{\1\*?\}/g, (m, k, body) => { const rows = body.replace(/\\(toprule|midrule|bottomrule|hline|endhead|endfirsthead|endfoot|endlastfoot|noalign\{\})/g, '').split(/\\\\/).map(r => r.trim()).filter(Boolean).map(r => r.split(/(?<!\\)&/).map(c => c.trim())); return '\n' + mdTable(rows) + '\n'; });
    t = t.replace(/\\hypertarget\{[^}]*\}\{%?\s*([\s\S]*?\\label\{[^}]*\})\}/g, '$1').replace(/\\label\{[^}]*\}/g, '').replace(/\\(maketitle|tightlist|centering|noindent|tableofcontents|newpage|clearpage)\b/g, '').replace(/\\def\\\w+\{[^{}]*(\{[^}]*\}[^{}]*)*\}/g, '');
    t = t.replace(/\\(chapter|section|subsection|subsubsection|paragraph)\*?\{([^}]*)\}/g, (m, k, x) => '\n' + '#'.repeat({ chapter: 2, section: 2, subsection: 3, subsubsection: 4, paragraph: 5 }[k]) + ' ' + x + '\n');
    t = t.replace(/\\begin\{quote\}([\s\S]*?)\\end\{quote\}/g, (m, q) => '\n' + q.trim().split('\n').map(x => '> ' + x.trim()).join('\n') + '\n');
    const lists = (s) => { let depth = -1; const kinds = []; return s.split('\n').map(l => { const b = l.match(/\\begin\{(itemize|enumerate)\}/); if (b) { depth++; kinds.push(b[1]); return ''; } if (/\\end\{(itemize|enumerate)\}/.test(l)) { depth--; kinds.pop(); return ''; } if (depth >= 0 && /^\s*\\item\b/.test(l)) return '\u0002' + '  '.repeat(depth) + (kinds[depth] === 'enumerate' ? '1. ' : '- ') + l.replace(/^\s*\\item\s*(\[[^\]]*\])?\s*/, ''); if (depth >= 0 && l.trim()) return '\u0003' + l.trim(); return depth >= 0 ? '' : l; }).join('\n').replace(/\n\u0003/g, (m) => ' ').replace(/(\u0002[^\n]*?)\s*$/gm, '$1').replace(/\u0002([^\n]*?)(?:\n)+(?=\s*\u0003)/g, '\u0002$1 ').replace(/\u0003/g, ''); };
    t = lists(t).replace(/\u0002(\s*)(- |1\. )\s*\n\s*/g, '\u0002$1$2').replace(/(\u0002[^\n]*)\n\n(?=\u0002)/g, '$1\n').replace(/\u0002/g, '').replace(/^(- |\s+- )\s+/gm, (m) => m.replace(/\s+$/, ' '));
    let n = 0; t = t.split('\n').map(l => /^1\. /.test(l) ? l.replace(/^1\./, `${++n}.`) : (/^\s/.test(l) && /1\. /.test(l) ? l : (n = /^\s*$/.test(l) ? n : 0, l))).join('\n');
    for (let k = 0; k < 3; k++) t = t.replace(/\\textbf\{([^{}]*)\}/g, '**$1**').replace(/\\(emph|textit)\{([^{}]*)\}/g, '*$2*').replace(/\\texttt\{([^{}]*)\}/g, '`$1`').replace(/\\href\{([^}]*)\}\{([^{}]*)\}/g, '[$2]($1)').replace(/\\url\{([^}]*)\}/g, '$1').replace(/\\cite[tp]?\{([^}]*)\}/g, (m, k2) => k2.split(',').map(x => `[@${x.trim()}]`).join(' ')).replace(/\\footnote\{([^{}]*)\}/g, ' ($1)');
    t = t.replace(/\\([%&_#$])/g, '$1').replace(/\\(ldots|dots)\b/g, '…').replace(/~/g, ' ').replace(/``|''/g, '"').replace(/\\\\/g, '\n').replace(/\\[a-zA-Z]+\*?(\[[^\]]*\])?(\{[^}]*\})?/g, (m, o, a) => a ? a.slice(1, -1) : '').replace(/[{}]/g, '');
    t = t.replace(/\u0001(\d+)\u0001/g, (m, i) => '```\n' + code[+i] + '\n```').split('\n').map(l => /^\s{2,}(?![-\d])/.test(l) && !/^\s*(- |\d+\. )/.test(l) ? l.trim() : l).join('\n');
    t = t.replace(/^(\s*)(-|\d+\.) {2,}/gm, '$1$2 ').replace(/^((?:\s*)(?:-|\d+\.) .*)\n(?=(?!\s*(?:-|\d+\.) )\S)/gm, '$1\n\n').replace(/^((?!\s*(?:-|\d+\.) )\S.*)\n(?=\s*(?:-|\d+\.) )/gm, '$1\n\n');
    return withTitle(title, tidy(blocks(t)));
  };

  // ---------- Textile ----------
  S.fromTextile = (text, name = 'Textile') => {
    const out = [];
    const inl = (l) => { const g = guard(l, /@([^@\s][^@]*?)@/g, (m, a) => '`' + a + '`'); return g.back(g.s.replace(/"([^"]+)":(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g, '[$1]($2)').replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s.,;:!?)]|$)/g, '$1**$2**').replace(/(^|[\s(])_([^_\s][^_]*?)_(?=[\s.,;:!?)]|$)/g, '$1*$2*').replace(/(^|[\s(])-([^-\s][^-]*?)-(?=[\s.,;:!?)]|$)/g, '$1~~$2~~')); };
    let tbl = null; const flush = () => { if (tbl) { out.push(mdTable(tbl)); tbl = null; } };
    text.split(/\r?\n/).forEach(l => {
      if (/^\|.*\|\s*$/.test(l)) { (tbl = tbl || []).push(l.trim().replace(/^\||\|$/g, '').split('|').map(c => inl(c.replace(/^_\.\s*/, '').trim()))); return; } flush();
      let m = l.match(/^h([1-6])(?:\([^)]*\))?\.\s+(.*)$/); if (m) return out.push('#'.repeat(Math.min(6, +m[1] + 1)) + ' ' + inl(m[2]));
      m = l.match(/^bq\.\s+(.*)$/); if (m) return out.push('> ' + inl(m[1]));
      m = l.match(/^bc\.\s+(.*)$/); if (m) return out.push('```', m[1], '```');
      m = l.match(/^(\*+)\s+(.*)$/); if (m) return out.push('  '.repeat(m[1].length - 1) + '- ' + inl(m[2]));
      m = l.match(/^(#+)\s+(.*)$/); if (m) return out.push('  '.repeat(m[1].length - 1) + '1. ' + inl(m[2]));
      out.push(inl(l));
    }); flush();
    let n = 0; const md = out.join('\n').split('\n').map(l => /^1\. /.test(l) ? l.replace(/^1\./, `${++n}.`) : (/^\s*1\. /.test(l) ? l : (n = 0, l))).join('\n');
    return withTitle(base(name), tidy(md));
  };

  // ---------- MediaWiki ----------
  S.fromWiki = (text, name = 'Wiki') => {
    let t = text.replace(/<span id="[^"]*"><\/span>\n?/g, '').replace(/<pre>([\s\S]*?)<\/pre>/g, (m, c) => '```\n' + c.replace(/\n$/, '') + '\n```').replace(/<blockquote>([\s\S]*?)<\/blockquote>/g, (m, q) => q.trim().split('\n').map(x => '> ' + x).join('\n')).replace(/<code>([^<]*)<\/code>/g, '`$1`').replace(/<br\s*\/?>/g, '\n').replace(/<ref>([\s\S]*?)<\/ref>/g, ' ($1)');
    t = t.replace(/\{\|[^\n]*\n([\s\S]*?)\n\|\}/g, (m, body) => { const rows = []; let cur = null; body.split('\n').forEach(l => { if (/^\|-/.test(l)) { cur = []; rows.push(cur); return; } const c = l.match(/^[!|]\s*(.*)$/); if (c) { if (!cur) { cur = []; rows.push(cur); } cur.push(...c[1].split(/\s*(?:!!|\|\|)\s*/)); } }); return mdTable(rows.filter(r => r.length)); });
    const g = guard(t, /```[\s\S]*?```|`[^`]+`/g, (m) => m); t = g.s;
    t = t.replace(/^([*#]+)\s*(.*)$/gm, (m, b, x) => '  '.repeat(b.length - 1) + (b.endsWith('#') ? '1. ' : '- ') + x);
    t = t.replace(/^(=+)\s*(.+?)\s*\1\s*$/gm, (m, h, x) => '#'.repeat(Math.min(6, h.length + 1)) + ' ' + x).replace(/'''''(.+?)'''''/g, '***$1***').replace(/'''(.+?)'''/g, '**$1**').replace(/''(.+?)''/g, '*$1*').replace(/\[(https?:\/\/\S+)\s+([^\]]+)\]/g, '[$2]($1)').replace(/\[(https?:\/\/[^\s\]]+)\]/g, '$1').replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '[[$1]]');
    let n = 0; t = t.split('\n').map(l => /^1\. /.test(l) ? l.replace(/^1\./, `${++n}.`) : (/^\s+1\. /.test(l) ? l : (n = 0, l))).join('\n');
    return withTitle(base(name), tidy(blocks(g.back(t))));
  };

  // ---------- RTF ----------
  const CP1252 = { 0x80: '€', 0x82: '‚', 0x84: '„', 0x85: '…', 0x91: '‘', 0x92: '’', 0x93: '“', 0x94: '”', 0x96: '–', 0x97: '—' };
  /** RTF: Absätze, fett und kursiv, Links, Überschriften (Gliederungsebene oder Formatvorlage „Heading n“/„Überschrift n“),
      Titel, Zitate, vorformatierter Text, Aufzählungen und Tabellen. Bilder fallen weg. */
  S.fromRtf = (text, name = 'RTF') => {
    const styles = {}; const ss = text.indexOf('{\\stylesheet');
    if (ss >= 0) { let d = 0, j = ss; do { if (text[j] === '{') d++; else if (text[j] === '}') d--; j++; } while (j < text.length && d); text.slice(ss + 12, j - 1).replace(/\{(?:\\\*)?\\s(\d+)((?:[^{}]|\{[^{}]*\})*)\}/g, (m, n, body) => { styles[n] = body.replace(/\{[^{}]*\}/g, '').replace(/\\[a-z]+-?\d* ?/gi, '').replace(/;\s*$/, '').trim(); return m; }); }
    const info = (text.match(/\{\\info[\s\S]*?\{\\title\s+([^}]*)\}/) || [])[1];
    const mono = new Set(); (text.match(/\{\\fonttbl[\s\S]*?\}\s*\}/) || [''])[0].replace(/\{\\f(\d+)([^;{}]*(?:\{[^}]*\}[^;{}]*)*);/g, (m, n, b) => { if (/\\fmodern|Courier|Mono|Consolas|Menlo/i.test(b)) mono.add(String(n)); return m; });
    const st = [{ b: false, i: false, skip: false, link: null, f: '0' }], top = () => st[st.length - 1];
    let i = 0, uc = 1, pending = 0, chars = [], ps = {}, rows = [], row = [], blocks = [], lastLink = null, cellBuf = [];
    const emit = (c) => { if (top().skip) return; if (pending > 0) { pending--; return; } chars.push({ c, b: top().b, i: top().i, l: top().link, m: mono.has(top().f) }); };
    const runs = () => { const allMono = chars.filter(x => x.c.trim()).every(x => x.m); let out = '', k = 0; while (k < chars.length) { const s0 = chars[k]; let j = k; while (j < chars.length && chars[j].b === s0.b && chars[j].i === s0.i && chars[j].l === s0.l && chars[j].m === s0.m) j++; let t = chars.slice(k, j).map(x => x.c).join(''); const m = t.match(/^(\s*)([\s\S]*?)(\s*)$/); if (m[2]) { let x = m[2]; if (s0.m && !allMono) x = '`' + x + '`'; else if (s0.b && s0.i) x = `***${x}***`; else if (s0.b) x = `**${x}**`; else if (s0.i) x = `*${x}*`; if (s0.l) x = `[${x}](${s0.l})`; t = m[1] + x + m[3]; } out += t; k = j; } return out.replace(/\s+/g, ' ').trim(); };
    const plainText = () => chars.map(x => x.c).join('').trim();
    const endPar = () => {
      const sn = styles[ps.s] || '', hm = sn.match(/^(?:heading|überschrift)\s*(\d)$/i), lvl = ps.outline != null ? ps.outline + 1 : hm ? +hm[1] : null;
      if (ps.intbl) { const r = runs(); if (r) cellBuf.push(r); chars = []; return; }
      const isMono = chars.some(x => x.c.trim()) && chars.filter(x => x.c.trim()).every(x => x.m);
      const chars0 = plainText(); const t = lvl || /^(title|titel)$/i.test(sn) ? chars0 : runs(); chars = [];
      if (!t) return;
      if (/^(title|titel)$/i.test(sn)) blocks.push({ k: 'title', t }); else if (lvl) blocks.push({ k: 'h', t, lvl }); else if (/quot|zitat/i.test(sn)) blocks.push({ k: 'quote', t }); else if (/preformatted|code|quellcode/i.test(sn) || isMono) blocks.push({ k: 'code', t: chars0 }); else if (ps.ls != null || ps.bullet) blocks.push({ k: 'li', t, d: ps.ilvl != null ? ps.ilvl : Math.max(0, Math.round((ps.li || 360) / 360) - 1) }); else if (/^\d+[.)]\s/.test(t)) blocks.push({ k: 'ol', t: t.replace(/^(\d+)[.)]\s+/, '$1. '), d: Math.max(0, Math.round((ps.li || 360) / 360) - 1) }); else if ((ps.li || 0) >= 567 && (ps.fi || 0) >= 0) blocks.push({ k: 'quote', t }); else blocks.push({ k: 'p', t });
    };
    while (i < text.length) {
      const c = text[i];
      if (c === '{') { st.push({ ...top() }); i++; const nx = text.slice(i, i + 24); if (/^\\\*\\fldinst/.test(nx)) { let d = 1, j = i; while (j < text.length && d) { if (text[j] === '{') d++; else if (text[j] === '}') d--; j++; } const u = text.slice(i, j).match(/HYPERLINK\s+"([^"]+)"/); lastLink = u ? u[1] : null; i = j; st.pop(); continue; } if (/^\\\*/.test(nx) || /^\\(fonttbl|colortbl|stylesheet|info|pict|header[lrf]?|footer[lrf]?|listtable|listoverridetable|rsidtbl|generator|themedata|latentstyles|datastore|xmlnstbl|listtext|pntext|object|shp)\b/.test(nx)) top().skip = true; continue; }
      if (c === '}') { st.pop(); if (!st.length) break; i++; continue; }
      if (c === '\\') {
        const m = text.slice(i).match(/^\\([a-z]+)(-?\d+)? ?|^\\'([0-9a-f]{2})|^\\([^a-z])/i); if (!m) { i++; continue; } i += m[0].length;
        if (m[3]) { const code = parseInt(m[3], 16); emit(CP1252[code] || String.fromCharCode(code)); continue; }
        if (m[4]) { if (m[4] === '~') emit(' '); else if (m[4] === '_') emit('-'); else if (m[4] === '*') top().skip = true; else if (m[4] === '\n' || m[4] === '\r') { if (!top().skip) endPar(); } else if (m[4] !== '-') emit(m[4]); continue; }
        const w = m[1], n = m[2] != null ? +m[2] : null;
        if (top().skip) continue;
        if (w === 'par') { if (!top().skip) endPar(); } else if (w === 'line') emit('\n');
        else if (w === 'u') { if (!top().skip) { emit(String.fromCharCode(n < 0 ? n + 65536 : n)); pending = uc; } }
        else if (w === 'uc') uc = n; else if (w === 'tab') emit(' '); else if (w === 'b') top().b = n !== 0; else if (w === 'i') top().i = n !== 0; else if (w === 'plain') { top().b = false; top().i = false; }
        else if (w === 'fldrslt') top().link = lastLink;
        else if (w === 'pard') ps = {}; else if (w === 'f') top().f = String(n); else if (w === 'li') ps.li = n; else if (w === 'fi') ps.fi = n; else if (w === 's') ps.s = String(n); else if (w === 'outlinelevel') ps.outline = n; else if (w === 'ls') ps.ls = n; else if (w === 'ilvl') ps.ilvl = n; else if (w === 'intbl') ps.intbl = true; else if (w === 'bullet') { if (!chars.length) ps.bullet = true; else emit('•'); }
        else if (w === 'endash') { if (!chars.length && !top().skip) ps.bullet = true; else emit('–'); } else if (w === 'emdash') emit('—');
        else if (w === 'lquote') emit('‘'); else if (w === 'rquote') emit('’'); else if (w === 'ldblquote') emit('“'); else if (w === 'rdblquote') emit('”');
        else if (w === 'cell') { const r = runs(); if (r) cellBuf.push(r); row.push(cellBuf.join(' ')); cellBuf = []; chars = []; } else if (w === 'row') { if (row.length) rows.push(row); row = []; if (!/\\trowd/.test(text.slice(i, i + 300))) { blocks.push({ k: 'table', rows }); rows = []; } }
        continue;
      }
      if (c === '\r' || c === '\n') { i++; continue; }
      emit(c); i++;
    }
    if (chars.length) endPar(); if (rows.length) blocks.push({ k: 'table', rows });
    let title = info && info.trim(), out = [];
    blocks.forEach((b, j) => {
      if (b.k === 'title') { if (!title) title = b.t; else if (b.t !== title) out.push('## ' + b.t); return; }
      if (b.k === 'h') { if (!title && j === 0) { title = b.t; return; } if (b.t === title && !out.length) return; out.push('', '#'.repeat(Math.min(6, b.lvl + 1)) + ' ' + b.t, ''); return; }
      if (b.k === 'li') return out.push('  '.repeat(b.d) + '- ' + b.t.replace(/^[•·▪◦–-]\s*/, ''));
      if (b.k === 'ol') return out.push('  '.repeat(b.d) + b.t);
      if (b.k === 'quote') return out.push('', '> ' + b.t, '');
      if (b.k === 'code') { if (out[out.length - 1] === '```') { out.pop(); out.push(b.t, '```'); } else out.push('```', b.t, '```'); return; }
      if (b.k === 'table') return out.push('', mdTable(b.rows.map((r, j) => j ? r : r.map(c => c.replace(/^\*\*([^*]*)\*\*$/, '$1')))), '');
      if (!title && j === 0 && b.t.length < 100 && /^\*\*[^*]+\*\*$/.test(b.t)) { title = b.t.replace(/\*/g, ''); return; }
      out.push('', b.t, '');
    });
    return withTitle(title || base(name), tidy(out.join('\n').replace(/^(\s*(?:-|\d+\.) .*)\n\n(?=\s*(?:-|\d+\.) )/gm, '$1\n').replace(/^(\s*(?:-|\d+\.) .*)\n\n(?=\s*(?:-|\d+\.) )/gm, '$1\n').replace(/^(\s*- .*)\n(?=\d+\. )/gm, '$1\n\n').replace(/^> (.*)\n\n> /gm, '> $1\n> ')));
  };

  // ---------- BibTeX und RIS ----------
  const unbrace = (s) => s.replace(/\\["'`^~]\{?([a-zA-Z])\}?/g, (m, ch) => ({ '"a': 'ä', '"o': 'ö', '"u': 'ü', '"A': 'Ä', '"O': 'Ö', '"U': 'Ü' }[m.slice(1, 2) + ch] || ch)).replace(/\\ss\b\{?\}?/g, 'ß').replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
  S.parseBibtex = (text) => {
    const out = []; const rx = /@(\w+)\s*\{\s*([^,\s]+)\s*,/g; let m;
    while ((m = rx.exec(text))) {
      if (/^(comment|string|preamble)$/i.test(m[1])) continue; let i = rx.lastIndex, depth = 1; const st = i; while (i < text.length && depth) { if (text[i] === '{') depth++; else if (text[i] === '}') depth--; i++; } const body = text.slice(st, i - 1); rx.lastIndex = i;
      const f = {}; let j = 0; while (j < body.length) { const k = body.slice(j).match(/^\s*,?\s*([\w-]+)\s*=\s*/); if (!k) break; j += k[0].length; let v = ''; if (body[j] === '{') { let d = 0, s = j; do { if (body[j] === '{') d++; else if (body[j] === '}') d--; j++; } while (j < body.length && d); v = body.slice(s + 1, j - 1); } else if (body[j] === '"') { const e = body.indexOf('"', j + 1); v = body.slice(j + 1, e); j = e + 1; } else { const e = body.slice(j).search(/[,\n]/); v = body.slice(j, e < 0 ? undefined : j + e); j += e < 0 ? body.length : e; } f[k[1].toLowerCase()] = unbrace(v); }
      out.push({ typ: m[1].toLowerCase(), key: m[2], ...f });
    }
    return out;
  };
  S.parseRis = (text) => { const out = []; let cur = null; text.split(/\r?\n/).forEach(l => { const m = l.match(/^([A-Z][A-Z0-9])  - ?(.*)$/); if (!m) return; const [, k, v] = m; if (k === 'TY') { cur = { typ: v.trim().toLowerCase(), autoren: [] }; return; } if (!cur) return; if (k === 'ER') { out.push(cur); cur = null; return; } if (k === 'AU' || k === 'A1') cur.autoren.push(v.trim()); else if (k === 'TI' || k === 'T1') cur.title = v.trim(); else if (k === 'PY' || k === 'Y1' || k === 'DA') cur.year = cur.year || (v.match(/\d{4}/) || [])[0]; else if (k === 'JO' || k === 'JF' || k === 'T2') cur.journal = v.trim(); else if (k === 'PB') cur.publisher = v.trim(); else if (k === 'DO') cur.doi = v.trim(); else if (k === 'UR') cur.url = v.trim(); else if (k === 'VL') cur.volume = v.trim(); else if (k === 'SP') cur.pages = v.trim(); else if (k === 'EP') cur.pages = (cur.pages || '') + '–' + v.trim(); else if (k === 'AB') cur.abstract = v.trim(); else if (k === 'KW') (cur.kw = cur.kw || []).push(v.trim()); }); return out.map(r => ({ ...r, author: r.autoren.join(' and '), key: (r.key || ((r.autoren[0] || 'anon').split(',')[0].replace(/\W/g, '').toLowerCase() + (r.year || ''))), keywords: (r.kw || []).join(', ') })); };
  const lastNames = (a) => String(a || '').split(/\s+and\s+/).map(x => x.includes(',') ? x.split(',')[0].trim() : x.trim().split(/\s+/).pop()).filter(Boolean);
  const authorShort = (a) => { const l = lastNames(a); return l.length > 2 ? `${l[0]} u. a.` : l.join(' und ') || 'o. A.'; };
  /** Notiz zu einer Quelle; die Zeile „Schlüssel: @key“ macht sie zitierbar. */
  S.bibNote = (r) => { const lines = [`# ${r.title || r.key}`, '', `Autor: ${String(r.author || 'o. A.').split(/\s+and\s+/).join('; ')}`, r.year && `Jahr: ${r.year}`, r.journal && `Zeitschrift: ${r.journal}`, r.booktitle && `In: ${r.booktitle}`, r.publisher && `Verlag: ${r.publisher}`, r.volume && `Band: ${r.volume}`, r.pages && `Seiten: ${r.pages.replace(/--/g, '–')}`, r.doi && `DOI: ${r.doi}`, r.url && `URL: ${r.url}`, `Art: ${r.typ}`, `Schlüssel: @${r.key}`, r.abstract && `\n> ${r.abstract}`, '', '#literatur' + (r.keywords ? ' ' + r.keywords.split(/\s*[,;]\s*/).filter(Boolean).map(k => '#' + k.toLowerCase().replace(/\s+/g, '-')).join(' ') : '')]; return lines.filter(x => x != null && x !== '' || x === '').join('\n').replace(/\n{3,}/g, '\n\n'); };

  // ---------- Zitate und Literaturverzeichnis ----------
  const field = (t, k) => (t.match(new RegExp(`^${k}:\\s*(.+)$`, 'm')) || [])[1];
  S.bibIndex = () => { const m = new Map(); S.idx.active.forEach(e => { if (e.messages) return; const t = S.current(e), k = (t.match(/^Schlüssel:\s*@([\w:.-]+)\s*$/m) || [])[1]; if (k) m.set(k, { e, key: k, autor: (field(t, 'Autor') || '').replace(/;\s*/g, ' and '), jahr: field(t, 'Jahr'), titel: S.titleOf(e), zeitschrift: field(t, 'Zeitschrift'), verlag: field(t, 'Verlag'), seiten: field(t, 'Seiten'), doi: field(t, 'DOI'), url: field(t, 'URL'), art: field(t, 'Art'), band: field(t, 'Band'), in: field(t, 'In') }); }); return m; };
  S.citationsOf = (text) => [...new Set([...String(text).replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '').matchAll(/\[([^\]\n]*@[\w:.-]+[^\]\n]*)\]/g)].flatMap(m => [...m[1].matchAll(/@([\w:.-]*[\w])/g)].map(x => x[1])))];
  const initials = (f) => f.split(/[\s-]+/).filter(Boolean).map(x => x[0].toUpperCase() + '.').join(' ');
  const apaName = (n) => { n = n.trim(); if (n.includes(',')) { const [l, f] = n.split(/,\s*/); return f ? `${l}, ${initials(f)}` : l; } const p = n.split(/\s+/); return p.length > 1 ? `${p.pop()}, ${initials(p.join(' '))}` : n; };
  const apa = (b) => { const names = String(b.autor || '').split(/\s+and\s+/).filter(Boolean).map(apaName); const au = !names.length ? 'o. A.' : names.length === 1 ? names[0] : names.slice(0, -1).join(', ') + ' und ' + names[names.length - 1]; return `${au} (${b.jahr || 'o. J.'}). ${b.titel}.${b.zeitschrift ? ` ${b.zeitschrift}${b.band ? ', ' + b.band : ''}${b.seiten ? ', ' + b.seiten : ''}.` : b.in ? ` In: ${b.in}.` : ''}${b.verlag ? ` ${b.verlag}.` : ''}${b.doi ? ` https://doi.org/${b.doi.replace(/^https?:\/\/doi\.org\//, '')}` : ''}`; };
  S.bibliographyOf = (e) => { const ix = S.bibIndex(); return S.citationsOf(S.current(e)).map(k => ix.get(k) ? { key: k, text: apa(ix.get(k)), id: ix.get(k).e.id } : { key: k, fehlt: true }).sort((a, b) => (a.text || a.key).localeCompare(b.text || b.key, 'de')); };
  function citeRender(e, box) {
    const pr = box.querySelector('.prose'); if (!pr || e.messages || !/\[@[\w:.-]+/.test(S.current(e))) return; const ix = S.bibIndex(), { esc } = A();
    const walk = document.createTreeWalker(pr, NodeFilter.SHOW_TEXT), nodes = []; while (walk.nextNode()) if (/\[@[\w:.-]+/.test(walk.currentNode.nodeValue) && !walk.currentNode.parentElement.closest('code,pre')) nodes.push(walk.currentNode);
    nodes.forEach(n => { const span = document.createElement('span'); span.innerHTML = esc(n.nodeValue).replace(/\[((?:@[\w:.-]+(?:,\s*[^;\]@]*)?;?\s*)+)\]/g, (m, inner) => '(' + inner.split(/;\s*/).filter(Boolean).map(part => { const k = part.match(/@([\w:.-]+)(?:,\s*(.*))?/); if (!k) return part; const b = ix.get(k[1]); return b ? `<a class="cite" data-id="${b.e.id}" title="${esc(b.titel)}">${esc(authorShort(b.autor))} ${esc(b.jahr || 'o. J.')}${k[2] ? ', ' + esc(k[2].trim()) : ''}</a>` : `<span class="cite missing" title="Keine Quelle mit diesem Schlüssel">@${esc(k[1])}</span>`; }).join('; ') + ')'); n.replaceWith(...span.childNodes); });
    const bib = S.bibliographyOf(e); if (bib.length) pr.insertAdjacentHTML('beforeend', `<section class="biblio"><h4>Literatur</h4><ol>${bib.map(b => b.fehlt ? `<li class="muted">@${esc(b.key)}: keine Quellennotiz mit diesem Schlüssel</li>` : `<li><a class="rel" data-id="${b.id}">${esc(b.text)}</a></li>`).join('')}</ol><button class="link" data-act="bib-copy">Als Text kopieren</button> <button class="link" data-act="bib-export-entry">Als BibTeX</button></section>`);
  }
  const bibtexOf = (b) => { const typ = b.art && /^(article|book|inproceedings|incollection|misc|phdthesis|mastersthesis|techreport|online)$/.test(b.art) ? b.art : (b.zeitschrift ? 'article' : 'book'); const f = [['author', b.autor], ['title', b.titel], ['year', b.jahr], ['journal', b.zeitschrift], ['booktitle', b.in], ['publisher', b.verlag], ['volume', b.band], ['pages', b.seiten && b.seiten.replace(/–/g, '--')], ['doi', b.doi], ['url', b.url]].filter(x => x[1]); return `@${typ}{${b.key},\n${f.map(([k, v]) => `  ${k} = {${v}}`).join(',\n')}\n}`; };
  S.bibtexExport = (keys) => { const ix = S.bibIndex(); return [...(keys || ix.keys())].map(k => ix.get(k)).filter(Boolean).map(bibtexOf).join('\n\n') + '\n'; };
  S.actions['bib-copy'] = async (el) => { const e = S.idx.byId.get(A().ui.openId); if (!e) return; const t = S.bibliographyOf(e).filter(b => !b.fehlt).map(b => b.text).join('\n'); try { await navigator.clipboard.writeText(t); el.textContent = 'Kopiert'; } catch (_) { el.textContent = 'Nicht erlaubt'; } setTimeout(() => { el.textContent = 'Als Text kopieren'; }, 1500); };
  S.actions['bib-export-entry'] = () => { const e = S.idx.byId.get(A().ui.openId); if (!e) return; A().download(S.titleOf(e).replace(/[\\/:*?"<>|]/g, '_') + '.bib', S.bibtexExport(S.citationsOf(S.current(e))), 'application/x-bibtex'); };
  S.actions['bib-export'] = () => { const ix = S.bibIndex(); if (!ix.size) return alert('Keine Quellennotizen gefunden. Importiere eine .bib- oder .ris-Datei.'); A().download('literatur.bib', S.bibtexExport(), 'application/x-bibtex'); };

  // ---------- Export als LaTeX und Org ----------
  const texEsc = (s) => s.replace(/\\/g, '\\textbackslash{}').replace(/([%&_#$])/g, '\\$1').replace(/~/g, '\\textasciitilde{}').replace(/\^/g, '\\textasciicircum{}');
  const texInl = (s) => {
    const g = guard(s, /`([^`]+)`|\[((?:@[\w:.-]+(?:,\s*[^;\]@]*)?;?\s*)+)\]/g, (m, a, c) => { if (a != null) return `\\texttt{${texEsc(a)}}`; const parts = c.split(/;\s*/).filter(Boolean).map(x => x.match(/@([\w:.-]*\w)(?:,\s*(.*))?/)).filter(Boolean); const loc = parts.length === 1 && parts[0][2] ? `[${texEsc(parts[0][2].trim()).replace(/ /g, '~')}]` : ''; return `\\cite${loc}{${parts.map(x => x[1]).join(',')}}`; });
    let t = texEsc(g.s.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '\u0004$1\u0005$2\u0006'));
    t = t.replace(/\u0004([^\u0005]*)\u0005([^\u0006]*)\u0006/g, (m, a, u) => `\\href{${u.replace(/\\([&_])/g, '$1')}}{${a}}`).replace(/\*\*([^*]+)\*\*/g, '\\textbf{$1}').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1\\emph{$2}').replace(/~~([^~]+)~~/g, '\\sout{$1}').replace(/\[\[([^\]]+)\]\]/g, '\\emph{$1}').replace(/==([^=]+)==/g, '\\hl{$1}').replace(/"([^"]*)"/g, "``$1''");
    return g.back(t);
  };
  S.toLatex = (text) => {
    const L = String(text).split('\n'), title = (L[0].match(/^#\s+(.*)/) || [])[1], out = []; let list = [], code = false, tbl = null, quote = false;
    const closeLists = (d = 0) => { while (list.length > d) out.push('  '.repeat(list.length - 1) + `\\end{${list.pop()}}`); };
    const flushT = () => { if (!tbl) return; const n = tbl[0].length; out.push(`\\begin{tabular}{${'l'.repeat(n)}}`, '\\hline', tbl[0].map(texInl).join(' & ') + ' \\\\', '\\hline', ...tbl.slice(1).map(r => r.map(texInl).join(' & ') + ' \\\\'), '\\hline', '\\end{tabular}', ''); tbl = null; };
    (title ? L.slice(1) : L).forEach(l => {
      if (/^```/.test(l)) { closeLists(); out.push(code ? '\\end{verbatim}' : '\\begin{verbatim}'); code = !code; return; } if (code) { out.push(l); return; }
      if (/^\s*\|/.test(l)) { if (/^\s*\|(\s*:?-+:?\s*\|)+\s*$/.test(l)) return; (tbl = tbl || []).push(l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim())); return; } flushT();
      if (/^>\s?/.test(l)) { if (!quote) { closeLists(); out.push('\\begin{quote}'); quote = true; } out.push(texInl(l.replace(/^>\s?/, ''))); return; } if (quote) { out.push('\\end{quote}'); quote = false; }
      const h = l.match(/^(#{2,6})\s+(.*)/); if (h) { closeLists(); out.push(`\\${['section', 'subsection', 'subsubsection', 'paragraph', 'subparagraph'][h[1].length - 2]}{${texInl(h[2])}}`); return; }
      const li = l.match(/^(\s*)([-*]|\d+\.)\s+(?:\[([ xX])\]\s+)?(.*)$/); if (li) { const d = Math.floor(li[1].length / 2) + 1, kind = /\d/.test(li[2]) ? 'enumerate' : 'itemize'; closeLists(d); if (list.length === d && list[d - 1] !== kind) closeLists(d - 1); while (list.length < d) { out.push('  '.repeat(list.length) + `\\begin{${kind}}`); list.push(kind); } out.push('  '.repeat(d) + `\\item ${li[3] ? (li[3] === ' ' ? '$\\square$ ' : '$\\boxtimes$ ') : ''}${texInl(li[4])}`); return; }
      closeLists(); out.push(l.trim() ? texInl(l) : '');
    });
    flushT(); closeLists(); if (quote) out.push('\\end{quote}');
    return `\\documentclass[a4paper,11pt]{article}\n\\usepackage[ngerman]{babel}\n\\usepackage[T1]{fontenc}\n\\usepackage{amssymb,hyperref,ulem,soul}\n${title ? `\\title{${texInl(title)}}\n\\date{}\n` : ''}\\begin{document}\n${title ? '\\maketitle\n' : ''}\n${out.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n\n\\end{document}\n`;
  };
  S.toOrg = (text) => {
    const L = String(text).split('\n'), title = (L[0].match(/^#\s+(.*)/) || [])[1], out = []; let code = false;
    const inl = (s) => { const g = guard(s, /`([^`]+)`/g, (m, a) => `=${a}=`); return g.back(g.s.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '[[$2][$1]]').replace(/\*\*([^*]+)\*\*/g, '\u0001$1\u0001').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1/$2/').replace(/\u0001/g, '*').replace(/~~([^~]+)~~/g, '+$1+')); };
    (title ? L.slice(1) : L).forEach(l => {
      if (/^```/.test(l)) { out.push(code ? '#+end_src' : '#+begin_src'); code = !code; return; } if (code) { out.push(l); return; }
      const h = l.match(/^(#{2,6})\s+(.*)/); if (h) return out.push('*'.repeat(h[1].length - 1) + ' ' + inl(h[2]));
      const tk = l.match(/^(\s*)[-*]\s+\[([ xX])\]\s+(.*)$/); if (tk) { const due = tk[3].match(/@(\d{4}-\d\d-\d\d)/); out.push(`${tk[1]}- [${tk[2] === ' ' ? ' ' : 'X'}] ${inl(tk[3].replace(/\s*@\d{4}-\d\d-\d\d/, ''))}${due ? ` (fällig ${due[1]})` : ''}`); return; }
      if (/^\s*\|(\s*:?-+:?\s*\|)+\s*$/.test(l)) return out.push(l.replace(/:?-+:?/g, m => '-'.repeat(m.length)).replace(/\|(?=-)/g, '|').replace(/-\|-/g, '-+-'));
      if (/^>\s?/.test(l)) { if (!/^#\+begin_quote/.test(out[out.length - 1] || '') && !/^>/.test(L[L.indexOf(l) - 1] || '')) out.push('#+begin_quote'); out.push(inl(l.replace(/^>\s?/, ''))); return; }
      if (out.length && /^#\+begin_quote/.test(out.slice().reverse().find(x => /^#\+(begin|end)_quote/.test(x)) || '') && !/^>/.test(l)) out.push('#+end_quote');
      out.push(inl(l));
    });
    return `${title ? `#+title: ${title}\n` : ''}#+language: de\n\n${out.join('\n').replace(/^(#\+end_quote\n)+/gm, '#+end_quote\n').trim()}\n`;
  };
  const fileName = (e, ext) => S.titleOf(e).replace(/[\\/:*?"<>|]/g, '_').slice(0, 80) + ext;
  S.actions['entry-tex'] = () => { const e = S.idx.byId.get(A().ui.openId); if (e) A().download(fileName(e, '.tex'), S.toLatex(S.current(e)), 'application/x-tex'); };
  S.actions['entry-org'] = () => { const e = S.idx.byId.get(A().ui.openId); if (e) A().download(fileName(e, '.org'), S.toOrg(S.current(e)), 'text/plain'); };

  // ---------- Import einhängen ----------
  const KINDS = { org: ['Org-mode', S.fromOrg], rst: ['reStructuredText', S.fromRst], adoc: ['AsciiDoc', S.fromAdoc], asciidoc: ['AsciiDoc', S.fromAdoc], tex: ['LaTeX', S.fromLatex], textile: ['Textile', S.fromTextile], wiki: ['MediaWiki', S.fromWiki], mediawiki: ['MediaWiki', S.fromWiki], rtf: ['RTF', S.fromRtf] };
  const imp0 = S.importFiles;
  S.importFiles = async (files) => {
    const mine = [], rest = [];
    for (const f of files) { const n = f.webkitRelativePath || f.name, ext = (n.match(/\.(\w+)$/) || [])[1]; if (ext && (KINDS[ext.toLowerCase()] || /^(bib|ris)$/i.test(ext))) mine.push([f, ext.toLowerCase()]); else rest.push(f); }
    const log = rest.length ? await imp0(rest) : { added: 0, skipped: 0, updated: 0, kinds: {}, errors: [] };
    if (!mine.length) return log;
    const keys = new Set(S.db.entries.map(e => e.file).filter(Boolean)), fresh = [], bibKeys = new Set(S.bibIndex().keys());
    const add = (text, created, key, kind) => { if (!text || !text.trim()) return; if (keys.has(key)) { log.skipped++; return; } keys.add(key); fresh.push(S.makeEntry({ text: text.trim(), created: created || Date.now(), source: 'datei', file: key })); log.added++; log.kinds[kind] = (log.kinds[kind] || 0) + 1; };
    for (const [f, ext] of mine) {
      const n = f.webkitRelativePath || f.name, k0 = `${n}|${f.size}|${f.lastModified}`;
      try {
        const t = await f.text();
        if (ext === 'bib' || ext === 'ris') { const rs = ext === 'bib' ? S.parseBibtex(t) : S.parseRis(t); if (!rs.length) throw new Error('keine Einträge gefunden'); rs.forEach(r => { if (bibKeys.has(r.key)) { log.skipped++; return; } bibKeys.add(r.key); add(S.bibNote(r), (r.year && +r.year > 1900 ? new Date(+r.year, 0, 1, 12) : new Date()).getTime(), `${n}|${r.key}`, ext === 'bib' ? 'BibTeX' : 'RIS'); }); continue; }
        const [kind, fn] = KINDS[ext]; add(fn(t, n), (S.dateFromName && S.dateFromName(n)) || f.lastModified, k0, kind);
      } catch (err) { log.errors.push(`${n}: ${err.message}`); }
    }
    if (fresh.length) S.mutate(`Import (${fresh.length})`, d => d.entries.push(...fresh));
    return log;
  };

  // ---------- Suchoperator, KI ----------
  const pq0 = S.parseQuery;
  S.parseQuery = (q) => { const tests = []; const rest = String(q || '').replace(/(^|\s)(-?)hat:(zitat|quelle)\b/gi, (m, pre, neg, k) => { const t = k.toLowerCase() === 'zitat' ? (e) => /\[@[\w:.-]+/.test(S.textOf(e)) : (e) => /^Schlüssel:\s*@/m.test(S.textOf(e)); tests.push(neg ? (e) => !t(e) : t); return pre || ' '; }); const r = pq0(rest); if (!tests.length) return r; const all = r.test ? [r.test, ...tests] : tests; return { text: r.text, test: (e) => all.every(f => f(e)) }; };
  const R = S.AI.run;
  R.literatur = (a) => { const ix = S.bibIndex(), q = String(a.suche || '').toLowerCase(); const l = [...ix.values()].filter(b => !q || [b.titel, b.autor, b.key, b.jahr].join(' ').toLowerCase().includes(q)); return { anzahl: l.length, quellen: l.slice(0, 80).map(b => ({ schluessel: b.key, zitat: `[@${b.key}]`, autor: authorShort(b.autor), jahr: b.jahr, titel: b.titel, id: b.e.id })), hinweis: ix.size ? undefined : 'Keine Quellennotizen. Eine .bib- oder .ris-Datei importieren.' }; };
  R.literaturverzeichnis = (a) => { const e = S.idx.byId.get(a.id || A().ui.openId); if (!e) return { fehler: 'Eintrag nicht gefunden' }; const b = S.bibliographyOf(e); return { titel: S.titleOf(e), quellen: b.filter(x => !x.fehlt).map(x => x.text), fehlende_schluessel: b.filter(x => x.fehlt).map(x => x.key), bibtex: S.bibtexExport(b.filter(x => !x.fehlt).map(x => x.key)) }; };
  S.AI.localExtra.push((t, low, ctx) => {
    if (/^literaturverzeichnis$/.test(low)) { const e = ctx && ctx.openId && S.idx.byId.get(ctx.openId); if (!e) return 'Öffne zuerst einen Eintrag mit Zitaten wie [@schlüssel].'; const b = S.bibliographyOf(e); return b.length ? b.map(x => x.fehlt ? `@${x.key}: keine Quellennotiz` : x.text).join('\n') : 'Der Eintrag zitiert keine Quelle. Schreib [@schlüssel] in den Text.'; }
    if (/^(als latex exportieren|latex)$/.test(low)) { if (!(ctx && ctx.openId)) return 'Öffne zuerst einen Eintrag.'; S.actions['entry-tex'](); return 'Die LaTeX-Datei wird heruntergeladen.'; }
    return null;
  });

  // ---------- Einbau ----------
  S.hooks.entryPanel.push((e, box) => { citeRender(e, box); const w = box.querySelector('[data-act="entry-docx"]'); if (w && !box.querySelector('[data-act="entry-tex"]')) w.insertAdjacentHTML('afterend', '<button class="link" data-act="entry-tex" title="Als LaTeX-Datei">LaTeX</button><button class="link" data-act="entry-org" title="Als Org-mode-Datei">Org</button>'); });
  S.hooks.ready.push(() => {
    const pf = $('#pickFiles'); if (pf) pf.accept += ',.org,.rst,.adoc,.asciidoc,.tex,.textile,.wiki,.mediawiki,.rtf,.bib,.ris';
    const ex = $('[data-act="export-json"]') || $('[data-act="folder-zip"]'); if (ex && !$('[data-act="bib-export"]')) ex.insertAdjacentHTML('afterend', ' <button data-act="bib-export" title="Alle Quellennotizen als BibTeX">Literatur als BibTeX</button>');
  });
})();
