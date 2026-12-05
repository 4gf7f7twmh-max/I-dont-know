/* Erweiterungen 22: Mediathek für Bücher, Filme, Serien, Podcasts und Hörbücher aus Notizen mit Schlagwort,
   Bewertung, Status und Fortschritt im Eintrag, Lesetempo, Leseziel, Jahresbilanz, Suchoperatoren, CSV, KI-Anbindung. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const KINDS = { buch: 'Buch', film: 'Film', serie: 'Serie', podcast: 'Podcast', hoerbuch: 'Hörbuch' };
  const PLURAL = { buch: 'Bücher', film: 'Filme', serie: 'Serien', podcast: 'Podcasts', hoerbuch: 'Hörbücher' };
  const TAGK = { buch: 'buch', 'bücher': 'buch', roman: 'buch', film: 'film', filme: 'film', serie: 'serie', serien: 'serie', podcast: 'podcast', 'hörbuch': 'hoerbuch', hoerbuch: 'hoerbuch' };
  const STATUS = { geplant: 'geplant', dabei: 'dabei', fertig: 'fertig', abgebrochen: 'abgebrochen' };
  const DONE_WORD = { buch: 'Gelesen', film: 'Gesehen', serie: 'Gesehen', podcast: 'Gehört', hoerbuch: 'Gehört' };
  const statusLabel = (k, st) => ({ geplant: k === 'buch' ? 'will ich lesen' : k === 'film' || k === 'serie' ? 'will ich sehen' : 'will ich hören', dabei: k === 'buch' ? 'lese ich gerade' : k === 'film' || k === 'serie' ? 'schaue ich gerade' : 'höre ich gerade', fertig: DONE_WORD[k].toLowerCase(), abgebrochen: 'abgebrochen' })[st];
  const mapStatus = (s) => { s = String(s || '').toLowerCase().trim(); if (/abgebrochen|aufgegeben/.test(s)) return 'abgebrochen'; if (/^(will|geplant|merk|to-read|wunsch|später)/.test(s)) return 'geplant'; if (/gerade|^(lese|schaue|höre|dabei|läuft|currently)/.test(s)) return 'dabei'; if (/gelesen|gesehen|gehört|fertig|durch|^read$|beendet/.test(s)) return 'fertig'; return null; };
  const parseDate = (s) => { let m = String(s).match(/(\d{4})[-/](\d\d?)[-/](\d\d?)/); if (m) return new Date(+m[1], +m[2] - 1, +m[3], 12).getTime(); m = String(s).match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/); return m ? new Date(+m[3], +m[2] - 1, +m[1], 12).getTime() : null; };
  const RATE_STARS = /Bewertung:\s*([★☆½]+)/i, RATE_NUM = /Bewertung:\s*(\d(?:[.,]5)?)\s*(?:\/|von)\s*5/i;
  const PROG = /(?:Seite|S\.)\s*(\d+)\s*(?:von|\/)\s*(\d+)|Folge\s*(\d+)\s*(?:von|\/)\s*(\d+)/i;
  const DONE_RX = /^(?:Gelesen|Gesehen|Gehört|Beendet):\s*(.+)$/mi;

  // ---------- Erkennen ----------
  /** Medium aus einer Notiz mit #buch, #film, #serie, #podcast oder #hörbuch; sonst null. */
  S.mediaOf = (e) => {
    if (!e || e.messages) return null; const t = S.current(e), tags = [...t.split('\n').filter(l => !/^\s*(?:[-*+]|\d+[.)])\s/.test(l)).join('\n').matchAll(/(?:^|\s)#([\wäöüß-]{2,})/gi)].map(x => x[1].toLowerCase());
    const kind = tags.map(x => TAGK[x]).find(Boolean); if (!kind) return null;
    const au = t.match(/^von\s+(.+)$/mi) || t.match(/^(?:Autor(?:in)?|Regie|Von|Sprecher(?:in)?):\s*(.+)$/mi);
    let rating = null; const rs = t.match(RATE_STARS), rn = t.match(RATE_NUM);
    if (rs) { const full = (rs[1].match(/★/g) || []).length; rating = full + (rs[1].includes('½') ? 0.5 : 0); if (!rating) rating = null; } else if (rn) rating = parseFloat(rn[1].replace(',', '.'));
    const pm = t.match(PROG), prog = pm ? { cur: +(pm[1] || pm[3]), total: +(pm[2] || pm[4]), unit: pm[1] ? 'Seite' : 'Folge' } : null;
    const sm = t.match(/^(?:Status|Regal):\s*(.+)$/mi), dm = t.match(DONE_RX), done = dm ? parseDate(dm[1]) : null;
    let status = sm ? mapStatus(sm[1]) : null;
    if (!status) status = done || rating ? 'fertig' : prog ? (prog.cur >= prog.total ? 'fertig' : 'dabei') : 'geplant';
    const pages = (t.match(/^Seiten:\s*(\d+)/mi) || [])[1] || (prog && prog.unit === 'Seite' ? prog.total : null);
    const title = S.titleOf(e), y = title.match(/\((\d{4})\)\s*$/);
    return { id: e.id, art: kind, titel: title.replace(/\s*\(\d{4}\)\s*$/, ''), jahr: y ? +y[1] : null, von: au ? au[1].trim() : '', bewertung: rating, status, fortschritt: prog, seiten: pages ? +pages : null, fertig_am: status === 'fertig' ? (done || e.created) : null };
  };
  S.mediaAll = () => S.visible().filter(e => !S.AI.hidden(e)).map(S.mediaOf).filter(Boolean);
  const stars = (r) => r ? '★'.repeat(Math.floor(r)) + (r % 1 ? '½' : '') + '☆'.repeat(5 - Math.ceil(r)) : '';

  // ---------- Zurückschreiben ----------
  function setLine(text, rx, line) {
    const lines = text.split('\n'), i = lines.findIndex(l => rx.test(l));
    if (i >= 0) { lines[i] = line; return lines.join('\n'); }
    let at = lines.findIndex((l, j) => j > 0 && !/^(von\s|[A-ZÄÖÜ][\wäöü ]{1,20}:\s)/.test(l) && !/^Film\b/.test(l)); if (at < 0) at = lines.length; if (!/^#\s/.test(lines[0])) at = Math.max(at, 0);
    lines.splice(at, 0, line); return lines.join('\n');
  }
  /** Ändert Bewertung (0 bis 5), Status, Fortschritt oder Seitenzahl im Text einer Mediennotiz. */
  S.setMedia = (id, ch) => {
    const e = S.db.entries.find(x => x.id === id), m = e && S.mediaOf(e); if (!m) return null;
    let t = S.current(e); const note = [];
    if (ch.bewertung != null) {
      const r = Math.max(0, Math.min(5, Math.round(+ch.bewertung * 2) / 2));
      if (!r) t = t.replace(/,?\s*Bewertung:\s*[★☆½]+/i, '').replace(/^Bewertung:.*\n?/mi, '');
      else if (RATE_STARS.test(t)) t = t.replace(RATE_STARS, `Bewertung: ${stars(r)}`); else if (RATE_NUM.test(t)) t = t.replace(RATE_NUM, `Bewertung: ${stars(r)}`); else t = setLine(t, /^Bewertung:/i, `Bewertung: ${stars(r)}`);
      note.push(r ? `Bewertung ${String(r).replace('.', ',')}` : 'Bewertung entfernt');
      if (r && m.status === 'geplant' && ch.status == null) ch.status = 'fertig';
    }
    if (ch.seite != null) {
      const total = +ch.seiten || (m.fortschritt && m.fortschritt.total) || m.seiten, cur = Math.max(0, +ch.seite); if (!total) return { fehler: 'Gesamtzahl der Seiten fehlt' };
      const unit = m.fortschritt ? m.fortschritt.unit : (m.art === 'serie' || m.art === 'podcast' ? 'Folge' : 'Seite');
      const line = `${unit} ${Math.min(cur, total)} von ${total}`; t = PROG.test(t) ? t.replace(PROG, line) : setLine(t, /^(Seite|Folge)\s+\d/i, line); note.push(line);
      if (cur >= total && ch.status == null && m.status !== 'fertig') ch.status = 'fertig'; else if (cur < total && m.status === 'geplant' && ch.status == null) ch.status = 'dabei';
    }
    if (ch.status != null) {
      const st = STATUS[ch.status] || mapStatus(ch.status); if (!st) return { fehler: 'Status: geplant, dabei, fertig oder abgebrochen' };
      t = t.replace(/^Regal:.*$/mi, '').replace(/\n{3,}/g, '\n\n'); t = setLine(t, /^Status:/i, `Status: ${statusLabel(m.art, st)}`);
      if (st === 'fertig' && !DONE_RX.test(t)) t = setLine(t, /^(Gelesen|Gesehen|Gehört|Beendet):/i, `${DONE_WORD[m.art]}: ${iso(ch.now || Date.now())}`);
      if (st !== 'fertig') t = t.replace(/^(?:Gelesen|Gesehen|Gehört|Beendet):.*\n?/mi, '');
      note.push(statusLabel(m.art, st));
    }
    if (t === S.current(e)) return S.mediaOf(e);
    S.mutate('Medium', () => S.addVersion(e, t, 'du', note.join(', '))); return S.mediaOf(S.db.entries.find(x => x.id === id));
  };
  /** Neue Mediennotiz aus Titel, Autor und Art. */
  S.newMedia = (titel, von, art = 'buch', status = 'geplant') => {
    titel = String(titel || '').trim(); if (!titel) return null; if (!KINDS[art]) art = 'buch';
    const e = S.makeEntry({ text: `# ${titel}\n${von ? `von ${String(von).trim()}\n` : ''}Status: ${statusLabel(art, STATUS[status] || 'geplant')}\n\n#${art === 'hoerbuch' ? 'hörbuch' : art}`, source: 'notiz' });
    S.mutate('Neues Medium', d => d.entries.push(e)); return e;
  };

  // ---------- Tempo, Ziel, Bilanz ----------
  /** Seiten je Tag aus den Fassungen mit Fortschritt und geschätztes Ende. */
  S.mediaPace = (e, now = Date.now()) => {
    const pts = [[e.created, e.original], ...(e.versions || []).map(v => [v.at, v.text])].map(([at, tx]) => { const p = String(tx).match(PROG); return p ? { at, cur: +(p[1] || p[3]), total: +(p[2] || p[4]) } : null; }).filter(Boolean);
    if (pts.length < 2) return null; const a = pts[0], b = pts[pts.length - 1], days = (b.at - a.at) / 864e5; if (days < 0.5 || b.cur <= a.cur) return null;
    const per = (b.cur - a.cur) / days, left = Math.max(0, b.total - b.cur);
    return { pro_tag: Math.round(per * 10) / 10, rest: left, ende: left ? iso(now + left / per * 864e5) : null };
  };
  S.mediaGoals = () => {
    const out = {};
    S.visible().filter(e => !e.messages && !S.AI.hidden(e)).forEach(e => S.current(e).split('\n').forEach(l => { const m = l.match(/^\s*(?:[-*]\s+)?(Leseziel|Filmziel|Medienziel)\s*(\d{4})?:?\s*(\d+)/i); if (m) out[`${m[2] || new Date(e.created).getFullYear()}|${({ leseziel: 'buch', filmziel: 'film' })[m[1].toLowerCase()] || 'alle'}`] = +m[3]; }));
    return out;
  };
  S.goalStatus = (year = new Date().getFullYear(), art = 'buch', now = Date.now(), all = S.mediaAll()) => {
    const goal = S.mediaGoals()[`${year}|${art}`]; if (!goal) return null;
    const n = all.filter(m => (art === 'alle' || m.art === art) && m.status === 'fertig' && new Date(m.fertig_am).getFullYear() === year).length;
    const y0 = new Date(year, 0, 1).getTime(), y1 = new Date(year + 1, 0, 1).getTime(), frac = Math.max(0, Math.min(1, (now - y0) / (y1 - y0))), soll = Math.round(goal * frac * 10) / 10;
    return { jahr: year, art, ziel: goal, geschafft: n, soll, vorsprung: Math.round((n - soll) * 10) / 10 };
  };
  S.mediaYears = (all = S.mediaAll()) => {
    const by = new Map();
    all.filter(m => m.status === 'fertig').forEach(m => { const y = new Date(m.fertig_am).getFullYear(); const o = by.get(y) || { jahr: y, buch: 0, film: 0, serie: 0, podcast: 0, hoerbuch: 0, seiten: 0, r: [], beste: null }; o[m.art]++; o.seiten += m.art === 'buch' ? (m.seiten || 0) : 0; if (m.bewertung) { o.r.push(m.bewertung); if (!o.beste || m.bewertung > o.beste.bewertung) o.beste = m; } by.set(y, o); });
    return [...by.values()].sort((a, b) => b.jahr - a.jahr).map(o => ({ ...o, schnitt: o.r.length ? Math.round(o.r.reduce((a, b) => a + b, 0) / o.r.length * 10) / 10 : null, r: undefined }));
  };
  S.topAuthors = (all = S.mediaAll()) => { const by = new Map(); all.filter(m => m.von && m.status === 'fertig').forEach(m => { const o = by.get(m.von) || { von: m.von, n: 0, r: [] }; o.n++; if (m.bewertung) o.r.push(m.bewertung); by.set(m.von, o); }); return [...by.values()].filter(o => o.n > 1).sort((a, b) => b.n - a.n || a.von.localeCompare(b.von)).slice(0, 10).map(o => ({ von: o.von, n: o.n, schnitt: o.r.length ? Math.round(o.r.reduce((a, b) => a + b, 0) / o.r.length * 10) / 10 : null })); };
  S.mediaPick = (art = null, rnd = Math.random) => { const l = S.mediaAll().filter(m => m.status === 'geplant' && (!art || m.art === art)); return l.length ? l[Math.floor(rnd() * l.length)] : null; };
  S.mediaCsv = () => { const q = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`; return ['Titel;Von;Art;Status;Bewertung;Fertig am;Fortschritt;Seiten', ...S.mediaAll().sort((a, b) => a.titel.localeCompare(b.titel, 'de')).map(m => [q(m.titel), q(m.von), KINDS[m.art], statusLabel(m.art, m.status), m.bewertung ? String(m.bewertung).replace('.', ',') : '', m.fertig_am ? iso(m.fertig_am) : '', m.fortschritt ? `${m.fortschritt.cur}/${m.fortschritt.total}` : '', m.seiten || ''].join(';'))].join('\r\n'); };

  // ---------- Ansicht Mediathek ----------
  function viewMedien() {
    const { esc } = A(), ui = A().ui, all = S.mediaAll(), art = ui.mArt || '', st = ui.mStatus || '', sort = ui.mSort || 'neu';
    let l = all.filter(m => (!art || m.art === art) && (!st || m.status === st));
    const q = (ui.mFilter || '').toLowerCase(); if (q) l = l.filter(m => (m.titel + ' ' + m.von).toLowerCase().includes(q));
    const ts = (m) => m.fertig_am || S.idx.byId.get(m.id).created;
    l.sort(sort === 'bewertung' ? (a, b) => (b.bewertung || 0) - (a.bewertung || 0) || a.titel.localeCompare(b.titel, 'de') : sort === 'titel' ? (a, b) => a.titel.localeCompare(b.titel, 'de') : sort === 'von' ? (a, b) => (a.von || '~').localeCompare(b.von || '~', 'de') || a.titel.localeCompare(b.titel, 'de') : (a, b) => ts(b) - ts(a));
    const cnt = (f) => all.filter(f).length;
    $('#mediaMeta').textContent = `${all.length} Medien, ${cnt(m => m.status === 'dabei')} gerade dabei, ${cnt(m => m.status === 'geplant')} geplant`;
    $('#mediaSegs').innerHTML = [['', 'Alle'], ...Object.entries(PLURAL)].map(([k, n]) => `<button class="seg-btn ${art === k ? 'on' : ''}" data-act="m-art" data-k="${k}">${n} <small>${k ? cnt(m => m.art === k) : all.length}</small></button>`).join('') + '<span class="segsep"></span>' + [['', 'Jeder Status'], ['dabei', 'Dabei'], ['geplant', 'Geplant'], ['fertig', 'Fertig'], ['abgebrochen', 'Abgebrochen']].map(([k, n]) => `<button class="seg-btn ${st === k ? 'on' : ''}" data-act="m-status" data-k="${k}">${n}</button>`).join('');
    $('#mSort').value = sort; $('#mFilter').value = ui.mFilter || '';
    const goals = Object.keys(S.mediaGoals()).filter(k => +k.split('|')[0] === new Date().getFullYear()).map(k => S.goalStatus(+k.split('|')[0], k.split('|')[1], Date.now(), all)).filter(Boolean);
    $('#mediaGoal').innerHTML = goals.map(g => `<div class="mgoal"><span>${g.art === 'alle' ? 'Medienziel' : g.art === 'buch' ? 'Leseziel' : 'Filmziel'} ${g.jahr}</span><span class="mbar"><i style="width:${Math.min(100, g.geschafft / g.ziel * 100)}%"></i><em style="left:${Math.min(100, g.soll / g.ziel * 100)}%" title="Soll bis heute"></em></span><b>${g.geschafft} von ${g.ziel}</b><small class="${g.vorsprung < 0 ? 'neg' : 'pos'}">${g.vorsprung >= 0 ? `${String(g.vorsprung).replace('.', ',')} vor dem Plan` : `${String(-g.vorsprung).replace('.', ',')} hinter dem Plan`}</small></div>`).join('') || '<p class="muted">Kein Ziel für dieses Jahr. Schreib etwa „Leseziel 2026: 20“ in eine Notiz.</p>';
    $('#mediaOut').innerHTML = l.length ? `<div class="mgrid">${l.slice(0, 300).map(m => `<article class="mcard st-${m.status}"><span class="mkind">${KINDS[m.art]}${m.jahr ? ' · ' + m.jahr : ''}</span><button class="link mtitle" data-id="${m.id}">${esc(m.titel)}</button>${m.von ? `<span class="mby">${esc(m.von)}</span>` : ''}${m.bewertung ? `<span class="mstars" title="${String(m.bewertung).replace('.', ',')} von 5">${stars(m.bewertung)}</span>` : ''}${m.fortschritt && m.status !== 'fertig' ? `<span class="mbar small"><i style="width:${Math.min(100, m.fortschritt.cur / m.fortschritt.total * 100)}%"></i></span><small class="muted">${m.fortschritt.unit} ${m.fortschritt.cur} von ${m.fortschritt.total}</small>` : ''}<small class="mst">${statusLabel(m.art, m.status)}${m.fertig_am ? ' · ' + new Date(m.fertig_am).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' }) : ''}</small></article>`).join('')}</div>${l.length > 300 ? `<p class="muted">und ${l.length - 300} weitere</p>` : ''}` : `<div class="empty">${all.length ? 'Nichts passt zu diesem Filter.' : 'Noch keine Medien. Eine Notiz mit #buch, #film, #serie, #podcast oder #hörbuch erscheint hier, ebenso Importe aus Goodreads und Letterboxd.'}</div>`;
    const yrs = S.mediaYears(all), au = S.topAuthors(all);
    $('#mediaStats').innerHTML = (yrs.length ? `<h2 class="sub">Jahresbilanz</h2><table class="mtable"><thead><tr><th>Jahr</th>${Object.values(PLURAL).map(p => `<th>${p}</th>`).join('')}<th>Seiten</th><th>Schnitt</th><th>Am besten bewertet</th></tr></thead><tbody>${yrs.map(y => `<tr><td>${y.jahr}</td>${Object.keys(PLURAL).map(k => `<td>${y[k] || ''}</td>`).join('')}<td>${y.seiten ? y.seiten.toLocaleString('de-DE') : ''}</td><td>${y.schnitt ? String(y.schnitt).replace('.', ',') : ''}</td><td>${y.beste ? `<button class="link" data-id="${y.beste.id}">${esc(y.beste.titel)}</button>` : ''}</td></tr>`).join('')}</tbody></table>` : '') + (au.length ? `<h2 class="sub">Am häufigsten</h2><p>${au.map(a => `${esc(a.von)} <small class="muted">${a.n}${a.schnitt ? ', Schnitt ' + String(a.schnitt).replace('.', ',') : ''}</small>`).join(' · ')}</p>` : '');
  }
  S.actions['m-art'] = (el, ds) => { A().ui.mArt = ds.k; viewMedien(); };
  S.actions['m-status'] = (el, ds) => { A().ui.mStatus = ds.k; viewMedien(); };
  S.actions['m-csv'] = () => A().download('mediathek.csv', '﻿' + S.mediaCsv(), 'text/csv');
  S.actions['m-pick'] = () => { const m = S.mediaPick(A().ui.mArt || null); const o = $('#mPickOut'); if (!m) { o.textContent = 'Nichts Geplantes in dieser Auswahl.'; return; } o.innerHTML = `Vorschlag: <button class="link" data-id="${m.id}">${A().esc(m.titel)}</button>${m.von ? ' von ' + A().esc(m.von) : ''}`; };
  S.actions['m-new'] = () => { const t = $('#mNewT').value, v = $('#mNewV').value, k = $('#mNewK').value; const e = S.newMedia(t, v, k); if (!e) { $('#mNewT').focus(); return; } $('#mNewT').value = ''; $('#mNewV').value = ''; viewMedien(); S.UI.openEntry(e.id); };

  // ---------- Im Eintrag ----------
  function mediaBox(e, box) {
    const m = S.mediaOf(e); if (!m) return; const der = box.querySelector('.derived'); if (!der) return; const pace = m.status === 'dabei' ? S.mediaPace(e) : null;
    const r = m.bewertung || 0, unit = m.fortschritt ? m.fortschritt.unit : (m.art === 'serie' || m.art === 'podcast' ? 'Folge' : 'Seite');
    der.insertAdjacentHTML('beforebegin', `<div class="mediabox"><span class="mkind">${KINDS[m.art]}</span>
      <span class="mrate" role="group" aria-label="Bewertung">${[1, 2, 3, 4, 5].map(i => `<button class="link ${r >= i ? 'on' : r >= i - 0.5 ? 'half' : ''}" data-act="m-rate" data-v="${i}" title="${i} von 5" aria-label="${i} von 5">★</button>`).join('')}${r ? '<button class="link mclr" data-act="m-rate" data-v="0" title="Bewertung entfernen">×</button>' : ''}</span>
      <span class="mstat">${Object.keys(STATUS).map(s => `<button class="seg-btn ${m.status === s ? 'on' : ''}" data-act="m-set" data-s="${s}">${statusLabel(m.art, s)}</button>`).join('')}</span>
      ${m.status !== 'fertig' ? `<span class="mprog">${unit} <input id="mCur" type="number" min="0" value="${m.fortschritt ? m.fortschritt.cur : ''}"> von <input id="mTot" type="number" min="1" value="${m.fortschritt ? m.fortschritt.total : m.seiten || ''}"><button data-act="m-prog">Speichern</button></span>` : ''}
      ${m.fortschritt && m.status !== 'fertig' ? `<span class="mbar"><i style="width:${Math.min(100, m.fortschritt.cur / m.fortschritt.total * 100)}%"></i></span>` : ''}
      ${pace ? `<small class="muted mpace">${String(pace.pro_tag).replace('.', ',')} ${unit === 'Seite' ? 'Seiten' : 'Folgen'} am Tag${pace.ende ? `, fertig etwa am ${new Date(pace.ende + 'T12:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}` : ''}</small>` : ''}</div>`);
  }
  S.actions['m-rate'] = (el, ds) => { const id = A().ui.openId; if (!id) return; const m = S.mediaOf(S.idx.byId.get(id)); let v = +ds.v; if (m && v && m.bewertung === v) v -= 0.5; S.setMedia(id, { bewertung: v }); };
  S.actions['m-set'] = (el, ds) => { const id = A().ui.openId; if (id) S.setMedia(id, { status: ds.s }); };
  S.actions['m-prog'] = () => { const id = A().ui.openId, c = $('#mCur'), t = $('#mTot'); if (!id || !c || c.value === '') return; const r = S.setMedia(id, { seite: +c.value, seiten: +t.value || null }); if (r && r.fehler) { t.focus(); t.placeholder = 'gesamt?'; } };

  // ---------- Suchoperatoren ----------
  const pq0 = S.parseQuery;
  S.parseQuery = (q) => {
    const tests = [];
    const rest = String(q || '').replace(/(^|\s)(-?)(medium|sterne|regal):(\S+)(?=\s|$)/gi, (m0, pre, neg, op, v) => {
      op = op.toLowerCase(); v = v.toLowerCase(); let t = null;
      if (op === 'medium') { const k = TAGK[v] || (KINDS[v] ? v : null) || (v === 'alle' ? '*' : null); if (!k) return m0; t = (e) => { const m = S.mediaOf(e); return !!m && (k === '*' || m.art === k); }; }
      if (op === 'sterne') { const mm = v.match(/^([<>]=?)?(\d(?:[.,]5)?)$/); if (!mm) return m0; const n = parseFloat(mm[2].replace(',', '.')), o = mm[1] || '='; t = (e) => { const m = S.mediaOf(e), r = m && m.bewertung; if (!r) return false; return o === '>' ? r > n : o === '>=' ? r >= n : o === '<' ? r < n : o === '<=' ? r <= n : r === n; }; }
      if (op === 'regal') { const s = STATUS[v] || mapStatus(v); if (!s) return m0; t = (e) => { const m = S.mediaOf(e); return !!m && m.status === s; }; }
      tests.push(neg ? (e) => !t(e) : t); return pre || ' ';
    });
    const r = pq0(rest); if (!tests.length) return r; const all = r.test ? [r.test, ...tests] : tests; return { text: r.text, test: (e) => all.every(f => f(e)) };
  };

  // ---------- KI ----------
  const R = S.AI.run, find = (x) => S.idx.byId.get(x) ? x : S.idx.byTitle.get(String(x || '').toLowerCase());
  const pub = (m) => ({ id: m.id, titel: m.titel, von: m.von, art: KINDS[m.art], status: statusLabel(m.art, m.status), bewertung: m.bewertung, fertig_am: m.fertig_am ? iso(m.fertig_am) : null, fortschritt: m.fortschritt ? `${m.fortschritt.unit} ${m.fortschritt.cur} von ${m.fortschritt.total}` : null });
  const artOf = (s) => { s = String(s || '').toLowerCase(); return TAGK[s] || (KINDS[s] ? s : Object.keys(PLURAL).find(k => PLURAL[k].toLowerCase() === s) || null); };
  R.mediathek = (a) => {
    const art = a.art ? artOf(a.art) : null, st = a.status ? (STATUS[a.status] || mapStatus(a.status)) : null, y = +a.jahr || null;
    const l = S.mediaAll().filter(m => (!art || m.art === art) && (!st || m.status === st) && (!y || (m.fertig_am && new Date(m.fertig_am).getFullYear() === y)));
    return { anzahl: l.length, medien: l.slice(0, 60).map(pub), ziel: S.goalStatus(y || new Date().getFullYear(), art || 'buch') };
  };
  R.medium_setzen = (a) => {
    const id = find(a.id || a.titel); if (!id) return { fehler: 'Eintrag nicht gefunden' }; if (!S.mediaOf(S.idx.byId.get(id))) return { fehler: 'Der Eintrag ist kein Medium (#buch, #film, #serie, #podcast, #hörbuch)' };
    const ch = {}; if (a.bewertung != null) ch.bewertung = +a.bewertung; if (a.status) ch.status = a.status; if (a.seite != null) { ch.seite = +a.seite; if (a.seiten) ch.seiten = +a.seiten; }
    if (!Object.keys(ch).length) return { fehler: 'bewertung, status oder seite angeben' }; const r = S.setMedia(id, ch); return r && r.fehler ? r : { ok: true, ...pub(r) };
  };
  S.AI.localExtra.unshift((t, low) => {
    if (/^(was (lese|schaue|höre) ich (gerade|im moment)|woran lese ich)\??$/.test(low)) { const l = S.mediaAll().filter(m => m.status === 'dabei'); return l.length ? 'Gerade dabei: ' + l.map(m => `${m.titel}${m.von ? ' von ' + m.von : ''}${m.fortschritt ? ` (${m.fortschritt.unit} ${m.fortschritt.cur} von ${m.fortschritt.total})` : ''}`).join('; ') + '.' : 'Gerade ist nichts als begonnen markiert.'; }
    let m = low.match(/^was soll ich als n(?:ä|ae)chstes (lesen|schauen|sehen|hören)\??$/);
    if (m) { const art = m[1] === 'lesen' ? 'buch' : m[1] === 'hören' ? null : null; const p = m[1] === 'schauen' || m[1] === 'sehen' ? (S.mediaPick('film') || S.mediaPick('serie')) : S.mediaPick(art); return p ? `Wie wäre es mit „${p.titel}“${p.von ? ' von ' + p.von : ''}?` : 'Auf der Liste steht nichts Geplantes.'; }
    if (/^(leseziel|wie steht (mein|das) leseziel)\??$/.test(low)) { const g = S.goalStatus(); return g ? `Leseziel ${g.jahr}: ${g.geschafft} von ${g.ziel} Büchern, ${g.vorsprung >= 0 ? `${String(g.vorsprung).replace('.', ',')} vor dem Plan` : `${String(-g.vorsprung).replace('.', ',')} hinter dem Plan`}.` : 'Für dieses Jahr ist kein Leseziel festgelegt. Schreib etwa „Leseziel 2026: 20“ in eine Notiz.'; }
    m = low.match(/^wie viele (bücher|filme|serien|podcasts|hörbücher) habe ich (dieses|letztes|(\d{4})) ?(jahr)? ?(gelesen|gesehen|gehört)\??$/);
    if (m) { const y = m[3] ? +m[3] : new Date().getFullYear() - (m[2] === 'letztes' ? 1 : 0), art = artOf(m[1]), l = S.mediaAll().filter(x => x.art === art && x.status === 'fertig' && new Date(x.fertig_am).getFullYear() === y); return `${y}: ${l.length} ${l.length === 1 ? KINDS[art] : PLURAL[art]}${l.length ? ': ' + l.slice(0, 10).map(x => x.titel).join(', ') : ''}.`; }
    return null;
  });

  // ---------- Einbau ----------
  S.hooks.entryPanel.push((e, box) => mediaBox(e, box));
  S.hooks.ready.push(() => {
    A().VIEWS.medien = viewMedien;
    $('#mSort').addEventListener('change', (ev) => { A().ui.mSort = ev.target.value; viewMedien(); });
    $('#mFilter').addEventListener('input', (ev) => { A().ui.mFilter = ev.target.value; viewMedien(); });
    $('#mNewT').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') S.actions['m-new'](); });
  });
})();
