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
St.input = (o) => `<form class="say" data-k="${esc(o.k)}" data-send="${esc(o.send)}"><input maxlength="${o.max || 40}" autocomplete="off" autocapitalize="sentences" spellcheck="false" enterkeyhint="send" placeholder="${esc(o.ph || '')}" aria-label="${esc(o.ph || 'Antwort')}"><button class="btn small">${o.label || 'Ab damit'}</button></form>`;
St.wait = (n, text) => `<div class="waiting">${n > 0 ? `<b>${n}</b> ` : ''}${text}</div>`;
// Zwischenstand als Balken. rows: [{ id, pts, add }]
St.scores = function (rows, o) {
  o = o || {};
  const top = Math.max(1, ...rows.map(r => r.pts)), s = rows.slice().sort((a, b) => b.pts - a.pts);
  return `<div class="bars ${rows.length > 8 ? 'many' : ''}" data-k="${esc(o.k || 'stand')}">${s.map((r, k) => `<div class="rowb" data-k="b${esc(r.id)}" style="--i:${k}"><div class="face">${Art.avatar(mem(r.id).av)}</div><div class="track"><i style="width:${Math.max(4, r.pts / top * 100).toFixed(1)}%"></i><span>${esc(HZ.App.name(r.id))}</span></div><b>${r.pts}${r.add ? `<em>+${r.add}</em>` : ''}</b></div>`).join('')}</div>`;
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
void Net; void stamp; void toast; void does; void $;
})(globalThis.HZ);
