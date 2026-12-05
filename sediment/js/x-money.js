/* Erweiterungen 21: Haushaltsbuch aus Notizzeilen (Buchungen, Einnahmen, Daueraufträge, Budgets, Monatsübersicht, CSV)
   und Kanban-Board für Aufgaben (Spalten Offen, In Arbeit, Erledigt, Ziehen und Ablegen, Grenze für laufende Arbeit). */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const ym = (t) => iso(t).slice(0, 7);
  const eur = (v) => (Math.round(v * 100) / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  const monthName = (k) => new Date(k + '-15T12:00').toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
  const addMonth = (k, d) => { const [y, m] = k.split('-').map(Number), t = new Date(y, m - 1 + d, 15); return ym(t); };

  // ---------- Buchungen erkennen ----------
  const NUM = '(\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)';
  const AMT = new RegExp(`(?:([+-])\\s?${NUM}\\s?(?:€|EUR|Euro)(?![\\wäöü])|(?:^|[^\\d,.])${NUM}\\s?(?:€|EUR|Euro)(?![\\wäöü])|(?:€|EUR)\\s?([+-])?${NUM})`, 'i');
  const toNum = (s) => { s = String(s); if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, ''); return parseFloat(s.replace(',', '.')); };
  const TAGS = /(?:^|\s)#([\wäöüß-]{2,})/gi;
  const INCOME = new Set(['einnahme', 'einnahmen']);
  const LIST = /^\s*[-*]\s+(?!\[[ xX]\]\s)(.*)$/;
  const LDATE = /@(\d{4})-(\d\d)-(\d\d)\b|@(\d{1,2})\.(\d{1,2})\.(\d{4})/;
  const UNTIL = /bis\s+@(\d{4})-(\d\d)-(\d\d)\b|bis\s+@(\d{1,2})\.(\d{1,2})\.(\d{4})/i;
  const dateOf = (m) => m[1] ? new Date(+m[1], +m[2] - 1, +m[3], 12).getTime() : new Date(+m[6], +m[5] - 1, +m[4], 12).getTime();
  const BUDGET = new RegExp(`^\\s*(?:[-*]\\s+)?Budget:?\\s+#?([\\wäöüß-]{2,}):?\\s+${NUM}\\s?(?:€|EUR|Euro)`, 'i');

  /** Eine Zeile als Buchung lesen: Listenpunkt mit Betrag und #Kategorie, keine Aufgabe und keine Budgetzeile. */
  S.parseBooking = (line) => {
    const lm = String(line).match(LIST); if (!lm || BUDGET.test(line)) return null;
    const body = lm[1], am = body.match(AMT); if (!am) return null;
    const tags = [...body.matchAll(TAGS)].map(x => x[1].toLowerCase()); if (!tags.length) return null;
    const sign = am[1] || am[4] || '', val = toNum(am[2] || am[3] || am[5]); if (!(val > 0)) return null;
    const inc = sign === '+' || tags.some(t => INCOME.has(t)), kat = tags.find(t => !INCOME.has(t)) || (inc ? 'einnahme' : 'ohne');
    const u = body.match(UNTIL), d = body.replace(UNTIL, '').match(LDATE);
    const text = body.replace(AMT, (m) => m.match(/^[^\d+€E-]/) ? m[0] : '').replace(TAGS, '').replace(UNTIL, '').replace(LDATE, '').replace(/\bab\s*$/i, '').replace(/\bab(?=\s+bis\b)/i, '').replace(/\bmonatlich\b/i, '').replace(/\s+/g, ' ').replace(/^[\s,;:–-]+|[\s,;:–-]+$/g, '').trim();
    return { betrag: inc ? val : -val, kat, text: text || kat, datum: d ? dateOf(d) : null, monatlich: /\bmonatlich\b/i.test(body), bis: u ? dateOf(u.slice(0)) : null };
  };
  /** Erste Fassung eines Eintrags, in der eine Zeile auftaucht: Datum für Buchungen ohne @-Angabe. */
  function firstSeen(e, line) {
    const l = line.trim(); if (String(e.original).split('\n').some(x => x.trim() === l)) return e.created;
    const v = (e.versions || []).find(v => String(v.text).split('\n').some(x => x.trim() === l)); return v ? v.at : e.created;
  }
  S.bookingsOf = (e) => {
    if (e.messages) return []; let code = false; const out = [];
    S.current(e).split('\n').forEach((l, i) => { if (/^\s*```/.test(l)) { code = !code; return; } if (code) return; const b = S.parseBooking(l); if (b) out.push({ ...b, line: i, id: e.id, datum: b.datum || firstSeen(e, l) }); });
    return out;
  };
  /** Alle Buchungen, Daueraufträge bis zum aktuellen Monat (oder bis zum Enddatum) aufgefaltet. */
  S.ledger = (now = Date.now()) => {
    const out = [], end = ym(now);
    S.visible().forEach(e => { if (S.AI.hidden(e)) return; S.bookingsOf(e).forEach(b => {
      if (!b.monatlich) { out.push(b); return; }
      const d0 = new Date(b.datum), stop = b.bis ? ym(b.bis) : end;
      for (let k = ym(b.datum), i = 0; k <= stop && k <= end && i < 600; k = addMonth(k, 1), i++) { const [y, m] = k.split('-').map(Number), day = Math.min(d0.getDate(), new Date(y, m, 0).getDate()); out.push({ ...b, datum: new Date(y, m - 1, day, 12).getTime(), wiederholt: i > 0 }); }
    }); });
    return out.sort((a, b) => a.datum - b.datum);
  };
  /** Monatsbudgets aus „Budget #essen 300 €“; spätere Notizen überschreiben frühere. */
  S.budgets = () => {
    const out = {};
    S.visible().filter(e => !e.messages && !S.AI.hidden(e)).sort((a, b) => a.created - b.created).forEach(e => S.current(e).split('\n').forEach(l => { const m = l.match(BUDGET); if (m) out[m[1].toLowerCase()] = toNum(m[2]); }));
    return out;
  };
  S.monthReport = (k = ym(Date.now()), all = S.ledger()) => {
    const l = all.filter(b => ym(b.datum) === k), prev = all.filter(b => ym(b.datum) === addMonth(k, -1)), bud = S.budgets();
    const sum = (x, f) => Math.round(x.filter(f).reduce((a, b) => a + b.betrag, 0) * 100) / 100;
    const ein = sum(l, b => b.betrag > 0), aus = -sum(l, b => b.betrag < 0), by = new Map();
    l.filter(b => b.betrag < 0).forEach(b => by.set(b.kat, (by.get(b.kat) || 0) - b.betrag));
    Object.keys(bud).forEach(k2 => { if (!by.has(k2)) by.set(k2, 0); });
    const kategorien = [...by].map(([kat, s]) => ({ kat, summe: Math.round(s * 100) / 100, budget: bud[kat] ?? null, anteil: aus ? s / aus : 0 })).sort((a, b) => b.summe - a.summe || a.kat.localeCompare(b.kat));
    const vaus = -sum(prev, b => b.betrag < 0);
    return { monat: k, einnahmen: ein, ausgaben: aus, saldo: Math.round((ein - aus) * 100) / 100, buchungen: l.length, kategorien, ueber: kategorien.filter(x => x.budget != null && x.summe > x.budget).map(x => x.kat), vormonat_ausgaben: vaus, groesste: l.filter(b => b.betrag < 0).sort((a, b) => a.betrag - b.betrag).slice(0, 5) };
  };
  S.saldoByMonth = (n = 12, all = S.ledger()) => Array.from({ length: n }, (_, i) => addMonth(ym(Date.now()), i - n + 1)).map(k => { const l = all.filter(b => ym(b.datum) === k); return { monat: k, saldo: Math.round(l.reduce((a, b) => a + b.betrag, 0) * 100) / 100, n: l.length }; });
  S.ledgerCsv = () => { const q = (s) => `"${String(s).replace(/"/g, '""')}"`; return ['Datum;Betrag;Kategorie;Text;Eintrag;Dauerauftrag', ...S.ledger().map(b => [iso(b.datum), b.betrag.toFixed(2).replace('.', ','), q(b.kat), q(b.text), q(S.titleOf(S.idx.byId.get(b.id))), b.monatlich ? 'ja' : ''].join(';'))].join('\r\n'); };
  /** Hängt eine Buchung mit heutigem Datum an die Notiz „Haushaltsbuch“ an und legt sie bei Bedarf an. */
  S.addBooking = (raw, now = Date.now()) => {
    let line = String(raw || '').trim().replace(/^[-*]\s+/, ''); if (!line) return { fehler: 'Leere Buchung' };
    if (!LDATE.test(line)) line += ` @${iso(now)}`; line = '- ' + line;
    const b = S.parseBooking(line); if (!b) return { fehler: 'Eine Buchung braucht einen Betrag mit € und eine #Kategorie, etwa „12,50 € Bäcker #essen“.' };
    const id = S.idx.byTitle.get('haushaltsbuch'), e = id && S.idx.byId.get(id);
    if (e) S.mutate('Buchung', () => S.addVersion(e, S.current(e).replace(/\s*$/, '') + '\n' + line, 'du', 'Buchung eingetragen'));
    else { const n = S.makeEntry({ text: `# Haushaltsbuch\n\n${line}`, source: 'notiz' }); S.mutate('Haushaltsbuch', d => d.entries.push(n)); }
    return { ok: true, buchung: b, id: S.idx.byTitle.get('haushaltsbuch') };
  };

  // ---------- Haushaltsbuch in der Statistik ----------
  function statLedger() {
    const out = $('#statOut'); if (!out || $('#ledgerStat')) return; const all = S.ledger(); if (!all.length && !Object.keys(S.budgets()).length) return; const { esc } = A();
    const k = A().ui.ledgerMonth || ym(Date.now()), r = S.monthReport(k, all), mx = Math.max(1, ...r.kategorien.map(x => Math.max(x.summe, x.budget || 0)));
    const diff = r.vormonat_ausgaben ? Math.round((r.ausgaben - r.vormonat_ausgaben) / r.vormonat_ausgaben * 100) : null;
    const sm = S.saldoByMonth(12, all), smx = Math.max(1, ...sm.map(x => Math.abs(x.saldo)));
    out.insertAdjacentHTML('beforeend', `<h2 class="sub" id="ledgerStat">Haushaltsbuch</h2>
      <div class="lnav"><button class="link" data-act="ledger-month" data-d="-1" aria-label="Monat zurück">‹</button><b>${monthName(k)}</b><button class="link" data-act="ledger-month" data-d="1" aria-label="Monat vor">›</button>${k !== ym(Date.now()) ? '<button class="link" data-act="ledger-month" data-d="0">aktueller Monat</button>' : ''}<span class="muted">${r.buchungen} Buchungen</span></div>
      <div class="lsum"><div><small>Einnahmen</small><b class="pos">${eur(r.einnahmen)}</b></div><div><small>Ausgaben</small><b>${eur(r.ausgaben)}</b>${diff != null ? `<small class="muted">${diff > 0 ? '+' : ''}${diff} % zum Vormonat</small>` : ''}</div><div><small>Saldo</small><b class="${r.saldo < 0 ? 'neg' : 'pos'}">${eur(r.saldo)}</b></div></div>
      ${r.kategorien.length ? `<div class="kbars">${r.kategorien.map(x => `<div class="${r.ueber.includes(x.kat) ? 'over' : ''}"><span>#${esc(x.kat)}</span><span class="kbar"><i style="width:${x.summe / mx * 100}%"></i>${x.budget != null ? `<em style="left:${x.budget / mx * 100}%" title="Budget ${eur(x.budget)}"></em>` : ''}</span><b>${eur(x.summe)}</b><small class="muted">${x.budget != null ? `${Math.round(x.summe / (x.budget || 1) * 100)} % von ${eur(x.budget)}` : Math.round(x.anteil * 100) + ' %'}</small></div>`).join('')}</div>` : ''}
      ${r.ueber.length ? `<p class="lwarn">Budget überschritten: ${r.ueber.map(x => '#' + esc(x)).join(', ')}</p>` : ''}
      ${r.groesste.length ? `<h3 class="lh">Größte Ausgaben</h3><ul class="lbig">${r.groesste.map(b => `<li><b>${eur(-b.betrag)}</b> ${esc(b.text)} <small class="muted">${new Date(b.datum).toLocaleDateString('de-DE')} · #${esc(b.kat)}</small> <button class="link" data-id="${b.id}">${esc(S.titleOf(S.idx.byId.get(b.id)))}</button></li>`).join('')}</ul>` : ''}
      <h3 class="lh">Saldo je Monat</h3><div class="sbars">${sm.map(x => `<div title="${monthName(x.monat)}: ${x.n ? eur(x.saldo) : 'keine Buchungen'}">${x.n ? '' : '<!--'}<i class="${x.saldo < 0 ? 'neg' : ''}" style="height:${Math.round(Math.abs(x.saldo) / smx * 50)}%;${x.saldo < 0 ? 'top:50%' : 'bottom:50%'}"></i>${x.n ? '' : '-->'}<small>${new Date(x.monat + '-15').toLocaleDateString('de-DE', { month: 'narrow' })}</small></div>`).join('')}</div>
      <div class="lquick"><input id="bookIn" class="field small" placeholder="12,50 € Bäcker #essen" autocomplete="off"><button data-act="book-add">Buchen</button><button class="link" data-act="ledger-csv">Alle Buchungen als CSV</button><span id="bookMsg" class="muted"></span></div>`);
    $('#bookIn').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); S.actions['book-add'](); } });
  }
  S.actions['ledger-month'] = (el, ds) => { const ui = A().ui; ui.ledgerMonth = +ds.d ? addMonth(ui.ledgerMonth || ym(Date.now()), +ds.d) : null; A().render(); };
  S.actions['ledger-csv'] = () => A().download('haushaltsbuch.csv', '﻿' + S.ledgerCsv(), 'text/csv');
  S.actions['book-add'] = () => {
    const i = $('#bookIn'); if (!i) return; const r = S.addBooking(i.value);
    if (r.fehler) { $('#bookMsg').textContent = r.fehler; return; }
    A().ui.ledgerMonth = null; A().render(); const m = $('#bookMsg'); if (m) m.textContent = `${eur(Math.abs(r.buchung.betrag))} als ${r.buchung.betrag > 0 ? 'Einnahme' : 'Ausgabe'} unter #${r.buchung.kat} gebucht`; const n = $('#bookIn'); if (n) n.focus();
  };

  // ---------- Buchungen im Eintrag ----------
  function bookBox(e, box) {
    const l = S.bookingsOf(e); if (l.length < 2) return; const der = box.querySelector('.derived'); if (!der) return; const { esc } = A();
    const ein = l.filter(b => b.betrag > 0).reduce((a, b) => a + b.betrag, 0), aus = -l.filter(b => b.betrag < 0).reduce((a, b) => a + b.betrag, 0), by = new Map();
    l.filter(b => b.betrag < 0).forEach(b => by.set(b.kat, (by.get(b.kat) || 0) - b.betrag));
    der.insertAdjacentHTML('beforebegin', `<div class="bookbox"><span class="muted">${l.length} Buchungen</span>${ein ? ` <span>Einnahmen <b class="pos">${eur(ein)}</b></span>` : ''} <span>Ausgaben <b>${eur(aus)}</b></span>${ein ? ` <span>Saldo <b class="${ein - aus < 0 ? 'neg' : 'pos'}">${eur(ein - aus)}</b></span>` : ''}${l.some(b => b.monatlich) ? ' <small class="muted">Daueraufträge einmal gezählt</small>' : ''}<div class="bookcats">${[...by].sort((a, b) => b[1] - a[1]).map(([k, s]) => `<span>#${esc(k)} ${eur(s)}</span>`).join('')}</div></div>`);
  }

  // ---------- Kanban-Board ----------
  const TASK = /^(\s*[-*]\s+)\[([ xX])\]\s+(.*)$/;
  const DOING = /(^|\s)#(?:läuft|doing|inarbeit|in-arbeit)(?=$|[\s.,;:!?])/gi;
  S.taskStatus = (t) => t.done ? 'erledigt' : new RegExp(DOING.source, 'i').test(t.text) ? 'laeuft' : 'offen';
  /** Setzt den Status einer Aufgabe im Text: Haken für erledigt, Schlagwort #läuft für in Arbeit. */
  S.setTaskStatus = (id, n, st) => {
    const e = S.db.entries.find(x => x.id === id); if (!e || !['offen', 'laeuft', 'erledigt'].includes(st)) return false; const t = S.tasksOf(e)[n]; if (!t) return false;
    if (S.taskStatus(t) === st) return true;
    const lines = S.current(e).split('\n'), m = lines[t.line].match(TASK); let body = m[3].replace(DOING, '$1').replace(/\s{2,}/g, ' ').trim();
    if (st === 'laeuft') body += ' #läuft';
    lines[t.line] = `${m[1]}[${st === 'erledigt' ? 'x' : ' '}] ${body}`;
    S.mutate('Aufgabenstatus', () => S.addVersion(e, lines.join('\n'), 'du', `Aufgabe: ${st === 'laeuft' ? 'in Arbeit' : st}`)); return true;
  };
  const wip = () => +S.db.settings.wipLimit || 3;
  S.board = () => {
    const c = { offen: [], laeuft: [], erledigt: [] };
    A().shown().forEach(e => S.tasksOf(e).forEach(t => c[S.taskStatus(t)].push({ e, t })));
    c.offen.sort((a, b) => (a.t.due || 9e15) - (b.t.due || 9e15) || S.prioOf(b.t.text) - S.prioOf(a.t.text));
    const last = (e) => e.versions.length ? e.versions[e.versions.length - 1].at : e.created; c.erledigt.sort((a, b) => last(b.e) - last(a.e));
    return c;
  };
  const COLS = [['offen', 'Offen'], ['laeuft', 'In Arbeit'], ['erledigt', 'Erledigt']];
  function boardView() {
    const { esc } = A(), c = S.board(), lim = wip(), today = new Date().setHours(0, 0, 0, 0);
    const card = ({ e, t }, k) => { const i = COLS.findIndex(x => x[0] === k), over = t.due != null && t.due < today && !t.done; return `<div class="task kcard" draggable="true" data-eid="${e.id}" data-n="${t.n}"><span class="tt">${S.prioOf(t.text) ? `<b class="kprio">${'!'.repeat(S.prioOf(t.text))}</b> ` : ''}${esc(S.taskPlain(t.text).replace(DOING, '$1').trim())}</span>${t.due != null ? `<small class="due ${over ? 'over' : ''}">${new Date(t.due).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })}</small>` : ''}<span class="kfoot"><button class="link" data-id="${e.id}">${esc(S.titleOf(e))}</button><span class="kmove">${i > 0 ? `<button class="link" data-act="kmove" data-eid="${e.id}" data-n="${t.n}" data-to="${COLS[i - 1][0]}" title="nach ${COLS[i - 1][1]}" aria-label="nach ${COLS[i - 1][1]}">←</button>` : ''}${i < 2 ? `<button class="link" data-act="kmove" data-eid="${e.id}" data-n="${t.n}" data-to="${COLS[i + 1][0]}" title="nach ${COLS[i + 1][1]}" aria-label="nach ${COLS[i + 1][1]}">→</button>` : ''}</span></span></div>`; };
    const cap = { offen: 80, laeuft: 80, erledigt: 30 };
    $('#taskMeta').textContent = `${c.offen.length} offen, ${c.laeuft.length} in Arbeit, ${c.erledigt.length} erledigt`;
    $('#taskOut').innerHTML = `<div class="kboard">${COLS.map(([k, l]) => `<section class="kcol ${k === 'laeuft' && c.laeuft.length > lim ? 'over' : ''}" data-col="${k}"><h3>${l} <small>${k === 'laeuft' ? `${c.laeuft.length}/${lim}` : c[k].length}</small>${k === 'laeuft' ? ` <label class="kwip" title="Höchstzahl gleichzeitig laufender Aufgaben">Grenze <input id="wipIn" type="number" min="1" max="20" value="${lim}"></label>` : ''}</h3>${k === 'laeuft' && c.laeuft.length > lim ? `<p class="lwarn">Mehr als ${lim} Aufgaben gleichzeitig in Arbeit</p>` : ''}${c[k].slice(0, cap[k]).map(x => card(x, k)).join('') || `<p class="muted kempty">${k === 'laeuft' ? 'Hierher ziehen oder <code>#läuft</code> an die Aufgabe schreiben' : 'nichts'}</p>`}${c[k].length > cap[k] ? `<p class="muted">und ${c[k].length - cap[k]} weitere</p>` : ''}</section>`).join('')}</div>`;
    const wi = $('#wipIn'); wi.addEventListener('change', () => { const v = Math.max(1, Math.min(20, Math.round(+wi.value) || 3)); if (v === wip()) return; S.setSetting('wipLimit', v); boardView(); refilter(); });
    document.querySelectorAll('.kcard').forEach(k => k.addEventListener('dragstart', (ev) => { ev.dataTransfer.setData('text/sediment-task', `${k.dataset.eid}|${k.dataset.n}`); ev.dataTransfer.effectAllowed = 'move'; k.classList.add('drag'); }));
    document.querySelectorAll('.kcard').forEach(k => k.addEventListener('dragend', () => k.classList.remove('drag')));
    document.querySelectorAll('.kcol').forEach(col => {
      col.addEventListener('dragover', (ev) => { if (![...ev.dataTransfer.types].includes('text/sediment-task')) return; ev.preventDefault(); col.classList.add('hover'); });
      col.addEventListener('dragleave', () => col.classList.remove('hover'));
      col.addEventListener('drop', (ev) => { col.classList.remove('hover'); const v = ev.dataTransfer.getData('text/sediment-task'); if (!v) return; ev.preventDefault(); ev.stopPropagation(); const [eid, n] = v.split('|'); if (eid) moveTask(eid, +n, col.dataset.col); });
    });
  }
  const refilter = () => { const f = $('#taskFilter'); if (f) f.dispatchEvent(new Event('input')); };
  function moveTask(eid, n, to) { S.setTaskStatus(eid, n, to); if ((A().ui.taskMode || 'offen') === 'board' && A().ui.view === 'aufgaben') { boardView(); refilter(); } }
  S.actions['kmove'] = (el, ds, ev) => { ev.preventDefault(); moveTask(ds.eid, +ds.n, ds.to); };
  function boardExtras() {
    const segs = $('#taskSegs'); if (!segs) return; const mode = A().ui.taskMode || 'offen';
    if (!segs.querySelector('[data-m="board"]')) segs.insertAdjacentHTML('beforeend', `<button class="seg-btn ${mode === 'board' ? 'on' : ''}" data-act="task-mode" data-m="board">Board</button>`);
    if (mode === 'board' && !$('#taskOut .kboard')) { boardView(); refilter(); }
  }
  const tm = S.actions['task-mode']; S.actions['task-mode'] = (el, ds, ev) => { tm(el, ds, ev); boardExtras(); };

  // ---------- Suchoperatoren ----------
  const pq0 = S.parseQuery;
  S.parseQuery = (q) => {
    const tests = [];
    const rest = String(q || '').replace(/(^|\s)(-?)(hat:buchung|hat:inarbeit|kat:([\wäöüß-]+))(?=\s|$)/gi, (m, pre, neg, op, kat) => {
      const l = op.toLowerCase(), t = l === 'hat:buchung' ? (e) => S.bookingsOf(e).length > 0 : l === 'hat:inarbeit' ? (e) => S.tasksOf(e).some(x => S.taskStatus(x) === 'laeuft') : ((k) => (e) => S.bookingsOf(e).some(b => b.kat === k))(kat.toLowerCase());
      tests.push(neg ? (e) => !t(e) : t); return pre || ' ';
    });
    const r = pq0(rest); if (!tests.length) return r; const all = r.test ? [r.test, ...tests] : tests; return { text: r.text, test: (e) => all.every(f => f(e)) };
  };

  // ---------- KI ----------
  const R = S.AI.run, find = (x) => S.idx.byId.get(x) ? x : S.idx.byTitle.get(String(x || '').toLowerCase());
  const MONTHS = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
  R.haushalt = (a) => {
    let k = String(a.monat || '').trim().toLowerCase(); const now = ym(Date.now());
    if (!k || k === 'aktuell' || k === 'dieser monat') k = now; else if (k === 'vormonat' || k === 'letzter monat') k = addMonth(now, -1);
    else if (MONTHS.includes(k.split(' ')[0])) { const i = MONTHS.indexOf(k.split(' ')[0]), y = +(k.split(' ')[1] || now.slice(0, 4)); k = `${y}-${pad(i + 1)}`; }
    if (!/^\d{4}-\d\d$/.test(k)) return { fehler: 'Monat als JJJJ-MM, Monatsname oder „vormonat“ angeben' };
    const r = S.monthReport(k); return { ...r, monat_name: monthName(k), groesste: r.groesste.map(b => ({ betrag: -b.betrag, text: b.text, kategorie: b.kat, datum: iso(b.datum) })) };
  };
  R.buchen = (a) => { const r = S.addBooking(a.text); return r.fehler ? r : { ok: true, betrag: r.buchung.betrag, kategorie: r.buchung.kat, notiz: 'Haushaltsbuch' }; };
  R.aufgabe_status = (a) => {
    const id = find(a.id); if (!id) return { fehler: 'Eintrag nicht gefunden' }; const st = ({ offen: 'offen', laeuft: 'laeuft', 'läuft': 'laeuft', 'in arbeit': 'laeuft', erledigt: 'erledigt' })[String(a.status || '').toLowerCase()];
    if (!st) return { fehler: 'Status: offen, in arbeit oder erledigt' }; const t = S.tasksOf(S.idx.byId.get(id))[+a.nummer || 0]; if (!t) return { fehler: 'Aufgabe mit dieser Nummer nicht gefunden (gezählt ab 0)' };
    S.setTaskStatus(id, +a.nummer || 0, st); return { ok: true, aufgabe: S.taskPlain(t.text).replace(DOING, '$1').trim(), status: st === 'laeuft' ? 'in Arbeit' : st };
  };
  S.AI.localExtra.unshift((t, low) => {
    let m = low.match(/^wie viel habe ich (diesen monat|im (?:letzten|vorigen) monat|letzten monat|im (\w+))( (?:für|bei) #?([\wäöüß-]+))? ausgegeben\??$/);
    if (m) {
      const which = m[1].startsWith('diesen') ? '' : /letzten|vorigen/.test(m[1]) ? 'vormonat' : m[2]; const r = R.haushalt({ monat: which }); if (r.fehler) return null;
      if (m[4]) { const c = r.kategorien.find(x => x.kat === m[4]); return c && c.summe ? `${r.monat_name}: ${eur(c.summe)} für #${c.kat}${c.budget != null ? ` von ${eur(c.budget)} Budget` : ''}.` : `${r.monat_name}: nichts unter #${m[4]} gebucht.`; }
      return r.buchungen ? `${r.monat_name}: ${eur(r.ausgaben)} ausgegeben, ${eur(r.einnahmen)} eingenommen, Saldo ${eur(r.saldo)}. Meiste Ausgaben: ${r.kategorien.filter(x => x.summe).slice(0, 3).map(x => `#${x.kat} ${eur(x.summe)}`).join(', ')}.` : `${r.monat_name}: keine Buchungen.`;
    }
    if (/^(budget|budgets|wie steht (mein|das) budget|budgetstand)\??$/.test(low)) {
      const r = R.haushalt({}), b = r.kategorien.filter(x => x.budget != null); if (!b.length) return 'Es ist kein Budget festgelegt. Schreib etwa „Budget #essen 300 €“ in eine Notiz.';
      return `${r.monat_name}: ` + b.map(x => `#${x.kat} ${eur(x.summe)} von ${eur(x.budget)}${x.summe > x.budget ? ' (überschritten)' : ''}`).join(', ') + '.';
    }
    m = t.match(/^buche\s+(.+)$/i); if (m) { const r = S.addBooking(m[1]); return r.fehler ? r.fehler : `${eur(Math.abs(r.buchung.betrag))} als ${r.buchung.betrag > 0 ? 'Einnahme' : 'Ausgabe'} unter #${r.buchung.kat} ins Haushaltsbuch eingetragen.`; }
    if (/^(was ist in arbeit|was läuft gerade|woran arbeite ich( gerade)?)\??$/.test(low)) { const c = S.board().laeuft; return c.length ? `In Arbeit (${c.length}): ` + c.slice(0, 8).map(x => S.taskPlain(x.t.text).replace(DOING, '$1').trim()).join('; ') + '.' : 'Keine Aufgabe ist in Arbeit. Ziehe eine im Board nach „In Arbeit“ oder schreib #läuft dazu.'; }
    return null;
  });

  // ---------- Einbau ----------
  S.hooks.entryPanel.push((e, box) => bookBox(e, box));
  S.hooks.ready.push(() => {
    S.hooks.afterRender.push(() => { const v = A().ui.view; if (v === 'statistik') statLedger(); if (v === 'aufgaben') boardExtras(); });
    A().render();
  });
})();
