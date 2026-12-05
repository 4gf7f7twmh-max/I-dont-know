/* Erweiterungen 19: Bearbeiten im Schreibfeld. Zeilen verschieben und duplizieren, Block einrücken, Tabellen
   (einfügen, ausrichten, Zeilen und Spalten, sortieren, Tab zwischen Zellen), Überschriften und Aufgaben per Taste,
   Markierung umschließen, Link, Fußnote, Suchen und Ersetzen, Cursorposition. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const W = () => $('#writer');
  const fire = (w) => w.dispatchEvent(new Event('input'));
  function msg(t) { const s = $('#lineMsg'); if (!s) return; s.textContent = t; clearTimeout(msg.t); msg.t = setTimeout(() => { s.textContent = ''; }, 3000); }
  /** Anfang und Ende der Zeilen, die die Markierung berührt. */
  function lineSpan(v, a, b) { const s = v.lastIndexOf('\n', a - 1) + 1; let e = v.indexOf('\n', b > a && v[b - 1] === '\n' ? b - 1 : b); if (e < 0) e = v.length; return [s, e]; }
  function replaceRange(w, s, e, text, selA, selB) { w.setRangeText(text, s, e); w.setSelectionRange(selA, selB == null ? selA : selB); fire(w); }

  // ---------- Zeilen ----------
  S.editMoveLines = (v, a, b, dir) => {
    const [s, e] = lineSpan(v, a, b), block = v.slice(s, e);
    if (dir < 0) { if (s === 0) return null; const ps = v.lastIndexOf('\n', s - 2) + 1, prev = v.slice(ps, s - 1); return { v: v.slice(0, ps) + block + '\n' + prev + v.slice(e), a: a - (s - ps), b: b - (s - ps) }; }
    if (e >= v.length) return null; let ne = v.indexOf('\n', e + 1); if (ne < 0) ne = v.length; const next = v.slice(e + 1, ne); return { v: v.slice(0, s) + next + '\n' + block + v.slice(ne), a: a + next.length + 1, b: b + next.length + 1 };
  };
  S.editDuplicate = (v, a, b, dir) => { const [s, e] = lineSpan(v, a, b), block = v.slice(s, e); const off = dir > 0 ? block.length + 1 : 0; return { v: v.slice(0, e) + '\n' + block + v.slice(e), a: a + off, b: b + off }; };
  S.editIndent = (v, a, b, out) => {
    const [s, e] = lineSpan(v, a, b), lines = v.slice(s, e).split('\n'); let first = 0, total = 0;
    const res = lines.map((l, i) => { if (out) { const n = (l.match(/^( {1,2}|\t)/) || [''])[0].length; if (i === 0) first = -n; total -= n; return l.slice(n); } if (!l.length && lines.length > 1) return l; if (i === 0) first = 2; total += 2; return '  ' + l; }).join('\n');
    return { v: v.slice(0, s) + res + v.slice(e), a: Math.max(s, a + first), b: b + total };
  };
  S.editJoin = (v, a, b) => { const [s, e] = lineSpan(v, a, b); let ee = e; if (a === b || v.slice(s, e).indexOf('\n') < 0) { if (e >= v.length) return null; ee = v.indexOf('\n', e + 1); if (ee < 0) ee = v.length; } const part = v.slice(s, ee).split('\n'); const res = part.map((l, i) => i ? l.replace(/^\s*([-*]\s+(\[[ xX]\]\s+)?|\d+\.\s+|>\s?)?/, '').trim() : l.replace(/\s+$/, '')).filter((l, i) => i === 0 || l).join(' '); return { v: v.slice(0, s) + res + v.slice(ee), a: s + part[0].replace(/\s+$/, '').length, b: s + part[0].replace(/\s+$/, '').length }; };
  S.editHeading = (line, n) => { const body = line.replace(/^#{1,6}\s+/, ''); return n ? '#'.repeat(n) + ' ' + body : body; };
  S.editTask = (line) => { const m = line.match(/^(\s*)[-*]\s+\[([ xX])\]\s+(.*)$/); if (m) return `${m[1]}- [${m[2] === ' ' ? 'x' : ' '}] ${m[3]}`; const l = line.match(/^(\s*)(?:[-*]|\d+\.)\s+(.*)$/); if (l) return `${l[1]}- [ ] ${l[2]}`; const sp = line.match(/^\s*/)[0]; return `${sp}- [ ] ${line.slice(sp.length)}`; };
  function onLine(fn) { const w = W(), v = w.value, a = w.selectionStart, [s, e] = lineSpan(v, a, a), line = v.slice(s, e), r = fn(line); if (r === line) return; const d = r.length - line.length; replaceRange(w, s, e, r, Math.max(s, a + d)); }

  // ---------- Tabellen ----------
  const isRow = (l) => /^\s*\|.*\|\s*$/.test(l);
  const isSep = (l) => /^\s*\|(\s*:?-+:?\s*\|)+\s*$/.test(l);
  const cellsOf = (l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map(c => c.trim());
  /** Tabelle um die Position pos: Zeilenbereich, Zellen, Zeile und Spalte des Cursors. */
  S.tableAt = (v, pos) => {
    const lines = v.split('\n'); let off = 0, li = 0; for (; li < lines.length; li++) { if (pos <= off + lines[li].length) break; off += lines[li].length + 1; }
    if (li >= lines.length || !isRow(lines[li])) return null;
    let s = li, e = li; while (s > 0 && isRow(lines[s - 1])) s--; while (e < lines.length - 1 && isRow(lines[e + 1])) e++;
    if (e - s < 1 || !isSep(lines[s + 1])) return null;
    const start = lines.slice(0, s).reduce((a, l) => a + l.length + 1, 0), end = start + lines.slice(s, e + 1).join('\n').length;
    const rows = lines.slice(s, e + 1).map(cellsOf), col = Math.max(0, (lines[li].slice(0, pos - off).match(/(?<!\\)\|/g) || []).length - 1);
    return { start, end, rows, row: li - s, col: Math.min(col, rows[0].length - 1), lineStart: off };
  };
  const alignOf = (c) => /^:-+:$/.test(c) ? 'c' : /-+:$/.test(c) ? 'r' : /^:-+/.test(c) ? 'l' : '';
  /** Spalten auf gleiche Breite bringen; Ausrichtung aus der Trennzeile bleibt. */
  S.formatTable = (rows) => {
    const n = Math.max(...rows.map(r => r.length)), R = rows.map(r => Array.from({ length: n }, (_, i) => r[i] || '')), al = R[1].map(alignOf);
    const wd = Array.from({ length: n }, (_, i) => Math.max(3, ...R.map((r, j) => j === 1 ? 3 : [...r[i]].length)));
    const pad = (t, w, a) => { const k = w - [...t].length; return a === 'r' ? ' '.repeat(k) + t : a === 'c' ? ' '.repeat(Math.floor(k / 2)) + t + ' '.repeat(Math.ceil(k / 2)) : t + ' '.repeat(k); };
    return R.map((r, j) => '| ' + (j === 1 ? wd.map((w, i) => al[i] === 'c' ? ':' + '-'.repeat(w - 2) + ':' : al[i] === 'r' ? '-'.repeat(w - 1) + ':' : al[i] === 'l' ? ':' + '-'.repeat(w - 1) : '-'.repeat(w)) : r.map((c, i) => pad(c, wd[i], al[i]))).join(' | ') + ' |').join('\n');
  };
  S.formatTablesIn = (text) => { let n = 0; const lines = text.split('\n'), out = []; let inCode = false; for (let i = 0; i < lines.length; i++) { if (/^```/.test(lines[i])) inCode = !inCode; if (!inCode && isRow(lines[i]) && i + 1 < lines.length && isSep(lines[i + 1])) { let e = i + 1; while (e + 1 < lines.length && isRow(lines[e + 1])) e++; const f = S.formatTable(lines.slice(i, e + 1).map(cellsOf)); if (f !== lines.slice(i, e + 1).join('\n')) n++; out.push(f); i = e; continue; } out.push(lines[i]); } return { text: out.join('\n'), geaendert: n }; };
  function tableOp(op) {
    const w = W(), t = S.tableAt(w.value, w.selectionStart);
    if (op === 'insert') { const a = w.selectionStart, pre = a && w.value[a - 1] !== '\n' ? '\n\n' : '', tb = '| Spalte 1 | Spalte 2 | Spalte 3 |\n| -------- | -------- | -------- |\n|          |          |          |'; replaceRange(w, a, w.selectionEnd, pre + tb + '\n', a + pre.length + 2, a + pre.length + 10); return msg('Tabelle eingefügt'); }
    if (!t) return msg('Cursor in eine Tabelle setzen.');
    let rows = t.rows.map(r => [...r]), row = t.row, col = t.col; const n = rows[0].length;
    if (op === 'row-add') { const at = Math.max(2, row + 1); rows.splice(at, 0, Array(n).fill('')); row = at; }
    if (op === 'col-add') { rows = rows.map((r, j) => { const c = [...r]; c.splice(col + 1, 0, j === 0 ? 'Neu' : j === 1 ? '---' : ''); return c; }); col++; }
    if (op === 'row-del') { if (row < 2 || rows.length < 4) return msg(row < 2 ? 'Kopfzeile bleibt.' : 'Die letzte Zeile bleibt.'); rows.splice(row, 1); row = Math.min(row, rows.length - 1); }
    if (op === 'col-del') { if (n < 2) return msg('Die letzte Spalte bleibt.'); rows = rows.map(r => r.filter((_, i) => i !== col)); col = Math.min(col, n - 2); }
    if (op === 'sort') { const body = rows.slice(2), num = body.every(r => !r[col] || /^-?[\d.,]+\s*%?€?$/.test(r[col])); const key = (r) => num ? parseFloat((r[col] || '').replace(/\./g, '').replace(',', '.')) || 0 : (r[col] || '').toLowerCase(); const asc = body.every((r, i) => !i || (num ? key(body[i - 1]) <= key(r) : String(key(body[i - 1])).localeCompare(key(r), 'de', { numeric: true }) <= 0)); body.sort((x, y) => (num ? key(x) - key(y) : String(key(x)).localeCompare(key(y), 'de', { numeric: true })) * (asc ? -1 : 1)); rows = [rows[0], rows[1], ...body]; msg(`Nach „${rows[0][col]}“ ${asc ? 'absteigend' : 'aufsteigend'} sortiert`); }
    const f = S.formatTable(rows), fl = f.split('\n'); let p = t.start; for (let i = 0; i < row; i++) p += fl[i].length + 1;
    const cellPos = p + fl[row].split('|').slice(0, col + 1).join('|').length + 2;
    replaceRange(w, t.start, t.end, f, cellPos); if (op !== 'sort') msg({ format: 'Tabelle ausgerichtet', 'row-add': 'Zeile eingefügt', 'col-add': 'Spalte eingefügt', 'row-del': 'Zeile gelöscht', 'col-del': 'Spalte gelöscht' }[op]);
  }
  S.actions['tbl'] = (el) => { const v = el.value; el.value = ''; if (v) tableOp(v); W().focus(); };
  /** Tab springt in die nächste Zelle, am Ende kommt eine neue Zeile dazu. */
  function tableTab(w, back) {
    const t = S.tableAt(w.value, w.selectionStart); if (!t) return false;
    let rows = t.rows, row = t.row, col = t.col;
    if (back) { if (--col < 0) { col = rows[0].length - 1; row--; if (row === 1) row = 0; } if (row < 0) { row = 0; col = 0; } }
    else { if (++col >= rows[0].length) { col = 0; row++; if (row === 1) row = 2; } if (row >= rows.length) rows = [...rows, Array(rows[0].length).fill('')]; }
    const g = S.formatTable(rows), gl = g.split('\n'); let p = t.start; for (let i = 0; i < row; i++) p += gl[i].length + 1;
    const cs = p + gl[row].split('|').slice(0, col + 1).join('|').length + 2, cellText = rows[row][col] || '';
    replaceRange(w, t.start, t.end, g, cs, cs + cellText.length); return true;
  }

  // ---------- Umschließen, Link, Fußnote ----------
  const PAIRS = { '(': ')', '[': ']', '{': '}', '"': '"', '„': '“', "'": "'", '*': '*', '_': '_', '`': '`', '~': '~', '=': '=' };
  S.addFootnote = (v, pos) => { const used = [...v.matchAll(/\[\^(\d+)\]/g)].map(m => +m[1]); const n = used.length ? Math.max(...used) + 1 : 1; const ref = `[^${n}]`, def = `[^${n}]: `; const nv = v.slice(0, pos) + ref + v.slice(pos); const tail = nv.replace(/\s+$/, ''); return { v: tail + (/\n\[\^\d+\]:.*$/.test(tail) ? '\n' : '\n\n') + def, caret: (tail + (/\n\[\^\d+\]:.*$/.test(tail) ? '\n' : '\n\n') + def).length, n }; };
  S.actions['footnote'] = () => { const w = W(), r = S.addFootnote(w.value, w.selectionEnd); w.value = r.v; w.setSelectionRange(r.caret, r.caret); w.focus(); fire(w); msg(`Fußnote ${r.n} angelegt, Text am Ende eingeben`); };
  function insertLink(w) {
    const a = w.selectionStart, b = w.selectionEnd, s = w.value.slice(a, b);
    if (/^https?:\/\/\S+$/.test(s)) return replaceRange(w, a, b, `[](${s})`, a + 1);
    const t = s || 'Linktext', r = `[${t}](https://)`; replaceRange(w, a, b, r, a + t.length + 3, a + t.length + 11);
  }

  // ---------- Suchen und Ersetzen im Schreibfeld ----------
  const F = { hits: [], i: -1 };
  function findRx() { const q = $('#wfFind').value; if (!q) return null; return new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g' + ($('#wfCase').checked ? '' : 'i')); }
  function findAll() { const rx = findRx(), v = W().value; F.hits = []; if (rx) { let m; while ((m = rx.exec(v))) { F.hits.push([m.index, m.index + m[0].length]); if (!m[0].length) rx.lastIndex++; } } $('#wfCount').textContent = rx ? (F.hits.length ? `${Math.max(0, F.i) + 1} von ${F.hits.length}` : 'kein Treffer') : ''; return F.hits; }
  function findNext(back) {
    const w = W(), h = findAll(); if (!h.length) return;
    const p = back ? w.selectionStart : w.selectionEnd; let i = back ? h.map(x => x[0] < p).lastIndexOf(true) : h.findIndex(x => x[0] >= p); if (i < 0) i = back ? h.length - 1 : 0;
    F.i = i; w.focus(); w.setSelectionRange(h[i][0], h[i][1]); const lh = parseFloat(getComputedStyle(w).lineHeight) || 24; w.scrollTop = Math.max(0, (w.value.slice(0, h[i][0]).split('\n').length - 4) * lh); $('#wfCount').textContent = `${i + 1} von ${h.length}`; $('#wfFind').focus();
  }
  S.actions['wf-next'] = () => findNext(false);
  S.actions['wf-prev'] = () => findNext(true);
  S.actions['wf-one'] = () => { const w = W(), rx = findRx(); if (!rx) return; const sel = w.value.slice(w.selectionStart, w.selectionEnd); if (sel && new RegExp('^' + rx.source + '$', rx.flags.replace('g', '')).test(sel)) { const a = w.selectionStart, r = $('#wfRepl').value; w.setRangeText(r, a, w.selectionEnd); w.setSelectionRange(a + r.length, a + r.length); fire(w); } findNext(false); };
  S.actions['wf-all'] = () => { const w = W(), rx = findRx(); if (!rx) return; const n = (w.value.match(rx) || []).length; if (!n) return; const r = $('#wfRepl').value; w.value = w.value.replace(rx, () => r); fire(w); findAll(); $('#wfCount').textContent = `${n} ersetzt`; };
  S.actions['wf-close'] = () => { $('#wFind').hidden = true; W().focus(); };
  function openFind(repl) { const b = $('#wFind'); b.hidden = false; const w = W(), s = w.value.slice(w.selectionStart, w.selectionEnd); if (s && s.length < 80 && !s.includes('\n')) $('#wfFind').value = s; $('#wfRepl').closest('.wfr').hidden = !repl && !$('#wfRepl').value; const f = repl && $('#wfFind').value ? $('#wfRepl') : $('#wfFind'); f.focus(); f.select(); findAll(); }

  // ---------- Statuszeile: Cursorposition und Vorkommen ----------
  S.cursorInfo = (v, a, b) => { const before = v.slice(0, a), line = before.split('\n').length, col = a - before.lastIndexOf('\n'); const sel = v.slice(a, b), out = { zeile: line, spalte: col, zeilen: v.split('\n').length }; if (sel && /^[\p{L}\d-]{2,40}$/u.test(sel)) { const rx = new RegExp(`(?<![\\p{L}\\d])${sel.replace(/[-]/g, '\\-')}(?![\\p{L}\\d])`, 'giu'); out.vorkommen = (v.match(rx) || []).length; out.wort = sel; } return out; };
  function status() { const w = W(), s = $('#wStatus'); if (!w || !s) return; const c = S.cursorInfo(w.value, w.selectionStart, w.selectionEnd); s.textContent = `Zeile ${c.zeile} von ${c.zeilen}, Spalte ${c.spalte}` + (c.vorkommen ? ` · „${c.wort}“ ${c.vorkommen}× im Text` : ''); }

  // ---------- Tasten ----------
  function keys(ev) {
    const w = ev.target; if (w.id !== 'writer') return;
    const sugOpen = [...document.querySelectorAll('.wsuggest')].some(x => !x.hidden && x.children.length);
    const done = () => { ev.preventDefault(); ev.stopImmediatePropagation(); };
    const apply = (r) => { if (!r) return; w.value = r.v; w.setSelectionRange(r.a, r.b); fire(w); };
    const ctrl = ev.ctrlKey || ev.metaKey;
    if (ev.altKey && !ctrl && (ev.key === 'ArrowUp' || ev.key === 'ArrowDown')) { done(); const d = ev.key === 'ArrowUp' ? -1 : 1; return apply(ev.shiftKey ? S.editDuplicate(w.value, w.selectionStart, w.selectionEnd, d) : S.editMoveLines(w.value, w.selectionStart, w.selectionEnd, d)); }
    if (ev.key === 'Tab' && !ctrl && !ev.altKey && !sugOpen) {
      if (tableTab(w, ev.shiftKey)) return done();
      const a = w.selectionStart, b = w.selectionEnd;
      if (ev.shiftKey || w.value.slice(a, b).includes('\n')) { done(); return apply(S.editIndent(w.value, a, b, ev.shiftKey)); }
      return;
    }
    if (ev.altKey && !ctrl && /^Digit[0-6]$/.test(ev.code)) { done(); const n = +ev.code.slice(5); return onLine(l => S.editHeading(l, n)); }
    if (ev.altKey && !ctrl && ev.code === 'KeyT') { done(); return onLine(S.editTask); }
    if (ev.altKey && !ctrl && ev.code === 'KeyJ') { done(); return apply(S.editJoin(w.value, w.selectionStart, w.selectionEnd)); }
    if (ev.altKey && !ctrl && ev.code === 'KeyL') { done(); return insertLink(w); }
    if (ev.altKey && !ctrl && ev.code === 'KeyG') { done(); const n = parseInt(prompt('Gehe zu Zeile:', ''), 10); if (!n) return; const ls = w.value.split('\n'), k = Math.min(Math.max(1, n), ls.length); const p = ls.slice(0, k - 1).reduce((x, l) => x + l.length + 1, 0); w.focus(); w.setSelectionRange(p, p); const lh = parseFloat(getComputedStyle(w).lineHeight) || 24; w.scrollTop = Math.max(0, (k - 4) * lh); return status(); }
    if (ctrl && !ev.altKey && !ev.shiftKey && (ev.key === 'f' || ev.key === 'h')) { done(); return openFind(ev.key === 'h'); }
    if (!ctrl && !ev.altKey && PAIRS[ev.key] && w.selectionStart !== w.selectionEnd) { done(); const a = w.selectionStart, b = w.selectionEnd, s = w.value.slice(a, b); return replaceRange(w, a, b, ev.key + s + PAIRS[ev.key], a + 1, b + 1); }
  }

  // ---------- KI ----------
  S.AI.run.tabellen_ausrichten = (a) => { const id = a.id || A().ui.openId, e = S.idx.byId.get(id) || S.db.entries.find(x => x.id === id); if (!e) return { fehler: 'Eintrag nicht gefunden' }; if (e.messages) return { fehler: 'Chat-Verläufe bleiben unverändert' }; const r = S.formatTablesIn(S.current(e)); if (!r.geaendert) return { ok: true, geaendert: 0, hinweis: 'Alle Tabellen sind schon ausgerichtet oder es gibt keine.' }; S.mutate('Tabellen ausrichten', () => S.addVersion(e, r.text, 'du', 'Tabellen ausgerichtet')); return { ok: true, geaendert: r.geaendert, titel: S.titleOf(e) }; };
  S.AI.localExtra.push((t, low, ctx) => { if (/^tabellen? ausrichten$/.test(low)) { const id = ctx && ctx.openId; if (!id) return 'Öffne zuerst einen Eintrag.'; const r = S.AI.run.tabellen_ausrichten({ id }); return r.fehler || (r.geaendert ? `${r.geaendert} ${r.geaendert === 1 ? 'Tabelle' : 'Tabellen'} in „${r.titel}“ ausgerichtet. Die alte Fassung liegt in den Versionen.` : r.hinweis); } return null; });

  // ---------- Einbau ----------
  S.hooks.ready.push(() => {
    const w = W(); if (!w) return;
    w.addEventListener('keydown', keys, true);
    ['keyup', 'click', 'select', 'input', 'focus'].forEach(k => w.addEventListener(k, status));
    const wt = $('#wTools'), m = $('#lineMsg'), html = '<select class="seg-btn" id="tblSel" title="Tabelle"><option value="">Tabelle …</option><option value="insert">Neue Tabelle</option><option value="format">Ausrichten</option><option value="row-add">Zeile darunter</option><option value="col-add">Spalte rechts</option><option value="row-del">Zeile löschen</option><option value="col-del">Spalte löschen</option><option value="sort">Nach dieser Spalte sortieren</option></select><button class="seg-btn" data-act="footnote" title="Fußnote an der Cursorstelle">Fußnote</button>';
    if (m) m.insertAdjacentHTML('beforebegin', html); else if (wt) wt.insertAdjacentHTML('beforeend', html);
    const sel = $('#tblSel'); if (sel) { sel.addEventListener('mousedown', () => { sel.dataset.pos = w.selectionStart; }); sel.addEventListener('change', () => { const p = +sel.dataset.pos; if (!isNaN(p)) w.setSelectionRange(p, p); S.actions['tbl'](sel); }); }
    w.insertAdjacentHTML('beforebegin', '<div id="wFind" class="wfind" hidden><div class="row"><input id="wfFind" class="field small" placeholder="Suchen" autocomplete="off"><label class="muted"><input type="checkbox" id="wfCase"> Aa</label><button data-act="wf-prev" title="Vorheriger Treffer">‹</button><button data-act="wf-next" title="Nächster Treffer">›</button><span id="wfCount" class="muted"></span><button class="link" data-act="wf-close" title="Schließen (Esc)">×</button></div><div class="row wfr"><input id="wfRepl" class="field small" placeholder="Ersetzen durch" autocomplete="off"><button data-act="wf-one">Ersetzen</button><button data-act="wf-all">Alle ersetzen</button></div></div>');
    w.insertAdjacentHTML('afterend', '<div id="wStatus" class="wstatus muted"></div>');
    $('#wfFind').addEventListener('input', () => { F.i = -1; findAll(); });
    $('#wfCase').addEventListener('change', () => findAll());
    $('#wFind').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); ev.target.id === 'wfRepl' ? S.actions['wf-one']() : findNext(ev.shiftKey); } if (ev.key === 'Escape') { ev.stopPropagation(); S.actions['wf-close'](); } if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && (ev.key === 'h' || ev.key === 'f')) { ev.preventDefault(); openFind(ev.key === 'h'); } });
    status();
    const help = $('#help .helpbox'); if (help) { const grid = help.querySelector('div') || help; grid.insertAdjacentHTML('beforeend', '<span><kbd>Alt</kbd><kbd>↑</kbd> / <kbd>↓</kbd></span><span>Zeile verschieben, mit <kbd>Umschalt</kbd> duplizieren</span><span><kbd>Tab</kbd> / <kbd>Umschalt</kbd><kbd>Tab</kbd></span><span>Einrücken, ausrücken, in Tabellen nächste Zelle</span><span><kbd>Alt</kbd><kbd>1</kbd> … <kbd>6</kbd>, <kbd>0</kbd></span><span>Überschrift setzen, entfernen</span><span><kbd>Alt</kbd><kbd>T</kbd></span><span>Zeile zur Aufgabe, abhaken</span><span><kbd>Alt</kbd><kbd>J</kbd></span><span>Zeilen verbinden</span><span><kbd>Alt</kbd><kbd>L</kbd></span><span>Link einfügen</span><span><kbd>Alt</kbd><kbd>G</kbd></span><span>Gehe zu Zeile</span><span><kbd>Strg</kbd><kbd>F</kbd> / <kbd>H</kbd></span><span>Suchen, ersetzen im Schreibfeld</span>'); }
  });
})();
