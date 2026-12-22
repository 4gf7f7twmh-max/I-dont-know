(function (HZ) {
'use strict';

// Winterdeko: vom 1. Dezember bis 6. Januar hängt eine Lichterkette im Startraum und es schneit leise. Zu Silvester gibt es Feuerwerk.
const Art = HZ.Art, G = HZ.Gfx, Prefs = HZ.Prefs, W = HZ.Winter = { heute: () => new Date() };
W.zeit = () => { const d = W.heute(), m = d.getMonth(), t = d.getDate(); return m === 11 || (m === 0 && t < 7); };
W.silvester = () => { const d = W.heute(), m = d.getMonth(), t = d.getDate(); return (m === 11 && t === 31) || (m === 0 && t === 1); };
W.an = () => Prefs.winter !== false && W.zeit();

// Der Wirt trägt dann Zipfelmütze
const WIRT = Art.WIRT, LN = 'stroke="#101833" stroke-width="3.4"';
const MUETZE = `<g><path d="M27 30 C28 8 50 -3 72 2 C96 7 112 20 119 42 C110 32 101 30 96 34 Z" fill="#c8202a" ${LN}/><path d="M60 5 C78 6 96 16 106 28" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="4"/><path d="M19 33 C18 24 30 21 41 24 C56 28 78 28 91 24 C104 20 113 25 111 33 C109 42 97 41 88 40 C74 44 54 44 42 40 C31 42 20 42 19 33 Z" fill="#fff" ${LN}/><circle cx="119" cy="45" r="8.500" fill="#fff" ${LN}/></g>`;
Object.defineProperty(Art, 'WIRT', { get: () => (W.an() ? WIRT.replace('</svg>', MUETZE + '</svg>') : WIRT) });

const FARBE = ['#ff4a3a', '#ffc94d', '#49d06a', '#4aa8ff'];
let box = null, sig = '';
function kette(w, U) {
  const n = w > 700 ? 5 : 3, je = Math.max(5, Math.round(w / n / (25 * U))), sag = 21 * U, y0 = 3 * U, p = [], l = [];
  for (let a = 0; a < n; a++) {
    const x0 = a * w / n, x1 = (a + 1) * w / n;
    p.push(`M${x0.toFixed(1)} ${y0} Q${((x0 + x1) / 2).toFixed(1)} ${(y0 + sag * 2).toFixed(1)} ${x1.toFixed(1)} ${y0}`);
    for (let k = 0; k < je; k++) { const f = (k + 0.5) / je, x = x0 + (x1 - x0) * f, y = y0 + sag * 4 * f * (1 - f), nr = a * je + k; l.push(`<i style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;--c:${FARBE[nr % 4]};animation-delay:${(-(nr % 4) * 0.7).toFixed(1)}s"></i>`); }
  }
  return `<svg width="${w}" height="${sag * 2 + 8}"><path d="${p.join('')}" fill="none" stroke="#0b1a10" stroke-width="${2.6 * U}"/></svg>${l.join('')}`;
}
const flocken = (w, h, n) => Array.from({ length: n }, (_, k) => { const s = 3 + (k * 37 % 10) / 2; return `<b style="left:${(k * 61.8) % 100}%;width:${s}px;height:${s}px;opacity:${(0.25 + (k * 29 % 10) / 18).toFixed(2)};--w:${((k * 53 % 9) - 4) * 9}px;animation-duration:${9 + (k * 47 % 11)}s;animation-delay:${-(k * 3.7 % 20).toFixed(1)}s"></b>`; }).join('');
// Aufbauen oder abräumen. Läuft bei jedem Größenwechsel und Ansichtswechsel, ändert aber nur etwas, wenn es nötig ist
W.bau = function (scr) {
  const w = G.W, h = G.H, da = W.an() && scr !== 'table', s = da ? [w, h, G.lite].join() : '';
  if (s === sig) return;
  sig = s;
  if (!box) { box = document.createElement('div'); box.id = 'winter'; box.setAttribute('aria-hidden', 'true'); document.getElementById('cv').after(box); }
  box.innerHTML = da ? `<div class="kette">${kette(w, Math.max(0.85, Math.min(1.5, G.unit || 1)))}</div><div class="schnee">${flocken(w, h, G.lite ? 12 : 30)}</div>` : '';
};
// Feuerwerk über dem Tresen
let naechste = 0.6;
W.tick = function (dt, M) {
  if (!W.an() || !W.silvester() || G.lite) return;
  naechste -= dt;
  if (naechste > 0) return;
  naechste = 0.7 + Math.random() * 1.5;
  const x = G.W * (0.1 + Math.random() * 0.8), y = M.signY + (Math.random() - 0.2) * 150 * M.U, c = [[1, 0.35, 0.25], [1, 0.8, 0.3], [0.35, 0.9, 0.5], [0.4, 0.7, 1], [1, 0.5, 0.9]][Math.floor(Math.random() * 5)], U = M.U;
  for (let k = 0; k < 34; k++) { const a = Math.random() * 6.283, v = (60 + Math.random() * 150) * U; G.emit({ x, y, z: 30, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 0, g: 90 * U, d: 1.4, r: (2 + Math.random() * 2.6) * U, c, a: 1, life: 0.9 + Math.random() * 0.9 }); }
};
})(globalThis.HZ);
