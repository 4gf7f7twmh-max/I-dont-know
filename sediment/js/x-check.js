/* Erweiterungen 13: Bestandscheck, Zeitkapseln, Tabellen- und Bildansicht der Notizen, Stilprüfung,
   Lernkarten-Vorschläge, Datumsangaben im Kalender, Statistik zu Verweisen und Bearbeitungen,
   Tafel sortieren, Gewohnheiten als CSV, Ordnerbeschreibung, KI-Anbindung. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const words = (t) => (String(t).match(/\S+/g) || []).length;

  // ---------- Bestandscheck ----------
  S.brokenLinks = () => {
    const out = new Map();
    S.idx.active.forEach(e => { if (e.messages) return; (S.current(e).match(/\[\[([^\]]+)\]\]/g) || []).forEach(m => { const t = m.slice(2, -2).split('#')[0].trim(); if (!t || S.idx.byTitle.has(t.toLowerCase())) return; if (!out.has(t)) out.set(t, new Set()); out.get(t).add(e.id); }); });
    return [...out].map(([t, ids]) => ({ titel: t, von: [...ids] })).sort((a, b) => b.von.length - a.von.length);
  };
  S.shortNotes = (max = 5) => S.idx.active.filter(e => !e.messages && words(S.current(e).replace(/^#[^\n]*\n?/, '')) < max);
  S.dupTitles = () => { const m = new Map(); S.idx.active.forEach(e => { const k = S.titleOf(e).toLowerCase(); if (!m.has(k)) m.set(k, []); m.get(k).push(e.id); }); return [...m].filter(x => x[1].length > 1).map(([k, ids]) => ({ titel: S.titleOf(S.idx.byId.get(ids[0])), ids })); };
  function renderCheck() {
    const box = $('#checkOut'); if (!box) return;
    const { esc } = A(), bl = S.brokenLinks(), sh = S.shortNotes(), du = S.dupTitles();
    const t = (id) => esc(S.titleOf(S.idx.byId.get(id)));
    box.innerHTML = `<h4>Verweise ins Leere <span class="muted">${bl.length}</span></h4>${bl.slice(0, 20).map(x => `<div class="frow"><span>[[${esc(x.titel)}]] <small class="muted">aus ${x.von.slice(0, 2).map(id => `<a class="rel" data-id="${id}">${t(id)}</a>`).join(', ')}${x.von.length > 2 ? ` und ${x.von.length - 2} weiteren` : ''}</small></span><button class="link" data-act="create-missing" data-t="${esc(x.titel)}">anlegen</button></div>`).join('') || '<p class="muted">Alle Verweise haben ein Ziel.</p>'}
      <h4>Fast leere Notizen <span class="muted">${sh.length}</span></h4>${sh.slice(0, 20).map(e => `<div class="frow"><a class="rel" data-id="${e.id}">${t(e.id)}</a><button class="link" data-act="check-archive" data-i="${e.id}">archivieren</button></div>`).join('') || '<p class="muted">Keine.</p>'}
      <h4>Gleiche Titel <span class="muted">${du.length}</span></h4>${du.slice(0, 20).map(x => `<div class="frow"><span>${esc(x.titel)} <small class="muted">${x.ids.length}×</small></span><button class="link" data-act="check-show" data-ids="${x.ids.join(',')}">zeigen</button></div>`).join('') || '<p class="muted">Keine. [[Verweise]] sind eindeutig.</p>'}`;
  }
  S.actions['run-check'] = renderCheck;
  S.actions['create-missing'] = (el, ds) => {
    const from = (S.brokenLinks().find(x => x.titel === ds.t) || { von: [] }).von.map(id => `[[${S.titleOf(S.idx.byId.get(id))}]]`).join(', ');
    const e = S.makeEntry({ text: `# ${ds.t}\n\n${from ? 'Verwiesen aus ' + from : ''}`, source: 'notiz' });
    S.mutate('Angelegt: ' + ds.t, d => d.entries.push(e)); S.UI.openEntry(e.id); renderCheck();
  };
  S.actions['check-archive'] = (el, ds) => { S.setArchived(ds.i, true); renderCheck(); };
  S.actions['check-show'] = (el, ds) => S.UI.show({ ids: ds.ids.split(','), label: 'Gleicher Titel' });

  // ---------- Zeitkapseln ----------
  S.capsuleOf = (id) => (S.db.derived[id] || {}).capsule || null;
  const sealed = (id) => { const c = S.capsuleOf(id); return !!c && c > Date.now(); };
  const prevVisible = S.visible;
  S.visible = () => prevVisible().filter(e => !sealed(e.id));
  S.capsules = () => S.db.entries.filter(e => sealed(e.id)).map(e => S.capsuleOf(e.id)).sort((a, b) => a - b);
  S.makeCapsule = (text, until) => {
    const e = S.makeEntry({ text: /^#\s/.test(text) ? text : `# Zeitkapsel vom ${new Date().toLocaleDateString('de-DE')}\n${text}`, source: 'notiz' });
    S.mutate('Zeitkapsel', d => { d.entries.push(e); d.derived[e.id] = { capsule: until }; });
    return e;
  };
  S.actions['capsule'] = () => {
    const w = $('#writer'), t = w.value.trim(); if (!t) { alert('Schreib zuerst den Text der Zeitkapsel.'); return; }
    const def = new Date(Date.now() + 365 * 864e5).toISOString().slice(0, 10);
    const v = prompt('Bis zu welchem Tag soll die Zeitkapsel verschlossen bleiben? (JJJJ-MM-TT)', def); if (!v) return;
    const until = new Date(v + 'T00:00').getTime(); if (!(until > Date.now())) { alert('Das Datum muss in der Zukunft liegen.'); return; }
    S.makeCapsule(t, until); w.value = ''; w.dispatchEvent(new Event('input'));
    try { localStorage.removeItem('sediment.draft'); } catch (_) { /* privat */ }
    alert(`Verschlossen bis ${new Date(until).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}. Bis dahin taucht sie nirgends auf.`);
  };
  function capsuleNote() {
    const c = S.capsules(), box = $('#capsuleInfo'); if (box) box.textContent = c.length ? `${c.length} ${c.length === 1 ? 'Zeitkapsel wartet' : 'Zeitkapseln warten'}, die nächste öffnet sich am ${new Date(c[0]).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}.` : '';
    // Banner, wenn sich seit dem letzten Besuch eine geöffnet hat
    const seen = S.db.settings.capsulesSeen || 0, opened = S.db.entries.filter(e => { const t = S.capsuleOf(e.id); return t && t <= Date.now() && t > seen; });
    const kb = $('#capsuleBox'); if (!kb) return;
    kb.hidden = !opened.length || A().ui.view !== 'kern';
    kb.innerHTML = opened.length ? `<button class="link" data-act="capsule-open" data-ids="${opened.map(e => e.id).join(',')}">${opened.length === 1 ? 'Eine Zeitkapsel hat sich geöffnet' : opened.length + ' Zeitkapseln haben sich geöffnet'}</button>` : '';
  }
  S.actions['capsule-open'] = (el, ds) => { const ids = ds.ids.split(','); S.setSetting('capsulesSeen', Date.now()); if (ids.length === 1) S.UI.openEntry(ids[0]); else S.UI.show({ ids, label: 'Geöffnete Zeitkapseln' }); capsuleNote(); };

  // ---------- Notizen als Tabelle oder Bilder ----------
  function currentList() {
    const ui = A().ui; let list = A().shown();
    if (ui.lit) list = list.filter(e => ui.lit.has(e.id));
    if (ui.folder) list = list.filter(e => S.folderOf(e.id) === ui.folder);
    const pq = S.parseQuery(ui.noteQuery || ''); if (pq.test) list = list.filter(pq.test);
    if (pq.text.trim()) { const hits = new Set(S.AI.search({ anfrage: pq.text, max: 100000 }).map(e => e.id)); list = list.filter(e => hits.has(e.id)); }
    return list;
  }
  const COLS = [['titel', 'Titel', (e) => S.titleOf(e)], ['ordner', 'Ordner', (e) => S.folderName(S.folderOf(e.id))], ['quelle', 'Art', (e) => S.SOURCES[e.source]], ['datum', 'Datum', (e) => e.created], ['woerter', 'Wörter', (e) => words(S.textOf(e))], ['versionen', 'Fass.', (e) => e.versions.length], ['verweise', 'Links', (e) => (S.idx.backlinks.get(e.id) || []).length]];
  function noteModes() {
    const ui = A().ui, mode = ui.noteMode || 'karten', out = $('#noteList'); if (mode === 'karten' || !out) return;
    const { esc, fmtDate } = A(), list = currentList();
    if (mode === 'tabelle') {
      const [key, dir] = (ui.tSort || 'datum:-1').split(':'), col = COLS.find(c => c[0] === key) || COLS[3];
      const rows = list.slice().sort((a, b) => { const x = col[2](a), y = col[2](b); return (typeof x === 'string' ? x.localeCompare(y, 'de') : x - y) * +dir; }).slice(0, 500);
      out.innerHTML = `<div class="scroll"><table class="mdt ntable"><thead><tr>${COLS.map(c => `<th data-act="t-sort" data-k="${c[0]}" class="${c[0] === key ? 'on' : ''}">${c[1]}${c[0] === key ? (dir === '1' ? ' ↑' : ' ↓') : ''}</th>`).join('')}</tr></thead><tbody>${rows.map(e => `<tr data-id="${e.id}">${COLS.map(c => { const v = c[2](e); return c[0] === 'datum' ? `<td class="nw" title="${esc(fmtDate(v))}">${new Date(v).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })}</td>` : `<td>${esc(v)}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>${list.length > 500 ? `<p class="muted">Die ersten 500 von ${list.length}.</p>` : ''}`;
    } else {
      const imgs = []; list.forEach(e => { if (e.messages) return; (S.current(e).match(/!\[[^\]]*\]\(((?:https?:\/\/|data:image\/(?:png|jpeg|gif|webp);base64,)[^)\s]+)\)/g) || []).forEach(m => imgs.push({ e, src: m.match(/\(([^)\s]+)\)/)[1] })); });
      out.innerHTML = imgs.length ? `<div class="gallery">${imgs.slice(0, 300).map(x => `<figure data-id="${x.e.id}"><img src="${esc(x.src)}" loading="lazy" alt=""><figcaption>${esc(S.titleOf(x.e))}</figcaption></figure>`).join('')}</div>` : A().empty('In dieser Auswahl gibt es keine Bilder. Bilder kommen über „Bild“ im Schreibfeld oder als ![Text](https://…) in den Text.');
    }
  }
  S.actions['t-sort'] = (el, ds) => { const ui = A().ui, [k, d] = (ui.tSort || 'datum:-1').split(':'); ui.tSort = `${ds.k}:${k === ds.k ? -d : (ds.k === 'titel' || ds.k === 'ordner' || ds.k === 'quelle' ? 1 : -1)}`; noteModes(); };

  // ---------- Stilprüfung ----------
  const FILL = ['eigentlich', 'halt', 'irgendwie', 'quasi', 'sozusagen', 'wirklich', 'eben', 'mal', 'gewissermaßen', 'durchaus', 'ziemlich', 'total', 'echt', 'einfach', 'natürlich', 'grundsätzlich', 'letztendlich', 'tatsächlich', 'praktisch', 'regelrecht', 'überhaupt', 'gar', 'wohl', 'eher', 'relativ'];
  S.styleCheck = (text) => {
    const out = { fuell: [], lang: [], wdh: [] }, low = text.toLowerCase();
    FILL.forEach(f => { const rx = new RegExp(`(?<![\\p{L}])${f}(?![\\p{L}])`, 'gu'); let m; while ((m = rx.exec(low))) out.fuell.push({ wort: f, at: m.index, len: f.length }); });
    out.fuell.sort((a, b) => a.at - b.at);
    const rx = /[^.!?\n]+[.!?]?/g; let m;
    while ((m = rx.exec(text))) { const n = words(m[0]); if (n > 30) out.lang.push({ at: m.index + (m[0].length - m[0].trimStart().length), len: m[0].trim().length, woerter: n, anfang: m[0].trim().split(/\s+/).slice(0, 6).join(' ') }); }
    const toks = [...text.matchAll(/[\p{L}]{5,}/gu)].map(x => ({ w: x[0].toLowerCase(), at: x.index, len: x[0].length }));
    const stop = new Set(['nicht', 'immer', 'diese', 'dieser', 'dieses', 'einen', 'einem', 'einer', 'werden', 'wurde', 'haben', 'können', 'schon', 'ihren', 'seine', 'seinen', 'meine', 'meinen', 'wenn', 'sollte', 'durch', 'damit', 'dabei', 'aber']);
    toks.forEach((t, i) => { if (stop.has(t.w)) return; for (let j = i + 1; j < Math.min(toks.length, i + 12); j++) if (toks[j].w === t.w && !out.wdh.some(x => x.at === toks[j].at)) { out.wdh.push({ wort: toks[j].w, at: toks[j].at, len: toks[j].len }); break; } });
    return out;
  };
  S.actions['style-check'] = (el) => {
    let box = $('#styleOut'); if (box && !box.hidden) { box.hidden = true; el.classList.remove('on'); return; }
    if (!box) { $('#writer').insertAdjacentHTML('afterend', '<div id="styleOut" class="styleout"></div>'); box = $('#styleOut'); }
    el.classList.add('on'); box.hidden = false; renderStyle();
  };
  function renderStyle() {
    const box = $('#styleOut'); if (!box || box.hidden) return;
    const w = $('#writer'), r = S.styleCheck(w.value), { esc } = A();
    const item = (x, label) => `<button class="link" data-act="style-jump" data-at="${x.at}" data-len="${x.len}">${esc(label)}</button>`;
    const cnt = {}; r.fuell.forEach(x => { cnt[x.wort] = (cnt[x.wort] || 0) + 1; });
    box.innerHTML = `<div><b>Füllwörter</b> <span class="muted">${r.fuell.length}</span> ${Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([wd, n]) => item(r.fuell.find(x => x.wort === wd), `${wd} ${n}×`)).join(' ')}</div>
      <div><b>Sätze über 30 Wörter</b> <span class="muted">${r.lang.length}</span> ${r.lang.slice(0, 8).map(x => item(x, `„${x.anfang} …“ (${x.woerter})`)).join(' ')}</div>
      <div><b>Wiederholungen auf engem Raum</b> <span class="muted">${r.wdh.length}</span> ${r.wdh.slice(0, 12).map(x => item(x, x.wort)).join(' ')}</div>`;
  }
  S.actions['style-jump'] = (el, ds) => { const w = $('#writer'); w.focus(); w.setSelectionRange(+ds.at, +ds.at + +ds.len); const lh = parseFloat(getComputedStyle(w).lineHeight) || 24; w.scrollTop = Math.max(0, w.value.slice(0, +ds.at).split('\n').length * lh - w.clientHeight / 2); };

  // ---------- Lernkarten-Vorschläge aus Definitionen ----------
  /** Erkennt „Begriff: Erklärung“, „- Begriff – Erklärung“ und „Begriff ist ein …“. */
  S.definitionOf = (l) => {
    if (/::|\{\{|^#/.test(l)) return null;
    const m = l.match(/^\s*(?:[-*]\s+)?(?:\*\*)?([\p{Lu}][\p{L}\d .-]{1,40}?)(?:\*\*)?(?:\s*:|\s+[–-])\s+(.{8,200})$/u) || l.match(/^\s*([\p{Lu}][\p{L}\d-]{2,30}(?: [\p{L}\d-]{2,30})?) (?:ist|sind|bezeichnet|bedeutet|heißt) (?:ein|eine|der|die|das|den)? ?(.{8,200}?)[.]?$/u);
    if (!m || words(m[1]) > 4 || /^(Ort|Von|An|Datum|Termin|Autoren|Jahr|Art|Telefon|E-Mail|Organisation|Stimmung|Laune|Regal|Bewertung|Erschienen in|Notiz|Adresse|Geburtstag|Ziel)$/i.test(m[1].trim()) || /^https?:/.test(m[2])) return null;
    if (/^[\p{Lu}\d ]+$/u.test(m[1].trim()) || /^(Gedanken|Nachtrag|Notizen|Fragen|Stand)$/.test(m[2].trim())) return null;
    return { q: m[1].trim(), a: m[2].trim() };
  };
  S.cardSuggestions = () => {
    const have = new Set(S.cards().map(c => c.q.toLowerCase())), out = [];
    S.idx.active.forEach(e => { if (e.messages) return; S.current(e).split('\n').forEach((l, li) => {
      if (li === 0) return;
      const d = S.definitionOf(l); if (!d || have.has(d.q.toLowerCase())) return; have.add(d.q.toLowerCase());
      out.push({ eid: e.id, q: d.q, a: d.a, line: l });
    }); });
    return out.reverse();
  };
  function renderSuggest() {
    const box = $('#cardSug'); if (!box) return;
    const sg = S.cardSuggestions(), { esc } = A();
    box.innerHTML = sg.length ? `<details><summary>${sg.length} mögliche Karten aus deinen Notizen</summary>${sg.slice(0, 20).map((x, i) => `<div class="frow"><span><b>${esc(x.q)}</b> :: ${esc(x.a.slice(0, 90))} <small class="muted">${esc(S.titleOf(S.idx.byId.get(x.eid)))}</small></span><button class="link" data-act="card-take" data-i="${i}">übernehmen</button></div>`).join('')}</details>` : '';
  }
  S.actions['card-take'] = (el, ds) => {
    const x = S.cardSuggestions()[+ds.i]; if (!x) return;
    const e = S.idx.byId.get(x.eid), cur = S.current(e);
    S.mutate('Lernkarte übernommen', () => S.addVersion(e, cur.replace(x.line, `${x.q} :: ${x.a}`), 'du', 'als Lernkarte übernommen'));
  };

  // ---------- Datumsangaben im Text als Kalendermarken ----------
  const MONTHS = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
  S.mentionedDates = (e) => {
    const t = S.current(e), out = [], y0 = new Date(e.created).getFullYear();
    t.replace(/\bam\s+(\d{1,2})\.\s*(\d{1,2})\.(\d{2,4})?|\bam\s+(\d{1,2})\.\s*(januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)(?:\s+(\d{4}))?/gi, (m, d1, m1, y1, d2, mn, y2) => {
      const d = +(d1 || d2), mo = m1 ? +m1 - 1 : MONTHS.indexOf(mn.toLowerCase()); let y = +(y1 || y2 || y0); if (y < 100) y += 2000;
      const ts = new Date(y, mo, d, 12).getTime(); if (!isNaN(ts) && d >= 1 && d <= 31 && mo >= 0 && mo < 12) out.push(ts); return m;
    });
    return out;
  };
  S.calHooks = S.calHooks || [];
  S.calHooks.push((add) => A().shown().forEach(e => { if (!e.messages) S.mentionedDates(e).forEach(ts => add(A().dayKey(ts), x => { x.men = (x.men || 0) + 1; (x.menIds = x.menIds || []).push(e.id); })); }));

  // ---------- Statistik: meistverlinkt, am häufigsten bearbeitet ----------
  function statLinks() {
    const out = $('#statOut'); if (!out || $('#mostLinked')) return;
    const { esc } = A(), act = S.visible();
    const ml = act.map(e => [e, (S.idx.backlinks.get(e.id) || []).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const me = act.map(e => [e, e.versions.length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const row = ([e, n], unit) => `<div class="frow"><a class="rel" data-id="${e.id}">${esc(S.titleOf(e))}</a><b class="muted">${n} ${unit}</b></div>`;
    out.insertAdjacentHTML('beforeend', `<div class="twocol"><div><h2 class="sub" id="mostLinked">Am meisten verlinkt</h2>${ml.map(x => row(x, x[1] === 1 ? 'Verweis' : 'Verweise')).join('') || '<p class="muted">Noch keine [[Verweise]].</p>'}</div><div><h2 class="sub">Am häufigsten bearbeitet</h2>${me.map(x => row(x, x[1] === 1 ? 'Version' : 'Versionen')).join('') || '<p class="muted">Noch nichts bearbeitet.</p>'}</div></div>`);
  }

  // ---------- Gewohnheiten als CSV ----------
  S.actions['habits-csv'] = () => {
    const hs = S.db.habits || []; if (!hs.length) return;
    const days = [...new Set(hs.flatMap(h => Object.keys(h.days)))].sort();
    const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
    A().download(`sediment-gewohnheiten-${A().dayKey(Date.now())}.csv`, '﻿' + [['Datum', ...hs.map(h => h.name)].map(q).join(';'), ...days.map(d => [d, ...hs.map(h => h.days[d] ? 1 : 0)].join(';'))].join('\r\n'), 'text/csv');
  };

  // ---------- Ordnerbeschreibung in der Akte ----------
  function akteDesc() {
    const ui = A().ui, head = $('#akten .akte-head'); if (!ui.akte || !head || $('#akteDesc')) return;
    const f = S.db.folders.find(x => x.id === ui.akte); if (!f) return;
    head.insertAdjacentHTML('afterend', `<div id="akteDesc" class="akte-desc">${f.desc ? `<p>${A().esc(f.desc)}</p>` : ''}<button class="link" data-act="akte-desc">${f.desc ? 'Beschreibung ändern' : 'Beschreibung hinzufügen'}</button></div>`);
  }
  S.actions['akte-desc'] = () => { const f = S.db.folders.find(x => x.id === A().ui.akte); const v = prompt(`Worum geht es im Ordner „${f.name}“?`, f.desc || ''); if (v === null) return; S.mutate('Ordnerbeschreibung', d => { const x = d.folders.find(y => y.id === f.id); if (v.trim()) x.desc = v.trim(); else delete x.desc; }); };

  // ---------- KI ----------
  const R = S.AI.run;
  R.bestandscheck = () => ({ verweise_ins_leere: S.brokenLinks().slice(0, 30).map(x => ({ titel: x.titel, aus: x.von.map(id => S.titleOf(S.idx.byId.get(id))) })), fast_leer: S.shortNotes().filter(e => !S.AI.hidden(e)).slice(0, 30).map(S.AI.brief), gleiche_titel: S.dupTitles().map(x => ({ titel: x.titel, anzahl: x.ids.length })) });
  R.zeitkapsel = (a) => { if (!a.text) return { offen: S.capsules().length, naechste: S.capsules()[0] ? new Date(S.capsules()[0]).toISOString().slice(0, 10) : null }; const t = Date.parse(a.bis + 'T00:00'); if (!(t > Date.now())) return { fehler: 'bis muss ein Datum in der Zukunft sein (YYYY-MM-DD)' }; const e = S.makeCapsule(a.text, t); return { ok: true, id: e.id, verschlossen_bis: a.bis }; };
  R.stilpruefung = (a) => { let text = a.text; if (!text && a.id) { const e = S.idx.byId.get(a.id); if (!e || S.AI.hidden(e)) return { fehler: 'Eintrag nicht gefunden' }; text = S.current(e); } if (!text) return { fehler: 'text oder id angeben' }; const r = S.styleCheck(text); return { fuellwoerter: r.fuell.map(x => x.wort), lange_saetze: r.lang.map(x => ({ anfang: x.anfang, woerter: x.woerter })), wiederholungen: [...new Set(r.wdh.map(x => x.wort))] }; };
  S.AI.localExtra.push((t, low, ctx) => {
    if (/^(was ist kaputt|bestandscheck|aufräumen|prüf\w* (meinen )?bestand)$/.test(low)) { const r = R.bestandscheck(); S.UI.go('mehr'); setTimeout(renderCheck, 0); return `${r.verweise_ins_leere.length} Verweise ins Leere, ${r.fast_leer.length} fast leere Notizen, ${r.gleiche_titel.length} doppelte Titel. Die Liste steht unter „Mehr“.`; }
    const m = t.match(/^zeitkapsel\s+bis\s+(\d{4}-\d{2}-\d{2})\s*:\s*([\s\S]+)$/i);
    if (m) { const r = R.zeitkapsel({ bis: m[1], text: m[2].trim() }); return r.ok ? `Verschlossen bis ${new Date(m[1] + 'T12:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}.` : r.fehler; }
    if (/^(prüf\w* (meinen |den )?stil|stilprüfung|stil prüfen)$/.test(low)) { if (!ctx.openId) return 'Öffne zuerst einen Eintrag.'; const r = R.stilpruefung({ id: ctx.openId }); return `${r.fuellwoerter.length} Füllwörter${r.fuellwoerter.length ? ' (' + [...new Set(r.fuellwoerter)].slice(0, 5).join(', ') + ')' : ''}, ${r.lange_saetze.length} Sätze über 30 Wörter, ${r.wiederholungen.length} Wiederholungen auf engem Raum${r.wiederholungen.length ? ' (' + r.wiederholungen.slice(0, 4).join(', ') + ')' : ''}.`; }
    return null;
  });

  // ---------- Einbau ----------
  S.hooks.ready.push(() => {
    const wt = $('#wTools'); if (wt) wt.insertAdjacentHTML('beforeend', '<button class="seg-btn" data-act="style-check">Stil</button><button class="seg-btn" data-act="capsule" title="Text verschließen, bis ein Datum erreicht ist">Als Zeitkapsel</button>');
    let st; $('#writer').addEventListener('input', () => { clearTimeout(st); st = setTimeout(renderStyle, 400); });
    $('#v-kern').insertAdjacentHTML('beforeend', '<div id="capsuleBox" class="today capsule-box" hidden></div>');
    const nm = $('#noteMode'); nm.value = A().ui.noteMode || 'karten'; nm.addEventListener('change', () => { A().ui.noteMode = nm.value; A().render(); });
    $('#noteSearch').addEventListener('input', () => setTimeout(noteModes, 260));
    const bs = $('#boardSort'); bs.addEventListener('change', () => { A().ui.boardSort = bs.value; A().render(); });
    const lo = $('#learnOut'); if (lo) lo.insertAdjacentHTML('afterend', '<div id="cardSug" class="cardsug"></div>');
    const hb = $('#habits'); if (hb) hb.insertAdjacentHTML('afterend', '<button class="link" data-act="habits-csv">Gewohnheiten als CSV</button>');
    S.hooks.afterRender.push(() => {
      const v = A().ui.view; capsuleNote();
      if (v === 'notizen') noteModes();
      if (v === 'lernen') renderSuggest();
      if (v === 'statistik') statLinks();
      if (v === 'akten') akteDesc();
      if (v === 'mehr' && $('#checkOut') && !$('#checkOut').innerHTML) renderCheck();
    });
    A().render();
  });
})();
