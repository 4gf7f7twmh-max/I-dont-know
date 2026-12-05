/* Erweiterungen 11: Archiv, Farbmarkierung, Schnellnotiz, Zitat des Tages, Wortzahl über Versionen,
   Aufgabenstand auf Karten, Code kopieren, Fußnoten, Spaltengrenzen auf der Tafel, Wörter je Jahr,
   Länge im Verlauf, Export ohne private Einträge, KI-Anbindung. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const COLORS = { rot: '#c0504d', orange: '#d9822b', gelb: '#d4af37', gruen: '#5b9a68', blau: '#4f81bd', lila: '#8064a2' };
  S.COLORS = COLORS;

  // ---------- Archiv ----------
  S.isArchived = (id) => !!(S.db.derived[id] || {}).archived;
  S.setArchived = (id, on) => S.mutate(on ? 'Archiviert' : 'Aus dem Archiv geholt', d => { const x = d.derived[id] = d.derived[id] || {}; if (on) x.archived = Date.now(); else delete x.archived; });
  const showArchive = () => /ist:archiviert/.test(A().ui.noteQuery || '') && A().ui.view === 'notizen';
  const baseVisible = S.visible;
  S.visible = () => { const v = baseVisible(); return showArchive() ? v : v.filter(e => !S.isArchived(e.id)); };
  S.actions['archive-toggle'] = () => { const id = A().ui.openId; S.setArchived(id, !S.isArchived(id)); };

  // ---------- Farbmarkierung ----------
  S.colorOf = (id) => (S.db.derived[id] || {}).color || null;
  S.setColor = (id, c) => S.mutate(c ? 'Markiert: ' + c : 'Markierung entfernt', d => { const x = d.derived[id] = d.derived[id] || {}; if (c) x.color = c; else delete x.color; });
  S.actions['color-set'] = (el, ds) => { const id = A().ui.openId; S.setColor(id, S.colorOf(id) === ds.c ? null : ds.c); };

  // ---------- Schnellnotiz (Alt+N) ----------
  function quickNote() {
    if ($('#quick')) { $('#quick textarea').focus(); return; }
    const box = document.createElement('div'); box.id = 'quick';
    box.innerHTML = '<div class="qbox"><textarea placeholder="Schnellnotiz … Strg+Enter legt ab, Esc schließt"></textarea><div class="row"><span class="muted">Landet im Eingang oder wird automatisch einsortiert.</span><button data-act="quick-close">Schließen</button><button class="primary" data-act="quick-save">Ablegen</button></div></div>';
    document.body.appendChild(box);
    const ta = box.querySelector('textarea'); ta.focus();
    ta.addEventListener('keydown', ev => { if (ev.key === 'Escape') { ev.stopPropagation(); box.remove(); } if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); S.actions['quick-save'](); } });
    box.addEventListener('click', ev => { if (ev.target === box) box.remove(); });
  }
  S.actions['quick-note'] = quickNote;
  S.actions['quick-close'] = () => { const b = $('#quick'); if (b) b.remove(); };
  S.actions['quick-save'] = () => {
    const t = $('#quick textarea').value.trim(); if (!t) return;
    const text = /^#\s/.test(t) ? t : `# ${t.split('\n')[0].slice(0, 70)}\n${t.split('\n').slice(1).join('\n')}`.trim();
    const e = S.makeEntry({ text, source: 'notiz' });
    S.mutate('Schnellnotiz', d => d.entries.push(e));
    $('#quick').remove();
    const n = document.createElement('div'); n.className = 'qtoast'; n.textContent = `Abgelegt: ${S.titleOf(e)}`; document.body.appendChild(n); setTimeout(() => n.remove(), 2200);
  };
  document.addEventListener('keydown', ev => { if (ev.altKey && !ev.ctrlKey && !ev.metaKey && (ev.key === 'n' || ev.key === 'N' || ev.code === 'KeyN')) { ev.preventDefault(); quickNote(); } });

  // ---------- Zitat des Tages im Kern ----------
  function quoteOfDay() {
    const box = $('#quoteBox'); if (!box) return;
    const qs = S.findQuotes ? S.findQuotes(S.visible()).filter(x => x.q.length >= 25 && x.q.length <= 260 && !S.isPrivate(x.e.id)) : [];
    if (!qs.length || S.db.settings.hideQuote) { box.hidden = true; return; }
    const k = A().dayKey(Date.now()); let h = 0; for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const x = qs[h % qs.length];
    box.hidden = false; box.innerHTML = `<span class="lbl">Aus deinem Bestand</span><q>${A().esc(x.q)}</q><button class="link" data-id="${x.e.id}">${A().esc(S.titleOf(x.e))}</button><button class="x" data-act="quote-hide" title="Ausblenden">×</button>`;
  }
  S.actions['quote-hide'] = () => { S.setSetting('hideQuote', true); quoteOfDay(); };

  // ---------- Eintrag: Wortzahl über Versionen, Archiv, Farbe ----------
  S.hooks.entryPanel.push((e, box) => {
    const acts = box.querySelector('.eactions'), der = box.querySelector('.derived'), c = S.colorOf(e.id);
    if (acts) acts.insertAdjacentHTML('beforeend', `<button data-act="archive-toggle">${S.isArchived(e.id) ? 'Aus dem Archiv' : 'Archivieren'}</button>`);
    if (der) der.insertAdjacentHTML('beforeend', `<div class="frow colors"><span>Markierung</span>${Object.entries(COLORS).map(([n, v]) => `<button class="cdot${c === n ? ' on' : ''}" style="--c:${v}" data-act="color-set" data-c="${n}" title="${n}"></button>`).join('')}</div>`);
    if (S.isArchived(e.id)) box.querySelector('h2, h1') && box.querySelector('h2, h1').insertAdjacentHTML('beforebegin', '<p class="privnote">Archiviert. Der Eintrag erscheint nur noch unter „Notizen“ mit ist:archiviert.</p>');
    if (!e.messages && e.versions.length) {
      const wc = [e.original, ...e.versions.map(v => v.text)].map(t => (String(t).match(/\S+/g) || []).length), mx = Math.max(...wc, 1);
      const pr = box.querySelector('.prose');
      if (pr) pr.insertAdjacentHTML('afterend', `<div class="vwords"><span class="lbl">Wörter je Version</span><div class="vbars">${wc.map((n, i) => `<i style="height:${Math.max(6, n / mx * 100)}%" title="${i ? 'Version ' + i : 'Original'}: ${n} Wörter"></i>`).join('')}</div><small class="muted">${wc[0]} → ${wc[wc.length - 1]} Wörter</small></div>`);
    }
  });
  // Karten: Farbe und Aufgabenstand
  S.hooks.cardBadge.push((e) => {
    let h = ''; const c = S.colorOf(e.id); if (c) h += `<i class="cmark" style="--c:${COLORS[c]}" title="${c}"></i>`;
    if (!e.messages) { const t = S.current(e), all = (t.match(/^\s*[-*]\s+\[[ xX]\]/gm) || []).length; if (all) { const done = (t.match(/^\s*[-*]\s+\[[xX]\]/gm) || []).length; h += `<span class="tprog${done === all ? ' done' : ''}">${done}/${all}</span>`; } }
    if (S.isArchived(e.id)) h += '<span class="tprog">Archiv</span>';
    return h;
  });

  // ---------- Code kopieren, Fußnoten ----------
  S.actions['code-copy'] = async (el) => {
    const pre = el.parentElement.querySelector('pre'); if (!pre) return;
    try { await navigator.clipboard.writeText(pre.textContent.replace(/\n$/, '')); el.textContent = 'Kopiert'; } catch (_) { el.textContent = 'Nicht erlaubt'; }
    setTimeout(() => { el.textContent = 'Kopieren'; }, 1500);
  };
  document.addEventListener('click', ev => {
    const a = ev.target.closest('a[data-fn]'); if (!a) return;
    const root = a.closest('.prose, .rm-body, #pEntry') || document, li = root.querySelector(`#fn-${a.dataset.fn}`);
    if (li) { li.scrollIntoView({ behavior: 'smooth', block: 'center' }); li.classList.add('flash'); setTimeout(() => li.classList.remove('flash'), 1200); }
  });

  // ---------- Tafel: Grenze je Spalte ----------
  function boardLimits() {
    const sc = (S.db.schemas || []).find(x => x.id === A().ui.board); if (!sc) return;
    document.querySelectorAll('#board .bcol').forEach(col => {
      const v = col.dataset.col; if (v === '(ohne)') return;
      const n = col.querySelectorAll('.bcard').length, lim = (sc.limits || {})[v], sp = col.querySelector('header span');
      sp.innerHTML = `<button class="link" data-act="board-limit" data-v="${A().esc(v)}" title="Grenze für diese Spalte">${lim ? `${n} / ${lim}` : n}</button>`;
      col.classList.toggle('overlimit', !!lim && n > lim);
    });
  }
  S.actions['board-limit'] = (el, ds) => {
    const sc = S.db.schemas.find(x => x.id === A().ui.board), cur = (sc.limits || {})[ds.v];
    const v = prompt(`Höchstzahl Karten in „${ds.v}“ (leer oder 0 entfernt die Grenze):`, cur || ''); if (v === null) return;
    const n = Math.max(0, parseInt(v, 10) || 0);
    S.mutate('Spaltengrenze', d => { const s = d.schemas.find(x => x.id === sc.id); s.limits = s.limits || {}; if (n) s.limits[ds.v] = n; else delete s.limits[ds.v]; });
  };

  // ---------- Statistik: Wörter je Jahr, Länge im Verlauf ----------
  S.wordsByYear = (k = 8) => {
    const by = new Map();
    S.idx.active.forEach(e => { const y = new Date(e.created).getFullYear(), v = S.idx.vec.get(e.id); if (!v) return; if (!by.has(y)) by.set(y, new Map()); const m = by.get(y); v.forEach((x, w) => m.set(w, (m.get(w) || 0) + x)); });
    const years = [...by.keys()].sort();
    return years.map(y => { const m = by.get(y), others = years.filter(z => z !== y);
      // Wörter, die in diesem Jahr deutlich häufiger sind als im Rest
      const sc = [...m].map(([w, x]) => [w, x / (1 + others.reduce((a, z) => a + (by.get(z).get(w) || 0), 0) / Math.max(1, others.length))]);
      return [y, sc.sort((a, b) => b[1] - a[1]).slice(0, k).map(x => x[0])]; });
  };
  S.lengthTrend = () => {
    const by = new Map(); S.idx.active.forEach(e => { if (e.messages) return; const k = A().dayKey(e.created).slice(0, 7); if (!by.has(k)) by.set(k, []); by.get(k).push((S.textOf(e).match(/\S+/g) || []).length); });
    return [...by].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([k, ws]) => [k, Math.round(ws.reduce((a, b) => a + b, 0) / ws.length)]);
  };
  function statMore() {
    const out = $('#statOut'); if (!out || $('#yearWords')) return;
    const { esc } = A(), wy = S.wordsByYear(), lt = S.lengthTrend().slice(-36), mx = Math.max(1, ...lt.map(x => x[1]));
    out.insertAdjacentHTML('beforeend', `<h2 class="sub" id="yearWords">Typische Wörter je Jahr</h2><div class="ywords">${wy.map(([y, ws]) => `<div class="frow"><b>${y}</b><span>${ws.map(w => `<span class="tag" data-tag="${esc(w)}">${esc(w)}</span>`).join(' ')}</span></div>`).join('')}</div>
      <h2 class="sub">Länge der Notizen <small>Wörter im Schnitt je Monat</small></h2><div class="spark vocab">${lt.map(([k, n]) => `<i style="height:${(n / mx * 100).toFixed(1)}%" title="${k}: ${n} Wörter im Schnitt"></i>`).join('')}</div>`);
  }

  // ---------- Export ohne private und archivierte Einträge ----------
  S.actions['export-public'] = () => {
    const skip = new Set(S.db.entries.filter(e => S.isPrivate(e.id) || ($('#pubNoArch') && $('#pubNoArch').checked && S.isArchived(e.id))).map(e => e.id));
    const derived = {}; Object.entries(S.db.derived).forEach(([id, d]) => { if (!skip.has(id)) derived[id] = d; });
    const data = { ...S.db, entries: S.db.entries.filter(e => !skip.has(e.id)), derived, settings: { ...S.db.settings, apiKey: '', pinHash: '', pinSalt: '' } };
    A().download(`sediment-ohne-private-${A().dayKey(Date.now())}.json`, JSON.stringify(data, null, 1), 'application/json');
    $('#pubMsg').textContent = `${data.entries.length} Einträge exportiert, ${skip.size} ausgelassen.`;
  };

  // ---------- KI ----------
  const R = S.AI.run, nf = { fehler: 'Eintrag nicht gefunden' };
  R.archivieren = (a) => { const e = S.idx.byId.get(a.id); if (!e || S.AI.hidden(e)) return nf; const on = a.archivieren !== false; S.setArchived(e.id, on); return { ok: true, titel: S.titleOf(e), archiviert: on }; };
  R.markieren = (a) => { const e = S.idx.byId.get(a.id); if (!e || S.AI.hidden(e)) return nf; const c = a.farbe ? String(a.farbe).toLowerCase().replace('grün', 'gruen') : null; if (c && !COLORS[c]) return { fehler: 'Unbekannte Farbe', farben: Object.keys(COLORS) }; S.setColor(e.id, c); return { ok: true, titel: S.titleOf(e), farbe: c }; };
  S.AI.localExtra.push((t, low, ctx) => {
    if (/^(archivier\w*|ins archiv)( (das|den eintrag|ihn|sie|es))?$/.test(low)) { if (!ctx.openId) return 'Öffne zuerst den Eintrag, der ins Archiv soll.'; R.archivieren({ id: ctx.openId }); return 'Archiviert. Mit ist:archiviert unter „Notizen“ findest du ihn wieder.'; }
    const m = low.match(/^markier\w*\s+(?:(?:das|den eintrag|ihn|sie|es)\s+)?(rot|orange|gelb|grün|gruen|blau|lila)$/);
    if (m) { if (!ctx.openId) return 'Öffne zuerst den Eintrag, den ich markieren soll.'; R.markieren({ id: ctx.openId, farbe: m[1] }); return `Markiert: ${m[1]}. Mit farbe:${m[1].replace('grün', 'gruen')} findest du alle so markierten Einträge.`; }
    return null;
  });

  // ---------- Einbau ----------
  S.hooks.ready.push(() => {
    $('#v-kern').insertAdjacentHTML('beforeend', '<div id="quoteBox" class="quote-box" hidden></div>');
    S.hooks.afterRender.push(() => {
      const v = A().ui.view;
      if (v === 'kern') quoteOfDay();
      if (v === 'tafel') boardLimits();
      if (v === 'statistik') statMore();
    });
    A().render();
  });
})();
