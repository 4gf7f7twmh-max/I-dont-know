/* Erweiterungen 26: Entscheidungsjournal. Optionen mit gewichtetem Pro und Contra, Bewertungsmatrix, Empfehlung,
   Wahl, Sicherheit, Prüftermin, Ergebnis und Zufriedenheit, Kalibrierung, Ansicht „Entscheidungen“, Suche, KI. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const pdate = (s) => { s = String(s || ''); let m = s.match(/(\d{4})-(\d\d)-(\d\d)/); if (m) return new Date(+m[1], +m[2] - 1, +m[3], 12).getTime(); m = s.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/); return m ? new Date(+m[3], +m[2] - 1, +m[1], 12).getTime() : null; };
  const field = (t, keys) => { const m = t.match(new RegExp(`^(?:${keys}):\\s*(.+)$`, 'mi')); return m ? m[1].trim() : ''; };
  const norm = (s) => String(s).toLowerCase().replace(/[^\wäöüß]+/g, ' ').trim();
  const fmtN = (v) => (Math.round(v * 10) / 10).toLocaleString('de-DE');

  const isDecision = (e) => !!e && !e.messages && (/^Entscheidung\b/i.test(S.titleOf(e)) || /(?:^|\s)#entscheidung(?![\wäöüß-])/i.test(S.current(e).split('\n').filter(l => !/^\s*(?:[-*+]|\d+[.)])\s/.test(l)).join('\n')));
  const sectionLines = (lines, rx) => { const h = lines.findIndex(l => rx.test(l)); if (h < 0) return null; const lvl = lines[h].match(/^#+/)[0].length; let j = h + 1; while (j < lines.length && !(/^#{1,6}\s/.test(lines[j]) && lines[j].match(/^#+/)[0].length <= lvl)) j++; return { from: h, to: j, lines: lines.slice(h + 1, j) }; };
  const ARG = /^\s+[-*]\s+(\+|pro:|−|–|-|contra:)\s*(.+?)\s*(?:\((\d)\))?\s*$/i;

  // ---------- Erkennen ----------
  /** Optionen aus „## Optionen“: oberste Listenpunkte; eingerückte Punkte mit + oder − (Gewicht in Klammern, 1 bis 5) sind Argumente. */
  function optionsOf(lines) {
    const sec = sectionLines(lines, /^#{1,6}\s+Optionen\s*$/i); if (!sec) return [];
    const out = []; sec.lines.forEach((l, i) => {
      const top = l.match(/^(?:[-*]|\d+[.)])\s+(.+)$/); if (top) { out.push({ name: top[1].replace(/\s*\(gewählt\)\s*$/i, '').trim(), pro: [], contra: [], line: sec.from + 1 + i }); return; }
      const a = l.match(ARG); if (a && out.length) { const w = Math.min(5, Math.max(1, +(a[3] || 1))); (/^(\+|pro:)$/i.test(a[1]) ? out[out.length - 1].pro : out[out.length - 1].contra).push({ text: a[2], gewicht: w, line: sec.from + 1 + i }); }
    });
    return out.filter(o => o.name);
  }
  /** Bewertungsmatrix: Tabelle mit Spalte „Gewicht“ an zweiter Stelle, danach eine Spalte je Option (Noten). */
  function matrixOf(lines) {
    const i = lines.findIndex((l, k) => /^\s*\|/.test(l) && /^\s*\|?\s*[^|]+\|\s*Gewicht\s*\|/i.test(l) && /^\s*\|?\s*:?-+/.test(lines[k + 1] || '')); if (i < 0) return null;
    const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim()), head = cells(lines[i]), opts = head.slice(2), rows = [];
    for (let j = i + 2; j < lines.length && /^\s*\|/.test(lines[j]); j++) { const c = cells(lines[j]), w = parseFloat((c[1] || '').replace(',', '.')); if (!c[0] || isNaN(w)) continue; rows.push({ kriterium: c[0], gewicht: w, noten: opts.map((_, k) => parseFloat((c[k + 2] || '').replace(',', '.')) || 0) }); }
    if (!rows.length || !opts.length) return null; const wsum = rows.reduce((a, r) => a + r.gewicht, 0) || 1;
    return { optionen: opts, kriterien: rows, summen: opts.map((o, k) => ({ option: o, punkte: Math.round(rows.reduce((a, r) => a + r.gewicht * r.noten[k], 0) / wsum * 100) / 100 })) };
  }
  S.decisionOf = (e) => {
    if (!isDecision(e)) return null; const t = S.current(e), lines = t.split('\n'), opts = optionsOf(lines), mx = matrixOf(lines);
    const scored = opts.map(o => ({ ...o, punkte: o.pro.reduce((a, x) => a + x.gewicht, 0) - o.contra.reduce((a, x) => a + x.gewicht, 0) }));
    let chosen = field(t, 'Gewählt|Entschieden für'); if (!chosen) { const g = sectionLines(lines, /^#{1,6}\s+Gewählt\s*$/i); if (g) chosen = (g.lines.find(l => l.trim() && !/^\s*(#[\wäöüß-]+\s*)+$/i.test(l)) || '').replace(/^[-*\d.)\s]+/, '').trim(); }
    const mark = opts.find(o => /\(gewählt\)\s*$/i.test(lines[o.line] || '')); if (!chosen && mark) chosen = mark.name;
    const match = (n) => opts.find(o => norm(o.name) === norm(n)) || opts.find(o => norm(n).includes(norm(o.name)) || norm(o.name).includes(norm(n)));
    const ranked = mx ? [...mx.summen].sort((a, b) => b.punkte - a.punkte).map(s => s.option) : [...scored].filter(o => o.pro.length || o.contra.length).sort((a, b) => b.punkte - a.punkte).map(o => o.name);
    const rec = ranked.length ? ranked[0] : null, tie = mx ? mx.summen.filter(s => s.punkte === Math.max(...mx.summen.map(x => x.punkte))).length > 1 : scored.filter(o => o.punkte === Math.max(...scored.map(x => x.punkte))).length > 1 && scored.some(o => o.pro.length || o.contra.length);
    const sich = field(t, 'Sicherheit|Zuversicht').match(/(\d{1,3})\s*%/), zuf = field(t, 'Zufriedenheit').match(/([1-5])(?:\s*\/\s*5)?/), rev = pdate(field(t, 'Überprüfen|Prüfen am|Überprüfung'));
    const ergebnis = (sectionLines(lines, /^#{1,6}\s+Ergebnis\s*$/i) || { lines: [] }).lines.filter(l => !/^\s*(#[\wäöüß-]+\s*)+$/.test(l)).join('\n').trim();
    const zust = chosen ? (zuf ? 'geprüft' : 'getroffen') : 'offen';
    return { id: e.id, titel: S.titleOf(e).replace(/^Entscheidung:\s*/i, '') || S.titleOf(e), optionen: scored.map(o => ({ name: o.name, pro: o.pro, contra: o.contra, punkte: o.punkte })), matrix: mx, empfehlung: tie ? null : rec, gleichstand: tie, gewaehlt: chosen ? (match(chosen) || { name: chosen }).name : null, weicht_ab: !!(chosen && rec && !tie && norm((match(chosen) || { name: chosen }).name) !== norm(rec)), sicherheit: sich ? Math.min(100, +sich[1]) : null, pruefen: rev, zufriedenheit: zuf ? +zuf[1] : null, ergebnis, zustand: zust, datum: pdate(field(t, 'Datum')) || e.created };
  };
  S.decisions = () => S.visible().filter(e => !S.AI.hidden(e)).map(S.decisionOf).filter(Boolean);
  /** Kalibrierung: mittlere Zufriedenheit je Sicherheitsstufe der geprüften Entscheidungen. */
  S.decisionCalibration = (all = S.decisions()) => [[0, 59, 'unter 60 %'], [60, 79, '60 bis 79 %'], [80, 100, '80 % und mehr']].map(([lo, hi, l]) => { const d = all.filter(x => x.zufriedenheit != null && x.sicherheit != null && x.sicherheit >= lo && x.sicherheit <= hi); return { stufe: l, n: d.length, zufriedenheit: d.length ? Math.round(d.reduce((a, x) => a + x.zufriedenheit, 0) / d.length * 10) / 10 : null }; });

  // ---------- Schreiben ----------
  function setLine(t, rx, line) { const ls = t.split('\n'), i = ls.findIndex(l => rx.test(l)); if (i >= 0) { if (line == null) ls.splice(i, 1); else ls[i] = line; return ls.join('\n'); } if (line == null) return t; let j = 1; while (j < ls.length && /^[A-ZÄÖÜ][\wäöü .-]{1,20}:\s/.test(ls[j])) j++; ls.splice(j, 0, line); return ls.join('\n'); }
  const save = (e, t, note) => { if (t !== S.current(e)) S.mutate('Entscheidung', () => S.addVersion(e, t, 'du', note)); return S.decisionOf(S.db.entries.find(x => x.id === e.id)); };
  const byId = (id) => { const e = S.db.entries.find(x => x.id === id); return isDecision(e) ? e : null; };
  S.chooseOption = (id, name) => {
    const e = byId(id); if (!e) return null; let t = S.current(e).split('\n').map(l => l.replace(/\s*\(gewählt\)\s*$/i, '')).join('\n');
    const g = sectionLines(t.split('\n'), /^#{1,6}\s+Gewählt\s*$/i);
    if (g) { const ls = t.split('\n'); const body = g.lines.findIndex(l => l.trim()); if (body >= 0) ls[g.from + 1 + body] = name || ''; else ls.splice(g.from + 1, 0, name || ''); t = ls.join('\n'); t = setLine(t, /^(Gewählt|Entschieden für):/i, null); }
    else t = setLine(t, /^(Gewählt|Entschieden für):/i, name ? `Gewählt: ${name}` : null);
    if (name && !field(t, 'Datum')) t = setLine(t, /^Datum:/i, `Datum: ${iso(Date.now())}`);
    return save(e, t, name ? `Gewählt: ${name}` : 'Wahl zurückgenommen');
  };
  S.addArgument = (id, option, art, text, w = 1) => {
    const e = byId(id); if (!e || !String(text || '').trim()) return null; const d = S.decisionOf(e), o = d.optionen.find(x => norm(x.name) === norm(option)) || d.optionen.find(x => norm(x.name).includes(norm(option))); if (!o) return { fehler: 'Option nicht gefunden', optionen: d.optionen.map(x => x.name) };
    const ls = S.current(e).split('\n'), oi = optionsOf(ls).find(x => x.name === o.name); let j = oi.line + 1; while (j < ls.length && ARG.test(ls[j])) j++;
    const ww = Math.min(5, Math.max(1, Math.round(+w || 1))); ls.splice(j, 0, `   - ${/^(contra|−|-)$/i.test(art) ? '−' : '+'} ${String(text).trim()}${ww > 1 ? ` (${ww})` : ''}`);
    return save(e, ls.join('\n'), `${/^(contra|−|-)$/i.test(art) ? 'Contra' : 'Pro'} für ${o.name}`);
  };
  S.addOption = (id, name) => {
    const e = byId(id); if (!e || !String(name || '').trim()) return null; const ls = S.current(e).split('\n'), sec = sectionLines(ls, /^#{1,6}\s+Optionen\s*$/i);
    if (!sec) { ls.splice(1, 0, '', '## Optionen', `1. ${name.trim()}`); return save(e, ls.join('\n'), 'Option ergänzt'); }
    let j = sec.to; while (j > sec.from + 1 && !ls[j - 1].trim()) j--; const n = optionsOf(ls).length + 1; ls.splice(j, 0, `${n}. ${name.trim()}`); return save(e, ls.join('\n'), 'Option ergänzt');
  };
  S.setDecisionField = (id, key, val) => {
    const e = byId(id); if (!e) return null; const K = { sicherheit: [/^(Sicherheit|Zuversicht):/i, (v) => `Sicherheit: ${Math.max(0, Math.min(100, Math.round(+v)))} %`], pruefen: [/^(Überprüfen|Prüfen am|Überprüfung):/i, (v) => `Überprüfen: ${v}`], zufriedenheit: [/^Zufriedenheit:/i, (v) => `Zufriedenheit: ${Math.max(1, Math.min(5, Math.round(+v)))}/5`] }[key]; if (!K) return null;
    return save(e, setLine(S.current(e), K[0], val === '' || val == null ? null : K[1](val)), `${key} gesetzt`);
  };
  S.newDecision = (frage, optionen) => {
    frage = String(frage || '').trim(); if (!frage) return null; const opts = String(optionen || '').split(/[,;]|\s+oder\s+/).map(x => x.trim()).filter(Boolean);
    const e = S.makeEntry({ text: `# Entscheidung: ${frage}\nDatum: ${iso(Date.now())}\n\n## Optionen\n${(opts.length ? opts : ['', '']).map((o, i) => `${i + 1}. ${o}`).join('\n')}\n\n## Gewählt\n\n## Begründung\n\n#entscheidung`, source: 'notiz' });
    S.mutate('Neue Entscheidung', d => d.entries.push(e)); return e;
  };

  // ---------- Im Eintrag ----------
  function decisionBox(e, box) {
    const d = S.decisionOf(e); if (!d) return; const der = box.querySelector('.derived'); if (!der) return; const { esc } = A();
    const mxp = Math.max(1, ...d.optionen.map(o => Math.abs(o.punkte)));
    der.insertAdjacentHTML('beforebegin', `<div class="decbox"><div class="prow"><b>${d.zustand === 'offen' ? 'Offen' : d.zustand === 'getroffen' ? 'Entschieden' : 'Geprüft'}</b>${d.empfehlung ? `<span>Abwägung spricht für <b class="pos">${esc(d.empfehlung)}</b></span>` : d.gleichstand ? '<span class="muted">Gleichstand in der Abwägung</span>' : ''}${d.weicht_ab ? '<span class="neg">Die Wahl weicht von der Abwägung ab</span>' : ''}</div>
      ${d.optionen.length ? `<div class="decopts">${d.optionen.map(o => `<div class="${d.gewaehlt === o.name ? 'chosen' : ''}"><span class="dname">${esc(o.name)}</span><span class="dbar"><i class="${o.punkte < 0 ? 'neg' : ''}" style="width:${Math.abs(o.punkte) / mxp * 50}%;${o.punkte < 0 ? 'right:50%' : 'left:50%'}"></i></span><b>${o.punkte > 0 ? '+' : ''}${o.punkte}</b><small class="muted">${o.pro.length} pro, ${o.contra.length} contra</small><button class="link" data-act="dec-choose" data-n="${esc(o.name)}">${d.gewaehlt === o.name ? 'Wahl zurücknehmen' : 'Wählen'}</button></div>`).join('')}</div>` : '<p class="muted">Noch keine Optionen unter „## Optionen“.</p>'}
      ${d.matrix ? `<div class="decmx"><small class="muted">Bewertungsmatrix (gewichteter Schnitt)</small>${[...d.matrix.summen].sort((a, b) => b.punkte - a.punkte).map(s => `<span>${esc(s.option)} <b>${fmtN(s.punkte)}</b></span>`).join('')}</div>` : ''}
      <div class="prow"><select id="decOpt">${d.optionen.map(o => `<option>${esc(o.name)}</option>`).join('')}</select><select id="decArt"><option value="pro">Pro</option><option value="contra">Contra</option></select><input id="decTxt" class="field small" placeholder="Argument" autocomplete="off"><select id="decW" title="Gewicht">${[1, 2, 3, 4, 5].map(w => `<option>${w}</option>`).join('')}</select><button data-act="dec-arg">Hinzufügen</button><input id="decNewOpt" class="field small" placeholder="Neue Option" autocomplete="off"><button data-act="dec-opt">Option</button></div>
      <div class="prow"><label class="muted">Sicherheit <input id="decSich" type="number" min="0" max="100" step="5" value="${d.sicherheit ?? ''}"> %</label><label class="muted">Überprüfen am <input id="decRev" type="date" value="${d.pruefen ? iso(d.pruefen) : ''}"></label>${d.gewaehlt ? `<span class="muted">Zufriedenheit</span><span class="dzuf">${[1, 2, 3, 4, 5].map(v => `<button class="seg-btn ${d.zufriedenheit === v ? 'on' : ''}" data-act="dec-zuf" data-v="${v}">${v}</button>`).join('')}</span>` : ''}</div></div>`);
    $('#decSich').addEventListener('change', (ev) => S.setDecisionField(e.id, 'sicherheit', ev.target.value));
    $('#decRev').addEventListener('change', (ev) => S.setDecisionField(e.id, 'pruefen', ev.target.value));
    $('#decTxt').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); S.actions['dec-arg'](); } });
  }
  S.actions['dec-choose'] = (el, ds) => { const id = A().ui.openId, d = id && S.decisionOf(S.idx.byId.get(id)); if (d) S.chooseOption(id, d.gewaehlt === ds.n ? '' : ds.n); };
  S.actions['dec-arg'] = () => { const id = A().ui.openId; if (!id) return; const t = $('#decTxt'); if (!t.value.trim()) { t.focus(); return; } S.addArgument(id, $('#decOpt').value, $('#decArt').value, t.value, +$('#decW').value); };
  S.actions['dec-opt'] = () => { const id = A().ui.openId, i = $('#decNewOpt'); if (id && i.value.trim()) S.addOption(id, i.value); };
  S.actions['dec-zuf'] = (el, ds) => { const id = A().ui.openId; if (id) S.setDecisionField(id, 'zufriedenheit', ds.v); };

  // ---------- Ansicht ----------
  function viewEntscheidungen() {
    const { esc } = A(), all = S.decisions(), groups = [['offen', 'Offen'], ['getroffen', 'Entschieden, Ergebnis noch nicht bewertet'], ['geprueft', 'Geprüft']];
    const due = all.filter(d => d.zustand === 'getroffen' && d.pruefen && d.pruefen < today0() + 864e5);
    $('#decMeta').textContent = `${all.length} Entscheidungen, ${all.filter(d => d.zustand === 'offen').length} offen, ${due.length} zur Prüfung fällig`;
    const row = (d) => `<div class="decrow"><button class="link" data-id="${d.id}">${esc(d.titel)}</button><small class="muted">${new Date(d.datum).toLocaleDateString('de-DE')}${d.optionen.length ? ` · ${d.optionen.length} Optionen` : ''}${d.gewaehlt ? ` · gewählt: ${esc(d.gewaehlt)}` : d.empfehlung ? ` · Abwägung: ${esc(d.empfehlung)}` : ''}${d.sicherheit != null ? ` · Sicherheit ${d.sicherheit} %` : ''}${d.pruefen && d.zustand === 'getroffen' ? ` · prüfen ${new Date(d.pruefen).toLocaleDateString('de-DE')}` : ''}${d.zufriedenheit ? ` · Zufriedenheit ${d.zufriedenheit}/5` : ''}</small>${d.weicht_ab ? '<small class="neg">gegen die Abwägung</small>' : ''}</div>`;
    $('#decOut').innerHTML = (due.length ? `<h2 class="sub">Zur Prüfung fällig</h2>${due.map(row).join('')}` : '') + groups.map(([k, l]) => { const g = all.filter(d => d.zustand === (k === 'geprueft' ? 'geprüft' : k) && !due.includes(d)).sort((a, b) => b.datum - a.datum); return g.length ? `<h2 class="sub">${l} <small class="muted">${g.length}</small></h2>${g.map(row).join('')}` : ''; }).join('') || '<div class="empty">Noch keine Entscheidungen. Eine Notiz mit #entscheidung oder einem Titel „Entscheidung: …“ erscheint hier.</div>';
    const rev = all.filter(d => d.zufriedenheit != null), cal = S.decisionCalibration(all), against = rev.filter(d => d.weicht_ab), withA = rev.filter(d => !d.weicht_ab && d.empfehlung);
    $('#decStats').innerHTML = rev.length ? `<h2 class="sub">Rückschau</h2><p>Mittlere Zufriedenheit ${fmtN(rev.reduce((a, d) => a + d.zufriedenheit, 0) / rev.length)} von 5 bei ${rev.length} geprüften Entscheidungen.${against.length && withA.length ? ` Mit der Abwägung ${fmtN(withA.reduce((a, d) => a + d.zufriedenheit, 0) / withA.length)}, gegen sie ${fmtN(against.reduce((a, d) => a + d.zufriedenheit, 0) / against.length)}.` : ''}</p>${cal.some(c => c.n) ? `<div class="deccal">${cal.map(c => `<div><small>Sicherheit ${c.stufe}</small><b>${c.zufriedenheit != null ? fmtN(c.zufriedenheit) : '–'}</b><small class="muted">${c.n} geprüft</small></div>`).join('')}</div>` : ''}` : '';
  }
  S.actions['dec-new'] = () => { const e = S.newDecision($('#decNewQ').value, $('#decNewO').value); if (!e) { $('#decNewQ').focus(); return; } $('#decNewQ').value = ''; $('#decNewO').value = ''; viewEntscheidungen(); S.UI.openEntry(e.id); };

  // ---------- Termine und Suche ----------
  if (S.upcoming) { const up0 = S.upcoming; S.upcoming = (days = 30) => { const t0 = today0(), t1 = t0 + days * 864e5; return [...up0(days), ...S.decisions().filter(d => d.zustand === 'getroffen' && d.pruefen && d.pruefen < t1).map(d => ({ t: Math.max(t0, d.pruefen), art: 'Entscheidung prüfen', text: d.titel, id: d.id }))].sort((a, b) => a.t - b.t); }; }
  const pq0 = S.parseQuery;
  S.parseQuery = (q) => {
    const tests = [];
    const rest = String(q || '').replace(/(^|\s)(-?)(ist:entscheidung|entscheidung:(offen|getroffen|geprüft|geprueft|abweichend))(?=\s|$)/gi, (m0, pre, neg, op, v) => {
      const t = !v ? (e) => isDecision(e) : (e) => { const d = S.decisionOf(e); if (!d) return false; v = v.toLowerCase(); return v === 'abweichend' ? d.weicht_ab : d.zustand === v.replace('geprueft', 'geprüft'); };
      tests.push(neg ? (e) => !t(e) : t); return pre || ' ';
    });
    const r = pq0(rest); if (!tests.length) return r; const all = r.test ? [r.test, ...tests] : tests; return { text: r.text, test: (e) => all.every(f => f(e)) };
  };

  // ---------- KI ----------
  const R = S.AI.run, findD = (x) => { const id = S.idx.byId.get(x) ? x : S.idx.byTitle.get(String(x || '').toLowerCase().trim()); if (id && isDecision(S.idx.byId.get(id))) return id; const l = S.decisions().filter(d => d.titel.toLowerCase().includes(String(x || '').toLowerCase().trim())); return l.length === 1 ? l[0].id : null; };
  const pub = (d) => ({ id: d.id, titel: d.titel, zustand: d.zustand, optionen: d.optionen.map(o => ({ name: o.name, punkte: o.punkte, pro: o.pro.map(x => x.text + (x.gewicht > 1 ? ` (${x.gewicht})` : '')), contra: o.contra.map(x => x.text + (x.gewicht > 1 ? ` (${x.gewicht})` : '')) })), matrix: d.matrix ? d.matrix.summen : null, empfehlung: d.empfehlung, gewaehlt: d.gewaehlt, weicht_ab: d.weicht_ab, sicherheit: d.sicherheit, pruefen: d.pruefen ? iso(d.pruefen) : null, zufriedenheit: d.zufriedenheit });
  R.entscheidungen = (a) => { const z = a.zustand ? String(a.zustand).toLowerCase().replace('geprueft', 'geprüft') : null; const l = S.decisions().filter(d => !z || d.zustand === z); return { anzahl: l.length, entscheidungen: l.slice(0, 40).map(pub), kalibrierung: S.decisionCalibration() }; };
  R.entscheidung_aendern = (a) => {
    const id = findD(a.id || a.titel); if (!id) return { fehler: 'Entscheidung nicht gefunden' }; let r = null;
    if (a.option_neu) r = S.addOption(id, a.option_neu);
    if (a.argument) { r = S.addArgument(id, a.option || '', a.art || 'pro', a.argument, a.gewicht || 1); if (r && r.fehler) return r; }
    if (a.waehlen != null) r = S.chooseOption(id, a.waehlen);
    if (a.sicherheit != null) r = S.setDecisionField(id, 'sicherheit', a.sicherheit);
    if (a.pruefen) { if (!/^\d{4}-\d\d-\d\d$/.test(a.pruefen)) return { fehler: 'pruefen als JJJJ-MM-TT' }; r = S.setDecisionField(id, 'pruefen', a.pruefen); }
    if (a.zufriedenheit != null) r = S.setDecisionField(id, 'zufriedenheit', a.zufriedenheit);
    return r ? { ok: true, ...pub(S.decisionOf(S.idx.byId.get(id))) } : { fehler: 'option_neu, argument, waehlen, sicherheit, pruefen oder zufriedenheit angeben' };
  };
  S.AI.localExtra.unshift((t, low) => {
    if (/^(welche entscheidungen sind offen|offene entscheidungen)\??$/.test(low)) { const l = S.decisions().filter(d => d.zustand === 'offen'); return l.length ? 'Offen: ' + l.map(d => d.titel + (d.empfehlung ? ` (Abwägung: ${d.empfehlung})` : '')).join('; ') + '.' : 'Keine offene Entscheidung.'; }
    const m = t.match(/^was (?:sagt|empfiehlt) die abw(?:ä|ae)gung (?:bei|zu|für) (.+?)\??$/i);
    if (m) { const id = findD(m[1]); if (!id) return `Keine Entscheidung „${m[1]}“ gefunden.`; const d = S.decisionOf(S.idx.byId.get(id)); return d.empfehlung ? `${d.titel}: ${d.empfehlung}. ` + (d.matrix ? d.matrix.summen.map(s => `${s.option} ${fmtN(s.punkte)}`).join(', ') : d.optionen.map(o => `${o.name} ${o.punkte > 0 ? '+' : ''}${o.punkte}`).join(', ')) + '.' : `${d.titel}: ${d.gleichstand ? 'Gleichstand' : 'noch keine Argumente'}.`; }
    return null;
  });

  // ---------- Einbau ----------
  S.hooks.entryPanel.push((e, box) => decisionBox(e, box));
  S.hooks.ready.push(() => { A().VIEWS.entscheidungen = viewEntscheidungen; $('#decNewQ').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') S.actions['dec-new'](); }); });
})();
