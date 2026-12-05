/* Erweiterungen 17: Import von Word, ODT, EPUB, Google Tasks, Todoist, Trello, Instapaper, Raindrop, Letterboxd,
   Kindle-Notizbuch und Markdown mit Frontmatter; Export als Word, Lernkarten und Tafel als CSV, Klartext;
   im Eintrag: Abschnitte einklappen, Lesefortschritt, Bilder vergrößern, Zurück und Vor. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const xml = (t) => new DOMParser().parseFromString(t, 'application/xml');
  const html = (t) => new DOMParser().parseFromString(t, 'text/html');
  const tags = (doc, name) => [...doc.getElementsByTagName(name)];
  const txt = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const csvRows = (t) => {
    const rows = []; let row = [], cell = '', q = false; t = t.replace(/^﻿/, '');
    for (let i = 0; i < t.length; i++) { const c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; } else cell += c; }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(x => x.trim()));
  };
  const objRows = (rows) => { const h = rows[0].map(x => x.trim()); return rows.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, (r[i] || '').trim()]))); };
  const date = (s, fb) => { const t = Date.parse(s); return isNaN(t) ? fb : t; };

  // ---------- Word (.docx) ----------
  /** Listenzeile; Aufzählungs- und Kästchenzeichen am Anfang (etwa aus dem eigenen Export) werden zu Markdown. */
  const listLine = (s) => { s = s.trim(); const box = s.match(/^([☐☑☒])\s*/); if (box) return `- [${box[1] === '☐' ? ' ' : 'x'}] ${s.slice(box[0].length)}`; if (/^\d+\.\s/.test(s)) return s; return '- ' + s.replace(/^[•◦▪·–-]\s*/, ''); };
  S.fromDocx = async (file) => {
    const parts = await S.unzip(file), get = (n) => parts.find(p => p.webkitRelativePath.endsWith('/' + n));
    const docF = get('word/document.xml'); if (!docF) throw new Error('kein Word-Dokument');
    const doc = xml(await docF.text()), core = get('docProps/core.xml');
    let created = file.lastModified, title = '';
    if (core) { const c = xml(await core.text()); const cr = tags(c, 'dcterms:created')[0]; if (cr) created = date(cr.textContent, created); const ti = tags(c, 'dc:title')[0]; if (ti) title = txt(ti.textContent); }
    const out = [];
    const runText = (r) => { let s = ''; [...r.childNodes].forEach(n => { if (n.nodeName === 'w:t') s += n.textContent; else if (n.nodeName === 'w:tab') s += '\t'; else if (n.nodeName === 'w:br') s += '\n'; }); const pr = r.getElementsByTagName('w:rPr')[0]; if (s.trim() && pr) { if (pr.getElementsByTagName('w:b').length && !/^(0|false)$/.test((pr.getElementsByTagName('w:b')[0].getAttribute('w:val') || ''))) s = `**${s}**`; else if (pr.getElementsByTagName('w:i').length) s = `*${s}*`; } return s; };
    const para = (p) => {
      let s = ''; [...p.childNodes].forEach(n => { if (n.nodeName === 'w:r') s += runText(n); else if (n.nodeName === 'w:hyperlink') tags(n, 'w:r').forEach(r => { s += runText(r); }); });
      s = s.replace(/\*\*\*\*/g, '');
      const st = (p.getElementsByTagName('w:pStyle')[0] || { getAttribute: () => '' }).getAttribute('w:val') || '';
      if (/^(Title|Titel)$/i.test(st) && s.trim()) return '# ' + s.replace(/\*\*/g, '').trim();
      const h = st.match(/^(?:Heading|berschrift|Überschrift)(\d)$/i);
      if (h && s.trim()) return '#'.repeat(Math.min(6, +h[1] + 1)) + ' ' + s.replace(/\*\*/g, '').trim();
      if (p.getElementsByTagName('w:numPr').length || /List/i.test(st)) { const lvl = p.getElementsByTagName('w:ilvl')[0]; const d = lvl ? +lvl.getAttribute('w:val') : (/2$/.test(st) ? 1 : 0); return '  '.repeat(d) + listLine(s); }
      if (/Quot|Zitat|Block ?Text|Intense/i.test(st)) return '> ' + s.trim();
      return s;
    };
    const body = doc.getElementsByTagName('w:body')[0];
    [...body.childNodes].forEach(n => {
      if (n.nodeName === 'w:p') out.push(para(n));
      else if (n.nodeName === 'w:tbl') { const rows = tags(n, 'w:tr').map(tr => tags(tr, 'w:tc').map(tc => tags(tc, 'w:p').map(p => para(p).replace(/^[-#>]+\s*/, '').replace(/\*\*/g, '')).join(' ').replace(/\|/g, '\\|').trim())); if (rows.length) { out.push('', `| ${rows[0].join(' | ')} |`, `| ${rows[0].map(() => '---').join(' | ')} |`, ...rows.slice(1).map(r => `| ${r.join(' | ')} |`), ''); } }
    });
    let text = out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    const base = file.name.replace(/\.docx$/i, '');
    if (!/^#\s/.test(text)) text = `# ${title || base}\n\n${text}`;
    return { text, created };
  };

  // ---------- OpenDocument (.odt) ----------
  S.fromOdt = async (file) => {
    const parts = await S.unzip(file), get = (n) => parts.find(p => p.webkitRelativePath.endsWith('/' + n));
    const cf = get('content.xml'); if (!cf) throw new Error('kein OpenDocument-Text');
    const doc = xml(await cf.text()), meta = get('meta.xml'); let created = file.lastModified, title = '';
    if (meta) { const m = xml(await meta.text()); const c = tags(m, 'meta:creation-date')[0]; if (c) created = date(c.textContent, created); const t = tags(m, 'dc:title')[0]; if (t) title = txt(t.textContent); }
    const sty = new Map(); const styF = get('styles.xml'); const styDocs = [doc]; if (styF) styDocs.push(xml(await styF.text()));
    styDocs.forEach(d => tags(d, 'style:style').forEach(st => { const tp = st.getElementsByTagName('style:text-properties')[0], nm = st.getAttribute('style:name') || '', par = st.getAttribute('style:parent-style-name') || ''; sty.set(nm, { b: !!(tp && /bold|[6-9]00/.test(tp.getAttribute('fo:font-weight') || '')) || /Strong/i.test(nm + par), i: !!(tp && /italic/.test(tp.getAttribute('fo:font-style') || '')) || /Emphasis/i.test(nm + par) && !/Strong/i.test(nm + par), par }); }));
    const fmt = (nm) => { const x = sty.get(nm) || {}; const p = x.par && sty.get(x.par) || {}; return { b: x.b || p.b, i: x.i || p.i }; };
    const inline = (node) => { let s = ''; node.childNodes.forEach(n => { if (n.nodeType === 3) s += n.textContent; else if (n.nodeName === 'text:s') s += ' '.repeat(+(n.getAttribute('text:c') || 1)); else if (n.nodeName === 'text:tab') s += '\t'; else if (n.nodeName === 'text:line-break') s += '\n'; else if (n.nodeName === 'text:span') { const t = inline(n), f = fmt(n.getAttribute('text:style-name')); s += t.trim() ? (f.b ? `**${t}**` : f.i ? `*${t}*` : t) : t; } else if (n.nodeName === 'text:a') s += inline(n); }); return s; };
    const out = [];
    const walk = (node, depth) => node.childNodes.forEach(n => {
      if (n.nodeName === 'text:h') out.push('#'.repeat(Math.min(6, +(n.getAttribute('text:outline-level') || 1) + 1)) + ' ' + inline(n).trim());
      else if (n.nodeName === 'text:p' && !depth && /^Title$/i.test(n.getAttribute('text:style-name') || '')) out.push('# ' + inline(n).trim());
      else if (n.nodeName === 'text:p' && !depth && /Quotation|Quote|Zitat/i.test((n.getAttribute('text:style-name') || '') + ' ' + ((sty.get(n.getAttribute('text:style-name')) || {}).par || ''))) out.push('> ' + inline(n).trim());
      else if (n.nodeName === 'text:p') out.push(depth ? '  '.repeat(depth - 1) + listLine(inline(n)) : inline(n));
      else if (n.nodeName === 'text:list') walk(n, depth + 1);
      else if (n.nodeName === 'text:list-item' || n.nodeName === 'text:section') walk(n, depth);
      else if (n.nodeName === 'table:table') { const rows = tags(n, 'table:table-row').map(r => tags(r, 'table:table-cell').map(c => txt(c.textContent).replace(/\|/g, '\\|'))); if (rows.length) out.push('', `| ${rows[0].join(' | ')} |`, `| ${rows[0].map(() => '---').join(' | ')} |`, ...rows.slice(1).map(r => `| ${r.join(' | ')} |`), ''); }
    });
    const bodyText = tags(doc, 'office:text')[0]; if (bodyText) walk(bodyText, 0);
    let text = out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    if (!/^#\s/.test(text)) text = `# ${title || file.name.replace(/\.odt$/i, '')}\n\n${text}`;
    return { text, created };
  };

  // ---------- EPUB ----------
  S.fromEpub = async (file) => {
    const parts = await S.unzip(file), byPath = new Map(parts.map(p => [p.webkitRelativePath.slice(file.name.length + 1), p]));
    const cont = byPath.get('META-INF/container.xml'); if (!cont) throw new Error('kein EPUB');
    const opfPath = tags(xml(await cont.text()), 'rootfile')[0].getAttribute('full-path'), dir = opfPath.includes('/') ? opfPath.replace(/[^/]+$/, '') : '';
    const opf = xml(await byPath.get(opfPath).text());
    const title = txt((tags(opf, 'dc:title')[0] || {}).textContent) || file.name.replace(/\.epub$/i, ''), author = txt((tags(opf, 'dc:creator')[0] || {}).textContent);
    const items = new Map(tags(opf, 'item').map(i => [i.getAttribute('id'), i.getAttribute('href')]));
    const out = [`# ${title}`, author ? `Autor: ${author}` : ''];
    for (const ref of tags(opf, 'itemref')) {
      const href = items.get(ref.getAttribute('idref')); if (!href) continue; const f = byPath.get(dir + decodeURIComponent(href)); if (!f) continue;
      const d = html(await f.text()); d.querySelectorAll('script,style,nav').forEach(x => x.remove());
      d.body && d.body.querySelectorAll('h1,h2,h3,h4,p,li,blockquote').forEach(el => {
        const t = txt(el.textContent); if (!t) return; if (el.tagName === 'P' && el.parentElement.closest('li, blockquote')) return;
        const n = { H1: '## ', H2: '## ', H3: '### ', H4: '#### ' }[el.tagName];
        out.push(n ? '\n' + n + t : el.tagName === 'LI' ? '- ' + t : el.tagName === 'BLOCKQUOTE' ? '> ' + t : t);
      });
    }
    return { text: out.filter((l, i) => l || i > 1).join('\n').replace(/\n{3,}/g, '\n\n').replace(new RegExp(`\\n## ${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\n`), '\n').trim(), created: file.lastModified };
  };

  // ---------- Aufgaben- und Lesedienste ----------
  S.fromGoogleTasks = (data) => (data.items || []).filter(l => l.kind === 'tasks#taskList' || Array.isArray(l.items)).map(list => {
    const items = (list.items || []).filter(t => t.title && !t.deleted);
    const byParent = new Map(); items.forEach(t => { const k = t.parent || ''; if (!byParent.has(k)) byParent.set(k, []); byParent.get(k).push(t); });
    const line = (t, d) => `${'  '.repeat(d)}- [${t.status === 'completed' ? 'x' : ' '}] ${t.title}${t.due ? ' @' + t.due.slice(0, 10) : ''}${t.notes ? `\n${'  '.repeat(d + 1)}${t.notes.replace(/\n/g, ' ')}` : ''}`;
    const walk = (k, d) => (byParent.get(k) || []).flatMap(t => [line(t, d), ...walk(t.id, d + 1)]);
    return { text: `# ${list.title || 'Google Tasks'}\n\n${walk('', 0).join('\n')}`, created: date(list.updated, Date.now()), key: 'gtasks|' + (list.id || list.title) };
  });
  S.fromTodoist = (rows, name) => {
    const r = objRows(rows).filter(x => (x.TYPE || '').toLowerCase() === 'task' && x.CONTENT);
    const prio = { '1': ' !!!', '2': ' !!', '3': ' !' };
    return [{ text: `# ${name}\n\n${r.map(x => `${'  '.repeat(Math.max(0, (+x.INDENT || 1) - 1))}- [ ] ${x.CONTENT}${prio[x.PRIORITY] || ''}${/^\d{4}-\d\d-\d\d/.test(x.DATE) ? ' @' + x.DATE.slice(0, 10) : ''}${x.DESCRIPTION ? '\n  ' + x.DESCRIPTION : ''}`).join('\n')}`, created: Date.now(), key: 'todoist|' + name + '|' + r.length }];
  };
  S.fromTrello = (data) => {
    const lists = new Map((data.lists || []).map(l => [l.id, l.name])), checks = new Map();
    (data.checklists || []).forEach(c => { if (!checks.has(c.idCard)) checks.set(c.idCard, []); checks.get(c.idCard).push(c); });
    const comments = new Map(); (data.actions || []).filter(a => a.type === 'commentCard' && a.data && a.data.card).forEach(a => { const k = a.data.card.id; if (!comments.has(k)) comments.set(k, []); comments.get(k).push(a); });
    return (data.cards || []).filter(c => !c.closed).map(c => {
      const list = lists.get(c.idList) || 'Ohne Liste', labels = (c.labels || []).map(l => '#' + (l.name || l.color).toLowerCase().replace(/\s+/g, '-')).join(' ');
      const cl = (checks.get(c.id) || []).map(x => `\n**${x.name}**\n${(x.checkItems || []).sort((a, b) => a.pos - b.pos).map(i => `- [${i.state === 'complete' ? 'x' : ' '}] ${i.name}`).join('\n')}`).join('\n');
      const cm = (comments.get(c.id) || []).map(a => `> ${a.data.text.replace(/\n/g, '\n> ')}\n> (${(a.memberCreator && a.memberCreator.fullName) || 'Kommentar'}, ${a.date.slice(0, 10)})`).join('\n\n');
      const created = parseInt(c.id.slice(0, 8), 16) * 1000;
      return { text: `# ${c.name}\nTrello: ${data.name || 'Board'} › ${list}\nListe: ${list}${labels ? '\n' + labels : ''}${c.due ? `\nFällig: ${c.due.slice(0, 10)}` : ''}\n\n${c.desc || ''}${cl}${cm ? '\n\n' + cm : ''}`, created: isNaN(created) ? date(c.dateLastActivity, Date.now()) : created, key: 'trello|' + c.id };
    });
  };
  S.fromInstapaper = (rows) => objRows(rows).filter(r => r.URL).map(r => ({ text: `# ${r.Title || r.URL}\n${r.URL}${r.Folder ? `\nOrdner bei Instapaper: ${r.Folder}` : ''}${r.Selection ? `\n\n> ${r.Selection}` : ''}\n#leseliste`, created: r.Timestamp ? +r.Timestamp * 1000 : Date.now(), key: 'instapaper|' + r.URL }));
  S.fromRaindrop = (rows) => objRows(rows).filter(r => r.url).map(r => ({ text: `# ${r.title || r.url}\n${r.url}${r.excerpt ? `\n\n${r.excerpt}` : ''}${r.note ? `\n\n${r.note}` : ''}${r.highlights ? `\n\n> ${r.highlights.replace(/\n/g, '\n> ')}` : ''}${r.folder ? `\nSammlung: ${r.folder}` : ''}${r.tags ? '\n' + r.tags.split(/,\s*/).filter(Boolean).map(t => '#' + t.toLowerCase().replace(/\s+/g, '-')).join(' ') : ''}`, created: date(r.created, Date.now()), key: 'raindrop|' + (r.id || r.url) }));
  S.fromLetterboxd = (rows) => objRows(rows).filter(r => r.Name).map(r => { const stars = r.Rating ? '★'.repeat(Math.floor(+r.Rating)) + (+r.Rating % 1 ? '½' : '') : ''; const day = r['Watched Date'] || r.Date; return { text: `# ${r.Name}${r.Year ? ` (${r.Year})` : ''}\nFilm${stars ? `, Bewertung: ${stars}` : ''}${r.Rewatch === 'Yes' ? ', wieder gesehen' : ''}${day ? `\nGesehen: ${day}` : ''}${r['Letterboxd URI'] ? '\n' + r['Letterboxd URI'] : ''}${r.Review ? `\n\n${r.Review}` : ''}${r.Tags ? '\n' + r.Tags.split(/,\s*/).map(t => '#' + t.toLowerCase().replace(/\s+/g, '-')).join(' ') : ''}\n#film`, created: date(day, Date.now()), key: 'letterboxd|' + (r['Letterboxd URI'] || r.Name + r.Year + day) }; });
  S.fromKindleNotebook = (h) => {
    const d = html(h), book = txt((d.querySelector('.bookTitle') || {}).textContent), author = txt((d.querySelector('.authors') || {}).textContent);
    const out = [`# ${book || 'Kindle-Notizbuch'}`, author ? `Autor: ${author}` : '']; let head = '';
    d.querySelectorAll('.sectionHeading, .noteHeading, .noteText').forEach(el => {
      if (el.classList.contains('sectionHeading')) out.push(`\n## ${txt(el.textContent)}`);
      else if (el.classList.contains('noteHeading')) head = txt(el.textContent);
      else { const t = txt(el.textContent); if (/^(Notiz|Note)\b/i.test(head)) out.push(`Notiz: ${t}`); else out.push(`> ${t}\n> (${head.replace(/^(Markierung|Highlight)\s*(\([^)]*\))?\s*-?\s*/i, '').trim()})`); }
    });
    return { text: out.filter(Boolean).join('\n\n'), created: Date.now(), key: 'kindle-nb|' + book };
  };
  /** YAML-Frontmatter: title, date/created, tags. */
  S.frontmatter = (t) => {
    const m = String(t).match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/); if (!m) return null;
    const meta = {}; let key = null;
    m[1].split(/\r?\n/).forEach(l => { const kv = l.match(/^([\w-]+):\s*(.*)$/); if (kv) { key = kv[1].toLowerCase(); meta[key] = kv[2].trim(); } else if (key && /^\s*-\s+/.test(l)) meta[key] = (meta[key] ? meta[key] + ',' : '') + l.replace(/^\s*-\s+/, ''); });
    const list = (v) => String(v || '').replace(/^\[|\]$/g, '').split(',').map(x => x.trim().replace(/^["'#]|["']$/g, '')).filter(Boolean);
    return { body: t.slice(m[0].length), title: (meta.title || '').replace(/^["']|["']$/g, ''), created: date((meta.date || meta.created || '').replace(/^["']|["']$/g, ''), null), tags: list(meta.tags || meta.keywords), aliases: list(meta.aliases) };
  };

  // ---------- Import einhängen ----------
  const imp0 = S.importFiles;
  S.importFiles = async (files) => {
    const mine = [], rest = [];
    for (const f of files) {
      const n = f.webkitRelativePath || f.name;
      if (/\.(docx|odt|epub)$/i.test(n)) { mine.push([f, 'bin']); continue; }
      if (/\.(json|csv|html?|md|markdown)$/i.test(n) && f.size < 30e6) {
        const head = await (f.slice ? f.slice(0, 3000).text() : f.text().then(t => t.slice(0, 3000)));
        if (/\.json$/i.test(n) && /"kind"\s*:\s*"tasks#taskLists?"/.test(head)) { mine.push([f, 'gtasks']); continue; }
        if (/\.json$/i.test(n) && /"(idOrganization|labelNames|idBoardSource)"/.test(head)) { mine.push([f, 'trello']); continue; }
        if (/\.csv$/i.test(n)) { const h = head.split(/\r?\n/)[0].replace(/^﻿/, ''); if (/^TYPE,CONTENT/.test(h)) { mine.push([f, 'todoist']); continue; } if (/^URL,Title,Selection,Folder/.test(h)) { mine.push([f, 'instapaper']); continue; } if (/(^|,)id,title,note,excerpt,url/.test(h) || /^id,title,note,excerpt/.test(h)) { mine.push([f, 'raindrop']); continue; } if (/^Date,Name,Year,Letterboxd URI/.test(h)) { mine.push([f, 'letterboxd']); continue; } }
        if (/\.html?$/i.test(n) && /class="bookTitle"|class='bookTitle'/.test(head + await f.text().then(t => t.slice(0, 20000)))) { mine.push([f, 'kindlenb']); continue; }
        if (/\.(md|markdown)$/i.test(n) && /^---\r?\n[\s\S]*?\b(title|date|created|tags):/.test(head)) { mine.push([f, 'front']); continue; }
      }
      rest.push(f);
    }
    const log = rest.length ? await imp0(rest) : { added: 0, skipped: 0, updated: 0, kinds: {}, errors: [] };
    if (!mine.length) return log;
    const keys = new Set(S.db.entries.map(e => e.file).filter(Boolean)), fresh = [];
    const add = (n, kind) => { if (!n || !n.text || !n.text.trim()) return; if (keys.has(n.key)) { log.skipped++; return; } keys.add(n.key); fresh.push(S.makeEntry({ text: n.text.trim(), created: n.created || Date.now(), source: 'datei', file: n.key })); log.added++; log.kinds[kind] = (log.kinds[kind] || 0) + 1; };
    for (const [f, kind] of mine) {
      const n = f.webkitRelativePath || f.name, k0 = `${n}|${f.size}|${f.lastModified}`;
      try {
        if (kind === 'bin') { const ext = n.match(/\.(\w+)$/)[1].toLowerCase(); const r = await (ext === 'docx' ? S.fromDocx(f) : ext === 'odt' ? S.fromOdt(f) : S.fromEpub(f)); add({ ...r, key: k0 }, { docx: 'Word', odt: 'OpenDocument', epub: 'EPUB' }[ext]); }
        else if (kind === 'gtasks') S.fromGoogleTasks(JSON.parse(await f.text())).forEach(x => add(x, 'Google Tasks'));
        else if (kind === 'trello') S.fromTrello(JSON.parse(await f.text())).forEach(x => add(x, 'Trello'));
        else if (kind === 'todoist') S.fromTodoist(csvRows(await f.text()), f.name.replace(/\.csv$/i, '')).forEach(x => add(x, 'Todoist'));
        else if (kind === 'instapaper') S.fromInstapaper(csvRows(await f.text())).forEach(x => add(x, 'Instapaper'));
        else if (kind === 'raindrop') S.fromRaindrop(csvRows(await f.text())).forEach(x => add(x, 'Raindrop'));
        else if (kind === 'letterboxd') S.fromLetterboxd(csvRows(await f.text())).forEach(x => add(x, 'Letterboxd'));
        else if (kind === 'kindlenb') add(S.fromKindleNotebook(await f.text()), 'Kindle-Notizbuch');
        else if (kind === 'front') {
          const fm = S.frontmatter(await f.text()), base = f.name.replace(/\.\w+$/, '');
          let body = fm.body.trim(); if (!/^#\s/.test(body)) body = `# ${fm.title || base}\n${body}`;
          if (fm.tags.length) body += '\n\n' + fm.tags.map(t => '#' + t.toLowerCase().replace(/\s+/g, '-')).join(' ');
          if (fm.aliases.length) body += `\nAuch: ${fm.aliases.join(', ')}`;
          add({ text: body, created: fm.created || S.dateFromName(n) || f.lastModified, key: k0 }, 'Markdown mit Frontmatter');
        }
      } catch (err) { log.errors.push(`${n}: ${err.message}`); }
    }
    if (fresh.length) S.mutate(`Import (${fresh.length})`, d => d.entries.push(...fresh));
    return log;
  };

  // ---------- Export als Word ----------
  const X = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const runs = (s) => String(s).replace(/\[\[([^\]|#]+)(?:#[^\]]*)?\]\]/g, '$1').replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1 ($2)').replace(/!\[[^\]]*\]\([^)]*\)/g, '[Bild]').split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`)/).filter(Boolean).map(p => {
    if (/^\*\*.+\*\*$/.test(p)) return `<w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">${X(p.slice(2, -2))}</w:t></w:r>`;
    if (/^\*.+\*$/.test(p)) return `<w:r><w:rPr><w:i/></w:rPr><w:t xml:space="preserve">${X(p.slice(1, -1))}</w:t></w:r>`;
    if (/^`.+`$/.test(p)) return `<w:r><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/></w:rPr><w:t xml:space="preserve">${X(p.slice(1, -1))}</w:t></w:r>`;
    return `<w:r><w:t xml:space="preserve">${X(p)}</w:t></w:r>`;
  }).join('');
  const P = (style, inner) => `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ''}${inner}</w:p>`;
  S.docxXml = (text) => {
    const lines = String(text).split('\n'), out = []; let code = null, table = null;
    const flushTable = () => { if (!table) return; out.push(`<w:tbl><w:tblPr><w:tblStyle w:val="Tabelle"/><w:tblW w:w="0" w:type="auto"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(b => `<w:${b} w:val="single" w:sz="4" w:space="0" w:color="999999"/>`).join('')}</w:tblBorders></w:tblPr>${table.map((r, i) => `<w:tr>${r.map(c => `<w:tc><w:p>${i === 0 ? runs('**' + c + '**') : runs(c)}</w:p></w:tc>`).join('')}</w:tr>`).join('')}</w:tbl>`); table = null; };
    lines.forEach(l => {
      if (code !== null) { if (/^```/.test(l)) { code.forEach(c => out.push(P('Code', `<w:r><w:t xml:space="preserve">${X(c)}</w:t></w:r>`))); code = null; } else code.push(l); return; }
      if (/^```/.test(l)) { flushTable(); code = []; return; }
      if (/^\s*\|.*\|\s*$/.test(l)) { if (/^\s*\|[\s:|-]+\|\s*$/.test(l)) return; (table = table || []).push(l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'))); return; }
      flushTable();
      let m;
      if ((m = l.match(/^(#{1,4})\s+(.*)$/))) out.push(P(m[1].length === 1 ? 'Title' : 'Heading' + (m[1].length - 1), runs(m[2].replace(/\*\*/g, ''))));
      else if ((m = l.match(/^(\s*)[-*]\s+\[( |x|X)\]\s+(.*)$/))) out.push(P('ListBullet', runs((m[2] === ' ' ? '☐ ' : '☑ ') + m[3])));
      else if ((m = l.match(/^(\s*)[-*]\s+(.*)$/))) out.push(P(m[1].length >= 2 ? 'ListBullet2' : 'ListBullet', runs('• ' + m[2])));
      else if ((m = l.match(/^(\s*)(\d+)\.\s+(.*)$/))) out.push(P('ListBullet', runs(`${m[2]}. ${m[3]}`)));
      else if ((m = l.match(/^>\s?(.*)$/))) out.push(P('Quote', runs(m[1].replace(/^\[!\w+\]\s*/, ''))));
      else if (l.trim()) out.push(P('', runs(l)));
    });
    flushTable(); if (code) code.forEach(c => out.push(P('Code', `<w:r><w:t xml:space="preserve">${X(c)}</w:t></w:r>`)));
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${out.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1417" w:right="1417" w:bottom="1134" w:left="1417" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  };
  const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Georgia" w:hAnsi="Georgia" w:eastAsia="Georgia" w:cs="Georgia"/><w:sz w:val="22"/><w:lang w:val="de-DE"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:spacing w:after="240"/></w:pPr><w:rPr><w:color w:val="8C6D1F"/><w:sz w:val="48"/></w:rPr></w:style>
${[1, 2, 3].map(i => `<w:style w:type="paragraph" w:styleId="Heading${i}"><w:name w:val="heading ${i}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="${360 - i * 60}" w:after="120"/><w:outlineLvl w:val="${i - 1}"/></w:pPr><w:rPr><w:b/><w:sz w:val="${36 - i * 4}"/></w:rPr></w:style>`).join('\n')}
<w:style w:type="paragraph" w:styleId="ListBullet"><w:name w:val="List Bullet"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="40"/><w:ind w:left="360"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="ListBullet2"><w:name w:val="List Bullet 2"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="40"/><w:ind w:left="720"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="567"/><w:pBdr><w:left w:val="single" w:sz="12" w:space="8" w:color="B8962E"/></w:pBdr></w:pPr><w:rPr><w:i/><w:color w:val="555555"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Code"><w:name w:val="Code"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:shd w:val="clear" w:color="auto" w:fill="F2F2F2"/></w:pPr><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:sz w:val="19"/></w:rPr></w:style>
<w:style w:type="table" w:styleId="Tabelle"><w:name w:val="Tabelle"/><w:tblPr><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>`;
  S.docxFiles = (title, text, created) => [
    { name: '[Content_Types].xml', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>' },
    { name: '_rels/.rels', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>' },
    { name: 'word/_rels/document.xml.rels', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
    { name: 'word/document.xml', text: S.docxXml(text) },
    { name: 'word/styles.xml', text: STYLES },
    { name: 'docProps/core.xml', text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${X(title)}</dc:title><dc:creator>Sediment</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date(created).toISOString().replace(/\.\d+Z$/, 'Z')}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${new Date().toISOString().replace(/\.\d+Z$/, 'Z')}</dcterms:modified></cp:coreProperties>` },
  ];
  const fileName = (e, ext) => `${S.titleOf(e).replace(/[\\/:*?"<>|]+/g, '-').slice(0, 60) || 'eintrag'}.${ext}`;
  S.actions['entry-docx'] = () => {
    const e = S.idx.byId.get(A().ui.openId); if (!e) return;
    const text = e.messages ? `# ${S.titleOf(e)}\n\n` + e.messages.map(m => `**${m.role === 'user' ? 'Du' : 'KI'}:** ${m.text}`).join('\n\n') : S.current(e);
    const blob = S.zip(S.docxFiles(S.titleOf(e), text, e.created));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([blob], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })); a.download = fileName(e, 'docx'); a.click();
  };
  const md2plain = (t) => String(t).replace(/```\w*\n?/g, '').replace(/^#{1,6}\s+/gm, '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1$2').replace(/`([^`]+)`/g, '$1').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[\[([^\]|#]+)(?:#([^\]]*))?\]\]/g, (m, a, b) => b ? `${a} (${b})` : a).replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1 ($2)').replace(/^>\s?/gm, '').replace(/^(\s*)[-*]\s+\[( |x|X)\]\s+/gm, (m, sp, x) => sp + (x === ' ' ? '☐ ' : '☑ ')).replace(/^(\s*)[-*]\s+/gm, '$1• ').replace(/==([^=]+)==/g, '$1').replace(/~~([^~]+)~~/g, '$1').replace(/\n{3,}/g, '\n\n').trim();
  S.md2plain = md2plain;
  S.actions['copy-plain'] = (el) => { const e = S.idx.byId.get(A().ui.openId); if (!e) return; const t = md2plain(S.textOf(e)); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { el.textContent = 'Text kopiert'; }, () => { el.textContent = 'Kopieren nicht möglich'; }); };

  // ---------- Lernkarten und Tafel als CSV ----------
  const q = (s) => `"${String(s == null ? '' : s).replace(/"/g, '""')}"`;
  S.actions['cards-csv'] = () => {
    const cs = S.cards(); if (!cs.length) return; const st = S.db.cards || {};
    A().download(`sediment-lernkarten-${A().dayKey(Date.now())}.csv`, '﻿' + [['Frage', 'Antwort', 'Notiz', 'Fällig', 'Intervall (Tage)', 'Wiederholungen', 'Leichtigkeit', 'Ausgesetzt'].map(q).join(';'), ...cs.map(c => { const s = st[c.id] || {}; return [c.q, c.a, S.titleOf(S.idx.byId.get(c.eid) || { original: '' }), s.due ? A().dayKey(s.due) : 'neu', s.interval || 0, s.reps || 0, (s.ease || 2.5).toLocaleString('de-DE'), s.suspended ? 'ja' : ''].map(q).join(';'); })].join('\r\n'), 'text/csv');
  };
  S.actions['board-csv'] = () => {
    const ui = A().ui, sc = (S.db.schemas || []).find(x => x.id === ui.board) || (S.db.schemas || [])[0]; if (!sc) return;
    const rows = A().shown().map(e => [S.schemaOf(sc, e)[0] || '(ohne)', S.titleOf(e), S.folderName(S.folderOf(e.id)), A().dayKey(e.created)]);
    A().download(`sediment-tafel-${sc.name.replace(/[^\wäöüß-]+/gi, '-')}.csv`, '﻿' + [[sc.name, 'Titel', 'Ordner', 'Datum'].map(q).join(';'), ...rows.sort((a, b) => a[0].localeCompare(b[0], 'de')).map(r => r.map(q).join(';'))].join('\r\n'), 'text/csv');
  };

  // ---------- Eintrag: einklappen, Fortschritt, Bilder, Zurück und Vor ----------
  const NAV = { back: [], fwd: [], cur: null, moving: false };
  const open0 = S.UI.openEntry;
  S.UI.openEntry = (id) => { if (!NAV.moving && NAV.cur && NAV.cur !== id) { NAV.back.push(NAV.cur); if (NAV.back.length > 50) NAV.back.shift(); NAV.fwd = []; } NAV.cur = id; return open0(id); };
  const go = (dir) => { const from = dir < 0 ? NAV.back : NAV.fwd, to = dir < 0 ? NAV.fwd : NAV.back; let id; while ((id = from.pop()) && !S.idx.byId.get(id)) { } if (!id) return false; if (NAV.cur) to.push(NAV.cur); NAV.moving = true; NAV.cur = id; open0(id); NAV.moving = false; return true; };
  S.navBack = () => go(-1); S.navFwd = () => go(1);
  S.actions['nav-back'] = () => go(-1); S.actions['nav-fwd'] = () => go(1);
  document.addEventListener('keydown', (ev) => { if (!ev.altKey || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return; if (ev.key === 'ArrowLeft' && go(-1)) ev.preventDefault(); if (ev.key === 'ArrowRight' && go(1)) ev.preventDefault(); });
  function foldable(prose) {
    prose.querySelectorAll('h3, h4, h5, h6').forEach(h => { h.classList.add('foldh'); h.title = 'Klick klappt den Abschnitt ein oder aus'; });
  }
  document.addEventListener('click', (ev) => {
    const h = ev.target.closest && ev.target.closest('#pEntry .prose .foldh'); if (h) { const lvl = +h.tagName[1], closed = h.classList.toggle('folded'); let n = h.nextElementSibling; while (n && !(/^H[1-6]$/.test(n.tagName) && +n.tagName[1] <= lvl)) { n.classList.toggle('foldhid', closed); n = n.nextElementSibling; } return; }
    const img = ev.target.closest && ev.target.closest('#pEntry .prose img, #pEntry figure.embed img'); if (img) { const box = document.createElement('div'); box.className = 'lightbox'; box.innerHTML = `<img src="${img.src}" alt="${A().esc(img.alt || '')}">${img.alt ? `<p>${A().esc(img.alt)}</p>` : ''}`; box.addEventListener('click', () => box.remove()); document.body.appendChild(box); return; }
  });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { const l = $('.lightbox'); if (l) l.remove(); } });
  function progress() {
    const host = $('#pEntry'), bar = $('#readBar'); if (!host || !bar) return;
    const upd = () => { const b = $('#readBar'); if (!b) return; const max = host.scrollHeight - host.clientHeight; b.style.width = max > 40 ? Math.min(100, Math.round(host.scrollTop / max * 100)) + '%' : '0'; };
    if (!host.dataset.prog) { host.dataset.prog = 1; host.addEventListener('scroll', upd, { passive: true }); }
    upd();
  }
  S.hooks.entryPanel.push((e, box) => {
    NAV.cur = e.id;
    const acts = box.querySelector('.eactions');
    if (acts) acts.insertAdjacentHTML('beforeend', '<button data-act="entry-docx">Als Word</button><button data-act="copy-plain">Als Text kopieren</button>');
    if (!box.querySelector('.enav')) box.insertAdjacentHTML('afterbegin', `<div class="enav"><button class="link" data-act="nav-back" ${NAV.back.length ? '' : 'disabled'} title="Alt+←">‹ Zurück</button><button class="link" data-act="nav-fwd" ${NAV.fwd.length ? '' : 'disabled'} title="Alt+→">Vor ›</button><div id="readBar" class="readbar"></div></div>`);
    const prose = box.querySelector('.prose'); if (prose) foldable(prose);
    progress();
  });

  // ---------- KI ----------
  S.AI.localExtra.push((t, low, ctx) => {
    if (/^(als word( exportieren)?|exportiere (das |den eintrag )?als word|word-datei)$/.test(low)) { if (!ctx.openId) return 'Öffne zuerst einen Eintrag.'; S.actions['entry-docx'](); return `„${S.titleOf(S.idx.byId.get(ctx.openId))}“ wird als Word-Datei heruntergeladen.`; }
    if (/^(zurück|geh zurück|vorheriger eintrag)$/.test(low)) return go(-1) ? `Zurück bei „${S.titleOf(S.idx.byId.get(NAV.cur))}“.` : 'Es gibt keinen vorherigen Eintrag.';
    return null;
  });

  // ---------- Einbau ----------
  S.hooks.ready.push(() => {
    const pf = $('#pickFiles'); if (pf) pf.accept += ',.docx,.odt,.epub';
    const lr = $('[data-act="anki-export"]'); if (lr) lr.insertAdjacentHTML('afterend', '<button data-act="cards-csv">Als CSV</button>');
    const bs = $('#boardSort'); if (bs) bs.insertAdjacentHTML('afterend', '<button data-act="board-csv" title="Alle Karten mit Spalte, Ordner und Datum">CSV</button>');
  });
})();
