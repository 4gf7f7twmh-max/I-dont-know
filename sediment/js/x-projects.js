/* Erweiterungen 24: Projekte. Notizen mit #projekt: Status, Start, Frist, Verantwortlich, Fortschritt aus eigenen und verlinkten
   Aufgaben, Meilensteine, Ampel, nächster Schritt, Verlauf, Zeitleiste, Fristen unter „Demnächst“, Suchoperatoren, CSV, KI. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const day0 = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const pdate = (s) => { s = String(s || ''); let m = s.match(/(\d{4})-(\d\d)-(\d\d)/); if (m) return new Date(+m[1], +m[2] - 1, +m[3], 12).getTime(); m = s.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/); return m ? new Date(+m[3], +m[2] - 1, +m[1], 12).getTime() : null; };
  const fmt = (t) => new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' });
  const inDays = (t) => { const d = Math.round((day0(t) - today0()) / 864e5); return d === 0 ? 'heute' : d === 1 ? 'morgen' : d === -1 ? 'gestern' : d < 0 ? `seit ${-d} Tagen` : `in ${d} Tagen`; };
  const STATUS = ['geplant', 'aktiv', 'pausiert', 'abgeschlossen', 'abgebrochen'];
  const LABEL = { geplant: 'Geplant', aktiv: 'Aktiv', pausiert: 'Pausiert', abgeschlossen: 'Abgeschlossen', abgebrochen: 'Abgebrochen' };
  const mapStatus = (s) => { s = String(s || '').toLowerCase(); if (/abgeschlossen|fertig|erledigt|done/.test(s)) return 'abgeschlossen'; if (/abgebrochen|eingestellt|verworfen/.test(s)) return 'abgebrochen'; if (/pausiert|pause|ruht|wartet/.test(s)) return 'pausiert'; if (/geplant|idee|später|vorbereitung/.test(s)) return 'geplant'; if (/aktiv|läuft|laufend|in arbeit/.test(s)) return 'aktiv'; return null; };
  const field = (t, keys) => { const m = t.match(new RegExp(`^(?:${keys}):\\s*(.+)$`, 'mi')); return m ? m[1].trim() : ''; };
  const TASK = /^(\s*[-*]\s+)\[([ xX])\]\s+(.*)$/;

  // ---------- Erkennen ----------
  const isProject = (e) => !!e && !e.messages && /(?:^|\s)#(projekt|projekte|project)(?![\wäöüß-])/i.test(S.current(e).split('\n').filter(l => !/^\s*(?:[-*+]|\d+[.)])\s/.test(l)).join('\n'));
  /** Meilensteine: Listenpunkte und Aufgaben im Abschnitt „Meilensteine“, mit @Datum. */
  function milestonesOf(t, created) {
    const lines = t.split('\n'), h = lines.findIndex(l => /^#{2,6}\s+Meilensteine\s*$/i.test(l)); if (h < 0) return [];
    const lvl = lines[h].match(/^#+/)[0].length, out = [];
    for (let i = h + 1; i < lines.length && !(/^#{1,6}\s/.test(lines[i]) && lines[i].match(/^#+/)[0].length <= lvl); i++) {
      const m = lines[i].match(/^\s*[-*]\s+(?:\[([ xX])\]\s+)?(.+)$/); if (!m) continue;
      const due = S.dueOf ? S.dueOf(m[2], created) : null;
      out.push({ text: S.taskPlain ? S.taskPlain(m[2]) : m[2], datum: due, erledigt: !!m[1] && m[1] !== ' ', line: i });
    }
    return out.sort((a, b) => (a.datum || 9e15) - (b.datum || 9e15));
  }
  /** Projektdaten einer Notiz; null, wenn die Notiz kein #projekt trägt. */
  S.projectOf = (e) => {
    if (!isProject(e)) return null; const t = S.current(e);
    const own = S.tasksOf(e), linked = (S.idx.backlinks.get(e.id) || []).map(x => S.idx.byId.get(x)).filter(x => x && !S.AI.hidden(x) && !isProject(x)).flatMap(x => S.tasksOf(x).map(k => ({ ...k, eid: x.id })));
    const all = [...own.map(k => ({ ...k, eid: e.id })), ...linked], done = all.filter(k => k.done).length;
    const st = mapStatus(field(t, 'Status')) || (all.length && done === all.length ? 'abgeschlossen' : 'aktiv');
    const start = pdate(field(t, 'Start|Beginn')) || e.created, frist = pdate(field(t, 'Frist|Deadline|Ende|Fällig'));
    const ms = milestonesOf(t, e.created), prog = all.length ? done / all.length : (ms.length ? ms.filter(m => m.erledigt).length / ms.length : 0);
    const open = all.filter(k => !k.done).sort((a, b) => (a.due ?? 9e15) - (b.due ?? 9e15) || S.prioOf(b.text) - S.prioOf(a.text) || (a.eid === e.id ? -1 : 1));
    const touch = Math.max(e.versions.length ? e.versions[e.versions.length - 1].at : e.created, ...linked.map(k => { const x = S.idx.byId.get(k.eid); return x.versions.length ? x.versions[x.versions.length - 1].at : x.created; }));
    let ampel = 'gruen', grund = 'im Plan';
    if (st === 'abgeschlossen' || st === 'abgebrochen') { ampel = 'grau'; grund = LABEL[st]; }
    else if (st === 'pausiert' || st === 'geplant') { ampel = 'grau'; grund = LABEL[st]; }
    else if (frist && day0(frist) < today0()) { ampel = 'rot'; grund = `Frist ${inDays(frist)} überschritten`; }
    else if (all.some(k => !k.done && k.due != null && k.due < today0()) || ms.some(m => !m.erledigt && m.datum && day0(m.datum) < today0())) { ampel = 'gelb'; grund = 'überfällige Aufgabe oder Meilenstein'; }
    else if (frist && frist > start) { const el = (Date.now() - start) / (frist - start); if (el - prog > 0.25) { ampel = 'gelb'; grund = `${Math.round(el * 100)} % der Zeit um, ${Math.round(prog * 100)} % erledigt`; } }
    if (ampel === 'gruen' && Date.now() - touch > 21 * 864e5) { ampel = 'gelb'; grund = `seit ${Math.round((Date.now() - touch) / 864e5)} Tagen nichts geändert`; }
    return { id: e.id, titel: S.titleOf(e), status: st, start, frist, verantwortlich: field(t, 'Verantwortlich|Leitung|Owner'), aufgaben: all.length, erledigt: done, verlinkt: linked.length, fortschritt: Math.round(prog * 100), meilensteine: ms, naechster: open[0] ? { text: S.taskPlain(open[0].text), due: open[0].due, eid: open[0].eid, n: open[0].n } : null, zuletzt: touch, ampel, grund, abgeschlossen_am: pdate(field(t, 'Abgeschlossen')) };
  };
  S.projects = () => S.visible().filter(e => !S.AI.hidden(e)).map(S.projectOf).filter(Boolean);
  /** Anteil erledigter eigener Aufgaben je Fassung, für den Verlauf. */
  S.projectHistory = (id) => {
    const e = S.idx.byId.get(id); if (!e) return []; const cnt = (tx) => { const l = String(tx).split('\n').filter(x => TASK.test(x)); return [l.filter(x => !/\[ \]/.test(x)).length, l.length]; };
    const pts = [[e.created, e.original], ...(e.versions || []).map(v => [v.at, v.text])].map(([at, tx]) => { const [d, n] = cnt(tx); return { t: at, erledigt: d, gesamt: n }; });
    const byDay = new Map(); pts.forEach(p => byDay.set(iso(p.t), p)); return [...byDay.values()];
  };

  // ---------- Schreiben ----------
  function setLine(t, rx, line) { const ls = t.split('\n'), i = ls.findIndex(l => rx.test(l)); if (i >= 0) { if (line == null) ls.splice(i, 1); else ls[i] = line; return ls.join('\n'); } if (line == null) return t; let j = 1; while (j < ls.length && /^[A-ZÄÖÜ][\wäöü .-]{1,20}:\s/.test(ls[j])) j++; ls.splice(j, 0, line); return ls.join('\n'); }
  S.setProjectStatus = (id, st, now = Date.now()) => {
    const e = S.db.entries.find(x => x.id === id); if (!isProject(e)) return null; st = STATUS.includes(st) ? st : mapStatus(st); if (!st) return { fehler: `Status: ${STATUS.join(', ')}` };
    let t = setLine(S.current(e), /^Status:/i, `Status: ${st}`);
    t = setLine(t, /^Abgeschlossen:/i, st === 'abgeschlossen' ? `Abgeschlossen: ${iso(now)}` : null);
    if (t !== S.current(e)) S.mutate('Projektstatus', () => S.addVersion(e, t, 'du', `Projekt ${st}`)); return S.projectOf(S.db.entries.find(x => x.id === id));
  };
  S.setProjectDeadline = (id, d) => { const e = S.db.entries.find(x => x.id === id); if (!isProject(e)) return null; const t = setLine(S.current(e), /^(Frist|Deadline|Ende|Fällig):/i, d ? `Frist: ${d}` : null); if (t !== S.current(e)) S.mutate('Frist', () => S.addVersion(e, t, 'du', d ? `Frist ${d}` : 'Frist entfernt')); return true; };
  S.addMilestone = (id, text, d) => {
    const e = S.db.entries.find(x => x.id === id); if (!isProject(e) || !String(text || '').trim()) return null; const ls = S.current(e).split('\n'), line = `- [ ] ${String(text).trim()}${d ? ' @' + d : ''}`;
    let h = ls.findIndex(l => /^#{2,6}\s+Meilensteine\s*$/i.test(l));
    if (h < 0) { let at = ls.findIndex((l, i) => i > 0 && /^\s*#projekt/i.test(l)); if (at < 0) at = ls.length; ls.splice(at, 0, ...(ls[at - 1] && ls[at - 1].trim() ? [''] : []), '## Meilensteine', line, ''); }
    else { let j = h + 1; while (j < ls.length && /^\s*[-*]\s/.test(ls[j])) j++; ls.splice(j, 0, line); }
    S.mutate('Meilenstein', () => S.addVersion(e, ls.join('\n').replace(/\n{3,}/g, '\n\n'), 'du', 'Meilenstein angelegt')); return line;
  };
  S.newProject = (titel, frist) => { titel = String(titel || '').trim(); if (!titel) return null; const e = S.makeEntry({ text: `# ${titel}\nStatus: aktiv\nStart: ${iso(Date.now())}\n${frist ? `Frist: ${frist}\n` : ''}\n## Aufgaben\n\n#projekt`, source: 'notiz' }); S.mutate('Neues Projekt', d => d.entries.push(e)); return e; };
  S.projectCsv = () => { const q = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`; return ['Projekt;Status;Ampel;Start;Frist;Fortschritt %;Aufgaben;Erledigt;Verantwortlich;Nächster Schritt', ...S.projects().map(p => [q(p.titel), p.status, p.ampel, iso(p.start), p.frist ? iso(p.frist) : '', p.fortschritt, p.aufgaben, p.erledigt, q(p.verantwortlich), q(p.naechster ? p.naechster.text : '')].join(';'))].join('\r\n'); };

  // ---------- Ansicht ----------
  const AMPEL = { rot: 'Verzug', gelb: 'Achtung', gruen: 'im Plan', grau: '' };
  function gantt(l) {
    const { esc } = A(), withDates = l.filter(p => p.frist || p.meilensteine.some(m => m.datum)); if (!withDates.length) return '';
    const ends = withDates.map(p => Math.max(p.frist || 0, ...p.meilensteine.map(m => m.datum || 0))), lo0 = Math.min(...withDates.map(p => p.start), today0()), hi0 = Math.max(...ends, today0() + 7 * 864e5);
    const lo = new Date(new Date(lo0).getFullYear(), new Date(lo0).getMonth(), 1).getTime(), hi = new Date(new Date(hi0).getFullYear(), new Date(hi0).getMonth() + 1, 1).getTime(), x = (t) => ((t - lo) / (hi - lo) * 100).toFixed(2);
    const months = []; for (let d = new Date(lo); d.getTime() < hi; d.setMonth(d.getMonth() + 1)) months.push(new Date(d));
    return `<h2 class="sub">Zeitleiste</h2><div class="gantt"><div class="gaxis"><span></span><div>${months.map(m => `<i style="left:${x(m.getTime())}%">${m.toLocaleDateString('de-DE', { month: 'short' })}${m.getMonth() === 0 || m === months[0] ? ' ' + m.getFullYear() : ''}</i>`).join('')}</div></div>${withDates.map((p, i) => { const end = ends[i] || today0(); return `<div class="grow"><button class="link" data-id="${p.id}">${esc(p.titel)}</button><div><b class="gbar a-${p.ampel}" style="left:${x(p.start)}%;width:${Math.max(0.6, x(end) - x(p.start))}%" title="${fmt(p.start)} bis ${fmt(end)}, ${p.fortschritt} %"><em style="width:${p.fortschritt}%"></em></b>${p.meilensteine.filter(m => m.datum).map(m => `<s class="gms ${m.erledigt ? 'done' : ''}" style="left:${x(m.datum)}%" title="${esc(m.text)}, ${fmt(m.datum)}"></s>`).join('')}<u class="gtoday" style="left:${x(Date.now())}%"></u></div></div>`; }).join('')}</div>`;
  }
  function viewProjekte() {
    const { esc } = A(), ui = A().ui, all = S.projects(), st = ui.prStatus ?? 'laufend';
    const l = all.filter(p => st === 'alle' || (st === 'laufend' ? !['abgeschlossen', 'abgebrochen'].includes(p.status) : p.status === st)).sort((a, b) => ({ rot: 0, gelb: 1, gruen: 2, grau: 3 })[a.ampel] - ({ rot: 0, gelb: 1, gruen: 2, grau: 3 })[b.ampel] || (a.frist || 9e15) - (b.frist || 9e15));
    const c = (f) => all.filter(f).length;
    $('#projMeta').textContent = `${all.length} Projekte, ${c(p => p.status === 'aktiv')} aktiv, ${c(p => p.ampel === 'rot')} im Verzug`;
    $('#projSegs').innerHTML = [['laufend', 'Laufend'], ...STATUS.map(s => [s, LABEL[s]]), ['alle', 'Alle']].map(([k, n]) => `<button class="seg-btn ${st === k ? 'on' : ''}" data-act="pr-status" data-k="${k}">${n} <small>${k === 'alle' ? all.length : k === 'laufend' ? c(p => !['abgeschlossen', 'abgebrochen'].includes(p.status)) : c(p => p.status === k)}</small></button>`).join('');
    $('#projOut').innerHTML = l.length ? `<div class="prgrid">${l.map(p => `<article class="prcard a-${p.ampel}"><div class="prhead"><i class="dot a-${p.ampel}" title="${esc(p.grund)}"></i><button class="link prtitle" data-id="${p.id}">${esc(p.titel)}</button></div><span class="mbar"><i style="width:${p.fortschritt}%"></i></span><small class="muted">${p.fortschritt} % · ${p.erledigt} von ${p.aufgaben} Aufgaben${p.verlinkt ? ` (${p.verlinkt} aus verlinkten Notizen)` : ''}</small>${p.frist ? `<small class="${p.ampel === 'rot' ? 'neg' : ''}">Frist ${fmt(p.frist)}, ${inDays(p.frist)}</small>` : ''}${p.naechster ? `<small>Nächster Schritt: ${esc(p.naechster.text)}</small>` : ''}${p.meilensteine.length ? `<small class="muted">${p.meilensteine.filter(m => m.erledigt).length} von ${p.meilensteine.length} Meilensteinen</small>` : ''}<small class="muted">${LABEL[p.status]}${p.ampel !== 'grau' ? ' · ' + esc(p.grund) : ''}${p.verantwortlich ? ' · ' + esc(p.verantwortlich) : ''}</small></article>`).join('')}</div>` : `<div class="empty">${all.length ? 'Kein Projekt mit diesem Status.' : 'Noch keine Projekte. Eine Notiz mit #projekt erscheint hier.'}</div>`;
    $('#projGantt').innerHTML = gantt(l.filter(p => p.status !== 'abgebrochen'));
  }
  S.actions['pr-status'] = (el, ds) => { A().ui.prStatus = ds.k; viewProjekte(); };
  S.actions['pr-csv'] = () => A().download('projekte.csv', '﻿' + S.projectCsv(), 'text/csv');
  S.actions['pr-new'] = () => { const e = S.newProject($('#prNewT').value, $('#prNewF').value); if (!e) { $('#prNewT').focus(); return; } $('#prNewT').value = ''; $('#prNewF').value = ''; viewProjekte(); S.UI.openEntry(e.id); };

  // ---------- Im Eintrag ----------
  function projectBox(e, box) {
    const p = S.projectOf(e); if (!p) return; const der = box.querySelector('.derived'); if (!der) return; const { esc } = A(), h = S.projectHistory(e.id).filter(x => x.gesamt);
    der.insertAdjacentHTML('beforebegin', `<div class="projbox"><div class="prow"><i class="dot a-${p.ampel}"></i><b>${p.fortschritt} %</b><span class="muted">${p.erledigt} von ${p.aufgaben} Aufgaben${p.verlinkt ? `, davon ${p.verlinkt} aus verlinkten Notizen` : ''}</span><span class="${p.ampel === 'rot' ? 'neg' : 'muted'}">${esc(p.grund)}</span></div>
      <span class="mbar"><i style="width:${p.fortschritt}%"></i></span>
      <div class="prow"><span class="mstat">${STATUS.map(s => `<button class="seg-btn ${p.status === s ? 'on' : ''}" data-act="pr-set" data-s="${s}">${LABEL[s]}</button>`).join('')}</span><label class="muted">Frist <input id="prFrist" type="date" value="${p.frist ? iso(p.frist) : ''}"></label>${p.frist ? `<small class="muted">${inDays(p.frist)}</small>` : ''}</div>
      ${p.naechster ? `<div>Nächster Schritt: <b>${esc(p.naechster.text)}</b>${p.naechster.due ? ` <small class="muted">${inDays(p.naechster.due)}</small>` : ''}${p.naechster.eid !== e.id ? ` <button class="link" data-id="${p.naechster.eid}">${esc(S.titleOf(S.idx.byId.get(p.naechster.eid)))}</button>` : ''}</div>` : ''}
      <div class="prms">${p.meilensteine.map(m => `<span class="${m.erledigt ? 'done' : m.datum && day0(m.datum) < today0() ? 'over' : ''}">◆ ${esc(m.text)}${m.datum ? ` <small>${new Date(m.datum).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })}</small>` : ''}</span>`).join('')}<span class="prmsadd"><input id="prMsT" class="field small" placeholder="Meilenstein" autocomplete="off"><input id="prMsD" type="date"><button data-act="pr-ms">Hinzufügen</button></span></div>
      ${h.length > 1 ? `<div class="prhist" title="Anteil erledigter Aufgaben je Tag mit Änderung">${h.slice(-30).map(x => `<i style="height:${Math.round(x.erledigt / x.gesamt * 100)}%" title="${new Date(x.t).toLocaleDateString('de-DE')}: ${x.erledigt} von ${x.gesamt}"></i>`).join('')}</div>` : ''}</div>`);
    $('#prFrist').addEventListener('change', (ev) => S.setProjectDeadline(e.id, ev.target.value));
  }
  S.actions['pr-set'] = (el, ds) => { const id = A().ui.openId; if (id) S.setProjectStatus(id, ds.s); };
  S.actions['pr-ms'] = () => { const id = A().ui.openId, t = $('#prMsT'); if (!id || !t.value.trim()) { if (t) t.focus(); return; } S.addMilestone(id, t.value, $('#prMsD').value); };

  // ---------- Termine und Suche ----------
  if (S.upcoming) { const up0 = S.upcoming; S.upcoming = (days = 30) => { const t0 = today0(), t1 = t0 + days * 864e5, extra = []; S.projects().forEach(p => { if (['abgeschlossen', 'abgebrochen'].includes(p.status)) return; if (p.frist && p.frist < t1) extra.push({ t: Math.max(t0, p.frist), art: 'Frist', text: p.titel + (p.frist < t0 ? ' (überschritten)' : ''), id: p.id }); p.meilensteine.forEach(m => { if (!m.erledigt && m.datum && m.datum >= t0 && m.datum < t1) extra.push({ t: m.datum, art: 'Meilenstein', text: `${m.text} (${p.titel})`, id: p.id }); }); }); return [...up0(days), ...extra].sort((a, b) => a.t - b.t); }; }
  const pq0 = S.parseQuery;
  S.parseQuery = (q) => {
    const tests = [];
    const rest = String(q || '').replace(/(^|\s)(-?)(ist:projekt|projekt:(\S+))(?=\s|$)/gi, (m0, pre, neg, op, v) => {
      let t; if (!v) t = (e) => isProject(e); else { v = v.toLowerCase(); const st = STATUS.includes(v) ? v : mapStatus(v); if (v === 'verzug') t = (e) => { const p = S.projectOf(e); return !!p && p.ampel === 'rot'; }; else if (v === 'achtung') t = (e) => { const p = S.projectOf(e); return !!p && (p.ampel === 'rot' || p.ampel === 'gelb'); }; else if (st) t = (e) => { const p = S.projectOf(e); return !!p && p.status === st; }; else return m0; }
      tests.push(neg ? (e) => !t(e) : t); return pre || ' ';
    });
    const r = pq0(rest); if (!tests.length) return r; const all = r.test ? [r.test, ...tests] : tests; return { text: r.text, test: (e) => all.every(f => f(e)) };
  };

  // ---------- KI ----------
  const R = S.AI.run, findPr = (x) => { const id = S.idx.byId.get(x) ? x : S.idx.byTitle.get(String(x || '').toLowerCase().trim()); if (id) return id; const l = S.projects().filter(p => p.titel.toLowerCase().includes(String(x || '').toLowerCase().trim())); return l.length === 1 ? l[0].id : null; };
  const pub = (p) => ({ id: p.id, titel: p.titel, status: p.status, ampel: { rot: 'Verzug', gelb: 'Achtung', gruen: 'im Plan', grau: '–' }[p.ampel], grund: p.grund, fortschritt_prozent: p.fortschritt, aufgaben: p.aufgaben, erledigt: p.erledigt, frist: p.frist ? iso(p.frist) : null, naechster_schritt: p.naechster ? p.naechster.text : null, meilensteine: p.meilensteine.map(m => ({ text: m.text, datum: m.datum ? iso(m.datum) : null, erledigt: m.erledigt })) });
  R.projekte = (a) => { const st = a.status ? (STATUS.includes(a.status) ? a.status : mapStatus(a.status)) : null; const l = S.projects().filter(p => (!st || p.status === st) && (!a.verzug || p.ampel === 'rot' || p.ampel === 'gelb')); return { anzahl: l.length, projekte: l.map(pub) }; };
  R.projekt_aendern = (a) => {
    const id = findPr(a.id || a.titel); if (!id) return { fehler: 'Projekt nicht gefunden (Notiz mit #projekt)' };
    if (a.status) { const r = S.setProjectStatus(id, a.status); if (r && r.fehler) return r; }
    if (a.frist) { if (!/^\d{4}-\d\d-\d\d$/.test(a.frist)) return { fehler: 'Frist als JJJJ-MM-TT' }; S.setProjectDeadline(id, a.frist); }
    if (a.meilenstein) S.addMilestone(id, a.meilenstein, a.meilenstein_datum || '');
    if (!a.status && !a.frist && !a.meilenstein) return { fehler: 'status, frist oder meilenstein angeben' };
    return { ok: true, ...pub(S.projectOf(S.idx.byId.get(id))) };
  };
  S.AI.localExtra.unshift((t, low) => {
    if (/^(wie stehen (meine|die) projekte|projektstand|projekte)\??$/.test(low)) { const l = S.projects().filter(p => !['abgeschlossen', 'abgebrochen'].includes(p.status)); return l.length ? l.map(p => `${p.titel}: ${p.fortschritt} %, ${AMPEL[p.ampel] || LABEL[p.status]}${p.frist ? `, Frist ${inDays(p.frist)}` : ''}`).join('; ') + '.' : 'Keine laufenden Projekte.'; }
    if (/^(welche projekte sind (im verzug|in verzug|gefährdet|kritisch)|was brennt)\??$/.test(low)) { const l = S.projects().filter(p => p.ampel === 'rot' || p.ampel === 'gelb'); return l.length ? l.map(p => `${p.titel} (${p.grund})`).join('; ') + '.' : 'Kein Projekt ist im Verzug.'; }
    const m = t.match(/^was ist der n(?:ä|ae)chste schritt (?:in|bei|für) (.+?)\??$/i);
    if (m) { const id = findPr(m[1]); if (!id) return `Kein Projekt „${m[1]}“ gefunden.`; const p = S.projectOf(S.idx.byId.get(id)); return p.naechster ? `${p.titel}: ${p.naechster.text}${p.naechster.due ? ` (${inDays(p.naechster.due)})` : ''}.` : `${p.titel}: keine offene Aufgabe.`; }
    return null;
  });

  // ---------- Einbau ----------
  S.hooks.entryPanel.push((e, box) => projectBox(e, box));
  S.hooks.ready.push(() => {
    A().VIEWS.projekte = viewProjekte;
    $('#prNewT').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') S.actions['pr-new'](); });
  });
})();
