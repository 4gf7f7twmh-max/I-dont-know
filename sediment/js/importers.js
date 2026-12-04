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
    return c.messages.map(m => `${m.role === 'du' ? 'Du' : 'KI'}: ${m.text}`).join('\n\n');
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

    for (const f of files) {
      const name = f.webkitRelativePath || f.name;
      try {
        if (/\.jsonl$/i.test(name)) {
          const lines = (await f.text()).split('\n');
          (isCodex(name, lines) ? fromCodex(lines, name) : fromClaudeCode(lines, name)).forEach(addChat);
        } else if (/\.json$/i.test(name)) {
          const data = JSON.parse(await f.text());
          if (data && (Array.isArray(data.entries) || Array.isArray(data.notes))) {
            const r = restoreBackup(data); log.added += r; note('Sicherung'); continue;
          }
          const arr = Array.isArray(data) ? data : [];
          if (arr.length && arr[0].mapping) fromChatGPT(arr).forEach(addChat);
          else if (arr.length && arr[0].chat_messages) fromClaude(arr).forEach(addChat);
          else log.errors.push(`${name}: unbekanntes JSON-Format`);
        } else if (/\.(md|markdown|txt)$/i.test(name)) {
          const key = `${name}|${f.size}|${f.lastModified}`;
          if (fileKeys.has(key)) { log.skipped++; continue; }
          fileKeys.add(key);
          let text = (await f.text()).replace(/^---\n[\s\S]*?\n---\n/, '');
          const base = f.name.replace(/\.\w+$/, '');
          if (!/^\s*#/.test(text)) text = `# ${base}\n${text}`;
          if (!text.trim()) continue;
          fresh.push(S.makeEntry({ text: text.trim(), created: f.lastModified, source: 'datei', file: key }));
          log.added++; note('Datei');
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
