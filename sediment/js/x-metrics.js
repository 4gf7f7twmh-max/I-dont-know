/* Erweiterungen 25: Messreihen aus Zeilen wie „Gewicht: 72,4 kg“, „Schlaf: 7,5 h“ oder „Blutdruck: 120/80“.
   Diagramm mit gleitendem Mittel und Ziel, Kennzahlen, Trend, Wochentage, Zusammenhang zweier Reihen, Schnelleintrag, CSV, KI. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const noon = (k) => new Date(k + 'T12:00').getTime();
  const num = (v, d = 1) => (Math.round(v * 10 ** d) / 10 ** d).toLocaleString('de-DE', { maximumFractionDigits: d });
  const UNITS = 'kg|g|h|Std\\.?|Stunden|min|Minuten|km|m|cm|l|ml|kcal|bpm|mmHg|%|°C|Schritte|Liter|Tassen|Gläser|mg/dl|mmol/l';
  const LINE = new RegExp(`^\\s*(?:[-*]\\s+)?([A-Za-zÄÖÜäöü][\\wäöüß .-]{1,24}?):\\s*(-?\\d+(?:[.,]\\d+)?)(?:\\s*\\/\\s*(\\d+(?:[.,]\\d+)?))?\\s*(${UNITS})?\\s*(?:@(\\d{4}-\\d\\d-\\d\\d))?\\s*$`, 'i');
  const GOAL = new RegExp(`^\\s*(?:[-*]\\s+)?Ziel\\s+([A-Za-zÄÖÜäöü][\\wäöüß .-]{1,24}?):\\s*(-?\\d+(?:[.,]\\d+)?)\\s*(${UNITS})?\\s*$`, 'i');
  const SKIP = /^(seite|seiten|folge|frist|start|beginn|ende|budget|portionen|personen|status|bewertung|telefon|tel|mobil|leseziel|filmziel|medienziel|kapitel|version|jahr|nummer|nr|id|plz|stimmung|laune|ziel|regal|abgeschlossen|gelesen|gesehen|geburtstag|fällig|termin|datum|uhrzeit|zeit|dauer)$/i;
  const toN = (s) => parseFloat(String(s).replace(',', '.'));
  const normUnit = (u) => !u ? '' : /^(std\.?|stunden)$/i.test(u) ? 'h' : /^minuten$/i.test(u) ? 'min' : /^liter$/i.test(u) ? 'l' : u;
  const keyOf = (n) => n.trim().toLowerCase().replace(/\s+/g, ' ');

  // ---------- Auslesen ----------
  /** Messzeilen eines Textes: [{name, wert, einheit, datum?}]; „120/80“ ergibt zwei Reihen. */
  S.metricLines = (text) => {
    const out = []; let code = false;
    String(text).split('\n').forEach(l => {
      if (/^\s*```/.test(l)) { code = !code; return; } if (code) return; const m = l.match(LINE); if (!m || SKIP.test(m[1].trim()) || GOAL.test(l)) return;
      const name = m[1].trim(), u = normUnit(m[4]), d = m[5] || null;
      if (m[3] != null) { out.push({ name: `${name} oben`, wert: toN(m[2]), einheit: u, datum: d }, { name: `${name} unten`, wert: toN(m[3]), einheit: u, datum: d }); }
      else out.push({ name, wert: toN(m[2]), einheit: u, datum: d });
    });
    return out;
  };
  const titleDate = (e) => { const m = S.titleOf(e).match(/(\d{4})[-_](\d\d)[-_](\d\d)/); return m ? `${m[1]}-${m[2]}-${m[3]}` : null; };
  /** Alle Reihen. Datum: @Datum in der Zeile, sonst Datum im Titel (Tagesnotizen), sonst der Tag der Fassung, in der der Wert dazukam oder sich änderte. */
  S.metricSeries = () => {
    const by = new Map();
    const put = (name, unit, k, v, id) => { const key = keyOf(name); let s = by.get(key); if (!s) { s = { name, einheit: unit, tage: new Map(), ids: new Set() }; by.set(key, s); } if (!s.einheit && unit) s.einheit = unit; s.tage.set(k, v); s.ids.add(id); };
    S.visible().forEach(e => {
      if (e.messages || S.AI.hidden(e)) return; const td = titleDate(e), seen = new Map();
      [[e.created, e.original], ...(e.versions || []).map(v => [v.at, v.text])].forEach(([at, tx]) => S.metricLines(tx).forEach(x => { const sig = keyOf(x.name) + '|' + (x.datum || ''); if (seen.get(sig) === x.wert) return; seen.set(sig, x.wert); put(x.name, x.einheit, x.datum || td || iso(at), x.wert, e.id); }));
    });
    return [...by.values()].map(s => ({ name: s.name, einheit: s.einheit, werte: [...s.tage].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([k, v]) => ({ tag: k, t: noon(k), wert: v })), ids: [...s.ids] })).filter(s => s.werte.length >= 3).sort((a, b) => b.werte.length - a.werte.length || a.name.localeCompare(b.name, 'de'));
  };
  S.metricGoals = () => { const out = {}; S.visible().filter(e => !e.messages && !S.AI.hidden(e)).sort((a, b) => a.created - b.created).forEach(e => S.current(e).split('\n').forEach(l => { const m = l.match(GOAL); if (m) out[keyOf(m[1])] = toN(m[2]); })); return out; };
  const seriesBy = (name, all = S.metricSeries()) => all.find(s => keyOf(s.name) === keyOf(String(name || ''))) || all.find(s => keyOf(s.name).startsWith(keyOf(String(name || ''))));
  /** Kennzahlen im Zeitraum (Tage, 0 = alles): letzter Wert, Minimum, Maximum, Schnitt, Änderung, Trend je Woche, Ziel mit geschätztem Datum. */
  S.metricStats = (s, days = 0, now = Date.now()) => {
    const from = days ? noon(iso(now)) - (days - 1) * 864e5 : -Infinity, w = s.werte.filter(x => x.t >= from); if (!w.length) return null;
    const v = w.map(x => x.wert), n = w.length, mean = v.reduce((a, b) => a + b, 0) / n;
    let slope = 0; if (n >= 2) { const tx = w.map(x => (x.t - w[0].t) / 864e5), mx = tx.reduce((a, b) => a + b, 0) / n; const den = tx.reduce((a, x) => a + (x - mx) ** 2, 0); slope = den ? tx.reduce((a, x, i) => a + (x - mx) * (v[i] - mean), 0) / den : 0; }
    const goal = S.metricGoals()[keyOf(s.name)], last = w[n - 1];
    let eta = null; if (goal != null && slope && Math.sign(goal - last.wert) === Math.sign(slope)) { const d = (goal - last.wert) / slope; if (d < 3650) eta = iso(last.t + d * 864e5); }
    return { name: s.name, einheit: s.einheit, anzahl: n, letzter: last.wert, letzter_tag: last.tag, min: Math.min(...v), max: Math.max(...v), schnitt: Math.round(mean * 100) / 100, aenderung: Math.round((last.wert - w[0].wert) * 100) / 100, trend_woche: Math.round(slope * 7 * 100) / 100, ziel: goal ?? null, bis_ziel: goal != null ? Math.round((goal - last.wert) * 100) / 100 : null, ziel_erreicht_etwa: eta };
  };
  S.metricWeekdays = (s) => { const sum = Array(7).fill(0), c = Array(7).fill(0); s.werte.forEach(x => { const d = (new Date(x.t).getDay() + 6) % 7; sum[d] += x.wert; c[d]++; }); return ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((n, i) => ({ tag: n, schnitt: c[i] ? Math.round(sum[i] / c[i] * 100) / 100 : null, n: c[i] })); };
  /** Pearson-Korrelation über die Tage, an denen beide Reihen einen Wert haben. */
  S.metricCorrelation = (a, b) => {
    const mb = new Map(b.werte.map(x => [x.tag, x.wert])), pairs = a.werte.filter(x => mb.has(x.tag)).map(x => [x.wert, mb.get(x.tag)]); if (pairs.length < 3) return { n: pairs.length, r: null };
    const n = pairs.length, ma = pairs.reduce((s, p) => s + p[0], 0) / n, mb2 = pairs.reduce((s, p) => s + p[1], 0) / n;
    const cov = pairs.reduce((s, p) => s + (p[0] - ma) * (p[1] - mb2), 0), va = pairs.reduce((s, p) => s + (p[0] - ma) ** 2, 0), vb = pairs.reduce((s, p) => s + (p[1] - mb2) ** 2, 0);
    return { n, r: va && vb ? Math.round(cov / Math.sqrt(va * vb) * 100) / 100 : null };
  };
  const rWord = (r) => r == null ? 'nicht berechenbar' : Math.abs(r) < 0.2 ? 'kaum ein Zusammenhang' : Math.abs(r) < 0.5 ? `schwacher ${r > 0 ? 'gleichläufiger' : 'gegenläufiger'} Zusammenhang` : `deutlicher ${r > 0 ? 'gleichläufiger' : 'gegenläufiger'} Zusammenhang`;
  S.metricCsv = () => ['Datum;Messreihe;Wert;Einheit', ...S.metricSeries().flatMap(s => s.werte.map(x => [x.tag, `"${s.name.replace(/"/g, '""')}"`, String(x.wert).replace('.', ','), s.einheit].join(';')))].join('\r\n');
  /** Schreibt „Name: Wert Einheit“ in die Tagesnotiz von heute; legt sie bei Bedarf an. */
  S.addMetric = (name, wert, einheit, now = Date.now()) => {
    name = String(name || '').trim(); const v = typeof wert === 'number' ? wert : toN(wert); if (!name || isNaN(v) || SKIP.test(name)) return { fehler: 'Name und Zahl angeben, etwa „Gewicht 72,4 kg“' };
    const s = seriesBy(name), u = normUnit(einheit || '') || (s ? s.einheit : ''), nm = s && keyOf(s.name) === keyOf(name) ? s.name : name.charAt(0).toUpperCase() + name.slice(1);
    const line = `${nm}: ${String(v).replace('.', ',')}${u ? ' ' + u : ''}`, k = iso(now), head = `# Tagesnotiz ${k}`;
    const e = S.idx.active.find(x => x.source === 'notiz' && S.textOf(x).startsWith(head));
    if (e) { const t = S.current(e), rx = new RegExp(`^${nm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:.*$`, 'mi'); S.mutate('Messwert', () => S.addVersion(e, rx.test(t) ? t.replace(rx, line) : t.replace(/\s*$/, '') + '\n' + line, 'du', `${nm} eingetragen`)); return { ok: true, zeile: line, id: e.id }; }
    const n = S.makeEntry({ text: `${head}\n\n${line}`, source: 'notiz' }); S.mutate('Tagesnotiz', d => d.entries.push(n)); return { ok: true, zeile: line, id: n.id };
  };

  // ---------- Diagramm ----------
  function chart(s, days, goal) {
    const from = days ? noon(iso(Date.now())) - (days - 1) * 864e5 : -Infinity, w = s.werte.filter(x => x.t >= from); if (!w.length) return '<p class="muted">Keine Werte in diesem Zeitraum.</p>';
    const W = 640, H = 220, L = 44, Rr = 12, T = 12, B = 26, t0 = days ? from : w[0].t, t1 = Math.max(noon(iso(Date.now())), w[w.length - 1].t), span = Math.max(864e5, t1 - t0);
    const vals = w.map(x => x.wert).concat(goal != null ? [goal] : []), lo0 = Math.min(...vals), hi0 = Math.max(...vals), padv = (hi0 - lo0) * 0.1 || Math.abs(hi0) * 0.05 || 1, lo = lo0 - padv, hi = hi0 + padv;
    const X = (t) => L + (t - t0) / span * (W - L - Rr), Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
    const raw = (hi - lo) / 4, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(f => f * mag).find(x => x >= raw), dec = Math.max(0, -Math.floor(Math.log10(step) + 1e-9) + (step / mag === 2.5 ? 1 : 0)), ticks = []; for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) ticks.push(v); const ma = w.map((x, i) => { const win = w.filter(y => y.t > x.t - 7 * 864e5 && y.t <= x.t); return [x.t, win.reduce((a, y) => a + y.wert, 0) / win.length]; });
    const months = []; for (let d = new Date(new Date(t0).getFullYear(), new Date(t0).getMonth() + 1, 1); d.getTime() <= t1; d.setMonth(d.getMonth() + (span > 400 * 864e5 ? 3 : 1))) months.push(d.getTime());
    return `<svg class="mchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${A().esc(s.name)} im Verlauf">
      ${ticks.map(v => `<line x1="${L}" x2="${W - Rr}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="grid"/><text x="${L - 6}" y="${(Y(v) + 3).toFixed(1)}" text-anchor="end">${num(v, dec)}</text>`).join('')}
      ${months.map(t => `<line x1="${X(t).toFixed(1)}" x2="${X(t).toFixed(1)}" y1="${T}" y2="${H - B}" class="grid"/><text x="${X(t).toFixed(1)}" y="${H - 8}" text-anchor="middle">${new Date(t).toLocaleDateString('de-DE', { month: 'short' })}</text>`).join('')}
      ${goal != null ? `<line x1="${L}" x2="${W - Rr}" y1="${Y(goal).toFixed(1)}" y2="${Y(goal).toFixed(1)}" class="goal"/><text x="${W - Rr}" y="${(Y(goal) - 4).toFixed(1)}" text-anchor="end" class="goalt">Ziel ${num(goal)}</text>` : ''}
      <polyline class="raw" points="${w.map(x => `${X(x.t).toFixed(1)},${Y(x.wert).toFixed(1)}`).join(' ')}"/>
      ${w.length > 4 ? `<polyline class="ma" points="${ma.map(([t, v]) => `${X(t).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}"/>` : ''}
      ${w.map(x => `<circle cx="${X(x.t).toFixed(1)}" cy="${Y(x.wert).toFixed(1)}" r="2.6"><title>${new Date(x.t).toLocaleDateString('de-DE')}: ${num(x.wert, 2)} ${s.einheit}</title></circle>`).join('')}
    </svg>`;
  }
  const spark = (s) => { const w = s.werte.slice(-30), lo = Math.min(...w.map(x => x.wert)), hi = Math.max(...w.map(x => x.wert)), r = hi - lo || 1; return `<svg viewBox="0 0 100 24" class="spark"><polyline points="${w.map((x, i) => `${(i / Math.max(1, w.length - 1) * 100).toFixed(1)},${(22 - (x.wert - lo) / r * 20).toFixed(1)}`).join(' ')}"/></svg>`; };

  // ---------- In der Statistik ----------
  function statMetrics() {
    const out = $('#statOut'); if (!out || $('#metricStat')) return; const all = S.metricSeries(); const { esc } = A();
    const ui = A().ui, s = seriesBy(ui.metric, all) || all[0], days = ui.metricDays ?? 90;
    out.insertAdjacentHTML('beforeend', `<h2 class="sub" id="metricStat">Messreihen</h2>${!all.length ? '<p class="hint">Noch keine Messreihe. Zeilen wie „Gewicht: 72,4 kg“ oder „Schlaf: 7,5 h“ an mindestens drei Tagen ergeben eine Reihe.</p>' : ''}<div class="mquick"><input id="metricIn" class="field small" placeholder="Gewicht 72,4 kg" autocomplete="off"><button data-act="metric-add">In die Tagesnotiz</button><span id="metricMsg" class="muted"></span>${all.length ? '<button class="link" data-act="metric-csv">Alle Messwerte als CSV</button>' : ''}</div>`);
    $('#metricIn').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); S.actions['metric-add'](); } });
    if (!s) return; const st = S.metricStats(s, days), goal = S.metricGoals()[keyOf(s.name)], wd = S.metricWeekdays(s), wmx = Math.max(...wd.map(x => x.schnitt || 0)), wmn = Math.min(...wd.filter(x => x.schnitt != null).map(x => x.schnitt));
    const other = ui.metric2 ? seriesBy(ui.metric2, all) : null, cor = other && other !== s ? S.metricCorrelation(s, other) : null, u = s.einheit ? ' ' + s.einheit : '';
    out.insertAdjacentHTML('beforeend', `<div class="msel">${all.map(x => `<button class="mpick ${x === s ? 'on' : ''}" data-act="metric-pick" data-k="${esc(x.name)}"><span>${esc(x.name)}</span>${spark(x)}<small>${num(x.werte[x.werte.length - 1].wert, 2)}${x.einheit ? ' ' + esc(x.einheit) : ''}</small></button>`).join('')}</div>
      <div class="segs mdays">${[[30, '30 Tage'], [90, '90 Tage'], [365, 'Jahr'], [0, 'Alles']].map(([d, l]) => `<button class="seg-btn ${days === d ? 'on' : ''}" data-act="metric-days" data-d="${d}">${l}</button>`).join('')}</div>
      ${chart(s, days, goal)}
      ${st ? `<div class="mkpi"><div><small>Letzter Wert</small><b>${num(st.letzter, 2)}${esc(u)}</b><small class="muted">${new Date(noon(st.letzter_tag)).toLocaleDateString('de-DE')}</small></div><div><small>Schnitt</small><b>${num(st.schnitt, 2)}</b><small class="muted">${st.anzahl} Werte</small></div><div><small>Spanne</small><b>${num(st.min, 2)} bis ${num(st.max, 2)}</b></div><div><small>Trend je Woche</small><b>${st.trend_woche > 0 ? '+' : ''}${num(st.trend_woche, 2)}</b><small class="muted">Änderung ${st.aenderung > 0 ? '+' : ''}${num(st.aenderung, 2)}</small></div>${st.ziel != null ? `<div><small>Ziel ${num(st.ziel, 2)}</small><b>${st.bis_ziel === 0 ? 'erreicht' : `noch ${num(Math.abs(st.bis_ziel), 2)}`}</b><small class="muted">${st.ziel_erreicht_etwa ? 'beim jetzigen Trend etwa ' + new Date(noon(st.ziel_erreicht_etwa)).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) : st.bis_ziel ? 'Trend führt nicht zum Ziel' : ''}</small></div>` : ''}</div>` : ''}
      <h3 class="lh">Schnitt je Wochentag</h3><div class="mwd">${wd.map(x => `<div class="${x.schnitt === wmx && wmx !== wmn ? 'hi' : x.schnitt === wmn && wmx !== wmn ? 'lo' : ''}"><small>${x.tag}</small><b>${x.schnitt != null ? num(x.schnitt, 1) : '–'}</b></div>`).join('')}</div>
      ${all.length > 1 ? `<h3 class="lh">Zusammenhang mit</h3><div class="mcor"><select id="metric2"><option value="">Reihe wählen</option>${all.filter(x => x !== s).map(x => `<option ${other === x ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>${cor ? `<span>r = ${cor.r == null ? '–' : num(cor.r, 2)} an ${cor.n} gemeinsamen Tagen: ${rWord(cor.r)}</span>` : ''}</div>` : ''}`);
    const m2 = $('#metric2'); if (m2) m2.addEventListener('change', () => { A().ui.metric2 = m2.value; A().render(); });
  }
  S.actions['metric-pick'] = (el, ds) => { A().ui.metric = ds.k; A().render(); };
  S.actions['metric-days'] = (el, ds) => { A().ui.metricDays = +ds.d; A().render(); };
  S.actions['metric-csv'] = () => A().download('messwerte.csv', '﻿' + S.metricCsv(), 'text/csv');
  const parseQuick = (s) => { const m = String(s).trim().match(new RegExp(`^([A-Za-zÄÖÜäöü][\\wäöüß .-]*?)\\s*:?\\s+(-?\\d+(?:[.,]\\d+)?)\\s*(${UNITS})?$`, 'i')); return m ? { name: m[1], wert: m[2], einheit: m[3] } : null; };
  S.actions['metric-add'] = () => {
    const i = $('#metricIn'); if (!i) return; const q = parseQuick(i.value), r = q ? S.addMetric(q.name, q.wert, q.einheit) : { fehler: 'Name und Zahl angeben, etwa „Gewicht 72,4 kg“' };
    if (r.fehler) { $('#metricMsg').textContent = r.fehler; return; } A().render(); const m = $('#metricMsg'); if (m) m.textContent = `Eingetragen: ${r.zeile}`; const n = $('#metricIn'); if (n) n.focus();
  };

  // ---------- Im Eintrag ----------
  function metricBox(e, box) {
    const l = S.metricLines(S.current(e)); if (!l.length) return; const all = S.metricSeries(), rows = l.map(x => { const s = seriesBy(x.name, all); if (!s || keyOf(s.name) !== keyOf(x.name)) return null; const k = x.datum || titleDate(e), i = s.werte.findIndex(w => w.tag === k && w.wert === x.wert), prev = i > 0 ? s.werte[i - 1] : (i < 0 ? s.werte.filter(w => w.wert !== x.wert || w.tag !== k).slice(-1)[0] : null); return { x, s, prev }; }).filter(Boolean);
    if (!rows.length) return; const der = box.querySelector('.derived'); if (!der) return; const { esc } = A();
    der.insertAdjacentHTML('beforebegin', `<div class="metricbox">${rows.map(({ x, s, prev }) => { const d = prev ? Math.round((x.wert - prev.wert) * 100) / 100 : null; return `<button class="link" data-act="metric-open" data-k="${esc(s.name)}" title="In der Statistik zeigen"><span>${esc(s.name)}</span>${spark(s)}<b>${num(x.wert, 2)}${s.einheit ? ' ' + esc(s.einheit) : ''}</b>${d === 0 ? `<small class="muted">wie am ${new Date(prev.t).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })}</small>` : d != null ? `<small class="muted">${d > 0 ? '+' : ''}${num(d, 2)} zum Wert vom ${new Date(prev.t).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })}</small>` : ''}</button>`; }).join('')}</div>`);
  }
  S.actions['metric-open'] = (el, ds) => { A().ui.metric = ds.k; A().ui.view = 'statistik'; A().render(); setTimeout(() => { const h = $('#metricStat'); if (h) h.scrollIntoView(); }, 0); };

  // ---------- Suche ----------
  const pq0 = S.parseQuery;
  S.parseQuery = (q) => {
    const tests = [];
    const rest = String(q || '').replace(/(^|\s)(-?)(hat:messwert|messwert:([\wäöüß-]+))(?=\s|$)/gi, (m0, pre, neg, op, n) => {
      const t = n ? (e) => !e.messages && S.metricLines(S.current(e)).some(x => keyOf(x.name).startsWith(n.toLowerCase())) : (e) => !e.messages && S.metricLines(S.current(e)).length > 0;
      tests.push(neg ? (e) => !t(e) : t); return pre || ' ';
    });
    const r = pq0(rest); if (!tests.length) return r; const all = r.test ? [r.test, ...tests] : tests; return { text: r.text, test: (e) => all.every(f => f(e)) };
  };

  // ---------- KI ----------
  const R = S.AI.run;
  R.messreihen = (a) => {
    const all = S.metricSeries(); if (!a.name) return { reihen: all.map(s => ({ name: s.name, einheit: s.einheit, werte: s.werte.length, letzter: s.werte[s.werte.length - 1].wert, seit: s.werte[0].tag })) };
    const s = seriesBy(a.name, all); if (!s) return { fehler: 'Messreihe nicht gefunden', reihen: all.map(x => x.name) };
    return { ...S.metricStats(s, +a.tage || 0), werte: s.werte.slice(-60).map(x => ({ tag: x.tag, wert: x.wert })), wochentage: S.metricWeekdays(s) };
  };
  R.messwert_eintragen = (a) => S.addMetric(a.name, +a.wert, a.einheit || '');
  S.AI.localExtra.unshift((t, low) => {
    if (/^(welche messreihen gibt es|messreihen|messwerte)\??$/.test(low)) { const all = S.metricSeries(); return all.length ? all.map(s => `${s.name} (${s.werte.length} Werte, zuletzt ${num(s.werte[s.werte.length - 1].wert, 2)}${s.einheit ? ' ' + s.einheit : ''})`).join('; ') + '.' : 'Noch keine Messreihe. Zeilen wie „Gewicht: 72,4 kg“ an drei Tagen ergeben eine.'; }
    let m = t.match(/^wie (?:hat sich|entwickelt sich) (?:mein|meine|mein\w*|der|die|das) (.+?)(?:\s+(?:entwickelt|verändert))?\s*\??$/i);
    if (m) { const s = seriesBy(m[1].replace(/\s+(entwickelt|verändert)$/i, '')); if (!s) return null; const st = S.metricStats(s, 90), u = s.einheit ? ' ' + s.einheit : ''; return `${s.name}, letzte 90 Tage: ${st.anzahl} Werte, zuletzt ${num(st.letzter, 2)}${u}, Schnitt ${num(st.schnitt, 2)}${u}, Änderung ${st.aenderung > 0 ? '+' : ''}${num(st.aenderung, 2)}${u}, Trend ${st.trend_woche > 0 ? '+' : ''}${num(st.trend_woche, 2)}${u} je Woche${st.ziel != null ? `. Bis zum Ziel ${num(st.ziel, 2)}${u} fehlen ${num(Math.abs(st.bis_ziel), 2)}${st.ziel_erreicht_etwa ? `, beim jetzigen Trend etwa am ${new Date(noon(st.ziel_erreicht_etwa)).toLocaleDateString('de-DE')}` : ''}` : ''}.`; }
    m = t.match(/^(?:trage|notiere)\s+(.+?)\s+ein$/i) || t.match(/^(?:messwert|eintragen):?\s+(.+)$/i);
    if (m) { const q = parseQuick(m[1]); if (!q) return null; const r = S.addMetric(q.name, q.wert, q.einheit); return r.fehler || `In die Tagesnotiz eingetragen: ${r.zeile}`; }
    return null;
  });

  // ---------- Einbau ----------
  S.hooks.entryPanel.push((e, box) => metricBox(e, box));
  S.hooks.ready.push(() => { S.hooks.afterRender.push(() => { if (A().ui.view === 'statistik') statMetrics(); }); A().render(); });
})();
