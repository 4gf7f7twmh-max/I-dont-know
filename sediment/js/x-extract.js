/* Erweiterungen 16: Fundstücke für E-Mail-Adressen, Telefonnummern, Orte und Abkürzungen, Geburtstage,
   Überschriften nummerieren, Inhaltsverzeichnis, Typografie, Notizen vergleichen, Gliederung als Mindmap,
   Papierkorb, Speicherplatz, ablenkungsfreies Schreiben, KI-Anbindung. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const group = (pairs) => { const m = new Map(); pairs.forEach(([k, id, extra]) => { if (!m.has(k)) m.set(k, { ids: new Set(), extra }); m.get(k).ids.add(id); }); return [...m].map(([k, v]) => ({ k, ids: [...v.ids], extra: v.extra })).sort((a, b) => b.ids.length - a.ids.length || a.k.localeCompare(b.k, 'de')); };
  const notes = () => A().shown().filter(e => !S.AI.hidden(e));

  // ---------- Fundstücke: E-Mail, Telefon, Orte, Abkürzungen ----------
  S.emailsOf = (t) => [...new Set((String(t).match(/\b[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}\b/gi) || []).map(x => x.toLowerCase()))];
  /** Telefonnummern mit Vorwahl: +49 30 1234567, 030 / 123 45 67, 0171-1234567. Datumsangaben und kurze Zahlen fallen heraus. */
  S.phonesOf = (t) => {
    const out = new Set();
    String(t).replace(/(?:^|[\s:(])((?:\+\d{1,3}[\s-]?(?:\(0\))?[\s-]?\d{1,5}|0\d{2,5})(?:[\s/-]?\d{2,}){1,4})(?=$|[\s),.;])/gm, (m, n) => { const d = n.replace(/\D/g, ''); if (d.length >= 7 && d.length <= 15 && !/^\d{1,2}\.\d{1,2}\./.test(n)) out.add(n.trim()); return m; });
    return [...out];
  };
  S.placesOf = (t) => { const out = []; String(t).replace(/^\s*(?:[-*]\s+)?(?:Ort|Orte|Adresse|Treffpunkt|Wo|Location)\s*:\s*(.{2,80})$/gim, (m, p) => { out.push(p.trim().replace(/[.;]$/, '')); return m; }); return out; };
  /** Abkürzungen aus „Erklärung (ABK)“ oder „ABK (Erklärung)“. */
  S.abbrevsOf = (t) => {
    const out = [];
    String(t).replace(/\b([A-ZÄÖÜ][A-ZÄÖÜ0-9]{1,6})[ \t]*\(([^()\n]{3,60})\)/g, (m, a, x) => { if (!/^[A-ZÄÖÜ0-9 ]+$/.test(x)) out.push([a, x.trim()]); return m; });
    String(t).replace(/((?:[\p{L}-]+[ \t]+){0,6}[\p{L}-]+)[ \t]*\(([A-ZÄÖÜ][A-ZÄÖÜ0-9]{1,6})\)/gu, (m, x, a) => {
      const words = x.trim().split(/[ \t]+/), small = /^(für|und|der|die|das|des|von|of|and|the|im|in|zur|zum)$/i;
      for (let k = 1; k <= words.length; k++) { const cand = words.slice(-k); if (small.test(cand[0])) continue; const ini = cand.filter(w => !small.test(w)).map(w => w[0].toUpperCase()).join(''); if (ini === a.replace(/\d/g, '')) { out.push([a, cand.join(' ')]); return m; } }
      const last = words[words.length - 1]; if (last[0].toUpperCase() === a[0] && last.length > a.length) out.push([a, last]);
      return m;
    });
    return out;
  };
  const FUND = {
    mails: ['E-Mail', () => group(notes().flatMap(e => S.emailsOf(S.textOf(e)).map(m => [m, e.id])))],
    tel: ['Telefon', () => group(notes().flatMap(e => S.phonesOf(S.textOf(e)).map(m => [m.replace(/[\s/-]+/g, ' '), e.id])))],
    orte: ['Orte', () => group(notes().flatMap(e => e.messages ? [] : S.placesOf(S.current(e)).map(p => [p, e.id])))],
    abk: ['Abkürzungen', () => group(notes().flatMap(e => S.abbrevsOf(S.textOf(e)).map(([a, x]) => [a, e.id, x])))],
  };
  function fundExtra() {
    const segs = $('#fundSegs'); if (!segs) return; const tab = A().ui.fundTab || 'namen', { esc, num } = A();
    Object.entries(FUND).forEach(([k, [l]]) => { if (!segs.querySelector(`[data-t="${k}"]`)) segs.insertAdjacentHTML('beforeend', `<button class="seg-btn ${tab === k ? 'on' : ''}" data-act="fund-tab" data-t="${k}">${l}</button>`); });
    if (!FUND[tab]) return;
    const rows = FUND[tab][1]();
    const val = (r) => tab === 'mails' ? `<a href="mailto:${esc(r.k)}">${esc(r.k)}</a>` : tab === 'tel' ? `<a href="tel:${esc(r.k.replace(/\s/g, ''))}">${esc(r.k)}</a>` : tab === 'abk' ? `<b>${esc(r.k)}</b> <span class="muted">${esc(r.extra)}</span>` : esc(r.k);
    $('#fundMeta').textContent = `${num(rows.length)} ${FUND[tab][0]}`;
    $('#fundOut').innerHTML = rows.length ? rows.slice(0, 300).map(r => `<div class="frow"><span>${val(r)}</span><button class="link" data-act="fund-show" data-ids="${r.ids.join(',')}" data-l="${esc(r.k)}">${r.ids.length} ${r.ids.length === 1 ? 'Eintrag' : 'Einträge'}</button></div>`).join('') : `<div class="empty">${{ mails: 'Keine E-Mail-Adressen gefunden.', tel: 'Keine Telefonnummern mit Vorwahl gefunden.', orte: 'Keine Orte. Zeilen wie <code>Ort: Stadtbibliothek</code> oder <code>Adresse: …</code> erscheinen hier.', abk: 'Keine Abkürzungen. Sediment erkennt <code>Abkürzung (Erklärung)</code> und <code>Erklärung (ABK)</code>.' }[tab]}</div>`;
  }
  const ft = S.actions['fund-tab']; S.actions['fund-tab'] = (el, ds, ev) => { ft(el, ds, ev); fundExtra(); };

  // ---------- Geburtstage ----------
  /** „Geburtstag: 12.03.1990“, „Geburtstag: 12.3.“, „Geburtstag: 1990-03-12“. Name ist der Titel oder der Text vor dem Doppelpunkt. */
  S.birthdays = () => {
    const out = [];
    S.visible().forEach(e => {
      if (e.messages || S.AI.hidden(e)) return;
      S.current(e).split('\n').forEach(l => {
        const m = l.match(/^\s*(?:[-*]\s+)?(?:(.{2,40}?)\s*[–-]\s*)?(?:Geburtstag|Geb\.|geboren)\s*(?:am|:)?\s*(?:(\d{1,2})\.\s?(\d{1,2})\.(\d{4})?|(\d{4})-(\d\d)-(\d\d))/i); if (!m) return;
        const d = +(m[2] || m[7]), mo = +(m[3] || m[6]), y = +(m[4] || m[5]) || null; if (!(d >= 1 && d <= 31 && mo >= 1 && mo <= 12)) return;
        out.push({ name: (m[1] || S.titleOf(e)).trim(), tag: d, monat: mo, jahr: y, id: e.id });
      });
    });
    return out;
  };
  const nextBirthday = (b) => { const t0 = today0(), y = new Date(t0).getFullYear(); let t = new Date(y, b.monat - 1, b.tag).getTime(); if (t < t0) t = new Date(y + 1, b.monat - 1, b.tag).getTime(); return t; };
  S.upcomingBirthdays = (days = 30) => S.birthdays().map(b => { const t = nextBirthday(b); return { ...b, t, alter: b.jahr ? new Date(t).getFullYear() - b.jahr : null }; }).filter(b => b.t - today0() < days * 864e5).sort((a, b) => a.t - b.t);
  if (S.upcoming) { const up0 = S.upcoming; S.upcoming = (days = 30) => [...up0(days), ...S.upcomingBirthdays(days).map(b => ({ t: b.t, art: 'Geburtstag', text: b.name + (b.alter ? ` wird ${b.alter}` : ''), id: b.id }))].sort((a, b) => a.t - b.t); }
  function calBirthdays() {
    document.querySelectorAll('#calGrid .cday[data-k]').forEach(c => { if (c.querySelector('.bday')) return; const k = c.dataset.k; const has = S.birthdays().some(b => k.slice(5) === `${String(b.monat).padStart(2, '0')}-${String(b.tag).padStart(2, '0')}`); if (has) { const cm = c.querySelector('.cm'); (cm || c).insertAdjacentHTML('beforeend', '<i class="bday" title="Geburtstag"></i>'); } });
  }

  ['cal-prev', 'cal-next', 'cal-mode', 'cal-day', 'cal-today'].forEach(k => { const f = S.actions[k]; if (f) S.actions[k] = (...a) => { const r = f(...a); calBirthdays(); return r; }; });

  // ---------- Schreibwerkzeuge ----------
  S.numberHeadings = (t) => {
    const lines = t.split('\n'), heads = lines.filter(l => /^#{2,6}\s/.test(l));
    if (!heads.length) return t;
    if (heads.every(l => /^#{2,6}\s+\d+(\.\d+)*\s/.test(l))) return lines.map(l => /^#{2,6}\s/.test(l) ? l.replace(/^(#{2,6}\s+)\d+(\.\d+)*\s+/, '$1') : l).join('\n');
    const cnt = [0, 0, 0, 0, 0]; let inCode = false;
    return lines.map(l => { if (/^```/.test(l)) inCode = !inCode; const m = !inCode && l.match(/^(#{2,6})\s+(.*)$/); if (!m) return l; const lv = m[1].length - 2; cnt[lv]++; for (let i = lv + 1; i < cnt.length; i++) cnt[i] = 0; const num = cnt.slice(0, lv + 1).map(x => x || 1).join('.'); return `${m[1]} ${num} ${m[2].replace(/^\d+(\.\d+)*\s+/, '')}`; }).join('\n');
  };
  S.tocOf = (t) => { const heads = t.split('\n').filter(l => /^#{2,4}\s/.test(l)); if (!heads.length) return ''; return '**Inhalt**\n\n' + heads.map(l => { const lv = l.match(/^#+/)[0].length - 2; return `${'  '.repeat(lv)}- ${l.replace(/^#+\s*/, '')}`; }).join('\n'); };
  S.typography = (t) => {
    const parts = String(t).split(/(```[\s\S]*?```|`[^`\n]*`)/);
    return parts.map((p, i) => i % 2 ? p : p
      .replace(/(^|[\s(\[„])"(?=\S)/gm, '$1„').replace(/(\S)"(?=$|[\s).,;:!?\]])/gm, '$1“').replace(/„([^"“\n]*)"/g, '„$1“')
      .replace(/(\p{L})'(\p{L})/gu, '$1’$2').replace(/(\s)'(n|s)\b/g, '$1’$2')
      .replace(/\.{3}/g, '…').replace(/(\d) ?- ?(\d)/g, (m, a, b) => `${a}–${b}`)).join('');
  };
  function writerApply(fn, label) {
    const w = $('#writer'), v = w.value, r = fn(v); const msg = $('#lineMsg');
    if (r === v || r === '') { if (msg) msg.textContent = label + ': nichts zu ändern'; return; }
    w.value = r; w.focus(); w.dispatchEvent(new Event('input')); if (msg) msg.textContent = label;
  }
  S.actions['num-heads'] = () => writerApply(S.numberHeadings, 'Überschriften nummeriert');
  S.actions['typo'] = () => writerApply(S.typography, 'Typografie korrigiert');
  S.actions['toc'] = () => {
    const w = $('#writer'), toc = S.tocOf(w.value), msg = $('#lineMsg'); if (!toc) { if (msg) msg.textContent = 'Keine Überschriften ab ##'; return; }
    const lines = w.value.split('\n'), clean = w.value.replace(/\*\*Inhalt\*\*\n\n(?:\s*- .*\n?)+\n?/, ''), cl = clean.split('\n');
    const at = /^#\s/.test(cl[0]) ? 1 : 0; cl.splice(at, 0, (at ? '\n' : '') + toc + '\n'); w.value = cl.join('\n').replace(/\n{3,}/g, '\n\n'); w.dispatchEvent(new Event('input')); if (msg) msg.textContent = lines.length ? 'Inhaltsverzeichnis eingefügt' : '';
  };
  S.actions['zen'] = (el) => { const on = !document.body.classList.contains('zen'); document.body.classList.toggle('zen', on); document.querySelectorAll('[data-act="zen"]').forEach(b => b.classList.toggle('on', on)); if (on) $('#writer').focus(); };
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && document.body.classList.contains('zen')) S.actions['zen'](); });

  // ---------- Notizen vergleichen ----------
  S.compareNotes = (a, b) => { const d = S.diffWords(S.current(a), S.current(b)); const cnt = (op) => d.filter(p => p[0] === op).reduce((s, p) => s + (p[1].match(/\S+/g) || []).length, 0); return { diff: d, nur_links: cnt('-'), nur_rechts: cnt('+'), gemeinsam: cnt('=') }; };
  S.actions['cmp-open'] = () => {
    const e = S.idx.byId.get(A().ui.openId), box = $('#cmpBox'); if (!e || !box) return; const { esc } = A();
    const cand = [...(S.idx.related.get(e.id) || []).map(r => S.idx.byId.get(r.id)), ...S.visible()].filter((x, i, arr) => x && x.id !== e.id && !x.messages && arr.indexOf(x) === i).slice(0, 300);
    box.innerHTML = `<div class="row wrap"><select id="cmpSel" class="field">${cand.map(x => `<option value="${x.id}">${esc(S.titleOf(x))}</option>`).join('')}</select><button data-act="cmp-run">Vergleichen</button></div><div id="cmpOut"></div>`;
  };
  S.actions['cmp-run'] = () => {
    const a = S.idx.byId.get(A().ui.openId), b = S.idx.byId.get($('#cmpSel').value); if (!a || !b) return; const { esc } = A(), r = S.compareNotes(a, b);
    $('#cmpOut').innerHTML = `<div class="diffhead">„${esc(S.titleOf(a))}“ gegenüber „${esc(S.titleOf(b))}“: <ins>+${r.nur_rechts}</ins> <del>−${r.nur_links}</del>, ${r.gemeinsam} Wörter gemeinsam</div><div class="diff">${r.diff.map(([op, t]) => op === '=' ? esc(t) : op === '+' ? `<ins>${esc(t)}</ins>` : `<del>${esc(t)}</del>`).join('')}</div>`;
  };

  // ---------- Gliederung als Mindmap ----------
  S.outlineTree = (text, title) => {
    const root = { t: title, c: [], lv: 1 }, stack = [root]; let inCode = false;
    String(text).split('\n').forEach(l => { if (/^```/.test(l)) inCode = !inCode; const m = !inCode && l.match(/^(#{2,4})\s+(.*)$/); if (!m) return; const node = { t: m[2].trim(), c: [], lv: m[1].length }; while (stack.length > 1 && stack[stack.length - 1].lv >= node.lv) stack.pop(); stack[stack.length - 1].c.push(node); stack.push(node); });
    return root;
  };
  function mindmap(tree) {
    const leaves = []; const walk = (n, d) => { n.d = d; if (!n.c.length) leaves.push(n); n.c.forEach(c => walk(c, d + 1)); }; walk(tree, 0);
    const depth = Math.max(...leaves.map(l => l.d)), W = 340, rowH = 26, H = Math.max(80, leaves.length * rowH + 20), colW = (W - 120) / Math.max(1, depth);
    leaves.forEach((l, i) => { l.y = 20 + i * rowH; });
    const setY = (n) => { if (n.c.length) { n.c.forEach(setY); n.y = (n.c[0].y + n.c[n.c.length - 1].y) / 2; } }; setY(tree);
    const esc = A().esc, cut = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s; let lines = '', labels = '';
    const draw = (n) => { const x = 10 + n.d * colW; n.c.forEach(c => { const cx = 10 + c.d * colW; lines += `<path d="M${x + 4} ${n.y} C ${(x + cx) / 2} ${n.y}, ${(x + cx) / 2} ${c.y}, ${cx - 4} ${c.y}"/>`; draw(c); }); labels += `<circle cx="${x}" cy="${n.y}" r="${n.d ? 3 : 5}"/><text x="${x + 7}" y="${n.y - 5}" class="${n.d ? '' : 'root'}">${esc(cut(n.t, n.d ? 22 : 30))}</text>`; };
    draw(tree);
    return `<details class="mindmap"><summary>Gliederung als Mindmap</summary><svg viewBox="0 0 ${W} ${H}" width="100%">${lines}${labels}</svg></details>`;
  }

  // ---------- Papierkorb ----------
  S.trash = () => S.db.entries.filter(e => e.trashed).sort((a, b) => b.trashed - a.trashed);
  S.trashEntry = (id) => S.mutate('In den Papierkorb', d => { const e = d.entries.find(x => x.id === id); if (e) e.trashed = Date.now(); });
  S.restoreEntry = (id) => S.mutate('Wiederhergestellt', d => { const e = d.entries.find(x => x.id === id); if (e) delete e.trashed; });
  S.purgeEntries = (ids) => S.mutate(ids.length === 1 ? 'Endgültig gelöscht' : 'Papierkorb geleert', d => { const set = new Set(ids); d.entries = d.entries.filter(e => !(set.has(e.id) && e.trashed)); ids.forEach(id => { delete d.derived[id]; }); if (d.pins) d.pins = d.pins.filter(x => !set.has(x)); });
  S.actions['trash'] = () => { const id = A().ui.openId; if (!id) return; S.trashEntry(id); A().ui.openId = null; A().render(); };
  S.actions['trash-restore'] = (el, ds) => { S.restoreEntry(ds.tid); renderTrash(); };
  S.actions['trash-purge'] = (el, ds) => { if (!confirm('Endgültig löschen? Das lässt sich nur mit „Rückgängig“ zurückholen, solange Sediment offen ist.')) return; S.purgeEntries([ds.tid]); renderTrash(); };
  S.actions['trash-empty'] = () => { const ids = S.trash().map(e => e.id); if (!ids.length || !confirm(`${ids.length} Einträge endgültig löschen?`)) return; S.purgeEntries(ids); renderTrash(); };
  function renderTrash() {
    const box = $('#trashOut'); if (!box) return; const t = S.trash(), { esc, fmtDate } = A();
    box.innerHTML = t.length ? t.slice(0, 200).map(e => `<div class="frow"><span>${esc(S.titleOf(e))} <small class="muted">weggeworfen ${fmtDate(e.trashed)}</small></span><span><button class="link" data-act="trash-restore" data-tid="${e.id}">wiederherstellen</button> <button class="link danger" data-act="trash-purge" data-tid="${e.id}">löschen</button></span></div>`).join('') + `<div class="row"><button data-act="trash-empty">Papierkorb leeren (${t.length})</button></div>` : '<p class="muted">Der Papierkorb ist leer.</p>';
  }

  // ---------- Speicherplatz ----------
  const kb = (n) => n > 1048576 ? (n / 1048576).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' MB' : Math.round(n / 1024).toLocaleString('de-DE') + ' KB';
  S.storageInfo = async () => {
    const size = new Blob([JSON.stringify(S.db)]).size, img = S.db.entries.reduce((s, e) => s + ((S.current(e).match(/data:image\/[^)]+/g) || []).join('').length), 0);
    let quota = null, usage = null; try { if (navigator.storage && navigator.storage.estimate) { const est = await navigator.storage.estimate(); quota = est.quota; usage = est.usage; } } catch (_) { }
    return { daten: size, bilder: img, belegt: usage, frei: quota != null && usage != null ? quota - usage : null, eintraege: S.db.entries.length };
  };
  async function renderStorage() {
    const box = $('#storageOut'); if (!box || box.dataset.done) return; box.dataset.done = 1; const s = await S.storageInfo();
    box.innerHTML = `<div class="frow"><span>Daten von Sediment</span><b>${kb(s.daten)}</b></div><div class="frow"><span>davon eingebettete Bilder</span><b>${kb(s.bilder)}</b></div>${s.belegt != null ? `<div class="frow"><span>Vom Browser belegt</span><b>${kb(s.belegt)}</b></div><div class="frow"><span>Noch verfügbar</span><b>${kb(s.frei)}</b></div>` : ''}<p class="muted">${s.eintraege} Einträge einschließlich Papierkorb und ausgeblendeter.</p>`;
  }

  // ---------- Eintragsfeld ----------
  S.hooks.entryPanel.push((e, box) => {
    const acts = box.querySelector('.eactions');
    if (acts) acts.insertAdjacentHTML('beforeend', `${e.messages ? '' : '<button data-act="cmp-open">Mit Notiz vergleichen</button>'}<button data-act="trash" class="danger">In den Papierkorb</button>`);
    if (acts && !e.messages) acts.insertAdjacentHTML('afterend', '<div id="cmpBox"></div>');
    if (e.messages) return;
    const tree = S.outlineTree(S.current(e), S.titleOf(e)), n = (function c(x) { return x.c.length + x.c.reduce((s, y) => s + c(y), 0); })(tree);
    const prose = box.querySelector('.prose'); if (n >= 3 && prose) prose.insertAdjacentHTML('beforebegin', mindmap(tree));
  });

  // ---------- Suchoperatoren ----------
  const pq0 = S.parseQuery;
  S.parseQuery = (q) => {
    const tests = [];
    const rest = String(q || '').replace(/(^|\s)(-?)hat:(email|e-mail|telefon|ort|geburtstag)\b/gi, (m, pre, neg, k) => {
      const f = { email: S.emailsOf, 'e-mail': S.emailsOf, telefon: S.phonesOf, ort: S.placesOf, geburtstag: (t) => /(?:Geburtstag|Geb\.|geboren)\s*(?:am|:)?\s*\d/i.test(t) ? [1] : [] }[k.toLowerCase()];
      const t = (e) => f(S.textOf(e)).length > 0; tests.push(neg ? (e) => !t(e) : t); return pre || ' ';
    });
    const r = pq0(rest); if (!tests.length) return r; const all = r.test ? [r.test, ...tests] : tests;
    return { text: r.text, test: (e) => all.every(f => f(e)) };
  };

  // ---------- KI ----------
  const R = S.AI.run;
  R.kontakte = () => ({ email: FUND.mails[1]().slice(0, 60).map(x => ({ adresse: x.k, eintraege: x.ids.length })), telefon: FUND.tel[1]().slice(0, 60).map(x => ({ nummer: x.k, eintraege: x.ids.length })), orte: FUND.orte[1]().slice(0, 60).map(x => ({ ort: x.k, eintraege: x.ids.length })) });
  R.geburtstage = (a) => ({ geburtstage: S.upcomingBirthdays(Math.min(366, +a.tage || 366)).map(b => ({ name: b.name, datum: `${String(b.tag).padStart(2, '0')}.${String(b.monat).padStart(2, '0')}.`, naechster: new Date(b.t).toISOString().slice(0, 10), wird: b.alter, id: b.id })) });
  R.abkuerzungen = () => ({ abkuerzungen: FUND.abk[1]().slice(0, 100).map(x => ({ abkuerzung: x.k, bedeutung: x.extra, eintraege: x.ids.length })) });
  R.notizen_vergleichen = (a) => { const x = S.idx.byId.get(a.id_a), y = S.idx.byId.get(a.id_b); if (!x || !y || S.AI.hidden(x) || S.AI.hidden(y) || x.messages || y.messages) return { fehler: 'Zwei Notizen per id_a und id_b angeben' }; const r = S.compareNotes(x, y); return { a: S.titleOf(x), b: S.titleOf(y), nur_in_a: r.nur_links, nur_in_b: r.nur_rechts, gemeinsam: r.gemeinsam, unterschiede: r.diff.filter(p => p[0] !== '=' && p[1].trim()).slice(0, 40).map(p => (p[0] === '+' ? 'nur b: ' : 'nur a: ') + p[1].trim().slice(0, 120)) }; };
  R.papierkorb = (a) => {
    if (a.id && a.aktion === 'wiederherstellen') { const e = S.db.entries.find(x => x.id === a.id && x.trashed); if (!e) return { fehler: 'Nicht im Papierkorb' }; S.restoreEntry(a.id); return { ok: true, titel: S.titleOf(e) }; }
    if (a.id) { const e = S.idx.byId.get(a.id); if (!e || S.AI.hidden(e)) return { fehler: 'Eintrag nicht gefunden' }; S.trashEntry(a.id); return { ok: true, titel: S.titleOf(e), hinweis: 'Liegt im Papierkorb, wiederherstellbar.' }; }
    return { papierkorb: S.trash().filter(e => !S.AI.hidden(e)).map(e => ({ id: e.id, titel: S.titleOf(e), weggeworfen: new Date(e.trashed).toISOString().slice(0, 10) })) };
  };
  S.AI.localExtra.push((t, low, ctx) => {
    if (/^(wer hat (bald|demnächst) geburtstag|geburtstage)\??$/.test(low)) { const r = S.upcomingBirthdays(60); return r.length ? r.map(b => `${b.name}: ${new Date(b.t).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}${b.alter ? ` (wird ${b.alter})` : ''}`).join('; ') + '.' : 'In den nächsten 60 Tagen hat niemand Geburtstag, soweit Sediment es weiß.'; }
    if (/^(abkürzungen|welche abkürzungen (gibt es|benutze ich))\??$/.test(low)) { const r = R.abkuerzungen().abkuerzungen; return r.length ? `${r.length} Abkürzungen, zum Beispiel ${r.slice(0, 5).map(x => `${x.abkuerzung} (${x.bedeutung})`).join(', ')}.` : 'Keine Abkürzungen mit Erklärung gefunden.'; }
    if (/^(wirf (das|den eintrag) weg|in den papierkorb|lösch(e)? (das|den eintrag))$/.test(low)) { if (!ctx.openId) return 'Öffne zuerst einen Eintrag.'; const r = R.papierkorb({ id: ctx.openId }); return r.ok ? `„${r.titel}“ liegt im Papierkorb unter „Mehr“ und lässt sich wiederherstellen.` : r.fehler; }
    return null;
  });

  // ---------- Einbau ----------
  S.hooks.ready.push(() => {
    const wt = $('#wTools'); const msg = $('#lineMsg');
    const btns = '<button class="seg-btn" data-act="num-heads" title="Überschriften ab ## nummerieren, noch einmal entfernt die Nummern">Nummerieren</button><button class="seg-btn" data-act="toc" title="Inhaltsverzeichnis aus den Überschriften unter den Titel setzen">Inhalt</button><button class="seg-btn" data-act="typo" title="„Anführungszeichen“, Apostroph und Auslassungspunkte">Typografie</button><button class="seg-btn" data-act="zen" title="Nur das Schreibfeld, Esc beendet">Ablenkungsfrei</button>';
    if (msg) msg.insertAdjacentHTML('beforebegin', btns); else if (wt) wt.insertAdjacentHTML('beforeend', btns);
    S.hooks.afterRender.push(() => {
      const v = A().ui.view;
      if (v === 'funde') fundExtra();
      if (v === 'kalender') calBirthdays();
      if (v === 'mehr') { renderTrash(); renderStorage(); }
    });
    A().render();
  });
})();
