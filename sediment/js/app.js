/* Oberfläche: Ansichten, Seitenleiste, Eintragsdetails, KI-Panel. */
(() => {
  'use strict';
  S.hooks = S.hooks || { sidebar: [], entryPanel: [], afterRender: [], cardBadge: [], ready: [] };
  S.actions = S.actions || {};
  const runHooks = (k, ...a) => (S.hooks[k] || []).forEach(f => { try { f(...a); } catch (err) { console.error(k, err); } });
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtDate = (t) => new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' });
  const fmtLong = (t) => new Date(t).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const fmtTime = (t) => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const num = (n) => n.toLocaleString('de-DE');

  const PAL = {
    gold: { dark: ['#d4af37', '#c0c6cc', '#e8cf8e', '#c58a4a', '#e6e6e1', '#c9908f', '#a88b45', '#8f9aa5', '#f3e6c0', '#a9b8c8', '#b87333', '#9fa3ab'], light: ['#a8841e', '#6b737c', '#b8923a', '#8f5a2a', '#4a4f55', '#9a5f5e', '#7c6427', '#5d6874', '#c19a3e', '#56677a', '#8c5223', '#2d2f33'] },
    platin: { dark: ['#e6e6e1', '#c0c6cc', '#9fa3ab', '#d4af37', '#7d8590', '#f3e6c0', '#b0b7bf', '#8f9aa5', '#e8cf8e', '#a9b8c8', '#cfd3d8', '#6f757d'], light: ['#2d2f33', '#5d6874', '#6b737c', '#a8841e', '#4a4f55', '#7c6427', '#3d4248', '#56677a', '#8c7a4a', '#46525e', '#202226', '#6f757d'] },
  };
  const INBOX_COLOR = { dark: '#6a6d73', light: '#a4a7ad' };
  const theme = () => document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  S.PAL = PAL;
  S.colorAt = (i) => { const p = (PAL[S.db.settings.palette] || PAL.gold)[theme()]; return p[i % p.length]; };
  S.folderName = (id) => id === 'inbox' ? 'Eingang' : (S.db.folders.find(f => f.id === id) || {}).name || 'Eingang';
  S.folderColor = (id) => { const i = S.db.folders.findIndex(f => f.id === id); return i < 0 ? INBOX_COLOR[theme()] : S.colorAt(i); };
  S.spaceOf = (eid) => { const f = S.db.folders.find(x => x.id === S.folderOf(eid)); return f ? f.space : null; };
  S.spaceName = (sid) => (S.db.spaces.find(s => s.id === sid) || {}).name || 'Ohne Bereich';
  S.visible = () => S.idx.active.filter(e => !ui.space || S.spaceOf(e.id) === ui.space);

  const ui = { view: 'kern', lit: null, label: '', period: null, space: null, folder: null, openId: null, editId: null, table: { rows: 'ordner', cols: 'monat', form: 'wellen', filterDim: '', filterValue: '' }, akte: null, noteQuery: '', noteLimit: 120, panel: 'ki' };
  const inPeriod = (e) => !ui.period || (e.created >= ui.period.from && e.created < ui.period.to);
  const shown = () => S.visible().filter(inPeriod);

  // ---------- Steuerung, die auch die KI benutzt ----------
  S.UI = {
    show({ ids, label, from, to }) {
      ui.lit = new Set(ids); ui.label = label || '';
      if (from || to) ui.period = { from: from || 0, to: to || Date.now() + 864e5, label: periodLabel(from, to) };
      ui.folder = null;
      if (!['kern', 'notizen', 'zeitachse'].includes(ui.view)) ui.view = 'kern';
      render();
    },
    setPeriod(from, to, label) { ui.period = { from, to, label: label || periodLabel(from, to) }; ui.lit = null; ui.label = ''; render(); },
    clearView() { ui.lit = null; ui.label = ''; ui.period = null; ui.folder = null; render(); },
    go(v) { const map = { hinzufuegen: 'hinzufügen' }; ui.view = map[v] || v; render(); },
    openEntry(id) { ui.openId = id; ui.panel = 'eintrag'; renderPanel(); },
    closeEntry() { ui.openId = null; ui.panel = 'ki'; renderPanel(); },
    setTable(spec) { ui.table = { ...ui.table, ...spec }; ui.view = 'tabellen'; render(); },
    openId: () => ui.openId,
  };
  function periodLabel(from, to) {
    if (!from) return 'bis ' + fmtDate(to);
    return `${fmtDate(from)} – ${fmtDate(to - 1)}`;
  }

  // ---------- Rahmen ----------
  function renderSidebar() {
    const vis = S.visible();
    const counts = new Map();
    vis.forEach(e => { const f = S.folderOf(e.id); counts.set(f, (counts.get(f) || 0) + 1); });
    const folders = S.db.folders.filter(f => !ui.space || f.space === ui.space);
    $('#folderList').innerHTML = folders.map(f => `
      <button class="folder ${ui.folder === f.id ? 'on' : ''}" data-folder="${f.id}">
        <i style="background:${S.folderColor(f.id)}"></i><span>${esc(f.name)}</span><b>${num(counts.get(f.id) || 0)}</b>
      </button>`).join('') + `
      <button class="folder ${ui.folder === 'inbox' ? 'on' : ''}" data-folder="inbox"><i class="inbox"></i><span>Eingang</span><b>${num(counts.get('inbox') || 0)}</b></button>`;
    $('#folderCount').textContent = folders.length;
    $('#spaceSelect').innerHTML = `<option value="">Alle Bereiche</option>` + S.db.spaces.map(s => `<option value="${s.id}" ${ui.space === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
    $$('.nav[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === ui.view));
    const st = S.db.settings;
    $('#aiStatus').innerHTML = bridge.connected ? `<i class="dot live"></i>Claude-App verbunden` : st.apiKey ? `<i class="dot live"></i>Claude-API bereit` : `<i class="dot"></i>Lokaler Modus`;
    runHooks('sidebar');
  }

  function renderBanner() {
    const parts = [];
    if (ui.lit) parts.push(`<span class="pill gold">Deine KI zeigt: ${esc(ui.label || 'Auswahl')} <b>${num(ui.lit.size)}</b></span>`);
    if (ui.folder) parts.push(`<span class="pill">Ordner: ${esc(S.folderName(ui.folder))}</span>`);
    if (ui.period) parts.push(`<span class="pill silver">Zeitraum: ${esc(ui.period.label)}</span>`);
    const undo = S.undoLabel();
    $('#banner').innerHTML = parts.length || undo ? `${parts.join('')}
      ${parts.length ? '<button class="link" data-act="clear">Zurücksetzen</button>' : ''}
      ${undo ? `<button class="link" data-act="undo" title="${esc(undo)}">Rückgängig</button>` : ''}` : '';
    $('#banner').classList.toggle('empty', !parts.length && !undo);
  }

  function render() {
    renderSidebar();
    renderBanner();
    $$('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + ui.view));
    const f = VIEWS[ui.view];
    if (f) f();
    if (ui.view === 'kern') S.Kern.start(); else S.Kern.stop();
    renderPanel();
    runHooks('afterRender');
  }

  // ---------- Kern ----------
  function kernData() {
    const vis = S.visible();
    const sorted = [...vis].sort((a, b) => a.created - b.created);
    const rank = new Map(sorted.map((e, i) => [e.id, sorted.length > 1 ? i / (sorted.length - 1) : 1]));
    const folders = S.db.folders.map(f => ({ id: f.id, name: f.name, color: S.folderColor(f.id) }));
    const pts = vis.map(e => ({ id: e.id, folder: S.folderOf(e.id), color: S.folderColor(S.folderOf(e.id)), t: rank.get(e.id), chat: !!e.messages, deg: (S.idx.related.get(e.id) || []).length }));
    const links = [];
    vis.forEach(e => (S.idx.related.get(e.id) || []).slice(0, 2).forEach(r => { if (e.id < r.id) links.push([e.id, r.id]); }));
    return { pts, folders, links };
  }
  let kernSig = '';
  function viewKern() {
    const vis = S.visible();
    const sig = theme() + S.db.settings.palette + S.db.folders.map(f => f.id + f.name + (f.color || '')).join() + vis.map(e => e.id + S.folderOf(e.id)).join();
    if (sig !== kernSig) { const d = kernData(); S.Kern.setData(d.pts, d.folders, d.links); kernSig = sig; }
    let lit = ui.lit ? new Set(ui.lit) : null;
    if (ui.folder) lit = new Set(vis.filter(e => S.folderOf(e.id) === ui.folder && (!lit || lit.has(e.id))).map(e => e.id));
    if (ui.period) lit = new Set(vis.filter(e => inPeriod(e) && (!lit || lit.has(e.id))).map(e => e.id));
    S.Kern.setLit(lit);
    const chats = vis.filter(e => e.messages).length;
    $('#kernInfo').innerHTML = `<div class="big">${num(vis.length)}</div><div class="cap">Einträge</div>
      <div class="mini"><span>${num(vis.length - chats)} Notizen &amp; Dateien</span><span>${num(chats)} KI-Gespräche im Ring</span><span>${S.db.folders.length} Ordner</span></div>
      <p class="hint">Innen liegt das Älteste, außen das Neueste.</p>`;
    $('#kernEmpty').hidden = vis.length > 0;
  }

  // ---------- Notizen ----------
  function snippet(e, terms) {
    let body = S.textOf(e).split('\n').filter(l => l.trim()).slice(e.title ? 0 : 1).join(' ').replace(/\s+/g, ' ').trim();
    if (terms && terms.length) {
      const low = body.toLowerCase(), pos = Math.min(...terms.map(t => { const p = low.indexOf(t); return p < 0 ? Infinity : p; }));
      if (pos !== Infinity && pos > 60) body = '… ' + body.slice(pos - 40);
    }
    body = esc(body.slice(0, 240));
    (terms || []).forEach(t => { body = body.replace(new RegExp(`(${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'), '<mark>$1</mark>'); });
    return body;
  }
  function card(e, o = {}) {
    const f = S.folderOf(e.id), t = S.idx.tags.get(e.id) || { manual: [], auto: [] };
    return `<article class="card ${ui.openId === e.id ? 'sel' : ''}" data-id="${e.id}">
      <div class="card-top"><span class="chip" style="--c:${S.folderColor(f)}">${esc(S.folderName(f))}</span><span class="src">${esc(S.SOURCES[e.source])}</span>${(S.hooks.cardBadge || []).map(f => f(e)).join('')}<span class="date">${o.time ? fmtTime(e.created) : fmtDate(e.created)}</span></div>
      <h3>${esc(S.titleOf(e))}</h3>
      ${o.compact ? '' : `<p>${snippet(e, o.terms)}</p>
      <div class="tags">${t.manual.map(x => `<span class="tag own" data-tag="${esc(x)}">#${esc(x)}</span>`).join('')}${t.auto.slice(0, 3).map(x => `<span class="tag" data-tag="${esc(x)}">${esc(x)}</span>`).join('')}${e.versions.length ? `<span class="tag ver">${e.versions.length} Version${e.versions.length > 1 ? 'en' : ''}</span>` : ''}</div>`}
    </article>`;
  }
  function viewNotizen() {
    let list = shown();
    if (ui.lit) list = list.filter(e => ui.lit.has(e.id));
    if (ui.folder) list = list.filter(e => S.folderOf(e.id) === ui.folder);
    let terms = null;
    const pq = S.parseQuery ? S.parseQuery(ui.noteQuery) : { text: ui.noteQuery, test: null };
    if (pq.test) list = list.filter(pq.test);
    if (pq.text.trim()) {
      const hits = new Set(S.AI.search({ anfrage: pq.text, max: 100000 }).map(e => e.id));
      list = list.filter(e => hits.has(e.id));
      terms = S.tokens(pq.text);
    }
    list.sort((S.sorters || {})[ui.noteSort] || ((a, b) => b.created - a.created));
    $('#noteMeta').textContent = `${num(list.length)} Einträge`;
    $('#noteList').innerHTML = list.length ? list.slice(0, ui.noteLimit).map(e => card(e, { terms })).join('') + (list.length > ui.noteLimit ? `<button class="more" data-act="more">Weitere ${num(Math.min(120, list.length - ui.noteLimit))} anzeigen</button>` : '') : empty('Keine Einträge für diese Auswahl.');
  }
  const empty = (m) => `<div class="empty">${m}</div>`;

  // ---------- Schreiben ----------
  function viewSchreiben() {
    const e = ui.editId && S.db.entries.find(x => x.id === ui.editId);
    $('#writeHead').textContent = e ? 'Bearbeiten' : 'Schreiben';
    $('#writeHint').innerHTML = e ? `Du bearbeitest „${esc(S.titleOf(e))}“. Gespeichert wird eine neue Version, der erste Wortlaut bleibt erhalten.` : 'Erste Zeile wird zum Titel. <code>#wort</code> setzt ein eigenes Schlagwort, <code>[[Titel]]</code> verlinkt einen Eintrag. <kbd>Strg</kbd>+<kbd>Enter</kbd> legt ab.';
    $('#cancelEdit').hidden = !e;
    if (e && $('#writer').dataset.for !== e.id) { $('#writer').value = S.current(e); $('#writer').dataset.for = e.id; }
    if (!e && $('#writer').dataset.for) { $('#writer').value = ''; delete $('#writer').dataset.for; }
    const recent = [...S.visible()].filter(x => !x.messages).sort((a, b) => b.created - a.created).slice(0, 6);
    $('#recent').innerHTML = recent.map(x => card(x)).join('') || empty('Noch nichts geschrieben.');
  }
  function saveWriter() {
    const text = $('#writer').value.trim();
    if (!text) return;
    if (ui.editId) {
      const e = S.db.entries.find(x => x.id === ui.editId);
      S.mutate('Bearbeitet: ' + S.titleOf(e), () => S.addVersion(e, text, 'du', 'von Hand bearbeitet'));
      ui.editId = null; ui.openId = e.id; ui.panel = 'eintrag';
    } else {
      const e = S.makeEntry({ text, source: 'notiz' });
      S.mutate('Neue Notiz', d => d.entries.push(e));
      ui.openId = e.id; ui.panel = 'eintrag';
    }
    $('#writer').value = ''; delete $('#writer').dataset.for;
    render();
  }

  // ---------- Zeitachse ----------
  function viewZeitachse() {
    const vis = S.visible();
    const counts = new Map();
    vis.forEach(e => counts.set(dayKey(e.created), (counts.get(dayKey(e.created)) || 0) + 1));
    const max = Math.max(1, ...counts.values());
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const start = new Date(today); start.setDate(start.getDate() - 7 * 52 - ((today.getDay() + 6) % 7));
    let cells = '', months = '', lastM = -1, col = 0;
    for (let d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
      const c = counts.get(dayKey(d)) || 0, t = d.getTime();
      const inP = ui.period && t >= ui.period.from && t < ui.period.to;
      cells += `<i data-day="${t}" title="${fmtDate(t)}: ${c}" class="${c ? 'has' : ''} ${inP ? 'inp' : ''}" style="${c ? `--a:${(0.25 + 0.75 * c / max).toFixed(2)}` : ''}"></i>`;
      if (d.getDay() === 1) { if (d.getMonth() !== lastM) { months += `<span style="grid-column:${col + 1}">${d.toLocaleDateString('de-DE', { month: 'short' })}</span>`; lastM = d.getMonth(); } col++; }
    }
    $('#heat').innerHTML = cells;
    $('#heatMonths').innerHTML = months;
    let list = shown();
    if (ui.lit) list = list.filter(e => ui.lit.has(e.id));
    if (ui.folder) list = list.filter(e => S.folderOf(e.id) === ui.folder);
    list.sort((a, b) => b.created - a.created);
    const byDay = new Map();
    list.slice(0, 400).forEach(e => { const k = dayKey(e.created); if (!byDay.has(k)) byDay.set(k, []); byDay.get(k).push(e); });
    $('#timeline').innerHTML = byDay.size ? [...byDay.values()].map(es => `
      <section class="day"><header><h3>${fmtLong(es[0].created)}</h3><span>${es.length}</span></header>
      <div class="cards">${es.map(e => card(e, { time: true })).join('')}</div></section>`).join('') + (list.length > 400 ? empty('Ältere Einträge: Zeitraum eingrenzen.') : '') : empty('Keine Einträge in diesem Zeitraum.');
  }

  // ---------- Tabellen ----------
  function viewTabellen() {
    const D = S.Table.DIMS, sp = ui.table;
    const opt = (sel) => Object.entries(D).map(([k, d]) => `<option value="${k}" ${sel === k ? 'selected' : ''}>${d.label}</option>`).join('');
    $('#tRows').innerHTML = opt(sp.rows);
    $('#tCols').innerHTML = opt(sp.cols);
    $('#tFilterDim').innerHTML = `<option value="">Kein Filter</option>` + opt(sp.filterDim);
    $('#tFilterVal').value = sp.filterValue;
    $('#tForms').innerHTML = Object.entries(S.Table.FORMS).map(([k, l]) => `<button class="seg-btn ${sp.form === k ? 'on' : ''}" data-form="${k}">${l}</button>`).join('');
    const t = S.Table.render($('#tOut'), shown(), sp, (ids, label) => S.UI.show({ ids, label }));
    $('#tMeta').textContent = `${num(t.n)} Einträge${ui.period ? ', Zeitraum ' + ui.period.label : ''}`;
  }

  // ---------- Lebende Akten ----------
  function folderEntries(fid) { return S.visible().filter(e => S.folderOf(e.id) === fid); }
  function extractive(fid, k = 3) {
    const es = folderEntries(fid), c = S.idx.centroids.get(fid);
    if (!c || !es.length) return { text: '', sources: [] };
    const sents = [];
    es.forEach(e => S.textOf(e).replace(/^(Du|KI):\s*/gm, '').split(/(?<=[.!?])\s+|\n+/).forEach(s => {
      s = s.trim(); if (s.length < 25 || s.length > 260 || /^#/.test(s)) return;
      const toks = S.tokens(s); if (toks.length < 3) return;
      const score = toks.reduce((a, w) => a + (c.get(w) || 0), 0) / Math.sqrt(toks.length);
      sents.push({ s, score, id: e.id });
    }));
    sents.sort((a, b) => b.score - a.score);
    const pick = [], used = new Set(), seen = new Set();
    for (const x of sents) { if (pick.length >= k) break; if (used.has(x.id) || seen.has(x.s)) continue; used.add(x.id); seen.add(x.s); pick.push(x); }
    return { text: pick.map(x => x.s).join(' '), sources: pick.map(x => x.id) };
  }
  S.refreshLivingFiles = () => {
    let n = 0;
    S.mutate('Akten aktualisiert', d => {
      d.folders.forEach(f => {
        const cur = d.livingFiles[f.id];
        const stale = !cur || folderEntries(f.id).some(e => e.created > cur.at || e.versions.some(v => v.at > cur.at));
        if (cur && cur.by === 'ki' && !stale) return;
        const x = extractive(f.id);
        if (x.text) { d.livingFiles[f.id] = { summary: x.text, sources: x.sources, at: Date.now(), by: 'auto' }; n++; }
      });
    });
    return n;
  };
  function viewAkten() {
    const folders = S.db.folders.filter(f => !ui.space || f.space === ui.space);
    if (ui.akte && S.db.folders.some(f => f.id === ui.akte)) return renderAkte(ui.akte);
    ui.akte = null;
    $('#akten').innerHTML = folders.length ? `<div class="akte-grid">${folders.map(f => {
      const es = folderEntries(f.id).sort((a, b) => b.created - a.created);
      const lf = S.db.livingFiles[f.id];
      return `<button class="akte-card" data-akte="${f.id}" style="--c:${S.folderColor(f.id)}">
        <span class="kicker">${esc(S.spaceName(f.space))}</span><h3>${esc(f.name)}</h3>
        <span class="n">${num(es.length)} Einträge${es.length ? ' · zuletzt ' + fmtDate(es[0].created) : ''}</span>
        <p>${esc((lf && lf.summary) || extractive(f.id, 1).text || 'Noch zu wenig Material.').slice(0, 170)}</p></button>`;
    }).join('')}</div>` : empty('Akten entstehen, sobald Sediment Ordner gebildet hat. Das passiert ab sechs Einträgen von selbst.');
  }
  function renderAkte(fid) {
    const f = S.db.folders.find(x => x.id === fid);
    const es = folderEntries(fid).sort((a, b) => b.created - a.created);
    const lf = S.db.livingFiles[fid];
    const newer = lf ? es.filter(e => e.created > lf.at).length : 0;
    const live = extractive(fid, 4);
    const agg = new Map(); es.forEach(e => (S.idx.tags.get(e.id) || { auto: [] }).auto.forEach(t => agg.set(t, (agg.get(t) || 0) + 1)));
    const terms = [...agg.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
    const questions = [], todos = [], seenQ = new Set();
    es.forEach(e => S.current(e).split('\n').forEach(l => {
      const s = l.trim().replace(/^(Du|KI):\s*/, '');
      if (seenQ.has(s)) return;
      if (/^(- \[ \]|todo|offen:)/i.test(s) || /\b(muss noch|noch klären|offen:)\b/i.test(s)) { seenQ.add(s); todos.push({ s: s.replace(/^- \[ \]\s*/, ''), id: e.id }); }
      else if (/\?$/.test(s) && s.length < 200 && !/^KI:/.test(l)) { seenQ.add(s); questions.push({ s, id: e.id }); }
    }));
    const months = new Map(); es.forEach(e => { const k = dayKey(e.created).slice(0, 7); months.set(k, (months.get(k) || 0) + 1); });
    const mk = [...months.keys()].sort(), mmax = Math.max(1, ...months.values());
    const src = (ids) => ids.map(id => S.idx.byId.get(id)).filter(Boolean).map(e => `<a data-id="${e.id}">${esc(S.titleOf(e))}</a>`).join(' · ');
    $('#akten').innerHTML = `
      <button class="link back" data-act="akten">← Alle Akten</button>
      <header class="akte-head" style="--c:${S.folderColor(fid)}"><span class="kicker">Lebende Akte · ${esc(S.spaceName(f.space))}</span><h2>${esc(f.name)}</h2>
        <div class="facts"><span><b>${num(es.length)}</b> Einträge</span>${es.length ? `<span><b>${fmtDate(es[es.length - 1].created)}</b> bis <b>${fmtDate(es[0].created)}</b></span>` : ''}<span><b>${es.filter(e => e.messages).length}</b> KI-Gespräche</span></div></header>
      <div class="spark">${mk.map(k => `<i title="${k}: ${months.get(k)}" style="height:${(8 + 92 * months.get(k) / mmax).toFixed(0)}%"></i>`).join('')}</div>
      <section class="akte-sec"><h4>Stand</h4>
        ${lf ? `<p class="summary">${esc(lf.summary)}</p><p class="prov">${lf.by === 'ki' ? 'Von deiner KI geschrieben' : 'Automatisch zusammengestellt'} am ${fmtDate(lf.at)}${newer ? `, seitdem <b>${newer} neue Einträge</b>` : ''}. Quellen: ${src(lf.sources)}</p>`
        : `<p class="summary">${esc(live.text || 'Noch zu wenig Material.')}</p><p class="prov">Automatisch aus den Einträgen dieses Ordners. Quellen: ${src(live.sources)}</p>`}
        <div class="row"><button data-act="akte-refresh" data-f="${fid}">Lokal aktualisieren</button>${S.db.settings.apiKey ? `<button class="primary" data-act="akte-ki" data-f="${fid}">Von der KI schreiben lassen</button>` : ''}</div></section>
      <div class="akte-cols">
        <section class="akte-sec"><h4>Worum es geht</h4><div class="tags">${terms.map(([t, n]) => `<span class="tag" data-tag="${esc(t)}">${esc(t)} <small>${n}</small></span>`).join('') || '–'}</div></section>
        <section class="akte-sec"><h4>Offene Fragen</h4>${questions.slice(0, 6).map(q => `<p class="q"><a data-id="${q.id}">${esc(q.s)}</a></p>`).join('') || '<p class="muted">Keine offenen Fragen gefunden.</p>'}</section>
        <section class="akte-sec"><h4>Zu erledigen</h4>${todos.slice(0, 6).map(q => `<p class="q"><a data-id="${q.id}">${esc(q.s)}</a></p>`).join('') || '<p class="muted">Nichts mit „offen“, „TODO“ oder „- [ ]“ markiert.</p>'}</section>
      </div>
      <section class="akte-sec"><h4>Neueste Einträge</h4><div class="cards">${es.slice(0, 6).map(e => card(e)).join('')}</div></section>`;
  }

  // ---------- Hinzufügen ----------
  function viewHinzufuegen() { /* statisch in index.html */ }
  async function doImport(files) {
    $('#importLog').innerHTML = '<p class="muted">Lese Dateien …</p>';
    const log = await S.importFiles(files);
    const kinds = Object.entries(log.kinds).map(([k, n]) => `${n} × ${k}`).join(', ');
    $('#importLog').innerHTML = `<p><b>${num(log.added)}</b> neue Einträge${kinds ? ` (${esc(kinds)})` : ''}. ${log.updated ? `${num(log.updated)} Verläufe ergänzt. ` : ""}${log.skipped ? `${num(log.skipped)} schon vorhanden oder ausgeschlossen.` : ''}</p>${log.errors.map(e => `<p class="err">${esc(e)}</p>`).join('')}`;
  }

  // ---------- Mehr ----------
  async function renderConnect() {
    const box = $('#connectBox');
    if (!bridge.served) {
      box.innerHTML = `<p>Sediment ist gerade als Datei geöffnet. Für die Verbindung mit Claude muss es über den kleinen Sediment-Server laufen, weil Claude Desktop und Claude Code nur mit einem lokalen Programm sprechen können.</p>
        <ol class="steps-list"><li><a href="https://nodejs.org" target="_blank" rel="noopener">Node.js</a> installieren (ab Version 18).</li>
        <li>Im Terminal im Sediment-Ordner: <code>node server/sediment-server.js</code></li>
        <li>Der Browser öffnet <code>http://localhost:4321</code>. Dort kommst du wieder hierher.</li></ol>
        <p class="hint">Achtung: Der Browser speichert Daten getrennt nach Adresse. Exportiere vorher unter „Sicherung“ und spiel die Datei unter localhost über „Hinzufügen“ wieder ein.</p>`;
      return;
    }
    let info = { script: '/pfad/zu/sediment/server/sediment-server.js' };
    try { info = await (await fetch('/api/info')).json(); } catch (_) { /* Standard */ }
    const cfg = JSON.stringify({ mcpServers: { sediment: { command: 'node', args: [info.script, '--mcp'] } } }, null, 2);
    const cc = `claude mcp add sediment -- node "${info.script}" --mcp`;
    box.innerHTML = `<p class="state">${bridge.connected ? '<i class="dot live"></i> Diese Seite ist bereit für Claude.' : '<i class="dot"></i> Keine Verbindung zum Server.'}</p>
      <h4>Claude Desktop</h4>
      <ol class="steps-list"><li>Claude Desktop öffnen: Einstellungen, Entwickler, Konfiguration bearbeiten.</li><li>Diesen Block in <code>claude_desktop_config.json</code> einfügen (bei vorhandenen Einträgen nur den Teil unter <code>mcpServers</code>):</li></ol>
      <pre class="cfg" id="cfgDesktop">${esc(cfg)}</pre><button data-act="copy" data-copy="cfgDesktop">Kopieren</button>
      <ol class="steps-list" start="3"><li>Claude Desktop neu starten. Unter dem Werkzeug-Symbol erscheint „sediment“.</li><li>Im Chat zum Beispiel: „Zeig mir in Sediment alles über meine Masterarbeit aus dem Frühling.“</li></ol>
      <h4>Claude Code</h4>
      <pre class="cfg" id="cfgCode">${esc(cc)}</pre><button data-act="copy" data-copy="cfgCode">Kopieren</button>
      <p class="hint">Beides läuft über dein Claude-Abo (Pro oder Max), es braucht keinen API-Schlüssel. Claude ruft die Werkzeuge auf, diese Seite führt sie aus. Deshalb muss Sediment im Browser offen sein. Ist es zu, öffnet der Server es beim ersten Aufruf. Claude sieht nur, was die Werkzeuge zurückgeben.</p>`;
  }

  function viewMehr() {
    renderConnect();
    const st = S.db.settings;
    $('#apiKey').value = st.apiKey ? '••••••••' + st.apiKey.slice(-4) : '';
    $('#model').value = st.model;
    $('#themeSel').value = st.theme; $('#paletteSel').value = st.palette;
    $('#threshold').value = st.threshold; $('#thresholdVal').textContent = st.threshold.toFixed(2);
    $('#spaceAdmin').innerHTML = S.db.folders.map(f => `<div class="frow"><i style="background:${S.folderColor(f.id)}"></i>
      <input value="${esc(f.name)}" data-rename="${f.id}" aria-label="Ordnername">
      <select data-fspace="${f.id}"><option value="">Ohne Bereich</option>${S.db.spaces.map(s => `<option value="${s.id}" ${f.space === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
      <button class="link" data-delfolder="${f.id}">Auflösen</button></div>`).join('') || empty('Noch keine Ordner.');
    $('#spacesList').innerHTML = S.db.spaces.map(s => `<span class="pill">${esc(s.name)} <button class="x" data-delspace="${s.id}" aria-label="Bereich löschen">×</button></span>`).join('') || '<span class="muted">Keine Bereiche.</span>';
    $('#rulesList').innerHTML = S.db.rules.map((r, i) => `<span class="pill">${r.role ? (r.role === 'du' ? 'Deine Nachrichten' : 'KI-Antworten') : 'Alles'} aus ${r.source ? esc(S.SOURCES[r.source] || r.source) : 'allen Quellen'} <button class="x" data-delrule="${i}" aria-label="Regel löschen">×</button></span>`).join('') || '<span class="muted">Keine Regeln.</span>';
    const ex = S.db.entries.filter(e => e.excluded);
    $('#excludedList').innerHTML = ex.map(e => `<div class="frow"><span>${esc(S.titleOf(e))}</span><button class="link" data-restore="${e.id}">Zurückholen</button></div>`).join('') || '<span class="muted">Keine.</span>';
    $('#stamps').innerHTML = S.db.stamps.slice().reverse().map(s => `<div class="stamp"><code>${s.hash}</code><span>${fmtLong(s.at)}, ${fmtTime(s.at)} · ${num(s.count)} Einträge</span></div>`).join('') || '<span class="muted">Noch kein Fingerabdruck.</span>';
  }

  const VIEWS = { kern: viewKern, notizen: viewNotizen, schreiben: viewSchreiben, zeitachse: viewZeitachse, tabellen: viewTabellen, akten: viewAkten, 'hinzufügen': viewHinzufuegen, mehr: viewMehr };

  // ---------- Rechtes Panel ----------
  function md(text) {
    const lines = esc(text).split('\n');
    let html = '', list = null, code = false, quote = false, table = null;
    const inline = (s) => s.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
      .replace(/~~([^~]+)~~/g, '<s>$1</s>').replace(/==([^=]+)==/g, '<mark>$1</mark>')
      .replace(/!\[([^\]]*)\]\(((?:https?:\/\/|data:image\/(?:png|jpeg|gif|webp);base64,)[^)\s]+)\)/g, '<img src="$2" alt="$1" loading="lazy">')
      .replace(/\[\[([^\]]+)\]\]/g, (m, t) => `<a class="wl ${S.idx.byTitle.has(t.trim().toLowerCase()) ? '' : 'missing'}" data-title="${t.trim()}">${t}</a>`)
      .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
      .replace(/(^|\s)(https?:\/\/[^\s<]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>')
      .replace(/(^|\s)#([\wäöüß-]{2,})/gi, '$1<span class="tag own" data-tag="$2">#$2</span>')
      .replace(/\[\^([\w-]{1,20})\](?!:)/g, (m, k) => { if (!fnOrder.includes(k)) fnOrder.push(k); const n = fnOrder.indexOf(k) + 1; return `<sup class="fnref"><a data-fn="${n}">${n}</a></sup>`; });
    const fnOrder = [], fnDefs = {};
    const close = () => {
      if (list) { html += `</${list}>`; list = null; }
      if (quote) { html += '</blockquote>'; quote = false; }
      if (table) { html += `<div class="scroll"><table class="mdt"><thead><tr>${table[0].map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${table.slice(1).map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; table = null; }
    };
    for (const l of lines) {
      if (l.startsWith('```')) { close(); html += code ? '</pre></div>' : '<div class="codeb"><button class="copy" data-act="code-copy" title="Code kopieren">Kopieren</button><pre>'; code = !code; continue; }
      if (code) { html += l + '\n'; continue; }
      const fd = l.match(/^\[\^([\w-]{1,20})\]:\s*(.*)/); if (fd) { fnDefs[fd[1]] = fd[2]; continue; }
      if (/^\s*\|.*\|\s*$/.test(l)) {
        if (/^\s*\|[\s:|-]+\|\s*$/.test(l)) continue;
        if (!table) { close(); table = []; }
        table.push(l.trim().slice(1, -1).split('|').map(c => c.trim())); continue;
      }
      const li = l.match(/^\s*[-*]\s+(.*)/), oli = l.match(/^\s*\d+[.)]\s+(.*)/), q = l.match(/^&gt;\s?(.*)/);
      if (li || oli) { const tag = li ? 'ul' : 'ol'; if (list !== tag) { close(); html += `<${tag}>`; list = tag; } html += `<li>${inline((li || oli)[1])}</li>`; continue; }
      if (q) {
        const co = !quote && q[1].match(/^\[!(\w+)\]\s*(.*)/);
        if (co) { close(); const k = co[1].toLowerCase(), lbl = { note: 'Hinweis', hinweis: 'Hinweis', tip: 'Tipp', tipp: 'Tipp', warning: 'Achtung', achtung: 'Achtung', important: 'Wichtig', wichtig: 'Wichtig', question: 'Frage', frage: 'Frage', quote: 'Zitat', info: 'Info' }[k] || co[1]; html += `<blockquote class="callout c-${esc(k)}"><p class="ct">${inline(co[2] || lbl)}</p>`; quote = true; continue; }
        if (!quote) { close(); html += '<blockquote>'; quote = true; } html += `<p>${inline(q[1])}</p>`; continue;
      }
      close();
      const h = l.match(/^(#{1,4})\s+(.*)/);
      if (h) html += `<h${Math.min(6, h[1].length + 2)}>${inline(h[2])}</h${Math.min(6, h[1].length + 2)}>`;
      else if (/^\s*(-{3,}|\*{3,})\s*$/.test(l)) html += '<hr>';
      else if (l.trim()) html += `<p>${inline(l)}</p>`;
    }
    close();
    if (code) html += '</pre></div>';
    const fk = Object.keys(fnDefs); fk.forEach(k => { if (!fnOrder.includes(k)) fnOrder.push(k); });
    if (fnOrder.length) html += `<ol class="fns">${fnOrder.map((k, i) => `<li id="fn-${i + 1}">${fnDefs[k] !== undefined ? inline(fnDefs[k]) : '<em>fehlt</em>'}</li>`).join('')}</ol>`;
    return html;
  }

  function renderPanel() {
    $$('.ptab').forEach(b => b.classList.toggle('on', b.dataset.panel === ui.panel));
    $('#pKi').hidden = ui.panel !== 'ki';
    $('#pEntry').hidden = ui.panel !== 'eintrag';
    const st = S.db.settings;
    $('#aiMode').textContent = (st.apiKey ? `Claude-API · ${st.model.replace('claude-', '').replace(/-(\d)-(\d)$/, ' $1.$2')}` : 'Lokal, ohne Sprachmodell') + (bridge.connected ? ' · Claude-App verbunden' : '');
    if (ui.panel !== 'eintrag') return;
    const e = ui.openId && S.idx.byId.get(ui.openId);
    if (!e || !S.isActive(e)) { $('#pEntry').innerHTML = empty('Wähle einen Eintrag im Kern, in den Notizen oder in der Zeitachse.'); return; }
    const f = S.folderOf(e.id), d = S.db.derived[e.id] || {}, t = S.idx.tags.get(e.id) || { manual: [], auto: [] };
    const rel = (S.idx.related.get(e.id) || []).slice(0, 6), bl = S.idx.backlinks.get(e.id) || [];
    const rules = S.db.rules.filter(r => r.role && S.ruleMatches(r, e.source, r.role));
    const body = e.messages
      ? `<div class="chatlog">${e.messages.map(m => {
        const hidden = rules.some(r => r.role === m.role);
        return `<div class="msg ${m.role} ${hidden ? 'hidden' : ''}"><span class="who">${m.role === 'du' ? 'Du' : ['whatsapp', 'telegram'].includes(e.source) ? 'Gegenüber' : 'KI'}${m.at ? ' · ' + fmtTime(m.at) : ''}${hidden ? ' · ausgeschlossen' : ''}</span>${hidden ? '' : md(m.text.length > 4000 ? m.text.slice(0, 4000) + ' …' : m.text)}</div>`;
      }).join('')}</div>`
      : `<div class="prose">${md(S.current(e).replace(/^\s*#*\s*(.+)\n?/, (m, first) => first.trim() === S.titleOf(e) ? '' : m))}</div>`;
    const by = { auto: 'automatisch', ki: 'von deiner KI', du: 'von dir' }[d.by] || 'automatisch';
    $('#pEntry').innerHTML = `
      <div class="ehead"><span class="src">${esc(S.SOURCES[e.source])}</span><span>${fmtLong(e.created)}, ${fmtTime(e.created)}</span></div>
      <h2 class="etitle">${esc(S.titleOf(e))}</h2>
      <div class="eactions">${e.messages ? '' : '<button data-act="edit">Bearbeiten</button>'}<button data-act="notmine">Nicht meins</button><button data-act="show-related">Verwandte zeigen</button></div>
      ${body}
      <section class="derived"><h4>Abgeleitet <small>getrennt vom Original gespeichert</small></h4>
        <label class="frow"><span>Ordner</span><select data-file="${e.id}"><option value="inbox">Eingang</option>${S.db.folders.map(x => `<option value="${x.id}" ${x.id === f ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select><small>${by}</small></label>
        <div class="tags">${t.manual.map(x => `<span class="tag own" data-tag="${esc(x)}">#${esc(x)}</span>`).join('')}${t.auto.map(x => `<span class="tag" data-tag="${esc(x)}">${esc(x)}</span>`).join('')}</div>
      </section>
      <section><h4>Versionen</h4><ol class="versions">
        <li><button class="link" data-ver="-1">Original</button> <span>${fmtDate(e.created)}</span></li>
        ${e.versions.map((v, i) => `<li><button class="link" data-ver="${i}">Version ${i + 2}</button> <span>${fmtDate(v.at)}, ${v.by === 'ki' ? 'KI' : 'du'}${v.reason ? ': ' + esc(v.reason) : ''}</span></li>`).join('')}
      </ol><div id="verView"></div></section>
      <section><h4>Verwandt</h4>${rel.map(r => `<a class="rel" data-id="${r.id}"><span>${esc(S.titleOf(S.idx.byId.get(r.id)))}</span><small>${r.explicit ? 'Link' : Math.round(Math.min(1, r.s) * 100) + ' %'}</small></a>`).join('') || '<p class="muted">Noch nichts Verwandtes.</p>'}</section>
      ${bl.length ? `<section><h4>Verweist hierher</h4>${bl.map(id => `<a class="rel" data-id="${id}"><span>${esc(S.titleOf(S.idx.byId.get(id)))}</span></a>`).join('')}</section>` : ''}`;
    runHooks('entryPanel', e, $('#pEntry'));
  }

  function addMsg(role, html) {
    const box = $('#chat');
    box.insertAdjacentHTML('beforeend', `<div class="cmsg ${role}">${html}</div>`);
    box.scrollTop = box.scrollHeight;
    return box.lastElementChild;
  }
  async function sendAI(text) {
    text = text.trim(); if (!text) return;
    ui.panel = 'ki'; renderPanel();
    addMsg('du', esc(text));
    const pending = addMsg('ki pending', '<span class="thinking">Arbeitet</span>');
    $('#aiStatus').innerHTML = '<i class="dot busy"></i>KI arbeitet';
    const steps = [];
    const res = await S.AI.ask(text, { openId: ui.openId }, (name, input) => {
      steps.push(name);
      pending.innerHTML = `<span class="thinking">${esc(name.replace(/_/g, ' '))}</span>`;
    });
    pending.classList.remove('pending');
    pending.innerHTML = (steps.length ? `<div class="steps">${steps.map(s => `<span>${esc(s.replace(/_/g, ' '))}</span>`).join('')}</div>` : '') +
      `<div class="via">${res.mode === 'claude' ? 'Claude' : 'Lokal'}</div>` + md(res.text);
    renderSidebar(); renderBanner();
    if (ui.view === 'kern') viewKern(); else VIEWS[ui.view] && VIEWS[ui.view]();
  }

  // ---------- Ereignisse ----------
  function bind() {
    document.addEventListener('click', async (ev) => {
      const el = ev.target.closest('[data-view],[data-folder],[data-id],[data-tag],[data-act],[data-akte],[data-form],[data-panel],[data-ver],[data-delrule],[data-restore],[data-delspace],[data-delfolder],.wl,.chipx');
      if (!el) return;
      const ds = el.dataset;
      if (ds.view) { ui.view = ds.view; if (ds.view === 'akten') ui.akte = null; if (ds.view !== 'schreiben') ui.editId = null; render(); return; }
      if (ds.panel) { ui.panel = ds.panel; renderPanel(); return; }
      if (ds.folder) { ui.folder = ui.folder === ds.folder ? null : ds.folder; if (!['kern', 'notizen', 'zeitachse'].includes(ui.view)) ui.view = 'notizen'; render(); return; }
      if (ds.akte) { ui.akte = ds.akte; render(); return; }
      if (ds.form) { ui.table.form = ds.form; render(); return; }
      if (ds.tag) { ev.stopPropagation(); ui.noteQuery = ds.tag; $('#noteSearch').value = ds.tag; ui.view = 'notizen'; render(); return; }
      if (el.classList.contains('wl')) {
        const id = S.idx.byTitle.get(ds.title.toLowerCase());
        if (id) S.UI.openEntry(id);
        else { ui.view = 'schreiben'; ui.editId = null; render(); $('#writer').value = ds.title + '\n'; $('#writer').focus(); }
        return;
      }
      if (ds.ver !== undefined) {
        const e = S.idx.byId.get(ui.openId), i = +ds.ver;
        const txt = i < 0 ? e.original : e.versions[i].text;
        $('#verView').innerHTML = `<div class="prose old">${md(txt)}</div>`;
        return;
      }
      if (ds.delrule !== undefined) { S.mutate('Regel entfernt', d => d.rules.splice(+ds.delrule, 1)); return; }
      if (ds.restore) { S.mutate('Zurückgeholt', d => { d.entries.find(x => x.id === ds.restore).excluded = false; }); return; }
      if (ds.delspace) { S.mutate('Bereich gelöscht', d => { d.spaces = d.spaces.filter(s => s.id !== ds.delspace); d.folders.forEach(f => { if (f.space === ds.delspace) f.space = null; }); }); if (ui.space === ds.delspace) ui.space = null; return; }
      if (ds.delfolder) { S.mutate('Ordner aufgelöst', d => { d.folders = d.folders.filter(f => f.id !== ds.delfolder); Object.values(d.derived).forEach(x => { if (x.folder === ds.delfolder) { x.folder = null; x.inboxByUser = true; } }); }); return; }
      if (ds.id) { S.UI.openEntry(ds.id); $$('.card.sel').forEach(c => c.classList.remove('sel')); $$(`.card[data-id="${ds.id}"]`).forEach(c => c.classList.add('sel')); return; }
      const act = ds.act;
      if (act === 'clear') S.UI.clearView();
      else if (act === 'undo') { S.undo(); }
      else if (act === 'more') { ui.noteLimit += 120; viewNotizen(); }
      else if (act === 'akten') { ui.akte = null; render(); }
      else if (act === 'akte-refresh') { S.refreshLivingFiles(); }
      else if (act === 'akte-ki') { sendAI(`Schreibe die lebende Akte für den Ordner „${S.folderName(ds.f)}“: lies die wichtigsten Einträge und fasse den aktuellen Stand in wenigen Sätzen zusammen. Speichere sie mit akte_schreiben.`); }
      else if (act === 'edit') { ui.editId = ui.openId; ui.view = 'schreiben'; render(); $('#writer').focus(); }
      else if (act === 'notmine') { S.AI.exec('nicht_meins', { id: ui.openId }); }
      else if (act === 'show-related') { const ids = [ui.openId, ...(S.idx.related.get(ui.openId) || []).map(r => r.id)]; S.UI.show({ ids, label: 'Verwandt mit „' + S.titleOf(S.idx.byId.get(ui.openId)) + '“' }); }
      else if (act === 'kern-reset') { S.Kern.reset(); }
      else if (act === 'kern-spin') { el.classList.toggle('on', !S.Kern.toggleAuto()); }
      else if (act === 'demo') { S.loadDemo(); ui.view = 'kern'; render(); }
      else if (act === 'stamp') {
        const data = JSON.stringify(S.db.entries.map(e => [e.id, e.created, e.original, e.versions]));
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data));
        const hash = [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
        S.mutate('Fingerabdruck', d => d.stamps.push({ at: Date.now(), hash, count: d.entries.length }));
      }
      else if (act === 'export-json') download(`sediment-${dayKey(Date.now())}.json`, JSON.stringify({ ...S.db, settings: { ...S.db.settings, apiKey: '' } }, null, 1), 'application/json');
      else if (act === 'export-md') {
        const out = S.db.entries.filter(S.isActive).sort((a, b) => a.created - b.created).map(e => {
          const t = S.idx.tags.get(e.id) || { manual: [], auto: [] };
          return `---\ntitel: ${S.titleOf(e)}\nerstellt: ${new Date(e.created).toISOString()}\nquelle: ${S.SOURCES[e.source]}\nordner: ${S.folderName(S.folderOf(e.id))}\nschlagwoerter: [${[...t.manual, ...t.auto].join(', ')}]\n---\n${S.textOf(e)}\n`;
        }).join('\n');
        download(`sediment-${dayKey(Date.now())}.md`, out, 'text/markdown');
      }
      else if (act === 'wipe') { if (confirm('Wirklich alles löschen? Exportiere vorher eine Sicherung.')) { S.mutate('Alles gelöscht', d => { d.entries = []; d.derived = {}; d.folders = []; d.livingFiles = {}; d.spaces = []; d.rules = []; }); ui.openId = null; } }
      else if (act === 'add-space') { const n = $('#newSpace').value.trim(); if (n) { S.mutate('Bereich: ' + n, d => d.spaces.push({ id: S.uid('s'), name: n })); $('#newSpace').value = ''; } }
      else if (act === 'save-key') { const v = $('#apiKey').value.trim(); if (!v.startsWith('••')) { S.setSetting('apiKey', v); S.AI.resetHistory(); } render(); $('#keyMsg').textContent = v && !v.startsWith('••') ? 'Gespeichert. Der Schlüssel bleibt in diesem Browser.' : ''; }
      else if (act === 'del-key') { S.setSetting('apiKey', ''); render(); $('#keyMsg').textContent = 'Schlüssel entfernt.'; }
      else if (act === 'ask') sendAI(el.textContent.replace(/[„“]/g, ''));
      else if (act === 'close-entry') S.UI.closeEntry();
      else if (S.actions[act]) S.actions[act](el, ds, ev);
      else if (act === 'copy') { try { await navigator.clipboard.writeText($('#' + ds.copy).textContent); el.textContent = 'Kopiert'; } catch (_) { el.textContent = 'Bitte von Hand kopieren'; } setTimeout(() => { el.textContent = 'Kopieren'; }, 1800); }
    });

    document.addEventListener('change', (ev) => {
      const t = ev.target;
      if (t.id === 'spaceSelect') { ui.space = t.value || null; kernSig = ''; render(); }
      else if (t.dataset.file) { const v = t.value; S.mutate('Einsortiert', d => { d.derived[t.dataset.file] = { ...(d.derived[t.dataset.file] || {}), folder: v === 'inbox' ? null : v, by: 'du', inboxByUser: v === 'inbox' }; }); }
      else if (t.dataset.rename) { const v = t.value.trim(); if (v) S.mutate('Umbenannt', d => { const f = d.folders.find(x => x.id === t.dataset.rename); f.name = v; f.by = 'du'; }); }
      else if (t.dataset.fspace !== undefined) { S.mutate('Bereich zugeordnet', d => { d.folders.find(x => x.id === t.dataset.fspace).space = t.value || null; }); }
      else if (t.id === 'model') { S.setSetting('model', t.value); S.AI.resetHistory(); renderPanel(); }
      else if (t.id === 'themeSel') { S.setSetting('theme', t.value); applyTheme(); kernSig = ''; render(); }
      else if (t.id === 'paletteSel') { S.setSetting('palette', t.value); kernSig = ''; render(); }
      else if (t.id === 'threshold') { S.setSetting('threshold', +t.value); S.rebuild(); kernSig = ''; render(); }
      else if (['tRows', 'tCols', 'tFilterDim'].includes(t.id)) { ui.table = { ...ui.table, rows: $('#tRows').value, cols: $('#tCols').value, filterDim: $('#tFilterDim').value }; viewTabellen(); }
      else if (t.id === 'pickFiles' || t.id === 'pickFolder') { doImport([...t.files]); t.value = ''; }
    });
    $('#threshold').addEventListener('input', e => { $('#thresholdVal').textContent = (+e.target.value).toFixed(2); });
    $('#tFilterVal').addEventListener('input', e => { ui.table.filterValue = e.target.value; viewTabellen(); });
    $('#noteSearch').addEventListener('input', e => { ui.noteQuery = e.target.value; ui.noteLimit = 120; viewNotizen(); });
    $('#writer').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); saveWriter(); } });
    $('#saveWrite').addEventListener('click', saveWriter);
    $('#cancelEdit').addEventListener('click', () => { ui.editId = null; render(); });

    const ask = $('#askInput'), side = $('#sideAsk');
    ask.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); const v = ask.value; ask.value = ''; sendAI(v); } });
    $('#askSend').addEventListener('click', () => { const v = ask.value; ask.value = ''; sendAI(v); });
    side.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const v = side.value; side.value = ''; sendAI(v); } });
    document.addEventListener('keydown', e => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); side.focus(); }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); S.undo(); }
      if (e.key === 'Escape' && ui.lit) S.UI.clearView();
    });

    // Ablegen per Drag & Drop, überall
    const dz = $('#dropzone');
    ['dragenter', 'dragover'].forEach(t => document.addEventListener(t, e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); document.body.classList.add('dragging'); } }));
    ['dragleave', 'drop'].forEach(t => document.addEventListener(t, e => { if (t === 'drop' || !e.relatedTarget) document.body.classList.remove('dragging'); }));
    document.addEventListener('drop', async e => {
      if (!e.dataTransfer || !e.dataTransfer.files.length) return;
      e.preventDefault();
      ui.view = 'hinzufügen'; render();
      await doImport([...e.dataTransfer.files]);
    });
    dz.addEventListener('click', () => $('#pickFiles').click());

    // Kern
    const tip = $('#tip');
    S.Kern.init($('#kern'), {
      onPick: (p) => S.UI.openEntry(p.id),
      onHover: (p, x, y) => {
        if (!p) { tip.hidden = true; return; }
        const e = S.idx.byId.get(p.id);
        tip.innerHTML = `<b>${esc(S.titleOf(e))}</b><span>${esc(S.folderName(S.folderOf(e.id)))} · ${fmtDate(e.created)}</span>`;
        tip.style.transform = `translate(${x + 14}px, ${y + 10}px)`; tip.hidden = false;
      },
    });
  }

  function download(name, content, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function applyTheme() {
    const t = S.db.settings.theme || 'dark';
    document.documentElement.dataset.theme = ['light', 'elfenbein', 'perle'].includes(t) ? 'light' : 'dark';
    document.documentElement.dataset.variant = t;
    document.documentElement.style.zoom = (S.db.settings.fontScale || 100) / 100;
  }

  // ---------- Verbindung zu Claude Desktop / Claude Code (über den lokalen Server) ----------
  const bridge = { served: location.protocol.startsWith('http') && /^(localhost|127\.0\.0\.1)$/.test(location.hostname), connected: false };
  function connectBridge() {
    if (!bridge.served || !window.EventSource) return;
    const es = new EventSource('/api/bridge');
    bridge.source = es;
    runHooks('bridge', es);
    es.addEventListener('hello', () => { bridge.connected = true; renderSidebar(); renderPanel(); if (ui.view === 'mehr') renderConnect(); });
    es.onerror = () => { if (bridge.connected) { bridge.connected = false; renderSidebar(); renderPanel(); } };
    es.addEventListener('call', async (ev) => {
      const { id, name, input } = JSON.parse(ev.data);
      const result = S.AI.exec(name, input, { extern: true });
      addMsg('ki remote', `<div class="via">Claude-App</div><div class="steps"><span>${esc(name.replace(/_/g, ' '))}</span></div>${input && (input.anfrage || input.beschriftung) ? `<p class="muted">${esc(input.beschriftung || input.anfrage)}</p>` : ''}`);
      renderSidebar(); renderBanner();
      if (VIEWS[ui.view]) VIEWS[ui.view]();
      try { await fetch('/api/result', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, result }) }); } catch (_) { /* Server weg */ }
    });
  }

  async function start() {
    await S.load();
    applyTheme();
    S.rebuild();
    bind();
    S.onChange(() => { S.rebuild(); render(); });
    render();
    connectBridge();
    runHooks('ready');
  }
  S.App = { ui, render, VIEWS, card, esc, md, sendAI, addMsg, renderPanel, renderSidebar, renderBanner, shown, fmtDate, fmtLong, fmtTime, dayKey, num, empty, bridge, download, applyTheme: () => applyTheme(), theme };
  // Erst starten, wenn auch die Erweiterungen (x-*.js) geladen sind.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
