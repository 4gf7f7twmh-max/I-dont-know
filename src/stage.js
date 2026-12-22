(function (HZ) {
'use strict';

// Bühne für alles, was kein Kartenspiel ist: Aufgabenkarten, Abstimmungen, Eingabefelder, Punktestände.
// Jedes Spiel beschreibt sein Bild als HTML-Text, der Rest wird nur dort geändert, wo sich etwas tut.
const { $, esc, does, stamp, toast } = HZ.UI;
const P = HZ.Play, T = HZ.Table, A = HZ.Audio, Art = HZ.Art, G = HZ.Gfx, Net = HZ.Net;

const St = HZ.Stage = {};

// ---------- Bild abgleichen ----------
const key = (n) => (n.nodeType === 1 ? n.getAttribute('data-k') || n.id || '' : '');
function same(a, b) { return a.nodeType === b.nodeType && a.nodeName === b.nodeName && key(a) === key(b); }
function patch(o, n) {
  if (o.nodeType !== 1) { if (o.data !== n.data) o.data = n.data; return; }
  if (o.hasAttribute('data-own')) return;                                   // gehört dem Spiel selbst (Leinwand, Animation)
  for (const a of [...n.attributes]) if (o.getAttribute(a.name) !== a.value && !(a.name === 'value')) o.setAttribute(a.name, a.value);
  for (const a of [...o.attributes]) if (!n.hasAttribute(a.name) && a.name !== 'value') o.removeAttribute(a.name);
  if (o.nodeName === 'INPUT' || o.nodeName === 'TEXTAREA') return;
  sync(o, n);
}
function sync(o, n) {
  let cur = o.firstChild;
  for (const x of [...n.childNodes]) {
    let m = null;
    for (let c = cur; c; c = c.nextSibling) if (same(c, x)) { m = c; break; }
    if (m) {
      if (m !== cur) o.insertBefore(m, cur); else cur = cur.nextSibling;
      patch(m, x);
    } else o.insertBefore(x, cur);
  }
  while (cur) { const c = cur; cur = cur.nextSibling; o.removeChild(c); }
}
St.morph = function (el, html) {
  if (el._html === html) return false;
  el._html = html;
  const t = document.createElement('template');
  t.innerHTML = html;
  sync(el, t.content);
  return true;
};

// ---------- Bausteine ----------
const mem = (id) => HZ.App.member(id) || { av: 0 };
St.face = (id, cls) => `<div class="face ${cls || ''}">${Art.avatar(mem(id).av)}</div>`;
St.who = (id, cls, sub) => `<div class="who ${cls || ''}">${St.face(id)}<span>${esc(HZ.App.name(id))}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;
// Karte auf dem Tisch. o: { k (Schlüssel, neue Karte dreht sich ein), kick, title, text, cls, more }
St.card = (o) => `<article class="tcard ${o.cls || ''}" data-k="${esc(o.k || 'karte')}">${o.kick ? `<div class="kick">${o.kick}</div>` : ''}${o.title ? `<h3>${o.title}</h3>` : ''}${o.text ? `<p class="${o.text.length > 110 ? 'long' : o.text.length > 60 ? 'mid' : ''}">${o.text}</p>` : ''}${o.more || ''}</article>`;
// Gesichter zum Antippen. o: { do, sel, off, note(id), cls }
St.faces = (list, o) => `<div class="vote ${list.length > 8 ? 'many' : ''} ${o.cls || ''}">${list.map(id => `<button data-k="v${esc(id)}" data-do="${o.do || 'vote'}" data-x="${esc(id)}" class="${o.sel === id ? 'sel' : ''}"${o.off ? ' disabled' : ''}>${St.face(id)}<span>${esc(HZ.App.name(id))}</span>${o.note ? o.note(id) || '' : ''}</button>`).join('')}</div>`;
St.input = (o) => `<form class="say" data-k="${esc(o.k)}" data-send="${esc(o.send)}"><input maxlength="${o.max || 40}"${o.mode ? ` inputmode="${o.mode}"` : ''} autocomplete="off" autocapitalize="sentences" spellcheck="false" enterkeyhint="send" placeholder="${esc(o.ph || '')}" aria-label="${esc(o.ph || 'Antwort')}"><button class="btn small">${o.label || 'Ab damit'}</button></form>`;
St.wait = (n, text) => `<div class="waiting">${n > 0 ? `<b>${n}</b> ` : ''}${text}</div>`;
// Zwischenstand als Balken. rows: [{ id, pts, add }]
St.scores = function (rows, o) {
  o = o || {};
  const top = Math.max(1, ...rows.map(r => r.pts)), s = rows.slice().sort((a, b) => b.pts - a.pts);
  return `<div class="bars ${rows.length > 8 ? 'many' : ''}" data-k="${esc(o.k || 'stand')}">${s.map((r, k) => `<div class="rowb" data-k="b${esc(r.id)}" style="--i:${k}"><div class="face">${Art.avatar(mem(r.id).av)}</div><div class="track"><i style="width:${Math.max(4, r.pts / top * 100).toFixed(1)}%"></i><span>${esc(HZ.App.name(r.id))}</span></div><b>${r.pts}${r.add ? `<em>+${r.add}</em>` : ''}</b></div>`).join('')}</div>`;
};
// Wer hat für wen gestimmt? rows: [{ id, n, by: [ids], cls }]
St.votes = function (rows, o) {
  o = o || {};
  const top = Math.max(1, ...rows.map(r => r.n));
  return `<div class="votes ${rows.length > 6 ? 'many' : ''}" data-k="${esc(o.k || 'stimmen')}">${rows.map((r, k) => `<div class="vrow ${r.cls || ''}" data-k="r${esc(r.id)}" style="--i:${k}">${St.face(r.id)}<div class="vt"><span>${esc(HZ.App.name(r.id))}</span><div class="vby" style="width:${Math.max(16, r.n / top * 100).toFixed(1)}%">${r.by.map((b, j) => `<i style="--j:${k * 2 + j}" title="${esc(HZ.App.name(b))}">${Art.avatar(mem(b).av)}</i>`).join('')}</div></div><b>${r.n}</b></div>`).join('')}</div>`;
};
// Flacher Würfel für Texte und Knöpfe
const PIP = { 1: [[15, 15]], 2: [[8.5, 8.5], [21.5, 21.5]], 3: [[8, 8], [15, 15], [22, 22]], 4: [[8.5, 8.5], [21.5, 8.5], [8.5, 21.5], [21.5, 21.5]], 5: [[8, 8], [22, 8], [15, 15], [8, 22], [22, 22]], 6: [[8.5, 7.5], [21.5, 7.5], [8.5, 15], [21.5, 15], [8.5, 22.5], [21.5, 22.5]] };
St.die = (n, cls) => `<svg class="w6 ${cls || ''}" viewBox="0 0 30 30"><rect x="1.5" y="1.5" width="27" height="27" rx="6.5"/>${(PIP[n] || []).map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="${n === 1 ? 4 : 3}"/>`).join('')}</svg>`;
// Freie Fläche für etwas in 3D. St.spot() liefert ihre Mitte und Größe auf dem Bildschirm
St.hole = (h, k) => `<div class="hole" data-k="${k || 'hole'}" style="height:calc(${h}px*var(--u))"></div>`;
St.spot = function () { const e = document.querySelector('#stage .hole'); if (!e) return { x: T.L.cx, y: T.L.cy, w: 200 * T.L.U, h: 120 * T.L.U, u: T.L.U }; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, u: parseFloat(getComputedStyle(e).getPropertyValue('--u')) || T.L.U }; };
// Zahlen zum Antippen
St.nums = (a, b, o) => `<div class="nums" data-k="${esc(o.k || 'zahlen')}">${Array.from({ length: b - a + 1 }, (_, k) => `<button data-do="move" data-x="${o.do}" data-y="${a + k}" class="${o.sel === a + k ? 'sel' : ''}">${a + k}</button>`).join('')}</div>`;
// Knopf „Weiter“: Die Hälfte der Leute reicht
St.more = (v) => (v.me < 0 ? [] : v.tapped ? [['more', `Weiter (${v.taps} von ${v.half})`, 'paper', true]] : [['more', 'Weiter', 'glow']]);
// Restzeit der Phase als runde Uhr
St.clock = (k) => St.watch(Math.max(1, Math.round(P.left() / 1000)), k);
// Pfeile von Platz zu Platz quer über den Tisch. list: [[von, nach], …]
St.arrows = function (list, k, col) {
  const L = T.L;
  if (!list.length) return '';
  const d = list.map(([a, b]) => {
    const p = L.seat[a], q = L.seat[b];
    if (!p || !q) return '';
    const dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1, r = L.size * 0.62, x1 = p.x + dx / l * r - L.x0, y1 = p.y + dy / l * r - L.y0, x2 = q.x - dx / l * (r + 9 * L.U) - L.x0, y2 = q.y - dy / l * (r + 9 * L.U) - L.y0;
    const mx = (x1 + x2) / 2 + (L.cx - L.x0 - (x1 + x2) / 2) * 0.22, my = (y1 + y2) / 2 + (L.cy - L.y0 - (y1 + y2) / 2) * 0.22, w = Math.atan2(y2 - my, x2 - mx), h = 13 * L.U, f = (n) => n.toFixed(1);
    return `<g data-k="p${a}_${b}"><path class="sh" d="M${f(x1)} ${f(y1)}Q${f(mx)} ${f(my)} ${f(x2)} ${f(y2)}"/><path class="ln" d="M${f(x1)} ${f(y1)}Q${f(mx)} ${f(my)} ${f(x2)} ${f(y2)}"/><path class="hd" d="M${f(x2 + Math.cos(w) * h * 0.7)} ${f(y2 + Math.sin(w) * h * 0.7)}L${f(x2 + Math.cos(w + 2.5) * h)} ${f(y2 + Math.sin(w + 2.5) * h)}L${f(x2 + Math.cos(w - 2.5) * h)} ${f(y2 + Math.sin(w - 2.5) * h)}Z"/></g>`;
  }).join('');
  return `<svg class="arrows" data-k="${esc(k)}" style="--ar:${col || '#ff5638'};stroke-width:${(4.5 * L.U).toFixed(1)}">${d}</svg>`;
};
// Spielkarten als Bild auf der Bühne. c: Karte oder '' für die Rückseite, w: Breite, cls: flip deckt sie auf
St.pk = (c, k, w, cls) => `<div class="pk ${cls || ''}" data-k="${esc(k)}${c ? '' : 'r'}" style="--w:${w}"><canvas data-own="1" data-k="c" data-karte="${c ? esc(c) : 'x'}"></canvas></div>`;
const faceCache = new Map();
St.cards = function (el) {
  for (const n of el.querySelectorAll('canvas[data-karte]')) {
    const id = P.v ? P.v.g : 'durak', c = n.dataset.karte, key = c === 'x' ? 'x' + id : c.slice(0, 2);
    if (n._c === key) continue;
    n._c = key;
    let s = faceCache.get(key);
    if (!s) { s = document.createElement('canvas'); s.width = 256; s.height = 364; if (c === 'x') Art.back(s.getContext('2d'), null, id); else Art.face(s.getContext('2d'), null, c, HZ.Prefs.four); if (faceCache.size > 70) faceCache.clear(); faceCache.set(key, s); }
    const px = Math.min(256, Math.round((n.clientWidth || 70) * Math.min(3, devicePixelRatio || 1) * 1.15));
    n.width = px; n.height = Math.round(px * 364 / 256);
    const g = n.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(s, 0, 0, n.width, n.height);
  }
};
// Eigene Sätze vor dem Start. o: { title: [..], sub: [..], ph: [..] }
St.own = function (v, o) {
  if (v.me < 0 || v.wrote >= o.title.length || v.seats[v.me].done) return St.wait(v.seats.filter(s => s.ask && !s.done).length, 'schreiben noch.');
  const n = v.wrote;
  return `<div class="stagehead">${o.title[n]}<small>${o.sub[n] || o.sub[0]}</small></div>${St.input({ k: 'eig' + n, send: 'eigene', max: 120, ph: o.ph[n] || o.ph[0] })}`;
};
// Zahl, die beim Erscheinen hochläuft. St.run(el) startet alle neuen Zähler
St.count = (n, k, o) => `<div class="zaehl ${(o && o.cls) || ''}" data-k="${esc(k)}" data-own="1" data-n="${n}" data-from="${(o && o.from) || 0}" data-plain="${o && o.plain ? 1 : ''}" data-unit="${esc((o && o.unit) || '')}">${(o && o.from) || 0}</div>`;
St.run = function (el) {
  for (const e of el.querySelectorAll('.zaehl:not([data-run])')) {
    e.setAttribute('data-run', '1');
    const n = +e.dataset.n, a = +e.dataset.from, t0 = performance.now(), ms = 1500, f = (x) => (e.dataset.plain ? String(Math.round(x)) : (Math.abs(n) >= 1000 ? Math.round(x).toLocaleString('de-DE') : String(Math.round(x * (n % 1 ? 10 : 1)) / (n % 1 ? 10 : 1)).replace('.', ','))) + (e.dataset.unit ? ` <small>${esc(e.dataset.unit)}</small>` : '');
    let last = 0;
    const step = () => { if (!e.isConnected) return; const t = Math.min(1, (performance.now() - t0) / ms), k = 1 - Math.pow(1 - t, 4); e.innerHTML = f(a + (n - a) * k); if (performance.now() - last > 75 && t < 0.9) { last = performance.now(); A.go('tick', 0.4); } if (t < 1) requestAnimationFrame(step); else { e.classList.add('da'); A.go('sting', 0.8); } };
    step();
  }
};
St.list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' und ' + a[a.length - 1]);

// Eingabefelder schicken ihren Text als Zug
document.addEventListener('submit', (e) => {
  const f = e.target.closest && e.target.closest('form[data-send]');
  if (!f) return;
  e.preventDefault();
  const i = f.querySelector('input,textarea'), t = HZ.cleanText(i.value, +i.maxLength > 0 ? +i.maxLength : 80);
  if (!t) { i.focus(); f.classList.remove('nope'); void f.offsetWidth; f.classList.add('nope'); return; }
  A.go('tap');
  if (P.party(f.dataset.send, t) !== false) { i.value = ''; if (!f.dataset.stay) i.blur(); }
});

// ---------- Vorlesen ----------
let voice = null;
const synth = window.speechSynthesis;
function pickVoice() { try { const v = synth.getVoices().filter(x => /^de/i.test(x.lang)); voice = v.find(x => /google|siri|premium|enhanced|natural/i.test(x.name)) || v[0] || null; } catch (e) { voice = null; } }
if (synth) { pickVoice(); try { synth.addEventListener('voiceschanged', pickVoice); } catch (e) { /* alte Browser */ } }
St.canSpeak = !!synth;
St.speak = function (text, o) {
  if (!synth || (!HZ.Prefs.speak && !(o && o.force)) || document.hidden) return;
  try { if (!(o && o.queue)) synth.cancel(); const u = new SpeechSynthesisUtterance(String(text).replace(/<[^>]+>/g, '')); u.lang = 'de-DE'; if (voice) u.voice = voice; u.rate = (o && o.rate) || 1; u.pitch = (o && o.pitch) || 0.85; synth.speak(u); } catch (e) { /* dann eben still */ }
};
St.hush = function () { try { if (synth) synth.cancel(); } catch (e) { /* egal */ } };

// ---------- Greifen und Wischen auf der Bühne ----------
// Elemente mit data-grab melden Finger an das laufende Spiel: grab(art, x, y, name, element), art: down, move, up
let held = null;
const spot = (e, el) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest && e.target.closest('[data-grab]'), ui = P.v && P.GAME[P.v.g];
  if (!el || held || !ui || !ui.grab) return;
  held = { el, id: e.pointerId, ui };
  try { el.setPointerCapture(e.pointerId); } catch (x) { /* egal */ }
  ui.grab('down', ...spot(e, el), el.dataset.grab, el);
});
document.addEventListener('pointermove', (e) => { if (!held || held.id !== e.pointerId) return; const c = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; for (const x of c.length ? c : [e]) held.ui.grab('move', ...spot(x, held.el), held.el.dataset.grab, held.el); });
const drop = (e) => { if (!held || held.id !== e.pointerId) return; const h = held; held = null; h.ui.grab('up', ...spot(e, h.el), h.el.dataset.grab, h.el); };
document.addEventListener('pointerup', drop);
document.addEventListener('pointercancel', drop);

// ---------- Kleine Helfer ----------
// @3 im Text steht für den Namen auf Platz 3
St.names = (t) => esc(t).replace(/@(\d+)/g, (m, k) => { const s = P.v && P.v.seats[+k]; return s ? `<u>${esc(HZ.App.name(s.id))}</u>` : m; });
St.plain = (t) => String(t).replace(/@(\d+)/g, (m, k) => { const s = P.v && P.v.seats[+k]; return s ? HZ.App.name(s.id) : m; });
St.du = (i, a, b) => (i === P.v.me ? `Du ${a}` : `${P.at(i)} ${b}`);
// Winkel auf dem Tisch vom Mittelpunkt zu einem Platz
St.angle = function (i) { const L = T.L, q = L.seat[i], a = G.toTable(L.cx, L.cy), b = G.toTable(q.x, q.y); return Math.atan2(-(b[1] - a[1]), b[0] - a[0]); };
// Runde Uhr zum Zuschauen: läuft ab dem Moment, in dem sie erscheint
St.watch = (sec, k) => `<div class="watch" data-k="${esc(k)}" data-own="1" style="--sec:${sec}s"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44"/><circle class="go" cx="50" cy="50" r="44"/></svg><b>${sec}</b></div>`;
setInterval(() => {
  for (const w of document.querySelectorAll('.watch')) {
    if (!w._t) w._t = performance.now();
    const n = parseFloat(w.style.getPropertyValue('--sec')), r = Math.max(0, Math.ceil(n - (performance.now() - w._t) / 1000)), b = w.lastElementChild;
    if (b.textContent !== String(r)) { b.textContent = r; if (r <= 3 && r > 0) A.go('slow'); if (r === 0) { w.classList.add('out'); A.go('sting'); A.haptic([60, 60, 120]); } }
  }
}, 200);
does.vote = (id) => { P.party('vote', id); };
void Net; void stamp; void toast; void $;
})(globalThis.HZ);
