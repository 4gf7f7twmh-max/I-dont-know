/* Erweiterungen 14: Prioritäten und wiederkehrende Aufgaben, Häkchen zurücksetzen, Textbausteine,
   Wortziel je Notiz, Tabellen einfügen und sortieren, Glossar, Demnächst, Ordnerstatistik, Fokuszeit,
   Blättern im Ordner, Verweis kopieren, Später lesen, weitere Suchoperatoren, Aufgaben als ICS, KI-Anbindung. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const words = (t) => (String(t).match(/\S+/g) || []).length;
  const TASK = /^(\s*[-*]\s+)\[( |x|X)\]\s+(.*)$/;
  const iso = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const inDays = (t) => { const n = Math.round((t - today0()) / 864e5); return n === 0 ? 'heute' : n === 1 ? 'morgen' : n < 0 ? `seit ${-n} Tagen` : `in ${n} Tagen`; };

  // ---------- Prioritäten ----------
  /** „!!!“ hoch, „!!“ mittel, „!“ niedrig, als eigenes Wort in der Aufgabe. */
  S.prioOf = (text) => { const m = String(text).match(/(?:^|\s)(!{1,3})(?=\s|$)/); return m ? m[1].length : 0; };
  const PRIO = ['', 'niedrig', 'mittel', 'hoch'];
  /** Aufgabentext ohne @Datum, @Wiederholung und Prioritätszeichen. */
  S.taskPlain = (text) => String(text).replace(/@\S+/g, '').replace(/(?:^|\s)!{1,3}(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
  function prioTasks() {
    const { esc } = A();
    return A().shown().flatMap(e => S.tasksOf(e).filter(t => !t.done).map(t => ({ e, t, p: S.prioOf(t.text) }))).filter(x => x.p).sort((a, b) => b.p - a.p || (a.t.due || 9e15) - (b.t.due || 9e15)).map(({ e, t, p }) =>
      `<label class="task"><input type="checkbox" data-act="task-toggle" data-eid="${e.id}" data-n="${t.n}"><span class="tt"><span class="prio p${p}">${PRIO[p]}</span> ${t.due != null ? `<span class="due">${inDays(t.due)}</span> ` : ''}${esc(S.taskPlain(t.text))}</span><button class="link" data-id="${e.id}">${esc(S.titleOf(e))}</button></label>`);
  }
  function addPrioSeg() {
    const segs = $('#taskSegs'); if (!segs) return;
    const mode = A().ui.taskMode || 'offen';
    if (!segs.querySelector('[data-m="prio"]')) segs.insertAdjacentHTML('beforeend', `<button class="seg-btn ${mode === 'prio' ? 'on' : ''}" data-act="task-mode" data-m="prio">Nach Priorität</button>`);
    if (mode === 'prio') {
      const rows = prioTasks();
      $('#taskMeta').textContent = `${rows.length} Aufgaben mit Priorität`;
      $('#taskOut').innerHTML = rows.join('') || '<div class="empty">Keine offenen Aufgaben mit Priorität. Schreib <code>!!!</code> (hoch), <code>!!</code> oder <code>!</code> in die Aufgabe.</div>';
    }
  }
  const tm = S.actions['task-mode']; S.actions['task-mode'] = (el, ds, ev) => { tm(el, ds, ev); addPrioSeg(); };

  // ---------- Wiederkehrende Aufgaben ----------
  const REP = /@(täglich|werktags|wöchentlich|zweiwöchentlich|monatlich|jährlich)\b/i;
  S.nextDue = (kind, base) => {
    const d = new Date(base); d.setHours(12, 0, 0, 0);
    switch (kind.toLowerCase()) {
      case 'täglich': d.setDate(d.getDate() + 1); break;
      case 'werktags': do { d.setDate(d.getDate() + 1); } while (d.getDay() === 0 || d.getDay() === 6); break;
      case 'wöchentlich': d.setDate(d.getDate() + 7); break;
      case 'zweiwöchentlich': d.setDate(d.getDate() + 14); break;
      case 'monatlich': { const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + 1); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); break; }
      case 'jährlich': { const day = d.getDate(), mo = d.getMonth(); d.setDate(1); d.setFullYear(d.getFullYear() + 1); d.setDate(Math.min(day, new Date(d.getFullYear(), mo + 1, 0).getDate())); break; }
    }
    return d.getTime();
  };
  const toggle0 = S.toggleTask;
  S.toggleTask = (id, n) => {
    const e = S.db.entries.find(x => x.id === id); if (!e) return;
    const t = S.tasksOf(e)[n], rep = t && !t.done && t.text.match(REP);
    if (!rep) return toggle0(id, n);
    const lines = S.current(e).split('\n'), m = lines[t.line].match(TASK);
    const next = iso(S.nextDue(rep[1], Math.max(t.due || 0, today0())));
    const nt = /@\d{4}-\d\d-\d\d\b|@\d{1,2}\.\d{1,2}\.(\d{4})?/.test(m[3]) ? m[3].replace(/@\d{4}-\d\d-\d\d\b|@\d{1,2}\.\d{1,2}\.(\d{4})?/, '@' + next) : `${m[3]} @${next}`;
    lines.splice(t.line, 1, `${m[1]}[x] ${m[3]}`, `${m[1]}[ ] ${nt}`);
    S.mutate('Aufgabe abgehakt', () => S.addVersion(e, lines.join('\n'), 'du', `wiederkehrende Aufgabe abgehakt, nächste am ${next}`));
  };

  // ---------- Häkchen zurücksetzen ----------
  S.actions['tasks-reset'] = () => {
    const e = S.idx.byId.get(A().ui.openId); if (!e) return;
    const text = S.current(e).split('\n').map(l => { const m = l.match(TASK); return m && m[2] !== ' ' ? `${m[1]}[ ] ${m[3]}` : l; }).join('\n');
    if (text !== S.current(e)) S.mutate('Häkchen zurückgesetzt', () => S.addVersion(e, text, 'du', 'alle Häkchen zurückgesetzt'));
  };

  // ---------- Textbausteine ----------
  const BUILTIN = { heute: () => new Date().toLocaleDateString('de-DE'), jetzt: () => new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }), iso: () => iso(Date.now()) };
  S.snippets = () => S.db.settings.snippets || {};
  S.expandSnippet = (key) => { const own = S.snippets()[key.toLowerCase()]; if (own != null) return own; const b = BUILTIN[key.toLowerCase()]; return b ? b() : null; };
  function snippetInput(ev) {
    const w = ev.target; if (!ev.inputType || !/insertText|insertLineBreak/.test(ev.inputType)) return;
    const pos = w.selectionStart, before = w.value.slice(0, pos), m = before.match(/(^|\s);([\wäöüß-]{2,30})([ \n.,])$/i); if (!m) return;
    const rep = S.expandSnippet(m[2]); if (rep == null) return;
    const start = pos - m[2].length - 2;
    w.value = w.value.slice(0, start) + rep + m[3] + w.value.slice(pos);
    const np = start + rep.length + 1; w.setSelectionRange(np, np);
    w.dispatchEvent(new Event('input'));
  }
  function renderSnippets() {
    const box = $('#snipAdmin'); if (!box) return; const { esc } = A(), sn = S.snippets();
    box.innerHTML = `${Object.keys(sn).sort().map(k => `<div class="frow"><span><code>;${esc(k)}</code> ${esc(sn[k].slice(0, 70))}</span><button class="link" data-act="snip-del" data-k="${esc(k)}">entfernen</button></div>`).join('') || '<p class="muted">Noch keine eigenen Bausteine.</p>'}
      <div class="row wrap"><input id="snipKey" class="field" placeholder="Kürzel, z. B. gruss" style="max-width:160px"><input id="snipText" class="field" placeholder="Text, z. B. Viele Grüße, Anna"><button data-act="snip-add">Hinzufügen</button></div>
      <p class="muted">Eingebaut: <code>;heute</code> <code>;jetzt</code> <code>;iso</code>. Kürzel tippen, dann Leertaste.</p>`;
  }
  S.actions['snip-add'] = () => { const k = $('#snipKey').value.trim().replace(/^;/, '').toLowerCase(), t = $('#snipText').value; if (!/^[\wäöüß-]{2,30}$/i.test(k) || !t) return; S.setSetting('snippets', { ...S.snippets(), [k]: t }); renderSnippets(); };
  S.actions['snip-del'] = (el, ds) => { const s = { ...S.snippets() }; delete s[ds.k]; S.setSetting('snippets', s); renderSnippets(); };

  // ---------- Wortziel je Notiz ----------
  /** „Ziel: 800 Wörter“ irgendwo in der Notiz. Die Zielzeile selbst zählt nicht mit. */
  S.wordGoal = (text) => {
    const m = String(text).match(/^\s*Ziel:\s*(\d{1,6})\s*Wörter\s*$/im); if (!m) return null;
    const n = words(String(text).replace(m[0], '').replace(/^#.*$/m, ''));
    return { ziel: +m[1], ist: n, anteil: Math.min(1, n / +m[1]) };
  };
  const goalBar = (g) => `<div class="wgoal"><div class="bar"><i style="width:${Math.round(g.anteil * 100)}%"></i></div><span>${g.ist} von ${g.ziel} Wörtern${g.ist >= g.ziel ? ', Ziel erreicht' : ''}</span></div>`;
  function writerGoal() { const box = $('#wGoal'); if (!box) return; const g = S.wordGoal($('#writer').value); box.innerHTML = g ? goalBar(g) : ''; }

  // ---------- Tabellen einfügen und sortieren ----------
  /** Text aus einer Tabellenkalkulation (Tabulatoren) als Markdown-Tabelle. */
  S.tsvToTable = (text) => {
    const rows = String(text).replace(/\r/g, '').replace(/\n+$/, '').split('\n').map(r => r.split('\t'));
    if (rows.length < 2 || rows.some(r => r.length < 2) || new Set(rows.map(r => r.length)).size > 1) return null;
    const cell = (c) => c.trim().replace(/\|/g, '\\|');
    return [`| ${rows[0].map(cell).join(' | ')} |`, `| ${rows[0].map(() => '---').join(' | ')} |`, ...rows.slice(1).map(r => `| ${r.map(cell).join(' | ')} |`)].join('\n');
  };
  function writerPaste(ev) {
    const t = ev.clipboardData && ev.clipboardData.getData('text/plain'); if (!t || !t.includes('\t')) return;
    const md = S.tsvToTable(t); if (!md) return;
    ev.preventDefault(); const w = ev.target, a = w.selectionStart, b = w.selectionEnd;
    const pre = a > 0 && w.value[a - 1] !== '\n' ? '\n\n' : '';
    w.value = w.value.slice(0, a) + pre + md + '\n' + w.value.slice(b); const p = a + pre.length + md.length + 1; w.setSelectionRange(p, p); w.dispatchEvent(new Event('input'));
  }
  const cellVal = (td) => { const s = td.textContent.trim(), n = s.replace(/\./g, '').replace(',', '.').replace(/[%€$ ]/g, ''); return /^-?\d+(\.\d+)?$/.test(n) ? +n : s.toLowerCase(); };
  function sortTable(th) {
    const table = th.closest('table'), i = [...th.parentNode.children].indexOf(th), dir = th.dataset.dir === 'asc' ? 'desc' : 'asc';
    th.parentNode.querySelectorAll('th').forEach(x => { delete x.dataset.dir; x.classList.remove('on'); }); th.dataset.dir = dir; th.classList.add('on');
    const tb = table.tBodies[0];
    [...tb.rows].sort((r1, r2) => { const a = cellVal(r1.cells[i]), b = cellVal(r2.cells[i]); const c = typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), 'de'); return dir === 'asc' ? c : -c; }).forEach(r => tb.appendChild(r));
  }

  // ---------- Glossar ----------
  S.glossary = () => {
    const m = new Map();
    S.visible().forEach(e => { if (e.messages || S.AI.hidden(e)) return; S.current(e).split('\n').forEach((l, li) => {
      if (li === 0) return; let d = null;
      const c = l.match(/^\s*(?:[-*]\s+)?([^:{}]{2,40}?)\s+::\s+(.{2,200})$/); if (c && words(c[1]) <= 4) d = { q: c[1].trim(), a: c[2].trim() }; else d = S.definitionOf(l);
      if (!d) return; const k = d.q.toLowerCase(); if (!m.has(k)) m.set(k, { begriff: d.q, erklaerung: d.a.replace(/[.]$/, ''), id: e.id });
    }); });
    return [...m.values()].sort((a, b) => a.begriff.localeCompare(b.begriff, 'de'));
  };
  function renderGlossary() {
    const box = $('#glossOut'); if (!box) return; const { esc } = A(), g = S.glossary();
    const letter = (x) => { const c = x.begriff[0].toUpperCase().normalize('NFD')[0]; return /[A-Z]/.test(c) ? c : '#'; };
    const groups = new Map(); g.forEach(x => { const l = letter(x); if (!groups.has(l)) groups.set(l, []); groups.get(l).push(x); });
    box.innerHTML = g.length ? `<div class="azbar">${[...groups.keys()].map(l => `<a data-act="gloss-jump" data-l="${l}">${l}</a>`).join('')}</div><dl class="gloss">${[...groups].map(([l, xs]) => `<h4 id="gl-${l}">${l}</h4>` + xs.map(x => `<dt><a class="rel" data-id="${x.id}">${esc(x.begriff)}</a></dt><dd>${esc(x.erklaerung)}</dd>`).join('')).join('')}</dl><p class="muted">${g.length} Begriffe</p>` : '<p class="muted">Noch keine Begriffe. Zeilen wie <code>Hydration: Anteil des Wassers am Mehl</code> oder <code>Frage :: Antwort</code> landen hier.</p>';
  }
  S.actions['gloss-jump'] = (el, ds) => { const h = $('#gl-' + ds.l); if (h) h.scrollIntoView({ block: 'start' }); };
  S.actions['gloss-md'] = () => { const g = S.glossary(); if (!g.length) return; A().download(`sediment-glossar-${iso(Date.now())}.md`, `# Glossar\n\n${g.map(x => `**${x.begriff}**: ${x.erklaerung}`).join('\n\n')}\n`, 'text/markdown'); };

  // ---------- Demnächst im Kalender ----------
  S.upcoming = (days = 30) => {
    const t0 = today0(), t1 = t0 + days * 864e5, out = [];
    S.visible().forEach(e => {
      if (S.AI.hidden(e)) return;
      if (!e.messages) {
        S.tasksOf(e).forEach(t => { if (!t.done && t.due != null && t.due >= t0 && t.due < t1) out.push({ t: t.due, art: 'Aufgabe', text: S.taskPlain(t.text), id: e.id }); });
        (S.mentionedDates ? S.mentionedDates(e) : []).forEach(ts => { if (ts >= t0 && ts < t1) out.push({ t: ts, art: 'Erwähnt', text: S.titleOf(e), id: e.id }); });
      }
      const r = S.reviewOf && S.reviewOf(e.id); if (r && r >= t0 && r < t1) out.push({ t: r, art: 'Wiedervorlage', text: S.titleOf(e), id: e.id });
    });
    return out.sort((a, b) => a.t - b.t);
  };
  function renderSoon() {
    const box = $('#calSoon'); if (!box) return; const { esc } = A(), u = S.upcoming();
    box.innerHTML = `<h2 class="sub">Demnächst</h2>${u.length ? u.slice(0, 25).map(x => `<div class="frow"><span><b class="due">${inDays(x.t)}</b> <small class="muted">${new Date(x.t).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })} · ${x.art}</small> ${esc(x.text)}</span>${x.id ? `<button class="link" data-id="${x.id}">öffnen</button>` : ''}</div>`).join('') : '<p class="muted">In den nächsten 30 Tagen steht nichts an.</p>'}`;
  }

  // ---------- Aufgaben als Kalenderdatei ----------
  S.actions['tasks-ics'] = () => {
    const rows = S.visible().flatMap(e => S.tasksOf(e).filter(t => !t.done && t.due != null).map(t => ({ e, t })));
    if (!rows.length) { alert('Keine offenen Aufgaben mit Datum.'); return; }
    const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/([;,])/g, '\\$1').replace(/\n/g, '\\n');
    const d8 = (t) => iso(t).replace(/-/g, ''), stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const ev = rows.map(({ e, t }) => ['BEGIN:VEVENT', `UID:${e.id}-${t.n}@sediment`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d8(t.due)}`, `DTEND;VALUE=DATE:${d8(t.due + 864e5)}`, `SUMMARY:${esc(S.taskPlain(t.text))}`, `DESCRIPTION:${esc('Aus „' + S.titleOf(e) + '“')}`, 'END:VEVENT'].join('\r\n'));
    A().download(`sediment-aufgaben-${iso(Date.now())}.ics`, ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sediment//Aufgaben//DE', ...ev, 'END:VCALENDAR'].join('\r\n') + '\r\n', 'text/calendar');
  };

  // ---------- Statistik: Ordner und Fokuszeit ----------
  S.folderStats = () => {
    const by = new Map();
    S.visible().forEach(e => { const f = S.folderOf(e.id); if (!by.has(f)) by.set(f, { ordner: S.folderName(f), id: f, eintraege: 0, woerter: 0, zuletzt: 0 }); const x = by.get(f); x.eintraege++; x.woerter += words(S.textOf(e)); x.zuletzt = Math.max(x.zuletzt, e.created, ...e.versions.map(v => v.at || 0)); });
    return [...by.values()].map(x => ({ ...x, schnitt: Math.round(x.woerter / x.eintraege) })).sort((a, b) => b.eintraege - a.eintraege);
  };
  function statExtra() {
    const out = $('#statOut'); if (!out || $('#folderStats')) return; const { esc, num, fmtDate } = A();
    const fs = S.folderStats();
    let h = `<h2 class="sub" id="folderStats">Ordner im Vergleich</h2><div class="scroll"><table class="mdt"><thead><tr><th>Ordner</th><th>Einträge</th><th>Wörter</th><th>Ø Wörter</th><th>Zuletzt</th></tr></thead><tbody>${fs.map(x => `<tr><td><i class="dotc" style="background:${S.folderColor(x.id)}"></i>${esc(x.ordner)}</td><td>${num(x.eintraege)}</td><td>${num(x.woerter)}</td><td>${num(x.schnitt)}</td><td>${fmtDate(x.zuletzt)}</td></tr>`).join('')}</tbody></table></div>`;
    const log = S.db.settings.focusLog || {}, days = Array.from({ length: 14 }, (_, i) => iso(today0() - (13 - i) * 864e5)), max = Math.max(1, ...days.map(d => log[d] || 0));
    if (days.some(d => log[d])) h += `<h2 class="sub">Fokuszeit, letzte 14 Tage</h2><div class="fbars">${days.map(d => `<div title="${d}: ${log[d] || 0} min"><i style="height:${Math.round((log[d] || 0) / max * 100)}%"></i><small>${+d.slice(8)}</small></div>`).join('')}</div><p class="muted">${days.reduce((a, d) => a + (log[d] || 0), 0)} Minuten insgesamt</p>`;
    out.insertAdjacentHTML('beforeend', h);
  }

  // ---------- Später lesen ----------
  S.isLater = (id) => !!(S.db.derived[id] || {}).later;
  S.setLater = (id, on) => S.mutate(on ? 'Für später gemerkt' : 'Gelesen', d => { const x = d.derived[id] = d.derived[id] || {}; if (on) x.later = Date.now(); else delete x.later; });
  S.actions['later'] = () => { const id = A().ui.openId; if (id) S.setLater(id, !S.isLater(id)); };
  S.hooks.cardBadge.push((e) => S.isLater(e.id) ? '<span class="later" title="Später lesen">◷</span>' : '');

  // ---------- Weitere Suchoperatoren ----------
  const pq0 = S.parseQuery;
  S.parseQuery = (q) => {
    const tests = [];
    const rest = String(q || '').replace(/(^|\s)(-?)(re|ist|hat):("[^"]*"|\S+)/gi, (m, pre, neg, key, val) => {
      const v = val.replace(/^"|"$/g, ''), lv = v.toLowerCase(); let t = null;
      if (key.toLowerCase() === 're') { try { const rx = new RegExp(v, 'i'); t = (e) => rx.test(S.textOf(e)); } catch (_) { t = () => false; } }
      else if (key.toLowerCase() === 'ist' && /^(später|spaeter)$/.test(lv)) t = (e) => S.isLater(e.id);
      else if (key.toLowerCase() === 'hat' && lv === 'bild') t = (e) => /!\[[^\]]*\]\([^)]+\)/.test(S.textOf(e));
      else if (key.toLowerCase() === 'hat' && lv === 'tabelle') t = (e) => /^\s*\|.+\|\s*\n\s*\|[\s:|-]+\|/m.test(S.textOf(e));
      else if (key.toLowerCase() === 'hat' && lv === 'ziel') t = (e) => !!S.wordGoal(S.textOf(e));
      if (!t) return m;
      tests.push(neg ? (e) => !t(e) : t); return pre || ' ';
    });
    const r = pq0(rest);
    if (!tests.length) return r;
    const all = r.test ? [r.test, ...tests] : tests;
    return { text: r.text, test: (e) => all.every(f => f(e)) };
  };

  // ---------- Eintrag: Ziel, Häkchen, Blättern, Verweis, Später ----------
  S.hooks.entryPanel.push((e, box) => {
    const acts = box.querySelector('.eactions');
    if (acts) {
      acts.insertAdjacentHTML('beforeend', `<button data-act="copy-ref">Als Verweis kopieren</button><button data-act="later" class="${S.isLater(e.id) ? 'on' : ''}">${S.isLater(e.id) ? 'Gelesen' : 'Später lesen'}</button>`);
      if (!e.messages && S.tasksOf(e).some(t => t.done)) acts.insertAdjacentHTML('beforeend', '<button data-act="tasks-reset">Häkchen zurücksetzen</button>');
    }
    if (!e.messages) { const g = S.wordGoal(S.current(e)); const body = box.querySelector('.prose'); if (g && body) body.insertAdjacentHTML('beforebegin', goalBar(g)); }
    const f = S.folderOf(e.id), sib = S.visible().filter(x => S.folderOf(x.id) === f).sort((a, b) => a.created - b.created), i = sib.findIndex(x => x.id === e.id);
    if (sib.length > 1 && i >= 0) {
      const prev = sib[i - 1], next = sib[i + 1], { esc } = A();
      box.insertAdjacentHTML('beforeend', `<nav class="fnav"><span>${prev ? `<a class="rel" data-id="${prev.id}" title="${esc(S.titleOf(prev))}">‹ ${esc(S.titleOf(prev).slice(0, 34))}</a>` : ''}</span><small class="muted">${i + 1} von ${sib.length} in ${esc(S.folderName(f))}</small><span>${next ? `<a class="rel" data-id="${next.id}" title="${esc(S.titleOf(next))}">${esc(S.titleOf(next).slice(0, 34))} ›</a>` : ''}</span></nav>`);
    }
  });
  S.actions['copy-ref'] = (el) => { const e = S.idx.byId.get(A().ui.openId); if (!e) return; const t = `[[${S.titleOf(e)}]]`; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { el.textContent = 'Kopiert'; }, () => { el.textContent = t; }); };

  // ---------- KI ----------
  const R = S.AI.run;
  R.glossar = (a) => { let g = S.glossary(); if (a.begriff) { const q = a.begriff.toLowerCase(); g = g.filter(x => x.begriff.toLowerCase().includes(q)); } return { anzahl: g.length, begriffe: g.slice(0, 80).map(x => ({ begriff: x.begriff, erklaerung: x.erklaerung, id: x.id })) }; };
  R.ordnerstatistik = () => ({ ordner: S.folderStats().map(x => ({ ordner: x.ordner, eintraege: x.eintraege, woerter: x.woerter, schnitt: x.schnitt, zuletzt: iso(x.zuletzt) })) });
  R.spaeter_lesen = (a) => {
    if (a.id) { const e = S.idx.byId.get(a.id); if (!e || S.AI.hidden(e)) return { fehler: 'Eintrag nicht gefunden' }; S.setLater(a.id, a.aktion !== 'gelesen'); return { ok: true, titel: S.titleOf(e), vorgemerkt: a.aktion !== 'gelesen' }; }
    return { liste: S.visible().filter(e => S.isLater(e.id) && !S.AI.hidden(e)).sort((x, y) => S.db.derived[x.id].later - S.db.derived[y.id].later).map(S.AI.brief) };
  };
  R.demnaechst = (a) => ({ termine: S.upcoming(Math.min(365, +a.tage || 30)).slice(0, 60).map(x => ({ datum: iso(x.t), art: x.art, text: x.text, id: x.id })) });
  S.AI.localExtra.push((t, low, ctx) => {
    if (/^(glossar|zeig (mir )?(das )?glossar|begriffe)$/.test(low)) { const r = R.glossar({}); S.UI.go('mehr'); setTimeout(() => { renderGlossary(); const b = $('#glossOut'); if (b) b.scrollIntoView({ block: 'start' }); }, 0); return r.anzahl ? `${r.anzahl} Begriffe, zum Beispiel ${r.begriffe.slice(0, 3).map(x => x.begriff).join(', ')}. Das Glossar steht unter „Mehr“.` : 'Noch keine Begriffe im Glossar.'; }
    if (/^(merk (dir )?(das|den eintrag) (für|fuer) später|später lesen)$/.test(low)) { if (!ctx.openId) return 'Öffne zuerst einen Eintrag.'; R.spaeter_lesen({ id: ctx.openId }); return `„${S.titleOf(S.idx.byId.get(ctx.openId))}“ ist für später vorgemerkt.`; }
    if (/^(was wollte ich (noch )?lesen|leseliste|später gelesen)\??$/.test(low)) { const l = R.spaeter_lesen({}).liste; return l.length ? `${l.length} vorgemerkt: ${l.slice(0, 5).map(x => '„' + x.titel + '“').join(', ')}.` : 'Nichts für später vorgemerkt.'; }
    if (/^(was steht (demnächst|bald|in nächster zeit) an|demnächst|termine)\??$/.test(low)) { const r = R.demnaechst({}).termine; return r.length ? r.slice(0, 6).map(x => `${new Date(x.datum + 'T12:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })}: ${x.text} (${x.art})`).join('; ') + (r.length > 6 ? `; und ${r.length - 6} weitere.` : '.') : 'In den nächsten 30 Tagen steht nichts an.'; }
    return null;
  });

  // ---------- Einbau ----------
  S.hooks.ready.push(() => {
    const w = $('#writer');
    w.addEventListener('input', snippetInput);
    w.addEventListener('paste', writerPaste);
    let gt; w.addEventListener('input', () => { clearTimeout(gt); gt = setTimeout(writerGoal, 200); });
    const fl = $('#focusLog'); if (fl) fl.insertAdjacentHTML('beforebegin', '<div id="wGoal"></div>'); else w.insertAdjacentHTML('afterend', '<div id="wGoal"></div>');
    const cd = $('#calDay'); if (cd) cd.insertAdjacentHTML('afterend', '<div id="calSoon" class="calsoon"></div>');
    const to = $('#taskOut'); if (to) to.insertAdjacentHTML('afterend', '<div class="row"><button data-act="tasks-ics">Aufgaben mit Datum als Kalenderdatei (.ics)</button></div>');
    document.addEventListener('click', (ev) => { const th = ev.target.closest('#pEntry .mdt th'); if (th) sortTable(th); });
    S.hooks.afterRender.push(() => {
      const v = A().ui.view;
      if (v === 'aufgaben') addPrioSeg();
      if (v === 'kalender') renderSoon();
      if (v === 'statistik') statExtra();
      if (v === 'mehr') { if ($('#snipAdmin') && !$('#snipAdmin').innerHTML) renderSnippets(); if ($('#glossOut') && !$('#glossOut').innerHTML) renderGlossary(); }
      if (v === 'schreiben') writerGoal();
    });
    A().render();
  });
})();
