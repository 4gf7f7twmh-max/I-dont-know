/* Erweiterungen 18: Monats- und Jahresrückblick, Eintrag für einen Kalendertag, Gewohnheiten umbenennen und pausieren,
   Schriftart und Zeilenbreite beim Schreiben, Versionen benennen und als neue Notiz, Mehrfachauswahl in den Papierkorb,
   als ZIP und als Word, Weg zwischen zwei Notizen, Vorschläge für Suchoperatoren, Ordnerreihenfolge,
   Wochentag-Uhrzeit-Raster, Lernverlauf, KI-Anbindung. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const wc = (t) => (String(t).match(/\S+/g) || []).length;
  const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

  // ---------- Monats- und Jahresrückblick ----------
  S.periodReview = (from, to, label) => {
    const es = S.idx.active.filter(e => e.created >= from && e.created < to && !S.AI.hidden(e));
    const words = es.reduce((a, e) => a + wc(S.textOf(e)), 0);
    const fc = new Map(); es.forEach(e => { const f = S.folderName(S.folderOf(e.id)); fc.set(f, (fc.get(f) || 0) + 1); });
    const tc = new Map(); es.forEach(e => { const t = S.idx.tags.get(e.id); if (t) [...t.manual, ...t.auto].forEach(w => tc.set(w, (tc.get(w) || 0) + 1)); });
    const days = new Map(); es.forEach(e => { const k = A().dayKey(e.created); days.set(k, (days.get(k) || 0) + 1); });
    const busiest = [...days].sort((a, b) => b[1] - a[1])[0];
    const longest = es.filter(e => !e.messages).sort((a, b) => wc(S.textOf(b)) - wc(S.textOf(a))).slice(0, 3);
    const done = []; S.idx.active.forEach(e => { if (e.messages || S.AI.hidden(e)) return; const touched = (e.created >= from && e.created < to) || e.versions.some(v => v.at >= from && v.at < to); if (!touched) return; S.current(e).split('\n').forEach(l => { const m = l.match(/^\s*[-*]\s+\[x\]\s+(.*)/i); if (m && !done.includes(m[1])) done.push(m[1]); }); });
    const ms = S.moods ? S.moods().filter(([k]) => { const t = Date.parse(k); return t >= from && t < to; }) : [];
    const chats = es.filter(e => e.messages).length;
    const byMonth = to - from > 40 * 864e5 ? MON.map((m, i) => [m, es.filter(e => new Date(e.created).getMonth() === i).length]) : null;
    const d = (t) => new Date(t).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
    const text = [`# ${label}`, `${es.length} neue Einträge (davon ${chats} Gespräche) mit zusammen ${words.toLocaleString('de-DE')} Wörtern, an ${days.size} Tagen.${busiest ? ` Am meisten an einem Tag: ${busiest[1]} am ${d(Date.parse(busiest[0] + 'T12:00'))}.` : ''}`,
      byMonth ? `\n## Monate\n${byMonth.map(([m, n]) => `- ${m}: ${n}`).join('\n')}` : '',
      `\n## Ordner\n${[...fc].sort((a, b) => b[1] - a[1]).map(([f, n]) => `- ${f}: ${n}`).join('\n') || '- keine'}`,
      `\n## Themen\n${[...tc].sort((a, b) => b[1] - a[1]).slice(0, 12).map(x => '#' + x[0]).join(' ') || 'keine'}`,
      `\n## Längste Einträge\n${longest.map(e => `- [[${S.titleOf(e)}]] (${wc(S.textOf(e))} Wörter)`).join('\n') || '- keine'}`,
      `\n## Erledigt\n${done.slice(0, 40).map(t => `- [x] ${t}`).join('\n') || '- nichts abgehakt'}`,
      ms.length ? `\n## Stimmung\nDurchschnitt ${(ms.reduce((a, x) => a + x[1], 0) / ms.length).toFixed(1).replace('.', ',')} an ${ms.length} Tagen.` : '',
      '\n## Gedanken\n'].filter(Boolean).join('\n');
    const e = S.makeEntry({ text, source: 'notiz' }); e.review = true; S.mutate(label, x => x.entries.push(e));
    return { e, n: es.length, words };
  };
  S.monthReview = (y, m) => { const now = new Date(); if (y == null) { y = now.getFullYear(); m = now.getMonth(); } return S.periodReview(new Date(y, m, 1).getTime(), new Date(y, m + 1, 1).getTime(), `Monatsrückblick ${MON[m]} ${y}`); };
  S.yearReview = (y) => { y = y || new Date().getFullYear(); return S.periodReview(new Date(y, 0, 1).getTime(), new Date(y + 1, 0, 1).getTime(), `Jahresrückblick ${y}`); };
  S.actions['month-review'] = () => { const t = $('#calTitle'), m = t && t.textContent.match(new RegExp(`(${MON.join('|')})\\s+(\\d{4})`)); const r = m ? S.monthReview(+m[2], MON.indexOf(m[1])) : S.monthReview(); S.UI.openEntry(r.e.id); };
  S.actions['year-review'] = () => { const t = $('#calTitle'), m = t && t.textContent.match(/(\d{4})/); const r = S.yearReview(m ? +m[1] : null); S.UI.openEntry(r.e.id); };

  // ---------- Eintrag für einen Kalendertag ----------
  S.actions['cal-new'] = (el, ds) => {
    const k = ds.k, t = new Date(k + 'T12:00').getTime(), label = new Date(t).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const e = S.makeEntry({ text: `# ${label}\n`, source: 'notiz', created: t }); S.mutate('Eintrag für ' + k, d => d.entries.push(e));
    A().ui.editId = e.id; A().ui.view = 'schreiben'; A().render(); setTimeout(() => { const w = $('#writer'); w.value = S.current(e) + '\n'; w.focus(); w.setSelectionRange(w.value.length, w.value.length); }, 30);
  };
  function calNew() { const day = $('#calDay h2.sub'); const k = $('#calGrid .cday.sel'); if (!day || !k || $('#calDay [data-act="cal-new"]')) return; day.insertAdjacentHTML('afterend', `<button class="link" data-act="cal-new" data-k="${k.dataset.k}">+ Eintrag für diesen Tag schreiben</button>`); }

  // ---------- Gewohnheiten umbenennen und pausieren ----------
  S.actions['habit-rename'] = (el, ds) => { const h = (S.db.habits || []).find(x => x.id === ds.h); if (!h) return; const v = prompt('Neuer Name:', h.name); if (!v || !v.trim() || v.trim() === h.name) return; S.mutate('Gewohnheit umbenannt', d => { d.habits.find(x => x.id === ds.h).name = v.trim(); }); };
  S.actions['habit-pause'] = (el, ds) => S.mutate('Gewohnheit ' + (((S.db.habits || []).find(x => x.id === ds.h) || {}).paused ? 'fortgesetzt' : 'pausiert'), d => { const h = d.habits.find(x => x.id === ds.h); if (h.paused) delete h.paused; else h.paused = Date.now(); });
  function habitExtra() {
    const box = $('#habits'); if (!box || box.querySelector('.hpaused')) return;
    let paused = null;
    box.querySelectorAll('[data-act="habit-del"][data-h]').forEach(b => {
      const id = b.dataset.h, h = (S.db.habits || []).find(x => x.id === id); if (!h) return;
      if (!b.parentNode.querySelector('[data-act="habit-rename"]')) b.insertAdjacentHTML('beforebegin', `<button class="link" data-act="habit-rename" data-h="${id}">umbenennen</button><button class="link" data-act="habit-pause" data-h="${id}">${h.paused ? 'fortsetzen' : 'pausieren'}</button>`);
      if (h.paused) { const card = b.closest('.habit'); if (!paused) { paused = document.createElement('details'); paused.className = 'hpaused'; paused.innerHTML = '<summary>Pausiert</summary>'; } card.classList.add('paused'); paused.appendChild(card); }
    });
    if (paused) { paused.querySelector('summary').textContent = `Pausiert (${paused.querySelectorAll('.habit').length})`; box.appendChild(paused); }
  }

  // ---------- Schriftart und Zeilenbreite ----------
  function applyWriter() { const w = $('#writer'); if (!w) return; const st = S.db.settings; w.classList.remove('wf-sans', 'wf-mono', 'ww-narrow', 'ww-wide'); if (st.writerFont && st.writerFont !== 'serif') w.classList.add('wf-' + st.writerFont); if (st.writerWidth && st.writerWidth !== 'normal') w.classList.add('ww-' + st.writerWidth); }

  // ---------- Versionen ----------
  S.actions['ver-label'] = (el, ds) => { const e = S.idx.byId.get(A().ui.openId), i = +ds.i; if (!e || !e.versions[i]) return; const v = prompt('Name dieser Version (leer entfernt ihn):', e.versions[i].label || ''); if (v === null) return; S.mutate('Version benannt', d => { const x = d.entries.find(y => y.id === e.id).versions[i]; if (v.trim()) x.label = v.trim(); else delete x.label; }); };
  S.actions['ver-copy'] = (el, ds) => { const e = S.idx.byId.get(A().ui.openId), i = +ds.i; if (!e) return; const text = i < 0 ? e.original : e.versions[i].text; const t = text.replace(/^\s*#\s*(.+)/, (m, x) => `# ${x.trim()} (Version ${i + 2})`); const n = S.makeEntry({ text: /^\s*#/.test(text) ? t : `# ${S.titleOf(e)} (Version ${i + 2})\n${text}`, source: 'notiz' }); S.mutate('Version als neue Notiz', d => d.entries.push(n)); S.UI.openEntry(n.id); };
  function versionExtra(e, box) {
    box.querySelectorAll('.versions li').forEach(li => {
      const b = li.querySelector('[data-ver]'); if (!b) return; const i = +b.dataset.ver, v = i >= 0 ? e.versions[i] : null;
      if (v && v.label) b.insertAdjacentHTML('afterend', ` <b class="vlabel">${A().esc(v.label)}</b>`);
      li.insertAdjacentHTML('beforeend', ` <span class="vacts">${i >= 0 ? `<button class="link" data-act="ver-label" data-i="${i}">benennen</button> ` : ''}<button class="link" data-act="ver-copy" data-i="${i}">als neue Notiz</button></span>`);
    });
  }

  // ---------- Mehrfachauswahl ----------
  const picked = () => [...(S.bulkSel || [])].map(id => S.idx.byId.get(id)).filter(Boolean);
  S.actions['bulk-trash'] = () => { const l = picked(); if (!l.length || !confirm(`${l.length} Einträge in den Papierkorb legen?`)) return; S.mutate(`${l.length} in den Papierkorb`, d => { const set = new Set(l.map(e => e.id)); d.entries.forEach(e => { if (set.has(e.id)) e.trashed = Date.now(); }); }); S.bulkSel.clear(); S.renderBulk(); };
  S.actions['bulk-zip'] = () => { const l = picked(); if (!l.length) return; const used = new Set(); const safe = (t) => t.replace(/[\\/:*?"<>|#^[\]]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Ohne Titel'; const files = l.map(e => { let n = safe(S.titleOf(e)) + '.md', i = 2; while (used.has(n)) n = `${safe(S.titleOf(e))} ${i++}.md`; used.add(n); return { name: n, text: S.textOf(e), date: e.created }; }); const a = document.createElement('a'); a.href = URL.createObjectURL(S.zip(files)); a.download = `sediment-auswahl-${A().dayKey(Date.now())}.zip`; a.click(); };
  S.actions['bulk-docx'] = () => { const l = picked().sort((a, b) => a.created - b.created); if (!l.length || !S.docxFiles) return; const text = `# Auswahl aus Sediment\n\n` + l.map(e => `## ${S.titleOf(e)}\n*${new Date(e.created).toLocaleDateString('de-DE')} · ${S.folderName(S.folderOf(e.id))}*\n\n${S.textOf(e).replace(/^\s*#[^\n]*\n?/, '').replace(/^(#{1,4})\s/gm, (m, h) => '#'.repeat(Math.min(6, h.length + 2)) + ' ')}`).join('\n\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([S.zip(S.docxFiles('Auswahl aus Sediment', text, Date.now()))], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })); a.download = `sediment-auswahl-${A().dayKey(Date.now())}.docx`; a.click(); };

  // ---------- Weg zwischen zwei Notizen ----------
  /** Kürzester Weg über Verweise und Ähnlichkeit (Breitensuche). */
  S.pathBetween = (a, b, maxDepth = 6) => {
    if (a === b) return [a];
    const nb = (id) => { const s = new Set((S.idx.related.get(id) || []).map(r => r.id)); (S.idx.backlinks.get(id) || []).forEach(x => s.add(typeof x === 'string' ? x : x.id)); return s; };
    const prev = new Map([[a, null]]); let frontier = [a];
    for (let d = 0; d < maxDepth && frontier.length; d++) {
      const next = [];
      for (const id of frontier) for (const n of nb(id)) { if (prev.has(n)) continue; const ne = S.idx.byId.get(n); if (n !== b && ne && ne.review) continue; prev.set(n, id); if (n === b) { const path = [b]; let c = id; while (c) { path.unshift(c); c = prev.get(c); } return path; } next.push(n); }
      frontier = next;
    }
    return null;
  };
  const edgeKind = (x, y) => { const r = (S.idx.related.get(x) || []).find(z => z.id === y) || (S.idx.related.get(y) || []).find(z => z.id === x); return r && r.explicit ? 'Verweis' : r ? `ähnlich ${Math.round(r.s * 100)} %` : 'Rückverweis'; };
  S.actions['path-run'] = () => {
    const a = A().ui.openId, t = $('#pathIn').value.trim().toLowerCase(), out = $('#pathOut'); const bid = S.idx.byTitle.get(t);
    if (!bid) { out.innerHTML = '<p class="muted">Keinen Eintrag mit diesem Titel gefunden.</p>'; return; }
    const p = S.pathBetween(a, bid), { esc } = A();
    out.innerHTML = p ? `<ol class="pathl">${p.map((id, i) => `<li><a class="rel" data-id="${id}">${esc(S.titleOf(S.idx.byId.get(id)))}</a>${i < p.length - 1 ? `<small class="muted"> ${edgeKind(id, p[i + 1])}</small>` : ''}</li>`).join('')}</ol><p class="muted">${p.length - 1} ${p.length === 2 ? 'Schritt' : 'Schritte'}</p>` : '<p class="muted">Kein Weg über höchstens sechs Schritte. Die beiden Einträge hängen nicht zusammen.</p>';
  };
  function pathBox(e, box) {
    const der = box.querySelector('.derived'); if (!der) return;
    der.insertAdjacentHTML('beforebegin', `<details class="pathbox"><summary>Weg zu einem anderen Eintrag</summary><div class="row"><input id="pathIn" class="field" list="pathTitles" placeholder="Titel eingeben"><button data-act="path-run">Weg suchen</button></div><datalist id="pathTitles"></datalist><div id="pathOut"></div></details>`);
    box.querySelector('.pathbox').addEventListener('toggle', (ev) => { const dl = $('#pathTitles'); if (ev.target.open && !dl.children.length) dl.innerHTML = S.visible().filter(x => x.id !== e.id).slice(0, 800).map(x => `<option value="${A().esc(S.titleOf(x))}">`).join(''); }, { once: true });
    const inp = box.querySelector('#pathIn'); inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') S.actions['path-run'](); });
  }

  // ---------- Vorschläge für Suchoperatoren ----------
  const OPS = [['ordner:', 'Ordnername'], ['quelle:', 'chatgpt, claude, notiz …'], ['tag:', 'Schlagwort'], ['titel:', 'im Titel'], ['vor:', '2026-05'], ['nach:', '2026'], ['am:', '2026-04-12'], ['wörter:', '>300'], ['farbe:', 'rot, blau …'], ['re:', 'regulärer Ausdruck'],
    ...['chat', 'notiz', 'datei', 'angeheftet', 'bearbeitet', 'eingang', 'verknuepft', 'isoliert', 'privat', 'wiedervorlage', 'archiviert', 'markiert', 'später'].map(v => ['ist:' + v, '']),
    ...['version', 'link', 'frage', 'aufgabe', 'verweis', 'code', 'schlagwort', 'bild', 'tabelle', 'ziel', 'email', 'telefon', 'ort', 'geburtstag'].map(v => ['hat:' + v, ''])];
  S.opSuggest = (q) => { const m = String(q).match(/(?:^|\s)(-?)([a-zäöü]{1,12}:?[a-zäöü]*)$/i); if (!m || m[2].length < 2) return []; const w = m[2].toLowerCase(); return OPS.filter(([o]) => o.startsWith(w) && o !== w).slice(0, 8); };
  function opBox() {
    const inp = $('#noteSearch'); if (!inp || $('#opSug')) return;
    inp.insertAdjacentHTML('afterend', '<div id="opSug" class="opsug" hidden></div>');
    const box = $('#opSug');
    const show = () => { const s = S.opSuggest(inp.value.slice(0, inp.selectionStart)); box.hidden = !s.length; box.innerHTML = s.map(([o, h], i) => `<button type="button" data-op="${o}" class="${i ? '' : 'on'}"><code>${o}</code>${h ? ` <small>${h}</small>` : ''}</button>`).join(''); };
    const take = (o) => { const pos = inp.selectionStart, before = inp.value.slice(0, pos).replace(/(-?)([a-zäöü]{1,12}:?[a-zäöü]*)$/i, (m, neg) => neg + o), after = inp.value.slice(pos); inp.value = before + (o.endsWith(':') ? '' : ' ') + after.replace(/^\s+/, ''); const np = before.length + (o.endsWith(':') ? 0 : 1); inp.setSelectionRange(np, np); inp.focus(); inp.dispatchEvent(new Event('input')); show(); };
    inp.addEventListener('input', show); inp.addEventListener('blur', () => setTimeout(() => { box.hidden = true; }, 150));
    inp.addEventListener('keydown', (ev) => { if (box.hidden) return; const bs = [...box.querySelectorAll('button')], i = bs.findIndex(b => b.classList.contains('on'));
      if (ev.key === 'Tab' || (ev.key === 'Enter' && bs.length && inp.value.match(/[a-zäöü]$/i))) { if (!bs.length) return; ev.preventDefault(); take(bs[Math.max(0, i)].dataset.op); }
      else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); const j = (i + (ev.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length; bs.forEach((b, k) => b.classList.toggle('on', k === j)); }
      else if (ev.key === 'Escape') box.hidden = true; });
    box.addEventListener('mousedown', (ev) => { const b = ev.target.closest('[data-op]'); if (b) { ev.preventDefault(); take(b.dataset.op); } });
  }

  // ---------- Ordnerreihenfolge ----------
  function sortFolders() {
    const list = $('#folderList'); if (!list) return; const mode = S.db.settings.folderSort || 'standard';
    const sel = $('#folderSort'); if (sel) sel.value = mode; if (mode === 'standard') return;
    const vis = S.visible(), last = new Map(), cnt = new Map(); vis.forEach(e => { const f = S.folderOf(e.id); cnt.set(f, (cnt.get(f) || 0) + 1); last.set(f, Math.max(last.get(f) || 0, e.created)); });
    const bs = [...list.querySelectorAll('[data-folder]')].filter(b => b.dataset.folder !== 'inbox'), inbox = list.querySelector('[data-folder="inbox"]');
    const name = (b) => b.querySelector('span').textContent;
    bs.sort((a, b) => mode === 'name' ? name(a).localeCompare(name(b), 'de') : mode === 'groesse' ? (cnt.get(b.dataset.folder) || 0) - (cnt.get(a.dataset.folder) || 0) : (last.get(b.dataset.folder) || 0) - (last.get(a.dataset.folder) || 0)).forEach(b => list.appendChild(b));
    if (inbox) list.appendChild(inbox);
  }

  // ---------- Statistik: Wochentag und Uhrzeit, Lernverlauf ----------
  function statReview() {
    const out = $('#statOut'); if (!out || $('#whHeat')) return;
    const g = Array.from({ length: 7 }, () => new Array(24).fill(0)); S.visible().forEach(e => { const d = new Date(e.created); g[(d.getDay() + 6) % 7][d.getHours()]++; });
    const max = Math.max(1, ...g.flat()), WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
    let h = `<h2 class="sub" id="whHeat">Wann du schreibst</h2><div class="whheat"><span></span>${Array.from({ length: 24 }, (_, i) => `<small>${i % 3 === 0 ? i : ''}</small>`).join('')}${g.map((r, i) => `<b>${WD[i]}</b>${r.map((n, j) => `<i style="--a:${n ? (0.15 + 0.85 * n / max).toFixed(2) : 0}" title="${WD[i]} ${j} Uhr: ${n}"></i>`).join('')}`).join('')}</div>`;
    const lg = S.db.cardLog || {}, days = Array.from({ length: 30 }, (_, i) => A().dayKey(Date.now() - (29 - i) * 864e5));
    if (days.some(d => lg[d])) { const mx = Math.max(1, ...days.map(d => (lg[d] || {}).n || 0)), tot = days.reduce((a, d) => [a[0] + ((lg[d] || {}).n || 0), a[1] + ((lg[d] || {}).ok || 0)], [0, 0]); h += `<h2 class="sub">Lernkarten, letzte 30 Tage</h2><div class="fbars">${days.map(d => { const x = lg[d] || { n: 0, ok: 0 }; return `<div title="${d}: ${x.n} Wiederholungen, ${x.ok} gewusst"><i style="height:${Math.round(x.n / mx * 100)}%"></i><small>${+d.slice(8) % 5 === 0 ? +d.slice(8) : ''}</small></div>`; }).join('')}</div><p class="muted">${tot[0]} Wiederholungen, ${tot[0] ? Math.round(tot[1] / tot[0] * 100) : 0} % gewusst</p>`; }
    out.insertAdjacentHTML('beforeend', h);
  }

  // ---------- KI ----------
  const R = S.AI.run;
  R.rueckblick = (a) => { const r = a.zeitraum === 'jahr' ? S.yearReview(+a.jahr || null) : S.monthReview(a.jahr ? +a.jahr : null, a.monat ? +a.monat - 1 : null); return { ok: true, id: r.e.id, titel: S.titleOf(r.e), eintraege: r.n, woerter: r.words }; };
  R.weg = (a) => { const find = (x) => S.idx.byId.get(x) ? x : S.idx.byTitle.get(String(x || '').toLowerCase()); const x = find(a.von), y = find(a.zu); if (!x || !y) return { fehler: 'von und zu als id oder Titel angeben' }; const p = S.pathBetween(x, y); return p ? { schritte: p.length - 1, weg: p.map((id, i) => ({ titel: S.titleOf(S.idx.byId.get(id)), id, verbindung: i < p.length - 1 ? edgeKind(id, p[i + 1]) : null })) } : { schritte: null, hinweis: 'Kein Weg über höchstens sechs Schritte.' }; };
  S.AI.localExtra.push((t, low, ctx) => {
    if (/^(monatsrückblick|rückblick auf den monat)$/.test(low)) { const r = R.rueckblick({}); S.UI.openEntry(r.id); return `${r.titel}: ${r.eintraege} Einträge, ${r.woerter.toLocaleString('de-DE')} Wörter. Die Notiz ist offen.`; }
    if (/^(jahresrückblick|rückblick auf das jahr)$/.test(low)) { const r = R.rueckblick({ zeitraum: 'jahr' }); S.UI.openEntry(r.id); return `${r.titel}: ${r.eintraege} Einträge, ${r.woerter.toLocaleString('de-DE')} Wörter. Die Notiz ist offen.`; }
    const m = t.match(/^wie hängt (.+?) mit (.+?) zusammen\??$/i);
    if (m) { const r = R.weg({ von: m[1].replace(/^[„"]|[“"]$/g, ''), zu: m[2].replace(/^[„"]|[“"]$/g, '') }); if (r.fehler) return 'Ich finde nicht beide Einträge. Nenn die Titel genau.'; return r.weg ? r.weg.map(x => '„' + x.titel + '“' + (x.verbindung ? ` (${x.verbindung})` : '')).join(' → ') : r.hinweis; }
    return null;
  });

  // ---------- Einbau ----------
  S.hooks.entryPanel.push((e, box) => { versionExtra(e, box); pathBox(e, box); });
  S.hooks.sidebar.push(() => setTimeout(sortFolders, 0));
  ['cal-day', 'cal-prev', 'cal-next', 'cal-today', 'cal-mode'].forEach(k => { const f = S.actions[k]; if (f) S.actions[k] = (...a) => { const r = f(...a); calNew(); return r; }; });
  S.hooks.ready.push(() => {
    const wr = $('[data-act="week-review"]'); if (wr) wr.insertAdjacentHTML('afterend', '<button data-act="month-review">Monatsrückblick</button><button data-act="year-review">Jahresrückblick</button>');
    const wt = $('#wTools'), msg = $('#lineMsg'), sel = `<select id="writerFont" class="seg-btn" title="Schriftart"><option value="serif">Serifen</option><option value="sans">Ohne Serifen</option><option value="mono">Schreibmaschine</option></select><select id="writerWidth" class="seg-btn" title="Zeilenbreite"><option value="narrow">Schmal</option><option value="normal">Normal</option><option value="wide">Breit</option></select>`;
    if (msg) msg.insertAdjacentHTML('beforebegin', sel); else if (wt) wt.insertAdjacentHTML('beforeend', sel);
    const wf = $('#writerFont'), ww = $('#writerWidth'); wf.value = S.db.settings.writerFont || 'serif'; ww.value = S.db.settings.writerWidth || 'normal';
    wf.addEventListener('change', () => { S.setSetting('writerFont', wf.value); applyWriter(); }); ww.addEventListener('change', () => { S.setSetting('writerWidth', ww.value); applyWriter(); });
    applyWriter(); opBox();
    const fh = $('.fhead'); if (fh) { fh.insertAdjacentHTML('beforeend', '<select id="folderSort" title="Reihenfolge der Ordner"><option value="standard">Standard</option><option value="name">A bis Z</option><option value="groesse">Größe</option><option value="aktiv">Zuletzt aktiv</option></select>'); $('#folderSort').addEventListener('change', (ev) => { S.setSetting('folderSort', ev.target.value); A().render(); }); }
    S.hooks.afterRender.push(() => { const v = A().ui.view; sortFolders(); if (v === 'kalender') { calNew(); habitExtra(); } if (v === 'statistik') statReview(); if (v === 'schreiben') applyWriter(); });
    A().render();
  });
})();
