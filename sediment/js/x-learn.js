/* Erweiterungen 8: Tafel nach Schema, Lernkarten mit Wiederholungsplan, ähnliche Einträge beim Schreiben,
   Kurzfassung, Stimmungsverlauf, Fokus-Timer, eigene Vorlagen, Schlagwort-Verwaltung. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const norm = (t) => String(t).trim().replace(/^#/, '').toLowerCase().replace(/\s+/g, '-');

  // ---------- Tafel ----------
  function viewTafel() {
    const { esc, fmtDate } = A(), ui = A().ui, schemas = S.db.schemas || [];
    const sel = $('#boardSchema');
    sel.innerHTML = schemas.map(sc => `<option value="${sc.id}">${esc(sc.name)}</option>`).join('');
    if (!schemas.length) { $('#board').innerHTML = '<div class="empty">Die Tafel ordnet Einträge nach einem Schlagwort-Schema, etwa Status: offen, laufend, erledigt. Lege unter „Mehr“ ein Schema an.<br><button data-act="board-demo">Schema „Status“ anlegen</button></div>'; return; }
    const sc = schemas.find(x => x.id === ui.board) || schemas[0]; ui.board = sc.id; sel.value = sc.id;
    const srt = { neu: (a, b) => b.created - a.created, alt: (a, b) => a.created - b.created, titel: (a, b) => S.titleOf(a).localeCompare(S.titleOf(b), 'de') }[ui.boardSort || 'neu'];
    const list = A().shown().slice().sort(srt);
    const cols = [...sc.values.map(v => [v, list.filter(e => S.schemaOf(sc, e)[0] === v)]), ['(ohne)', list.filter(e => !S.schemaOf(sc, e).length)]];
    $('#board').innerHTML = cols.map(([v, es]) => `<div class="bcol" data-col="${esc(v)}"><header><b>${v === '(ohne)' ? 'Ohne Wert' : '#' + esc(v)}</b><span>${es.length}</span></header>
      <div class="bcards">${es.slice(0, 60).map(e => `<article class="bcard" draggable="true" data-id="${e.id}" data-drag="${e.id}"><span class="chip" style="--c:${S.folderColor(S.folderOf(e.id))}">${esc(S.folderName(S.folderOf(e.id)))}</span><h4>${esc(S.titleOf(e))}</h4><small>${fmtDate(e.created)}</small></article>`).join('')}${es.length > 60 ? `<small class="muted">und ${es.length - 60} weitere</small>` : ''}</div>
      ${v !== '(ohne)' ? `<button class="link" data-act="board-new" data-v="${esc(v)}">+ Neue Karte</button>` : ''}</div>`).join('');
  }
  /** Setzt den Wert eines Schemas für einen Eintrag: andere Werte dieses Schemas fallen aus den eigenen Schlagwörtern. */
  S.setSchemaValue = (sc, id, v) => S.mutate(`${sc.name}: ${v || 'ohne'}`, d => {
    const x = d.derived[id] = d.derived[id] || {};
    x.userTags = [...(x.userTags || []).filter(t => !sc.values.includes(t)), ...(v ? [v] : [])];
  });
  S.actions['board-demo'] = () => S.mutate('Schema: Status', d => { d.schemas = d.schemas || []; d.schemas.push({ id: S.uid('sc'), name: 'Status', values: ['offen', 'laufend', 'erledigt'] }); });
  S.actions['board-new'] = (el, ds) => {
    const t = prompt('Titel der neuen Karte:'); if (!t) return;
    const e = S.makeEntry({ text: `# ${t}\n`, source: 'notiz' });
    S.mutate('Neue Karte', d => { d.entries.push(e); d.derived[e.id] = { userTags: [ds.v] }; });
  };

  // ---------- Lernkarten ----------
  /* Jede Zeile „Frage :: Antwort“ in einer Notiz wird zur Karte. Wiederholung nach einem vereinfachten SM-2:
     „Nochmal“ setzt zurück, „Schwer“, „Gut“, „Leicht“ verlängern den Abstand unterschiedlich stark. */
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  function cards() {
    const out = [];
    const f = A() && A().ui.folder;
    S.idx.active.forEach(e => {
      if (e.messages || (f && S.folderOf(e.id) !== f) || (S.AI.hidden && S.AI.hidden(e))) return;
      S.current(e).split('\n').forEach(l => {
        const rv = l.match(/^\s*(?:[-*]\s+)?(.{1,300}?)\s+:::\s+(.{1,600})$/);
        if (rv) { const q = rv[1].trim(), an = rv[2].trim(); out.push({ id: e.id + ':' + hash(q), eid: e.id, q, a: an }, { id: e.id + ':r' + hash(an), eid: e.id, q: an, a: q, rev: true }); return; }
        const m = l.match(/^\s*(?:[-*]\s+)?(.{3,300}?)\s+::\s+(.{1,600})$/);
        if (m) { out.push({ id: e.id + ':' + hash(m[1]), eid: e.id, q: m[1].trim(), a: m[2].trim() }); return; }
        // Lückentext: jede {{Lücke}} einer Zeile ist eine eigene Karte
        const gaps = [...l.matchAll(/\{\{(.+?)\}\}/g)];
        gaps.forEach((g, i) => { const line = l.replace(/^\s*[-*]\s+/, ''); let k = -1; out.push({ id: e.id + ':' + hash(line + '#' + i), eid: e.id, q: line.replace(/\{\{(.+?)\}\}/g, (x, w) => (++k === i ? '[…]' : w)), a: g[1] }); });
      });
    });
    return out;
  }
  S.cards = cards;
  const stateOf = (id) => (S.db.cards || {})[id] || null;
  const dueCards = () => { const now = Date.now(); return cards().filter(c => { const s = stateOf(c.id); return !s || (!s.suspended && s.due <= now); }); };
  S.dueCards = dueCards;
  /** Wie viele Karten an den nächsten sieben Tagen fällig werden (ohne die heute schon fälligen). */
  S.cardForecast = () => {
    const d0 = new Date(); d0.setHours(0, 0, 0, 0); const t0 = d0.getTime() + 864e5;
    const days = Array.from({ length: 7 }, (_, i) => [new Date(t0 + i * 864e5).toLocaleDateString('de-DE', { weekday: 'short' }), 0]);
    cards().forEach(c => { const s = stateOf(c.id); if (!s) return; const i = Math.floor((s.due - t0) / 864e5); if (i >= 0 && i < 7) days[i][1]++; });
    return days;
  };
  function grade(c, g) {
    S.mutate('Lernkarte', d => {
      d.cards = d.cards || {};
      const s = d.cards[c.id] || { ease: 2.5, interval: 0, reps: 0 };
      if (g === 0) { s.reps = 0; s.interval = 0; s.ease = Math.max(1.3, s.ease - 0.2); }
      else {
        s.reps++; s.ease = Math.max(1.3, s.ease + [0, -0.15, 0, 0.15][g]);
        s.interval = s.reps === 1 ? [0, 1, 1, 3][g] : s.reps === 2 ? [0, 3, 6, 8][g] : Math.round(s.interval * s.ease * [0, 0.8, 1, 1.3][g]);
      }
      const k = A().dayKey(Date.now()); d.cardLog = d.cardLog || {}; const lg = d.cardLog[k] = d.cardLog[k] || { n: 0, ok: 0 }; lg.n++; if (g >= 2) lg.ok++;
      s.due = g === 0 ? Date.now() : Date.now() + s.interval * 864e5; s.last = Date.now();
      d.cards[c.id] = s;
    });
  }
  const L = { queue: [], shown: false };
  function viewLernen() {
    const { esc, num } = A(), all = cards(), due = S.dueCards();
    const learned = all.filter(c => stateOf(c.id) && stateOf(c.id).reps > 0).length;
    $('#learnMeta').textContent = `${num(all.length)} Karten, ${num(due.length)} fällig, ${num(learned)} gelernt${A().ui.folder ? ' im Ordner ' + S.folderName(A().ui.folder) : ''}`;
    const lg = S.db.cardLog || {}, td = lg[A().dayKey(Date.now())], tot = Object.values(lg).reduce((a, x) => [a[0] + x.n, a[1] + x.ok], [0, 0]);
    $('#learnStats').innerHTML = tot[0] ? `Heute ${td ? td.n : 0} wiederholt${td && td.n ? `, ${Math.round(td.ok / td.n * 100)} % gewusst` : ''}. Insgesamt ${num(tot[0])} Wiederholungen an ${Object.keys(lg).length} Tagen, ${Math.round(tot[1] / tot[0] * 100)} % mit „Gut“ oder „Leicht“.` : '';
    const fc = S.cardForecast(); $('#learnForecast').innerHTML = fc.some(x => x[1]) ? `<span class="lbl">Nächste 7 Tage</span>${fc.map(([d, n]) => `<span class="fc"><i style="height:${Math.min(40, n * 6)}px"></i><small>${d}</small><b>${n}</b></span>`).join('')}` : '';
    if (!L.queue.length || !L.queue.every(c => due.some(d => d.id === c.id))) { L.queue = due.slice().sort(() => Math.random() - 0.5); L.shown = false; }
    const c = L.queue[0];
    if (!all.length) { $('#learnOut').innerHTML = '<div class="empty">Noch keine Karten. Schreib in eine Notiz Zeilen wie<br><code>Hauptstadt von Portugal :: Lissabon</code></div>'; return; }
    const susp = all.filter(x => (stateOf(x.id) || {}).suspended).length;
    $('#learnSusp').innerHTML = susp ? `${susp} ausgesetzt · <button class="link" data-act="card-resume">alle wieder aufnehmen</button>` : '';
    if (!c) { $('#learnOut').innerHTML = `<div class="empty">Für heute ist alles wiederholt. Die nächste Karte ist ${nextDue()} fällig.</div>`; return; }
    $('#learnOut').innerHTML = `<div class="lcard"><small>${esc(S.titleOf(S.idx.byId.get(c.eid)))}</small><h2>${esc(c.q)}</h2>
      ${L.shown ? `<p class="ans">${esc(c.a)}</p><div class="row center grades">${['Nochmal', 'Schwer', 'Gut', 'Leicht'].map((l, i) => `<button data-act="grade" data-g="${i}" ${i === 2 ? 'class="primary"' : ''}>${l} <kbd>${i + 1}</kbd></button>`).join('')}</div>` : '<div class="row center"><button class="primary" data-act="reveal">Antwort zeigen <kbd>Leertaste</kbd></button></div>'}
      <p class="muted">${L.queue.length} in dieser Runde${c.rev ? ' · umgekehrte Karte' : ''} · <button class="link" data-act="card-suspend">aussetzen</button></p></div>`;
  }
  function nextDue() { const ds = cards().map(c => stateOf(c.id)).filter(Boolean).map(s => s.due).filter(t => t > Date.now()); if (!ds.length) return 'bald'; return new Date(Math.min(...ds)).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }); }
  S.actions['anki-export'] = () => {
    const cs = cards(); if (!cs.length) return;
    const clean = (t) => String(t).replace(/[\t\n]+/g, ' ');
    A().download(`sediment-lernkarten-${A().dayKey(Date.now())}.txt`, '#separator:tab\n#html:false\n' + cs.map(c => `${clean(c.q)}\t${clean(c.a)}\t${clean(S.titleOf(S.idx.byId.get(c.eid))).replace(/\s+/g, '_')}`).join('\n') + '\n', 'text/plain');
  };
  S.actions['card-suspend'] = () => { const c = L.queue.shift(); L.shown = false; S.mutate('Karte ausgesetzt', d => { d.cards = d.cards || {}; d.cards[c.id] = { ease: 2.5, interval: 0, reps: 0, due: 0, ...(d.cards[c.id] || {}), suspended: true }; }); };
  S.actions['card-resume'] = () => S.mutate('Karten aufgenommen', d => Object.values(d.cards || {}).forEach(s => { delete s.suspended; }));
  S.actions['reveal'] = () => { L.shown = true; viewLernen(); };
  S.actions['grade'] = (el, ds) => { const c = L.queue.shift(); L.shown = false; if (+ds.g === 0) L.queue.push(c); grade(c, +ds.g); };
  document.addEventListener('keydown', (ev) => {
    if (A().ui.view !== 'lernen' || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if (ev.key === ' ' && !L.shown && L.queue.length) { ev.preventDefault(); S.actions['reveal'](); }
    else if (L.shown && /^[1-4]$/.test(ev.key)) { ev.preventDefault(); ev.stopImmediatePropagation(); S.actions['grade'](null, { g: +ev.key - 1 }); }
  }, true);

  // ---------- Ähnliche Einträge beim Schreiben ----------
  function vecOf(text) {
    const idx = S.idx, counts = new Map(); S.tokens(text).forEach(w => counts.set(w, (counts.get(w) || 0) + 1));
    const v = new Map(); let n = 0;
    for (const [w, c] of counts) { const df = idx.df.get(w); if (!df) continue; const x = (1 + Math.log(c)) * Math.log(1 + idx.N / df); v.set(w, x); n += x * x; }
    n = Math.sqrt(n) || 1; for (const [w, x] of v) v.set(w, x / n); return v;
  }
  S.similarTo = (text, k = 4, skip) => {
    const v = vecOf(text); if (v.size < 2) return [];
    return S.idx.active.filter(e => e.id !== skip).map(e => [e, S.cosine(v, S.idx.vec.get(e.id))]).filter(x => x[1] > 0.12).sort((a, b) => b[1] - a[1]).slice(0, k);
  };
  function renderSimilar() {
    const box = $('#wSimilar'), w = $('#writer'); if (!box) return;
    const r = w.value.trim().length > 30 ? S.similarTo(w.value, 4, A().ui.editId) : [];
    box.innerHTML = r.length ? `<span class="lbl">Ähnlich</span>${r.map(([e, s]) => `<button class="link" data-id="${e.id}">${A().esc(S.titleOf(e))} <small>${Math.round(s * 100)} %</small></button><button class="x" data-act="w-insert-link" data-t="${A().esc(S.titleOf(e))}" title="Als Verweis einfügen">[[ ]]</button>`).join('')}` : '';
  }
  S.actions['w-insert-link'] = (el, ds) => { const w = $('#writer'); w.focus(); document.execCommand('insertText', false, ` [[${ds.t}]]`); };

  // ---------- Kurzfassung (Auszug der zentralsten Sätze) ----------
  S.summarize = (e, k = 2) => {
    const v = S.idx.vec.get(e.id); if (!v) return [];
    const sents = S.current(e).replace(/^#.*$/gm, '').split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(s => s.length > 30 && !/^[-*>|]/.test(s));
    if (sents.length <= k) return [];
    return sents.map((s, i) => [s, i, S.cosine(vecOf(s), v)]).sort((a, b) => b[2] - a[2]).slice(0, k).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  };
  S.hooks.entryPanel.push((e, box) => {
    if (e.messages) return;
    const s = S.summarize(e); const pr = box.querySelector('.prose');
    if (s.length && pr && (S.textOf(e).match(/\S+/g) || []).length > 120) pr.insertAdjacentHTML('beforebegin', `<details class="tldr"><summary>Kurzfassung</summary><p>${s.map(A().esc).join(' ')}</p><small>Die zwei Sätze, die dem ganzen Eintrag am nächsten sind.</small></details>`);
  });

  // ---------- Stimmung ----------
  /** „Stimmung: 4“, „Stimmung 4/5“ oder „Laune: 3“ in einer Notiz; Skala 1 bis 5. */
  S.moods = () => {
    const by = new Map();
    S.idx.active.forEach(e => { const m = S.current(e).match(/\b(?:stimmung|laune)\s*:?\s*([1-5])(?:\s*\/\s*5)?\b/i); if (!m) return; const k = A().dayKey(e.created); if (!by.has(k)) by.set(k, []); by.get(k).push(+m[1]); });
    return [...by].map(([k, vs]) => [k, vs.reduce((a, b) => a + b, 0) / vs.length]).sort((a, b) => a[0] < b[0] ? -1 : 1);
  };
  function moodChart() {
    const out = $('#statOut'); if (!out || $('#moodChart')) return;
    const ms = S.moods(); if (ms.length < 2) return;
    const W = 600, H = 120, t0 = Date.parse(ms[0][0]), t1 = Date.parse(ms[ms.length - 1][0]) || t0 + 1;
    const pts = ms.map(([k, v]) => `${((Date.parse(k) - t0) / (t1 - t0 || 1) * (W - 20) + 10).toFixed(1)},${(H - 10 - (v - 1) / 4 * (H - 20)).toFixed(1)}`).join(' ');
    const avg = ms.reduce((a, x) => a + x[1], 0) / ms.length;
    out.insertAdjacentHTML('beforeend', `<h2 class="sub">Stimmung <small>${ms.length} Tage, im Schnitt ${avg.toFixed(1).replace('.', ',')} von 5</small></h2><svg id="moodChart" class="spark mood" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${[1, 3, 5].map(v => `<line x1="0" x2="${W}" y1="${H - 10 - (v - 1) / 4 * (H - 20)}" y2="${H - 10 - (v - 1) / 4 * (H - 20)}" class="mgrid"/>`).join('')}<polyline points="${pts}" class="line"/></svg>`);
  }

  // ---------- Fokus-Timer ----------
  const F = { end: 0, timer: null, get mins() { return S.db.settings.focusMins || 25; } };
  const fLabel = () => `Fokus ${F.mins} min`;
  function fokusTick() {
    const b = $('[data-act="fokus"]'); if (!b) return;
    const left = F.end - Date.now();
    if (left <= 0) {
      clearInterval(F.timer); F.timer = null; b.textContent = fLabel(); b.classList.remove('on');
      const k = A().dayKey(Date.now()), log = { ...(S.db.settings.focusLog || {}) }; log[k] = (log[k] || 0) + F.mins; S.setSetting('focusLog', log);
      try { const c = new AudioContext(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = 660; g.gain.value = 0.08; o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + 0.4); } catch (_) { /* kein Ton */ }
      if ('Notification' in window && Notification.permission === 'granted') new Notification('Sediment', { body: `${F.mins} Minuten Fokus geschafft.` });
      renderFocusLog(); return;
    }
    const m = Math.floor(left / 60000), s = Math.floor(left / 1000) % 60;
    b.textContent = `Fokus ${m}:${String(s).padStart(2, '0')}, abbrechen`;
  }
  S.actions['fokus'] = (el) => {
    if (F.timer) { clearInterval(F.timer); F.timer = null; el.textContent = fLabel(); el.classList.remove('on'); return; }
    F.end = Date.now() + F.mins * 60000; F.timer = setInterval(fokusTick, 1000); el.classList.add('on'); fokusTick();
  };
  function renderFocusLog() {
    const box = $('#focusLog'); if (!box) return;
    const log = S.db.settings.focusLog || {}, k = A().dayKey(Date.now());
    const week = Object.entries(log).filter(([d]) => Date.now() - Date.parse(d) < 7 * 864e5).reduce((a, [, v]) => a + v, 0);
    box.textContent = log[k] || week ? `Fokus heute ${log[k] || 0} min, letzte 7 Tage ${week} min` : '';
  }

  // ---------- Eigene Vorlagen ----------
  S.actions['tpl-save'] = () => {
    const t = $('#writer').value.trim(); if (!t) return;
    const name = prompt('Name der Vorlage:'); if (!name) return;
    S.mutate('Vorlage: ' + name, d => { d.templates = (d.templates || []).filter(x => x.name !== name); d.templates.push({ name, text: t }); });
  };
  S.actions['tpl-own'] = (el, ds) => { const t = (S.db.templates || []).find(x => x.name === ds.n); if (!t) return; const w = $('#writer'); w.value = w.value.trim() ? w.value + '\n\n' + t.text : t.text; w.focus(); w.dispatchEvent(new Event('input')); };
  S.actions['tpl-del'] = (el, ds, ev) => { ev.stopPropagation(); S.mutate('Vorlage gelöscht', d => { d.templates = (d.templates || []).filter(x => x.name !== ds.n); }); };
  function renderOwnTemplates() {
    const bar = $('#tplBar'); if (!bar) return;
    bar.querySelectorAll('.owntpl, [data-act="tpl-save"]').forEach(x => x.remove());
    const esc = A().esc;
    bar.insertAdjacentHTML('beforeend', (S.db.templates || []).map(t => `<button class="seg-btn owntpl" data-act="tpl-own" data-n="${esc(t.name)}">${esc(t.name)} <span class="x" data-act="tpl-del" data-n="${esc(t.name)}">×</span></button>`).join('') + '<button class="seg-btn" data-act="tpl-save" title="Aktuellen Text als Vorlage speichern">+ als Vorlage</button>');
  }

  // ---------- Schlagwort-Verwaltung ----------
  function renderTagAdmin() {
    const box = $('#tagAdmin'); if (!box) return;
    const cnt = new Map();
    Object.entries(S.db.derived).forEach(([id, d]) => (d.userTags || []).forEach(t => { if (S.idx.byId.get(id) && S.isActive(S.idx.byId.get(id))) cnt.set(t, (cnt.get(t) || 0) + 1); }));
    const esc = A().esc;
    box.innerHTML = cnt.size ? [...cnt].sort((a, b) => b[1] - a[1]).map(([t, n]) => `<div class="frow"><span>#${esc(t)}</span><b class="muted">${n}</b><button class="link" data-act="tag-rename" data-t="${esc(t)}">umbenennen</button><button class="link" data-act="tag-drop" data-t="${esc(t)}">überall entfernen</button></div>`).join('') : '<p class="muted">Noch keine eigenen Schlagwörter. Sie entstehen im Eintragsfeld oder über die Mehrfachauswahl.</p>';
  }
  S.actions['tag-rename'] = (el, ds) => {
    const n = prompt(`Neuer Name für #${ds.t}:`, ds.t); if (!n || norm(n) === ds.t) return;
    S.mutate(`#${ds.t} → #${norm(n)}`, d => Object.values(d.derived).forEach(x => { if (x.userTags && x.userTags.includes(ds.t)) x.userTags = [...new Set(x.userTags.map(t => t === ds.t ? norm(n) : t))]; }));
  };
  S.actions['tag-drop'] = (el, ds) => S.mutate(`#${ds.t} entfernt`, d => Object.values(d.derived).forEach(x => { if (x.userTags) x.userTags = x.userTags.filter(t => t !== ds.t); }));

  // ---------- Einbau ----------
  S.hooks.ready.push(() => {
    A().VIEWS.tafel = viewTafel; A().VIEWS.lernen = viewLernen;
    $('#boardSchema').addEventListener('change', (ev) => { A().ui.board = ev.target.value; viewTafel(); });
    // Ziehen zwischen Spalten
    const board = $('#board');
    board.addEventListener('dragstart', (ev) => { const c = ev.target.closest('[data-drag]'); if (c) { ev.dataTransfer.setData('text/sediment-id', c.dataset.drag); ev.dataTransfer.effectAllowed = 'move'; } });
    board.addEventListener('dragover', (ev) => { if ([...ev.dataTransfer.types].includes('text/sediment-id')) { ev.preventDefault(); const col = ev.target.closest('.bcol'); board.querySelectorAll('.bcol').forEach(c => c.classList.toggle('over', c === col)); } });
    board.addEventListener('drop', (ev) => {
      const id = ev.dataTransfer.getData('text/sediment-id'), col = ev.target.closest('.bcol'); if (!id || !col) return;
      ev.preventDefault(); ev.stopPropagation();
      const sc = S.db.schemas.find(x => x.id === A().ui.board), v = col.dataset.col;
      S.setSchemaValue(sc, id, v === '(ohne)' ? null : v);
    }, true);
    const wt = $('#wTools'); if (wt) wt.insertAdjacentHTML('beforeend', `<button class="seg-btn" data-act="fokus">${fLabel()}</button><select id="focusMins" class="seg-btn" title="Dauer des Fokus">${[15, 25, 45, 60, 90].map(m => `<option value="${m}" ${m === F.mins ? 'selected' : ''}>${m} min</option>`).join('')}</select>`);
    $('#focusMins').addEventListener('change', (ev) => { S.setSetting('focusMins', +ev.target.value); if (!F.timer) $('[data-act="fokus"]').textContent = fLabel(); });
    const w = $('#writer');
    w.insertAdjacentHTML('afterend', '<div id="wSimilar" class="wsimilar"></div><div id="focusLog" class="wcount"></div>');
    let st = null; w.addEventListener('input', () => { clearTimeout(st); st = setTimeout(renderSimilar, 500); });
    S.hooks.afterRender.push(() => {
      const v = A().ui.view;
      if (v === 'schreiben') { renderOwnTemplates(); renderSimilar(); renderFocusLog(); }
      if (v === 'statistik') moodChart();
      if (v === 'mehr') renderTagAdmin();
    });
    A().render();
  });
})();
