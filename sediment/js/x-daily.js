/* Erweiterungen 10: Gewohnheiten, Notiz aufteilen, Auswahl auslagern, Lesemodus, Eintrag als Bild,
   Vorlagen-Variablen, Schreibmaschinenmodus, längste Pausen, Wortschatz-Wachstum, KI-Anbindung. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const dk = (t) => A().dayKey(t);

  // ---------- Gewohnheiten ----------
  const habits = () => S.db.habits || [];
  /** Aktuelle Serie: aufeinanderfolgende abgehakte Tage bis heute (oder bis gestern, wenn heute noch offen ist). */
  S.habitStreak = (h) => {
    let n = 0, t = Date.now(); if (!h.days[dk(t)]) t -= 864e5;
    while (h.days[dk(t)]) { n++; t -= 864e5; }
    return n;
  };
  /** Abgehakte Tage in der laufenden Woche (ab Montag). */
  S.habitWeek = (h) => { const d = new Date(); d.setHours(12, 0, 0, 0); const n = (d.getDay() + 6) % 7; let c = 0; for (let i = 0; i <= n; i++) if (h.days[dk(d.getTime() - i * 864e5)]) c++; return c; };
  S.actions['habit-goal'] = (el, ds) => { const h = habits().find(x => x.id === ds.h); const v = prompt(`Wie oft pro Woche „${h.name}“? (0 entfernt das Ziel)`, h.goal || 3); if (v === null) return; const n = Math.min(7, Math.max(0, parseInt(v, 10) || 0)); S.mutate('Wochenziel', d => { d.habits.find(x => x.id === ds.h).goal = n || undefined; }); };
  S.toggleHabit = (id, key) => S.mutate('Gewohnheit', d => { const h = (d.habits || []).find(x => x.id === id); if (!h) return; if (h.days[key]) delete h.days[key]; else h.days[key] = 1; });
  function renderHabits() {
    const box = $('#habits'); if (!box) return;
    const { esc } = A(), days = Array.from({ length: 30 }, (_, i) => Date.now() - (29 - i) * 864e5);
    box.innerHTML = habits().map(h => {
      const n30 = days.filter(t => h.days[dk(t)]).length;
      const wk = S.habitWeek(h), goal = h.goal ? ` · diese Woche ${wk} von ${h.goal}${wk >= h.goal ? ' ✓' : ''}` : '';
      return `<div class="habit"><div class="hhead"><b>${esc(h.name)}</b><span class="muted">Serie ${S.habitStreak(h)} ${S.habitStreak(h) === 1 ? 'Tag' : 'Tage'}, ${n30} von 30${goal}</span><button class="link" data-act="habit-goal" data-h="${h.id}">${h.goal ? 'Ziel ändern' : 'Wochenziel'}</button><button class="link" data-act="habit-del" data-h="${h.id}">löschen</button></div>
        <div class="hgrid">${days.map(t => `<button class="hd${h.days[dk(t)] ? ' on' : ''}${dk(t) === dk(Date.now()) ? ' now' : ''}" data-act="habit-tick" data-h="${h.id}" data-k="${dk(t)}" title="${new Date(t).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })}"></button>`).join('')}</div></div>`;
    }).join('') + `<div class="row"><input id="habitNew" class="field" placeholder="Neue Gewohnheit, etwa Laufen oder 20 Seiten lesen"><button data-act="habit-add">Anlegen</button></div>`;
  }
  S.actions['habit-add'] = () => { const v = $('#habitNew').value.trim(); if (!v) return; S.mutate('Gewohnheit: ' + v, d => { d.habits = d.habits || []; d.habits.push({ id: S.uid('h'), name: v, days: {} }); }); };
  S.actions['habit-tick'] = (el, ds) => S.toggleHabit(ds.h, ds.k);
  S.actions['habit-del'] = (el, ds) => { const h = habits().find(x => x.id === ds.h); if (h && confirm(`„${h.name}“ mit allen Häkchen löschen?`)) S.mutate('Gewohnheit gelöscht', d => { d.habits = d.habits.filter(x => x.id !== ds.h); }); };

  // ---------- Notiz an den Überschriften aufteilen ----------
  S.splitEntry = (id) => {
    const e = S.idx.byId.get(id); if (!e || e.messages) return null;
    const lines = S.current(e).split('\n'), title = S.titleOf(e), parts = [], intro = [];
    let cur = null;
    lines.slice(/^#\s/.test(lines[0]) ? 1 : 0).forEach(l => { const m = l.match(/^##\s+(.+)/); if (m) { cur = { t: m[1].trim(), body: [] }; parts.push(cur); } else (cur ? cur.body : intro).push(l); });
    if (parts.length < 2) return null;
    const fresh = parts.map(p => S.makeEntry({ text: `# ${p.t}\n${p.body.join('\n').trim()}\n\nTeil von [[${title}]]`, source: 'notiz', created: e.created }));
    S.mutate(`Aufgeteilt: ${title} (${parts.length})`, d => {
      fresh.forEach(x => { d.entries.push(x); const f = (d.derived[e.id] || {}).folder; if (f) d.derived[x.id] = { folder: f }; });
      S.addVersion(e, `# ${title}\n${intro.join('\n').trim()}${intro.join('').trim() ? '\n\n' : ''}${parts.map(p => `- [[${p.t}]]`).join('\n')}`, 'du', `in ${parts.length} Notizen aufgeteilt`);
    });
    return fresh;
  };
  S.actions['split-entry'] = () => { const id = A().ui.openId, e = S.idx.byId.get(id); const n = (S.current(e).match(/^##\s/gm) || []).length; if (!confirm(`„${S.titleOf(e)}“ in ${n} Notizen aufteilen? Die Originalnotiz wird zum Inhaltsverzeichnis, ihr alter Text bleibt in der Versionsgeschichte.`)) return; S.splitEntry(id); };

  // ---------- Markierten Text in eine eigene Notiz auslagern ----------
  S.extractText = (id, sel, title) => {
    const e = S.idx.byId.get(id); if (!e || e.messages || !sel.trim()) return null;
    const t = (title || sel.trim().split('\n')[0]).replace(/^#+\s*/, '').replace(/[[\]]/g, '').slice(0, 70).trim();
    const cur = S.current(e), x = S.makeEntry({ text: `# ${t}\n${sel.trim()}\n\nAus [[${S.titleOf(e)}]]`, source: 'notiz' });
    const replaced = cur.includes(sel.trim()) ? cur.replace(sel.trim(), `[[${t}]]`) : `${cur}\n\nSiehe [[${t}]]`;
    S.mutate('Ausgelagert: ' + t, d => { d.entries.push(x); S.addVersion(e, replaced, 'du', `„${t}“ ausgelagert`); });
    return x;
  };
  S.actions['extract-sel'] = () => {
    const s = String(window.getSelection() || '').trim();
    if (!s) { alert('Markiere zuerst im Eintrag den Text, der eine eigene Notiz werden soll.'); return; }
    const t = prompt('Titel der neuen Notiz:', s.split('\n')[0].slice(0, 60)); if (!t) return;
    const x = S.extractText(A().ui.openId, s, t); if (x) S.UI.openEntry(x.id);
  };

  // ---------- Lesemodus ----------
  S.actions['read-mode'] = () => {
    const e = S.idx.byId.get(A().ui.openId); if (!e) return;
    const { md, esc, fmtDate } = A(), words = (S.textOf(e).match(/\S+/g) || []).length;
    const ov = document.createElement('div'); ov.id = 'readMode'; ov.tabIndex = -1;
    ov.innerHTML = `<div class="rm-bar"><span>${fmtDate(e.created)} · ${Math.max(1, Math.round(words / 200))} min</span><button data-act="rm-size" data-d="-1">A−</button><button data-act="rm-size" data-d="1">A+</button><button data-act="rm-close">Schließen <kbd>Esc</kbd></button></div><article class="rm-body"><h1>${esc(S.titleOf(e))}</h1>${e.messages ? e.messages.map(m => `<p class="rm-${m.role}"><b>${m.role === 'du' ? 'Du' : 'KI'}</b> ${esc(m.text)}</p>`).join('') : md(S.current(e).replace(/^#[^\n]*\n?/, ''))}</article><div class="rm-prog"><i></i></div>`;
    document.body.appendChild(ov); ov.focus();
    ov.style.setProperty('--rs', S.db.settings.readSize || 20);
    ov.addEventListener('scroll', () => { const p = ov.scrollTop / Math.max(1, ov.scrollHeight - ov.clientHeight); ov.querySelector('.rm-prog i').style.width = (p * 100).toFixed(1) + '%'; });
    ov.addEventListener('keydown', ev => { if (ev.key === 'Escape') { ev.stopPropagation(); S.actions['rm-close'](); } });
  };
  S.actions['rm-close'] = () => { const o = $('#readMode'); if (o) o.remove(); };
  S.actions['rm-size'] = (el, ds) => { const v = Math.min(30, Math.max(14, (S.db.settings.readSize || 20) + 2 * ds.d)); S.setSetting('readSize', v); $('#readMode').style.setProperty('--rs', v); };

  // ---------- Eintrag oder Auswahl als Bild ----------
  S.entryImage = (e, sel) => {
    const W = 1080, P = 90, c = document.createElement('canvas'), g = c.getContext('2d');
    const text = (sel || S.current(e).replace(/^#[^\n]*\n?/, '')).replace(/[#*_>`=~]|\[\[|\]\]/g, '').replace(/\n{2,}/g, '\n').trim().slice(0, 700);
    const wrap = (s, font, max) => { g.font = font; const out = []; s.split('\n').forEach(par => { let line = ''; par.split(/\s+/).forEach(w => { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; }); out.push(line); }); return out; };
    const tl = wrap(S.titleOf(e), '500 54px Georgia, serif', W - 2 * P).slice(0, 3), bl = wrap(text, '32px Georgia, serif', W - 2 * P).slice(0, 16);
    const H = Math.max(1080, P * 2 + tl.length * 66 + 50 + bl.length * 48 + 90);
    c.width = W; c.height = H;
    g.fillStyle = '#060606'; g.fillRect(0, 0, W, H);
    const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#8a6d1f'); gr.addColorStop(0.5, '#f1d77a'); gr.addColorStop(1, '#8a6d1f');
    g.fillStyle = gr; g.fillRect(P, P - 30, 120, 3);
    g.font = '500 54px Georgia, serif'; let y = P + 50; tl.forEach(l => { g.fillText(l, P, y); y += 66; });
    g.fillStyle = '#e8e6e0'; g.font = '32px Georgia, serif'; y += 30; bl.forEach(l => { g.fillText(l, P, y); y += 48; });
    g.fillStyle = '#c0c6cc'; g.font = '22px system-ui, sans-serif'; g.fillText(`${new Date(e.created).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })} · Sediment`, P, H - P + 20);
    return c;
  };
  S.actions['entry-png'] = () => {
    const e = S.idx.byId.get(A().ui.openId); if (!e) return;
    const sel = String(window.getSelection() || '').trim();
    S.entryImage(e, sel).toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${S.titleOf(e).replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 60)}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); }, 'image/png');
  };

  // ---------- Vorlagen-Variablen ----------
  /** {datum} {wochentag} {uhrzeit} {kw} {monat} {jahr} {gestern} {morgen} in Vorlagen */
  S.fillVars = (t, now = new Date()) => {
    const d = new Date(now), th = new Date(d); th.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7);
    const kw = 1 + Math.round(((th - new Date(th.getFullYear(), 0, 4)) / 864e5 - 3 + (new Date(th.getFullYear(), 0, 4).getDay() + 6) % 7) / 7);
    const fmt = (x) => x.toLocaleDateString('de-DE');
    const map = { datum: fmt(d), wochentag: d.toLocaleDateString('de-DE', { weekday: 'long' }), uhrzeit: d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }), kw: String(kw), monat: d.toLocaleDateString('de-DE', { month: 'long' }), jahr: String(d.getFullYear()), gestern: fmt(new Date(d.getTime() - 864e5)), morgen: fmt(new Date(d.getTime() + 864e5)) };
    return t.replace(/\{(datum|wochentag|uhrzeit|kw|monat|jahr|gestern|morgen)\}/g, (m, k) => map[k]);
  };
  ['tpl', 'tpl-own'].forEach(k => { const orig = S.actions[k]; if (!orig) return; S.actions[k] = (el, ds, ev) => { orig(el, ds, ev); const w = $('#writer'); const v = S.fillVars(w.value); if (v !== w.value) { w.value = v; w.dispatchEvent(new Event('input')); } }; });

  // ---------- Schreibmaschinenmodus ----------
  function typewriter() {
    const w = $('#writer'); if (!w || !w.classList.contains('tw')) return;
    const lh = parseFloat(getComputedStyle(w).lineHeight) || 24, line = w.value.slice(0, w.selectionStart).split('\n').length;
    w.scrollTop = Math.max(0, line * lh - w.clientHeight / 2);
  }
  S.actions['typewriter'] = (el) => { const w = $('#writer'); const on = !w.classList.contains('tw'); w.classList.toggle('tw', on); el.classList.toggle('on', on); S.setSetting('typewriter', on); typewriter(); w.focus(); };

  // ---------- Statistik: längste Pausen, Wortschatz ----------
  S.gaps = (k = 3) => {
    const ts = S.idx.active.map(e => e.created).sort((a, b) => a - b), out = [];
    for (let i = 1; i < ts.length; i++) out.push([ts[i - 1], ts[i], ts[i] - ts[i - 1]]);
    return out.sort((a, b) => b[2] - a[2]).slice(0, k);
  };
  S.vocabGrowth = () => {
    const seen = new Set(), by = new Map();
    S.idx.active.slice().sort((a, b) => a.created - b.created).forEach(e => {
      const m = dk(e.created).slice(0, 7); let n = 0;
      S.tokens(S.textOf(e)).forEach(w => { if (!seen.has(w)) { seen.add(w); n++; } });
      by.set(m, (by.get(m) || 0) + n);
    });
    return { total: seen.size, months: [...by] };
  };
  function statExtras() {
    const out = $('#statOut'); if (!out || $('#gapBox')) return;
    const f = (t) => new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
    const gs = S.gaps(), vg = S.vocabGrowth(), mx = Math.max(1, ...vg.months.map(x => x[1]));
    out.insertAdjacentHTML('beforeend', `<h2 class="sub" id="gapBox">Längste Pausen</h2>${gs.length ? `<div class="gaps">${gs.map(([a, b, d]) => `<div class="frow"><b>${Math.round(d / 864e5)} Tage</b><span class="muted">vom ${f(a)} bis ${f(b)}</span></div>`).join('')}</div>` : '<p class="muted">Zu wenige Einträge.</p>'}
      <h2 class="sub">Wortschatz <small>${vg.total.toLocaleString('de-DE')} verschiedene Wörter, neue je Monat</small></h2><div class="spark vocab">${vg.months.slice(-36).map(([m, n]) => `<i style="height:${(n / mx * 100).toFixed(1)}%" title="${m}: ${n} neue Wörter"></i>`).join('')}</div>`);
  }

  // ---------- KI ----------
  const R = S.AI.run;
  const findHabit = (n) => habits().find(h => h.name.toLowerCase() === String(n).toLowerCase()) || habits().find(h => h.name.toLowerCase().includes(String(n).toLowerCase()));
  R.gewohnheiten = () => ({ gewohnheiten: habits().map(h => ({ name: h.name, serie: S.habitStreak(h), heute: !!h.days[dk(Date.now())], letzte_30_tage: Array.from({ length: 30 }, (_, i) => Date.now() - i * 864e5).filter(t => h.days[dk(t)]).length })) });
  R.gewohnheit_abhaken = (a) => {
    let h = findHabit(a.name);
    if (!h && a.anlegen) { S.mutate('Gewohnheit: ' + a.name, d => { d.habits = d.habits || []; d.habits.push({ id: S.uid('h'), name: a.name, days: {} }); }); h = findHabit(a.name); }
    if (!h) return { fehler: 'Gewohnheit nicht gefunden', vorhanden: habits().map(x => x.name) };
    const k = a.datum || dk(Date.now()); if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) return { fehler: 'datum als YYYY-MM-DD' };
    if (!h.days[k]) S.toggleHabit(h.id, k);
    return { ok: true, gewohnheit: h.name, datum: k, serie: S.habitStreak(findHabit(h.name)) };
  };
  R.aufteilen = (a) => { const e = S.idx.byId.get(a.id); if (!e || S.AI.hidden(e)) return { fehler: 'Eintrag nicht gefunden' }; const r = S.splitEntry(a.id); return r ? { ok: true, neue_notizen: r.map(x => ({ id: x.id, titel: S.titleOf(x) })) } : { fehler: 'Der Eintrag braucht mindestens zwei Überschriften der Form „## …“.' }; };
  S.AI.localExtra.push((t, low) => {
    if (/^(gewohnheiten|meine gewohnheiten|habits?)$/.test(low)) { const r = R.gewohnheiten(); S.UI.go('kalender'); return r.gewohnheiten.length ? r.gewohnheiten.map(h => `${h.name}: Serie ${h.serie}, heute ${h.heute ? 'erledigt' : 'offen'}`).join('. ') + '.' : 'Noch keine Gewohnheiten. Lege im Kalender eine an.'; }
    const m = t.match(/^(?:hak\w*|erledigt:?)\s+(.+?)(?:\s+ab)?$/i);
    if (m && findHabit(m[1].replace(/^(die |meine )/i, ''))) { const r = R.gewohnheit_abhaken({ name: m[1].replace(/^(die |meine )/i, '') }); return `„${r.gewohnheit}“ ist für heute abgehakt. Serie: ${r.serie} ${r.serie === 1 ? 'Tag' : 'Tage'}.`; }
    return null;
  });

  // ---------- Einbau ----------
  S.hooks.entryPanel.push((e, box) => {
    const acts = box.querySelector('.eactions'); if (!acts) return;
    let h = '<button data-act="read-mode">Lesemodus</button><button data-act="entry-png" title="Bei markiertem Text nur die Auswahl">Als Bild</button>';
    if (!e.messages) h += '<button data-act="extract-sel" title="Markierten Text als eigene Notiz">Auswahl auslagern</button>';
    if (!e.messages && (S.current(e).match(/^##\s/gm) || []).length >= 2) h += '<button data-act="split-entry">Aufteilen</button>';
    acts.insertAdjacentHTML('beforeend', h);
  });
  S.hooks.ready.push(() => {
    const wt = $('#wTools'); if (wt) wt.insertAdjacentHTML('beforeend', `<button class="seg-btn${S.db.settings.typewriter ? ' on' : ''}" data-act="typewriter" title="Die aktuelle Zeile bleibt in der Mitte">Schreibmaschine</button>`);
    const w = $('#writer'); if (S.db.settings.typewriter) w.classList.add('tw');
    ['input', 'click', 'keyup'].forEach(ev => w.addEventListener(ev, typewriter));
    S.hooks.afterRender.push(() => {
      const v = A().ui.view;
      if (v === 'kalender') renderHabits();
      if (v === 'statistik') statExtras();
    });
    A().render();
  });
})();
