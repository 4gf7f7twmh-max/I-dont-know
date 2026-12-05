/* Erweiterungen 15: Einbetten mit ![[Titel]], Verweise auf Abschnitte, Rechnen beim Tippen, Summen von Beträgen
   und Zeiten, Ausgaben je Monat, Schreibanstöße, Suche im Eintrag, Wörter je Tag, Zitat kopieren, Zeilenwerkzeuge,
   Eintrag als HTML, Zufall im Ordner, KI-Anbindung. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const wc = (t) => (String(t).match(/\S+/g) || []).length;
  const iso = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const fmtNum = (n, d = 6) => n.toLocaleString('de-DE', { maximumFractionDigits: d, useGrouping: false });
  const eur = (n) => n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
  const hm = (min) => `${Math.floor(min / 60)}:${String(Math.round(min % 60)).padStart(2, '0')} h`;

  // ---------- Rechnen ohne eval ----------
  const toNum = (s) => { s = s.replace(/\s/g, ''); if (s.includes(',') && s.includes('.')) s = s.replace(/\./g, '').replace(',', '.'); else if ((s.match(/\./g) || []).length > 1) { if (!/^\d{1,3}(\.\d{3})+$/.test(s)) return NaN; s = s.replace(/\./g, ''); } else s = s.replace(',', '.'); return parseFloat(s); };
  /** Grundrechenarten, Klammern, Potenz (^), Prozent (50% = 0,5). Komma oder Punkt als Dezimalzeichen. */
  S.calc = (expr) => {
    const src = String(expr).replace(/×/g, '*').replace(/÷/g, '/').replace(/:(?=\s*[\d(])/g, '/');
    const toks = src.match(/\d[\d.,]*|[-+*/^()%]|\S/g) || []; let i = 0;
    const peek = () => toks[i], next = () => toks[i++];
    const fail = () => { throw new Error('Ausdruck nicht verstanden'); };
    function atom() {
      const t = next(); if (t == null) fail();
      if (t === '(') { const v = sum(); if (next() !== ')') fail(); return post(v); }
      if (t === '-') return -atom();
      if (t === '+') return atom();
      if (/^\d/.test(t)) { const v = toNum(t); if (isNaN(v)) fail(); return post(v); }
      fail();
    }
    function post(v) { if (peek() === '%') { next(); return v / 100; } return v; }
    function pow() { const b = atom(); if (peek() === '^') { next(); return Math.pow(b, pow()); } return b; }
    function prod() { let v = pow(); while (peek() === '*' || peek() === '/') { const o = next(), r = pow(); v = o === '*' ? v * r : v / r; } return v; }
    function sum() { let v = prod(); while (peek() === '+' || peek() === '-') { const o = next(), r = prod(); v = o === '+' ? v + r : v - r; } return v; }
    const v = sum(); if (i < toks.length || !isFinite(v)) fail();
    return Math.round(v * 1e10) / 1e10;
  };
  function calcInput(ev) {
    if (ev.inputType !== 'insertText' || ev.data !== '=') return;
    const w = ev.target, pos = w.selectionStart, before = w.value.slice(0, pos);
    const m = before.match(/(?:^|[\s(:])(\(?[\d.,]+(?:\s*[-+*/×÷^%]\s*\(?[\d.,]+\)?%?|\s*[)%])+)\s*=$/); if (!m || !/[-+*/×÷^]/.test(m[1]) || /(?<!\d)\d{1,2}\.\d{1,2}\.(?!\d{3}(?!\d))/.test(m[1])) return;
    let v; try { v = S.calc(m[1]); } catch (_) { return; }
    const r = fmtNum(v); w.value = before + r + w.value.slice(pos); w.setSelectionRange(pos + r.length, pos + r.length); w.dispatchEvent(new Event('input'));
  }

  // ---------- Beträge und Zeiten summieren ----------
  const AMT = /(?:(-?\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|-?\d+(?:[.,]\d{1,2})?)\s?(?:€|EUR|Euro)(?![\wäöü])|(?:€|EUR)\s?(-?\d+(?:[.,]\d{1,2})?))/gi;
  const DUR = /(\d{1,3}):([0-5]\d)\s?h\b|(\d+(?:[.,]\d+)?)\s?(?:h|std\.?|stunden?)(?![\wäöü])|(\d+)\s?(?:min|minuten)(?![\wäöü])/gi;
  S.amountsOf = (text) => { const out = []; String(text).replace(AMT, (m, a, b) => { const v = toNum(a || b); if (!isNaN(v)) out.push(v); return m; }); return out; };
  S.durationsOf = (text) => { const out = []; String(text).replace(DUR, (m, h, mi, dec, mins) => { out.push(h != null ? +h * 60 + +mi : dec != null ? toNum(dec) * 60 : +mins); return m; }); return out; };
  S.sumsOf = (e) => { const t = S.current(e), a = S.amountsOf(t), d = S.durationsOf(t); return { betraege: a.length, summe: Math.round(a.reduce((x, y) => x + y, 0) * 100) / 100, zeiten: d.length, minuten: Math.round(d.reduce((x, y) => x + y, 0)) }; };
  S.spendByMonth = () => {
    const by = new Map();
    S.visible().forEach(e => { if (e.messages || S.AI.hidden(e)) return; const a = S.amountsOf(S.current(e)); if (!a.length) return; const k = iso(e.created).slice(0, 7); by.set(k, (by.get(k) || 0) + a.reduce((x, y) => x + y, 0)); });
    return [...by].sort((x, y) => x[0] < y[0] ? -1 : 1).map(([monat, summe]) => ({ monat, summe: Math.round(summe * 100) / 100 }));
  };

  // ---------- Einbetten und Abschnitte ----------
  const byTitle = (t) => { const id = S.idx.byTitle.get(String(t).trim().toLowerCase()); return id ? S.idx.byId.get(id) : null; };
  /** Abschnitt unter einer Überschrift bis zur nächsten gleich hohen oder höheren. */
  S.sectionOf = (text, head) => {
    const lines = String(text).split('\n'), h = head.trim().toLowerCase();
    const i = lines.findIndex(l => /^#{1,6}\s/.test(l) && l.replace(/^#+\s*/, '').trim().toLowerCase() === h); if (i < 0) return null;
    const lvl = lines[i].match(/^#+/)[0].length; let j = i + 1;
    while (j < lines.length && !(/^#{1,6}\s/.test(lines[j]) && lines[j].match(/^#+/)[0].length <= lvl)) j++;
    return lines.slice(i, j).join('\n');
  };
  function linkTarget(raw) { const [t, sec] = raw.split('#'); return { e: byTitle(t), sec: sec ? sec.trim() : null }; }
  function enhanceLinks(e, box) {
    const prose = box.querySelector('.prose'); if (!prose) return;
    prose.querySelectorAll('a.wl').forEach(a => {
      const raw = a.dataset.title || '', { e: t, sec } = linkTarget(raw);
      if (sec && t) { a.classList.remove('missing'); a.dataset.sec = sec; a.dataset.tid = t.id; if (a.textContent === raw) a.textContent = `${raw.split('#')[0].trim()} › ${sec}`; if (!S.sectionOf(S.current(t), sec)) a.classList.add('nosec'); }
      const prev = a.previousSibling;
      if (prev && prev.nodeType === 3 && prev.textContent.endsWith('!')) {
        prev.textContent = prev.textContent.slice(0, -1);
        if (!t) return;
        let txt = sec ? S.sectionOf(S.current(t), sec) : S.current(t).replace(/^#[^\n]*\n?/, '');
        if (txt == null) txt = `Abschnitt „${sec}“ nicht gefunden.`;
        txt = txt.replace(/!\[\[[^\]]+\]\]/g, '');
        const fig = document.createElement('figure'); fig.className = 'embed';
        fig.innerHTML = `<figcaption><a class="rel" data-id="${t.id}">${A().esc(S.titleOf(t))}${sec ? ' › ' + A().esc(sec) : ''}</a></figcaption><div>${A().md(txt.slice(0, 4000))}</div>`;
        const blockParent = a.closest('p') || a;
        if (blockParent.tagName === 'P' && blockParent.textContent.trim() === a.textContent.trim()) blockParent.replaceWith(fig); else a.replaceWith(fig);
      }
    });
  }
  // Abschnittsverweise öffnen das Ziel und springen zur Überschrift (vor dem allgemeinen Klick).
  document.addEventListener('click', (ev) => {
    const a = ev.target.closest && ev.target.closest('a.wl[data-sec]'); if (!a) return;
    ev.stopPropagation(); ev.preventDefault();
    const sec = a.dataset.sec.toLowerCase(); S.UI.openEntry(a.dataset.tid);
    setTimeout(() => { const h = [...document.querySelectorAll('#pEntry .prose h3, #pEntry .prose h4, #pEntry .prose h5, #pEntry .prose h6')].find(x => x.textContent.trim().toLowerCase() === sec); if (h) { h.scrollIntoView({ block: 'start' }); h.classList.add('flash'); setTimeout(() => h.classList.remove('flash'), 1600); } }, 60);
  }, true);

  // ---------- Suche im Eintrag ----------
  function noteFind(box) {
    const prose = box.querySelector('.prose'), q = $('#noteFind', box).value.trim(), out = $('#noteHits', box);
    prose.querySelectorAll('mark.nf').forEach(m => m.replaceWith(document.createTextNode(m.textContent))); prose.normalize();
    if (q.length < 2) { out.textContent = ''; return; }
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), nodes = [];
    const tw = document.createTreeWalker(prose, NodeFilter.SHOW_TEXT); let n; while ((n = tw.nextNode())) if (rx.test(n.textContent)) nodes.push(n);
    let count = 0;
    nodes.forEach(node => { const frag = document.createDocumentFragment(); let last = 0; node.textContent.replace(rx, (m, off) => { frag.append(node.textContent.slice(last, off)); const mk = document.createElement('mark'); mk.className = 'nf'; mk.textContent = m; frag.append(mk); last = off + m.length; count++; return m; }); frag.append(node.textContent.slice(last)); node.replaceWith(frag); });
    out.textContent = count ? `1 von ${count}` : 'keine Treffer'; out.dataset.i = 0;
    const first = prose.querySelector('mark.nf'); if (first) { first.classList.add('cur'); first.scrollIntoView({ block: 'center' }); }
  }
  function noteFindNext(box) {
    const ms = [...box.querySelectorAll('.prose mark.nf')]; if (!ms.length) return; const out = $('#noteHits', box);
    let i = (+out.dataset.i + 1) % ms.length; out.dataset.i = i; ms.forEach(m => m.classList.remove('cur')); ms[i].classList.add('cur'); ms[i].scrollIntoView({ block: 'center' }); out.textContent = `${i + 1} von ${ms.length}`;
  }

  // ---------- Zitat kopieren ----------
  let lastSel = '';
  document.addEventListener('selectionchange', () => { const s = window.getSelection(); if (!s || s.isCollapsed) return; const n = s.anchorNode && (s.anchorNode.nodeType === 3 ? s.anchorNode.parentNode : s.anchorNode); if (n && n.closest && n.closest('#pEntry .prose')) lastSel = s.toString().trim(); });
  S.quoteOf = (e, text) => `> ${String(text).trim().replace(/\n+/g, '\n> ')}\n>\n> aus [[${S.titleOf(e)}]], ${new Date(e.created).toLocaleDateString('de-DE')}`;
  S.actions['copy-quote'] = (el) => {
    const e = S.idx.byId.get(A().ui.openId); if (!e) return;
    const text = lastSel || S.current(e).replace(/^#[^\n]*\n?/, '').split(/\n\s*\n/).find(p => p.trim()) || '';
    const q = S.quoteOf(e, text); lastSel = '';
    (navigator.clipboard ? navigator.clipboard.writeText(q) : Promise.reject()).then(() => { el.textContent = 'Zitat kopiert'; }, () => { el.textContent = 'Kopieren nicht möglich'; });
  };

  // ---------- Eintrag als HTML ----------
  S.actions['entry-html'] = () => {
    const e = S.idx.byId.get(A().ui.openId); if (!e) return; const { esc } = A();
    const body = e.messages ? e.messages.map(m => `<p><b>${m.role === 'user' ? 'Du' : 'KI'}:</b></p>${A().md(m.text)}`).join('') : A().md(S.current(e));
    const html = `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>${esc(S.titleOf(e))}</title><style>body{font:17px/1.6 Georgia,serif;max-width:720px;margin:40px auto;padding:0 20px;color:#111}h1,h2,h3{font-weight:normal}code{background:#f2f2f2;padding:1px 4px}pre{background:#f2f2f2;padding:10px;overflow:auto}blockquote{border-left:3px solid #b8962e;margin:0;padding-left:14px;color:#444}img{max-width:100%}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px 8px}.copy{display:none}footer{margin-top:40px;color:#888;font-size:13px}</style></head><body>${body}<footer>${esc(S.titleOf(e))} · ${new Date(e.created).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })} · aus Sediment</footer></body></html>`;
    A().download(`${S.titleOf(e).replace(/[\\/:*?"<>|]+/g, '-').slice(0, 60) || 'eintrag'}.html`, html, 'text/html');
  };

  // ---------- Eintragsfeld ----------
  S.hooks.entryPanel.push((e, box) => {
    enhanceLinks(e, box);
    const acts = box.querySelector('.eactions');
    if (acts) acts.insertAdjacentHTML('beforeend', `${e.messages ? '' : '<button data-act="copy-quote" title="Markierten Text oder den ersten Absatz als Zitat mit Quelle kopieren">Als Zitat kopieren</button>'}<button data-act="entry-html">Als HTML</button>`);
    if (e.messages) return;
    const prose = box.querySelector('.prose'); if (!prose) return;
    const s = S.sumsOf(e);
    if (s.betraege > 1 || s.zeiten > 1) prose.insertAdjacentHTML('afterend', `<p class="sums">${s.betraege > 1 ? `Summe von ${s.betraege} Beträgen: <b>${eur(s.summe)}</b>` : ''}${s.betraege > 1 && s.zeiten > 1 ? ' · ' : ''}${s.zeiten > 1 ? `${s.zeiten} Zeitangaben: <b>${hm(s.minuten)}</b>` : ''}</p>`);
    if (wc(S.current(e)) > 120) {
      prose.insertAdjacentHTML('beforebegin', '<div class="notefind"><input id="noteFind" class="field" placeholder="Im Eintrag suchen"><span id="noteHits" class="muted"></span></div>');
      const inp = $('#noteFind', box); let t;
      inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => noteFind(box), 200); });
      inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); noteFindNext(box); } if (ev.key === 'Escape') { inp.value = ''; noteFind(box); } });
    }
  });

  // ---------- Schreibanstöße ----------
  S.PROMPTS = [
    'Was hat dich heute überrascht?', 'Welche Entscheidung schiebst du gerade vor dir her, und warum?', 'Beschreib einen Ort, an dem du dich gut konzentrieren kannst.',
    'Was hast du diese Woche gelernt, das du vor einem Monat nicht wusstest?', 'Welches Gespräch geht dir nicht aus dem Kopf?', 'Was würdest du anders machen, wenn du heute noch einmal anfangen könntest?',
    'Wofür hattest du zuletzt keine Zeit, obwohl es dir wichtig ist?', 'Welche Frage würdest du gern einer bestimmten Person stellen?', 'Was ist gerade schwieriger, als du gedacht hast?',
    'Schreib drei Dinge auf, die gut gelaufen sind, und eins, das nicht gut lief.', 'Welche Gewohnheit möchtest du loswerden?', 'Was hast du zuletzt gelesen, und was ist hängen geblieben?',
    'Wie sah dein Tag vor einem Jahr aus?', 'Was erklärst du anderen immer wieder? Schreib es einmal richtig auf.', 'Welche Annahme in deinem Projekt hast du nie überprüft?',
    'Was ist der nächste kleine Schritt, der sich in 20 Minuten erledigen lässt?', 'Wem bist du gerade dankbar, und hast du es der Person gesagt?', 'Welche Idee hast du verworfen, und war das richtig?',
    'Was würde ein Außenstehender an deiner Arbeit nicht verstehen?', 'Welches Problem löst du lieber morgen, und was kostet dich das heute?', 'Welche Zahl beschreibt deine Woche am besten?',
    'Was hat dich zuletzt geärgert, und was sagt das über dich?', 'Beschreib einen Fehler, aus dem du etwas gelernt hast.', 'Was müsstest du weglassen, um mehr Zeit für das Wichtige zu haben?',
    'Welche drei Begriffe aus deinem Fach würdest du einem Kind erklären, und wie?', 'Was steht auf deiner Liste schon zu lange?', 'Wann warst du zuletzt richtig vertieft?',
    'Was willst du in einem Jahr über diese Zeit sagen können?', 'Welches Werkzeug benutzt du täglich, und was stört dich daran?', 'Worüber würdest du gern einen langen Text schreiben?',
  ];
  S.actions['prompt'] = () => {
    const w = $('#writer'), p = S.PROMPTS[Math.floor(Math.random() * S.PROMPTS.length)];
    w.value = w.value.trim() ? `${w.value.replace(/\s+$/, '')}\n\n## ${p}\n` : `# ${p}\n\n`; w.focus(); w.setSelectionRange(w.value.length, w.value.length); w.dispatchEvent(new Event('input'));
  };

  // ---------- Zeilenwerkzeuge beim Schreiben ----------
  /** Wendet fn auf die markierten Zeilen an, ohne Auswahl auf den ganzen Text. */
  function onLines(fn, label) {
    const w = $('#writer'); let a = w.selectionStart, b = w.selectionEnd;
    if (a === b) { a = 0; b = w.value.length; } else { a = w.value.lastIndexOf('\n', a - 1) + 1; const nl = w.value.indexOf('\n', b - (w.value[b - 1] === '\n' ? 1 : 0)); b = nl < 0 ? w.value.length : nl; }
    const part = w.value.slice(a, b), res = fn(part); if (res === part) { flash(label + ': nichts zu ändern'); return; }
    w.value = w.value.slice(0, a) + res + w.value.slice(b); w.setSelectionRange(a, a + res.length); w.focus(); w.dispatchEvent(new Event('input')); flash(label);
  }
  function flash(t) { const s = $('#lineMsg'); if (!s) return; s.textContent = t; clearTimeout(flash.t); flash.t = setTimeout(() => { s.textContent = ''; }, 2500); }
  S.tidyText = (t) => t.replace(/[ \t]+$/gm, '').replace(/^[•·▪◦–]\s*/gm, '- ').replace(/(\S) {2,}(?=\S)/g, '$1 ').replace(/\n{3,}/g, '\n\n').replace(/^\s+|\s+$/g, '');
  S.sortLines = (t) => { const ls = t.split('\n'); const head = /^#/.test(ls[0]) && ls.length > 1 ? [ls.shift()] : []; return [...head, ...ls.filter(l => l.trim()).sort((x, y) => x.replace(/^\s*([-*]\s+(\[[ xX]\]\s+)?|\d+\.\s+)/, '').localeCompare(y.replace(/^\s*([-*]\s+(\[[ xX]\]\s+)?|\d+\.\s+)/, ''), 'de', { numeric: true }))].join('\n'); };
  S.dedupeLines = (t) => { const seen = new Set(); return t.split('\n').filter(l => { const k = l.trim().toLowerCase(); if (!k) return true; if (seen.has(k)) return false; seen.add(k); return true; }).join('\n'); };
  S.toggleList = (t) => {
    const ls = t.split('\n'), filled = ls.filter(l => l.trim());
    if (filled.every(l => /^\s*[-*]\s+/.test(l) && !/^\s*[-*]\s+\[/.test(l))) { let n = 0; return ls.map(l => l.trim() ? l.replace(/^(\s*)[-*]\s+/, (m, sp) => `${sp}${++n}. `) : l).join('\n'); }
    if (filled.every(l => /^\s*\d+\.\s+/.test(l))) return ls.map(l => l.replace(/^(\s*)\d+\.\s+/, '$1')).join('\n');
    return ls.map(l => l.trim() ? `- ${l.replace(/^\s*/, '')}` : l).join('\n');
  };
  S.actions['tidy'] = () => onLines(S.tidyText, 'Aufgeräumt');
  S.actions['sort-lines'] = () => onLines(S.sortLines, 'Sortiert');
  S.actions['dedupe-lines'] = () => onLines(S.dedupeLines, 'Doppelte Zeilen entfernt');
  S.actions['toggle-list'] = () => onLines(S.toggleList, 'Liste umgestellt');

  // ---------- Statistik: Wörter je Tag, Ausgaben je Monat ----------
  S.wordsPerDay = (days = 30) => {
    const keys = Array.from({ length: days }, (_, i) => A().dayKey(Date.now() - (days - 1 - i) * 864e5)), set = new Set(keys), by = Object.fromEntries(keys.map(k => [k, 0]));
    S.idx.active.forEach(e => {
      if (e.messages) return; const k0 = A().dayKey(e.created);
      if (set.has(k0)) by[k0] += wc(e.original);
      let prev = e.original; e.versions.forEach(v => { const k = A().dayKey(v.at); if (set.has(k)) by[k] += Math.max(0, wc(v.text) - wc(prev)); prev = v.text; });
    });
    return keys.map(k => ({ tag: k, woerter: by[k] }));
  };
  function statCalc() {
    const out = $('#statOut'); if (!out || $('#wordsDay')) return; const { num } = A();
    const wd = S.wordsPerDay(), max = Math.max(1, ...wd.map(x => x.woerter)), total = wd.reduce((a, x) => a + x.woerter, 0);
    let h = `<h2 class="sub" id="wordsDay">Geschriebene Wörter, letzte 30 Tage</h2><div class="fbars wbars">${wd.map(x => `<div title="${x.tag}: ${x.woerter} Wörter"><i style="height:${Math.round(x.woerter / max * 100)}%"></i><small>${+x.tag.slice(8) % 5 === 0 || x === wd[wd.length - 1] ? +x.tag.slice(8) : ''}</small></div>`).join('')}</div><p class="muted">${num(total)} Wörter, an ${wd.filter(x => x.woerter).length} von 30 Tagen</p>`;
    const sp = S.spendByMonth();
    if (sp.length) h += `<h2 class="sub">Beträge je Monat</h2><p class="hint">Summe aller Angaben mit € oder EUR in den Notizen des Monats.</p>${sp.slice(-12).map(x => `<div class="frow"><span>${new Date(x.monat + '-15').toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}</span><b>${eur(x.summe)}</b></div>`).join('')}`;
    out.insertAdjacentHTML('beforeend', h);
  }

  // ---------- Zufall im Ordner ----------
  function akteRandom() { const head = $('#akten .akte-head'); if (!head || $('#akteRandom')) return; head.insertAdjacentHTML('beforeend', '<button id="akteRandom" class="link" data-act="akte-random">Zufälliger Eintrag aus diesem Ordner</button>'); }
  S.actions['akte-random'] = () => { const f = A().ui.akte, l = S.visible().filter(e => S.folderOf(e.id) === f); if (l.length) S.UI.openEntry(l[Math.floor(Math.random() * l.length)].id); };

  // ---------- KI ----------
  const R = S.AI.run;
  R.rechnen = (a) => { try { const v = S.calc(a.ausdruck || ''); return { ergebnis: v, text: fmtNum(v) }; } catch (e) { return { fehler: e.message }; } };
  R.summen = (a) => { const e = S.idx.byId.get(a.id); if (!e || S.AI.hidden(e)) return { fehler: 'Eintrag nicht gefunden' }; const s = S.sumsOf(e); return { titel: S.titleOf(e), betraege: s.betraege, summe_euro: s.summe, zeitangaben: s.zeiten, minuten: s.minuten, stunden: hm(s.minuten) }; };
  R.schreibanstoss = () => ({ anstoss: S.PROMPTS[Math.floor(Math.random() * S.PROMPTS.length)] });
  R.abschnitt = (a) => { const e = S.idx.byId.get(a.id) || byTitle(a.titel || ''); if (!e || S.AI.hidden(e)) return { fehler: 'Eintrag nicht gefunden' }; const s = S.sectionOf(S.current(e), a.ueberschrift || ''); return s ? { titel: S.titleOf(e), abschnitt: s } : { fehler: 'Überschrift nicht gefunden', ueberschriften: S.current(e).split('\n').filter(l => /^#{1,6}\s/.test(l)).map(l => l.replace(/^#+\s*/, '')) }; };
  S.AI.localExtra.push((t, low, ctx) => {
    const m = t.match(/^(?:rechne|berechne|was (?:ist|ergibt))\s+(.+?)\s*\??$/i);
    if (m && /\d/.test(m[1]) && /[-+*/×÷^%:]/.test(m[1])) { const r = R.rechnen({ ausdruck: m[1].replace(/\s*=\s*$/, '') }); return r.fehler ? `${r.fehler}.` : `${m[1].trim()} = ${r.text}`; }
    if (/^(summe|summiere|summen|wie viel (habe ich ausgegeben|kostet das( alles)?))\??$/.test(low)) { if (!ctx.openId) return 'Öffne zuerst einen Eintrag.'; const r = R.summen({ id: ctx.openId }); if (r.fehler) return r.fehler; return r.betraege || r.zeitangaben ? [r.betraege ? `${r.betraege} Beträge, zusammen ${eur(r.summe_euro)}` : '', r.zeitangaben ? `${r.zeitangaben} Zeitangaben, zusammen ${r.stunden}` : ''].filter(Boolean).join('; ') + '.' : 'In diesem Eintrag stehen keine Beträge oder Zeitangaben.'; }
    if (/^(schreibansto(ß|ss)|gib mir einen schreibansto(ß|ss)|worüber soll ich schreiben)\??$/.test(low)) return R.schreibanstoss().anstoss;
    return null;
  });

  // ---------- Einbau ----------
  S.hooks.ready.push(() => {
    const w = $('#writer'); w.addEventListener('input', calcInput);
    const wt = $('#wTools'); if (wt) wt.insertAdjacentHTML('beforeend', '<button class="seg-btn" data-act="prompt" title="Zufällige Frage als Einstieg">Schreibanstoß</button><button class="seg-btn" data-act="tidy" title="Leerzeichen am Zeilenende, doppelte Leerzeilen und Aufzählungszeichen bereinigen">Aufräumen</button><button class="seg-btn" data-act="sort-lines" title="Markierte Zeilen alphabetisch sortieren">Zeilen sortieren</button><button class="seg-btn" data-act="dedupe-lines">Doppelte Zeilen weg</button><button class="seg-btn" data-act="toggle-list" title="Zeilen zur Aufzählung, Aufzählung zur nummerierten Liste und zurück">Liste</button><span id="lineMsg" class="muted"></span>');
    S.hooks.afterRender.push(() => { const v = A().ui.view; if (v === 'statistik') statCalc(); if (v === 'akten') akteRandom(); });
    A().render();
  });
})();
