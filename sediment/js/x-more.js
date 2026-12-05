/* Erweiterungen 4: Aufgaben und offene Fragen, abhakbare Aufgaben, Sortierung und Dichte,
   Mehrfachauswahl, Versionsvergleich, unverlinkte Erwähnungen, Gliederung, Schreibhilfen. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const TASK = /^(\s*[-*]\s+)\[( |x|X)\]\s+(.*)$/;

  // ---------- Aufgaben ----------
  /** Alle Aufgaben eines Eintrags mit ihrer laufenden Nummer im Text. */
  function tasksOf(e) {
    if (e.messages) return [];
    const out = []; let n = 0;
    S.current(e).split('\n').forEach((l, line) => { const m = l.match(TASK); if (m) out.push({ n: n++, line, done: m[2] !== ' ', text: m[3], due: dueOf(m[3], e.created) }); });
    return out;
  }
  /** Fälligkeit aus „@2026-12-10“, „@10.12.2026“ oder „@10.12.“ (Jahr des Eintrags, bei Vergangenheit das folgende). */
  function dueOf(text, created) {
    let m = text.match(/@(\d{4})-(\d\d)-(\d\d)\b/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]).getTime();
    m = text.match(/@(\d{1,2})\.(\d{1,2})\.(\d{4})?/);
    if (!m) return null;
    let y = m[3] ? +m[3] : new Date(created).getFullYear();
    let t = new Date(y, +m[2] - 1, +m[1]).getTime();
    if (!m[3] && t < created - 864e5) t = new Date(y + 1, +m[2] - 1, +m[1]).getTime();
    return t;
  }
  S.dueOf = dueOf;
  const dueLabel = (t) => {
    const d0 = new Date(); d0.setHours(0, 0, 0, 0);
    const days = Math.round((t - d0.getTime()) / 864e5);
    const txt = days === 0 ? 'heute' : days === 1 ? 'morgen' : days === -1 ? 'gestern' : days < 0 ? `seit ${-days} Tagen` : days < 14 ? `in ${days} Tagen` : new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' });
    return `<span class="due ${days < 0 ? 'over' : days <= 2 ? 'soon' : ''}">${txt}</span>`;
  };
  S.tasksOf = tasksOf;
  /** Hakt die n-te Aufgabe ab oder wieder auf. Legt eine neue Version an. */
  S.toggleTask = (id, n) => {
    const e = S.db.entries.find(x => x.id === id); if (!e) return;
    let k = 0;
    const text = S.current(e).split('\n').map(l => { const m = l.match(TASK); if (!m) return l; if (k++ !== n) return l; return `${m[1]}[${m[2] === ' ' ? 'x' : ' '}] ${m[3]}`; }).join('\n');
    S.mutate('Aufgabe abgehakt', () => S.addVersion(e, text, 'du', 'Aufgabe abgehakt'));
  };
  function questionsOf(e) {
    if (e.messages) return [];
    return S.current(e).replace(/^#.*$/gm, '').split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(s => s.endsWith('?') && s.length > 12 && s.length < 240);
  }
  function viewAufgaben() {
    const { esc, fmtDate, num } = A(), ui = A().ui;
    const mode = ui.taskMode || 'offen';
    const list = A().shown();
    let html = '', count = 0;
    if (mode === 'fragen') {
      const rows = list.flatMap(e => questionsOf(e).map(q => ({ e, q }))).sort((a, b) => b.e.created - a.e.created);
      count = rows.length;
      html = rows.slice(0, 300).map(r => `<div class="task"><span class="qmark">?</span><span class="tt">${esc(r.q)}</span><button class="link" data-id="${r.e.id}">${esc(S.titleOf(r.e))} · ${fmtDate(r.e.created)}</button></div>`).join('');
    } else {
      const groups = new Map();
      const d0 = new Date(); d0.setHours(0, 0, 0, 0); const horizon = d0.getTime() + 8 * 864e5;
      if (mode === 'faellig') {
        const rows = list.flatMap(e => tasksOf(e).filter(t => !t.done && t.due != null && t.due < horizon).map(t => ({ e, t }))).sort((a, b) => a.t.due - b.t.due);
        count = rows.length;
        html = rows.map(({ e, t }) => `<label class="task"><input type="checkbox" data-act="task-toggle" data-eid="${e.id}" data-n="${t.n}"><span class="tt">${dueLabel(t.due)} ${esc(t.text)}</span><button class="link" data-id="${e.id}">${esc(S.titleOf(e))}</button></label>`).join('');
      }
      if (mode !== 'faellig') list.forEach(e => tasksOf(e).forEach(t => {
        if (mode === 'offen' && t.done) return; if (mode === 'erledigt' && !t.done) return;
        const f = S.folderOf(e.id); if (!groups.has(f)) groups.set(f, []); groups.get(f).push({ e, t }); count++;
      }));
      if (mode !== 'faellig') html = [...groups].sort((a, b) => b[1].length - a[1].length).map(([f, rows]) => `<h2 class="sub"><i class="dotc" style="background:${S.folderColor(f)}"></i>${esc(S.folderName(f))} <small>${rows.length}</small></h2>` +
        rows.sort((a, b) => b.e.created - a.e.created).map(({ e, t }) => `<label class="task ${t.done ? 'done' : ''}"><input type="checkbox" ${t.done ? 'checked' : ''} data-act="task-toggle" data-eid="${e.id}" data-n="${t.n}"><span class="tt">${t.due != null && !t.done ? dueLabel(t.due) + ' ' : ''}${esc(t.text)}</span><button class="link" data-id="${e.id}">${esc(S.titleOf(e))} · ${fmtDate(e.created)}</button></label>`).join('')).join('');
    }
    $('#taskSegs').innerHTML = [['offen', 'Offen'], ['faellig', 'Fällig und überfällig'], ['erledigt', 'Erledigt'], ['alle', 'Alle Aufgaben'], ['fragen', 'Offene Fragen']].map(([k, l]) => `<button class="seg-btn ${mode === k ? 'on' : ''}" data-act="task-mode" data-m="${k}">${l}</button>`).join('');
    $('#taskMeta').textContent = `${num(count)} ${mode === 'fragen' ? 'Fragen' : 'Aufgaben'}`;
    $('#taskOut').innerHTML = html || `<div class="empty">${mode === 'fragen' ? 'Keine Fragen in deinen Notizen.' : 'Keine Aufgaben. Schreib <code>- [ ] …</code> in eine Notiz.'}</div>`;
  }
  S.actions['task-mode'] = (el, ds) => { A().ui.taskMode = ds.m; viewAufgaben(); };
  S.actions['task-toggle'] = (el, ds, ev) => { ev.preventDefault(); S.toggleTask(ds.eid, +ds.n); };

  // ---------- Sortierung und Dichte der Notizen ----------
  const words = (e) => (S.textOf(e).match(/\S+/g) || []).length;
  S.sorters = {
    neu: (a, b) => b.created - a.created,
    alt: (a, b) => a.created - b.created,
    lang: (a, b) => words(b) - words(a),
    kurz: (a, b) => words(a) - words(b),
    titel: (a, b) => S.titleOf(a).localeCompare(S.titleOf(b), 'de'),
    verknuepft: (a, b) => (S.idx.related.get(b.id) || []).length - (S.idx.related.get(a.id) || []).length,
    bearbeitet: (a, b) => ((b.versions.at(-1) || {}).at || b.created) - ((a.versions.at(-1) || {}).at || a.created),
  };

  // ---------- Mehrfachauswahl ----------
  const sel = new Set();
  S.selection = sel;
  function renderBulk() {
    const bar = $('#bulkBar'); if (!bar) return;
    document.querySelectorAll('#noteList .card').forEach(c => c.classList.toggle('picked', sel.has(c.dataset.id)));
    bar.hidden = !sel.size;
    if (!sel.size) return;
    const { esc } = A();
    bar.innerHTML = `<b>${sel.size} ausgewählt</b>
      <select id="bulkFolder" aria-label="In Ordner legen"><option value="">In Ordner legen …</option><option value="inbox">Eingang</option>${S.db.folders.map(f => `<option value="${f.id}">${esc(f.name)}</option>`).join('')}</select>
      <input id="bulkTag" placeholder="+ Schlagwort" aria-label="Schlagwort für alle">
      <button data-act="bulk-pin">Anheften</button><button data-act="bulk-show">Im Kern zeigen</button><button data-act="bulk-md">Als Markdown</button><button data-act="bulk-merge">Zusammenführen</button><button data-act="bulk-hide">Ausblenden</button><button data-act="bulk-archive">Archivieren</button><button data-act="bulk-trash">In den Papierkorb</button><button data-act="bulk-zip">Als ZIP</button><button data-act="bulk-docx">Als Word</button><button data-act="bulk-shop">Einkaufsliste</button><select id="bulkColor" aria-label="Markieren"><option value="">Markieren …</option>${Object.keys(S.COLORS || {}).map(c => `<option value="${c}">${c}</option>`).join('')}<option value="-">Markierung entfernen</option></select><button class="link" data-act="bulk-clear">Auswahl aufheben</button>`;
    $('#bulkFolder').addEventListener('change', (ev) => {
      const v = ev.target.value; if (!v) return;
      S.mutate(`${sel.size} Einträge einsortiert`, d => sel.forEach(id => { d.derived[id] = { ...(d.derived[id] || {}), folder: v === 'inbox' ? null : v, by: 'du', inboxByUser: v === 'inbox' }; }));
    });
    $('#bulkColor').addEventListener('change', (ev) => { const v = ev.target.value; if (!v) return; S.mutate(v === '-' ? `Markierung entfernt (${sel.size})` : `${sel.size} markiert: ${v}`, d => sel.forEach(id => { const x = d.derived[id] = d.derived[id] || {}; if (v === '-') delete x.color; else x.color = v; })); });
    $('#bulkTag').addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter') return;
      const t = ev.target.value.trim().replace(/^#/, '').toLowerCase().replace(/\s+/g, '-'); if (!t) return;
      S.mutate(`Schlagwort für ${sel.size}`, d => sel.forEach(id => { const x = d.derived[id] = d.derived[id] || {}; x.userTags = [...new Set([...(x.userTags || []), t])]; }));
    });
  }
  S.actions['bulk-clear'] = () => { sel.clear(); renderBulk(); };
  S.bulkSel = sel; S.renderBulk = () => renderBulk();
  S.actions['bulk-all'] = () => { document.querySelectorAll('#noteList .card').forEach(c => sel.add(c.dataset.id)); renderBulk(); };
  S.actions['bulk-pin'] = () => S.mutate(`${sel.size} angeheftet`, d => { d.pins = [...new Set([...sel, ...(d.pins || [])])]; });
  S.actions['bulk-show'] = () => { S.UI.show({ ids: [...sel], label: 'Deine Auswahl' }); };
  S.actions['bulk-hide'] = () => { const n = sel.size; S.mutate(`${n} ausgeblendet`, d => d.entries.forEach(e => { if (sel.has(e.id)) e.excluded = true; })); sel.clear(); renderBulk(); };
  S.actions['bulk-md'] = () => {
    const list = [...sel].map(id => S.idx.byId.get(id)).filter(Boolean).sort((a, b) => a.created - b.created);
    A().download(`sediment-auswahl-${A().dayKey(Date.now())}.md`, list.map(e => `## ${S.titleOf(e)}\n*${new Date(e.created).toLocaleString('de-DE')} · ${S.folderName(S.folderOf(e.id))}*\n\n${S.textOf(e).replace(/^#\s.*\n/, '')}\n`).join('\n'), 'text/markdown');
  };

  // ---------- Versionsvergleich ----------
  /** Wortweiser Vergleich über die längste gemeinsame Teilfolge. */
  S.diffWords = (a, b) => {
    const x = a.split(/(\s+)/), y = b.split(/(\s+)/);
    if (x.length * y.length > 4e6) return [['=', b]];
    const m = x.length, n = y.length, L = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
    for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const out = []; let i = 0, j = 0;
    const push = (op, t) => { const last = out[out.length - 1]; if (last && last[0] === op) last[1] += t; else out.push([op, t]); };
    while (i < m && j < n) { if (x[i] === y[j]) { push('=', x[i]); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) push('-', x[i++]); else push('+', y[j++]); }
    while (i < m) push('-', x[i++]); while (j < n) push('+', y[j++]);
    return out;
  };
  S.actions['ver-diff'] = (el, ds) => {
    const e = S.idx.byId.get(A().ui.openId), i = +ds.i, esc = A().esc;
    const before = i === 0 ? e.original : e.versions[i - 1].text, after = e.versions[i].text;
    const d = S.diffWords(before, after);
    const add = d.filter(p => p[0] === '+').reduce((s, p) => s + (p[1].match(/\S+/g) || []).length, 0), del = d.filter(p => p[0] === '-').reduce((s, p) => s + (p[1].match(/\S+/g) || []).length, 0);
    $('#verView').innerHTML = `<div class="diffhead">Version ${i + 2} gegenüber ${i === 0 ? 'Original' : 'Version ' + (i + 1)}: <ins>+${add}</ins> <del>−${del}</del> Wörter</div><div class="diff">${d.map(([op, t]) => op === '=' ? esc(t) : op === '+' ? `<ins>${esc(t)}</ins>` : `<del>${esc(t)}</del>`).join('')}</div>`;
  };

  // ---------- Eintrag: Aufgaben abhaken, Kennzahlen, Gliederung, Erwähnungen, Werkzeuge ----------
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function mentions(e) {
    const title = S.titleOf(e).trim();
    if (title.length < 5) return [];
    const re = new RegExp(`(^|[^\\wäöüß\\[])${reEsc(title)}(?![\\wäöüß\\]])`, 'i');
    return S.idx.active.filter(x => x.id !== e.id && !x.messages && re.test(S.textOf(x)) && !S.textOf(x).toLowerCase().includes(`[[${title.toLowerCase()}]]`)).slice(0, 12);
  }
  S.mentions = mentions;
  S.hooks.entryPanel.push((e, box) => {
    const { esc, num } = A();
    // Aufgaben in der Vorschau abhakbar machen
    const ts = tasksOf(e); let k = 0;
    box.querySelectorAll('.prose li').forEach(li => {
      const m = li.innerHTML.match(/^\[( |x|X)\]\s*/); if (!m || k >= ts.length) return;
      const n = ts[k++].n;
      li.classList.add('tli'); li.innerHTML = `<input type="checkbox" ${m[1] !== ' ' ? 'checked' : ''} data-act="task-toggle" data-eid="${e.id}" data-n="${n}"> ` + li.innerHTML.slice(m[0].length);
    });
    const w = (S.textOf(e).match(/\S+/g) || []).length;
    const head = box.querySelector('.ehead');
    if (head) head.insertAdjacentHTML('beforeend', `<span class="estat">${num(w)} Wörter · ${Math.max(1, Math.round(w / 230))} min</span>`);
    const acts = box.querySelector('.eactions');
    if (acts) acts.insertAdjacentHTML('beforeend', `<button data-act="entry-md">Herunterladen</button>${e.messages ? '' : '<button data-act="entry-dup">Als neue Notiz kopieren</button>'}<button data-act="entry-print">Drucken</button>`);
    const heads = e.messages ? [] : [...S.current(e).matchAll(/^(#{2,4})\s+(.+)$/gm)];
    const prose = box.querySelector('.prose');
    if (heads.length >= 2 && prose) prose.insertAdjacentHTML('beforebegin', `<nav class="outline"><span class="lbl">Gliederung</span>${heads.map(h => `<span class="ol${h[1].length}">${esc(h[2])}</span>`).join('')}</nav>`);
    box.querySelectorAll('.versions li').forEach((li, idx) => { if (idx > 0) li.insertAdjacentHTML('beforeend', ` <button class="link" data-act="ver-diff" data-i="${idx - 1}">Unterschiede</button>`); });
    const ms = e.messages ? [] : mentions(e);
    if (ms.length) box.insertAdjacentHTML('beforeend', `<section><h4>Unverlinkte Erwähnungen</h4>${ms.map(x => `<div class="rel"><a data-id="${x.id}"><span>${esc(S.titleOf(x))}</span></a><button class="link" data-act="link-mention" data-src="${x.id}">Verlinken</button></div>`).join('')}</section>`);
  });
  S.actions['link-mention'] = (el, ds) => {
    const target = S.idx.byId.get(A().ui.openId), title = S.titleOf(target);
    const x = S.db.entries.find(y => y.id === ds.src);
    const re = new RegExp(`(^|[^\\wäöüß\\[])(${reEsc(title)})(?![\\wäöüß\\]])`, 'i');
    const text = S.current(x).replace(re, (m, pre, t) => `${pre}[[${t}]]`);
    S.mutate('Verlinkt: ' + title, () => S.addVersion(x, text, 'du', `Verweis auf „${title}“`));
  };
  S.actions['entry-md'] = () => {
    const e = S.idx.byId.get(A().ui.openId);
    A().download(S.titleOf(e).replace(/[^\wäöüÄÖÜß -]+/g, '').trim().slice(0, 80) + '.md', `---\ndatum: ${new Date(e.created).toISOString()}\nordner: ${S.folderName(S.folderOf(e.id))}\nquelle: ${S.SOURCES[e.source]}\n---\n${S.textOf(e)}\n`, 'text/markdown');
  };
  S.actions['entry-dup'] = () => {
    const e = S.idx.byId.get(A().ui.openId);
    const n = S.makeEntry({ text: S.current(e).replace(/^(#\s*)?(.+)/, (m, h, t) => `# ${t.replace(/^#\s*/, '')} (Kopie)`), source: 'notiz' });
    S.mutate('Kopie angelegt', d => d.entries.push(n)); S.UI.openEntry(n.id);
  };
  S.actions['entry-print'] = () => { document.body.classList.add('print-entry'); window.print(); setTimeout(() => document.body.classList.remove('print-entry'), 500); };

  // ---------- Schreiben: Vorschau, Fokus, Datum, [[-Vervollständigung ----------
  function setupWriterExtras() {
    const w = $('#writer'); if (!w || $('#wTools')) return;
    $('#tplBar').insertAdjacentHTML('afterend', `<div id="wTools" class="row wrap tpl"><button class="seg-btn" data-act="w-preview">Vorschau</button><button class="seg-btn" data-act="w-focus">Fokus</button><button class="seg-btn" data-act="w-date">Datum einfügen</button><button class="seg-btn" data-act="w-task">Aufgabe</button><button class="seg-btn" data-act="w-link">Verweis [[ ]]</button></div>`);
    w.insertAdjacentHTML('afterend', '<div id="wPreview" class="prose wpreview" hidden></div><div id="wSuggest" class="wsuggest" hidden></div>');
    const sug = $('#wSuggest');
    let items = [], pick = 0;
    const close = () => { sug.hidden = true; items = []; };
    w.addEventListener('input', () => {
      const before = w.value.slice(0, w.selectionStart), m = before.match(/\[\[([^\]\n]{0,40})$/);
      if (!m) return close();
      const q = m[1].toLowerCase();
      items = S.idx.active.filter(e => !e.messages && S.titleOf(e).toLowerCase().includes(q)).map(e => S.titleOf(e)).filter((t, i, a) => a.indexOf(t) === i).slice(0, 7);
      if (!items.length) return close();
      pick = 0; sug.hidden = false;
      sug.innerHTML = items.map((t, i) => `<button data-sug="${i}" class="${i ? '' : 'on'}">${A().esc(t)}</button>`).join('');
      if (!$('#wPreview').hidden) $('#wPreview').innerHTML = A().md(w.value);
    });
    const accept = (i) => {
      const t = items[i]; if (!t) return;
      const pos = w.selectionStart, before = w.value.slice(0, pos), start = before.lastIndexOf('[[');
      const after = w.value.slice(pos).replace(/^[^\]\n]*\]\]/, '');
      w.value = w.value.slice(0, start) + `[[${t}]]` + after; w.selectionStart = w.selectionEnd = start + t.length + 4;
      close(); w.dispatchEvent(new Event('input')); w.focus();
    };
    w.addEventListener('keydown', (ev) => {
      if (!sug.hidden && items.length) {
        if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); pick = (pick + (ev.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; sug.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === pick)); return; }
        if (ev.key === 'Enter' || ev.key === 'Tab') { ev.preventDefault(); ev.stopImmediatePropagation(); accept(pick); return; }
        if (ev.key === 'Escape') { close(); return; }
      }
      if ((ev.ctrlKey || ev.metaKey) && ev.shiftKey && ev.key.toLowerCase() === 'd') { ev.preventDefault(); S.actions['w-date'](); }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'b') { ev.preventDefault(); wrap('**'); }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'i') { ev.preventDefault(); wrap('*'); }
    }, true);
    sug.addEventListener('mousedown', (ev) => { const b = ev.target.closest('[data-sug]'); if (b) { ev.preventDefault(); accept(+b.dataset.sug); } });
    w.addEventListener('input', () => { if (!$('#wPreview').hidden) $('#wPreview').innerHTML = A().md(w.value); });
  }
  const insert = (t) => { const w = $('#writer'); w.focus(); document.execCommand('insertText', false, t); };
  function wrap(m) {
    const w = $('#writer'), a = w.selectionStart, b = w.selectionEnd, s = w.value.slice(a, b);
    w.setRangeText(m + s + m, a, b, s ? 'end' : 'start'); if (!s) w.selectionStart = w.selectionEnd = a + m.length;
    w.dispatchEvent(new Event('input'));
  }
  S.actions['w-date'] = () => insert(new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ', ' + new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }));
  S.actions['w-task'] = () => { const w = $('#writer'); insert((w.selectionStart && w.value[w.selectionStart - 1] !== '\n' ? '\n' : '') + '- [ ] '); };
  S.actions['w-link'] = () => { insert('[['); $('#writer').dispatchEvent(new Event('input')); };
  S.actions['w-preview'] = (el) => { const p = $('#wPreview'); p.hidden = !p.hidden; el.classList.toggle('on', !p.hidden); if (!p.hidden) p.innerHTML = A().md($('#writer').value); };
  S.actions['w-focus'] = (el) => { const on = document.body.classList.toggle('focus-mode'); el.classList.toggle('on', on); };

  // ---------- Tabellen: Achsen tauschen ----------
  S.actions['table-swap'] = () => { const t = A().ui.table; S.UI.setTable({ rows: t.cols, cols: t.rows }); };

  // ---------- Einbau ----------
  S.hooks.ready.push(() => {
    A().VIEWS.aufgaben = viewAufgaben;
    A().ui.noteSort = A().ui.noteSort || 'neu';
    setupWriterExtras();
    const sortSel = $('#noteSort');
    sortSel.addEventListener('change', () => { A().ui.noteSort = sortSel.value; A().render(); });
    const dens = $('#noteDense');
    dens.checked = !!S.db.settings.dense; document.body.classList.toggle('dense', dens.checked);
    dens.addEventListener('change', () => { S.setSetting('dense', dens.checked); document.body.classList.toggle('dense', dens.checked); });
    // Strg/Umschalt-Klick wählt Karten aus, statt sie zu öffnen
    $('#noteList').addEventListener('click', (ev) => {
      const c = ev.target.closest('.card[data-id]');
      if (!c || !(ev.ctrlKey || ev.metaKey || ev.shiftKey)) return;
      ev.preventDefault(); ev.stopPropagation();
      sel.has(c.dataset.id) ? sel.delete(c.dataset.id) : sel.add(c.dataset.id);
      renderBulk();
    }, true);
    S.hooks.afterRender.push(() => { if (A().ui.view === 'notizen') { renderBulk(); $('#noteSort').value = A().ui.noteSort; } if (A().ui.view !== 'schreiben') document.body.classList.remove('focus-mode'); });
    A().render();
  });
})();
