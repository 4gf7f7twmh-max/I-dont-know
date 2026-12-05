/* Erweiterungen 18: Feiertage und Kalenderwochen im Kalender, Datums- und Einheitenrechnung beim Tippen, Pomodoro,
   Schreibsprint, Groß- und Kleinschreibung, Zeilen umkehren, Wort- und Satzstatistik im Eintrag, Lesestelle,
   Countdowns, hoher Kontrast, KI-Anbindung. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const wc = (t) => (String(t).match(/\S+/g) || []).length;
  const pad = (n) => String(n).padStart(2, '0');
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const noon = (y, m, d) => new Date(y, m, d, 12);
  const fmtLong = (d) => d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const num = (n, d = 6) => n.toLocaleString('de-DE', { maximumFractionDigits: d, useGrouping: false });

  // ---------- Feiertage ----------
  /** Ostersonntag nach der gregorianischen Osterformel (Meeus/Jones/Butcher). */
  S.easter = (y) => {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return noon(y, mo - 1, da);
  };
  S.STATES = { BW: 'Baden-Württemberg', BY: 'Bayern', BE: 'Berlin', BB: 'Brandenburg', HB: 'Bremen', HH: 'Hamburg', HE: 'Hessen', MV: 'Mecklenburg-Vorpommern', NI: 'Niedersachsen', NW: 'Nordrhein-Westfalen', RP: 'Rheinland-Pfalz', SL: 'Saarland', SN: 'Sachsen', ST: 'Sachsen-Anhalt', SH: 'Schleswig-Holstein', TH: 'Thüringen' };
  /** Gesetzliche Feiertage eines Jahres, bundesweit und, wenn angegeben, die des Landes (Regeln ab 2023). */
  S.holidays = (y, land) => {
    const E = S.easter(y), off = (n) => new Date(E.getTime() + n * 864e5), out = [];
    const add = (d, name, laender) => { if (!laender || (land && laender.includes(land))) out.push({ k: keyOf(d), name, bundesweit: !laender }); };
    add(noon(y, 0, 1), 'Neujahr'); add(noon(y, 0, 6), 'Heilige Drei Könige', ['BW', 'BY', 'ST']); add(noon(y, 2, 8), 'Internationaler Frauentag', ['BE', 'MV']);
    add(off(-2), 'Karfreitag'); add(E, 'Ostersonntag', ['BB']); add(off(1), 'Ostermontag'); add(noon(y, 4, 1), 'Tag der Arbeit');
    add(off(39), 'Christi Himmelfahrt'); add(off(49), 'Pfingstsonntag', ['BB']); add(off(50), 'Pfingstmontag'); add(off(60), 'Fronleichnam', ['BW', 'BY', 'HE', 'NW', 'RP', 'SL']);
    add(noon(y, 7, 15), 'Mariä Himmelfahrt', ['SL']); add(noon(y, 8, 20), 'Weltkindertag', ['TH']); add(noon(y, 9, 3), 'Tag der Deutschen Einheit');
    add(noon(y, 9, 31), 'Reformationstag', ['BB', 'HB', 'HH', 'MV', 'NI', 'SN', 'ST', 'SH', 'TH']); add(noon(y, 10, 1), 'Allerheiligen', ['BW', 'BY', 'NW', 'RP', 'SL']);
    const n22 = noon(y, 10, 22); add(new Date(n22.getTime() - ((n22.getDay() + 4) % 7) * 864e5), 'Buß- und Bettag', ['SN']);
    add(noon(y, 11, 25), '1. Weihnachtstag'); add(noon(y, 11, 26), '2. Weihnachtstag');
    return out.sort((a, b) => a.k < b.k ? -1 : 1);
  };
  const holMap = (y) => { const m = new Map(); [y - 1, y, y + 1].forEach(j => S.holidays(j, S.db.settings.holState || '').forEach(h => m.set(h.k, h.name))); return m; };
  S.isoWeek = (d) => { const t = new Date(d.getFullYear(), d.getMonth(), d.getDate()); t.setDate(t.getDate() + 3 - (t.getDay() + 6) % 7); const w1 = new Date(t.getFullYear(), 0, 4); return { kw: 1 + Math.round(((t - w1) / 864e5 - 3 + (w1.getDay() + 6) % 7) / 7), jahr: t.getFullYear() }; };

  function calExtra() {
    const g = $('#calGrid'); if (!g || g.classList.contains('week')) return;
    const cells = [...g.querySelectorAll('.cday[data-k]')]; if (!cells.length) return;
    const hm = holMap(+cells[0].dataset.k.slice(0, 4));
    cells.forEach((c, i) => {
      const k = c.dataset.k, d = new Date(k + 'T12:00'), name = hm.get(k);
      if (name && !c.classList.contains('hol')) { c.classList.add('hol'); c.title = name; c.insertAdjacentHTML('beforeend', `<small class="holn">${A().esc(name)}</small>`); }
      if ((d.getDay() === 1 || i === 0) && !c.querySelector('.kw')) c.insertAdjacentHTML('afterbegin', `<small class="kw">KW ${S.isoWeek(d).kw}</small>`);
    });
    const h2 = $('#calDay h2.sub'), sel = g.querySelector('.cday.sel');
    if (h2 && sel && hm.get(sel.dataset.k) && !$('#calDay .holday')) h2.insertAdjacentHTML('afterend', `<p class="holday">Feiertag: ${A().esc(hm.get(sel.dataset.k))}</p>`);
  }
  function holSelect() {
    const head = $('[data-act="week-review"]'); if (!head || $('#holState')) return;
    head.parentElement.insertAdjacentHTML('beforeend', `<select id="holState" title="Feiertage welches Bundeslands"><option value="">Feiertage bundesweit</option>${Object.entries(S.STATES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>`);
    const s = $('#holState'); s.value = S.db.settings.holState || ''; s.addEventListener('change', () => { S.setSetting('holState', s.value); A().render(); });
  }
  if (S.upcoming) { const up0 = S.upcoming; S.upcoming = (days = 30) => { const now = new Date(), t0 = noon(now.getFullYear(), now.getMonth(), now.getDate()).getTime(), hm = holMap(now.getFullYear()); const hol = [...hm].map(([k, name]) => ({ t: new Date(k + 'T12:00').getTime(), art: 'Feiertag', text: name })).filter(h => h.t >= t0 && h.t - t0 < days * 864e5); return [...up0(days), ...hol].sort((a, b) => a.t - b.t); }; }

  // ---------- Datumsrechnung ----------
  const MONTHS = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
  function parseDate(s, now = new Date()) {
    s = s.trim().toLowerCase(); const t = noon(now.getFullYear(), now.getMonth(), now.getDate());
    if (s === 'heute') return t; if (s === 'morgen') return new Date(t.getTime() + 864e5); if (s === 'gestern') return new Date(t.getTime() - 864e5);
    const NAMED = { heiligabend: [12, 24], weihnachten: [12, 25], silvester: [12, 31], neujahr: [1, 1], ostern: null };
    if (s in NAMED) { const f = (y) => NAMED[s] ? noon(y, NAMED[s][0] - 1, NAMED[s][1]) : S.easter(y); const d = f(t.getFullYear()); return d < t ? f(t.getFullYear() + 1) : d; }
    let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/); if (m) return valid(+m[1], +m[2], +m[3]);
    m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4})?$/); if (m) return valid(m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : now.getFullYear(), +m[2], +m[1]);
    m = s.match(/^(\d{1,2})\.\s*([a-zä]+)\s*(\d{4})?$/); if (m && MONTHS.indexOf(m[2]) >= 0) return valid(m[3] ? +m[3] : now.getFullYear(), MONTHS.indexOf(m[2]) + 1, +m[1]);
    return null;
  }
  const valid = (y, mo, d) => { const r = noon(y, mo - 1, d); return r.getMonth() === mo - 1 && r.getDate() === d ? r : null; };
  const addMonths = (d, n) => { const day = d.getDate(), r = noon(d.getFullYear(), d.getMonth() + n, 1), last = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate(); r.setDate(Math.min(day, last)); return r; };
  const DATE = String.raw`(?:heute|morgen|gestern|heiligabend|weihnachten|silvester|neujahr|ostern|\d{4}-\d{2}-\d{2}|\d{1,2}\.\d{1,2}\.(?:\d{4}|\d{2})?|\d{1,2}\.\s*[a-zäA-ZÄ]+(?:\s+\d{4})?)`;
  const dayDiff = (a, b) => Math.round((b - a) / 864e5);
  const tageText = (n, dat) => `${Math.abs(n).toLocaleString('de-DE')} ${Math.abs(n) === 1 ? 'Tag' : dat ? 'Tagen' : 'Tage'}`;
  /** Rechnet mit Daten: „heute + 30 Tage“, „24.12.2026 - heute“, „bis 24.12.“, „1.1.2027“. Gibt Text oder null zurück. */
  S.dateCalc = (expr, now = new Date()) => {
    const s = String(expr).trim().replace(/\s+/g, ' ');
    let m = s.match(new RegExp(`^(${DATE}) ([+-]) (\\d+) (tage?n?|wochen?|monate?n?|jahre?n?)$`, 'i'));
    if (m) { const d = parseDate(m[1], now); if (!d) return null; const n = (m[2] === '-' ? -1 : 1) * +m[3], u = m[4].toLowerCase(); const r = /^t/.test(u) ? new Date(d.getTime() + n * 864e5) : /^w/.test(u) ? new Date(d.getTime() + 7 * n * 864e5) : /^m/.test(u) ? addMonths(d, n) : addMonths(d, 12 * n); return fmtLong(noon(r.getFullYear(), r.getMonth(), r.getDate())); }
    m = s.match(new RegExp(`^(${DATE}) - (${DATE})$`, 'i'));
    if (m) { const a = parseDate(m[1], now), b = parseDate(m[2], now); if (!a || !b) return null; return tageText(dayDiff(b, a)); }
    m = s.match(new RegExp(`^(?:tage )?(bis|seit) (${DATE})$`, 'i'));
    if (m) { const d = parseDate(m[2], now), t = parseDate('heute', now); if (!d) return null; const n = m[1].toLowerCase() === 'bis' ? dayDiff(t, d) : dayDiff(d, t); return n < 0 ? (m[1].toLowerCase() === 'bis' ? `vor ${tageText(n, true)} vorbei` : `erst in ${tageText(n, true)}`) : tageText(n); }
    m = s.match(new RegExp(`^(?:wochentag |kw )?(${DATE})$`, 'i'));
    if (m && !/^\d+$/.test(m[1])) { const d = parseDate(m[1], now); if (!d) return null; const w = S.isoWeek(d); return `${d.toLocaleDateString('de-DE', { weekday: 'long' })}, KW ${w.kw}`; }
    return null;
  };

  // ---------- Einheiten ----------
  const U = {
    'Länge': { base: 'm', u: { mm: 1e-3, cm: 1e-2, dm: 0.1, m: 1, meter: 1, km: 1e3, in: 0.0254, zoll: 0.0254, ft: 0.3048, fuß: 0.3048, yd: 0.9144, mi: 1609.344, meile: 1609.344, meilen: 1609.344, sm: 1852, nm: 1852 } },
    'Masse': { base: 'kg', u: { mg: 1e-6, g: 1e-3, gramm: 1e-3, kg: 1, t: 1e3, tonne: 1e3, tonnen: 1e3, lb: 0.45359237, lbs: 0.45359237, oz: 0.028349523125, unze: 0.028349523125, unzen: 0.028349523125, pfund: 0.5 } },
    'Volumen': { base: 'l', u: { ml: 1e-3, cl: 1e-2, dl: 0.1, l: 1, liter: 1, m3: 1e3, cm3: 1e-3, gal: 3.785411784, gallone: 3.785411784, gallonen: 3.785411784, floz: 0.0295735295625, cup: 0.2365882365, tl: 0.005, el: 0.015 } },
    'Fläche': { base: 'm2', u: { mm2: 1e-6, cm2: 1e-4, m2: 1, ar: 100, ha: 1e4, hektar: 1e4, km2: 1e6, ft2: 0.09290304, acre: 4046.8564224 } },
    'Geschwindigkeit': { base: 'm/s', u: { 'm/s': 1, 'km/h': 1 / 3.6, kmh: 1 / 3.6, mph: 0.44704, kn: 1852 / 3600, knoten: 1852 / 3600 } },
    'Zeit': { base: 's', u: { ms: 1e-3, s: 1, sek: 1, sekunden: 1, min: 60, minuten: 60, h: 3600, std: 3600, stunden: 3600, tag: 86400, tage: 86400, d: 86400, woche: 604800, wochen: 604800, jahr: 31557600, jahre: 31557600 } },
    'Datenmenge': { base: 'byte', u: { bit: 0.125, byte: 1, kb: 1e3, mb: 1e6, gb: 1e9, tb: 1e12, kib: 1024, mib: 1048576, gib: 1073741824, tib: 1099511627776 } },
  };
  const TEMP = { c: 'c', '°c': 'c', celsius: 'c', f: 'f', '°f': 'f', fahrenheit: 'f', k: 'k', kelvin: 'k' };
  const normU = (u) => u.toLowerCase().replace(/²/g, '2').replace(/³/g, '3').replace(/\.$/, '');
  /** „5 km in mi“, „20 °C in F“, „3 GiB in MB“. Gibt { wert, von, nach, art } oder null zurück. */
  S.convert = (expr) => {
    const m = String(expr).trim().match(/^(-?\d[\d.,]*)\s*(°?\s?[a-zA-Zäöüß²³/]+)\s+(?:in|nach|zu|to|→|->)\s+(°?\s?[a-zA-Zäöüß²³/]+)$/i); if (!m) return null;
    const v = parseFloat(m[1].includes(',') ? m[1].replace(/\./g, '').replace(',', '.') : m[1]); if (isNaN(v)) return null;
    const a = normU(m[2].replace(/\s/g, '')), b = normU(m[3].replace(/\s/g, ''));
    if (TEMP[a] && TEMP[b]) { const c = TEMP[a] === 'c' ? v : TEMP[a] === 'f' ? (v - 32) * 5 / 9 : v - 273.15; const r = TEMP[b] === 'c' ? c : TEMP[b] === 'f' ? c * 9 / 5 + 32 : c + 273.15; return { wert: Math.round(r * 100) / 100, von: m[2].trim(), nach: m[3].trim(), art: 'Temperatur' }; }
    for (const [art, g] of Object.entries(U)) if (g.u[a] != null && g.u[b] != null) { const r = v * g.u[a] / g.u[b]; return { wert: Math.abs(r) >= 1 ? Math.round(r * 1e4) / 1e4 : Number(r.toPrecision(4)), von: m[2].trim(), nach: m[3].trim(), art }; }
    return null;
  };
  S.UNIT_KINDS = ['Temperatur', ...Object.keys(U)];

  function smartInput(ev) {
    if (ev.inputType !== 'insertText' || ev.data !== '=') return;
    const w = ev.target, pos = w.selectionStart, before = w.value.slice(0, pos), line = before.slice(before.lastIndexOf('\n') + 1, -1);
    const words = line.trim().split(/\s+/); let r = null;
    for (let i = 0; i < words.length && !r; i++) {
      const expr = words.slice(i).join(' '); if (!/\d/.test(expr) && !/^(tage )?(bis|seit) /i.test(expr)) continue;
      const c = S.convert(expr); if (c) r = `${num(c.wert, 4)} ${c.nach}`; else if (/[a-zäöü]|\d\.\d{1,2}\./i.test(expr)) r = S.dateCalc(expr);
    }
    if (!r) return; const ins = ' ' + r; w.value = before + ins + w.value.slice(pos); w.setSelectionRange(pos + ins.length, pos + ins.length); w.dispatchEvent(new Event('input'));
  }

  // ---------- Pomodoro und Schreibsprint ----------
  const P = { phase: null, end: 0, timer: null };
  const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${pad(s % 60)}`; };
  function wmsg(t) { const s = $('#lineMsg'); if (s) { s.textContent = t; clearTimeout(wmsg.t); wmsg.t = setTimeout(() => { s.textContent = ''; }, 6000); } }
  S.pomo = {
    start(now = Date.now(), phase = 'arbeit') { const min = phase === 'arbeit' ? (S.db.settings.pomoWork || 25) : (S.db.settings.pomoBreak || 5); P.phase = phase; P.end = now + min * 6e4; if (!P.timer) P.timer = setInterval(() => S.pomo.tick(), 1000); S.pomo.show(now); },
    stop() { P.phase = null; clearInterval(P.timer); P.timer = null; S.pomo.show(); },
    tick(now = Date.now()) {
      if (!P.phase) return; if (now < P.end) return S.pomo.show(now);
      if (P.phase === 'arbeit') { const k = A().dayKey(now), m = { ...(S.db.settings.pomoLog || {}) }; m[k] = (m[k] || 0) + 1; S.setSetting('pomoLog', m); wmsg(`Pomodoro geschafft (${m[k]} heute). Fünf Minuten Pause.`); S.pomo.start(now, 'pause'); }
      else { wmsg('Pause vorbei.'); S.pomo.stop(); }
    },
    show(now = Date.now()) { const b = $('[data-act="pomo"]'); if (!b) return; const n = (S.db.settings.pomoLog || {})[A().dayKey(Date.now())] || 0; b.classList.toggle('on', !!P.phase); b.textContent = P.phase ? `${P.phase === 'arbeit' ? 'Pomodoro' : 'Pause'} ${mmss(P.end - now)}` : `Pomodoro${n ? ' · ' + n : ''}`; },
    state: () => ({ phase: P.phase, rest: P.phase ? P.end - Date.now() : 0 }),
  };
  S.actions['pomo'] = () => P.phase ? S.pomo.stop() : S.pomo.start();
  const SP = { end: 0, start: 0, words: 0, min: 0, timer: null };
  S.sprint = {
    start(min, now = Date.now()) { SP.min = min; SP.start = now; SP.end = now + min * 6e4; SP.words = wc($('#writer').value); if (!SP.timer) SP.timer = setInterval(() => S.sprint.tick(), 1000); S.sprint.show(now); },
    tick(now = Date.now()) { if (!SP.end) return; if (now < SP.end) return S.sprint.show(now); return S.sprint.finish(now); },
    finish(now = Date.now()) {
      const n = Math.max(0, wc($('#writer').value) - SP.words), mins = Math.max(1 / 60, (Math.min(now, SP.end) - SP.start) / 6e4), r = { at: now, min: Math.round(mins * 10) / 10, woerter: n, proMinute: Math.round(n / mins * 10) / 10 };
      clearInterval(SP.timer); SP.timer = null; SP.end = 0; const list = [...(S.db.settings.sprints || []), r].slice(-30); S.setSetting('sprints', list);
      const best = Math.max(...list.map(x => x.proMinute)); wmsg(`Sprint: ${n} Wörter in ${num(r.min, 1)} Minuten, ${num(r.proMinute, 1)} pro Minute${r.proMinute >= best && list.length > 1 ? ', bisher bester Sprint' : ''}.`); S.sprint.show(); return r;
    },
    show(now = Date.now()) { const b = $('[data-act="sprint"]'); if (!b) return; b.classList.toggle('on', !!SP.end); b.textContent = SP.end ? `Sprint ${mmss(SP.end - now)} · +${Math.max(0, wc($('#writer').value) - SP.words)}` : 'Sprint'; },
  };
  S.actions['sprint'] = () => { if (SP.end) return S.sprint.finish(); const v = prompt('Sprint: wie viele Minuten?', S.db.settings.sprintMin || 15); const n = parseInt(v, 10); if (!n || n < 1 || n > 180) return; S.setSetting('sprintMin', n); S.sprint.start(n); };

  // ---------- Text: Schreibweise, Zeilen umkehren ----------
  S.cycleCase = (t) => { const up = t.toLocaleUpperCase('de-DE'), low = t.toLocaleLowerCase('de-DE'); if (t === up && t !== low) return low; if (t === low) return low.replace(/(^|[\s„"(-])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase('de-DE')); return up; };
  S.reverseLines = (t) => t.split('\n').reverse().join('\n');
  S.actions['case-cycle'] = () => { const w = $('#writer'), a = w.selectionStart, b = w.selectionEnd; if (a === b) return wmsg('Erst Text markieren.'); const r = S.cycleCase(w.value.slice(a, b)); w.value = w.value.slice(0, a) + r + w.value.slice(b); w.setSelectionRange(a, a + r.length); w.focus(); w.dispatchEvent(new Event('input')); };
  S.actions['reverse-lines'] = () => {
    const w = $('#writer'); let a = w.selectionStart, b = w.selectionEnd;
    if (a === b) { a = 0; b = w.value.length; } else { a = w.value.lastIndexOf('\n', a - 1) + 1; const nl = w.value.indexOf('\n', b - (w.value[b - 1] === '\n' ? 1 : 0)); b = nl < 0 ? w.value.length : nl; }
    const part = w.value.slice(a, b), r = S.reverseLines(part); if (r === part) return wmsg('Nichts umzukehren.');
    w.value = w.value.slice(0, a) + r + w.value.slice(b); w.setSelectionRange(a, a + r.length); w.focus(); w.dispatchEvent(new Event('input')); wmsg('Zeilen umgekehrt');
  };

  // ---------- Wort- und Satzstatistik im Eintrag ----------
  S.topWords = (text, n = 12) => { const c = new Map(); S.tokens(text).forEach(w => c.set(w, (c.get(w) || 0) + 1)); return [...c].filter(x => x[1] > 1).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'de')).slice(0, n).map(([wort, anzahl]) => ({ wort, anzahl })); };
  S.sentencesOf = (text) => String(text).replace(/```[\s\S]*?```/g, ' ').split('\n').filter(l => !/^\s*(#|\||[-*]\s|\d+\.\s|>)/.test(l)).join(' ').replace(/\b(z|d|u|v|bzw|ca|vgl|etc|Nr|Dr|Prof|S|usw)\.\s/g, '$1§ ').split(/(?<=[.!?…])\s+(?=[A-ZÄÖÜ„"\d])/).map(s => s.replace(/§/g, '.').trim()).filter(s => wc(s) >= 2);
  S.sentenceStats = (text) => {
    const ss = S.sentencesOf(text), lens = ss.map(wc), buckets = [[1, 5], [6, 10], [11, 15], [16, 20], [21, 30], [31, Infinity]];
    return { saetze: ss.length, mittel: ss.length ? Math.round(lens.reduce((a, b) => a + b, 0) / ss.length * 10) / 10 : 0, verteilung: buckets.map(([lo, hi]) => ({ von: lo, bis: hi === Infinity ? null : hi, anzahl: lens.filter(l => l >= lo && l <= hi).length })), laengste: ss.map((s, i) => ({ s, n: lens[i] })).sort((a, b) => b.n - a.n).slice(0, 3) };
  };
  function wordBox(e, box) {
    if (e.messages) return; const t = S.current(e); if (wc(t) < 80) return; const der = box.querySelector('.derived'); if (!der) return; const { esc } = A();
    const tw = S.topWords(t), st = S.sentenceStats(t), mx = Math.max(1, ...st.verteilung.map(v => v.anzahl));
    der.insertAdjacentHTML('beforebegin', `<details class="wordbox"><summary>Wörter und Sätze</summary>
      <h4>Häufigste Wörter</h4><p class="tw">${tw.map(x => `<span>${esc(x.wort)} <b>${x.anzahl}</b></span>`).join(' ') || '<span class="muted">kein Wort kommt mehrfach vor</span>'}</p>
      <h4>Satzlängen</h4><p class="muted">${st.saetze} Sätze, im Mittel ${num(st.mittel, 1)} Wörter</p>
      <div class="slen">${st.verteilung.map(v => `<div><span>${v.bis ? `${v.von}–${v.bis}` : `über ${v.von - 1}`}</span><i style="width:${Math.round(v.anzahl / mx * 100)}%"></i><b>${v.anzahl}</b></div>`).join('')}</div>
      ${st.laengste.length ? `<h4>Längste Sätze</h4><ol class="lsent">${st.laengste.map(x => `<li>${esc(x.s.length > 220 ? x.s.slice(0, 220) + ' …' : x.s)} <small class="muted">${x.n} Wörter</small></li>`).join('')}</ol>` : ''}</details>`);
  }

  // ---------- Lesestelle ----------
  const RP = { id: null, t: null };
  function savePos() { const h = $('#pEntry'); if (!h || !RP.id) return; const max = h.scrollHeight - h.clientHeight; if (max < 200) return; const r = Math.round(h.scrollTop / max * 1000) / 1000; const m = { ...(S.db.settings.readPos || {}) }; if (r < 0.03 || r > 0.97) delete m[RP.id]; else m[RP.id] = r; const keys = Object.keys(m); if (keys.length > 200) delete m[keys[0]]; S.setSetting('readPos', m); }
  function restorePos(e, box) {
    RP.id = e.id; const r = (S.db.settings.readPos || {})[e.id]; if (!r) return;
    setTimeout(() => { const h = $('#pEntry'); if (!h || RP.id !== e.id) return; const max = h.scrollHeight - h.clientHeight; if (max < 200) return; h.scrollTop = r * max; const pr = box.querySelector('.prose'); if (pr && !box.querySelector('.resume')) pr.insertAdjacentHTML('beforebegin', `<p class="resume muted">An der Lesestelle weitergelesen (${Math.round(r * 100)} %). <button class="link" data-act="read-top">Zum Anfang</button></p>`); }, 60);
  }
  S.actions['read-top'] = () => { const h = $('#pEntry'); if (h) h.scrollTop = 0; const m = { ...(S.db.settings.readPos || {}) }; delete m[RP.id]; S.setSetting('readPos', m); };

  // ---------- Countdowns ----------
  S.countdowns = (now = new Date()) => { const t = noon(now.getFullYear(), now.getMonth(), now.getDate()); return (S.db.settings.countdowns || []).map((c, i) => { const d = new Date(c.date + 'T12:00'), n = dayDiff(t, d); return { i, name: c.name, date: c.date, tage: n, text: n > 0 ? `noch ${tageText(n)}` : n === 0 ? 'heute' : `seit ${tageText(n, true)}` }; }).sort((a, b) => (a.tage < 0) - (b.tage < 0) || Math.abs(a.tage) - Math.abs(b.tage)); };
  function countBox() {
    const soon = $('#calSoon'); if (!soon) return; let box = $('#countOut'); if (!box) { soon.insertAdjacentHTML('afterend', '<section id="countOut" class="countbox"></section>'); box = $('#countOut'); }
    const { esc } = A(), list = S.countdowns();
    box.innerHTML = `<h2 class="sub">Countdowns</h2>${list.length ? `<ul class="cdl">${list.map(c => `<li class="${c.tage < 0 ? 'past' : ''}"><b>${esc(c.name)}</b> <span>${c.text}</span> <small class="muted">${new Date(c.date + 'T12:00').toLocaleDateString('de-DE')}</small> <button class="link" data-act="cd-del" data-i="${c.i}" title="Entfernen">×</button></li>`).join('')}</ul>` : '<p class="muted">Zähle die Tage bis zu einem Termin oder seit einem Ereignis.</p>'}
      <div class="row wrap"><input id="cdName" class="field small" placeholder="Wofür, z. B. Urlaub"><input id="cdDate" class="field small" type="date"><button data-act="cd-add">Hinzufügen</button></div>`;
  }
  S.actions['cd-add'] = () => { const n = $('#cdName').value.trim(), d = $('#cdDate').value; if (!n || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return; S.setSetting('countdowns', [...(S.db.settings.countdowns || []), { name: n, date: d }]); countBox(); };
  S.actions['cd-del'] = (el, ds) => { const l = [...(S.db.settings.countdowns || [])]; l.splice(+ds.i, 1); S.setSetting('countdowns', l); countBox(); };

  // ---------- Hoher Kontrast ----------
  const applyContrast = () => document.body.classList.toggle('hc', !!S.db.settings.highContrast);

  // ---------- KI ----------
  const R = S.AI.run;
  R.feiertage = (a) => { const y = +a.jahr || new Date().getFullYear(), land = a.land && S.STATES[String(a.land).toUpperCase()] ? String(a.land).toUpperCase() : ''; return { jahr: y, land: land ? S.STATES[land] : 'bundesweit', feiertage: S.holidays(y, land).map(h => ({ datum: h.k, name: h.name, wochentag: new Date(h.k + 'T12:00').toLocaleDateString('de-DE', { weekday: 'long' }) })) }; };
  R.umrechnen = (a) => { const r = S.convert(`${a.wert} ${a.von} in ${a.nach}`); return r ? { ...r, text: `${num(+a.wert, 6)} ${a.von} = ${num(r.wert, 4)} ${a.nach}` } : { fehler: 'Einheiten nicht bekannt oder nicht vergleichbar', arten: S.UNIT_KINDS }; };
  R.datum = (a) => { const r = S.dateCalc(String(a.ausdruck || '')); return r ? { ergebnis: r } : { fehler: 'Ausdruck nicht verstanden. Beispiele: „heute + 30 Tage“, „24.12.2026 - heute“, „bis 1.1.2027“, „3.10.2027“' }; };
  S.AI.localExtra.unshift((t, low) => {
    let m = low.match(/^wie viele tage (bis|seit) (.+?)\??$/); if (m) { const r = S.dateCalc(`${m[1]} ${m[2].replace(/^(zum|zur|dem|den|an|am)\s+/, '')}${/\d{1,2}\.\d{1,2}$/.test(m[2]) ? '.' : ''}`); return r ? `${r[0].toUpperCase()}${r.slice(1)}.` : null; }
    m = t.match(/^(?:rechne |wie viel sind |was sind )?(-?\d[\d.,]*\s*°?\s?\S+ (?:in|nach) \S+?)\??$/i); if (m) { const r = S.convert(m[1].replace(/meilen\b/i, 'mi')); if (r) return `${m[1].replace(/\s+(in|nach)\s+\S+$/i, '')} = ${num(r.wert, 4)} ${r.nach}`; }
    m = low.match(/^wann ist ostern(?: (\d{4}))?\??$/); if (m) { const d = S.easter(+m[1] || new Date().getFullYear()); return `Ostersonntag ist am ${fmtLong(d)}.`; }
    m = low.match(/^(?:welche )?feiertage(?: (\d{4}))?\??$/); if (m) { const r = R.feiertage({ jahr: m[1], land: S.db.settings.holState }); return `Feiertage ${r.jahr} (${r.land}): ` + r.feiertage.map(h => `${h.name} ${new Date(h.datum + 'T12:00').toLocaleDateString('de-DE')}`).join(', '); }
    if (/^(starte |start )?pomodoro( starten)?$/.test(low)) { S.pomo.start(); return 'Pomodoro läuft: 25 Minuten. Der Knopf im Schreibfeld zeigt die Restzeit.'; }
    return null;
  });

  // ---------- Einbau ----------
  S.hooks.entryPanel.push((e, box) => { wordBox(e, box); restorePos(e, box); });
  ['cal-prev', 'cal-next', 'cal-mode', 'cal-day', 'cal-today'].forEach(k => { const f = S.actions[k]; if (f) S.actions[k] = (...a) => { const r = f(...a); calExtra(); return r; }; });
  S.hooks.ready.push(() => {
    const w = $('#writer'); w.addEventListener('input', smartInput);
    const wt = $('#wTools'), msg = $('#lineMsg'), btns = '<button class="seg-btn" data-act="pomo" title="25 Minuten schreiben, 5 Minuten Pause">Pomodoro</button><button class="seg-btn" data-act="sprint" title="Wörter in einer festen Zeit zählen">Sprint</button><button class="seg-btn" data-act="case-cycle" title="Markierung: GROSS, klein, Wortanfänge groß">Aa</button><button class="seg-btn" data-act="reverse-lines" title="Reihenfolge der markierten Zeilen umkehren">Zeilen umkehren</button>';
    if (msg) msg.insertAdjacentHTML('beforebegin', btns); else if (wt) wt.insertAdjacentHTML('beforeend', btns);
    S.pomo.show();
    const rm = $('#reduceMotion'); if (rm) { rm.closest('label').insertAdjacentHTML('afterend', '<label class="frow"><span>Hoher Kontrast</span><input type="checkbox" id="highContrast"></label>'); const hc = $('#highContrast'); hc.checked = !!S.db.settings.highContrast; hc.addEventListener('change', () => { S.setSetting('highContrast', hc.checked); applyContrast(); }); }
    applyContrast();
    let st; $('#pEntry').addEventListener('scroll', () => { clearTimeout(st); st = setTimeout(savePos, 250); });
    S.hooks.afterRender.push(() => { if (A().ui.view === 'kalender') { holSelect(); calExtra(); countBox(); } });
    A().render();
  });
})();
