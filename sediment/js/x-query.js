/* Erweiterungen 1: Suchoperatoren, gespeicherte Suchen, Anheften, eigene Schlagwörter,
   Befehlspalette, Tastenkürzel, Direktlinks. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const day = (s) => { const t = Date.parse(s); return isNaN(t) ? null : t; };
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  // ---------- Suchoperatoren ----------
  /** Zerlegt „ordner:geige vor:2026-05 #tag freier text“ in Text und Prüffunktion. */
  S.parseQuery = (q) => {
    const tests = [];
    const text = String(q || '').replace(/(-?)([a-zäöüß-]+):("[^"]*"|\S+)|(^|\s)(-?)#([\wäöüß-]+)/gi, (m, neg, key, val, pre, neg2, tag) => {
      let t = null;
      if (tag) { const tg = tag.toLowerCase(); t = (e) => { const x = S.idx.tags.get(e.id); return !!x && (x.manual.includes(tg) || x.auto.includes(tg)); }; neg = neg2; }
      else {
        const v = val.replace(/^"|"$/g, ''), lv = norm(v);
        switch (key.toLowerCase()) {
          case 'ordner': t = (e) => norm(S.folderName(S.folderOf(e.id))).includes(lv); break;
          case 'quelle': t = (e) => norm(S.SOURCES[e.source]).includes(lv) || e.source === lv; break;
          case 'bereich': t = (e) => norm(S.spaceName(S.spaceOf(e.id))).includes(lv); break;
          case 'tag': t = (e) => { const x = S.idx.tags.get(e.id); return !!x && (x.manual.includes(lv) || x.auto.includes(lv)); }; break;
          case 'titel': t = (e) => norm(S.titleOf(e)).includes(lv); break;
          case 'vor': { const d = day(v.length === 7 ? v + '-01' : v.length === 4 ? v + '-01-01' : v); t = (e) => d != null && e.created < d; break; }
          case 'nach': case 'seit': { const d = day(v.length === 7 ? v + '-01' : v.length === 4 ? v + '-01-01' : v); t = (e) => d != null && e.created >= d; break; }
          case 'am': case 'datum': t = (e) => A().dayKey(e.created).startsWith(v); break;
          case 'wörter': case 'woerter': { const m2 = v.match(/^([<>]=?)?(\d+)$/); if (m2) { const n = +m2[2], op = m2[1] || '>='; t = (e) => { const w = S.textOf(e).split(/\s+/).length; return op === '>' ? w > n : op === '<' ? w < n : op === '<=' ? w <= n : w >= n; }; } break; }
          case 'farbe': t = (e) => !!(S.colorOf && S.colorOf(e.id) === lv); break;
          case 'ist':
            t = ({
              chat: (e) => !!e.messages, gespraech: (e) => !!e.messages, notiz: (e) => e.source === 'notiz', datei: (e) => e.source === 'datei',
              angeheftet: (e) => isPinned(e.id), privat: (e) => S.isPrivate && S.isPrivate(e.id), wiedervorlage: (e) => !!(S.reviewOf && S.reviewOf(e.id)), bearbeitet: (e) => e.versions.length > 0, eingang: (e) => S.folderOf(e.id) === 'inbox',
              archiviert: (e) => !!(S.isArchived && S.isArchived(e.id)), markiert: (e) => !!(S.colorOf && S.colorOf(e.id)),
              verknuepft: (e) => (S.idx.related.get(e.id) || []).length > 0, isoliert: (e) => !(S.idx.related.get(e.id) || []).length,
            })[lv] || null; break;
          case 'hat':
            t = ({
              version: (e) => e.versions.length > 0, link: (e) => /https?:\/\//.test(S.textOf(e)), frage: (e) => /\?(\s|$)/.test(S.textOf(e)),
              aufgabe: (e) => /(- \[ \]|todo|offen:)/i.test(S.textOf(e)), verweis: (e) => /\[\[[^\]]+\]\]/.test(S.textOf(e)), code: (e) => /```/.test(S.textOf(e)),
              schlagwort: (e) => (S.idx.tags.get(e.id) || { manual: [] }).manual.length > 0,
            })[lv] || null; break;
          default: return m;
        }
      }
      if (t) tests.push(neg ? (e) => !t(e) : t);
      return pre || ' ';
    }).replace(/\s+/g, ' ').trim();
    return { text, test: tests.length ? (e) => tests.every(f => f(e)) : null };
  };

  // ---------- Anheften ----------
  const pins = () => S.db.pins || [];
  const isPinned = (id) => pins().includes(id);
  S.isPinned = isPinned;
  S.togglePin = (id) => S.mutate(isPinned(id) ? 'Gelöst' : 'Angeheftet', d => {
    d.pins = d.pins || [];
    d.pins = d.pins.includes(id) ? d.pins.filter(x => x !== id) : [id, ...d.pins];
  });
  S.hooks.cardBadge.push((e) => isPinned(e.id) ? '<span class="pin" title="Angeheftet">◆</span>' : '');

  // ---------- Seitenleiste: Angeheftet, gespeicherte Suchen ----------
  S.hooks.sidebar.push(() => {
    const box = $('#sideExtra'); if (!box) return;
    const esc = A().esc;
    const pinned = pins().map(id => S.idx.byId.get(id)).filter(e => e && S.isActive(e)).slice(0, 8);
    const saved = S.db.saved || [];
    box.innerHTML = (pinned.length ? `<div class="fhead"><span>Angeheftet</span><b>${pinned.length}</b></div>` +
      pinned.map(e => `<button class="folder" data-id="${e.id}"><i class="pinmark">◆</i><span>${esc(S.titleOf(e))}</span><b></b></button>`).join('') : '') +
      (saved.length ? `<div class="fhead"><span>Gespeicherte Suchen</span><b>${saved.length}</b></div>` +
      saved.map(q => `<button class="folder" data-act="saved-run" data-q="${esc(q.query)}"><i class="savedmark">⌕</i><span>${esc(q.name)}</span><b><span class="x" data-act="saved-del" data-sid="${q.id}" title="Löschen">×</span></b></button>`).join('') : '');
  });
  S.actions['saved-run'] = (el, ds, ev) => {
    if (ev.target.closest('[data-act="saved-del"]')) return S.actions['saved-del'](ev.target, ev.target.dataset);
    A().ui.noteQuery = ds.q; $('#noteSearch').value = ds.q; A().ui.view = 'notizen'; A().render();
  };
  S.actions['saved-del'] = (el, ds) => S.mutate('Suche gelöscht', d => { d.saved = (d.saved || []).filter(x => x.id !== ds.sid); });
  S.actions['save-search'] = () => {
    const q = A().ui.noteQuery.trim();
    if (!q) { $('#noteMeta').textContent = 'Erst etwas ins Filterfeld schreiben.'; return; }
    const name = q.length > 28 ? q.slice(0, 27) + '…' : q;
    S.mutate('Suche gespeichert', d => { d.saved = d.saved || []; d.saved.push({ id: S.uid('q'), name, query: q }); });
  };

  // ---------- Eintrag: Anheften, eigene Schlagwörter, Kopieren, Direktlink ----------
  S.hooks.entryPanel.push((e, box) => {
    const esc = A().esc, d = S.db.derived[e.id] || {}, own = d.userTags || [];
    const actions = box.querySelector('.eactions');
    if (actions) actions.insertAdjacentHTML('beforeend', `
      <button data-act="pin">${isPinned(e.id) ? 'Lösen' : 'Anheften'}</button>
      <button data-act="copy-entry">Als Markdown kopieren</button>
      <button data-act="copy-link">Direktlink</button>`);
    const der = box.querySelector('.derived');
    if (der) der.insertAdjacentHTML('beforeend', `
      <div class="usertags"><span class="lbl">Eigene Schlagwörter</span>
        ${own.map(t => `<span class="tag utag">#${esc(t)} <button class="x" data-act="utag-del" data-t="${esc(t)}" aria-label="Entfernen">×</button></span>`).join('')}
        <input id="utagIn" placeholder="+ Schlagwort" aria-label="Schlagwort hinzufügen"></div>`);
    const inp = box.querySelector('#utagIn');
    if (inp) inp.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter') return;
      const t = inp.value.trim().replace(/^#/, '').toLowerCase().replace(/\s+/g, '-');
      if (!t) return;
      S.mutate('Schlagwort: ' + t, db => { const x = db.derived[e.id] = db.derived[e.id] || {}; x.userTags = [...new Set([...(x.userTags || []), t])]; });
    });
  });
  S.actions['pin'] = () => S.togglePin(A().ui.openId);
  S.actions['utag-del'] = (el, ds) => S.mutate('Schlagwort entfernt', db => { const x = db.derived[A().ui.openId]; if (x) x.userTags = (x.userTags || []).filter(t => t !== ds.t); });
  S.actions['copy-entry'] = async (el) => {
    const e = S.idx.byId.get(A().ui.openId);
    const t = S.idx.tags.get(e.id) || { manual: [], auto: [] };
    const md = `---\ntitel: ${S.titleOf(e)}\ndatum: ${new Date(e.created).toISOString()}\nordner: ${S.folderName(S.folderOf(e.id))}\nschlagwoerter: [${[...t.manual, ...t.auto].join(', ')}]\n---\n${S.textOf(e)}\n`;
    try { await navigator.clipboard.writeText(md); el.textContent = 'Kopiert'; } catch (_) { el.textContent = 'Nicht erlaubt'; }
  };
  S.actions['copy-link'] = async (el) => {
    const url = location.href.split('#')[0] + '#e-' + A().ui.openId;
    try { await navigator.clipboard.writeText(url); el.textContent = 'Link kopiert'; } catch (_) { el.textContent = url; }
  };
  const openFromHash = () => { const m = location.hash.match(/^#e-(\S+)/); if (m && S.idx.byId.get(m[1])) S.UI.openEntry(m[1]); };
  window.addEventListener('hashchange', openFromHash);
  S.hooks.ready.push(openFromHash);

  // ---------- Befehlspalette ----------
  const VIEWS = [['kern', 'Kern'], ['netz', 'Netz'], ['notizen', 'Notizen'], ['schreiben', 'Schreiben'], ['zeitachse', 'Zeitachse'], ['tabellen', 'Tabellen'], ['akten', 'Lebende Akten'], ['aufgaben', 'Aufgaben'], ['tafel', 'Tafel'], ['lernen', 'Lernkarten'], ['kalender', 'Kalender'], ['funde', 'Fundstücke'], ['statistik', 'Statistik'], ['hinzufügen', 'Hinzufügen'], ['mehr', 'Mehr']];
  function commands() {
    const go = (v) => () => { A().ui.view = v; A().render(); };
    const list = VIEWS.map(([v, l]) => ({ label: 'Gehe zu: ' + l, run: go(v), kind: 'Ansicht' }));
    const actions = [
      ['Neue Notiz', () => { A().ui.editId = null; A().ui.view = 'schreiben'; A().render(); setTimeout(() => $('#writer').focus(), 30); }, 'n'],
      ['Tagesnotiz von heute', () => S.actions['daily'] && S.actions['daily'](), 'd'],
      ['Wochenrückblick anlegen', () => S.actions['week-review']()],
      ['Als HTML-Seite exportieren', () => S.actions['html-export']()],
      ['Zufälliger Eintrag', () => S.actions['random'] && S.actions['random'](), 'r'],
      ['Hervorhebung und Zeitraum aufheben', () => S.UI.clearView(), 'Esc'],
      ['Rückgängig', () => S.undo(), 'Strg Z'],
      ['Ordner neu bilden', () => S.AI.exec('ordner_bilden', {})],
      ['Akten aktualisieren', () => S.refreshLivingFiles()],
      ['Thema wechseln (hell/dunkel)', () => { S.setSetting('theme', S.db.settings.theme === 'light' ? 'dark' : 'light'); A().applyTheme(); A().render(); }],
      ['Beispieldaten laden', () => { S.loadDemo(); A().ui.view = 'kern'; A().render(); }],
      ['Sicherung herunterladen', () => document.querySelector('[data-act="export-json"]').click()],
      ['Fingerabdruck erstellen', () => document.querySelector('[data-act="stamp"]').click()],
      ['Heute vor einem Jahr', () => S.actions['onthisday'] && S.actions['onthisday']()],
      ['Duplikate suchen', () => { A().ui.view = 'mehr'; A().render(); S.actions['find-dupes'] && S.actions['find-dupes'](); }],
      ['Kern als Bild speichern', () => S.actions['kern-png'] && S.actions['kern-png']()],
      ['Tastenkürzel anzeigen', () => toggleHelp(true), '?'],
    ].map(([label, run, keys]) => ({ label, run, keys, kind: 'Befehl' }));
    const folders = S.db.folders.map(f => ({ label: 'Ordner: ' + f.name, run: () => { A().ui.folder = f.id; A().ui.view = 'notizen'; A().render(); }, kind: 'Ordner' }));
    const saved = (S.db.saved || []).map(q => ({ label: 'Suche: ' + q.name, run: () => S.actions['saved-run'](null, { q: q.query }, { target: document.body }), kind: 'Suche' }));
    return [...list, ...actions, ...folders, ...saved];
  }
  const fuzzy = (q, s) => {
    q = norm(q); s = norm(s);
    if (s.includes(q)) return 100 - s.indexOf(q);
    let i = 0, score = 0;
    for (const ch of s) { if (ch === q[i]) { i++; score++; } if (i === q.length) break; }
    return i === q.length ? score : -1;
  };
  let pal = { items: [], sel: 0 };
  function openPalette(initial = '') {
    const box = $('#palette'); box.hidden = false;
    const inp = $('#palIn'); inp.value = initial; inp.focus(); renderPalette();
  }
  function closePalette() { $('#palette').hidden = true; }
  function renderPalette() {
    const q = $('#palIn').value.trim(), esc = A().esc;
    let items = [];
    if (q.startsWith('?')) items = [{ label: 'Deine KI fragen: ' + q.slice(1).trim(), run: () => A().sendAI(q.slice(1)), kind: 'KI' }];
    else {
      const onlyCmd = q.startsWith('>'), qq = onlyCmd ? q.slice(1).trim() : q;
      const cmds = commands().map(c => ({ ...c, s: qq ? fuzzy(qq, c.label) : 1 })).filter(c => c.s >= 0).sort((a, b) => b.s - a.s);
      items = cmds.slice(0, qq ? 6 : 9);
      if (!qq && S.recentSearches) items = [...S.recentSearches().slice(0, 5).map(r => ({ label: r, kind: 'Zuletzt', run: () => { A().ui.noteQuery = r; $('#noteSearch').value = r; A().ui.view = 'notizen'; A().render(); } })), ...items];
      if (!onlyCmd && qq) {
        const pq = S.parseQuery(qq);
        let hits = pq.text ? S.AI.search({ anfrage: pq.text, max: 40 }) : S.visible().slice().sort((a, b) => b.created - a.created);
        if (pq.test) hits = hits.filter(pq.test);
        items = [...hits.slice(0, 8).map(e => ({ label: S.titleOf(e), sub: `${S.folderName(S.folderOf(e.id))} · ${A().fmtDate(e.created)}`, run: () => S.UI.openEntry(e.id), kind: 'Eintrag' })), ...items];
        items.push({ label: 'Deine KI fragen: ' + qq, run: () => A().sendAI(qq), kind: 'KI' });
      }
    }
    pal = { items, sel: 0 };
    $('#palList').innerHTML = items.map((it, i) => `<button class="palitem ${i === 0 ? 'on' : ''}" data-pi="${i}"><span class="k">${esc(it.kind)}</span><span class="l">${esc(it.label)}${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</span>${it.keys ? `<kbd>${esc(it.keys)}</kbd>` : ''}</button>`).join('') || '<div class="empty">Nichts gefunden.</div>';
  }
  function runPal(i) { const it = pal.items[i]; if (!it) return; const q = $('#palIn').value.trim(); if (q && !q.startsWith('>') && S.rememberSearch) S.rememberSearch(q.replace(/^\?/, '')); closePalette(); it.run(); }
  S.hooks.ready.push(() => {
    const inp = $('#palIn');
    inp.addEventListener('input', renderPalette);
    inp.addEventListener('keydown', (ev) => {
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        pal.sel = (pal.sel + (ev.key === 'ArrowDown' ? 1 : -1) + pal.items.length) % Math.max(1, pal.items.length);
        document.querySelectorAll('.palitem').forEach((b, i) => b.classList.toggle('on', i === pal.sel));
        const on = document.querySelector('.palitem.on'); if (on) on.scrollIntoView({ block: 'nearest' });
      } else if (ev.key === 'Enter') { ev.preventDefault(); runPal(pal.sel); }
      else if (ev.key === 'Escape') closePalette();
    });
    $('#palList').addEventListener('click', (ev) => { const b = ev.target.closest('[data-pi]'); if (b) runPal(+b.dataset.pi); });
    $('#palette').addEventListener('click', (ev) => { if (ev.target.id === 'palette') closePalette(); });
    const side = $('#sideAsk');
    side.addEventListener('focus', () => { side.blur(); openPalette(side.value); side.value = ''; });
  });

  // ---------- Tastenkürzel ----------
  function toggleHelp(on) { $('#help').hidden = !on; }
  S.actions['help'] = () => toggleHelp(true);
  S.actions['help-close'] = () => toggleHelp(false);
  let gPending = false, gTimer = null;
  const GO = { w: 'netz', k: 'kern', n: 'notizen', s: 'schreiben', z: 'zeitachse', t: 'tabellen', a: 'akten', u: 'aufgaben', f: 'funde', x: 'statistik', h: 'hinzufügen', m: 'mehr', b: 'tafel', l: 'lernen', c: 'kalender' };
  document.addEventListener('keydown', (ev) => {
    if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); ev.stopImmediatePropagation(); openPalette(); return; }
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
    if (ev.key === 'Escape') { closePalette(); toggleHelp(false); return; }
    if (typing || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    if (gPending) {
      gPending = false; clearTimeout(gTimer);
      if (GO[ev.key]) { ev.preventDefault(); A().ui.view = GO[ev.key]; A().render(); }
      return;
    }
    const ui = A().ui;
    switch (ev.key) {
      case 'g': gPending = true; gTimer = setTimeout(() => { gPending = false; }, 900); break;
      case 'n': ev.preventDefault(); ui.editId = null; ui.view = 'schreiben'; A().render(); setTimeout(() => $('#writer').focus(), 20); break;
      case '/': ev.preventDefault(); ui.view = 'notizen'; A().render(); $('#noteSearch').focus(); break;
      case '?': toggleHelp(true); break;
      case 'r': S.actions['random'] && S.actions['random'](); break;
      case 'd': S.actions['daily'] && S.actions['daily'](); break;
      case 'p': if (ui.openId) S.togglePin(ui.openId); break;
      case 'e': if (ui.openId && !S.idx.byId.get(ui.openId).messages) { ui.editId = ui.openId; ui.view = 'schreiben'; A().render(); } break;
      case 'j': case 'k': case 'ArrowDown': case 'ArrowUp': {
        if (ev.key.startsWith('Arrow') && ui.view === 'kern') return;
        const cards = [...document.querySelectorAll('.view.on .card[data-id]')];
        if (!cards.length) return;
        ev.preventDefault();
        let i = cards.findIndex(c => c.dataset.id === ui.openId);
        i = (ev.key === 'j' || ev.key === 'ArrowDown') ? Math.min(cards.length - 1, i + 1) : Math.max(0, i - 1);
        S.UI.openEntry(cards[i].dataset.id);
        document.querySelectorAll('.card.sel').forEach(c => c.classList.remove('sel'));
        cards[i].classList.add('sel'); cards[i].scrollIntoView({ block: 'nearest' });
        break;
      }
    }
  }, true);
  S.openPalette = openPalette;
})();
