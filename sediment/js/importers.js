/* Import: ChatGPT-Export, Claude-Export, Claude-Code-Verläufe (.jsonl), Markdown/Text, Sediment-Sicherung. */
(() => {
  'use strict';

  const textOfParts = (parts) => (parts || []).map(p => typeof p === 'string' ? p : (p && p.text) || '').filter(Boolean).join('\n');

  function fromChatGPT(arr) {
    const out = [];
    for (const c of arr) {
      if (!c.mapping) continue;
      let node = c.current_node, chain = [];
      const seen = new Set();
      while (node && c.mapping[node] && !seen.has(node)) { seen.add(node); chain.push(c.mapping[node]); node = c.mapping[node].parent; }
      if (!chain.length) chain = Object.values(c.mapping);
      const messages = chain.reverse().map(n => n.message).filter(m => m && m.author && ['user', 'assistant'].includes(m.author.role))
        .map(m => ({ role: m.author.role === 'user' ? 'du' : 'ki', text: textOfParts(m.content && m.content.parts).trim(), at: m.create_time ? m.create_time * 1000 : null }))
        .filter(m => m.text);
      if (!messages.length) continue;
      out.push({ source: 'chatgpt', thread: 'chatgpt:' + (c.id || c.conversation_id || c.title + c.create_time), title: c.title || null, created: (c.create_time || 0) * 1000 || messages[0].at || Date.now(), messages });
    }
    return out;
  }

  function fromClaude(arr) {
    const out = [];
    for (const c of arr) {
      const messages = (c.chat_messages || []).map(m => ({
        role: m.sender === 'human' ? 'du' : 'ki',
        text: (m.text || textOfParts((m.content || []).filter(x => x.type === 'text'))).trim(),
        at: m.created_at ? Date.parse(m.created_at) : null,
      })).filter(m => m.text);
      if (!messages.length) continue;
      out.push({ source: 'claude', thread: 'claude:' + c.uuid, title: c.name || null, created: Date.parse(c.created_at) || messages[0].at || Date.now(), messages });
    }
    return out;
  }

  function fromClaudeCode(lines, fileName) {
    const sessions = new Map();
    for (const line of lines) {
      if (!line.trim()) continue;
      let o; try { o = JSON.parse(line); } catch (_) { continue; }
      if (!o.message || !['user', 'assistant'].includes(o.type) || o.isMeta) continue;
      const content = o.message.content;
      let text = typeof content === 'string' ? content : (content || []).filter(x => x.type === 'text').map(x => x.text).join('\n');
      text = (text || '').trim();
      if (!text || text.startsWith('<command-') || text.startsWith('<local-command') || text.startsWith('Caveat:')) continue;
      const sid = o.sessionId || fileName;
      if (!sessions.has(sid)) sessions.set(sid, { cwd: o.cwd, messages: [] });
      sessions.get(sid).messages.push({ role: o.type === 'user' ? 'du' : 'ki', text, at: o.timestamp ? Date.parse(o.timestamp) : null });
    }
    return [...sessions.entries()].filter(([, s]) => s.messages.length).map(([sid, s]) => {
      const first = s.messages.find(m => m.role === 'du') || s.messages[0];
      const project = s.cwd ? s.cwd.split(/[\\/]/).filter(Boolean).pop() : null;
      return {
        source: 'claude-code', thread: 'cc:' + sid,
        title: (project ? project + ': ' : '') + first.text.split('\n')[0].slice(0, 70),
        created: s.messages[0].at || Date.now(), messages: s.messages,
      };
    });
  }

  // ---------- Weitere Formate ----------
  const stripHtml = (h) => String(h || '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|h\d|li|tr)>/gi, '\n').replace(/<li[^>]*>/gi, '- ').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\n{3,}/g, '\n\n').trim();
  /** Google Takeout „Meine Aktivitäten“ für Gemini: jede Anfrage mit Antwort als ein kurzes Gespräch. */
  function fromGemini(arr) {
    return arr.filter(x => /gemini|bard/i.test(x.header || '') && x.title).map((x, i) => {
      const q = x.title.replace(/^(Prompted|Eingegebener Prompt:?|Gefragt:?)\s*/i, '').trim();
      const a = stripHtml((x.safeHtmlItem || []).map(h => h.html).join('\n'));
      const at = Date.parse(x.time) || Date.now();
      const messages = [{ role: 'du', text: q, at }, ...(a ? [{ role: 'ki', text: a, at }] : [])];
      return { source: 'gemini', thread: 'gemini:' + (x.time || i) + ':' + q.slice(0, 40), title: q.split('\n')[0].slice(0, 70), created: at, messages };
    });
  }
  /** Evernote-Export (.enex) */
  function fromEnex(xml) {
    const out = [];
    xml.replace(/<note>([\s\S]*?)<\/note>/g, (m, n) => {
      const g = (tag) => { const r = n.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`)); return r ? r[1] : ''; };
      const title = stripHtml(g('title')), body = stripHtml(g('content').replace(/^<!\[CDATA\[|\]\]>$/g, ''));
      const c = g('created').match(/(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)/);
      const tags = [...n.matchAll(/<tag>([^<]+)<\/tag>/g)].map(t => '#' + t[1].trim().toLowerCase().replace(/\s+/g, '-'));
      out.push({ text: `# ${title || 'Evernote-Notiz'}\n${body}${tags.length ? '\n\n' + tags.join(' ') : ''}`, created: c ? Date.UTC(+c[1], +c[2] - 1, +c[3], +c[4], +c[5], +c[6]) : Date.now(), key: 'enex:' + title + ':' + g('created') });
      return m;
    });
    return out;
  }
  /** Day One JSON-Export */
  const fromDayOne = (data) => data.entries.map(x => ({ text: (x.text || '').replace(/\\([.\-!()#*_[\]])/g, '$1') + ((x.tags || []).length ? '\n\n' + x.tags.map(t => '#' + t.toLowerCase().replace(/\s+/g, '-')).join(' ') : ''), created: Date.parse(x.creationDate) || Date.now(), key: 'dayone:' + (x.uuid || x.creationDate) }));
  /** Roam Research JSON: Seiten mit verschachtelten Blöcken */
  function fromRoam(arr) {
    const walk = (ch, d) => (ch || []).map(b => '  '.repeat(d) + '- ' + (b.string || '') + '\n' + walk(b.children, d + 1)).join('');
    return arr.filter(p => p.title && p.children).map(p => ({ text: `# ${p.title}\n${walk(p.children, 0).trim()}`, created: p['create-time'] || p['edit-time'] || Date.now(), key: 'roam:' + p.title }));
  }
  /** Kindle „My Clippings.txt“: Markierungen nach Buch gebündelt */
  function fromKindle(text) {
    const books = new Map();
    text.split(/^==========\s*$/m).forEach(block => {
      const ls = block.trim().split(/\r?\n/); if (ls.length < 3) return;
      const book = ls[0].replace(/^﻿/, '').trim(), meta = ls[1], quote = ls.slice(2).join('\n').trim();
      if (!quote) return;
      const dm = meta.match(/(?:Added on|Hinzugefügt am)\s+(.*)$/i);
      if (!books.has(book)) books.set(book, { quotes: [], at: dm ? Date.parse(dm[1].replace(/^\w+,\s*/, '')) || Date.now() : Date.now() });
      books.get(book).quotes.push(quote);
    });
    return [...books].map(([b, v]) => ({ text: `# ${b}\n${v.quotes.map(q => '> ' + q.replace(/\n/g, '\n> ')).join('\n\n')}\n\n#kindle`, created: v.at, key: 'kindle:' + b + ':' + v.quotes.length }));
  }
  /** OPML-Gliederung */
  function fromOpml(xml) {
    const title = (xml.match(/<title>([^<]*)<\/title>/) || [])[1] || 'Gliederung';
    let depth = 0, out = '';
    xml.replace(/<outline\b([^>]*?)(\/?)>|<\/outline>/g, (m, attrs, self) => {
      if (m === '</outline>') { depth--; return m; }
      const t = (attrs.match(/\btext="([^"]*)"/) || [])[1] || '';
      out += '  '.repeat(Math.max(0, depth)) + '- ' + stripHtml(t) + '\n';
      if (!self) depth++;
      return m;
    });
    return [{ text: `# ${stripHtml(title)}\n${out.trim()}`, created: Date.now(), key: 'opml:' + title + ':' + out.length }];
  }
  /** CSV mit Kopfzeile: Spalte für Text (text, inhalt, notiz, body, content), optional Datum und Titel */
  function parseCsv(t) {
    const rows = []; let row = [], cell = '', q = false;
    const sep = (t.split('\n')[0].match(/;/g) || []).length > (t.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) { if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
      else if (c === '"') q = true; else if (c === sep) { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; } else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  function fromCsv(text) {
    const rows = parseCsv(text.replace(/^﻿/, '')); if (rows.length < 2) return [];
    const h = rows[0].map(x => x.trim().toLowerCase());
    const ti = h.findIndex(x => /^(text|inhalt|notiz|body|content|note)$/.test(x)), di = h.findIndex(x => /^(datum|date|created|erstellt|zeit|time)$/.test(x)), hi = h.findIndex(x => /^(titel|title|name|betreff|subject)$/.test(x));
    if (ti < 0) return null;
    return rows.slice(1).filter(r => (r[ti] || '').trim()).map((r, i) => ({ text: (hi >= 0 && r[hi] ? `# ${r[hi].trim()}\n` : '') + r[ti].trim(), created: (di >= 0 && Date.parse(r[di])) || Date.now() - i, key: 'csv:' + (r[hi] || '') + ':' + (r[di] || i) + ':' + r[ti].length }));
  }
  /** Google Keep (Takeout): eine JSON-Datei pro Notiz */
  const fromKeep = (x, name) => {
    const list = (x.listContent || []).map(i => `- [${i.isChecked ? 'x' : ' '}] ${i.text}`).join('\n');
    const labels = (x.labels || []).map(l => '#' + String(l.name).toLowerCase().replace(/\s+/g, '-')).join(' ');
    const body = [x.textContent || '', list].filter(Boolean).join('\n');
    return { text: `# ${x.title || body.split('\n')[0].slice(0, 60) || 'Keep-Notiz'}\n${body}${labels ? '\n\n' + labels : ''}`, created: Math.round((x.createdTimestampUsec || x.userEditedTimestampUsec || 0) / 1000) || Date.now(), key: 'keep:' + name + ':' + (x.userEditedTimestampUsec || '') };
  };
  /** WhatsApp-Chatexport (.txt): „[12.03.26, 14:05:09] Name: Text“ oder „12.03.26, 14:05 - Name: Text“. Der häufigste Absender gilt als du. */
  function fromWhatsApp(text, name) {
    const re = /^‎?\[?(\d{1,2})[./](\d{1,2})[./](\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\]?\s*(?:-\s*)?([^:]{1,40}):\s([\s\S]*)$/;
    const msgs = [];
    text.split(/\r?\n/).forEach(l => {
      const m = l.match(re);
      if (m) { const y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; msgs.push({ who: m[7].trim(), at: new Date(y, +m[2] - 1, +m[1], +m[4], +m[5], +(m[6] || 0)).getTime(), text: m[8] }); }
      else if (msgs.length && l.trim()) msgs[msgs.length - 1].text += '\n' + l;
    });
    if (msgs.length < 2) return [];
    const cnt = new Map(); msgs.forEach(m => cnt.set(m.who, (cnt.get(m.who) || 0) + 1));
    const others = [...new Set(msgs.map(m => m.who))];
    const me = S.db.settings.chatName && others.includes(S.db.settings.chatName) ? S.db.settings.chatName : [...cnt].sort((a, b) => b[1] - a[1])[0][0];
    const partner = others.filter(w => w !== me).join(', ') || name;
    return [{ source: 'whatsapp', thread: 'wa:' + name + ':' + msgs[0].at, title: 'WhatsApp mit ' + partner, created: msgs[0].at,
      messages: msgs.filter(m => !/^<(Medien|Media) (weggelassen|omitted)>$/.test(m.text.trim())).map(m => ({ role: m.who === me ? 'du' : 'ki', text: m.who === me ? m.text : `${m.who}: ${m.text}`, at: m.at })) }];
  }
  /** Telegram Desktop (result.json) */
  function fromTelegram(data) {
    const chats = data.chats ? data.chats.list : [data];
    const me = data.personal_information ? `user${data.personal_information.user_id}` : null;
    return chats.filter(c => c.messages && c.messages.length).map(c => {
      const txt = (t) => typeof t === 'string' ? t : (t || []).map(x => typeof x === 'string' ? x : x.text).join('');
      const ms = c.messages.filter(m => m.type === 'message' && txt(m.text).trim()).map(m => ({ role: me && m.from_id === me ? 'du' : 'ki', text: (me && m.from_id === me ? '' : (m.from || '') + ': ') + txt(m.text), at: Date.parse(m.date) || null }));
      return ms.length ? { source: 'telegram', thread: 'tg:' + c.id, title: 'Telegram: ' + (c.name || 'Chat'), created: ms[0].at || Date.now(), messages: ms } : null;
    }).filter(Boolean);
  }
  /** X/Twitter-Archiv (tweets.js) und Mastodon (outbox.json): jeder eigene Beitrag als Notiz */
  function fromTweets(text) {
    const arr = JSON.parse(text.replace(/^[^=[]*=\s*/, ''));
    return arr.map(x => x.tweet || x).filter(t => t.full_text && !/^RT @/.test(t.full_text)).map(t => ({ text: `${t.full_text.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')}\n\n#x`, created: Date.parse(t.created_at) || Date.now(), key: 'x:' + t.id_str }));
  }
  const fromMastodon = (data) => (data.orderedItems || []).filter(a => a.type === 'Create' && a.object && a.object.content).map(a => ({ text: `${stripHtml(a.object.content)}\n\n#mastodon`, created: Date.parse(a.published) || Date.now(), key: 'masto:' + a.object.id }));
  /** Browser-Lesezeichen (Netscape-Format, wie Firefox, Chrome und Safari es exportieren): eine Notiz je Lesezeichenordner */
  function fromBookmarks(html) {
    const groups = new Map(), stack = ['Lesezeichen'];
    html.replace(/<H3[^>]*>([\s\S]*?)<\/H3>|<\/DL>|<A\s([^>]*)>([\s\S]*?)<\/A>/gi, (m, h3, attrs, title) => {
      if (h3 !== undefined) { stack.push(stripHtml(h3)); return m; }
      if (/^<\/DL>/i.test(m)) { if (stack.length > 1) stack.pop(); return m; }
      const href = (attrs.match(/HREF="([^"]+)"/i) || [])[1]; if (!href || !/^https?:/i.test(href)) return m;
      const add = +(attrs.match(/ADD_DATE="(\d+)"/i) || [])[1] || 0;
      const k = stack.slice(1).join(' / ') || 'Allgemein'; if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push({ t: stripHtml(title) || href, href, add });
      return m;
    });
    return [...groups].map(([k, bs]) => ({ text: `# Lesezeichen: ${k}\n${bs.map(b => `- [${b.t.replace(/[[\]]/g, '')}](${b.href})`).join('\n')}\n\n#lesezeichen`, created: Math.min(...bs.map(b => b.add * 1000 || Date.now())), key: 'bm:' + k + ':' + bs.length }));
  }
  /** Kalender (.ics): jeder Termin als Notiz, Datum ist der Beginn */
  function fromIcs(text) {
    const un = text.replace(/\r?\n[ \t]/g, ''), out = [];
    const val = (blk, k) => { const m = blk.match(new RegExp('^' + k + '(?:;[^:\\n]*)?:(.*)$', 'm')); return m ? m[1].replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1').trim() : ''; };
    const when = (v) => { const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/); if (!m) return null; return m[7] ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)).getTime(); };
    (un.match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g) || []).forEach(b => {
      const t = when(val(b, 'DTSTART')); if (!t) return;
      const sum = val(b, 'SUMMARY') || 'Termin', loc = val(b, 'LOCATION'), desc = val(b, 'DESCRIPTION');
      const d = new Date(t), hm = /T\d/.test(val(b, 'DTSTART')) ? ', ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr' : '';
      out.push({ text: `# ${sum}\nTermin am ${d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}${hm}${loc ? '\nOrt: ' + loc : ''}${desc ? '\n\n' + desc : ''}\n\n#termin`, created: t, key: 'ics:' + (val(b, 'UID') || sum + t) });
    });
    return out;
  }
  /** Readwise-Export (CSV mit Highlight und Book Title): eine Notiz je Buch mit allen Markierungen */
  function fromReadwise(rows) {
    const h = rows[0].map(x => x.trim().toLowerCase()), col = (n) => h.indexOf(n);
    const hi = col('highlight'), bi = col('book title'), ai = col('book author'), ni = col('note'), di = col('highlighted at');
    const books = new Map();
    rows.slice(1).filter(r => (r[hi] || '').trim()).forEach(r => { const k = r[bi] || 'Ohne Titel'; if (!books.has(k)) books.set(k, { au: r[ai] || '', hs: [] }); books.get(k).hs.push({ t: r[hi].trim(), n: (r[ni] || '').trim(), d: Date.parse(r[di]) || 0 }); });
    return [...books].map(([b, x]) => ({ text: `# ${b}${x.au ? '\nvon ' + x.au : ''}\n\n${x.hs.map(y => `> ${y.t.replace(/\n/g, '\n> ')}${y.n ? '\n\n' + y.n : ''}`).join('\n\n')}\n\n#readwise`, created: Math.min(...x.hs.map(y => y.d || Date.now())), key: 'rw:' + b + ':' + x.hs.length }));
  }
  /** Anki-Export als Text (Vorderseite<Tab>Rückseite): wird zu einer Notiz mit Lernkarten-Zeilen */
  function fromAnki(text, name) {
    const ls = text.split(/\r?\n/).filter(l => l.trim() && !l.startsWith('#'));
    const cards = ls.map(l => l.split('\t')).filter(c => c.length >= 2 && c[0].trim() && c[1].trim()).map(c => `${stripHtml(c[0]).replace(/\s+/g, ' ').trim()} :: ${stripHtml(c[1]).replace(/\s+/g, ' ').trim()}`);
    return cards.length ? [{ text: `# Anki: ${name}\n${cards.join('\n')}\n\n#lernkarten`, created: Date.now(), key: 'anki:' + name + ':' + cards.length }] : [];
  }
  const isAnki = (t) => { const ls = t.split(/\r?\n/).filter(l => l.trim() && !l.startsWith('#')); return /^#separator:tab/im.test(t) || (ls.length >= 2 && ls.filter(l => /^[^\t]+\t[^\t]+/.test(l)).length / ls.length >= 0.8); };
  /** Simplenote (notes.json mit activeNotes) */
  const fromSimplenote = (data) => (data.activeNotes || []).filter(n => n.content && n.content.trim()).map(n => { const first = n.content.trim().split('\n')[0]; return { text: `${/^#/.test(first) ? '' : '# ' + first.slice(0, 80) + '\n'}${n.content.trim()}${(n.tags || []).length ? '\n\n' + n.tags.map(t => '#' + String(t).toLowerCase().replace(/\s+/g, '-')).join(' ') : ''}`, created: Date.parse(n.creationDate) || Date.now(), key: 'sn:' + (n.id || first) }; });
  /** Obsidian Canvas (.canvas): Textkarten, Links und Dateien einer Leinwand als eine Notiz */
  function fromCanvas(data, name) {
    const ns = (data.nodes || []).slice().sort((a, b) => (a.y - b.y) || (a.x - b.x));
    const label = (n) => n.type === 'text' ? n.text.split('\n')[0].replace(/^#+\s*/, '').slice(0, 60) : n.type === 'file' ? n.file : n.url || n.label || n.id;
    const byId = new Map(ns.map(n => [n.id, n]));
    const parts = ns.map(n => n.type === 'text' ? n.text.trim() : n.type === 'file' ? `[[${String(n.file).replace(/\.md$/, '').split('/').pop()}]]` : n.type === 'link' ? n.url : n.type === 'group' ? `## ${n.label || 'Gruppe'}` : '').filter(Boolean);
    const edges = (data.edges || []).map(e => byId.has(e.fromNode) && byId.has(e.toNode) ? `- ${label(byId.get(e.fromNode))} → ${label(byId.get(e.toNode))}${e.label ? ' (' + e.label + ')' : ''}` : '').filter(Boolean);
    return { text: `# Canvas: ${name}\n${parts.join('\n\n')}${edges.length ? '\n\n## Verbindungen\n' + edges.join('\n') : ''}`, created: Date.now(), key: 'canvas:' + name + ':' + ns.length };
  }
  /** Jupyter-Notebook (.ipynb): Markdown-Zellen als Text, Code-Zellen als Codeblock */
  function fromNotebook(data, name) {
    const lang = (data.metadata && data.metadata.kernelspec && data.metadata.kernelspec.language) || (data.metadata && data.metadata.language_info && data.metadata.language_info.name) || '';
    const src = (c) => Array.isArray(c.source) ? c.source.join('') : String(c.source || '');
    const body = (data.cells || []).map(c => c.cell_type === 'markdown' ? src(c).trim() : c.cell_type === 'code' && src(c).trim() ? '```' + lang + '\n' + src(c).trim() + '\n```' : '').filter(Boolean).join('\n\n');
    return { text: `${/^#\s/.test(body) ? '' : '# ' + name + '\n'}${body}`, created: Date.now(), key: 'nb:' + name + ':' + body.length };
  }
  /** Pocket-Export (ril_export.html): eine Notiz je Liste (ungelesen, archiviert) */
  function fromPocket(html) {
    const out = [];
    html.replace(/<h1>([^<]*)<\/h1>\s*<ul>([\s\S]*?)<\/ul>/gi, (m, h, ul) => {
      const items = [...ul.matchAll(/<a\s[^>]*href="([^"]+)"[^>]*time_added="(\d+)"[^>]*(?:tags="([^"]*)")?[^>]*>([\s\S]*?)<\/a>/gi)].map(x => ({ u: x[1], t: +x[2] * 1000, tags: (x[3] || '').split(',').filter(Boolean), title: stripHtml(x[4]) || x[1] }));
      if (items.length) out.push({ text: `# Pocket: ${stripHtml(h)}\n${items.map(i => `- [${i.title.replace(/[[\]]/g, '')}](${i.u})${i.tags.length ? ' ' + i.tags.map(t => '#' + t.replace(/\s+/g, '-')).join(' ') : ''}`).join('\n')}\n\n#pocket`, created: Math.min(...items.map(i => i.t || Date.now())), key: 'pocket:' + h + ':' + items.length });
      return m;
    });
    return out;
  }
  /** Goodreads-Bibliothek (CSV): je Buch eine Notiz mit Bewertung, Lesedatum und Rezension */
  function fromGoodreads(rows) {
    const h = rows[0].map(x => x.trim().toLowerCase()), c = (n) => h.indexOf(n);
    const T = c('title'), Au = c('author'), R = c('my rating'), D = c('date read'), Ad = c('date added'), Rv = c('my review'), Sh = c('exclusive shelf');
    return rows.slice(1).filter(r => (r[T] || '').trim()).map(r => {
      const stars = +(r[R] || 0), d = Date.parse((r[D] || r[Ad] || '').replace(/\//g, '-')) || Date.now();
      const shelf = { read: 'gelesen', 'to-read': 'will ich lesen', 'currently-reading': 'lese ich gerade' }[(r[Sh] || '').trim()] || (r[Sh] || '').trim();
      return { text: `# ${r[T].trim()}\nvon ${(r[Au] || 'unbekannt').trim()}${stars ? '\nBewertung: ' + '★'.repeat(stars) + '☆'.repeat(5 - stars) : ''}${shelf ? '\nRegal: ' + shelf : ''}${(r[Rv] || '').trim() ? '\n\n' + stripHtml(r[Rv].replace(/<br\s*\/?>/gi, '\n')) : ''}\n\n#buch`, created: d, key: 'gr:' + r[T] + ':' + (r[Au] || '') };
    });
  }
  /** Untertitel und Transkripte (.srt, .vtt): Zeitstempel weg, Text zu Absätzen */
  function fromSubtitles(text, name) {
    const lines = text.replace(/\r/g, '').split('\n').filter(l => l.trim() && !/^WEBVTT|^NOTE\b|^\d+$|-->|^(Kind|Language):/.test(l.trim())).map(l => l.replace(/<[^>]+>/g, '').trim());
    const dedup = lines.filter((l, i) => l !== lines[i - 1]);
    const paras = []; let cur = '';
    dedup.forEach(l => { cur += (cur ? ' ' : '') + l; if (/[.!?…]$/.test(l) && cur.length > 300) { paras.push(cur); cur = ''; } });
    if (cur) paras.push(cur);
    return { text: `# ${name}\n${paras.join('\n\n')}\n\n#transkript`, created: Date.now(), key: 'sub:' + name + ':' + text.length };
  }
  /** E-Mail (.eml): Betreff, Absender, Datum, Textteil */
  function fromEml(raw, name) {
    const [head, ...rest] = raw.replace(/\r/g, '').split(/\n\n/); const H = head.replace(/\n[ \t]+/g, ' ');
    const hv = (k) => { const m = H.match(new RegExp('^' + k + ':\\s*(.*)$', 'im')); return m ? decodeWord(m[1].trim()) : ''; };
    let body = rest.join('\n\n');
    const bm = (H.match(/boundary="?([^";\n]+)"?/i) || [])[1];
    const decode = (part, hdr) => {
      if (/quoted-printable/i.test(hdr)) { part = part.replace(/=\n/g, ''); const bytes = []; for (let i = 0; i < part.length; i++) { if (part[i] === '=' && /^[0-9A-F]{2}$/i.test(part.substr(i + 1, 2))) { bytes.push(parseInt(part.substr(i + 1, 2), 16)); i += 2; } else bytes.push(...new TextEncoder().encode(part[i])); } part = new TextDecoder().decode(new Uint8Array(bytes)); }
      else if (/base64/i.test(hdr)) { try { part = new TextDecoder().decode(Uint8Array.from(atob(part.replace(/\s+/g, '')), ch => ch.charCodeAt(0))); } catch (_) { /* bleibt */ } }
      return /text\/html/i.test(hdr) ? stripHtml(part) : part;
    };
    if (bm) {
      const parts = body.split('--' + bm).map(x => x.replace(/^\n/, '')).filter(x => x.trim() && !x.startsWith('--'));
      const pick = parts.find(x => /content-type:\s*text\/plain/i.test(x.split('\n\n')[0])) || parts.find(x => /content-type:\s*text\/html/i.test(x.split('\n\n')[0])) || '';
      const [ph, ...pb] = pick.split('\n\n'); body = decode(pb.join('\n\n'), ph);
    } else body = decode(body, H);
    return { text: `# ${hv('Subject') || name}\nVon: ${hv('From')}${hv('To') ? '\nAn: ' + hv('To') : ''}\n\n${body.trim()}\n\n#email`, created: Date.parse(hv('Date')) || Date.now(), key: 'eml:' + (hv('Message-ID') || name) };
  }
  /** RFC-2047-Kodierung in Kopfzeilen (=?UTF-8?B?…?= und =?UTF-8?Q?…?=) */
  function decodeWord(s) {
    return s.replace(/=\?([\w-]+)\?([BQ])\?([^?]*)\?=/gi, (m, cs, enc, txt) => {
      try {
        const bytes = enc.toUpperCase() === 'B' ? Uint8Array.from(atob(txt), c => c.charCodeAt(0)) : new Uint8Array(txt.replace(/_/g, ' ').replace(/=([0-9A-F]{2})/gi, (x, h) => String.fromCharCode(parseInt(h, 16))).split('').map(c => c.charCodeAt(0)));
        return new TextDecoder(cs).decode(bytes);
      } catch (_) { return txt; }
    }).replace(/\?=\s+=\?/g, '');
  }
  /** Kontakte (.vcf): je Kontakt eine Notiz */
  function fromVcf(text) {
    const un = text.replace(/\r?\n[ \t]/g, '');
    return (un.match(/BEGIN:VCARD[\s\S]*?END:VCARD/gi) || []).map(c => {
      const all = (k) => [...c.matchAll(new RegExp('^' + k + '(?:;[^:\\n]*)?:(.*)$', 'gim'))].map(m => m[1].replace(/\\([,;\\])/g, '$1').replace(/\\n/gi, ' ').trim()).filter(Boolean);
      const fn = all('FN')[0] || (all('N')[0] || '').split(';').slice(0, 2).reverse().join(' ').trim() || 'Kontakt';
      const rows = [['Organisation', all('ORG').map(x => x.replace(/;/g, ', '))], ['Rolle', all('TITLE')], ['Telefon', all('TEL')], ['E-Mail', all('EMAIL')], ['Adresse', all('ADR').map(a => a.split(';').filter(Boolean).join(', '))], ['Geburtstag', all('BDAY')], ['Notiz', all('NOTE')]].filter(r => r[1].length);
      return { text: `# ${fn}\n${rows.map(([k, v]) => `${k}: ${v.join(', ')}`).join('\n')}\n\n#kontakt`, created: Date.now(), key: 'vcf:' + fn + ':' + (all('UID')[0] || all('TEL')[0] || '') };
    });
  }
  /** Datum aus Dateinamen wie Obsidian- und Logseq-Tagesnotizen: 2024-01-31.md, 2024_01_31.md */
  S.dateFromName = (n) => { const m = String(n).match(/(?:^|\/)(\d{4})[-_.](\d{2})[-_.](\d{2})(?:\.\w+)?$/); if (!m) return null; const t = new Date(+m[1], +m[2] - 1, +m[3], 12).getTime(); return isNaN(t) ? null : t; };
  /** Gemeinsame Form für Chats zwischen Menschen: wer am meisten schreibt (oder settings.chatName), ist du. */
  function humanChat(source, thread, title, msgs) {
    msgs = msgs.filter(m => m.text && m.text.trim()).sort((a, b) => (a.at || 0) - (b.at || 0));
    if (!msgs.length) return null;
    const cnt = new Map(); msgs.forEach(m => cnt.set(m.who, (cnt.get(m.who) || 0) + 1));
    const names = [...cnt.keys()], me = S.db.settings.chatName && names.includes(S.db.settings.chatName) ? S.db.settings.chatName : [...cnt].sort((a, b) => b[1] - a[1])[0][0];
    return { source, thread, title, created: msgs[0].at || Date.now(), messages: msgs.map(m => ({ role: m.who === me ? 'du' : 'ki', text: m.who === me ? m.text : `${m.who}: ${m.text}`, at: m.at || null })) };
  }
  /** Facebook und Instagram speichern UTF-8 als Latin-1-Escapes: „FÃ¼r“ wird „Für“ */
  const fbFix = (t) => { try { return decodeURIComponent(escape(t)); } catch (_) { return t; } };
  /** Facebook Messenger und Instagram (message_1.json) */
  function fromMessenger(data, name) {
    const title = fbFix(data.title || (data.participants || []).map(p => fbFix(p.name)).join(', ') || 'Chat');
    const c = humanChat('messenger', 'fb:' + (data.thread_path || title), 'Messenger: ' + title, (data.messages || []).map(m => ({ who: fbFix(m.sender_name || '?'), at: m.timestamp_ms, text: fbFix(m.content || '') })));
    return c ? [c] : [];
  }
  /** DiscordChatExporter (JSON) */
  function fromDiscord(data) {
    const t = `Discord: ${(data.guild && data.guild.name) || ''}${data.channel ? ' #' + data.channel.name : ''}`.trim();
    const c = humanChat('discord', 'dc:' + ((data.channel && data.channel.id) || t), t, (data.messages || []).map(m => ({ who: (m.author && (m.author.nickname || m.author.name)) || '?', at: Date.parse(m.timestamp) || null, text: m.content || '' })));
    return c ? [c] : [];
  }
  /** Slack-Export: je Kanal ein Ordner mit einer JSON-Datei pro Tag */
  function fromSlack(arr, name) {
    const parts = name.split('/'), day = (parts.pop() || '').replace(/\.json$/i, ''), ch = parts.pop() || 'Kanal';
    const c = humanChat('slack', 'sl:' + ch + ':' + day, `Slack: #${ch}, ${day}`, arr.filter(m => m.type === 'message' && !m.subtype).map(m => ({ who: (m.user_profile && (m.user_profile.real_name || m.user_profile.display_name)) || m.user_name || m.user || '?', at: Math.round(parseFloat(m.ts) * 1000) || null, text: (m.text || '').replace(/<(https?:[^|>]+)\|?([^>]*)>/g, (x, u, l) => l ? `[${l}](${u})` : u) })));
    return c ? [c] : [];
  }
  /** RSS 2.0 und Atom: jeder Artikel eine Notiz */
  function fromFeed(xml) {
    const tag = (b, ...ks) => { for (const k of ks) { const m = b.match(new RegExp(`<${k}[^>]*>([\\s\\S]*?)</${k}>`, 'i')); if (m) return m[1].replace(/^<!\[CDATA\[|\]\]>$/g, '').trim(); } return ''; };
    const feed = stripHtml(tag(xml.replace(/<(item|entry)[\s\S]*$/i, ''), 'title')) || 'Feed';
    return (xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) || []).map(b => {
      const link = tag(b, 'link') || (b.match(/<link[^>]*href="([^"]+)"/i) || [])[1] || '';
      const body = stripHtml(tag(b, 'content:encoded', 'content', 'description', 'summary'));
      const t = stripHtml(tag(b, 'title')) || body.slice(0, 60) || 'Artikel';
      return { text: `# ${t}\n${body}${link ? '\n\n' + link : ''}\n\nAus dem Feed „${feed}“ #feed`, created: Date.parse(tag(b, 'pubDate', 'published', 'updated', 'dc:date')) || Date.now(), key: 'feed:' + (tag(b, 'guid', 'id') || link || t) };
    });
  }
  /** Joplin (RAW-Export): Titel, Text, darunter Metadaten mit id, created_time und type_ (1 = Notiz) */
  const isJoplin = (t) => /\n\nid: [0-9a-f]{32}\n[\s\S]*\ntype_: \d+\s*$/.test(t);
  function fromJoplin(t) {
    const i = t.search(/\n\nid: [0-9a-f]{32}\n/); const meta = t.slice(i + 2), body = t.slice(0, i);
    if (!/^type_: 1\s*$/m.test(meta)) return null;
    const mv = (k) => (meta.match(new RegExp('^' + k + ': (.*)$', 'm')) || [])[1] || '';
    const [title, ...rest] = body.split('\n');
    return { text: `# ${title.trim()}\n${rest.join('\n').trim()}`, created: Date.parse(mv('user_created_time') || mv('created_time')) || Date.now(), key: 'joplin:' + mv('id') };
  }
  /** TiddlyWiki (JSON-Export der Tiddler) */
  function fromTiddly(arr) {
    const tw = (v) => { const m = String(v || '').match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})/); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : null; };
    return arr.filter(x => x.title && x.text && !/^\$:\//.test(x.title)).map(x => {
      const tags = (String(x.tags || '').match(/\[\[[^\]]+\]\]|\S+/g) || []).map(t => '#' + t.replace(/^\[\[|\]\]$/g, '').toLowerCase().replace(/\s+/g, '-'));
      return { text: `# ${x.title}\n${x.text.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '[[$2]]').replace(/^!!! (.*)$/gm, '### $1').replace(/^!! (.*)$/gm, '## $1').replace(/^\* /gm, '- ').replace(/''([^']+)''/g, '**$1**')}${tags.length ? '\n\n' + tags.join(' ') : ''}`, created: tw(x.created) || tw(x.modified) || Date.now(), key: 'tw:' + x.title };
    });
  }
  /** Zotero (CSV-Export): je Titel eine Notiz mit Autor, Jahr, Kurzfassung, Link */
  function fromZotero(rows) {
    const h = rows[0].map(x => x.trim().toLowerCase()), c = (n) => h.indexOf(n);
    const T = c('title'), Au = c('author'), Y = c('publication year'), Ab = c('abstract note'), U = c('url'), Tg = c('manual tags'), It = c('item type'), D = c('date added'), Pub = c('publication title');
    return rows.slice(1).filter(r => (r[T] || '').trim()).map(r => ({ text: `# ${r[T].trim()}\n${[r[Au] && 'Autoren: ' + r[Au], r[Y] && 'Jahr: ' + r[Y], r[Pub] && 'Erschienen in: ' + r[Pub], r[It] && 'Art: ' + r[It]].filter(Boolean).join('\n')}${(r[Ab] || '').trim() ? '\n\n' + r[Ab].trim() : ''}${r[U] ? '\n\n' + r[U] : ''}\n\n#literatur${(r[Tg] || '').split(';').map(t => t.trim()).filter(Boolean).map(t => ' #' + t.toLowerCase().replace(/\s+/g, '-')).join('')}`, created: Date.parse(r[D]) || Date.now(), key: 'zot:' + r[T] + ':' + (r[Y] || '') }));
  }
  /** Codex-CLI-Sitzungen (~/.codex/sessions/…/rollout-*.jsonl): neueres Format mit payload, älteres direkt. */
  function fromCodex(lines, fileName) {
    let id = null, cwd = null, start = null;
    const messages = [];
    for (const line of lines) {
      if (!line.trim()) continue;
      let o; try { o = JSON.parse(line); } catch (_) { continue; }
      const pl = o.payload || o;
      if (o.type === 'session_meta' || (pl.id && pl.timestamp && !pl.role)) { id = id || pl.id; cwd = cwd || pl.cwd; start = start || Date.parse(pl.timestamp); continue; }
      if (pl.type !== 'message' || !['user', 'assistant'].includes(pl.role)) continue;
      const text = (Array.isArray(pl.content) ? pl.content.filter(c => /text/.test(c.type)).map(c => c.text).join('\n') : String(pl.content || '')).trim();
      if (!text || text.startsWith('<environment_context') || text.startsWith('<user_instructions')) continue;
      messages.push({ role: pl.role === 'user' ? 'du' : 'ki', text, at: o.timestamp ? Date.parse(o.timestamp) : null });
    }
    if (!messages.length) return [];
    const first = messages.find(m => m.role === 'du') || messages[0];
    const project = cwd ? cwd.split(/[\\/]/).filter(Boolean).pop() : null;
    return [{ source: 'codex', thread: 'codex:' + (id || fileName), title: (project ? project + ': ' : '') + first.text.split('\n')[0].slice(0, 70), created: messages[0].at || start || Date.now(), messages }];
  }
  const isCodex = (name, lines) => /\.codex[\\/]|rollout-/.test(name) || lines.slice(0, 5).some(l => /"type":"(session_meta|response_item)"/.test(l));

  function transcript(c) {
    const human = S.HUMAN_SOURCES.includes(c.source);
    return c.messages.map(m => m.role === 'du' ? `Du: ${m.text}` : human ? m.text : `KI: ${m.text}`).join('\n\n');
  }

  /** Nimmt eine Liste von File-Objekten entgegen und legt neue Einträge an. */
  async function importFiles(files) {
    const log = { added: 0, skipped: 0, updated: 0, kinds: {}, errors: [] };
    const db = S.db;
    const threads = new Set(db.entries.map(e => e.thread).filter(Boolean));
    const fileKeys = new Set(db.entries.map(e => e.file).filter(Boolean));
    const fresh = [], grown = [];
    const note = (kind) => { log.kinds[kind] = (log.kinds[kind] || 0) + 1; };

    const addChat = (c) => {
      if (threads.has(c.thread)) {
        // Ein Verlauf, der seit dem letzten Import gewachsen ist (z. B. eine laufende Claude-Code-Sitzung), wird ergänzt.
        const old = db.entries.find(e => e.thread === c.thread);
        if (old && old.messages && c.messages.length > old.messages.length) { grown.push({ id: old.id, c }); log.updated++; }
        else log.skipped++;
        return;
      }
      threads.add(c.thread);
      // Ausschlussregeln schon beim Import anwenden
      if (db.rules.some(r => !r.role && r.source === c.source)) { log.skipped++; return; }
      fresh.push(S.makeEntry({ text: transcript(c), created: c.created, source: c.source, messages: c.messages, thread: c.thread, title: c.title }));
      log.added++; note(S.SOURCES[c.source]);
    };

    const addNote = (n, kind) => {
      if (fileKeys.has(n.key)) { log.skipped++; return; }
      fileKeys.add(n.key);
      if (!n.text.trim()) return;
      fresh.push(S.makeEntry({ text: n.text.trim(), created: n.created, source: 'datei', file: n.key }));
      log.added++; note(kind);
    };
    if (S.unzip) {
      const out = [];
      for (const f of files) {
        if (!/\.zip$/i.test(f.name)) { out.push(f); continue; }
        try { out.push(...(await S.unzip(f))); note('ZIP'); } catch (err) { log.errors.push(`${f.name}: ${err.message}`); }
      }
      files = out;
    }
    for (const f of files) {
      const name = f.webkitRelativePath || f.name;
      try {
        if (/(^|\/)tweets?\.js$/i.test(name)) { fromTweets(await f.text()).forEach(n => addNote(n, 'X/Twitter')); continue; }
        if (/\.txt$/i.test(name) && !/clippings/i.test(name)) {
          const t = await f.text();
          if (/^\u200e?\[?\d{1,2}[./]\d{1,2}[./]\d{2,4},?\s+\d{1,2}:\d{2}/.test(t.trim())) { const r = fromWhatsApp(t, f.name.replace(/\.txt$/i, '')); if (r.length) { r.forEach(addChat); continue; } }
        }
        if (/\.jsonl$/i.test(name)) {
          const lines = (await f.text()).split('\n');
          (isCodex(name, lines) ? fromCodex(lines, name) : fromClaudeCode(lines, name)).forEach(addChat);
        } else if (/\.json$/i.test(name)) {
          const data = JSON.parse(await f.text());
          if (data && Array.isArray(data.participants) && Array.isArray(data.messages)) { fromMessenger(data, name).forEach(addChat); continue; }
          if (data && data.channel && Array.isArray(data.messages) && data.messages.some(m => m.author)) { fromDiscord(data).forEach(addChat); continue; }
          if (data && Array.isArray(data.activeNotes)) { fromSimplenote(data).forEach(n => addNote(n, 'Simplenote')); continue; }
          if (data && data.orderedItems) { fromMastodon(data).forEach(n => addNote(n, 'Mastodon')); continue; }
          if (data && (data.chats || (data.messages && data.type && data.id))) { fromTelegram(data).forEach(addChat); continue; }
          if (data && !Array.isArray(data) && (data.textContent !== undefined || data.listContent) && (data.userEditedTimestampUsec || data.createdTimestampUsec)) { addNote(fromKeep(data, name), 'Google Keep'); continue; }
          if (data && data.sediment_encrypted) {
            if (!S.decryptBackup) { log.errors.push(`${name}: verschlüsselte Sicherung, Entschlüsselung nicht verfügbar`); continue; }
            try { const plain = await S.decryptBackup(data); log.added += restoreBackup(plain); note('verschlüsselte Sicherung'); }
            catch (err) { log.errors.push(`${name}: ${err.message}`); }
            continue;
          }
          if (data && Array.isArray(data.entries) && data.entries.length && data.entries[0].creationDate && !data.entries[0].original) { fromDayOne(data).forEach(n => addNote(n, 'Day One')); continue; }
          if (data && (Array.isArray(data.entries) || Array.isArray(data.notes))) {
            const r = restoreBackup(data); log.added += r; note('Sicherung'); continue;
          }
          const arr = Array.isArray(data) ? data : [];
          if (arr.length && arr.some(x => x && x.type === 'message' && x.ts)) fromSlack(arr, name).forEach(addChat);
          else if (arr.length && arr.some(x => x && x.title && typeof x.text === 'string' && /^\d{14,17}$/.test(String(x.created || x.modified || '')))) fromTiddly(arr).forEach(n => addNote(n, 'TiddlyWiki'));
          else if (arr.length && arr[0].mapping) fromChatGPT(arr).forEach(addChat);
          else if (arr.length && arr[0].chat_messages) fromClaude(arr).forEach(addChat);
          else if (arr.length && arr.some(x => x && x.header && x.time)) fromGemini(arr).forEach(addChat);
          else if (arr.length && arr[0].title && Array.isArray(arr[0].children)) fromRoam(arr).forEach(n => addNote(n, 'Roam'));
          else log.errors.push(`${name}: unbekanntes JSON-Format`);
        } else if (/\.enex$/i.test(name)) { fromEnex(await f.text()).forEach(n => addNote(n, 'Evernote'));
        } else if (/\.opml$/i.test(name)) { fromOpml(await f.text()).forEach(n => addNote(n, 'OPML'));
        } else if (/\.csv$/i.test(name)) {
          const txt = await f.text(), rows = parseCsv(txt.replace(/^\ufeff/, ''));
          if (rows.length > 1 && rows[0].some(x => /^item type$/i.test(x.trim())) && rows[0].some(x => /^title$/i.test(x.trim()))) { fromZotero(rows).forEach(n => addNote(n, 'Zotero')); continue; }
          if (rows.length > 1 && rows[0].some(x => /^my rating$/i.test(x.trim())) && rows[0].some(x => /^title$/i.test(x.trim()))) { fromGoodreads(rows).forEach(n => addNote(n, 'Goodreads')); continue; }
          if (rows.length > 1 && rows[0].some(x => /^highlight$/i.test(x.trim())) && rows[0].some(x => /^book title$/i.test(x.trim()))) { fromReadwise(rows).forEach(n => addNote(n, 'Readwise')); continue; }
          const r = fromCsv(txt);
          if (!r) log.errors.push(`${name}: keine Spalte „text“, „inhalt“ oder „notiz“ gefunden`); else r.forEach(n => addNote(n, 'CSV'));
        } else if (/\.canvas$/i.test(name)) { addNote(fromCanvas(JSON.parse(await f.text()), f.name.replace(/\.canvas$/i, '')), 'Canvas');
        } else if (/\.ipynb$/i.test(name)) { addNote(fromNotebook(JSON.parse(await f.text()), f.name.replace(/\.ipynb$/i, '')), 'Jupyter');
        } else if (/\.(xml|rss|atom)$/i.test(name)) {
          const x = await f.text();
          if (/<(rss|feed)\b/i.test(x.slice(0, 2000))) fromFeed(x).forEach(n => addNote(n, 'Feed')); else log.errors.push(`${name}: kein RSS- oder Atom-Feed`);
        } else if (/\.(srt|vtt)$/i.test(name)) { addNote(fromSubtitles(await f.text(), f.name.replace(/\.\w+$/, '')), 'Untertitel');
        } else if (/\.eml$/i.test(name)) { addNote(fromEml(await f.text(), f.name.replace(/\.eml$/i, '')), 'E-Mail');
        } else if (/\.vcf$/i.test(name)) { fromVcf(await f.text()).forEach(n => addNote(n, 'Kontakte'));
        } else if (/\.ics$/i.test(name)) { fromIcs(await f.text()).forEach(n => addNote(n, 'Kalender'));
        } else if (/\.html?$/i.test(name) && /<title>\s*Pocket Export/i.test(await f.slice(0, 600).text())) { fromPocket(await f.text()).forEach(n => addNote(n, 'Pocket'));
        } else if (/\.html?$/i.test(name) && /NETSCAPE-Bookmark-file/i.test(await f.slice(0, 400).text())) { fromBookmarks(await f.text()).forEach(n => addNote(n, 'Lesezeichen'));
        } else if (/\.html?$/i.test(name)) {
          const h = await f.text(), title = stripHtml((h.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '') || f.name.replace(/\.\w+$/, '');
          addNote({ text: `# ${title}\n${stripHtml((h.match(/<body[^>]*>([\s\S]*)<\/body>/i) || [, h])[1])}`, created: f.lastModified, key: `${name}|${f.size}|${f.lastModified}` }, 'HTML');
        } else if (/clippings\.txt$/i.test(name)) { fromKindle(await f.text()).forEach(n => addNote(n, 'Kindle'));
        } else if (/\.(md|markdown|txt)$/i.test(name)) {
          const key = `${name}|${f.size}|${f.lastModified}`;
          if (fileKeys.has(key)) { log.skipped++; continue; }
          fileKeys.add(key);
          let text = (await f.text()).replace(/^---\n[\s\S]*?\n---\n/, '');
          if (/\.md$/i.test(name) && isJoplin(text)) { fileKeys.delete(key); const n = fromJoplin(text); if (n) addNote(n, 'Joplin'); continue; }
          if (/\.txt$/i.test(name) && isAnki(text)) { fileKeys.delete(key); fromAnki(text, f.name.replace(/\.txt$/i, '')).forEach(n => addNote(n, 'Anki')); continue; }
          // Notion hängt eine 32-stellige Kennung an Dateinamen und Links: weg damit, Links zwischen Seiten werden [[Verweise]]
          const notion = /\s[0-9a-f]{32}\.md$/i.test(f.name);
          const base = f.name.replace(/\.\w+$/, '').replace(/\s[0-9a-f]{32}$/i, '');
          if (notion) { text = text.replace(/\[([^\]]+)\]\((?!https?:)[^)]*?%20[0-9a-f]{32}\.md\)/gi, '[[$1]]'); }
          if (!/^\s*#/.test(text)) text = `# ${base}\n${text}`;
          if (!text.trim()) continue;
          fresh.push(S.makeEntry({ text: text.trim(), created: S.dateFromName(name) || f.lastModified, source: 'datei', file: key }));
          log.added++; note(notion ? 'Notion' : 'Datei');
        }
      } catch (err) { log.errors.push(`${name}: ${err.message}`); }
    }
    if (fresh.length || grown.length) S.mutate(`Import (${fresh.length + grown.length})`, d => {
      d.entries.push(...fresh);
      for (const g of grown) {
        const e = d.entries.find(x => x.id === g.id);
        if (!e) continue;
        e.messages = g.c.messages; e.original = transcript(g.c);
        if (g.c.title && !e.title) e.title = g.c.title;
      }
    });
    return log;
  }

  function restoreBackup(data) {
    const have = new Set(S.db.entries.map(e => e.id));
    let n = 0;
    S.mutate('Sicherung einspielen', d => {
      if (data.notes) data.notes.forEach(x => { d.entries.push(S.makeEntry({ text: x.text, created: x.created })); n++; });
      if (data.entries) {
        data.entries.forEach(e => { if (!have.has(e.id)) { d.entries.push(e); n++; } });
        Object.assign(d.derived, data.derived || {});
        (data.folders || []).forEach(f => { if (!d.folders.some(x => x.id === f.id)) d.folders.push(f); });
        (data.spaces || []).forEach(s => { if (!d.spaces.some(x => x.id === s.id)) d.spaces.push(s); });
        (data.rules || []).forEach(r => d.rules.push(r));
        Object.assign(d.livingFiles, data.livingFiles || {});
      }
    });
    return n;
  }

  S.importFiles = importFiles;
  /** Für die Live-Aufzeichnung: Text mit Dateinamen wie eine abgelegte Datei behandeln. */
  S.importText = (name, text) => importFiles([{ name, webkitRelativePath: name, size: text.length, lastModified: Date.now(), text: async () => text }]);
})();
