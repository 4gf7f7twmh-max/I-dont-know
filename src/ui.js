(function (HZ) {
'use strict';

// Bausteine der Oberfläche: Einstellungen, Meldungen, Ansagen und die Blätter im Stil einer Speisekarte.
const Art = HZ.Art, I = Art.ICON;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- Einstellungen ----------
const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } };
const Prefs = HZ.Prefs = Object.assign({ name: '', av: -1, sound: true, music: false, vib: true, four: false, lite: false, game: 'durak', bots: 3, speed: 1, speak: false, film: true, platte: 'blues', winter: true }, load('hz-prefs', {}));
if (!Prefs.name) Prefs.name = HZ.cleanName(load('durak-name', '') || '');
if (!(Prefs.av >= 0)) Prefs.av = Math.floor(Math.random() * Art.AV_NAME.length);
if (!HZ.games[Prefs.game]) Prefs.game = 'durak';
HZ.savePrefs = () => { try { localStorage.setItem('hz-prefs', JSON.stringify(Prefs)); } catch (e) { /* privater Modus */ } };

const U = HZ.UI = { $, esc, does: {} };

// ---------- Tippen ----------
// Jeder Knopf trägt data-do mit dem Namen der Handlung und bei Bedarf data-x mit einem Wert.
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('[data-do]');
  if (!b || b.disabled) return;
  const f = U.does[b.dataset.do];
  if (!f) return;
  if (b.dataset.still === undefined) HZ.Audio.go('tap');
  f(b.dataset.x, b, e);
});
U.btn = (act, label, cls, x, icon) => `<button class="btn ${cls || ''}" data-do="${act}"${x === undefined ? '' : ` data-x="${esc(x)}"`}>${icon ? I[icon] : ''}${label}</button>`;

// ---------- Meldungen ----------
U.toast = function (text, bad, ms) {
  const box = $('toast'), old = [...box.children].find(d => d.textContent === text);
  if (old) old.remove();
  while (box.children.length > 2) box.firstChild.remove();
  const d = document.createElement('div');
  if (bad) d.className = 'bad';
  d.textContent = text;
  box.appendChild(d);
  setTimeout(() => d.remove(), ms || 1600 + text.length * 45);
};
// Große Ansage über dem Tisch
let stampQ = 0;
U.stamp = function (text, o) {
  o = o || {};
  const go = () => {
    const box = $('stamp'), d = document.createElement('div'), n = Math.max(...text.split('\n').map(s => s.length));
    box.textContent = '';
    d.className = o.cls || '';
    d.textContent = text;
    d.style.setProperty('--c', o.color || 'var(--neon)');
    d.style.setProperty('--ms', (o.ms || 1300) + 'ms');
    if (o.y) d.style.top = o.y + 'px';
    if (n > 11) d.style.fontSize = `calc(${Math.round(58 * 11 / n)}px*var(--u))`;
    box.appendChild(d);
    setTimeout(() => d.remove(), o.ms || 1300);
    if (o.sound) HZ.Audio.go(o.sound);
  };
  if (o.wait) { const q = ++stampQ; setTimeout(() => { if (q === stampQ || o.keep) go(); }, o.wait); } else go();
};
U.clearStamp = () => { stampQ++; $('stamp').textContent = ''; };

// Strichliste wie auf dem Bierdeckel
U.tally = function (n) {
  if (!n) return '';
  let d = '', x = 3;
  for (let k = 0; k < Math.min(n, 35); k++) {
    if (k % 5 === 4) { d += `M${x - 21} 16L${x + 1} 4`; x += 7; } else { d += `M${x} 2.5l-.6 14.5`; x += 5; }
  }
  return `<svg viewBox="0 0 ${x + 1} 19" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" role="img" aria-label="${n} ${n === 1 ? 'Strich' : 'Striche'}"><path d="${d}"/></svg>`;
};

// ---------- Blätter ----------
let after = null;
U.sheet = function (title, html, o) {
  o = o || {};
  const s = $('sheet');
  if (after) { const f = after; after = null; f(); }
  s.innerHTML = `<div class="menu ${o.cls || ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">${o.fixed ? '' : `<button class="x" data-do="close" aria-label="Schließen">${I.close}</button>`}<h2>${esc(title)}</h2><div class="in">${html}</div></div>`;
  s.hidden = false;
  U.open = o.id || 'blatt';
  U.fixed = !!o.fixed;
  after = o.after || null;
};
U.close = function () {
  if (!U.open) return;
  $('sheet').hidden = true;
  $('sheet').innerHTML = '';
  U.open = '';
  const f = after;
  after = null;
  if (f) f();
};
U.does.close = U.close;
$('sheet').addEventListener('click', (e) => { if (e.target === $('sheet') && !U.fixed) U.close(); });

U.rules = function (id, plain, intro) {
  if (!plain && HZ.Guide && HZ.Guide.has(id)) { HZ.Guide.show(id); return; }
  const g = HZ.games[id], film = HZ.Guide && HZ.Guide.has(id);
  U.sheet(g.name, `<p>${esc(g.short)} Für ${g.min} bis ${g.max} Leute.</p><ol>${g.rules.map(r => `<li>${esc(r)}</li>`).join('')}</ol>${film ? `<div style="padding-top:18px">${U.btn(intro ? 'filmintro' : 'film', 'Zurück zum Film', 'paper mid', id)}</div>` : ''}`, { id: 'regeln', fixed: !!intro, after: intro });
};
const sw = (key, name, hint) => `<button class="row ${Prefs[key] ? 'on' : ''}" data-do="pref" data-x="${key}" role="switch" aria-checked="${!!Prefs[key]}"><span>${name}${hint ? `<small>${hint}</small>` : ''}</span><i class="sw"></i></button>`;
U.settings = function () {
  U.sheet('Einstellungen', sw('sound', 'Geräusche') + `<button class="row" data-do="box"><span>Musikbox<small>${U.platte()}</small></span><i class="mehr">${Art.ICON.note}</i></button><button class="row" data-do="korken" data-x="buch"><span>Stammtischbuch<small>Wer wie oft gewonnen hat</small></span><i class="mehr">${Art.ICON.book}</i></button>` + sw('film', 'Spiele erklären', 'Kurzer Film vor jedem Spiel, das du noch nicht kennst') + (window.speechSynthesis ? sw('speak', 'Vorlesen', 'Der Wirt liest Karten und Regeln vor') : '') + (navigator.vibrate ? sw('vib', 'Vibration') : '')
    + (HZ.Winter.zeit() ? sw('winter', 'Winterdeko', 'Lichterkette und Schnee im Startraum, bis 6. Januar') : '') + sw('four', 'Vier Farben', 'Karo blau, Kreuz grün, leichter zu unterscheiden') + sw('lite', 'Sparmodus', 'Weniger Effekte, schont den Akku'), { id: 'optionen' });
};
// Musikbox: jeder hört seine eigene Platte
U.platte = () => { if (!Prefs.music) return 'Aus'; if (Prefs.platte === 'alle') return 'Alle Platten im Wechsel'; const p = HZ.Audio.platten.find(x => x.id === Prefs.platte); return p ? p.name : 'Hinterzimmer-Blues'; };
const boxstand = () => { const jetzt = Prefs.music ? HZ.Audio.spielt() || Prefs.platte : ''; for (const b of document.querySelectorAll('.platte')) b.classList.toggle('on', b.dataset.x === jetzt); for (const b of document.querySelectorAll('.boxb .btn')) b.classList.toggle('glow', b.dataset.do === 'ruhe' ? !Prefs.music : Prefs.music && Prefs.platte === 'alle'); };
U.does.box = () => {
  U.sheet('Musikbox', `<p>Sechs eigene Stücke${HZ.Winter.an() ? ' und drei alte Winterlieder' : ''}, live gespielt von deinem Handy. Nur du hörst sie.</p><div class="plattenkiste">${HZ.Audio.kiste().map(p => `<button class="platte" data-do="auflegen" data-x="${p.id}" style="--c:${p.c}"><span class="vinyl"><i></i></span><b>${esc(p.name)}</b><small>${esc(p.art)}</small></button>`).join('')}</div><div class="boxb">${U.btn('auflegen', 'Im Wechsel', 'paper mid', 'alle')}${U.btn('ruhe', 'Musik aus', 'paper mid')}</div>`, { id: 'musikbox' });
  boxstand();
};
U.does.auflegen = (id) => { Prefs.music = true; HZ.Audio.unlock(); HZ.Audio.go('neon'); HZ.Audio.auflegen(id); HZ.savePrefs(); boxstand(); };
U.does.ruhe = () => { Prefs.music = false; HZ.Audio.play(false); HZ.savePrefs(); boxstand(); };
HZ.Audio.onplatte = () => boxstand();
U.does.pref = (key, b) => { Prefs[key] = !Prefs[key]; HZ.savePrefs(); b.classList.toggle('on', Prefs[key]); b.setAttribute('aria-checked', Prefs[key]); HZ.App.pref(key); };

U.faces = (av) => `<div class="faces">${Art.AV_NAME.map((n, k) => `<button data-do="face" data-x="${k}" class="${k === av ? 'on' : ''}" aria-label="${n}">${Art.avatar(k)}</button>`).join('')}</div>`;
U.does.face = (x, b) => { for (const f of b.parentNode.children) f.classList.toggle('on', f === b); };
// Name und Figur abfragen. done(name, av) erst nach dem Bestätigen
U.profile = function (title, label, done, intro) {
  U.sheet(title, `${intro ? `<p style="text-align:center">${intro}</p>` : ''}<input class="field" id="pname" maxlength="14" autocomplete="nickname" enterkeyhint="done" spellcheck="false" placeholder="Dein Name" value="${esc(Prefs.name)}" aria-label="Dein Name">
    <p style="margin:14px 0 2px;text-align:center;font-weight:600">Such dir eine Figur aus</p>${U.faces(Prefs.av)}${U.btn('pok', label, 'big')}`, { id: 'profil' });
  const f = $('pname'), ok = () => {
    const name = HZ.cleanName(f.value);
    if (!name) { f.focus(); f.placeholder = 'Bitte einen Namen eintippen'; return; }
    const on = document.querySelector('.faces .on');
    Prefs.name = name;
    if (on) Prefs.av = +on.dataset.x;
    HZ.savePrefs();
    U.close();
    done(name, Prefs.av);
  };
  U.does.pok = ok;
  f.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
  if (!Prefs.name && matchMedia('(hover:hover)').matches) f.focus();
};
// Spielzeichen in alle vorgemerkten Flächen malen
U.emblems = function (root) {
  for (const c of root.querySelectorAll('canvas[data-emb]')) {
    if (c._k === c.dataset.emb) continue;
    c._k = c.dataset.emb;
    const px = Math.round((c.clientWidth || 44) * Math.min(3, devicePixelRatio || 1)), g = c.getContext('2d');
    c.width = c.height = px;
    g.scale(px / 220, px / 220); g.translate(110, 110);
    Art.emblem(new Art.Pen(g, null), c.dataset.emb, 0, 0, 1);
  }
};
U.icon = (id, name) => { $(id).innerHTML = I[name]; };
})(globalThis.HZ);
