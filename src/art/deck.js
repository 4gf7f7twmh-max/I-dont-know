(function (HZ) {
'use strict';

// Das Kartenblatt, komplett per Code gezeichnet. Jede Farbe, die als Gold gilt, landet zusätzlich
// in einer zweiten Zeichenfläche (Folie). Daraus macht die Grafikkarte später den Goldglanz.

const Art = HZ.Art = {};
const C = Art.C = {
  paper: '#fbf5e6', ink: '#191d2e', red: '#cf2e25', gold: '#dfa53a', deep: '#a9761d', cream: '#fdf3dc', skin: '#f7d9b6', blush: '#e88f73',
  blue: '#1f5fa8', green: '#12714a',
};
const FOIL = new Set([C.gold]);

// Zeichnet dieselbe Form aufs Papier und in die Folie
class Pen {
  constructor(g, f) { this.g = g; this.f = f; }
  both(fn) { fn(this.g, 0); if (this.f) fn(this.f, 1); }
  col(c, k) { return k ? (FOIL.has(c) ? '#fff' : '#000') : c; }
  static path(d) { return typeof d === 'string' ? new Path2D(d) : d; }
  fill(d, c) { const p = Pen.path(d); this.both((x, k) => { x.fillStyle = this.col(c, k); x.fill(p); }); return this; }
  line(d, c, w) { const p = Pen.path(d); this.both((x, k) => { x.strokeStyle = this.col(c, k); x.lineWidth = w; x.stroke(p); }); return this; }
  // Fläche mit Kontur
  form(d, c, w, ink) { this.fill(d, c); return this.line(d, ink || C.ink, w === undefined ? 2.6 : w); }
  dot(x, y, r, c) { const p = new Path2D(); p.arc(x, y, r, 0, 7); return this.fill(p, c); }
  ring(x, y, r, c, w) { const p = new Path2D(); p.arc(x, y, r, 0, 7); return this.line(p, c, w); }
  oval(x, y, rx, ry, rot, c) { const p = new Path2D(); p.ellipse(x, y, rx, ry, rot, 0, 7); return this.fill(p, c); }
  ball(x, y, r, c, w) { const p = new Path2D(); p.arc(x, y, r, 0, 7); return this.form(p, c, w === undefined ? 2 : w); }
  at(x, y, s, rot, fn) {
    this.both(c => { c.save(); c.translate(x, y); if (rot) c.rotate(rot); if (s !== 1) c.scale(s, s); });
    fn(this);
    this.both(c => c.restore());
    return this;
  }
  // Linke und rechte Hälfte gleich zeichnen
  mirror(fn) { fn(this); this.both(c => { c.save(); c.scale(-1, 1); }); fn(this); this.both(c => c.restore()); return this; }
  clip(d, fn) { const p = Pen.path(d); this.both(c => { c.save(); c.clip(p); }); fn(this); this.both(c => c.restore()); return this; }
  text(s, x, y, font, c, align) {
    this.both((g, k) => { g.font = font; g.textAlign = align || 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = this.col(c, k); g.fillText(s, x, y); });
    return this;
  }
}
Art.Pen = Pen;

const SUIT = Art.SUIT = {
  H: 'M0 44 C-12 28 -46 8 -46 -18 C-46 -36 -33 -45 -21 -45 C-10 -45 -3 -38 0 -27 C3 -38 10 -45 21 -45 C33 -45 46 -36 46 -18 C46 8 12 28 0 44 Z',
  S: 'M0 -47 C10 -28 45 -9 45 14 C45 28 34 35 24 35 C15 35 8 31 4 24 C5 35 9 42 17 47 L-17 47 C-9 42 -5 35 -4 24 C-8 31 -15 35 -24 35 C-34 35 -45 28 -45 14 C-45 -9 -10 -28 0 -47 Z',
  D: 'M0 -48 C9 -31 22 -14 37 0 C22 14 9 31 0 48 C-9 31 -22 14 -37 0 C-22 -14 -9 -31 0 -48 Z',
  C: 'M0 -46 C13 -46 22 -37 22 -25 C22 -18 19 -12 14 -8 C18 -11 23 -12 27 -12 C38 -12 47 -3 47 9 C47 21 38 30 27 30 C18 30 9 26 5 18 C6 32 10 41 18 47 L-18 47 C-10 41 -6 32 -5 18 C-9 26 -18 30 -27 30 C-38 30 -47 21 -47 9 C-47 -3 -38 -12 -27 -12 C-23 -12 -18 -11 -14 -8 C-19 -12 -22 -18 -22 -25 C-22 -37 -13 -46 0 -46 Z',
};
Art.suitColor = (s, four) => (s === 'S' ? C.ink : s === 'H' ? C.red : s === 'D' ? (four ? C.blue : C.red) : four ? C.green : C.ink);

const RANK_TXT = { 11: 'B', 12: 'D', 13: 'K', 14: 'A' };
const W = 256, H = 364;                      // Zeichenmaß einer Karte

function pip(p, s, x, y, size, col, flip) {
  p.at(x, y, size / 96, flip ? Math.PI : 0, () => {
    p.fill(SUIT[s], col);
    // feine Gravur, damit die Zeichen wie gestochen wirken
    if (size > 34) p.line(s === 'D' ? 'M-20 0 C-12 -8 -5 -17 0 -27' : s === 'H' ? 'M-34 -20 C-33 -30 -27 -35 -20 -35' : s === 'S' ? 'M-33 12 C-31 0 -16 -14 -5 -26' : 'M-13 -27 C-12 -34 -6 -37 0 -37', 'rgba(255,255,255,.55)', 3.2);
  });
}

function corner(p, s, r, col) {
  const t = RANK_TXT[r] || String(r);
  const draw = () => {
    p.both(g => g.save());
    if (r === 10) {
      // Die Zehn eng setzen, sonst wird sie breiter als alle anderen
      p.text('1', 18, 60, '800 62px Grenze', col);
      p.text('0', 39, 60, '800 62px Grenze', col);
    } else p.text(t, 29, 60, '800 66px Grenze', col);
    p.both(g => g.restore());
    p.at(29, 88, 38 / 96, 0, () => p.fill(SUIT[s], col));
  };
  draw();
  p.at(W, H, 1, Math.PI, draw);
}

const COLS = [-47, 0, 47];
const SPOTS = {
  2: [[1, 0], [1, 1]], 3: [[1, 0], [1, 0.5], [1, 1]], 4: [[0, 0], [2, 0], [0, 1], [2, 1]],
  5: [[0, 0], [2, 0], [1, 0.5], [0, 1], [2, 1]], 6: [[0, 0], [2, 0], [0, 0.5], [2, 0.5], [0, 1], [2, 1]],
  7: [[0, 0], [2, 0], [1, 0.25], [0, 0.5], [2, 0.5], [0, 1], [2, 1]],
  8: [[0, 0], [2, 0], [1, 0.25], [0, 0.5], [2, 0.5], [1, 0.75], [0, 1], [2, 1]],
  9: [[0, 0], [2, 0], [0, 1 / 3], [2, 1 / 3], [1, 0.5], [0, 2 / 3], [2, 2 / 3], [0, 1], [2, 1]],
  10: [[0, 0], [2, 0], [1, 1 / 6], [0, 1 / 3], [2, 1 / 3], [0, 2 / 3], [2, 2 / 3], [1, 5 / 6], [0, 1], [2, 1]],
};

function ace(p, s, col) {
  p.at(W / 2, H / 2, 1, 0, () => {
    // Strahlenkranz in Gold
    const rays = new Path2D();
    for (let k = 0; k < 48; k++) {
      const a = k / 48 * Math.PI * 2, r0 = 92, r1 = k % 2 ? 104 : 114, w = 0.018;
      rays.moveTo(Math.cos(a - w) * r0, Math.sin(a - w) * r0);
      rays.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      rays.lineTo(Math.cos(a + w) * r0, Math.sin(a + w) * r0);
    }
    p.at(0, 0, 0.9, 0, () => { p.fill(rays, C.gold); p.ring(0, 0, 86, C.gold, 2.4); });
    p.at(0, 2, 1.36, 0, () => {
      p.fill(SUIT[s], col);
      p.at(0, s === 'S' ? 1 : s === 'C' ? 1 : -1, 0.86, 0, () => p.line(SUIT[s], C.gold, 2.2));
      // Ranken im Innern
      p.clip(SUIT[s], () => {
        p.mirror(() => {
          p.line('M0 26 C-2 8 -8 -4 -20 -4 C-29 -4 -33 4 -29 10 C-26 14 -19 12 -20 7', C.cream, 2.4);
          p.line('M0 4 C-1 -10 -5 -20 -13 -22 C-20 -23 -23 -17 -20 -13', C.cream, 2.2);
          p.dot(-9, 14, 2.4, C.gold); p.dot(-31, -8, 2, C.gold);
        });
        p.dot(0, -8, 3.4, C.gold);
      });
    });
  });
}

// ---------- Bildkarten ----------
// Halbfigur im Feld x -78..78, y -150..0, die Mitte der Karte ist y = 0.
const LOOK = {
  S: { hair: '#2a2430', main: C.ink, alt: C.red, eye: 1 },
  H: { hair: '#b4461f', main: C.red, alt: C.ink, eye: -1 },
  D: { hair: '#d9992b', main: C.red, alt: C.blue, eye: 1 },
  C: { hair: '#6b4128', main: C.ink, alt: C.green, eye: -1 },
};

function face(p, o) {
  const f = o.female, chin = f ? 'M-18 -112 L18 -112 L19 -92 C18 -76 9 -66 0 -65 C-9 -66 -18 -76 -19 -92 Z' : 'M-20 -112 L20 -112 L21 -90 C20 -74 11 -65 0 -64 C-11 -65 -20 -74 -21 -90 Z';
  p.form('M-9 -74 L9 -74 L11 -54 L-11 -54 Z', C.skin, 2.2);
  p.form(chin, C.skin);
  p.mirror(() => p.oval(-12, -82, 4.6, 3.4, 0, C.blush));
  // Augen, Brauen
  const e = o.eye * 1.7;
  for (const s of [-1, 1]) {
    p.fill(`M${s * 9 - 6} -95 C${s * 9 - 3} -99.5 ${s * 9 + 3} -99.5 ${s * 9 + 6} -95 C${s * 9 + 3} -92 ${s * 9 - 3} -92 ${s * 9 - 6} -95 Z`, '#fff');
    p.dot(s * 9 + e, -95.4, 2.5, C.ink);
    p.line(`M${s * 9 - 6.4} -95 C${s * 9 - 3} -100 ${s * 9 + 3} -100 ${s * 9 + 6.4} -95`, C.ink, f ? 2.4 : 2);
    if (f) p.line(`M${s * 15} -96 L${s * 18} -98.4`, C.ink, 1.6);
    p.line(`M${s * 3.6} ${o.stern ? -101 : -103} C${s * 7} -106 ${s * 12} -106 ${s * 16} ${o.stern ? -104 : -101.5}`, f ? C.ink : o.hair, f ? 1.7 : 3);
  }
  p.line(`M${-1.5 * o.eye} -98 C${-2.6 * o.eye} -91 ${-4.6 * o.eye} -86 ${-4 * o.eye} -84 C${-3 * o.eye} -82.4 ${1 * o.eye} -82.6 ${2.6 * o.eye} -83.6`, C.ink, 1.9);
  if (f) {
    p.fill('M-6.4 -75.4 C-4 -78 -1.6 -77.8 0 -76.6 C1.6 -77.8 4 -78 6.4 -75.4 C4 -71.4 -4 -71.4 -6.4 -75.4 Z', C.red);
    p.line('M-6 -75.4 L6 -75.4', '#7c150f', 1);
    p.dot(10.6 * o.eye, -76.5, 1.15, C.ink);
  } else if (!o.beard) {
    p.line('M-6 -74.6 C-3 -72.2 4 -72 7 -75.6', C.ink, 2);
    p.line('M-2.6 -69.6 L2.6 -69.6', C.blush, 1.6);
  }
}

function king(p, s, o) {
  // Mantel mit Hermelin
  p.form('M-80 12 L-80 -30 C-70 -50 -46 -58 -24 -62 L24 -62 C46 -58 70 -50 80 -30 L80 12 Z', o.main);
  p.clip('M-80 12 L-80 -30 C-70 -50 -46 -58 -24 -62 L24 -62 C46 -58 70 -50 80 -30 L80 12 Z', () => {
    for (let k = -4; k <= 4; k++) p.line(`M${k * 20 - 40} 20 L${k * 20 + 10} -70`, C.gold, 1.7), p.line(`M${k * 20 + 40} 20 L${k * 20 - 10} -70`, C.gold, 1.7);
    for (let y = 0; y < 4; y++) for (let x = -4; x <= 4; x++) p.dot(x * 20 + (y % 2 ? 10 : 0), 6 - y * 18, 2.6, o.alt === C.ink ? C.cream : o.alt);
  });
  const fur = 'M-47 -57 C-40 -34 -20 -18 0 -16 C20 -18 40 -34 47 -57 L30 -64 C22 -48 10 -40 0 -40 C-10 -40 -22 -48 -30 -64 Z';
  p.form(fur, C.cream);
  p.mirror(() => { for (const [x, y, a] of [[-36, -46, 0.6], [-25, -33, 0.9], [-11, -26, 1.3]]) p.at(x, y, 1, a - 1.2, () => p.fill('M0 -4 C2 0 2 3 0 6 C-2 3 -2 0 0 -4 Z', C.ink)); });
  p.ball(0, -14, 10, C.gold); p.at(0, -14, 0.13, 0, () => p.fill(SUIT[s], o.main));
  // Haar
  p.mirror(() => {
    p.form('M-17 -112 C-34 -112 -36 -98 -30 -92 C-38 -90 -37 -78 -30 -76 C-34 -68 -27 -62 -20 -66 L-17 -90 Z', o.hair, 2.2);
    p.line('M-28 -104 C-24 -100 -24 -96 -28 -94 M-30 -87 C-26 -85 -25 -80 -28 -78', C.ink, 1.4);
  });
  face(p, o);
  // Bart
  const beard = { S: 'M-21 -92 C-24 -70 -14 -52 0 -40 C14 -52 24 -70 21 -92 C18 -80 9 -79 0 -79 C-9 -79 -18 -80 -21 -92 Z',
    H: 'M-21 -92 C-27 -72 -22 -54 -12 -52 C-8 -44 8 -44 12 -52 C22 -54 27 -72 21 -92 C18 -80 9 -79 0 -79 C-9 -79 -18 -80 -21 -92 Z',
    D: 'M-21 -92 C-23 -76 -16 -62 -10 -60 L-5 -46 L0 -58 L5 -46 L10 -60 C16 -62 23 -76 21 -92 C18 -80 9 -79 0 -79 C-9 -79 -18 -80 -21 -92 Z',
    C: 'M-21 -92 C-25 -66 -20 -46 -14 -42 L-9 -48 L-4 -40 L0 -47 L4 -40 L9 -48 L14 -42 C20 -46 25 -66 21 -92 C18 -80 9 -79 0 -79 C-9 -79 -18 -80 -21 -92 Z' }[s];
  p.form(beard, o.hair, 2.2);
  p.clip(beard, () => p.mirror(() => { p.line('M-14 -80 C-15 -68 -10 -58 -5 -50 M-7 -78 C-7 -66 -4 -58 -1 -50', 'rgba(255,255,255,.42)', 1.5); }));
  p.form('M0 -80 C-5 -84 -14 -83 -21 -76 C-16 -76 -13 -73 -7 -73 C-4 -73 -1 -75 0 -77 C1 -75 4 -73 7 -73 C13 -73 16 -76 21 -76 C14 -83 5 -84 0 -80 Z', o.hair, 1.8);
  p.fill('M-4 -73 C-2 -70.6 2 -70.6 4 -73 Z', C.red);
  // Krone
  const cr = 'M-27 -108 L-31 -134 L-19 -122 L-11 -140 L0 -124 L11 -140 L19 -122 L31 -134 L27 -108 C12 -113 -12 -113 -27 -108 Z';
  p.fill('M-24 -112 L-22 -128 C-10 -136 10 -136 22 -128 L24 -112 Z', o.alt === C.ink ? C.red : o.alt);
  p.form(cr, C.gold, 2.4);
  p.form('M-28 -106 C-12 -112 12 -112 28 -106 L28 -114 C12 -120 -12 -120 -28 -114 Z', C.gold, 2.2);
  p.mirror(() => { p.ball(-31, -136, 3.2, C.cream, 1.6); p.ball(-11, -142, 3.4, C.cream, 1.6); p.dot(-14, -113.8, 2.2, C.ink); });
  p.at(0, -114.6, 1, 0, () => p.form('M0 -4 L4 0 L0 4 L-4 0 Z', C.red, 1.2));
  // Zeichen der Macht
  if (s === 'S') { // Schwert
    p.form('M51 -30 L51 -118 L56 -132 L61 -118 L61 -30 Z', C.cream, 2.2); p.line('M56 -34 L56 -118', C.ink, 1.3);
    p.form('M40 -32 L72 -32 L72 -25 L40 -25 Z', C.gold, 2); fist(p, 56, -13); p.ball(56, 2, 5, C.gold);
  } else if (s === 'H') { // Zepter
    p.form('M53 0 L53 -94 L59 -94 L59 0 Z', C.gold, 2); p.at(56, -106, 0.27, 0, () => p.form(SUIT.H, C.red, 7)); p.ball(56, -91, 4.4, C.gold); fist(p, 56, -22);
  } else if (s === 'D') { // Axt
    p.form('M54 4 L54 -122 L59 -122 L59 4 Z', '#9a6232', 2); p.form('M59 -116 C72 -124 76 -106 72 -84 C68 -92 64 -94 59 -94 Z', C.cream, 2.2);
    p.form('M54 -112 L42 -105 L54 -98 Z', C.gold, 2); fist(p, 56, -22);
  } else { // Reichsapfel
    p.ball(54, -44, 15, C.gold); p.line('M39 -45 C48 -41 60 -41 69 -45 M54 -59 L54 -43', C.ink, 2); p.form('M52 -60 L52 -66 L46 -66 L46 -70 L52 -70 L52 -76 L56 -76 L56 -70 L62 -70 L62 -66 L56 -66 L56 -60 Z', C.gold, 1.7); fist(p, 54, -23);
  }
}
function fist(p, x, y) {
  p.at(x, y, 1, 0, () => {
    p.form('M-11 -7 C-11 -11 -7 -12 -4 -11 L8 -10 C12 -9 12 7 8 8 L-6 9 C-11 8 -12 4 -11 -7 Z', C.skin, 2);
    p.line('M-1 -10 L-1 -2 M4 -10 L4 -2 M-6 -10 L-6 -2', C.ink, 1.4);
    p.form('M-12 9 L11 7 L14 17 L-13 19 Z', C.cream, 2);
  });
}

function queen(p, s, o) {
  // Stehkragen als Fächer
  const n = 11;
  for (let k = 0; k < n; k++) {
    const a = Math.PI + (k / (n - 1)) * Math.PI, r = 50, x = Math.cos(a) * r, y = -70 + Math.sin(a) * r * 0.92;
    p.ball(x, y, 8.4, C.cream, 2);
  }
  const fan = new Path2D('M-50 -68 C-50 -100 -28 -118 0 -118 C28 -118 50 -100 50 -68 L0 -48 Z');
  p.fill(fan, C.cream);
  for (let k = 1; k < 14; k++) { const a = Math.PI + (k / 14) * Math.PI; p.line(`M0 -60 L${Math.cos(a) * 52} ${-68 + Math.sin(a) * 48}`, k % 2 ? C.gold : '#c9b68e', 1.5); }
  // Kleid mit Puffärmeln
  p.form('M-34 14 L-30 -52 C-14 -60 14 -60 30 -52 L34 14 Z', o.main);
  p.clip('M-34 14 L-30 -52 C-14 -60 14 -60 30 -52 L34 14 Z', () => {
    p.fill('M-13 20 L-10 -60 L10 -60 L13 20 Z', o.alt === C.ink ? C.cream : o.alt);
    for (let y = -34; y < 20; y += 12) p.line(`M-12 ${y} L12 ${y + 9} M12 ${y} L-12 ${y + 9}`, C.gold, 2);
  });
  p.mirror(() => {
    const sl = 'M-28 -52 C-52 -62 -78 -48 -80 -22 C-80 -2 -62 8 -44 4 C-32 0 -28 -20 -28 -52 Z';
    p.form(sl, o.main);
    p.clip(sl, () => { for (let k = 0; k < 6; k++) p.line(`M-28 -56 C${-46 - k * 9} ${-50 + k * 6} ${-50 - k * 8} ${-20 + k * 7} ${-30 - k * 9} 12`, k % 2 ? C.gold : (o.alt === C.ink ? C.cream : o.alt), 3); });
    p.line(sl, C.ink, 2.6);
  });
  p.form('M-22 -54 C-15 -40 -6 -36 0 -42 C6 -36 15 -40 22 -54 C10 -60 -10 -60 -22 -54 Z', C.skin, 2.2);
  // Haar
  const hair = {
    S: 'M-22 -84 C-30 -104 -24 -128 0 -128 C24 -128 30 -104 22 -84 C24 -96 18 -108 0 -108 C-18 -108 -24 -96 -22 -84 Z',
    H: 'M-20 -70 C-34 -84 -32 -128 0 -130 C32 -128 34 -84 20 -70 C24 -92 18 -108 0 -109 C-18 -108 -24 -92 -20 -70 Z',
    D: 'M-22 -80 C-36 -92 -30 -130 0 -130 C30 -130 36 -92 22 -80 C24 -96 16 -108 0 -108 C-16 -108 -24 -96 -22 -80 Z',
    C: 'M-22 -84 C-28 -106 -24 -127 0 -127 C24 -127 28 -106 22 -84 C22 -98 14 -109 0 -109 C-14 -109 -22 -98 -22 -84 Z',
  }[s];
  if (s === 'D') p.mirror(() => { for (let k = 0; k < 4; k++) p.ball(-25 + k * 1.2, -88 + k * 11, 7.4 - k * 0.7, o.hair, 2); p.dot(-21, -47, 3, C.red); });
  if (s === 'S') p.mirror(() => { p.ball(-27, -100, 10, o.hair, 2.2); p.line('M-32 -100 C-31 -106 -24 -106 -23 -100 C-23 -96 -28 -96 -28 -100', 'rgba(255,255,255,.6)', 1.4); });
  if (s === 'C') p.mirror(() => p.form('M-21 -98 C-30 -92 -31 -76 -24 -66 C-20 -72 -20 -84 -19 -92 Z', o.hair, 2.2));
  face(p, o);
  p.form(hair, o.hair, 2.4);
  p.clip(hair, () => p.mirror(() => p.line('M-4 -130 C-14 -122 -22 -110 -24 -88 M-2 -122 C-10 -118 -16 -112 -19 -100', 'rgba(255,255,255,.34)', 1.6)));
  p.mirror(() => p.ball(-20.5, -80, 2.7, C.gold, 1.4));
  // Halskette
  p.line('M-12 -56 C-6 -48 6 -48 12 -56', C.gold, 2.4); p.ball(0, -48.5, 3.4, o.alt === C.ink ? C.red : o.alt, 1.4);
  // Diadem
  p.form('M-20 -121 C-10 -127 10 -127 20 -121 L22 -134 L12 -129 L0 -144 L-12 -129 L-22 -134 Z', C.gold, 2.2);
  p.ball(0, -146, 3, C.cream, 1.5); p.mirror(() => p.ball(-22, -136, 2.4, C.cream, 1.4)); p.dot(0, -130, 2.6, o.alt === C.ink ? C.red : o.alt);
  // Blume in der Hand
  p.line('M54 -14 C58 -34 52 -54 56 -72', C.green, 3);
  p.at(56, -46, 1, 0, () => { p.form('M0 0 C6 -10 15 -9 18 -4 C12 2 5 3 0 0 Z', C.green, 1.6); p.at(0, 10, 1, 0, () => p.form('M0 0 C-6 -10 -15 -9 -18 -4 C-12 2 -5 3 0 0 Z', C.green, 1.6)); });
  if (s === 'H') rose(p, 56, -84, C.red); else if (s === 'D') tulip(p, 56, -84, C.red); else if (s === 'S') lily(p, 56, -84); else for (const a of [-1.57, 0.4, 2.7]) p.at(56, -84, 1, a, () => p.at(9, 0, 0.17, 1.57, () => p.form(SUIT.H, C.green, 10)));
  fist(p, 54, -17);
}
function rose(p, x, y, c) {
  p.at(x, y, 1, 0, () => { for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 - 1.57; p.ball(Math.cos(a) * 9, Math.sin(a) * 9, 8, c, 1.8); } p.ball(0, 0, 8, c, 1.6); p.line('M-3 1 C-4 -5 4 -6 4 0 C4 4 -1 4 -1 1', C.cream, 1.6); });
}
function tulip(p, x, y, c) { p.at(x, y, 1, 0, () => p.form('M-12 -14 L-5 -7 L0 -18 L5 -7 L12 -14 C15 4 9 13 0 14 C-9 13 -15 4 -12 -14 Z', c, 2)); }
function lily(p, x, y) {
  p.at(x, y, 1, 0, () => { for (const a of [-0.95, 0.95, -0.4, 0.4, 0]) p.at(0, 12, 1, a, () => p.form('M0 0 C-7 -10 -6 -22 0 -30 C6 -22 7 -10 0 0 Z', C.cream, 1.8)); p.dot(-3, -7, 1.8, C.gold); p.dot(3, -8, 1.8, C.gold); });
}

function jack(p, s, o) {
  const body = 'M-80 14 L-78 -26 C-68 -48 -44 -56 -24 -60 L24 -60 C44 -56 68 -48 78 -26 L80 14 Z';
  p.form(body, o.main);
  p.clip(body, () => {
    if (s === 'S' || s === 'D') { for (let x = -72; x <= 72; x += 18) p.fill(`M${x - 4.5} 20 L${x * 0.62 - 3} -66 L${x * 0.62 + 3} -66 L${x + 4.5} 20 Z`, x % 36 ? C.gold : (o.alt === C.ink ? C.cream : o.alt)); } else {
      for (let y = 0; y < 5; y++) for (let x = -5; x <= 5; x++) p.at(x * 17 + (y % 2 ? 8.5 : 0), 10 - y * 15, 1, 0, () => p.fill('M0 -7 L7 0 L0 7 L-7 0 Z', (x + y) % 2 ? C.gold : (o.alt === C.ink ? C.cream : o.alt)));
    }
    // Schärpe
    p.form('M-62 -58 L-40 -62 L58 16 L30 16 Z', o.alt === C.ink ? C.cream : o.alt, 2.2);
    p.line('M-54 -56 L40 18', C.gold, 2.4);
  });
  p.line(body, C.ink, 2.6);
  // Kragen
  p.mirror(() => p.form('M0 -56 C-10 -62 -22 -64 -30 -60 L-40 -40 C-28 -34 -12 -38 0 -48 Z', C.cream, 2.2));
  p.mirror(() => p.form('M0 -48 L-13 -54 L-13 -42 Z', C.red, 1.8)); p.ball(0, -48, 3.6, C.gold, 1.6);
  // Haar als Pagenkopf
  p.form('M-24 -72 C-34 -84 -32 -124 0 -124 C32 -124 34 -84 24 -72 C28 -66 24 -62 18 -64 L18 -90 L-18 -90 L-18 -64 C-24 -62 -28 -66 -24 -72 Z', o.hair, 2.4);
  face(p, o);
  const fr = 'M-21 -92 C-23 -112 -12 -120 0 -120 C12 -120 23 -112 21 -92 C18 -100 14 -104 8 -104 C2 -103 -3 -105 -7 -103 C-13 -102 -18 -100 -21 -92 Z';
  p.form(fr, o.hair, 2);
  p.mirror(() => p.line('M-28 -96 C-27 -86 -27 -78 -25 -72', 'rgba(255,255,255,.4)', 1.6));
  if (s === 'S') p.line('M-6 -78.4 C-3 -80 3 -80 6 -78.4', o.hair, 2.4);
  // Barett mit Feder
  const cap = 'M-30 -110 C-42 -120 -30 -140 -4 -140 C24 -141 40 -128 32 -112 C18 -119 -14 -119 -30 -110 Z';
  const cc = o.alt === C.ink ? C.ink : o.alt;
  p.form(cap, cc, 2.4);
  p.form('M-30 -108 C-14 -117 16 -118 32 -110 L32 -116 C16 -124 -14 -123 -30 -114 Z', C.gold, 2);
  p.form('M20 -122 C30 -146 52 -152 70 -142 C62 -142 58 -138 60 -132 C52 -136 48 -132 48 -126 C42 -131 36 -128 34 -121 C30 -124 25 -122 20 -122 Z', C.cream, 2);
  p.line('M22 -123 C34 -138 46 -142 62 -141', C.ink, 1.4);
  p.ball(20, -121, 4, C.gold, 1.6);
  // Was er in der Hand hat
  if (s === 'S') { // Hellebarde
    p.form('M-58 10 L-58 -112 L-53 -112 L-53 10 Z', '#9a6232', 2); p.form('M-55.5 -144 L-50 -122 L-61 -122 Z', C.cream, 2); p.form('M-53 -120 C-40 -126 -36 -108 -40 -96 C-44 -102 -48 -103 -53 -102 Z', C.cream, 2); p.form('M-58 -116 L-70 -110 L-58 -104 Z', C.gold, 1.8); fist(p, -55, -22);
  } else if (s === 'H') { // Bierkrug
    p.ring(-72, -40, 9, C.ink, 7.5); p.ring(-72, -40, 9, C.cream, 3.4);
    p.form('M-70 -20 L-70 -60 L-40 -60 L-40 -20 Z', C.gold, 2.2); p.line('M-62 -52 L-62 -28 M-55 -52 L-55 -28 M-48 -52 L-48 -28', C.cream, 2.6);
    p.form('M-73 -58 C-76 -68 -66 -72 -62 -68 C-59 -76 -48 -76 -47 -68 C-39 -71 -34 -62 -38 -57 C-42 -52 -45 -57 -49 -56 C-53 -52 -57 -56 -61 -55 C-66 -50 -72 -53 -73 -58 Z', C.cream, 2); fist(p, -54, -14);
  } else if (s === 'D') { // Brezel
    p.at(-54, -52, 0.92, 0, () => { for (const [c, w] of [[C.ink, 11.5], ['#b8692b', 7]]) p.line('M-8 14 C-28 6 -26 -20 -10 -18 C2 -16 6 4 14 12 M8 14 C28 6 26 -20 10 -18 C-2 -16 -6 4 -14 12', c, w); for (const [x, y] of [[-17, -9], [16, -10], [-5, -13], [6, -14], [-13, 7], [14, 6]]) p.dot(x, y, 1.5, C.cream); }); fist(p, -54, -20);
  } else { // Laterne
    p.line('M-54 -84 L-54 -26', C.ink, 3); p.ring(-54, -96, 5, C.ink, 2.6);
    p.form('M-66 -82 L-42 -82 L-46 -91 L-62 -91 Z', C.gold, 2); p.form('M-66 -82 L-42 -82 L-45 -52 L-63 -52 Z', '#ffe9a6', 2.2); p.form('M-67 -52 L-41 -52 L-41 -46 L-67 -46 Z', C.gold, 2); p.fill('M-54 -76 C-48 -68 -49 -60 -54 -58 C-59 -60 -60 -68 -54 -76 Z', C.red); p.line('M-54 -82 L-54 -78', C.ink, 1.6); fist(p, -54, -24);
  }
}

function court(p, s, r, col, four) {
  const o = Object.assign({}, LOOK[s], { female: r === 12, beard: r === 13, stern: r === 13 });
  if (four) { o.main = s === 'D' ? C.blue : s === 'C' ? C.green : o.main; o.alt = s === 'D' ? C.red : s === 'C' ? C.red : o.alt; }
  const fw = 142, fh = 316;
  p.at(W / 2, H / 2, 1, 0, () => {
    const box = new Path2D(); box.rect(-fw / 2, -fh / 2, fw, fh);
    p.clip(box, () => {
      p.fill(box, '#f6ead0');
      for (const half of [0, 1]) p.at(0, 0, 1, half ? Math.PI : 0, () => {
        const up = new Path2D('M-90 16 L90 -16 L90 -170 L-90 -170 Z');
        p.clip(up, () => {
          for (let k = 0; k < 22; k++) { const a = Math.PI + (k + 0.5) / 22 * Math.PI, b = 0.045; p.fill(`M0 -96 L${Math.cos(a - b) * 230} ${-96 + Math.sin(a - b) * 230} L${Math.cos(a + b) * 230} ${-96 + Math.sin(a + b) * 230} Z`, '#efdcb0'); }
          (r === 13 ? king : r === 12 ? queen : jack)(p, s, o);
        });
      });
      // Band über der Mitte
      p.at(0, 0, 1, Math.atan2(-32, 180), () => {
        p.form('M-100 -8 L100 -8 L100 8 L-100 8 Z', C.gold, 2.4);
        p.fill('M-100 -4.4 L100 -4.4 L100 4.4 L-100 4.4 Z', o.main);
        for (let x = -72; x <= 72; x += 18) p.at(x, 0, 0.078, 0, () => p.fill(SUIT[s], C.cream));
      });
    });
    p.line(box, C.ink, 2.6);
    const inn = new Path2D(); inn.rect(-fw / 2 - 4.5, -fh / 2 - 4.5, fw + 9, fh + 9);
    p.line(inn, C.gold, 2);
  });
}

// Vorderseite einer Karte im Maß 256 x 364
Art.face = function (g, f, card, four) {
  const p = new Pen(g, f), s = HZ.suit(card), r = HZ.rank(card), col = Art.suitColor(s, four);
  p.both(x => { x.lineJoin = 'round'; x.lineCap = 'round'; });
  const paper = g.createLinearGradient(0, 0, W, H);
  paper.addColorStop(0, '#fffaf0'); paper.addColorStop(1, '#f6ecd6');
  g.fillStyle = paper; g.fillRect(0, 0, W, H);
  if (f) { f.fillStyle = '#000'; f.fillRect(0, 0, W, H); }
  if (r === 14) ace(p, s, col);
  else if (r > 10) court(p, s, r, col, four);
  else for (const [cx, cy] of SPOTS[r]) pip(p, s, W / 2 + COLS[cx], 70 + cy * (H - 140), r > 8 ? 43 : r > 6 ? 47 : 52, col, cy > 0.5);
  corner(p, s, r, col);
};
Art.CARD_W = W;
Art.CARD_H = H;
})(globalThis.HZ);
