(function (HZ) {
'use strict';

// So geht's: kleine Trickfilme auf Filz, erzählt vom Wirt. Jedes Spiel hat drei bis fünf Bilder in src/guides.js.
const UI = HZ.UI, { $, esc, does, btn, sheet } = UI;
const Art = HZ.Art, A = HZ.Audio, St = HZ.Stage, Prefs = HZ.Prefs, Net = HZ.Net;
const W = 340, H = 214;                      // Bildmaß, darauf beziehen sich alle Orte
const Gd = HZ.Guide = { of: {}, W, H };

// ---------- Darsteller ----------
// Jeder Darsteller sammelt Schlüsselbilder: t in Sekunden, Ort, Drehung, Größe, Sichtbarkeit
const OUT = 'cubic-bezier(.2,.9,.3,1)', POP = 'cubic-bezier(.3,1.7,.5,1)', SOFT = 'ease-in-out';
class It {
  constructor(html, x, y, w, h, r, z) { this.html = html; this.w = w; this.h = h; this.z = z || 0; this.f = [{ t: 0, x, y, r: r || 0, s: 1, k: 1, o: 1 }]; }
  get l() { return this.f[this.f.length - 1]; }
  hold(t) { const l = this.l; if (t > l.t + 0.001) this.f.push(Object.assign({}, l, { t, e: undefined })); return this; }
  go(t, d, ch, e) { this.hold(t); this.l.e = e || OUT; this.f.push(Object.assign({}, this.l, ch, { t: this.l.t + d, e: undefined })); return this; }
  // Auftritt: aufploppen oder von (x, y) hereinfliegen
  in(t, x, y, d) {
    const l = Object.assign({}, this.f[0]);
    this.f = x === undefined ? [Object.assign({}, l, { t: 0, o: 0, s: l.s * 0.3 }), Object.assign({}, l, { t: t + 0.001, o: 0, s: l.s * 0.3, e: POP }), Object.assign({}, l, { t: t + 0.32 })]
      : [Object.assign({}, l, { t: 0, x, y, o: 0 }), Object.assign({}, l, { t: t + 0.001, x, y, o: 0 }), Object.assign({}, l, { t: t + 0.03, x, y, o: 1, e: OUT }), Object.assign({}, l, { t: t + (d || 0.48) })];
    return this;
  }
  to(t, x, y, r, s, d) { const l = this.l; return this.go(t, d || 0.46, { x, y, r: r === undefined ? l.r : r, s: s === undefined ? l.s : s }); }
  out(t) { return this.go(t, 0.24, { o: 0, s: this.l.s * 0.6 }, 'ease-in'); }
  big(t, s) { const b = this.l.s; return this.go(t, 0.15, { s: b * (s || 1.25) }).go(t + 0.15, 0.25, { s: b }, SOFT); }
  wob(t) { this.hold(t); const b = Object.assign({}, this.l); [9, -8, 6, -3, 0].forEach((a, k) => this.f.push(Object.assign({}, b, { t: t + 0.075 * (k + 1), r: b.r + a }))); return this; }
  // Umdrehen: aus der Vorderseite (html) wird die Rückseite (b)
  flip(t) { this.turn = t + 0.15; return this.go(t, 0.15, { k: 0.02 }, 'ease-in').go(t + 0.15, 0.17, { k: 1 }); }
}
const it = (html, x, y, w, h, r, z) => new It(html, x, y, w, h, r, z);
const u = (n) => `calc(${n}px*var(--g))`;
let id = 'durak';                             // Spiel, dessen Rückseite gerade gebraucht wird
const S = Gd.S = {
  // Karte: 'H7', 'SA', 'D' + Bild. Zweiter Wert: verdeckt beginnen und mit flip aufdecken
  card: (c, x, y, r, s) => { const w = 50 * (s || 1); return it(`<canvas data-c="${c}"></canvas>`, x, y, w, w * 1.42, r, 2); },
  back: (x, y, r, s) => { const w = 50 * (s || 1); return it('<canvas data-c="?"></canvas>', x, y, w, w * 1.42, r, 2); },
  hid: (c, x, y, r, s) => { const w = 50 * (s || 1); return it(`<canvas data-c="?"></canvas><canvas class="b" data-c="${c}"></canvas>`, x, y, w, w * 1.42, r, 2); },
  // Figur: Nummer oder 'me'
  av: (k, x, y, s, name) => { if (k === Prefs.av) k = 10; const w = s || 46; return it(`<div class="gav${k === 'me' ? ' me' : ''}">${Art.avatar(k === 'me' ? Prefs.av : k)}</div>${name || k === 'me' ? `<b class="gnm">${name || 'Du'}</b>` : ''}`, x, y, w, w, 0, 1); },
  say: (t, x, y, c) => it(`<div class="gsay ${c || ''}">${t}</div>`, x, y, 0, 0, 0, 6),
  tag: (t, x, y, c) => it(`<div class="gtag ${c || ''}">${t}</div>`, x, y, 0, 0, 0, 7),
  text: (t, x, y, s, c) => it(`<div class="gtx" style="font-size:${u(s || 24)}${c ? `;color:${c}` : ''}">${t}</div>`, x, y, 0, 0, 0, 5),
  note: (t, x, y, w, c) => it(`<div class="gnote ${c || ''}" style="width:${u(w)}">${t}</div>`, x, y, 0, 0, 0, 3),
  btn: (t, x, y, c) => it(`<div class="gbtn ${c || ''}">${t}</div>`, x, y, 0, 0, 0, 4),
  die: (n, x, y, s, r) => it(St.die(n), x, y, s || 40, s || 40, r, 3),
  sign: (g, x, y, s) => it(`<canvas data-e="${g}"></canvas>`, x, y, s || 70, s || 70, 0, 3),
  svg: (s, x, y, w, h, r, z) => it(s, x, y, w, h || w, r, z === undefined ? 3 : z),
  ok: (x, y, s) => it('<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#2f8f4e" stroke="#101833" stroke-width="3"/><path d="M11 21l6 6 12-13" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>', x, y, s || 34, s || 34, 0, 8),
  no: (x, y, s) => it('<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#d3372a" stroke="#101833" stroke-width="3"/><path d="M13 13l14 14M27 13 13 27" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>', x, y, s || 34, s || 34, 0, 8),
  // Pfeil im Bogen von a nach b
  arrow: (x1, y1, x2, y2, b, c) => {
    const x0 = Math.min(x1, x2) - 40, y0 = Math.min(y1, y2) - 40, w = Math.abs(x2 - x1) + 80, h = Math.abs(y2 - y1) + 80, dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, mx = (x1 + x2) / 2 - dy / l * (b || 0), my = (y1 + y2) / 2 + dx / l * (b || 0), a = Math.atan2(y2 - my, x2 - mx), q = (d) => `${(x2 - Math.cos(a + d) * 13 - x0).toFixed(1)} ${(y2 - Math.sin(a + d) * 13 - y0).toFixed(1)}`;
    const d = `M${x1 - x0} ${y1 - y0}Q${(mx - x0).toFixed(1)} ${(my - y0).toFixed(1)} ${x2 - x0} ${y2 - y0}M${q(0.55)}L${x2 - x0} ${y2 - y0}L${q(-0.55)}`;
    return it(`<svg viewBox="0 0 ${w} ${h}" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="#101833" stroke-width="9"/><path d="${d}" stroke="${c || '#ffd34d'}" stroke-width="4.500"/></svg>`, x0 + w / 2, y0 + h / 2, w, h, 0, 5);
  },
  // Zeigefinger tippt zur Zeit t auf (x, y)
  tap: (t, x, y) => it('<svg viewBox="0 0 60 70"><path d="M20 6c5 0 8 3 8 8v20l3-1c3-2 7-1 8 2 4-1 7 0 8 4 5-1 8 2 8 7v9c0 9-6 14-15 14h-8c-7 0-10-3-14-9L6 45c-3-5 3-10 8-6V14c0-5 2-8 6-8Z" fill="#f3c79b" stroke="#101833" stroke-width="3.500" stroke-linejoin="round"/><path d="M31 33v11M39 35v9M47 39v6" fill="none" stroke="#101833" stroke-width="2.500" stroke-linecap="round"/></svg>', x + 14, y + 27, 42, 49, 0, 9).in(Math.max(0.05, t - 0.6), x + 60, y + 90, 0.5).go(t, 0.1, { s: 0.82 }, SOFT).go(t + 0.1, 0.16, { s: 1 }, SOFT).out(t + 0.55),
};

// ---------- Abspielen ----------
const pics = new Map();
function picture(c, k, px) {
  const key = `${k}|${px}|${k === '?' ? id : ''}|${Prefs.four}`;
  let p = pics.get(key);
  if (!p) {
    p = document.createElement('canvas');
    const g = p.getContext('2d');
    if (k[0] === '!') { p.width = p.height = px; g.scale(px / 220, px / 220); g.translate(110, 110); Art.emblem(new Art.Pen(g, null), k.slice(1), 0, 0, 1); } else {
      p.width = px; p.height = Math.round(px * Art.CARD_H / Art.CARD_W);
      g.beginPath(); if (g.roundRect) g.roundRect(0, 0, p.width, p.height, px * 0.075); else g.rect(0, 0, p.width, p.height); g.clip();
      g.scale(px / Art.CARD_W, px / Art.CARD_W);
      if (k === '?') Art.back(g, null, id); else Art.face(g, null, k + '0', Prefs.four);
    }
    if (pics.size > 90) pics.clear();
    pics.set(key, p);
  }
  c.width = p.width; c.height = p.height;
  c.getContext('2d').drawImage(p, 0, 0);
}
let anims = [];
// at: Standbild an dieser Stelle (0 bis 1), für Kontaktbögen und Vorschaubilder
function play(box, items, at, gid) {
  if (at === undefined) for (const a of anims) a.cancel();
  if (gid) id = gid;
  const anims0 = anims, still = at !== undefined;
  anims = [];
  const g = box.clientWidth / W, dpr = Math.min(3, devicePixelRatio || 1);
  box.style.setProperty('--g', g);
  const end = Math.max(2.5, ...items.map(i => i.l.t)) + 2.4, els = [];
  box.innerHTML = items.map((i, k) => `<div class="gi" data-i="${k}" style="z-index:${i.z};width:${(i.w * g).toFixed(2)}px;height:${(i.h * g).toFixed(2)}px;margin:${(-i.h * g / 2).toFixed(2)}px 0 0 ${(-i.w * g / 2).toFixed(2)}px">${i.html}</div>`).join('');
  for (const c of box.querySelectorAll('canvas')) picture(c, c.dataset.e ? '!' + c.dataset.e : c.dataset.c, Math.round((c.dataset.e ? c.parentNode.clientWidth : 50 * g) * dpr));
  items.forEach((i, k) => {
    const e = box.querySelector(`[data-i="${k}"]`), css = (f) => ({ transform: `translate(${(f.x * g).toFixed(2)}px,${(f.y * g).toFixed(2)}px) rotate(${f.r}deg) scale(${(f.s * f.k).toFixed(3)},${f.s.toFixed(3)})`, opacity: f.o });
    const last = css(i.l);
    els.push(e);
    if (!e.animate || i.f.length < 2) { Object.assign(e.style, last); if (i.turn) e.classList.add('zu'); return; }
    const fr = i.f.map(f => Object.assign(css(f), { offset: Math.min(1, f.t / end), easing: f.e || 'linear' }));
    fr.push(Object.assign({}, last, { offset: 1 }));
    anims.push(e.animate(fr, { duration: end * 1000, iterations: Infinity }));
    if (i.turn) for (const [q, o] of [['canvas:not(.b),.va', [1, 0]], ['.b', [0, 1]]]) for (const x of e.querySelectorAll(q)) anims.push(x.animate([{ opacity: o[0], offset: 0 }, { opacity: o[0], offset: i.turn / end }, { opacity: o[1], offset: i.turn / end }, { opacity: o[1], offset: 1 }], { duration: end * 1000, iterations: Infinity }));
  });
  for (const p of box.querySelectorAll('[data-d]')) { if (!p.animate) continue; const [a, b] = p.dataset.d.split(',').map(Number); anims.push(p.animate([{ strokeDashoffset: 1.02, offset: 0 }, { strokeDashoffset: 1.02, offset: Math.min(1, a / end) }, { strokeDashoffset: 0, offset: Math.min(1, b / end) }, { strokeDashoffset: 0, offset: 1 }], { duration: end * 1000, iterations: Infinity })); }
  const now = document.timeline && document.timeline.currentTime;
  if (still) { for (const a of anims) { a.pause(); a.currentTime = at * end * 1000; } anims = anims0; } else if (now) for (const a of anims) a.startTime = now;
}
Gd.play = play;

// ---------- Blatt ----------
let on = null;                                // { g, k, n, intro }
const slides = (g) => Gd.of[g] || [];
Gd.has = (g) => slides(g).length > 0;
function draw(dir) {
  const box = document.querySelector('.gfilm');
  if (!on || !box) return;
  const [title, text, make] = slides(on.g)[on.k], T = Art.THEME[on.g];
  id = on.g;
  box.parentNode.style.cssText = `--felt:${T.felt};--felt2:${T.felt2};--neon:${T.neon}`;
  play(box, make(S));
  if (dir && box.animate) box.animate([{ transform: `translateX(${dir * 60}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: OUT });
  const b = document.querySelector('.blase'), wirt = document.querySelector('.wirt');
  b.innerHTML = `<b>${title}</b>${text}`;
  if (b.animate) b.animate([{ transform: 'scale(.94)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: POP });
  wirt.classList.remove('talk'); void wirt.offsetWidth; wirt.classList.add('talk');
  wirt.style.setProperty('--n', Math.min(22, Math.round(text.length / 7)));
  document.querySelector('.gdots').innerHTML = slides(on.g).map((s, k) => `<i class="${k === on.k ? 'on' : ''}"></i>`).join('');
  const last = on.k === slides(on.g).length - 1, B = document.querySelector('.gnav');
  B.firstElementChild.disabled = !on.k;
  B.lastElementChild.innerHTML = last ? (on.intro ? 'Bereit!' : 'Alles klar') : 'Weiter';
  B.lastElementChild.classList.toggle('glow', last && !!on.intro);
  if (Prefs.speak) St.speak(`${title}. ${text.replace(/&[a-z]+;/g, ' ')}`, { force: true });
}
const learnt = () => (Prefs.known = Prefs.known || {});
Gd.known = (g) => Prefs.film === false || !!learnt()[g] || !Gd.has(g);
Gd.list = () => HZ.order.filter(Gd.known);
Gd.learn = (g) => { if (learnt()[g]) return; learnt()[g] = 1; HZ.savePrefs(); };
// Wer das Blatt schließt, ist bereit. Nur beim Wechsel zwischen Film und Regeln nicht (hop)
let hop = false;
function gone(intro) { if (intro && !hop) Net.send({ t: 'ready' }); hop = false; }
// intro: vor der ersten Runde, dann endet das Blatt mit „Bereit“
Gd.show = function (g, intro) {
  const G = HZ.games[g];
  if (!Gd.has(g)) { UI.rules(g, true); return; }
  on = { g, k: 0, intro };
  sheet(G.name, `<div class="gbox" data-swipe="1"><div class="gfilm"></div></div><div class="erz"><div class="wirt">${Art.WIRT}</div><div class="blase"></div></div>
    <div class="gnav"><button class="btn paper" data-do="gback" aria-label="Zurück">${Art.ICON.back}</button><div class="gdots"></div><button class="btn" data-do="gnext"></button></div>
    <div class="gfoot">${St.canSpeak ? `<button data-do="gsay" class="${Prefs.speak ? 'on' : ''}">${Art.ICON[Prefs.speak ? 'sound' : 'mute']}Vorlesen</button>` : ''}<button data-do="allrules" data-x="${g}">${Art.ICON.book}Alle Regeln</button>${intro ? `<button data-do="gskip">${Art.ICON.close}Kenne ich</button>` : ''}</div>`,
  { id: 'film', cls: 'film', fixed: !!intro, after: () => { for (const a of anims) a.cancel(); anims = []; on = null; St.hush(); gone(intro); } });
  requestAnimationFrame(() => draw());
};
does.gnext = () => { if (!on) return; if (on.k < slides(on.g).length - 1) { on.k++; A.go('deal', 0.7); draw(1); } else finish(); };
does.gback = () => { if (on && on.k) { on.k--; A.go('deal', 0.7); draw(-1); } };
does.gsay = (x, b) => { Prefs.speak = !Prefs.speak; HZ.savePrefs(); b.classList.toggle('on', Prefs.speak); b.innerHTML = Art.ICON[Prefs.speak ? 'sound' : 'mute'] + 'Vorlesen'; if (Prefs.speak) draw(); else St.hush(); };
does.gskip = () => finish();
does.allrules = (g) => { const intro = on && on.intro; hop = true; UI.rules(g, true, intro ? () => gone(true) : null); hop = false; };
does.film = (g) => Gd.show(g);
does.filmintro = (g) => { hop = true; Gd.show(g, true); hop = false; };
function finish() { if (on) Gd.learn(on.g); UI.close(); }
// Wischen blättert
let sx = null;
document.addEventListener('pointerdown', (e) => { sx = e.target.closest && e.target.closest('[data-swipe]') ? [e.clientX, e.clientY] : null; });
document.addEventListener('pointerup', (e) => { if (!sx || !on) return; const dx = e.clientX - sx[0], dy = e.clientY - sx[1]; sx = null; if (Math.abs(dx) < 34 || Math.abs(dx) < Math.abs(dy) * 1.3) return; if (dx < 0) { if (on.k < slides(on.g).length - 1) does.gnext(); } else does.gback(); });
window.addEventListener('resize', () => { if (on) requestAnimationFrame(() => draw()); });
void $; void esc; void btn;
})(globalThis.HZ);
