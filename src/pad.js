(function (HZ) {
'use strict';

// Zeichenblatt: malt mit dem Finger, verschickt Striche in Stücken, zeigt fremde Striche flüssig an
const Ink = HZ.Ink, A = HZ.Audio, Net = HZ.Net;
const COL = ['#16182a', '#e0332a', '#f5862b', '#f2bd14', '#35a24a', '#2b6fd6', '#8240b8', '#7b4a24', '#ef7fb0', '#8b93a5', ''], WID = [5, 9, 18, 46], RUB = 10;
const Pad = HZ.Pad = { col: 0, wid: 1 };
const names = ['Tinte', 'Rot', 'Orange', 'Gelb', 'Grün', 'Blau', 'Lila', 'Braun', 'Rosa', 'Grau'];

Pad.sheet = (k, o) => `<div class="papier ${(o && o.cls) || ''}" data-k="${k}" data-own="1"${o && o.edit ? ' data-grab="blatt"' : ''}><canvas></canvas></div>`;
Pad.tools = () => `<div class="stifte" data-k="stifte"><div>${names.map((n, k) => `<button data-do="stift" data-x="${k}" class="${Pad.col === k ? 'sel' : ''}" style="--c:${COL[k]}" aria-label="${n}"></button>`).join('')}<button data-do="stift" data-x="${RUB}" class="rub ${Pad.col === RUB ? 'sel' : ''}" aria-label="Radierer"><svg viewBox="0 0 30 30"><path d="M4 19 16 6l10 9-10 11H10Z" fill="#ffd0d8" stroke="#101833" stroke-width="2.500" stroke-linejoin="round"/><path d="M10 12.500 20 22" stroke="#101833" stroke-width="2.500"/></svg></button></div>
  <div>${[0, 1, 2].map(k => `<button data-do="dicke" data-x="${k}" class="dick ${Pad.wid === k ? 'sel' : ''}" aria-label="${['dünn', 'mittel', 'dick'][k]}"><i style="--d:${[5, 10, 18][k]}"></i></button>`).join('')}<button data-do="zurueck" class="tw">Zurück</button><button data-do="leer" class="tw">Alles weg</button></div></div>`;
HZ.UI.does.stift = (k) => { Pad.col = +k; A.go('tick'); HZ.Play.redraw(); };
HZ.UI.does.dicke = (k) => { Pad.wid = +k; A.go('tick'); HZ.Play.redraw(); };

// ---------- Malen auf die Leinwand ----------
function trace(g, p, n) {
  // Weiche Kurve durch alle Punkte, scharfe Ecken bleiben scharf
  if (n < 2) { g.moveTo(p[0], p[1]); g.lineTo(p[0] + 0.1, p[1]); return; }
  const tx = [], ty = [];
  for (let k = 0; k < n; k++) {
    if (k === 0 || k === n - 1) { tx[k] = ty[k] = 0; continue; }
    const ax = p[k * 2] - p[k * 2 - 2], ay = p[k * 2 + 1] - p[k * 2 - 1], bx = p[k * 2 + 2] - p[k * 2], by = p[k * 2 + 3] - p[k * 2 + 1], la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1;
    if ((ax * bx + ay * by) / (la * lb) < 0.5) { tx[k] = ty[k] = 0; continue; }
    const x = ax / la + bx / lb, y = ay / la + by / lb, l = Math.hypot(x, y) || 1;
    tx[k] = x / l; ty[k] = y / l;
  }
  g.moveTo(p[0], p[1]);
  for (let k = 0; k < n - 1; k++) { const x0 = p[k * 2], y0 = p[k * 2 + 1], x1 = p[k * 2 + 2], y1 = p[k * 2 + 3], l = Math.hypot(x1 - x0, y1 - y0) / 3; g.bezierCurveTo(x0 + tx[k] * l, y0 + ty[k] * l, x1 - tx[k + 1] * l, y1 - ty[k + 1] * l, x1, y1); }
}
function one(g, s, n) {
  g.globalCompositeOperation = s.c >= RUB ? 'destination-out' : 'source-over';
  g.strokeStyle = COL[s.c] || '#000';
  g.lineWidth = s.c >= RUB ? WID[3] : WID[s.w];
  g.beginPath();
  trace(g, s.p, Math.min(n === undefined ? 1e9 : n, s.p.length / 2));
  g.stroke();
  g.globalCompositeOperation = 'source-over';
}
function ready(c) {
  const w = Math.max(40, Math.round(c.clientWidth * Math.min(2.5, devicePixelRatio || 1))), h = Math.round(w * Ink.H / Ink.W), neu = c.width !== w || c.height !== h;
  if (neu) { c.width = w; c.height = h; }
  const g = c.getContext('2d');
  g.setTransform(w / Ink.W, 0, 0, w / Ink.W, 0, 0);
  g.lineCap = g.lineJoin = 'round';
  return neu;
}
// Ganzes Bild auf einmal, upto: Anteil der Punkte von 0 bis 1
Pad.paint = function (c, strokes, upto) {
  ready(c);
  const g = c.getContext('2d');
  g.clearRect(0, 0, Ink.W, Ink.H);
  let left = upto === undefined ? 1e9 : Math.ceil(upto * strokes.reduce((n, s) => n + s.p.length / 2, 0));
  for (const s of strokes) { if (left <= 0) break; one(g, s, left); left -= s.p.length / 2; }
};
// Als Bild zum Speichern und für die Galerie, mit Papier darunter
Pad.image = function (strokes, w, text) {
  const c = document.createElement('canvas'), f = document.createElement('canvas'), foot = text ? 0.13 : 0;
  f.width = w; f.height = Math.round(w * Ink.H / Ink.W);
  const g = f.getContext('2d'); g.scale(w / Ink.W, w / Ink.W); g.lineCap = g.lineJoin = 'round';
  for (const s of strokes) one(g, s);
  c.width = w; c.height = Math.round(f.height + w * foot);
  const q = c.getContext('2d'); q.fillStyle = '#fffdf4'; q.fillRect(0, 0, c.width, c.height); q.drawImage(f, 0, 0);
  if (text) { q.fillStyle = '#101833'; q.font = `700 ${Math.round(w * 0.065)}px "Grenze Gotisch"`; q.textAlign = 'center'; q.fillText(text, w / 2, f.height + w * 0.078, w * 0.92); }
  return c;
};

// ---------- Fremde Striche: kommen in Stücken an, laufen flüssig ----------
class View {
  constructor() { this.key = ''; this.reset(); }
  reset() { this.raw = []; this.s = []; this.shown = 0; this.total = 0; this.n = 0; this.dirty = true; }
  set(raw, n) { this.raw = raw.slice(); this.s = Ink.join(raw); this.total = this.shown = this.s.reduce((a, x) => a + x.p.length / 2, 0); this.n = n; this.dirty = true; this.wake(); }
  add(t) { this.raw.push(t); const d = Ink.dec(t), l = this.s[this.s.length - 1]; if (d.cont && l) { for (let k = 2; k < d.p.length; k++) l.p.push(d.p[k]); this.total += d.p.length / 2 - 1; } else { this.s.push(d); this.total += d.p.length / 2; } this.wake(); }
  cut() { while (this.raw.length && Ink.cont(this.raw[this.raw.length - 1])) this.raw.pop(); this.raw.pop(); this.set(this.raw, this.n); }
  wake() { if (!this.run) { this.run = true; requestAnimationFrame(() => this.step()); } }
  step() {
    const c = this.c;
    if (!c || !c.isConnected) { this.run = false; return; }
    if (this.shown < this.total) { this.shown = Math.min(this.total, this.shown + Math.max(1, (this.total - this.shown) * 0.16)); this.dirty = true; if (Math.random() < 0.14) A.go('kratz', 0.35); }
    if (ready(c) || this.dirty) { this.dirty = false; const g = c.getContext('2d'); g.clearRect(0, 0, Ink.W, Ink.H); let left = Math.ceil(this.shown); for (const s of this.s) { if (left <= 0) break; one(g, s, left); left -= s.p.length / 2; } }
    if (this.shown < this.total) requestAnimationFrame(() => this.step()); else this.run = false;
  }
}
Pad.View = View;

// ---------- Eigene Striche ----------
// send(stück) bekommt fertige Textstücke; ohne send bleiben sie nur hier liegen
class Pen {
  constructor(send) { this.send = send; this.raw = []; this.s = []; this.now = null; this.sent = 0; }
  grab(art, x, y, el) {
    const c = el.querySelector('canvas'), X = x / el.clientWidth * Ink.W, Y = y / el.clientHeight * Ink.H;
    this.c = c;
    if (art === 'down') { this.now = { c: Pad.col, w: Pad.wid, p: [X, Y] }; this.sent = 0; this.t = performance.now(); this.s.push(this.now); this.show(); return; }
    const s = this.now;
    if (!s) return;
    if (art === 'move') {
      const n = s.p.length, d = Math.hypot(X - s.p[n - 2], Y - s.p[n - 1]);
      if (d < 2.2) return;
      s.p.push(X, Y);
      if (Math.random() < 0.08) A.go('kratz', 0.3);
      this.show();
      if (this.send && performance.now() - this.t > (Net.link.kind === 'relay' || (Net.mode === 'host' && Net.link.ms > 80) ? 420 : 170)) this.push();
    } else { this.push(true); this.now = null; this.show(); }
  }
  // Was seit dem letzten Mal dazukam, als Stück verschicken
  push(end) {
    const s = this.now, a = s.p.slice(this.sent * 2), first = !this.sent;
    this.t = performance.now();
    if (!first && a.length < 4) return;
    let q = Ink.thin(a, 1.1);
    while (q.length) { const part = q.slice(0, 160), t = Ink.enc({ c: s.c, w: s.w, cont: !first || part !== q && this.more, p: part }); this.more = true; this.raw.push(t); if (this.send) this.send({ d: t }); if (q.length <= 160) break; q = q.slice(158); }
    this.more = false;
    this.sent = s.p.length / 2 - 1;
    void end;
  }
  undo() { if (this.now || !this.s.length) return false; this.s.pop(); while (this.raw.length && Ink.cont(this.raw[this.raw.length - 1])) this.raw.pop(); this.raw.pop(); if (this.send) this.send({ u: 1 }); this.show(true); return true; }
  clear() { if (!this.s.length) return false; this.s = []; this.raw = []; this.now = null; if (this.send) this.send({ x: 1 }); this.show(true); return true; }
  show(all) {
    const c = this.c;
    if (!c || !c.isConnected) return;
    const neu = ready(c), g = c.getContext('2d');
    // Fertige Striche liegen auf einer eigenen Lage, so bleibt es auch bei vielen Strichen flott
    const L = this.lay = this.lay || document.createElement('canvas');
    if (neu || all || L.width !== c.width || this.done === undefined || this.done > this.s.length) { L.width = c.width; L.height = c.height; this.done = 0; }
    const h = L.getContext('2d'); h.setTransform(c.width / Ink.W, 0, 0, c.width / Ink.W, 0, 0); h.lineCap = h.lineJoin = 'round';
    const fin = this.s.length - (this.now ? 1 : 0);
    while (this.done < fin) one(h, this.s[this.done++]);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.drawImage(L, 0, 0); ready(c);
    if (this.now) one(g, this.now);
  }
}
Pad.Pen = Pen;

// ---------- Galerie: alle Bilder der letzten Partie ----------
Pad.gallery = [];
Pad.keep = function (o) { if (!o.s.length || Pad.gallery.some(x => x.key === o.key)) return; Pad.gallery.push(o); if (Pad.gallery.length > 60) Pad.gallery.shift(); };
HZ.UI.does.galerie = function () {
  const l = Pad.gallery;
  if (!l.length) { HZ.UI.toast('Noch keine Bilder da.'); return; }
  HZ.UI.sheet('Galerie', `<div class="galerie">${l.map((o, k) => `<button data-do="bild" data-x="${k}"><i data-g="${k}"></i><b>${HZ.UI.esc(o.w)}</b><small>${HZ.UI.esc(o.by)}</small></button>`).join('')}</div><p style="text-align:center;font-size:15px">Antippen speichert das Bild oder teilt es.</p>`, { id: 'galerie' });
  for (const e of document.querySelectorAll('.galerie i')) { const o = l[+e.dataset.g]; e.appendChild(Pad.image(o.s, 300)); }
};
HZ.UI.does.bild = function (k) {
  const o = Pad.gallery[+k];
  if (!o) return;
  Pad.image(o.s, 1080, `${o.w}, gemalt von ${o.by}`).toBlob(async (b) => {
    const f = new File([b], `${HZ.fold(o.w).replace(/ /g, '-') || 'bild'}.png`, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [f] }) && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
};
})(globalThis.HZ);
