/* Erweiterungen 2: Statistik, Jahreskalender, „Heute vor …“, Zufall, Tagesnotiz, Vorlagen,
   Entwurfsspeicher, Duplikate, Schlagwort-Schemata, Exporte, Themen, Paletten, Schriftgröße. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const words = (e) => (S.textOf(e).match(/\S+/g) || []).length;

  // ---------- Themen und Paletten ----------
  const THEMES = { dark: 'Schwarz', onyx: 'Onyx', graphit: 'Graphit', mitternacht: 'Mitternacht', light: 'Weiß', elfenbein: 'Elfenbein', perle: 'Perle' };
  Object.assign(S.PAL, {
    bernstein: { dark: ['#e0a63a', '#f0d08a', '#b8742a', '#d9c3a0', '#9c6b2f', '#f4e2b8', '#c98d3c', '#8a7a62', '#e9b965', '#a8957a', '#d27f2c', '#6f6250'], light: ['#9a6412', '#b98a2e', '#7a4a14', '#8c7650', '#5e3e12', '#a8803c', '#87571c', '#5a4d3a', '#b07a25', '#6d5c44', '#8a4a10', '#3e352a'] },
    champagner: { dark: ['#f1e2b8', '#d7c08a', '#e9d9c5', '#c8b58f', '#fff4d8', '#b8a07a', '#e6cfa0', '#a99a80', '#f6ead0', '#cdbb98', '#dcc8a8', '#9d907a'], light: ['#8a7442', '#a28b55', '#6f5f3e', '#957d4a', '#5b4d30', '#b0975f', '#7a6844', '#5f5544', '#9b8350', '#6a5a3c', '#847050', '#423a2c'] },
    mondstein: { dark: ['#cfd8e3', '#9fb2c8', '#e4e9f0', '#7f93ab', '#b8c6d6', '#d4af37', '#a3aebb', '#6c7d92', '#dde4ec', '#8fa0b4', '#c3cdd9', '#56677a'], light: ['#3e5068', '#56677a', '#2d3a4a', '#6b7d93', '#45566c', '#a8841e', '#34465c', '#5f7086', '#26323f', '#4d5f75', '#3a4a5e', '#1e2833'] },
    bronze: { dark: ['#cd7f32', '#e3a868', '#a0612a', '#d8b48c', '#8c5a2b', '#f0c999', '#b8733a', '#7d6248', '#dc9a5a', '#a88a6a', '#c46f2a', '#6b5440'], light: ['#8a4f1c', '#a8682e', '#6e3c14', '#8d6a46', '#55300f', '#9c6a38', '#7b4518', '#5d4632', '#94592a', '#6a5038', '#7e3e10', '#3e2e20'] },
    monochrom: { dark: ['#f2f2f2', '#c8c8c8', '#a0a0a0', '#e0e0e0', '#888888', '#d4d4d4', '#b4b4b4', '#707070', '#ececec', '#9a9a9a', '#cfcfcf', '#5c5c5c'], light: ['#111111', '#3a3a3a', '#5c5c5c', '#222222', '#6e6e6e', '#2e2e2e', '#4a4a4a', '#808080', '#1a1a1a', '#555555', '#333333', '#909090'] },
  });
  const PALS = { gold: 'Gold & Silber', platin: 'Platin', bernstein: 'Bernstein', champagner: 'Champagner', mondstein: 'Mondstein', bronze: 'Bronze', monochrom: 'Monochrom' };

  // ---------- Statistik ----------
  function streaks(days) {
    const ks = [...days].sort();
    let best = 0, run = 0, prev = null;
    for (const k of ks) {
      const t = Date.parse(k + 'T12:00:00');
      run = prev && Math.round((t - prev) / 864e5) === 1 ? run + 1 : 1;
      best = Math.max(best, run); prev = t;
    }
    let cur = 0;
    for (let d = new Date(); ; d.setDate(d.getDate() - 1)) { if (days.has(A().dayKey(d))) cur++; else if (cur || A().dayKey(d) !== A().dayKey(Date.now())) break; }
    return { best, cur };
  }
  function sparkline(values, w = 520, h = 70) {
    if (values.length < 2) return '';
    const max = Math.max(...values, 1);
    const pts = values.map((v, i) => `${(i / (values.length - 1) * w).toFixed(1)},${(h - 4 - v / max * (h - 8)).toFixed(1)}`).join(' ');
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline points="0,${h} ${pts} ${w},${h}" class="area"/><polyline points="${pts}" class="line"/></svg>`;
  }
  function bars(rows, onKey) {
    const max = Math.max(1, ...rows.map(r => r[1]));
    const esc = A().esc;
    return `<div class="sbars">${rows.map(([k, v, c, data]) => `<button class="sbar" ${data || ''}><span class="sl">${esc(k)}</span><span class="st"><i style="width:${(v / max * 100).toFixed(1)}%;${c ? `background:${c}` : ''}"></i></span><b>${A().num(v)}</b></button>`).join('')}</div>`;
  }
  function viewStatistik() {
    const { esc, num, fmtDate, dayKey } = A();
    const list = A().shown();
    const el = $('#statOut');
    if (!list.length) { el.innerHTML = '<div class="empty">Noch keine Einträge.</div>'; return; }
    const w = list.map(words), total = w.reduce((a, b) => a + b, 0);
    const days = new Set(list.map(e => dayKey(e.created)));
    const st = streaks(days);
    const first = Math.min(...list.map(e => e.created)), last = Math.max(...list.map(e => e.created));
    const chats = list.filter(e => e.messages), msgs = chats.reduce((a, e) => a + e.messages.length, 0);
    const edited = list.filter(e => e.versions.length).length;
    const linked = list.filter(e => (S.idx.related.get(e.id) || []).length);
    const byFolder = new Map(), bySrc = new Map(), byWd = Array(7).fill(0), byHour = Array(24).fill(0), byMonth = new Map(), tagC = new Map();
    list.forEach(e => {
      const f = S.folderOf(e.id); byFolder.set(f, (byFolder.get(f) || 0) + 1);
      bySrc.set(e.source, (bySrc.get(e.source) || 0) + 1);
      const d = new Date(e.created); byWd[(d.getDay() + 6) % 7]++; byHour[d.getHours()]++;
      const mk = dayKey(e.created).slice(0, 7); byMonth.set(mk, (byMonth.get(mk) || 0) + 1);
      const t = S.idx.tags.get(e.id); if (t) [...t.manual.map(x => '#' + x), ...t.auto].forEach(x => tagC.set(x, (tagC.get(x) || 0) + 1));
    });
    const months = [...byMonth.keys()].sort();
    const mseries = [];
    if (months.length) for (let d = new Date(months[0] + '-01'); dayKey(d).slice(0, 7) <= months[months.length - 1]; d.setMonth(d.getMonth() + 1)) mseries.push(byMonth.get(dayKey(d).slice(0, 7)) || 0);
    const hubs = linked.map(e => [e, (S.idx.related.get(e.id) || []).length]).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const longest = list.map((e, i) => [e, w[i]]).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const kpi = (v, l) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`;
    const topWd = byWd.indexOf(Math.max(...byWd)), topH = byHour.indexOf(Math.max(...byHour));
    el.innerHTML = `
      <div class="kpis">${kpi(num(list.length), 'Einträge')}${kpi(num(total), 'Wörter')}${kpi(num(Math.round(total / list.length)), 'Wörter je Eintrag')}${kpi(num(days.size), 'aktive Tage')}
        ${kpi(num(st.cur), 'Tage in Folge bis heute')}${kpi(num(st.best), 'längste Serie')}${kpi(num(chats.length), 'Gespräche')}${kpi(num(msgs), 'Nachrichten')}
        ${kpi(num(edited), 'bearbeitet')}${kpi(Math.round(linked.length / list.length * 100) + ' %', 'verknüpft')}${kpi(num(S.db.folders.length), 'Ordner')}${kpi(Math.round(total / 230) + ' min', 'Lesezeit gesamt')}</div>
      <p class="hint">Von ${fmtDate(first)} bis ${fmtDate(last)}. Am meisten schreibst du ${['montags', 'dienstags', 'mittwochs', 'donnerstags', 'freitags', 'samstags', 'sonntags'][topWd]} und gegen ${topH} Uhr.</p>
      <h2 class="sub">Einträge pro Monat</h2>${sparkline(mseries)}
      <div class="scols">
        <section><h2 class="sub">Ordner</h2>${bars([...byFolder].sort((a, b) => b[1] - a[1]).map(([f, v]) => [S.folderName(f), v, S.folderColor(f), `data-folder="${f}"`]))}</section>
        <section><h2 class="sub">Quellen</h2>${bars([...bySrc].sort((a, b) => b[1] - a[1]).map(([s, v]) => [S.SOURCES[s] || s, v, '', `data-act="stat-src" data-src="${s}"`]))}</section>
        <section><h2 class="sub">Wochentage</h2>${bars(WD.map((d, i) => [d, byWd[i]]))}</section>
        <section><h2 class="sub">Häufigste Schlagwörter</h2>${bars([...tagC].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([t, v]) => [t, v, '', `data-tag="${esc(t.replace(/^#/, ''))}"`]))}</section>
      </div>
      <h2 class="sub">Tageszeit</h2><div class="hours">${byHour.map((v, h) => `<i title="${h} Uhr: ${v}" style="--a:${(0.08 + 0.92 * v / Math.max(1, ...byHour)).toFixed(2)}"></i>`).join('')}</div><div class="hours-l"><span>0</span><span>6</span><span>12</span><span>18</span><span>23</span></div>
      <h2 class="sub">Jahreskalender</h2><div id="yearCal"></div>
      <div class="scols">
        <section><h2 class="sub">Am stärksten verknüpft</h2>${hubs.map(([e, n]) => `<button class="srow" data-id="${e.id}"><span>${esc(S.titleOf(e))}</span><b>${n}</b></button>`).join('') || '<p class="muted">Keine Verknüpfungen.</p>'}</section>
        <section><h2 class="sub">Längste Einträge</h2>${longest.map(([e, n]) => `<button class="srow" data-id="${e.id}"><span>${esc(S.titleOf(e))}</span><b>${num(n)}</b></button>`).join('')}</section>
      </div>`;
    yearCal();
  }
  function yearCal() {
    const box = $('#yearCal'); if (!box) return;
    const { dayKey, num } = A();
    const years = [...new Set(A().shown().map(e => new Date(e.created).getFullYear()))].sort((a, b) => b - a);
    const y = +(box.dataset.year || years[0] || new Date().getFullYear());
    const counts = new Map();
    A().shown().forEach(e => { if (new Date(e.created).getFullYear() === y) { const k = dayKey(e.created); counts.set(k, (counts.get(k) || 0) + 1); } });
    const max = Math.max(1, ...counts.values());
    const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
    let html = `<div class="row">${years.map(v => `<button class="seg-btn ${v === y ? 'on' : ''}" data-act="cal-year" data-y="${v}">${v}</button>`).join('')}</div><div class="cal">`;
    for (let m = 0; m < 12; m++) {
      const d0 = new Date(y, m, 1), off = (d0.getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate();
      let cells = '<i class="pad"></i>'.repeat(off);
      for (let d = 1; d <= n; d++) {
        const k = dayKey(new Date(y, m, d)), v = counts.get(k) || 0;
        cells += `<button class="cd ${v ? 'hit' : ''}" data-act="cal-day" data-day="${k}" title="${d}. ${MON[m]}: ${num(v)}" style="--a:${v ? (0.2 + 0.8 * v / max).toFixed(2) : 0}">${d}</button>`;
      }
      html += `<div class="cm"><h4>${MON[m]}</h4><div class="cw">${WD.map(x => `<span>${x[0]}</span>`).join('')}</div><div class="cg">${cells}</div></div>`;
    }
    box.innerHTML = html + '</div>';
    box.dataset.year = y;
  }
  S.actions['cal-year'] = (el, ds) => { $('#yearCal').dataset.year = ds.y; yearCal(); };
  S.actions['cal-day'] = (el, ds) => { const t = Date.parse(ds.day + 'T00:00:00'); S.UI.setPeriod(t, t + 864e5); A().ui.view = 'notizen'; A().render(); };
  S.actions['stat-src'] = (el, ds) => { const ids = S.visible().filter(e => e.source === ds.src).map(e => e.id); S.UI.show({ ids, label: S.SOURCES[ds.src] }); };

  // ---------- Heute vor …, Zufall, Tagesnotiz ----------
  S.actions['onthisday'] = () => {
    const now = new Date(), md = A().dayKey(now).slice(5);
    const ids = S.visible().filter(e => A().dayKey(e.created).slice(5) === md && new Date(e.created).getFullYear() < now.getFullYear()).map(e => e.id);
    if (!ids.length) { A().addMsg('ki', '<p>An diesem Tag in früheren Jahren gibt es keine Einträge.</p>'); return; }
    S.UI.show({ ids, label: 'Heute in früheren Jahren' });
  };
  S.actions['random'] = () => {
    const v = A().shown(); if (!v.length) return;
    S.UI.openEntry(v[Math.floor(Math.random() * v.length)].id);
  };
  S.actions['daily'] = () => {
    const k = A().dayKey(Date.now()), head = `# Tagesnotiz ${k}`;
    const e = S.idx.active.find(x => x.source === 'notiz' && S.textOf(x).startsWith(head));
    const ui = A().ui;
    if (e) { ui.editId = e.id; ui.openId = e.id; ui.panel = 'eintrag'; }
    else { ui.editId = null; }
    ui.view = 'schreiben'; A().render();
    const w = $('#writer');
    if (!e) w.value = `${head}\n\n## Erledigt\n- \n\n## Gedanken\n\n## Morgen\n- [ ] `;
    w.focus();
  };

  // ---------- Vorlagen, Entwurf, Wortzähler ----------
  const TEMPLATES = {
    Besprechung: '# Besprechung: \nDatum: {datum}\nTeilnehmende: \n\n## Punkte\n- \n\n## Beschlüsse\n- \n\n## Aufgaben\n- [ ] ',
    Idee: '# Idee: \n\nWorum geht es?\n\nWarum jetzt?\n\nNächster kleiner Schritt:\n- [ ] ',
    Lesenotiz: '# Lesenotiz: \nAutor: \nSeiten: \n\n## Kernaussagen\n- \n\n## Zitate\n> \n\n## Eigene Gedanken\n',
    Entscheidung: '# Entscheidung: \nDatum: {datum}\nSicherheit: \n\n## Optionen\n1. \n   - + \n   - − \n2. \n   - + \n   - − \n\n## Gewählt\n\n## Begründung\n\n## Ergebnis\n\n#entscheidung\n',
    Wochenrückblick: '# Wochenrückblick {datum}\n\n## Was lief gut\n- \n\n## Was nicht\n- \n\n## Nächste Woche\n- [ ] ',
    Tagebuch: '# {datum}\n\n',
  };
  const DRAFT = 'sediment.draft';
  function setupWriter() {
    const w = $('#writer'); if (!w || $('#tplBar')) return;
    w.insertAdjacentHTML('beforebegin', `<div id="tplBar" class="row wrap tpl"><span class="muted">Vorlage:</span>${Object.keys(TEMPLATES).map(k => `<button class="seg-btn" data-act="tpl" data-tpl="${k}">${k}</button>`).join('')}</div>`);
    w.insertAdjacentHTML('afterend', '<div id="wCount" class="wcount"></div>');
    const upd = () => {
      const t = w.value, n = (t.match(/\S+/g) || []).length;
      $('#wCount').textContent = t ? `${n} Wörter · ${t.length} Zeichen · ${Math.max(1, Math.round(n / 230))} min Lesezeit` : '';
      if (!A().ui.editId) { try { t ? localStorage.setItem(DRAFT, t) : localStorage.removeItem(DRAFT); } catch (_) { /* privat */ } }
    };
    w.addEventListener('input', upd);
    $('#saveWrite').addEventListener('click', () => { try { localStorage.removeItem(DRAFT); } catch (_) { /* privat */ } setTimeout(upd, 0); });
    w.addEventListener('keydown', (e) => {
      // Listen fortsetzen und Tab-Einrückung
      if (e.key === 'Tab') { e.preventDefault(); document.execCommand('insertText', false, '  '); }
      if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
        const before = w.value.slice(0, w.selectionStart), line = before.slice(before.lastIndexOf('\n') + 1);
        const m = line.match(/^(\s*)(- \[[ x]\] |[-*] |\d+\. |> )/);
        if (m) {
          e.preventDefault();
          if (line.trim() === m[2].trim()) { w.setRangeText('', w.selectionStart - line.length, w.selectionStart, 'end'); return; }
          const next = /^\d+\. $/.test(m[2]) ? (parseInt(m[2], 10) + 1) + '. ' : m[2].replace('[x]', '[ ]');
          document.execCommand('insertText', false, '\n' + m[1] + next);
        }
      }
    });
    S.hooks.afterRender.push(() => {
      if (A().ui.view !== 'schreiben') return;
      if (!A().ui.editId && !w.value) { try { const d = localStorage.getItem(DRAFT); if (d) w.value = d; } catch (_) { /* privat */ } }
      upd();
    });
  }
  S.actions['tpl'] = (el, ds) => {
    const w = $('#writer');
    const txt = TEMPLATES[ds.tpl].replace(/\{datum\}/g, new Date().toLocaleDateString('de-DE'));
    w.value = w.value.trim() ? w.value + '\n\n' + txt : txt;
    w.focus(); w.dispatchEvent(new Event('input'));
  };

  // ---------- Duplikate ----------
  S.findDupes = (min = 0.8) => {
    const list = S.idx.active, out = [];
    const seen = new Map();
    for (const e of list) {
      const k = S.textOf(e).replace(/\s+/g, ' ').trim().toLowerCase();
      if (seen.has(k)) out.push([seen.get(k), e, 1]); else seen.set(k, e);
    }
    const vec = S.idx.vec;
    if (vec) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const s = S.cosine(vec.get(list[i].id), vec.get(list[j].id));
      if (s >= min && s < 0.9999) out.push([list[i], list[j], s]);
    }
    return out.sort((a, b) => b[2] - a[2]).slice(0, 40);
  };
  S.actions['find-dupes'] = () => {
    const box = $('#dupeOut'); if (!box) return;
    const { esc, fmtDate } = A();
    const d = S.findDupes(+($('#dupeMin') || { value: 0.8 }).value);
    box.innerHTML = d.length ? d.map(([a, b, s]) => `<div class="dupe"><b>${Math.round(s * 100)} %</b>
      <button class="link" data-id="${a.id}">${esc(S.titleOf(a))} <small>${fmtDate(a.created)}</small></button>
      <button class="link" data-id="${b.id}">${esc(S.titleOf(b))} <small>${fmtDate(b.created)}</small></button>
      <button data-act="dupe-hide" data-eid="${b.id}">Zweiten ausblenden</button></div>`).join('') : '<p class="muted">Keine Duplikate über dieser Schwelle.</p>';
  };
  S.actions['dupe-hide'] = (el, ds) => S.mutate('Duplikat ausgeblendet', d => { const e = d.entries.find(x => x.id === ds.eid); if (e) e.excluded = true; });

  // ---------- Schlagwort-Schemata ----------
  /* Ein Schema ist eine benannte Liste von Schlagwörtern, etwa „Status: offen, laufend, erledigt“.
     Abdeckung = Anteil der Einträge, die mindestens einen Wert tragen. Jedes Schema wird auch zur Tabellenachse. */
  const schemaOf = (sc, e) => { const t = S.idx.tags.get(e.id); if (!t) return []; const all = new Set([...t.manual, ...t.auto]); return sc.values.filter(v => all.has(v)); };
  S.schemaOf = schemaOf;
  function syncSchemaDims() {
    for (const k of Object.keys(S.Table.DIMS)) if (k.startsWith('schema:')) delete S.Table.DIMS[k];
    (S.db.schemas || []).forEach(sc => { S.Table.DIMS['schema:' + sc.id] = { label: 'Schema: ' + sc.name, of: e => { const v = schemaOf(sc, e); return v.length ? v : ['(ohne)']; } }; });
  }
  function renderSchemas() {
    const box = $('#schemaList'); if (!box) return;
    const { esc } = A(); const list = S.visible();
    box.innerHTML = (S.db.schemas || []).map(sc => {
      const hit = list.filter(e => schemaOf(sc, e).length);
      const pct = list.length ? Math.round(hit.length / list.length * 100) : 0;
      return `<div class="schema"><div class="row"><b>${esc(sc.name)}</b><span class="muted">${sc.values.map(v => '#' + esc(v)).join(' ')}</span><button class="x" data-act="schema-del" data-sid="${sc.id}" aria-label="Schema löschen">×</button></div>
        <div class="cov"><i style="width:${pct}%"></i></div><div class="row"><span class="muted">${pct} % abgedeckt (${hit.length} von ${list.length})</span>
        <button class="link" data-act="schema-gap" data-sid="${sc.id}">Ohne Wert zeigen</button><button class="link" data-act="schema-table" data-sid="${sc.id}">Als Tabelle</button></div></div>`;
    }).join('') || '<p class="muted">Noch kein Schema.</p>';
  }
  S.actions['schema-add'] = () => {
    const name = $('#schemaName').value.trim(), values = $('#schemaVals').value.split(/[,;]/).map(v => v.trim().replace(/^#/, '').toLowerCase().replace(/\s+/g, '-')).filter(Boolean);
    if (!name || !values.length) { $('#schemaMsg').textContent = 'Name und mindestens einen Wert angeben.'; return; }
    S.mutate('Schema: ' + name, d => { d.schemas = d.schemas || []; d.schemas.push({ id: S.uid('sc'), name, values }); });
  };
  S.actions['schema-del'] = (el, ds) => S.mutate('Schema gelöscht', d => { d.schemas = (d.schemas || []).filter(s => s.id !== ds.sid); });
  S.actions['schema-gap'] = (el, ds) => { const sc = S.db.schemas.find(s => s.id === ds.sid); S.UI.show({ ids: S.visible().filter(e => !schemaOf(sc, e).length).map(e => e.id), label: `Ohne ${sc.name}` }); A().ui.view = 'notizen'; A().render(); };
  S.actions['schema-table'] = (el, ds) => S.UI.setTable({ rows: 'schema:' + ds.sid, cols: 'monat', form: 'balken' });

  // ---------- Exporte ----------
  const csvCell = (v) => /[;"\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
  S.actions['table-csv'] = () => {
    const t = S.Table.compute(A().shown(), A().ui.table), fr = (d, k) => d.fmt ? d.fmt(k) : k;
    const lines = [[t.rd.label + ' \\ ' + t.cd.label, ...t.cols.map(c => fr(t.cd, c))].map(csvCell).join(';')];
    t.rows.forEach(r => lines.push([fr(t.rd, r), ...t.cols.map(c => t.val(r, c))].map(csvCell).join(';')));
    A().download(`sediment-tabelle-${A().dayKey(Date.now())}.csv`, '﻿' + lines.join('\n'), 'text/csv');
  };
  S.actions['entries-csv'] = () => {
    const rows = [['id', 'datum', 'titel', 'ordner', 'quelle', 'woerter', 'schlagwoerter'].join(';')];
    A().shown().forEach(e => { const t = S.idx.tags.get(e.id) || { manual: [], auto: [] }; rows.push([e.id, new Date(e.created).toISOString(), S.titleOf(e), S.folderName(S.folderOf(e.id)), S.SOURCES[e.source], words(e), [...t.manual, ...t.auto].join(' ')].map(csvCell).join(';')); });
    A().download(`sediment-eintraege-${A().dayKey(Date.now())}.csv`, '﻿' + rows.join('\n'), 'text/csv');
  };
  S.actions['kern-png'] = () => {
    const c = $('#kern'); if (!c) return;
    if (A().ui.view !== 'kern') { A().ui.view = 'kern'; A().render(); }
    requestAnimationFrame(() => { const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = `sediment-kern-${A().dayKey(Date.now())}.png`; a.click(); });
  };
  S.actions['folder-md'] = (el, ds) => {
    const fid = ds.fid || A().ui.folder || (A().ui.akte);
    const list = S.visible().filter(e => S.folderOf(e.id) === fid).sort((a, b) => a.created - b.created);
    const md = `# ${S.folderName(fid)}\n\n${list.length} Einträge\n\n` + list.map(e => `## ${S.titleOf(e)}\n*${new Date(e.created).toLocaleString('de-DE')} · ${S.SOURCES[e.source]}*\n\n${S.textOf(e).replace(/^#\s.*\n/, '')}\n`).join('\n');
    A().download(`${S.folderName(fid).replace(/[^\wäöüÄÖÜß-]+/g, '-')}.md`, md, 'text/markdown');
  };
  S.actions['ics'] = () => {
    const pad = (n) => String(n).padStart(2, '0');
    const dt = (t) => { const d = new Date(t); return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`; };
    const ev = A().shown().map(e => `BEGIN:VEVENT\r\nUID:${e.id}@sediment\r\nDTSTAMP:${dt(Date.now())}\r\nDTSTART:${dt(e.created)}\r\nSUMMARY:${S.titleOf(e).replace(/[,;\\]/g, ' ')}\r\nCATEGORIES:${S.folderName(S.folderOf(e.id)).replace(/[,;\\]/g, ' ')}\r\nEND:VEVENT`).join('\r\n');
    A().download('sediment.ics', `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Sediment//DE\r\n${ev}\r\nEND:VCALENDAR\r\n`, 'text/calendar');
  };

  // ---------- Einbau in die Oberfläche ----------
  S.hooks.ready.push(() => {
    A().VIEWS.statistik = viewStatistik;
    setupWriter();
    const ts = $('#themeSel'); ts.innerHTML = Object.entries(THEMES).map(([k, l]) => `<option value="${k}">${l}</option>`).join('');
    const ps = $('#paletteSel'); ps.innerHTML = Object.entries(PALS).map(([k, l]) => `<option value="${k}">${l}</option>`).join('');
    ts.value = S.db.settings.theme; ps.value = S.db.settings.palette;
    const fs = $('#fontScale');
    fs.value = S.db.settings.fontScale || 100; $('#fontScaleVal').textContent = fs.value + ' %';
    fs.addEventListener('input', () => { $('#fontScaleVal').textContent = fs.value + ' %'; document.documentElement.style.zoom = fs.value / 100; });
    fs.addEventListener('change', () => S.setSetting('fontScale', +fs.value));
    const rm = $('#reduceMotion');
    rm.checked = !!S.db.settings.reduceMotion;
    rm.addEventListener('change', () => { S.setSetting('reduceMotion', rm.checked); document.documentElement.dataset.motion = rm.checked ? 'reduced' : ''; });
    document.documentElement.dataset.motion = S.db.settings.reduceMotion ? 'reduced' : '';
    syncSchemaDims();
    // Akten: Markdown-Export pro Ordner
    S.hooks.afterRender.push(() => {
      const ui = A().ui;
      if (ui.view === 'mehr') { renderSchemas(); }
      const ah = $('#akten .akte-head');
      if (ui.view === 'akten' && ui.akte && ah && !ah.querySelector('.akmd')) ah.insertAdjacentHTML('beforeend', `<button class="link akmd" data-act="folder-md" data-fid="${ui.akte}">Als Markdown exportieren</button>`);
      const h = $('#todayBox');
      if (h && ui.view === 'kern') {
        const md = A().dayKey(Date.now()).slice(5), y = new Date().getFullYear();
        const n = S.visible().filter(e => A().dayKey(e.created).slice(5) === md && new Date(e.created).getFullYear() < y).length;
        h.hidden = !n; h.innerHTML = n ? `<button class="link" data-act="onthisday">Heute vor einem Jahr und früher: ${n}</button>` : '';
      }
    });
    S.onChange(syncSchemaDims);
    A().render();
  });
  S.THEMES = THEMES; S.PALS = PALS;
})();
