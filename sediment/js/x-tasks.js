/* Erweiterungen 20: Eisenhower-Matrix, Aufgaben verschieben, „wartet auf“, Aufgabenfilter, Erledigtes je Woche,
   Zähler für Überfälliges, Zeiterfassung mit Bericht und CSV, Portionen umrechnen, Einkaufsliste, KI-Anbindung. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const TASK = /^(\s*[-*]\s+)\[([ xX])\]\s+(.*)$/;
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const hm = (min) => `${Math.floor(min / 60)}:${pad(Math.round(min % 60))} h`;
  const DATE_RX = /@\d{4}-\d\d-\d\d\b|@\d{1,2}\.\d{1,2}\.(\d{4})?/;

  // ---------- Aufgaben verschieben ----------
  /** Neue Fälligkeit: „morgen“ ab heute, „woche“ sieben Tage nach der alten Fälligkeit (frühestens ab heute). */
  S.snoozeTask = (id, n, mode) => {
    const e = S.db.entries.find(x => x.id === id); if (!e) return null; const t = S.tasksOf(e)[n]; if (!t || t.done) return null;
    const base = Math.max(today0(), t.due || 0), next = iso(mode === 'woche' ? base + 7 * 864e5 + 3600e3 : (+mode > 0 ? today0() + +mode * 864e5 : today0() + 864e5) + 3600e3);
    const lines = S.current(e).split('\n'), m = lines[t.line].match(TASK);
    lines[t.line] = `${m[1]}[ ] ${DATE_RX.test(m[3]) ? m[3].replace(DATE_RX, '@' + next) : `${m[3]} @${next}`}`;
    S.mutate('Aufgabe verschoben', () => S.addVersion(e, lines.join('\n'), 'du', `Aufgabe auf ${next} verschoben`)); return next;
  };
  S.actions['task-snooze'] = (el, ds, ev) => { ev.preventDefault(); ev.stopPropagation(); S.snoozeTask(ds.eid, +ds.n, ds.mode); };

  // ---------- Eisenhower-Matrix ----------
  S.eisenhower = () => {
    const horizon = today0() + 3 * 864e5, q = { sofort: [], planen: [], abgeben: [], spaeter: [] };
    A().shown().forEach(e => S.tasksOf(e).forEach(t => { if (t.done) return; const w = S.prioOf(t.text) >= 2, d = t.due != null && t.due < horizon; q[w && d ? 'sofort' : w ? 'planen' : d ? 'abgeben' : 'spaeter'].push({ e, t }); }));
    Object.values(q).forEach(l => l.sort((a, b) => (a.t.due || 9e15) - (b.t.due || 9e15) || S.prioOf(b.t.text) - S.prioOf(a.t.text)));
    return q;
  };
  const inDays = (t) => { const d = Math.round((t - today0()) / 864e5); return d === 0 ? 'heute' : d === 1 ? 'morgen' : d === -1 ? 'gestern' : d < 0 ? `seit ${-d} Tagen` : `in ${d} Tagen`; };
  function taskRow(e, t, snooze = true) {
    const { esc } = A(), over = t.due != null && t.due < today0();
    return `<label class="task"><input type="checkbox" data-act="task-toggle" data-eid="${e.id}" data-n="${t.n}"><span class="tt">${t.due != null ? `<span class="due ${over ? 'over' : ''}">${inDays(t.due)}</span> ` : ''}${esc(S.taskPlain(t.text))}</span>${snooze ? snoozeBtns(e.id, t.n) : ''}<button class="link" data-id="${e.id}">${esc(S.titleOf(e))}</button></label>`;
  }
  const snoozeBtns = (eid, n) => `<span class="snz"><button class="link" data-act="task-snooze" data-eid="${eid}" data-n="${n}" data-mode="morgen" title="Auf morgen verschieben">morgen</button><button class="link" data-act="task-snooze" data-eid="${eid}" data-n="${n}" data-mode="woche" title="Eine Woche später">+1 Woche</button></span>`;
  function matrixView() {
    const q = S.eisenhower(), box = (k, title, hint) => `<section class="eq eq-${k}"><h3>${title} <small>${q[k].length}</small></h3><p class="muted">${hint}</p>${q[k].slice(0, 40).map(({ e, t }) => taskRow(e, t)).join('') || '<p class="muted">nichts</p>'}${q[k].length > 40 ? `<p class="muted">und ${q[k].length - 40} weitere</p>` : ''}</section>`;
    $('#taskMeta').textContent = `${Object.values(q).reduce((a, l) => a + l.length, 0)} offene Aufgaben`;
    $('#taskOut').innerHTML = `<div class="eisen">${box('sofort', 'Wichtig und dringend', 'Priorität !! oder !!!, fällig in den nächsten drei Tagen oder überfällig')}${box('planen', 'Wichtig, nicht dringend', 'Einplanen')}${box('abgeben', 'Dringend, nicht wichtig', 'Abgeben oder kurz erledigen')}${box('spaeter', 'Weder noch', 'Später oder streichen')}</div>`;
  }

  // ---------- Wartet auf ----------
  S.waitingTasks = () => A().shown().flatMap(e => S.tasksOf(e).filter(t => !t.done).map(t => { const m = t.text.match(/wartet auf:?\s+([A-ZÄÖÜ][\wäöüß.-]*(?:\s[A-ZÄÖÜ][\wäöüß-]*)?)/i); return m ? { e, t, wer: m[1].replace(/[.,;:]+$/, '') } : null; })).filter(Boolean);
  function waitView() {
    const { esc } = A(), by = new Map(); S.waitingTasks().forEach(x => { if (!by.has(x.wer)) by.set(x.wer, []); by.get(x.wer).push(x); });
    $('#taskMeta').textContent = `${[...by.values()].reduce((a, l) => a + l.length, 0)} Aufgaben warten auf andere`;
    $('#taskOut').innerHTML = [...by].sort((a, b) => b[1].length - a[1].length).map(([w, l]) => `<h2 class="sub">${esc(w)} <small>${l.length}</small></h2>${l.map(({ e, t }) => taskRow(e, t)).join('')}`).join('') || '<div class="empty">Nichts wartet. Schreib <code>wartet auf Name</code> in eine Aufgabe.</div>';
  }

  // ---------- Erledigt je Woche ----------
  /** Zählt Haken, die zwischen zwei Fassungen dazugekommen sind, je Kalenderwoche (Montag). */
  S.doneByWeek = (weeks = 8) => {
    const mon = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); };
    const start = mon(Date.now()) - (weeks - 1) * 7 * 864e5, out = new Map(Array.from({ length: weeks }, (_, i) => [start + i * 7 * 864e5, 0]));
    const cnt = (t) => (String(t).match(/^\s*[-*]\s+\[[xX]\]/gm) || []).length;
    A().shown().forEach(e => { if (e.messages) return; let prev = cnt(e.original); (e.versions || []).forEach(v => { const c = cnt(v.text); if (c > prev && v.at >= start) { const k = mon(v.at); if (out.has(k)) out.set(k, out.get(k) + c - prev); } prev = c; }); });
    return [...out].map(([t, n]) => ({ woche: iso(t), n }));
  };
  function doneChart() {
    const d = S.doneByWeek(), mx = Math.max(1, ...d.map(x => x.n)), tot = d.reduce((a, x) => a + x.n, 0);
    $('#taskOut').insertAdjacentHTML('afterbegin', `<section class="donew"><h2 class="sub">Erledigt je Woche</h2><div class="fbars">${d.map(x => `<div title="Woche ab ${new Date(x.woche + 'T12:00').toLocaleDateString('de-DE')}: ${x.n}"><i style="height:${Math.round(x.n / mx * 100)}%"></i><small>${new Date(x.woche + 'T12:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })}</small></div>`).join('')}</div><p class="muted">${tot} Aufgaben in acht Wochen abgehakt</p></section>`);
  }

  // ---------- Einbau in die Aufgabenansicht ----------
  function taskExtras() {
    const segs = $('#taskSegs'); if (!segs) return; const mode = A().ui.taskMode || 'offen';
    if (!segs.querySelector('[data-m="matrix"]')) segs.insertAdjacentHTML('beforeend', `<button class="seg-btn ${mode === 'matrix' ? 'on' : ''}" data-act="task-mode" data-m="matrix">Matrix</button><button class="seg-btn ${mode === 'warten' ? 'on' : ''}" data-act="task-mode" data-m="warten">Wartet auf</button>`);
    if (mode === 'matrix') matrixView(); if (mode === 'warten') waitView(); if (mode === 'erledigt') doneChart();
    if (mode === 'faellig') $('#taskOut').querySelectorAll('label.task').forEach(l => { const c = l.querySelector('[data-act="task-toggle"]'); if (c && !l.querySelector('.snz')) l.querySelector('.tt').insertAdjacentHTML('afterend', snoozeBtns(c.dataset.eid, c.dataset.n)); });
    let f = $('#taskFilter'); if (!f) { segs.insertAdjacentHTML('afterend', '<input id="taskFilter" class="field small" type="search" placeholder="Aufgaben filtern" autocomplete="off">'); f = $('#taskFilter'); f.addEventListener('input', filterTasks); } f.value = A().ui.taskFilter || ''; filterTasks();
  }
  function filterTasks() {
    const f = $('#taskFilter'), q = (f ? f.value : '').trim().toLowerCase(); A().ui.taskFilter = q; let shown = 0, all = 0;
    document.querySelectorAll('#taskOut .task').forEach(l => { all++; const ok = !q || l.textContent.toLowerCase().includes(q); l.hidden = !ok; if (ok) shown++; });
    document.querySelectorAll('#taskOut h2.sub').forEach(h => { if (h.closest('.donew')) return; let n = h.nextElementSibling, any = false; while (n && !n.matches('h2')) { if (n.matches('.task') && !n.hidden) any = true; n = n.nextElementSibling; } h.hidden = !!q && !any; });
    let fm = $('#taskFilterMsg'); if (q) { if (!fm) { f.insertAdjacentHTML('afterend', '<span id="taskFilterMsg" class="muted"></span>'); fm = $('#taskFilterMsg'); } fm.textContent = `${shown} von ${all}`; } else if (fm) fm.remove();
  }
  function navBadge() {
    const b = $('.nav[data-view="aufgaben"]'); if (!b) return; const t0 = today0();
    const n = S.idx.active.reduce((a, e) => a + S.tasksOf(e).filter(t => !t.done && t.due != null && t.due < t0).length, 0);
    let s = b.querySelector('.navbadge'); if (!n) { if (s) s.remove(); return; } if (!s) { b.insertAdjacentHTML('beforeend', '<b class="navbadge" title="überfällige Aufgaben"></b>'); s = b.querySelector('.navbadge'); } s.textContent = n;
  }
  const tm = S.actions['task-mode']; S.actions['task-mode'] = (el, ds, ev) => { A().ui.taskMode = ds.m; tm(el, ds, ev); taskExtras(); };

  // ---------- Zeiterfassung ----------
  const LOG = () => S.db.timeLog || [];
  S.timeOf = (id) => LOG().filter(x => x.id === id).reduce((a, x) => a + (x.to - x.from) / 6e4, 0);
  S.timerStart = (id, now = Date.now()) => { const cur = S.db.settings.timer; if (cur && cur.id === id) return cur; if (cur) S.timerStop(now); const t = { id, from: now }; S.setSetting('timer', t); refreshTimer(); return t; };
  S.timerStop = (now = Date.now()) => { const cur = S.db.settings.timer; if (!cur) return null; S.setSetting('timer', null); const min = (now - cur.from) / 6e4; if (min >= 0.5) S.mutate('Zeit erfasst', d => { d.timeLog = [...(d.timeLog || []), { id: cur.id, from: cur.from, to: now }]; }); refreshTimer(); return { id: cur.id, minuten: Math.round(min), erfasst: min >= 0.5 }; };
  S.timeAdd = (id, min, at = Date.now()) => { if (!(min > 0)) return; S.mutate('Zeit nachgetragen', d => { d.timeLog = [...(d.timeLog || []), { id, from: at - min * 6e4, to: at, manual: true }]; }); };
  S.timeReport = (days = 30, now = Date.now()) => {
    const from = today0() - (days - 1) * 864e5, l = LOG().filter(x => x.to >= from && x.from <= now), byF = new Map(), byE = new Map(), byD = new Map();
    l.forEach(x => { const m = (x.to - Math.max(x.from, from)) / 6e4, f = S.folderOf(x.id) || 'inbox'; byF.set(f, (byF.get(f) || 0) + m); byE.set(x.id, (byE.get(x.id) || 0) + m); const k = iso(x.from); byD.set(k, (byD.get(k) || 0) + m); });
    return { tage: days, minuten: Math.round([...byF.values()].reduce((a, b) => a + b, 0)), ordner: [...byF].sort((a, b) => b[1] - a[1]).map(([f, m]) => ({ ordner: S.folderName(f), id: f, minuten: Math.round(m) })), eintraege: [...byE].sort((a, b) => b[1] - a[1]).map(([id, m]) => ({ id, titel: S.idx.byId.get(id) ? S.titleOf(S.idx.byId.get(id)) : '(gelöscht)', minuten: Math.round(m) })), tage14: Array.from({ length: 14 }, (_, i) => { const k = iso(today0() - (13 - i) * 864e5 + 3600e3); return { tag: k, minuten: Math.round(byD.get(k) || 0) }; }) };
  };
  S.timeCsv = () => { const q = (s) => `"${String(s).replace(/"/g, '""')}"`; return ['Eintrag;Ordner;Beginn;Ende;Minuten;Art', ...LOG().slice().sort((a, b) => a.from - b.from).map(x => { const e = S.idx.byId.get(x.id) || S.db.entries.find(y => y.id === x.id); const dt = (t) => new Date(t).toLocaleString('sv-SE').slice(0, 16); return [q(e ? S.titleOf(e) : '(gelöscht)'), q(S.folderName(S.folderOf(x.id) || 'inbox')), dt(x.from), dt(x.to), Math.round((x.to - x.from) / 6e4), x.manual ? 'nachgetragen' : 'Stoppuhr'].join(';'); })].join('\r\n'); };
  S.actions['timer-start'] = () => { const id = A().ui.openId; if (id) S.timerStart(id); A().render(); };
  S.actions['timer-stop'] = () => { S.timerStop(); A().render(); };
  S.actions['time-add'] = () => { const id = A().ui.openId; if (!id) return; const v = prompt('Wie viele Minuten nachtragen? (auch 1:30 für eineinhalb Stunden)', '30'); if (!v) return; const m = v.match(/^(\d+):([0-5]\d)$/) ? +v.split(':')[0] * 60 + +v.split(':')[1] : parseFloat(v.replace(',', '.')); if (m > 0 && m < 24 * 60) S.timeAdd(id, m); };
  S.actions['time-del'] = (el, ds) => { const i = +ds.i; S.mutate('Zeit gelöscht', d => { d.timeLog = (d.timeLog || []).filter((_, j) => j !== i); }); };
  S.actions['time-csv'] = () => A().download('zeiterfassung.csv', '﻿' + S.timeCsv(), 'text/csv');
  function timeBox(e, box) {
    if (e.messages) return; const der = box.querySelector('.derived'); if (!der) return;
    const cur = S.db.settings.timer, run = cur && cur.id === e.id, tot = S.timeOf(e.id), sess = LOG().map((x, i) => ({ ...x, i })).filter(x => x.id === e.id);
    der.insertAdjacentHTML('beforebegin', `<div class="timebox"><span class="muted">Zeit</span> <b>${tot || run ? hm(tot) : 'noch keine'}</b>${sess.length ? ` <small class="muted">in ${sess.length} ${sess.length === 1 ? 'Sitzung' : 'Sitzungen'}</small>` : ''}
      ${run ? `<button class="on" data-act="timer-stop">Stopp <span class="tclock">${hm((Date.now() - cur.from) / 6e4)}</span></button>` : '<button data-act="timer-start">Stoppuhr starten</button>'}<button class="link" data-act="time-add">nachtragen</button>
      ${sess.length ? `<details><summary>Sitzungen</summary><ul class="tsess">${sess.slice(-20).reverse().map(x => `<li>${new Date(x.from).toLocaleString('de-DE', { day: 'numeric', month: 'numeric', year: '2-digit', hour: '2-digit', minute: '2-digit' })} <b>${hm((x.to - x.from) / 6e4)}</b>${x.manual ? ' <small class="muted">nachgetragen</small>' : ''} <button class="link" data-act="time-del" data-i="${x.i}" title="Löschen">×</button></li>`).join('')}</ul></details>` : ''}</div>`);
  }
  let tick = null;
  function refreshTimer() {
    const cur = S.db.settings.timer, foot = $('.sidefoot'); let s = $('#timerSide');
    if (!cur) { if (s) s.remove(); clearInterval(tick); tick = null; return; }
    const e = S.idx.byId.get(cur.id); if (!foot) return;
    if (!s) { foot.insertAdjacentHTML('beforebegin', '<div id="timerSide" class="timerside"></div>'); s = $('#timerSide'); }
    s.innerHTML = `<span class="tdot"></span><button class="link" data-id="${cur.id}">${A().esc(e ? S.titleOf(e) : 'Eintrag')}</button> <b>${hm((Date.now() - cur.from) / 6e4)}</b> <button class="link" data-act="timer-stop">Stopp</button>`;
    if (!tick) tick = setInterval(() => { refreshTimer(); document.querySelectorAll('.tclock').forEach(c => { const t = S.db.settings.timer; if (t) c.textContent = hm((Date.now() - t.from) / 6e4); }); }, 30000);
  }
  function statTime() {
    const out = $('#statOut'); if (!out || $('#timeStat')) return; const r = S.timeReport(30); if (!LOG().length) return; const { esc } = A();
    const mx = Math.max(1, ...r.ordner.map(x => x.minuten)), md = Math.max(1, ...r.tage14.map(x => x.minuten));
    out.insertAdjacentHTML('beforeend', `<h2 class="sub" id="timeStat">Erfasste Zeit, letzte 30 Tage</h2><p class="muted">${hm(r.minuten)} insgesamt <button class="link" data-act="time-csv">Alle Zeiten als CSV</button></p>
      <div class="tbars">${r.ordner.map(x => `<div><span>${esc(x.ordner)}</span><i style="width:${Math.round(x.minuten / mx * 100)}%;background:${S.folderColor(x.id)}"></i><b>${hm(x.minuten)}</b></div>`).join('')}</div>
      <h2 class="sub">Je Tag, letzte 14 Tage</h2><div class="fbars">${r.tage14.map(x => `<div title="${new Date(x.tag + 'T12:00').toLocaleDateString('de-DE')}: ${hm(x.minuten)}"><i style="height:${Math.round(x.minuten / md * 100)}%"></i><small>${new Date(x.tag + 'T12:00').getDate()}</small></div>`).join('')}</div>`);
  }

  // ---------- Rezepte: Portionen und Einkaufsliste ----------
  const UNITS = 'kg|g|mg|ml|cl|dl|l|EL|TL|Prisen?|Stück|Stk\\.?|Bund|Dosen?|Pck\\.?|Päckchen|Packungen?|Becher|Zehen?|Tassen?|Scheiben?|Msp\\.?|Handvoll';
  const ING = new RegExp(`^(\\s*[-*]\\s+(?:\\[[ xX]\\]\\s+)?)(\\d+(?:[.,]\\d+)?|\\d+\\/\\d+|½|¼|¾)(?:\\s*(${UNITS})(?![\\wäöü]))?\\s+(.+)$`);
  const qty = (s) => s === '½' ? 0.5 : s === '¼' ? 0.25 : s === '¾' ? 0.75 : s.includes('/') ? +s.split('/')[0] / +s.split('/')[1] : parseFloat(s.replace(',', '.'));
  const fmtQ = (n) => { const r = Math.round(n * 100) / 100, i = Math.floor(r), f = { 0.25: '¼', 0.5: '½', 0.75: '¾' }[Math.round((r - i) * 100) / 100]; return f ? (i ? i + f : f) : r.toLocaleString('de-DE', { maximumFractionDigits: 2 }); };
  const COUNTABLE = /^(|Stück|Stk\.?|Prisen?|Zehen?|Dosen?|Bund|Becher|Pck\.?|Päckchen|Packungen?|Scheiben?|Tassen?|Handvoll)$/;
  /** Zählbares (Eier, Prisen, Zehen …) auf halbe Stücke runden, abgewogene Mengen auf zwei Stellen. */
  const roundQ = (x) => COUNTABLE.test(x.einheit) ? Math.max(0.5, Math.round(x.menge * 2) / 2) : x.menge;
  S.servingsOf = (text) => { const m = String(text).match(/(?:für|Portionen:?|Personen:?|ergibt)\s*(\d{1,2})\s*(?:Portionen|Personen|Stück)?/i); return m ? +m[1] : null; };
  S.ingredientsOf = (text) => String(text).split('\n').map(l => l.match(ING)).filter(Boolean).map(m => ({ menge: qty(m[2]), einheit: m[3] || '', name: m[4].trim() }));
  S.scaleRecipe = (text, from, to) => S.ingredientsOf(text).map(x => { const y = { ...x, menge: x.menge * to / from }; return from === to ? y : { ...y, menge: roundQ(y) }; });
  function recipeBox(e, box) {
    if (e.messages) return; const t = S.current(e), sv = S.servingsOf(t), ing = S.ingredientsOf(t); if (!sv || ing.length < 2) return; const der = box.querySelector('.derived'); if (!der) return;
    const cur = (S.db.derived[e.id] || {}).portions || sv;
    der.insertAdjacentHTML('beforebegin', `<details class="recipe" ${cur !== sv || A().ui.recipeOpen === e.id ? 'open' : ''}><summary>Portionen umrechnen</summary><div class="row"><button data-act="portion" data-d="-1" aria-label="weniger">−</button><b id="portN">${cur}</b><span class="muted">Portionen (im Rezept ${sv})</span><button data-act="portion" data-d="1" aria-label="mehr">+</button></div><ul class="ingl">${S.scaleRecipe(t, sv, cur).map(x => `<li><b>${fmtQ(x.menge)}${x.einheit ? ' ' + A().esc(x.einheit) : ''}</b> ${A().esc(x.name)}</li>`).join('')}</ul></details>`);
  }
  S.actions['portion'] = (el, ds) => { const e = S.idx.byId.get(A().ui.openId); if (!e) return; const sv = S.servingsOf(S.current(e)); const d = S.db.derived[e.id] = S.db.derived[e.id] || {}; A().ui.recipeOpen = e.id; d.portions = Math.max(1, Math.min(99, (d.portions || sv) + +ds.d)); S.save(); A().render(); };
  const NORM = { kg: ['g', 1000], l: ['ml', 1000], cl: ['ml', 10], dl: ['ml', 100], 'Stk.': ['Stück', 1], Stk: ['Stück', 1], Prisen: ['Prise', 1], Dosen: ['Dose', 1], Zehen: ['Zehe', 1], Tassen: ['Tasse', 1], Scheiben: ['Scheibe', 1], Packungen: ['Packung', 1], 'Pck.': ['Packung', 1], Pck: ['Packung', 1], Päckchen: ['Packung', 1] };
  /** Zutaten mehrerer Einträge zusammengezählt, gleiche Einheiten zusammengefasst (kg in g, l in ml). */
  S.shoppingList = (entries) => {
    const m = new Map();
    entries.forEach(e => S.ingredientsOf(S.current(e)).forEach(x => { const [u, f] = NORM[x.einheit] || [x.einheit, 1]; const name = x.name.replace(/\s*\(.*?\)\s*$/, '').replace(/,.*$/, '').trim(); const k = name.toLowerCase() + '|' + u; const o = m.get(k) || { name, einheit: u, menge: 0, aus: new Set() }; o.menge += x.menge * f; o.aus.add(S.titleOf(e)); m.set(k, o); }));
    return [...m.values()].map(o => { let { menge, einheit } = o; if (einheit === 'g' && menge >= 1000) { menge /= 1000; einheit = 'kg'; } if (einheit === 'ml' && menge >= 1000) { menge /= 1000; einheit = 'l'; } return { name: o.name, einheit, menge, aus: [...o.aus] }; }).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  };
  S.shoppingNote = (entries) => { const l = S.shoppingList(entries); if (!l.length) return null; const text = `# Einkaufsliste\n\nAus ${entries.map(e => `[[${S.titleOf(e)}]]`).join(', ')}\n\n` + l.map(x => `- [ ] ${fmtQ(x.menge)}${x.einheit ? ' ' + x.einheit : ''} ${x.name}`).join('\n'); const n = S.makeEntry({ text, source: 'notiz' }); S.mutate('Einkaufsliste', d => d.entries.push(n)); return { e: n, n: l.length }; };
  S.actions['bulk-shop'] = () => { const l = [...(S.bulkSel || [])].map(id => S.idx.byId.get(id)).filter(Boolean); const r = S.shoppingNote(l); if (!r) return alert('In der Auswahl stehen keine Zutaten mit Mengen (etwa „- 500 g Mehl“).'); S.bulkSel.clear(); S.renderBulk(); S.UI.openEntry(r.e.id); };

  // ---------- Suchoperator hat:zeit ----------
  const pq0 = S.parseQuery;
  S.parseQuery = (q) => { const tests = []; const rest = String(q || '').replace(/(^|\s)(-?)hat:zeit\b/gi, (m, pre, neg) => { const t = (e) => S.timeOf(e.id) > 0; tests.push(neg ? (e) => !t(e) : t); return pre || ' '; }); const r = pq0(rest); if (!tests.length) return r; const all = r.test ? [r.test, ...tests] : tests; return { text: r.text, test: (e) => all.every(f => f(e)) }; };

  // ---------- KI ----------
  const R = S.AI.run, find = (x) => S.idx.byId.get(x) ? x : S.idx.byTitle.get(String(x || '').toLowerCase());
  R.zeiterfassung = (a) => {
    const act = a.aktion || 'bericht';
    if (act === 'start') { const id = find(a.id || a.titel) || A().ui.openId; if (!id) return { fehler: 'Eintrag angeben' }; S.timerStart(id); return { ok: true, laeuft: S.titleOf(S.idx.byId.get(id)) }; }
    if (act === 'stopp') { const r = S.timerStop(); return r ? { ok: true, titel: S.titleOf(S.idx.byId.get(r.id)), minuten: r.minuten } : { fehler: 'Keine Stoppuhr läuft' }; }
    if (act === 'nachtragen') { const id = find(a.id || a.titel); if (!id || !(a.minuten > 0)) return { fehler: 'Eintrag und Minuten angeben' }; S.timeAdd(id, +a.minuten); return { ok: true, gesamt_minuten: Math.round(S.timeOf(id)) }; }
    const r = S.timeReport(+a.tage || 30), cur = S.db.settings.timer; return { ...r, laeuft: cur ? { titel: S.titleOf(S.idx.byId.get(cur.id) || { text: '' }), seit_minuten: Math.round((Date.now() - cur.from) / 6e4) } : null };
  };
  R.einkaufsliste = (a) => { const l = (a.ids || []).map(find).map(id => S.idx.byId.get(id)).filter(Boolean); if (!l.length) return { fehler: 'ids oder Titel der Rezepte angeben' }; const r = S.shoppingNote(l); return r ? { ok: true, id: r.e.id, positionen: r.n, liste: S.current(r.e) } : { fehler: 'Keine Zutaten mit Mengen gefunden' }; };
  R.aufgabe_verschieben = (a) => { const id = find(a.id); if (!id) return { fehler: 'Eintrag nicht gefunden' }; const r = S.snoozeTask(id, +a.nummer || 0, a.tage ? String(+a.tage) : 'morgen'); return r ? { ok: true, faellig: r } : { fehler: 'Offene Aufgabe mit dieser Nummer nicht gefunden (gezählt ab 0)' }; };
  S.AI.localExtra.push((t, low, ctx) => {
    if (/^(stoppuhr starten|starte (die )?(stoppuhr|zeiterfassung)|zeit (erfassen|starten))$/.test(low)) { const id = ctx && ctx.openId; if (!id) return 'Öffne zuerst den Eintrag, für den die Zeit laufen soll.'; S.timerStart(id); return `Die Stoppuhr läuft für „${S.titleOf(S.idx.byId.get(id))}“.`; }
    if (/^(stoppuhr stoppen|stopp|stop|zeit stoppen|stoppe (die )?(stoppuhr|zeiterfassung))$/.test(low)) { const r = S.timerStop(); return !r ? 'Es läuft keine Stoppuhr.' : r.erfasst ? `${r.minuten} ${r.minuten === 1 ? 'Minute' : 'Minuten'} für „${S.titleOf(S.idx.byId.get(r.id))}“ erfasst.` : 'Gestoppt. Unter einer halben Minute wird nichts erfasst.'; }
    if (/^(zeitbericht|wie viel zeit habe ich( diesen monat)? (gearbeitet|erfasst))$/.test(low)) { const r = S.timeReport(30); return r.minuten ? `Letzte 30 Tage: ${hm(r.minuten)}. ` + r.ordner.slice(0, 5).map(x => `${x.ordner} ${hm(x.minuten)}`).join(', ') + '.' : 'In den letzten 30 Tagen ist keine Zeit erfasst.'; }
    if (/^(was ist wichtig und dringend|eisenhower|matrix)$/.test(low)) { const q = S.eisenhower(); return q.sofort.length ? `Wichtig und dringend: ` + q.sofort.slice(0, 6).map(x => S.taskPlain(x.t.text)).join('; ') + '.' : `Nichts ist zugleich wichtig und dringend. ${q.planen.length} wichtige Aufgaben zum Einplanen.`; }
    return null;
  });

  // ---------- Einbau ----------
  S.hooks.entryPanel.push((e, box) => { timeBox(e, box); recipeBox(e, box); });
  S.hooks.ready.push(() => {
    S.hooks.afterRender.push(() => { const v = A().ui.view; if (v === 'aufgaben') taskExtras(); if (v === 'statistik') statTime(); navBadge(); refreshTimer(); });
    A().render();
  });
})();
