/* Erweiterungen 6: Fundstücke (Namen, Links, Zitate), Wiedervorlage, private Einträge, Ordnerfarben,
   Diktieren und Vorlesen, Lesbarkeit, Zusammenführen, Änderungsverlauf und Wiederherstellen,
   Einfügen aus der Zwischenablage, Zeitraffer und Legende im Kern, Zeitachse nach Woche und Monat. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const dkey = (t) => A().dayKey(t);

  // ---------- Private Einträge ----------
  S.isPrivate = (id) => !!(S.db.derived[id] || {}).private;
  S.actions['priv-toggle'] = () => {
    const id = A().ui.openId, on = !S.isPrivate(id);
    S.mutate(on ? 'Als privat markiert' : 'Nicht mehr privat', d => { d.derived[id] = { ...(d.derived[id] || {}), private: on }; });
  };
  S.hooks.cardBadge.push((e) => S.isPrivate(e.id) ? '<span class="lock" title="Privat: für Claude unsichtbar">privat</span>' : '');

  // ---------- Wiedervorlage ----------
  const reviewOf = (id) => (S.db.derived[id] || {}).review || null;
  S.reviewOf = reviewOf;
  S.setReview = (id, at) => S.mutate(at ? 'Wiedervorlage gesetzt' : 'Wiedervorlage entfernt', d => { d.derived[id] = { ...(d.derived[id] || {}), review: at || null }; });
  const dueReviews = () => { const end = new Date(); end.setHours(23, 59, 59, 999); return S.idx.active.filter(e => { const r = reviewOf(e.id); return r && r <= end.getTime(); }).sort((a, b) => reviewOf(a.id) - reviewOf(b.id)); };
  S.dueReviews = dueReviews;
  S.actions['review'] = (el, ds) => {
    const id = A().ui.openId; if (ds.d === 'x') return S.setReview(id, null);
    let t;
    if (ds.d === 'datum') { const v = prompt('Wiedervorlage am (JJJJ-MM-TT):', dkey(Date.now() + 7 * 864e5)); if (!v) return; t = Date.parse(v + 'T08:00:00'); if (isNaN(t)) return; }
    else { const d = new Date(); d.setHours(8, 0, 0, 0); d.setDate(d.getDate() + +ds.d); t = d.getTime(); }
    S.setReview(id, t);
  };
  S.actions['reviews-show'] = () => { const r = dueReviews(); if (r.length) S.UI.show({ ids: r.map(e => e.id), label: 'Zur Wiedervorlage' }); };

  // ---------- Ordnerfarben ----------
  const baseColor = S.folderColor;
  S.folderColor = (id) => { const f = S.db.folders.find(x => x.id === id); return (f && f.color) || baseColor(id); };
  S.actions['folder-color'] = () => {};

  // ---------- Lesbarkeit (Flesch-Wert nach Amstad für Deutsch) ----------
  const syll = (w) => Math.max(1, (w.toLowerCase().match(/[aeiouyäöü]+/g) || []).length);
  S.readability = (text) => {
    const clean = text.replace(/^#.*$/gm, '').replace(/[`*_>#[\]()-]/g, ' ');
    const sents = clean.split(/[.!?]+(?:\s|$)|\n{2,}/).filter(s => /\w/.test(s));
    const words = clean.match(/[A-Za-zÄÖÜäöüß]+/g) || [];
    if (words.length < 20 || !sents.length) return null;
    const asl = words.length / sents.length, asw = words.reduce((a, w) => a + syll(w), 0) / words.length;
    const score = Math.round(Math.max(0, Math.min(100, 180 - asl - 58.5 * asw)));
    const label = score >= 70 ? 'leicht' : score >= 50 ? 'mittel' : score >= 30 ? 'schwer' : 'sehr schwer';
    return { score, label, asl: Math.round(asl * 10) / 10 };
  };

  // ---------- Eintrag: privat, Wiedervorlage, Vorlesen, Lesbarkeit ----------
  S.hooks.entryPanel.push((e, box) => {
    const acts = box.querySelector('.eactions'), { fmtDate } = A();
    if (acts) acts.insertAdjacentHTML('beforeend', `<button data-act="priv-toggle">${S.isPrivate(e.id) ? 'Nicht mehr privat' : 'Privat'}</button><button data-act="speak">Vorlesen</button>`);
    const r = reviewOf(e.id), der = box.querySelector('.derived');
    if (der) der.insertAdjacentHTML('beforeend', `<div class="frow review"><span>Wiedervorlage</span>${r ? `<b>${fmtDate(r)}</b><button class="link" data-act="review" data-d="x">entfernen</button>` : ''}<button class="link" data-act="review" data-d="1">morgen</button><button class="link" data-act="review" data-d="7">in einer Woche</button><button class="link" data-act="review" data-d="30">in einem Monat</button><button class="link" data-act="review" data-d="datum">Datum …</button></div>
      ${S.isPrivate(e.id) ? '<p class="hint privnote">Privat: Claude (API, Desktop, Code) findet und liest diesen Eintrag nicht.</p>' : ''}`);
    const rd = e.messages ? null : S.readability(S.current(e));
    const st = box.querySelector('.estat');
    if (rd && st) st.insertAdjacentHTML('beforeend', ` · Lesbarkeit ${rd.score} (${rd.label}), ${String(rd.asl).replace('.', ',')} Wörter je Satz`);
  });
  S.actions['speak'] = (el) => {
    if (!window.speechSynthesis) { el.textContent = 'Nicht verfügbar'; return; }
    if (speechSynthesis.speaking) { speechSynthesis.cancel(); el.textContent = 'Vorlesen'; return; }
    const e = S.idx.byId.get(A().ui.openId);
    const u = new SpeechSynthesisUtterance(S.textOf(e).replace(/[#*_>`[\]]/g, ''));
    u.lang = 'de-DE'; u.onend = () => { el.textContent = 'Vorlesen'; };
    speechSynthesis.speak(u); el.textContent = 'Anhalten';
  };

  // ---------- Diktieren ----------
  let rec = null;
  S.actions['dictate'] = (el) => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { el.textContent = 'Diktieren nicht verfügbar'; el.disabled = true; return; }
    if (rec) { rec.stop(); return; }
    rec = new SR(); rec.lang = 'de-DE'; rec.continuous = true; rec.interimResults = false;
    rec.onresult = (ev) => { const t = [...ev.results].slice(ev.resultIndex).map(r => r[0].transcript).join(' '); const w = $('#writer'); w.focus(); document.execCommand('insertText', false, (w.value && !/\s$/.test(w.value) ? ' ' : '') + t.trim()); };
    rec.onend = () => { rec = null; el.classList.remove('on'); el.textContent = 'Diktieren'; };
    rec.start(); el.classList.add('on'); el.textContent = 'Diktat läuft, beenden';
  };

  // ---------- Fundstücke ----------
  /* Im Deutschen sind alle Substantive großgeschrieben, Großschreibung allein erkennt also keine Namen.
     Gezählt wird nur, was eindeutig ist: Anrede oder Titel vor dem Namen und ausdrückliche @Erwähnungen. */
  function names(list) {
    const cnt = new Map();
    list.forEach(e => {
      const seen = new Set();
      const add = (k) => { if (seen.has(k)) return; seen.add(k); if (!cnt.has(k)) cnt.set(k, []); cnt.get(k).push(e.id); };
      const t = S.textOf(e);
      t.replace(/\b(Frau|Herrn?|Dr\.|Prof\.)\s+((?:Dr\.\s+)?[A-ZÄÖÜ][a-zäöüß]+(?:-[A-ZÄÖÜ][a-zäöüß]+)?)/g, (m, title, n) => { add(`${title === 'Herrn' ? 'Herr' : title} ${n}`); return m; });
      t.replace(/(^|\s)@([A-ZÄÖÜ][\wäöüß-]+)/g, (m, pre, n) => { add('@' + n); return m; });
    });
    return [...cnt].sort((a, b) => b[1].length - a[1].length);
  }
  function links(list) {
    const out = new Map();
    list.forEach(e => (S.textOf(e).match(/https?:\/\/[^\s)<>\]"']+/g) || []).forEach(u => { u = u.replace(/[.,;:]+$/, ''); if (!out.has(u)) out.set(u, []); out.get(u).push(e.id); }));
    const byDom = new Map();
    [...out].forEach(([u, ids]) => { let d; try { d = new URL(u).hostname.replace(/^www\./, ''); } catch (_) { return; } if (!byDom.has(d)) byDom.set(d, []); byDom.get(d).push([u, ids]); });
    return [...byDom].sort((a, b) => b[1].length - a[1].length);
  }
  function quotes(list) {
    const out = [];
    list.forEach(e => { if (e.messages) return; const q = S.current(e).match(/^>\s?.+(?:\n>\s?.*)*/gm); (q || []).forEach(x => out.push({ e, q: x.replace(/^>\s?/gm, '').trim() })); S.current(e).replace(/[„"]([^"“”]{25,240})[“”"]/g, (m, t) => { out.push({ e, q: t }); return m; }); });
    return out.sort((a, b) => b.e.created - a.e.created);
  }
  function viewFunde() {
    const { esc, fmtDate, num } = A(), ui = A().ui, list = A().shown();
    const tab = ui.fundTab || 'namen';
    let html = '';
    if (tab === 'namen') {
      const n = names(list).slice(0, 200);
      html = n.length ? `<div class="pills">${n.map(([k, ids]) => `<button class="pill" data-act="fund-show" data-ids="${ids.join(',')}" data-l="${esc(k)}">${esc(k)} <b>${ids.length}</b></button>`).join('')}</div>` : '<div class="empty">Keine Namen gefunden. Erkannt werden „Frau …“, „Herr …“, „Dr. …“, „Prof. …“ und @Erwähnungen.</div>';
      $('#fundMeta').textContent = `${num(n.length)} Namen mit Anrede, Titel oder @`;
    } else if (tab === 'links') {
      const l = links(list); let k = 0;
      html = l.map(([d, us]) => { k += us.length; return `<h2 class="sub">${esc(d)} <small>${us.length}</small></h2>${us.map(([u, ids]) => `<div class="linkrow"><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 90))}</a><button class="link" data-act="fund-show" data-ids="${ids.join(',')}" data-l="${esc(d)}">${ids.length} Eintr${ids.length > 1 ? 'äge' : 'ag'}</button></div>`).join('')}`; }).join('') || '<div class="empty">Keine Links in den Einträgen.</div>';
      $('#fundMeta').textContent = `${num(k)} Links von ${num(l.length)} Seiten`;
    } else {
      const q = quotes(list);
      html = q.slice(0, 200).map(({ e, q: t }) => `<blockquote class="fq">${esc(t)}<footer><button class="link" data-id="${e.id}">${esc(S.titleOf(e))} · ${fmtDate(e.created)}</button></footer></blockquote>`).join('') || '<div class="empty">Keine Zitate. Zeilen mit &gt; oder Text in Anführungszeichen erscheinen hier.</div>';
      $('#fundMeta').textContent = `${num(q.length)} Zitate`;
    }
    $('#fundSegs').innerHTML = [['namen', 'Namen'], ['links', 'Links'], ['zitate', 'Zitate']].map(([k, l]) => `<button class="seg-btn ${tab === k ? 'on' : ''}" data-act="fund-tab" data-t="${k}">${l}</button>`).join('');
    $('#fundOut').innerHTML = html;
  }
  S.actions['fund-tab'] = (el, ds) => { A().ui.fundTab = ds.t; viewFunde(); };
  S.actions['fund-show'] = (el, ds) => S.UI.show({ ids: ds.ids.split(','), label: ds.l });
  S.findNames = names; S.findLinks = links; S.findQuotes = quotes;

  // ---------- Zusammenführen (Mehrfachauswahl) ----------
  S.actions['bulk-merge'] = () => {
    const list = [...S.selection].map(id => S.idx.byId.get(id)).filter(e => e && !e.messages).sort((a, b) => a.created - b.created);
    if (list.length < 2) return;
    const text = `# ${S.titleOf(list[0])} (zusammengeführt)\n\n` + list.map(e => `## ${S.titleOf(e)}\n*${new Date(e.created).toLocaleDateString('de-DE')}*\n\n${S.current(e).replace(/^#\s.*\n?/, '').trim()}`).join('\n\n');
    const n = S.makeEntry({ text, source: 'notiz', created: list[0].created });
    S.mutate(`${list.length} Einträge zusammengeführt`, d => { d.entries.push(n); d.entries.forEach(e => { if (list.some(x => x.id === e.id)) e.excluded = true; }); });
    S.selection.clear(); S.UI.openEntry(n.id);
  };

  // ---------- Änderungsverlauf, Wiederherstellen ----------
  function renderHistory() {
    const box = $('#histList'); if (!box) return;
    const { esc, fmtTime } = A(), h = S.history();
    box.innerHTML = h.length ? h.map(x => `<div class="frow"><span class="muted">${x.at ? fmtTime(x.at) : ''}</span><span>${esc(x.label)}</span><button class="link" data-act="undo-to" data-i="${x.i}">bis hierher zurück</button></div>`).join('') : '<p class="muted">Noch keine Änderungen in dieser Sitzung.</p>';
    const r = S.redoLabel(); $('#redoBtn').disabled = !r; $('#redoBtn').textContent = r ? `Wiederherstellen: ${r}` : 'Wiederherstellen';
  }
  S.actions['undo-to'] = (el, ds) => { S.undoTo(+ds.i); };
  S.actions['redo'] = () => S.redo();
  document.addEventListener('keydown', (ev) => {
    if ((ev.metaKey || ev.ctrlKey) && ev.shiftKey && ev.key.toLowerCase() === 'z' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { ev.preventDefault(); ev.stopImmediatePropagation(); S.redo(); }
    if ((ev.metaKey || ev.ctrlKey) && !ev.shiftKey && ev.key.toLowerCase() === 's' && document.activeElement.id === 'writer') { ev.preventDefault(); $('#saveWrite').click(); }
  }, true);

  // ---------- Einfügen aus der Zwischenablage ----------
  async function pasteNote(text) {
    text = String(text || '').trim(); if (!text) return false;
    const e = S.makeEntry({ text: /^\s*#/.test(text) ? text : `# ${text.split('\n')[0].slice(0, 70)}\n${text}`, source: 'notiz' });
    S.mutate('Aus der Zwischenablage', d => d.entries.push(e)); S.UI.openEntry(e.id); return true;
  }
  S.actions['paste'] = async (el) => { try { const t = await navigator.clipboard.readText(); if (!(await pasteNote(t))) el.textContent = 'Zwischenablage leer'; } catch (_) { el.textContent = 'Kein Zugriff, Strg V nutzen'; } };
  document.addEventListener('paste', (ev) => {
    if (A().ui.view !== 'hinzufügen' || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    const t = ev.clipboardData && ev.clipboardData.getData('text/plain'); if (t) { ev.preventDefault(); pasteNote(t); }
  });
  document.addEventListener('drop', (ev) => {
    if (!ev.dataTransfer || ev.dataTransfer.files.length) return;
    const t = ev.dataTransfer.getData('text/plain'); if (!t) return;
    ev.preventDefault(); document.body.classList.remove('dragging'); pasteNote(t);
  });
  document.addEventListener('dragover', (ev) => { if (ev.dataTransfer && [...ev.dataTransfer.types].includes('text/plain') && !ev.target.closest('textarea,input')) ev.preventDefault(); });

  // ---------- Kern: Zeitraffer und Legende ----------
  let replay = null;
  S.actions['kern-replay'] = (el) => {
    if (replay) { clearInterval(replay); replay = null; S.Kern.setLit(A().ui.lit); el.textContent = 'Zeitraffer'; return; }
    const list = S.visible().slice().sort((a, b) => a.created - b.created); if (!list.length) return;
    const t0 = list[0].created, t1 = list[list.length - 1].created, steps = 120; let k = 0;
    const lit = new Set(); el.textContent = 'Zeitraffer anhalten';
    replay = setInterval(() => {
      const until = t0 + (t1 - t0) * (++k / steps);
      list.forEach(e => { if (e.created <= until) lit.add(e.id); });
      S.Kern.setLit(new Set(lit));
      $('#replayDate').textContent = new Date(until).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
      if (k >= steps) { clearInterval(replay); replay = null; el.textContent = 'Zeitraffer'; setTimeout(() => { S.Kern.setLit(A().ui.lit); $('#replayDate').textContent = ''; }, 1500); }
    }, 60);
  };
  function legend() {
    const box = $('#kernLegend'); if (!box) return;
    const { esc } = A();
    box.innerHTML = S.db.folders.filter(f => !A().ui.space || f.space === A().ui.space).map(f => `<button data-act="legend" data-fid="${f.id}"><i style="background:${S.folderColor(f.id)}"></i>${esc(f.name)}</button>`).join('');
  }
  S.actions['legend'] = (el, ds) => { const ids = S.visible().filter(e => S.folderOf(e.id) === ds.fid).map(e => e.id); S.UI.show({ ids, label: S.folderName(ds.fid) }); };

  // ---------- Zeitachse: Gruppierung ----------
  S.actions['tl-group'] = (el, ds) => { A().ui.tlGroup = ds.g; A().render(); };
  function regroupTimeline() {
    const g = A().ui.tlGroup || 'tag', box = $('#timeline'); if (!box) return;
    $('#tlSegs').innerHTML = [['tag', 'Tage'], ['woche', 'Wochen'], ['monat', 'Monate']].map(([k, l]) => `<button class="seg-btn ${g === k ? 'on' : ''}" data-act="tl-group" data-g="${k}">${l}</button>`).join('');
    if (g === 'tag') return;
    const { esc, num } = A();
    const list = A().shown().slice().sort((a, b) => b.created - a.created).slice(0, 1500);
    const keyOf = (t) => { const d = new Date(t); if (g === 'monat') return dkey(t).slice(0, 7); const m = new Date(d); m.setHours(0, 0, 0, 0); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return dkey(m); };
    const lab = (k) => g === 'monat' ? new Date(k + '-01').toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }) : 'Woche ab ' + new Date(k + 'T00:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
    const groups = new Map(); list.forEach(e => { const k = keyOf(e.created); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(e); });
    box.innerHTML = [...groups].map(([k, es]) => {
      const byF = new Map(); es.forEach(e => { const f = S.folderOf(e.id); byF.set(f, (byF.get(f) || 0) + 1); });
      return `<section class="day"><header><h3>${esc(lab(k))}</h3><span>${num(es.length)}</span></header>
        <div class="fbar">${[...byF].sort((a, b) => b[1] - a[1]).map(([f, n]) => `<i style="flex:${n};background:${S.folderColor(f)}" title="${esc(S.folderName(f))}: ${n}"></i>`).join('')}</div>
        <div class="cards">${es.slice(0, 12).map(e => A().card(e, { compact: true })).join('')}${es.length > 12 ? `<p class="muted">und ${num(es.length - 12)} weitere</p>` : ''}</div></section>`;
    }).join('') || '<div class="empty">Keine Einträge.</div>';
  }

  // ---------- Einbau ----------
  S.hooks.ready.push(() => {
    A().VIEWS.funde = viewFunde;
    const wt = $('#wTools'); if (wt) wt.insertAdjacentHTML('beforeend', '<button class="seg-btn" data-act="dictate">Diktieren</button>');
    S.hooks.afterRender.push(() => {
      const v = A().ui.view;
      if (v === 'kern') {
        legend();
        const n = dueReviews().length, tb = $('#reviewBox');
        tb.hidden = !n; tb.innerHTML = n ? `<button class="link" data-act="reviews-show">${n} zur Wiedervorlage</button>` : '';
      }
      if (v === 'zeitachse') regroupTimeline();
      if (v === 'mehr') {
        renderHistory();
        $('#folderColors').innerHTML = S.db.folders.map(f => `<label class="fc"><input type="color" value="${/^#[0-9a-f]{6}$/i.test(S.folderColor(f.id)) ? S.folderColor(f.id) : '#d4af37'}" data-fcolor="${f.id}"> ${A().esc(f.name)}</label>`).join('') + (S.db.folders.some(f => f.color) ? '<button class="link" data-act="fcolor-reset">Alle zurücksetzen</button>' : '');
      }
    });
    document.addEventListener('change', (ev) => {
      const fid = ev.target.dataset && ev.target.dataset.fcolor; if (!fid) return;
      S.mutate('Ordnerfarbe', d => { const f = d.folders.find(x => x.id === fid); if (f) f.color = ev.target.value; });
    });
    S.actions['fcolor-reset'] = () => S.mutate('Ordnerfarben zurückgesetzt', d => d.folders.forEach(f => { delete f.color; }));
    A().render();
  });
})();
