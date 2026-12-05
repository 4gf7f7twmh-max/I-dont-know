/* Erweiterungen 9: Kalender, Suchen und Ersetzen über alle Notizen, HTML- und Ordner-Export, Wochenrückblick,
   anklickbare Gliederung, weitere KI-Werkzeuge und lokale Befehle. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

  // ---------- Kalender ----------
  const C = { y: new Date().getFullYear(), m: new Date().getMonth(), day: null };
  function marks() {
    const dk = A().dayKey, by = new Map(), add = (k, f) => { if (!by.has(k)) by.set(k, { n: 0, due: 0, rev: 0, ids: [] }); f(by.get(k)); };
    A().shown().forEach(e => {
      add(dk(e.created), x => { x.n++; x.ids.push(e.id); });
      if (!e.messages) S.current(e).split('\n').forEach(l => { if (/^\s*[-*]\s+\[ \]/.test(l) && S.dueOf) { const t = S.dueOf(l, e.created); if (t) add(dk(t), x => x.due++); } });
      const r = (S.db.derived[e.id] || {}).review; if (r) add(dk(r), x => x.rev++);
    });
    (S.calHooks || []).forEach(f => f(add));
    return by;
  }
  function viewWoche(by) {
    const { esc, dayKey } = A(), base = new Date(C.wk || Date.now()); base.setHours(12, 0, 0, 0); base.setDate(base.getDate() - (base.getDay() + 6) % 7);
    const days = Array.from({ length: 7 }, (_, i) => new Date(base.getTime() + i * 864e5)), today = dayKey(Date.now());
    $('#calTitle').textContent = `Woche ${S.fillVars ? S.fillVars('{kw}', days[3]) : ''}, ${days[0].toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })} bis ${days[6].toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' })}`;
    $('#calGrid').innerHTML = days.map(d => { const k = dayKey(d.getTime()), x = by.get(k) || { ids: [], due: 0, rev: 0 };
      return `<div class="wcol${k === today ? ' ctoday' : ''}"><header>${d.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric' })}${x.due ? ` <i class="due" title="${x.due} fällige Aufgaben"></i>` : ''}${x.rev ? ' <i class="rev"></i>' : ''}</header>${x.ids.map(id => { const e = S.idx.byId.get(id); return `<button class="witem" data-id="${id}"><small>${new Date(e.created).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</small> ${esc(S.titleOf(e))}</button>`; }).join('') || '<span class="muted">nichts</span>'}</div>`; }).join('');
    $('#calGrid').classList.add('week'); $('#calDay').innerHTML = '';
  }
  function viewKalender() {
    const { esc, dayKey, card } = A(), by = marks();
    document.querySelectorAll('[data-act="cal-mode"]').forEach(b => b.classList.toggle('on', b.dataset.m === (C.mode || 'monat')));
    if (C.mode === 'woche') return viewWoche(by);
    $('#calGrid').classList.remove('week');
    $('#calTitle').textContent = `${MON[C.m]} ${C.y}`;
    const first = new Date(C.y, C.m, 1), lead = (first.getDay() + 6) % 7, days = new Date(C.y, C.m + 1, 0).getDate(), today = dayKey(Date.now());
    let h = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(d => `<div class="cwd">${d}</div>`).join('') + '<div class="cday out"></div>'.repeat(lead);
    for (let d = 1; d <= days; d++) {
      const k = dayKey(new Date(C.y, C.m, d).getTime()), x = by.get(k) || { n: 0, due: 0, rev: 0 };
      h += `<button class="cday${k === today ? ' ctoday' : ''}${k === C.day ? ' sel' : ''}${x.n ? ' has' : ''}" data-act="cal-day" data-k="${k}"><b>${d}</b>${x.n ? `<span class="cn" style="--a:${Math.min(1, 0.25 + x.n / 6)}">${x.n}</span>` : ''}<span class="cm">${x.due ? `<i class="due" title="${x.due} fällige Aufgaben"></i>` : ''}${x.rev ? `<i class="rev" title="${x.rev} Wiedervorlagen"></i>` : ''}${x.men ? `<i class="men" title="${x.men} Erwähnungen dieses Datums"></i>` : ''}</span></button>`;
    }
    $('#calGrid').innerHTML = h;
    const sel = C.day && by.get(C.day);
    $('#calDay').innerHTML = C.day ? `<h2 class="sub">${new Date(C.day + 'T12:00').toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h2>${sel && sel.ids.length ? `<div class="cards">${sel.ids.map(id => card(S.idx.byId.get(id))).join('')}</div>` : '<p class="muted">An diesem Tag ist nichts entstanden.</p>'}${sel && (sel.due || sel.rev) ? `<p class="muted">${[sel.due && sel.due + ' fällige Aufgaben', sel.rev && sel.rev + ' Wiedervorlagen'].filter(Boolean).join(', ')}</p>` : ''}${sel && sel.menIds && sel.menIds.length ? `<h2 class="sub">Erwähnen diesen Tag</h2><div class="cards">${[...new Set(sel.menIds)].map(id => card(S.idx.byId.get(id))).join('')}</div>` : ''}` : `<p class="muted">${esc('Tag anklicken, um seine Einträge zu sehen. Gold: Anzahl, Punkt rot: fällige Aufgaben, Punkt silber: Wiedervorlagen.')}</p>`;
  }
  S.actions['cal-prev'] = () => { if (C.mode === 'woche') { C.wk = (C.wk || Date.now()) - 7 * 864e5; return viewKalender(); } if (--C.m < 0) { C.m = 11; C.y--; } viewKalender(); };
  S.actions['cal-next'] = () => { if (C.mode === 'woche') { C.wk = (C.wk || Date.now()) + 7 * 864e5; return viewKalender(); } if (++C.m > 11) { C.m = 0; C.y++; } viewKalender(); };
  S.actions['cal-mode'] = (el, ds) => { C.mode = ds.m; if (ds.m === 'woche' && !C.wk) C.wk = Date.now(); viewKalender(); };
  S.actions['cal-today'] = () => { const d = new Date(); C.y = d.getFullYear(); C.m = d.getMonth(); C.day = A().dayKey(Date.now()); C.wk = Date.now(); viewKalender(); };
  S.actions['cal-day'] = (el, ds) => { C.day = C.day === ds.k ? null : ds.k; viewKalender(); };

  // ---------- Gliederung anklickbar ----------
  S.hooks.entryPanel.push((e, box) => {
    const nav = box.querySelector('nav.outline'), pr = box.querySelector('.prose'); if (!nav || !pr) return;
    const hs = [...pr.querySelectorAll('h1,h2,h3,h4')];
    nav.querySelectorAll('span[class^="ol"]').forEach((s, i) => {
      const h = hs.find(x => x.textContent.trim() === s.textContent.trim() && !x.dataset.used) || hs[i]; if (!h) return;
      h.dataset.used = '1'; s.classList.add('jump'); s.tabIndex = 0;
      s.addEventListener('click', () => { h.scrollIntoView({ behavior: 'smooth', block: 'start' }); h.classList.add('flash'); setTimeout(() => h.classList.remove('flash'), 1200); });
    });
  });

  // ---------- Suchen und Ersetzen über alle Notizen ----------
  function rxOf() {
    const q = $('#srFind').value; if (!q) return null;
    const src = $('#srRegex').checked ? q : q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    try { return new RegExp($('#srWord').checked ? `(?<![\\p{L}\\d])${src}(?![\\p{L}\\d])` : src, 'gu' + ($('#srCase').checked ? '' : 'i')); } catch (err) { return err; }
  }
  function srHits() {
    const rx = rxOf(); if (!rx || rx instanceof Error) return rx;
    const rep = $('#srRepl').value;
    return S.idx.active.filter(e => !e.messages).map(e => { const t = S.current(e), n = (t.match(rx) || []).filter(x => x.replace(new RegExp(rx.source, rx.flags.replace('g', '')), rep) !== x).length; return n && t.replace(rx, rep) !== t ? { e, n, t } : null; }).filter(Boolean);
  }
  S.actions['sr-preview'] = () => {
    const r = srHits(), out = $('#srOut'), { esc } = A();
    if (!r) { out.innerHTML = ''; return; }
    if (r instanceof Error) { out.innerHTML = `<p class="muted">Ungültiger Ausdruck: ${esc(r.message)}</p>`; return; }
    const rx = rxOf(), rep = $('#srRepl').value;
    out.innerHTML = r.length ? `<p class="muted">${r.reduce((a, x) => a + x.n, 0)} Treffer in ${r.length} Notizen. Chat-Verläufe bleiben unverändert.</p>` + r.slice(0, 30).map(({ e, n, t }) => {
      const m = rx.exec(t); rx.lastIndex = 0; const i = m ? m.index : 0;
      const ctx = t.slice(Math.max(0, i - 40), i + 60);
      return `<div class="srrow" data-id="${e.id}"><b>${esc(S.titleOf(e))}</b> <small class="muted">${n}×</small><div class="srctx">${esc(ctx).replace(new RegExp(rx.source, rx.flags), (x) => `<del>${x}</del><ins>${esc(x.replace(new RegExp(rx.source, rx.flags.replace('g', '')), rep))}</ins>`)}</div></div>`;
    }).join('') + (r.length > 30 ? `<p class="muted">und ${r.length - 30} weitere</p>` : '') : '<p class="muted">Keine Treffer.</p>';
  };
  S.actions['sr-apply'] = () => {
    const r = srHits(); if (!r || r instanceof Error || !r.length) return S.actions['sr-preview']();
    const rx = rxOf(), rep = $('#srRepl').value, q = $('#srFind').value;
    if (!confirm(`${r.length} Notizen ändern? Jede bekommt eine neue Version, das Original bleibt erhalten.`)) return;
    S.mutate(`Ersetzt: „${q}“ → „${rep}“ (${r.length})`, () => r.forEach(({ e, t }) => S.addVersion(e, t.replace(rx, rep), 'du', `„${q}“ ersetzt durch „${rep}“`)));
    $('#srOut').innerHTML = `<p class="muted">${r.length} Notizen geändert. „Rückgängig“ nimmt alles auf einmal zurück.</p>`;
  };

  // ---------- Export: eine HTML-Seite, ein Ordner als ZIP ----------
  S.actions['html-export'] = () => {
    const { esc, md, fmtDate } = A(), es = A().shown().slice().sort((a, b) => a.created - b.created);
    const groups = new Map(); es.forEach(e => { const f = S.folderName(S.folderOf(e.id)); if (!groups.has(f)) groups.set(f, []); groups.get(f).push(e); });
    const body = [...groups].map(([f, list]) => `<section><h2>${esc(f)} <small>${list.length}</small></h2>${list.map(e => `<article id="e-${e.id}"><header><h3>${esc(S.titleOf(e))}</h3><time>${fmtDate(e.created)}</time></header>${e.messages ? e.messages.map(m => `<p class="m ${m.role}"><b>${m.role === 'du' ? 'Du' : 'KI'}:</b> ${esc(m.text.slice(0, 3000))}</p>`).join('') : md(S.current(e).replace(/^#[^\n]*\n?/, ''))}</article>`).join('')}</section>`).join('');
    const toc = [...groups].map(([f, list]) => `<li>${esc(f)}<ul>${list.map(e => `<li><a href="#e-${e.id}">${esc(S.titleOf(e))}</a></li>`).join('')}</ul></li>`).join('');
    const html = `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sediment, ${es.length} Einträge</title><style>
body{margin:0;background:#060606;color:#f4f2ec;font:16px/1.6 system-ui,sans-serif;display:grid;grid-template-columns:280px 1fr}nav{position:sticky;top:0;height:100vh;overflow:auto;padding:24px;border-right:1px solid #222;font-size:13px}nav a{color:#c0c6cc;text-decoration:none}nav a:hover{color:#d4af37}nav ul{padding-left:14px}main{padding:32px 48px;max-width:760px}h1,h2{font-family:Georgia,serif;font-weight:400;color:#d4af37}h2{border-bottom:1px solid #333;padding-bottom:6px;margin-top:48px}h2 small{color:#7d8187;font-size:14px}article{margin:28px 0;padding-bottom:20px;border-bottom:1px solid #1a1a1a}article header{display:flex;justify-content:space-between;align-items:baseline}h3{margin:0;font-weight:500}time{color:#7d8187;font-size:12px}a{color:#d4af37}blockquote{border-left:2px solid #d4af37;margin:0;padding-left:14px;color:#c0c6cc}code{background:#151515;padding:1px 4px}table{border-collapse:collapse}td,th{border:1px solid #333;padding:4px 8px}.m.ki{color:#c0c6cc}img{max-width:100%}@media(max-width:800px){body{display:block}nav{position:static;height:auto}}@media print{body{background:#fff;color:#000;display:block}nav{display:none}}</style></head><body><nav><h1>Sediment</h1><p>${es.length} Einträge, erstellt am ${new Date().toLocaleDateString('de-DE')}</p><ul>${toc}</ul></nav><main>${body}</main></body></html>`;
    A().download(`sediment-${A().dayKey(Date.now())}.html`, html, 'text/html');
  };
  S.actions['folder-zip'] = () => {
    const fid = $('#fzSel').value, es = S.idx.active.filter(e => S.folderOf(e.id) === fid); if (!es.length) return;
    const safe = (t) => String(t).replace(/[\\/:*?"<>|#^[\]]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Ohne Titel', used = new Set(), name = safe(S.folderName(fid));
    const files = es.map(e => { let n = `${name}/${safe(S.titleOf(e))}.md`, i = 2; while (used.has(n)) n = `${name}/${safe(S.titleOf(e))} ${i++}.md`; used.add(n); return { name: n, date: e.created, text: S.textOf(e) + '\n' }; });
    const a = document.createElement('a'); a.href = URL.createObjectURL(S.zip(files)); a.download = `${name}.zip`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  };

  // ---------- Wochenrückblick ----------
  function weekReview() {
    const t0 = Date.now() - 7 * 864e5, es = S.idx.active.filter(e => e.created >= t0 && !(S.AI.hidden && S.AI.hidden(e)));
    const words = es.reduce((a, e) => a + (S.textOf(e).match(/\S+/g) || []).length, 0);
    const fc = new Map(); es.forEach(e => { const f = S.folderName(S.folderOf(e.id)); fc.set(f, (fc.get(f) || 0) + 1); });
    const tc = new Map(); es.forEach(e => { const t = S.idx.tags.get(e.id); if (t) [...t.manual, ...t.auto].forEach(w => tc.set(w, (tc.get(w) || 0) + 1)); });
    const done = []; es.concat(S.idx.active.filter(e => e.versions && e.versions.some(v => v.at >= t0))).forEach(e => { if (!e.messages) S.current(e).split('\n').forEach(l => { const m = l.match(/^\s*[-*]\s+\[x\]\s+(.*)/i); if (m && !done.includes(m[1])) done.push(m[1]); }); });
    const ms = S.moods ? S.moods().filter(([k]) => Date.parse(k) >= t0 - 864e5) : [];
    const d = (t) => new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' });
    const top = [...tc].sort((a, b) => b[1] - a[1]).slice(0, 8).map(x => '#' + x[0]).join(' ');
    const text = `# Wochenrückblick ${d(t0)} bis ${d(Date.now())}\n${es.length} neue Einträge mit zusammen ${words.toLocaleString('de-DE')} Wörtern.\n\n## Ordner\n${[...fc].sort((a, b) => b[1] - a[1]).map(([f, n]) => `- ${f}: ${n}`).join('\n') || '- keine'}\n\n## Themen\n${top || 'keine'}\n\n## Neue Einträge\n${es.sort((a, b) => a.created - b.created).map(e => `- [[${S.titleOf(e)}]]`).join('\n') || '- keine'}${done.length ? `\n\n## Erledigt\n${done.slice(0, 20).map(x => `- ${x}`).join('\n')}` : ''}${ms.length ? `\n\n## Stimmung\nIm Schnitt ${(ms.reduce((a, x) => a + x[1], 0) / ms.length).toFixed(1).replace('.', ',')} von 5 an ${ms.length} Tagen.` : ''}\n\n#rückblick`;
    const e = S.makeEntry({ text, source: 'notiz' });
    S.mutate('Wochenrückblick', x => x.entries.push(e));
    return { e, n: es.length, words };
  }
  S.weekReview = weekReview;
  S.actions['week-review'] = () => { const r = weekReview(); S.UI.openEntry(r.e.id); };

  // ---------- KI-Werkzeuge ----------
  const R = S.AI.run, fail = { fehler: 'Eintrag nicht gefunden' };
  const findSchema = (n) => (S.db.schemas || []).find(s => s.name.toLowerCase() === String(n).toLowerCase() || s.id === n);
  R.lernkarten = (a) => { const all = S.cards(), due = S.dueCards(); return { karten: all.length, faellig: due.length, liste: due.slice(0, a.max || 20).map(c => ({ frage: c.q, antwort: c.a, eintrag: S.titleOf(S.idx.byId.get(c.eid)), id: c.eid })) }; };
  R.tafel_setzen = (a) => {
    const sc = findSchema(a.schema); if (!sc) return { fehler: 'Schema nicht gefunden', schemata: (S.db.schemas || []).map(s => s.name) };
    const e = S.idx.byId.get(a.id); if (!e || S.AI.hidden(e)) return fail;
    if (a.wert && !sc.values.includes(a.wert)) return { fehler: 'Wert nicht im Schema', werte: sc.values };
    S.setSchemaValue(sc, e.id, a.wert || null); return { ok: true, eintrag: S.titleOf(e), schema: sc.name, wert: a.wert || null };
  };
  R.stimmung = () => { const ms = S.moods(); return { tage: ms.length, schnitt: ms.length ? +(ms.reduce((a, x) => a + x[1], 0) / ms.length).toFixed(2) : null, verlauf: ms.slice(-60).map(([d, v]) => ({ datum: d, wert: +v.toFixed(2) })) }; };
  R.kurzfassung = (a) => { const e = S.idx.byId.get(a.id); if (!e || S.AI.hidden(e)) return fail; if (e.messages) return { fehler: 'Für Chat-Verläufe gibt es keine Kurzfassung.' }; const s = S.summarize(e, a.saetze || 2); return { titel: S.titleOf(e), saetze: s.length ? s : [S.current(e).replace(/^#.*\n?/, '').slice(0, 400)] }; };
  R.wochenrueckblick = () => { const r = weekReview(); S.UI.openEntry(r.e.id); return { ok: true, id: r.e.id, titel: S.titleOf(r.e), eintraege: r.n, woerter: r.words }; };

  // ---------- Lokale Befehle ----------
  S.AI.localExtra.push((t, low) => {
    if (/^(was muss ich lernen|lernen|lernkarten|karten wiederholen|abfragen)$/.test(low)) { const r = R.lernkarten({}); S.UI.go('lernen'); return r.karten ? `${r.faellig} von ${r.karten} Lernkarten sind fällig. Die Lernkarten sind offen.` : 'Noch keine Lernkarten. Schreib Zeilen wie „Frage :: Antwort“ in eine Notiz.'; }
    if (/^(stimmung|wie war meine stimmung|meine stimmung|laune)$/.test(low)) { const r = R.stimmung(); S.UI.go('statistik'); return r.tage ? `Stimmung an ${r.tage} Tagen erfasst, im Schnitt ${String(r.schnitt.toFixed(1)).replace('.', ',')} von 5, zuletzt ${String(r.verlauf[r.verlauf.length - 1].wert).replace('.', ',')}. Der Verlauf steht in der Statistik.` : 'Keine Stimmungswerte gefunden. Schreib zum Beispiel „Stimmung: 4“ in eine Notiz.'; }
    if (/^(kalender|zeig( mir)? den kalender|monatsansicht)$/.test(low)) { S.UI.go('kalender'); return 'Der Kalender ist offen.'; }
    if (/^(tafel|kanban|zeig( mir)? die tafel)$/.test(low)) { S.UI.go('tafel'); return 'Die Tafel ist offen.'; }
    if (/wochenrückblick|rückblick (auf )?(die|diese) woche|was war diese woche/.test(low)) { const r = R.wochenrueckblick(); return `Wochenrückblick angelegt: ${r.eintraege} Einträge, ${r.woerter.toLocaleString('de-DE')} Wörter. Er ist rechts geöffnet.`; }
    return null;
  });

  // ---------- Einbau ----------
  S.hooks.ready.push(() => {
    A().VIEWS.kalender = viewKalender;
    S.hooks.afterRender.push(() => {
      if (A().ui.view !== 'mehr') return;
      const sel = $('#fzSel'); if (sel) { const v = sel.value; sel.innerHTML = S.db.folders.map(f => `<option value="${f.id}">${A().esc(f.name)}</option>`).join(''); if (v) sel.value = v; }
    });
    ['#srFind', '#srRepl'].forEach(s => $(s).addEventListener('keydown', ev => { if (ev.key === 'Enter') S.actions['sr-preview'](); }));
    A().render();
  });
})();
