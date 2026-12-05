/* Erweiterungen 12: Suche im Gespräch, Nachricht als Notiz, Gesprächsstatistik, Senden per E-Mail,
   Nachbarschaftsnetz und Rückverweise mit Textstelle, #-Vorschläge, Wortzahl der Auswahl,
   Gewohnheiten nach Wochentag, Eintipp-Lernkarten, Tageslimit neuer Karten, verwandte Suchbegriffe, OPML-Export. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;

  // ---------- Gespräche: suchen, Nachricht übernehmen, Statistik ----------
  function chatTools(e, box) {
    const log = box.querySelector('.chatlog'); if (!log) return;
    const msgs = [...log.querySelectorAll('.msg')];
    msgs.forEach((m, i) => { if (!m.classList.contains('hidden')) m.insertAdjacentHTML('beforeend', `<button class="link mnote" data-act="msg-note" data-i="${i}" title="Diese Nachricht als eigene Notiz">als Notiz</button>`); });
    const st = { du: [0, 0], ki: [0, 0] }; e.messages.forEach(m => { const s = st[m.role] || st.ki; s[0]++; s[1] += (m.text.match(/\S+/g) || []).length; });
    const span = e.messages.length > 1 && e.messages[0].at && e.messages[e.messages.length - 1].at ? e.messages[e.messages.length - 1].at - e.messages[0].at : 0;
    const other = S.HUMAN_SOURCES.includes(e.source) ? 'Gegenüber' : 'KI', dur = span ? (span < 36e5 ? `${Math.round(span / 6e4)} min` : span < 864e5 * 2 ? `${Math.round(span / 36e5)} h` : `${Math.round(span / 864e5)} Tage`) : '';
    log.insertAdjacentHTML('beforebegin', `<div class="chatbar"><input id="chatFind" class="field" placeholder="Im Gespräch suchen"><span id="chatHits" class="muted"></span></div>
      <p class="cstat muted">Du: ${st.du[0]} Nachrichten, ${st.du[1].toLocaleString('de-DE')} Wörter · ${other}: ${st.ki[0]} Nachrichten, ${st.ki[1].toLocaleString('de-DE')} Wörter${dur ? ' · Dauer ' + dur : ''}</p>`);
    const inp = box.querySelector('#chatFind'); let pos = 0, hits = [];
    const run = () => {
      log.querySelectorAll('mark.cf').forEach(mk => mk.replaceWith(document.createTextNode(mk.textContent))); log.normalize();
      const q = inp.value.trim(); hits = []; if (q.length < 2) { box.querySelector('#chatHits').textContent = ''; return; }
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      const walk = document.createTreeWalker(log, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('.who, button') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
      const nodes = []; while (walk.nextNode()) nodes.push(walk.currentNode);
      nodes.forEach(n => { const t = n.textContent; if (!rx.test(t)) return; rx.lastIndex = 0; const f = document.createDocumentFragment(); let last = 0; t.replace(rx, (m, i) => { f.append(t.slice(last, i)); const mk = document.createElement('mark'); mk.className = 'cf'; mk.textContent = m; f.append(mk); hits.push(mk); last = i + m.length; return m; }); f.append(t.slice(last)); n.replaceWith(f); });
      pos = 0; box.querySelector('#chatHits').textContent = hits.length ? `${hits.length} Treffer, Enter springt weiter` : 'Kein Treffer';
      if (hits[0]) { hits[0].classList.add('cur'); hits[0].scrollIntoView({ block: 'center' }); }
    };
    let tm; inp.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(run, 200); });
    inp.addEventListener('keydown', ev => { if (ev.key === 'Enter' && hits.length) { ev.preventDefault(); hits[pos].classList.remove('cur'); pos = (pos + (ev.shiftKey ? -1 : 1) + hits.length) % hits.length; hits[pos].classList.add('cur'); hits[pos].scrollIntoView({ block: 'center', behavior: 'smooth' }); box.querySelector('#chatHits').textContent = `${pos + 1} von ${hits.length}`; } });
  }
  S.actions['msg-note'] = (el, ds) => {
    const e = S.idx.byId.get(A().ui.openId), m = e && e.messages[+ds.i]; if (!m) return;
    const first = m.text.replace(/^[^:\n]{1,40}:\s/, '').split('\n')[0].replace(/^#+\s*/, '').slice(0, 70);
    const x = S.makeEntry({ text: `# ${first}\n${m.text}\n\nAus dem Gespräch [[${S.titleOf(e)}]]`, source: 'notiz', created: m.at || Date.now() });
    S.mutate('Nachricht als Notiz', d => d.entries.push(x)); S.UI.openEntry(x.id);
  };

  // ---------- Mehrfachauswahl: archivieren ----------
  S.actions['bulk-archive'] = () => { const sel = S.bulkSel; if (!sel || !sel.size) return; const n = sel.size; S.mutate(`${n} archiviert`, d => sel.forEach(id => { const x = d.derived[id] = d.derived[id] || {}; x.archived = Date.now(); })); sel.clear(); S.renderBulk(); };

  // ---------- Senden per E-Mail ----------
  S.actions['mail-entry'] = () => {
    const e = S.idx.byId.get(A().ui.openId); if (!e) return;
    const body = S.textOf(e).replace(/^#[^\n]*\n?/, '').slice(0, 1800);
    location.href = `mailto:?subject=${encodeURIComponent(S.titleOf(e))}&body=${encodeURIComponent(body + (S.textOf(e).length > 1800 ? '\n…' : ''))}`;
  };

  // ---------- Nachbarschaftsnetz und Rückverweise mit Textstelle ----------
  function neighbourhood(e) {
    const rel = (S.idx.related.get(e.id) || []).slice(0, 8), bl = (S.idx.backlinks.get(e.id) || []).filter(id => !rel.some(r => r.id === id)).slice(0, 4);
    const nodes = [...rel.map(r => ({ id: r.id, s: r.s, kind: r.explicit ? 'link' : 'sim' })), ...bl.map(id => ({ id, s: 0.5, kind: 'back' }))];
    if (!nodes.length) return '';
    const W = 320, H = 200, cx = W / 2, cy = H / 2, { esc } = A();
    const pts = nodes.map((n, i) => { const a = -Math.PI / 2 + i / nodes.length * Math.PI * 2, r = 62 + (1 - Math.min(1, n.s)) * 28; return { ...n, x: cx + Math.cos(a) * r * 1.45, y: cy + Math.sin(a) * r * 0.95 }; });
    const lab = (t) => { t = S.titleOf(S.idx.byId.get(t)); return esc(t.length > 18 ? t.slice(0, 17) + '…' : t); };
    return `<div class="nbh"><span class="lbl">Nachbarschaft</span><svg viewBox="0 0 ${W} ${H}" class="nbsvg">${pts.map(p => `<line x1="${cx}" y1="${cy}" x2="${p.x.toFixed(1)}" y2="${p.y.toFixed(1)}" class="nl ${p.kind}" style="stroke-width:${(0.6 + p.s * 2).toFixed(2)}"/>`).join('')}
      <circle cx="${cx}" cy="${cy}" r="7" class="nc"/>${pts.map(p => `<g class="nn" data-id="${p.id}"><circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" class="${p.kind}"/><text x="${p.x.toFixed(1)}" y="${(p.y + (p.y < cy ? -8 : 14)).toFixed(1)}" text-anchor="middle">${lab(p.id)}</text></g>`).join('')}</svg>
      <small class="muted">Gold: ähnlich, Silber: verlinkt, Linie gestrichelt: verweist hierher</small></div>`;
  }
  /** Zeilen anderer Einträge, die auf diesen Eintrag verweisen. */
  S.backlinkContext = (id) => {
    const e = S.idx.byId.get(id); if (!e) return [];
    const t = S.titleOf(e).toLowerCase();
    return (S.idx.backlinks.get(id) || []).map(bid => { const b = S.idx.byId.get(bid); const line = S.current(b).split('\n').find(l => l.toLowerCase().includes('[[' + t)) || ''; return { id: bid, titel: S.titleOf(b), stelle: line.trim().slice(0, 240) }; });
  };
  function backlinkLines(e, box) {
    const ctx = S.backlinkContext(e.id); if (!ctx.length) return;
    const h = [...box.querySelectorAll('h4')].find(x => x.textContent === 'Verweist hierher'); if (!h) return;
    const sec = h.parentElement, { esc } = A();
    sec.querySelectorAll('a.rel').forEach(a => { const c = ctx.find(x => x.id === a.dataset.id); if (c && c.stelle) a.insertAdjacentHTML('beforeend', `<small class="blctx">${esc(c.stelle).replace(/\[\[([^\]]+)\]\]/g, '<b>$1</b>')}</small>`); });
  }

  // ---------- Schreiben: #-Vorschläge, Wortzahl der Auswahl ----------
  function setupWriter() {
    const w = $('#writer'); if (!w) return;
    w.insertAdjacentHTML('afterend', '<div id="tagSuggest" class="wsuggest" hidden></div>');
    const box = $('#tagSuggest'); let items = [], pick = 0;
    const close = () => { box.hidden = true; items = []; };
    const allTags = () => { const c = new Map(); S.idx.tags.forEach(t => t.manual.forEach(x => c.set(x, (c.get(x) || 0) + 1))); return [...c].sort((a, b) => b[1] - a[1]).map(x => x[0]); };
    w.addEventListener('input', () => {
      const m = w.value.slice(0, w.selectionStart).match(/(?:^|\s)#([\wäöüß-]{1,30})$/i);
      if (!m) return close();
      const q = m[1].toLowerCase(); items = allTags().filter(t => t.startsWith(q) && t !== q).slice(0, 6);
      if (!items.length) return close();
      pick = 0; box.hidden = false; box.innerHTML = items.map((t, i) => `<button data-tsug="${i}" class="${i ? '' : 'on'}">#${A().esc(t)}</button>`).join('');
    });
    const accept = (i) => { const t = items[i]; if (!t) return; const pos = w.selectionStart, before = w.value.slice(0, pos).replace(/#([\wäöüß-]{1,30})$/i, '#' + t + ' '); w.value = before + w.value.slice(pos); w.selectionStart = w.selectionEnd = before.length; close(); w.dispatchEvent(new Event('input')); w.focus(); };
    box.addEventListener('mousedown', ev => { const b = ev.target.closest('[data-tsug]'); if (b) { ev.preventDefault(); accept(+b.dataset.tsug); } });
    w.addEventListener('keydown', ev => {
      if (!box.hidden && items.length) {
        if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); ev.stopImmediatePropagation(); pick = (pick + (ev.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; box.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === pick)); return; }
        if (ev.key === 'Tab' || ev.key === 'Enter') { ev.preventDefault(); ev.stopImmediatePropagation(); accept(pick); return; }
        if (ev.key === 'Escape') { close(); return; }
      }
    }, true);
    const selCount = () => { const el = $('#selCount'); if (!el) return; const s = w.value.slice(w.selectionStart, w.selectionEnd); const n = (s.match(/\S+/g) || []).length; el.textContent = n ? `Auswahl: ${n} ${n === 1 ? 'Wort' : 'Wörter'}, ${s.length} Zeichen` : ''; };
    w.insertAdjacentHTML('afterend', '<div id="selCount" class="wcount"></div>');
    ['select', 'keyup', 'mouseup'].forEach(ev => w.addEventListener(ev, selCount));
    document.addEventListener('selectionchange', () => { if (document.activeElement === w) selCount(); });
  }

  // ---------- Gewohnheiten nach Wochentag ----------
  function habitWeekdays() {
    const box = $('#habits'); if (!box || !(S.db.habits || []).length) return;
    const names = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
    box.querySelectorAll('.habit').forEach((el, i) => {
      const h = S.db.habits[i]; if (!h) return;
      const c = [0, 0, 0, 0, 0, 0, 0]; Object.keys(h.days).forEach(k => { c[(new Date(k + 'T12:00').getDay() + 6) % 7]++; });
      const mx = Math.max(1, ...c);
      el.insertAdjacentHTML('beforeend', `<div class="hwd">${c.map((n, j) => `<span title="${names[j]}: ${n}"><i style="height:${Math.round(n / mx * 100)}%"></i><small>${names[j]}</small></span>`).join('')}</div>`);
    });
  }

  // ---------- Lernkarten: Eintipp-Modus, Tageslimit für neue Karten ----------
  const norm = (t) => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\d]+/gu, ' ').trim();
  S.answerMatch = (given, want) => { const a = norm(given), b = norm(want); if (!a) return 0; if (a === b) return 2; const d = S.editDist ? S.editDist(a, b) : 99; return d <= Math.max(1, Math.floor(b.length / 6)) ? 1 : 0; };
  function typeMode() {
    const out = $('#learnOut'); if (!out || !S.db.settings.typeAnswers) return;
    const lc = out.querySelector('.lcard'); if (!lc || lc.querySelector('.ans') || lc.querySelector('#typeIn')) return;
    const btn = lc.querySelector('[data-act="reveal"]'); if (!btn) return;
    btn.insertAdjacentHTML('beforebegin', '<input id="typeIn" class="field" placeholder="Antwort eintippen, Enter prüft" autocomplete="off">');
    const inp = $('#typeIn'); inp.focus();
    inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); S.lastTyped = inp.value; S.actions['reveal'](); } });
  }
  function typeResult() {
    if (!S.db.settings.typeAnswers || S.lastTyped === undefined) return;
    const ans = $('#learnOut .ans'); if (!ans) return;
    const r = S.answerMatch(S.lastTyped, ans.textContent);
    ans.insertAdjacentHTML('beforebegin', `<p class="typed t${r}">Deine Antwort: ${A().esc(S.lastTyped || '(leer)')} · ${['falsch', 'fast richtig', 'richtig'][r]}</p>`);
    const g = $(`#learnOut [data-act="grade"][data-g="${[0, 1, 2][r]}"]`); if (g) g.focus();
    S.lastTyped = undefined;
  }
  // Tageslimit: neue Karten (noch nie bewertet) nur bis zur eingestellten Zahl je Tag
  const baseDue = S.dueCards;
  S.dueCards = () => {
    const lim = S.db.settings.newPerDay; const due = baseDue(); if (!lim) return due;
    const k = A().dayKey(Date.now()), seenToday = Object.values(S.db.cards || {}).filter(s => s.first && A().dayKey(s.first) === k).length;
    let left = Math.max(0, lim - seenToday);
    return due.filter(c => { if ((S.db.cards || {})[c.id]) return true; if (left > 0) { left--; return true; } return false; });
  };
  // erstes Bewerten einer Karte merken
  const origMutate = S.mutate;
  S.mutate = (label, fn) => origMutate(label, label === 'Lernkarte' ? (d) => { const before = new Set(Object.keys(d.cards || {})); fn(d); Object.keys(d.cards || {}).forEach(id => { if (!before.has(id)) d.cards[id].first = Date.now(); }); } : fn);
  function learnSettings() {
    const box = $('#learnOpts'); if (!box) return;
    box.innerHTML = `<label><input type="checkbox" id="typeAns" ${S.db.settings.typeAnswers ? 'checked' : ''}> Antwort eintippen</label><label>Neue Karten je Tag <select id="newPerDay">${[0, 5, 10, 20, 50].map(n => `<option value="${n}" ${(S.db.settings.newPerDay || 0) === n ? 'selected' : ''}>${n || 'alle'}</option>`).join('')}</select></label>`;
    $('#typeAns').onchange = (ev) => { S.setSetting('typeAnswers', ev.target.checked); A().render(); };
    $('#newPerDay').onchange = (ev) => { S.setSetting('newPerDay', +ev.target.value); A().render(); };
  }

  // ---------- Verwandte Suchbegriffe ----------
  /** Wörter, die besonders oft zusammen mit dem Suchbegriff vorkommen. */
  S.relatedTerms = (q, k = 6) => {
    const qs = S.tokens(q); if (!qs.length) return [];
    const hits = S.idx.active.filter(e => { const v = S.idx.vec.get(e.id); return v && qs.every(w => v.has(w)); });
    if (!hits.length) return [];
    const sum = new Map(); hits.forEach(e => S.idx.vec.get(e.id).forEach((x, w) => { if (!qs.includes(w)) sum.set(w, (sum.get(w) || 0) + x); }));
    return [...sum].filter(([w]) => (S.idx.df.get(w) || 0) >= 2).map(([w, x]) => [w, x * Math.log(1 + S.idx.N / S.idx.df.get(w))]).sort((a, b) => b[1] - a[1]).slice(0, k).map(x => x[0]);
  };
  function relatedBar() {
    const meta = $('#noteMeta'); if (!meta) return;
    let bar = $('#relTerms'); if (!bar) { meta.insertAdjacentHTML('afterend', '<div id="relTerms" class="relterms"></div>'); bar = $('#relTerms'); }
    const q = (S.parseQuery ? S.parseQuery(A().ui.noteQuery || '').text : A().ui.noteQuery || '').trim();
    const r = q.length >= 3 ? S.relatedTerms(q) : [];
    bar.innerHTML = r.length ? `<span class="lbl">Oft zusammen mit „${A().esc(q)}“</span>${r.map(w => `<button class="pill" data-act="rel-term" data-w="${A().esc(w)}">${A().esc(w)}</button>`).join('')}` : '';
  }
  S.actions['rel-term'] = (el, ds) => { const i = $('#noteSearch'); i.value = ds.w; i.dispatchEvent(new Event('input', { bubbles: true })); };

  // ---------- OPML-Export ----------
  S.actions['opml-export'] = () => {
    const x = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const groups = new Map(); A().shown().forEach(e => { const f = S.folderName(S.folderOf(e.id)); if (!groups.has(f)) groups.set(f, []); groups.get(f).push(e); });
    const body = [...groups].map(([f, es]) => `    <outline text="${x(f)}">\n${es.sort((a, b) => a.created - b.created).map(e => `      <outline text="${x(S.titleOf(e))}" _note="${x(S.textOf(e).replace(/^#[^\n]*\n?/, '').slice(0, 4000))}" created="${new Date(e.created).toUTCString()}"/>`).join('\n')}\n    </outline>`).join('\n');
    A().download(`sediment-${A().dayKey(Date.now())}.opml`, `<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0">\n  <head><title>Sediment</title><dateCreated>${new Date().toUTCString()}</dateCreated></head>\n  <body>\n${body}\n  </body>\n</opml>\n`, 'text/x-opml');
  };

  // ---------- KI ----------
  const R = S.AI.run;
  R.rueckverweise = (a) => { const e = S.idx.byId.get(a.id); if (!e || S.AI.hidden(e)) return { fehler: 'Eintrag nicht gefunden' }; return { titel: S.titleOf(e), rueckverweise: S.backlinkContext(e.id).filter(x => !S.AI.hidden(S.idx.byId.get(x.id))), aehnlich: (S.idx.related.get(e.id) || []).slice(0, 8).filter(r => !S.AI.hidden(S.idx.byId.get(r.id))).map(r => ({ id: r.id, titel: S.titleOf(S.idx.byId.get(r.id)), aehnlichkeit: +r.s.toFixed(2) })) }; };
  R.verwandte_begriffe = (a) => ({ begriff: a.begriff, verwandt: S.relatedTerms(a.begriff, a.max || 8) });
  S.AI.localExtra.push((t, low, ctx) => {
    if (/^(was verweist (hier|darauf|hierher)\??|rückverweise|wer verlinkt (das|hierher))$/.test(low)) {
      if (!ctx.openId) return 'Öffne zuerst einen Eintrag.';
      const r = R.rueckverweise({ id: ctx.openId }); if (!r.rueckverweise.length) return `Auf „${r.titel}“ verweist noch kein Eintrag.${r.aehnlich.length ? ` Am ähnlichsten ist „${r.aehnlich[0].titel}“.` : ''}`;
      S.UI.show({ ids: r.rueckverweise.map(x => x.id), label: 'Verweist auf ' + r.titel });
      return `${r.rueckverweise.length} ${r.rueckverweise.length === 1 ? 'Eintrag verweist' : 'Einträge verweisen'} auf „${r.titel}“: ${r.rueckverweise.slice(0, 3).map(x => `„${x.titel}“`).join(', ')}. ${r.rueckverweise.length === 1 ? 'Er leuchtet' : 'Sie leuchten'} im Kern.`;
    }
    const m = low.match(/^(?:verwandte begriffe|was gehört zu|was hängt zusammen mit|wörter rund um)\s+(?:zu\s+|mit\s+)?(.+)$/);
    if (m) { const r = R.verwandte_begriffe({ begriff: m[1] }); return r.verwandt.length ? `Zusammen mit „${m[1]}“ kommen oft vor: ${r.verwandt.join(', ')}.` : `Zu „${m[1]}“ finde ich keine verwandten Begriffe.`; }
    return null;
  });

  // ---------- Einbau ----------
  S.hooks.entryPanel.push((e, box) => {
    const acts = box.querySelector('.eactions'); if (acts) acts.insertAdjacentHTML('beforeend', '<button data-act="mail-entry">Per E-Mail</button>');
    if (e.messages) chatTools(e, box);
    backlinkLines(e, box);
    const nb = neighbourhood(e), der = box.querySelector('.derived'); if (nb && der) der.insertAdjacentHTML('beforebegin', nb);
  });
  S.hooks.ready.push(() => {
    setupWriter();
    const ns = $('#noteSearch'); let rt; if (ns) ns.addEventListener('input', () => { clearTimeout(rt); rt = setTimeout(relatedBar, 250); });
    const lo = $('#learnOut'); if (lo) lo.insertAdjacentHTML('beforebegin', '<div id="learnOpts" class="row center wrap learnopts"></div>');
    const origReveal = S.actions['reveal']; S.actions['reveal'] = (...a) => { origReveal(...a); typeResult(); };
    S.hooks.afterRender.push(() => {
      const v = A().ui.view;
      if (v === 'kalender') habitWeekdays();
      if (v === 'lernen') { learnSettings(); typeMode(); }
      if (v === 'notizen') relatedBar();
    });
    A().render();
  });
})();
