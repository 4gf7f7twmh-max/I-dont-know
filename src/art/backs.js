(function (HZ) {
'use strict';

// Kartenrücken, Spielplakate und der Aufdruck auf dem Tischtuch
const Art = HZ.Art, C = Art.C, Pen = Art.Pen, SUIT = Art.SUIT;

// Farben je Spiel: Tuch, Neon, Rückseite, Plakat
Art.THEME = {
  durak:      { felt: '#6d1220', felt2: '#3b0710', neon: '#ff5638', back: '#8e1526', dark: '#3a0912', pop: '#f2b84b', sky: '#c9302a' },
  maumau:     { felt: '#4b2a78', felt2: '#251040', neon: '#c48bff', back: '#4e2a86', dark: '#1f0f3a', pop: '#ffc24d', sky: '#6a3fb0' },
  praesident: { felt: '#17346e', felt2: '#0a1838', neon: '#5aa9ff', back: '#173a80', dark: '#0a1734', pop: '#ffd166', sky: '#2457b0' },
  schwimmen:  { felt: '#0b5a63', felt2: '#04282f', neon: '#3fe3e6', back: '#0b5f6c', dark: '#052830', pop: '#ff7a59', sky: '#1597a5' },
  luegen:     { felt: '#24502f', felt2: '#0e2415', neon: '#8dff6a', back: '#2b5f35', dark: '#10240f', pop: '#ff5c8a', sky: '#4b9a3f' },
  poker:      { felt: '#0d5c3e', felt2: '#042a1c', neon: '#ffd34d', back: '#9b1c23', dark: '#06281b', pop: '#ff4b3a', sky: '#12805a' },
  blackjack:  { felt: '#30337a', felt2: '#141639', neon: '#ff6fd0', back: '#23285c', dark: '#0c0e26', pop: '#ff6fd0', sky: '#39418f' },
};

// ---------- Wappentiere und Zeichen der Spiele ----------
// Alle Embleme liegen ungefähr in einem Kreis mit Radius 100 um den Nullpunkt.
const E = Art.EMBLEM = {
  // Narr mit Schellenkappe
  durak(p, t) {
    const L = C.ink;
    p.mirror(() => {
      p.form('M4 -44 C22 -86 66 -92 84 -58 C94 -38 88 -14 74 -8 C76 -30 62 -44 44 -40 C34 -36 30 -26 28 -14 Z', t.a, 4, L);
    });
    p.form('M-30 -14 C-30 -56 -14 -78 0 -94 C14 -78 30 -56 30 -14 Z', t.b, 4, L);
    p.mirror(() => p.fill('M46 -76 C62 -78 76 -66 80 -48 C70 -60 58 -64 46 -62 Z', 'rgba(255,255,255,.22)'));
    for (const [x, y] of [[-76, 0], [76, 0], [0, -102]]) { p.ball(x, y, 11, C.gold, 3.6); p.line(`M${x - 6} ${y + 2} L${x + 6} ${y + 2}`, L, 2.4); p.dot(x, y + 5, 2, L); }
    p.form('M-31 -18 L31 -18 L32 22 C30 48 14 62 0 64 C-14 62 -30 48 -32 22 Z', C.skin, 4, L);
    // Augen: eins zugekniffen
    p.line('M-22 6 C-18 1 -10 1 -6 6', L, 4); p.fill('M5 4 C9 -3 19 -3 23 4 C19 10 9 10 5 4 Z', '#fff'); p.dot(15, 4, 4, L); p.line('M5 4 C9 -3 19 -3 23 4', L, 3);
    p.line('M-25 -7 C-19 -12 -10 -11 -5 -6 M6 -10 C11 -16 20 -15 25 -9', L, 3.6);
    p.form('M-3 4 C-8 16 -10 21 -5 24 C-1 26 5 25 7 22', C.skin, 3.4, L);
    p.mirror(() => p.oval(-20, 21, 7, 5, 0, C.blush));
    p.form('M-19 34 C-8 40 10 40 21 31 C18 50 -12 54 -19 34 Z', '#fff', 3.4, L); p.line('M-12 42 C-2 46 8 45 16 40 M-4 38 L-3 47 M7 37 L8 45', L, 2.2);
    p.form('M-36 -26 L36 -26 L36 -12 L-36 -12 Z', C.gold, 3.6, L);
    for (const x of [-24, -8, 8, 24]) p.dot(x, -19, 2.8, L);
    // Zackenkragen
    p.form('M-20 58 L-62 62 L-42 74 L-56 94 L-26 82 L-14 102 L0 84 L14 102 L26 82 L56 94 L42 74 L62 62 L20 58 C10 68 -10 68 -20 58 Z', t.a, 4, L);
    p.form('M-20 58 L-40 72 L-14 74 L0 86 L14 74 L40 72 L20 58 C10 68 -10 68 -20 58 Z', t.b, 3.4, L);
  },
  // Katze mit Mondsichel
  maumau(p, t) {
    const L = C.ink;
    p.form('M-58 -22 L-66 -86 L-26 -58 C-10 -64 10 -64 26 -58 L66 -86 L58 -22 C70 6 54 58 0 62 C-54 58 -70 6 -58 -22 Z', t.b, 4.4, L);
    p.mirror(() => p.fill('M-52 -38 L-57 -70 L-35 -54 Z', t.a));
    p.fill('M0 -60 L-7 -34 L0 -26 L7 -34 Z', t.a); p.mirror(() => p.fill('M-20 -58 L-22 -38 L-14 -44 Z', t.a));
    // Augen
    p.mirror(() => { p.form('M-44 -8 C-38 -26 -18 -26 -10 -6 C-18 6 -36 6 -44 -8 Z', '#ffe27a', 3.6, L); p.fill('M-27 -22 C-20 -12 -20 -4 -27 4 C-34 -4 -34 -12 -27 -22 Z', L); p.dot(-24, -13, 2.6, '#fff'); });
    p.form('M-9 12 L9 12 L0 22 Z', C.red, 3, L);
    p.line('M0 22 C0 32 -12 36 -20 29 M0 22 C0 32 12 36 20 29', L, 3.8);
    p.fill('M-7 32 C-4 44 4 44 7 32 C3 35 -3 35 -7 32 Z', C.red);
    p.mirror(() => p.line('M-28 20 L-78 10 M-28 27 L-80 28 M-28 33 L-74 46', C.cream, 2.6));
    // Schleife
    p.mirror(() => p.form('M0 66 L-40 50 L-46 84 Z', t.a, 4, L)); p.ball(0, 67, 10, C.gold, 3.6);
  },
  // Krone auf Kissen
  praesident(p, t) {
    const L = C.ink;
    p.form('M-84 44 C-92 30 -76 22 -60 28 C-20 40 20 40 60 28 C76 22 92 30 84 44 C92 62 76 80 58 72 C20 84 -20 84 -58 72 C-76 80 -92 62 -84 44 Z', t.a, 4.4, L);
    p.line('M-64 50 C-24 60 24 60 64 50', C.gold, 3); p.mirror(() => { p.ball(-84, 38, 7, C.gold, 3); p.ball(-80, 72, 7, C.gold, 3); });
    p.fill('M-50 14 C-56 -30 -30 -54 0 -56 C30 -54 56 -30 50 14 Z', t.b);
    p.form('M-58 24 L-78 -44 L-42 -18 L-30 -66 L0 -28 L30 -66 L42 -18 L78 -44 L58 24 C20 14 -20 14 -58 24 Z', C.gold, 4.4, L);
    p.form('M-60 38 C-20 26 20 26 60 38 L60 20 C20 8 -20 8 -60 20 Z', C.gold, 4, L);
    p.mirror(() => { p.ball(-79, -50, 8, C.cream, 3.4); p.ball(-30, -73, 8, C.cream, 3.4); p.at(-34, 21, 1, -0.16, () => p.form('M0 -8 L8 0 L0 8 L-8 0 Z', C.red, 2.6, L)); });
    p.ball(0, 17, 8, '#4db6ff', 2.8);
    p.at(0, -76, 0.62, 0, () => p.form(SUIT.S, C.gold, 7, L));
    p.fill('M-52 -8 L-46 12 C-40 10 -34 9 -30 8 L-36 -10 Z', 'rgba(255,255,255,.35)');
  },
  // Rettungsring im Wasser
  schwimmen(p, t) {
    const L = C.ink;
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283, b = a + 6.283 / 8, R = 72, r = 36, q = (x, m) => `${Math.cos(x) * m} ${Math.sin(x) * m - 10}`; p.form(`M${q(a, R)} A${R} ${R} 0 0 1 ${q(b, R)} L${q(b, r)} A${r} ${r} 0 0 0 ${q(a, r)} Z`, k % 2 ? C.cream : t.pop, 0.1, L); }
    p.ring(0, -10, 72, L, 4.6); p.ring(0, -10, 36, L, 4.2);
    p.line('M-46 -60 C-26 -76 6 -78 30 -66', 'rgba(255,255,255,.55)', 6);
    // Karten, die untergehen
    p.at(-6, -14, 1, -0.32, () => { p.form('M-18 -30 L16 -30 L16 22 L-18 22 Z', C.cream, 3, L); p.at(-1, -5, 0.24, 0, () => p.fill(SUIT.H, C.red)); });
    p.at(14, -8, 1, 0.22, () => { p.form('M-16 -28 L18 -28 L18 24 L-16 24 Z', C.cream, 3, L); p.at(1, -3, 0.24, 0, () => p.fill(SUIT.S, L)); });
    const w = (y, c) => { let d = `M-104 ${y}`; for (let x = -104; x < 104; x += 26) d += ` q 6.5 -11 13 -11 t 13 11`; return d + ` L104 104 L-104 104 Z`; };
    const disc = new Path2D(); disc.arc(0, 0, 100, 0, 7);
    p.clip(disc, () => { p.form(w(26, 0), t.b, 4, L); p.form(w(50, 0), t.a, 4, L); p.line('M-70 74 q 8 -8 16 0 t 16 0 M10 80 q 8 -8 16 0 t 16 0 M-30 92 q 8 -8 16 0', 'rgba(255,255,255,.6)', 3.4); });
  },
  // Maske mit langer Nase
  luegen(p, t) {
    const L = C.ink;
    // Federn
    for (const [a, c] of [[-0.75, t.pop], [-0.42, C.gold], [-0.1, t.a], [0.2, t.pop], [0.5, C.gold]]) p.at(-4, -40, 1, a, () => { p.form('M0 0 C-16 -18 -14 -48 0 -62 C14 -48 16 -18 0 0 Z', c, 3.6, L); p.line('M0 -4 L0 -50', L, 2.2); });
    p.form('M-80 -34 C-50 -56 50 -56 80 -34 C88 -4 70 32 42 32 C24 32 14 18 0 18 C-14 18 -24 32 -42 32 C-70 32 -88 -4 -80 -34 Z', t.b, 4.6, L);
    p.line('M-70 -28 C-44 -46 44 -46 70 -28', C.gold, 3.6);
    p.mirror(() => { p.form('M-62 -10 C-52 -28 -26 -28 -16 -6 C-28 10 -52 10 -62 -10 Z', C.ink, 3.6, C.gold); p.fill('M-42 -14 C-36 -18 -30 -14 -30 -9 C-34 -5 -40 -6 -42 -14 Z', '#fff'); p.dot(-60, 14, 3.6, C.gold); p.dot(-48, 22, 3, C.gold); });
    // Nase
    p.form('M-12 0 C-6 -8 6 -8 12 0 C30 26 62 44 98 50 C104 54 102 62 94 62 C54 62 10 50 -10 26 C-16 16 -16 6 -12 0 Z', C.skin, 4.4, L);
    p.oval(88, 56, 10, 6, 0.1, C.blush); p.line('M2 8 C18 28 44 42 72 48', 'rgba(255,255,255,.7)', 4);
    // Spatz auf der Nase
    p.at(64, 32, 1, 0.12, () => { p.form('M-14 4 C-14 -12 2 -18 10 -12 L18 -10 L11 -5 C10 8 -2 14 -12 10 L-26 12 Z', '#ffd25a', 3.2, L); p.dot(6, -8, 2, L); p.line('M-2 12 L-2 18 M4 10 L4 17', L, 2.4); });
    p.at(-38, 66, 1, -0.2, () => { p.form('M-22 -26 L20 -26 L20 30 L-22 30 Z', C.cream, 3.6, L); p.at(-1, 2, 0.32, 0, () => p.fill(SUIT.D, C.red)); });
    p.at(-6, 74, 1, 0.12, () => { p.form('M-22 -26 L20 -26 L20 30 L-22 30 Z', t.a, 3.6, L); p.line('M-14 -18 L12 22 M-14 22 L12 -18', C.gold, 3); });
  },
  // Chipstapel und zwei Asse
  poker(p, t) {
    const L = C.ink;
    for (const [a, s, x] of [[-0.24, 'S', -20], [0.16, 'H', 26]]) p.at(x, -22, 1, a, () => { p.form('M-34 -56 Q-34 -62 -28 -62 L28 -62 Q34 -62 34 -56 L34 42 Q34 48 28 48 L-28 48 Q-34 48 -34 42 Z', C.cream, 4, L); p.at(0, -6, 0.52, 0, () => p.fill(SUIT[s], s === 'H' ? C.red : L)); p.text('A', -21, -36, '800 30px Grenze', s === 'H' ? C.red : L); });
    const chip = (x, y, c) => { p.form(`M${x - 34} ${y} L${x - 34} ${y + 11} C${x - 34} ${y + 27} ${x + 34} ${y + 27} ${x + 34} ${y + 11} L${x + 34} ${y} Z`, c, 3.8, L); for (const [a, b] of [[-22, 9], [-4, 12], [16, 10]]) p.fill(`M${x + a} ${y + b} L${x + a + 9} ${y + b + 1.6} L${x + a + 9} ${y + b + 12} L${x + a} ${y + b + 10} Z`, C.cream); p.both((g, k) => { g.beginPath(); g.ellipse(x, y, 34, 14, 0, 0, 7); g.fillStyle = k ? '#000' : c; g.fill(); g.strokeStyle = k ? '#000' : L; g.lineWidth = 3.8; g.stroke(); g.beginPath(); g.ellipse(x, y, 21, 8, 0, 0, 7); g.strokeStyle = k ? '#000' : C.cream; g.lineWidth = 3; g.stroke(); }); };
    for (const y of [72, 58, 44]) chip(-44, y, t.pop);
    for (const y of [76, 62]) chip(40, y, C.gold);
    chip(0, 82, '#2f6fd0');
  },
  // Die 21
  blackjack(p, t) {
    const L = C.ink;
    p.at(0, -6, 1, -0.1, () => {
      p.at(-4, 0, 1, -0.1, () => p.form('M-62 -76 Q-62 -86 -52 -86 L44 -86 Q54 -86 54 -76 L54 62 Q54 72 44 72 L-52 72 Q-62 72 -62 62 Z', t.pop, 4.6, L));
      p.at(6, 2, 1, 0.08, () => { p.form('M-58 -76 Q-58 -86 -48 -86 L48 -86 Q58 -86 58 -76 L58 66 Q58 76 48 76 L-48 76 Q-58 76 -58 66 Z', C.cream, 4.6, L); p.at(-1, 0, 1, 0, () => { p.text('21', 0, 34, '700 118px "Grenze Gotisch", Grenze', C.red); }); p.at(-40, -64, 0.2, 0, () => p.fill(SUIT.S, L)); p.at(40, 54, 0.2, Math.PI, () => p.fill(SUIT.S, L)); });
    });
    for (const [x, y, r] of [[-84, -52, 9], [82, -72, 12], [88, 20, 7], [-80, 58, 11]]) p.at(x, y, r / 10, 0, () => p.form('M0 -12 L3 -3 L12 0 L3 3 L0 12 L-3 3 L-12 0 L-3 -3 Z', C.gold, 2.4, L));
  },
};
const tint = (id) => { const T = Art.THEME[id]; return { a: T.back, b: T.pop === C.gold ? C.cream : T.sky, pop: T.pop }; };
const EM = {
  durak: { a: '#c3202a', b: '#1f5fa8', pop: '#f2b84b' }, maumau: { a: '#ffb93b', b: '#5b3f8c', pop: '#ffb93b' }, praesident: { a: '#b01f2c', b: '#7f1420', pop: '#ffd166' },
  schwimmen: { a: '#0f6e84', b: '#2aa9b8', pop: '#f04e37' }, luegen: { a: '#7a2d8f', b: '#3f9a4b', pop: '#ff5c8a' }, poker: { a: '#0d5c3e', b: '#12805a', pop: '#d8322c' }, blackjack: { a: '#23285c', b: '#39418f', pop: '#ff6fd0' },
};
Art.emblem = (p, id, x, y, s) => p.at(x, y, s, 0, () => { p.both(g => { g.lineJoin = 'round'; g.lineCap = 'round'; }); (E[id] || E.durak)(p, EM[id] || tint(id)); });

// ---------- Rückseite ----------
Art.back = function (g, f, id) {
  const T = Art.THEME[id], p = new Pen(g, f), W = Art.CARD_W, H = Art.CARD_H;
  p.both(x => { x.lineJoin = 'round'; x.lineCap = 'round'; });
  const all = new Path2D(); all.rect(0, 0, W, H);
  p.fill(all, '#fbf4e2');
  const box = new Path2D(); box.roundRect ? box.roundRect(15, 15, W - 30, H - 30, 12) : box.rect(15, 15, W - 30, H - 30);
  p.fill(box, T.back);
  const sh = g.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, 210);
  sh.addColorStop(0, 'rgba(255,255,255,.14)'); sh.addColorStop(1, 'rgba(0,0,0,.32)');
  g.fillStyle = sh; g.fill(box);
  p.clip(box, () => {
    // Guillochen: verschlungene Linien wie auf alten Banknoten
    p.at(W / 2, H / 2, 1, 0, () => {
      for (const [R, r, d, n, w, c] of [[150, 41, 74, 41, 0.9, C.gold], [118, 31, 52, 31, 0.8, 'rgba(255,243,214,.55)'], [196, 53, 60, 53, 0.8, 'rgba(255,243,214,.32)']]) {
        const q = new Path2D();
        for (let k = 0; k <= 1500; k++) { const a = k / 1500 * Math.PI * 2 * n, x = (R - r) * Math.cos(a / n * 8) * 0.86 + d * Math.cos((R - r) / r * a / n * 8), y = (R - r) * Math.sin(a / n * 8) * 1.22 - d * Math.sin((R - r) / r * a / n * 8); if (k) q.lineTo(x, y); else q.moveTo(x, y); }
        p.line(q, c, w);
      }
    });
  });
  const inn = new Path2D(); inn.roundRect ? inn.roundRect(23, 23, W - 46, H - 46, 8) : inn.rect(23, 23, W - 46, H - 46);
  p.line(inn, C.gold, 2.4); p.line(box, C.gold, 1.4);
  for (const [x, y] of [[36, 36], [W - 36, 36], [36, H - 36], [W - 36, H - 36]]) p.at(x, y, 0.16, Math.PI / 4, () => p.form('M0 -48 L48 0 L0 48 L-48 0 Z', C.gold, 0.1, C.gold));
  // Medaillon
  p.at(W / 2, H / 2, 1, 0, () => {
    const sun = new Path2D(); for (let k = 0; k < 32; k++) { const a = k / 32 * 6.283, r = k % 2 ? 72 : 81; if (k) sun.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sun.moveTo(Math.cos(a) * r, Math.sin(a) * r); } sun.closePath();
    p.fill(sun, C.gold); p.dot(0, 0, 67, T.dark); p.ring(0, 0, 62, C.gold, 1.6);
    const disc = new Path2D(); disc.arc(0, 0, 66, 0, 7);
    p.clip(disc, () => Art.emblem(p, id, 0, 1, 0.54));
  });
};

// ---------- Plakat ----------
// Hochformat 512 x 720, alte Kneipenreklame: Strahlen, Emblem, Name im Band.
Art.PW = 512; Art.PH = 720;
Art.poster = function (g, f, id, name) {
  const T = Art.THEME[id] || Art.THEME.durak, p = new Pen(g, f), W = Art.PW, H = Art.PH;
  p.both(x => { x.lineJoin = 'round'; x.lineCap = 'round'; });
  const all = new Path2D(); all.rect(0, 0, W, H);
  p.fill(all, C.cream);
  const box = new Path2D(); box.rect(20, 20, W - 40, H - 40);
  p.fill(box, T.back);
  p.clip(box, () => {
    p.at(W / 2, 300, 1, 0, () => {
      for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283 + 0.13, b = 0.065; p.fill(`M0 0 L${Math.cos(a - b) * 700} ${Math.sin(a - b) * 700} L${Math.cos(a + b) * 700} ${Math.sin(a + b) * 700} Z`, T.sky); }
      p.dot(0, 0, 196, T.dark); p.ring(0, 0, 196, C.gold, 7); p.ring(0, 0, 182, C.gold, 1.8);
      for (let k = 0; k < 48; k++) { const a = k / 48 * 6.283; p.dot(Math.cos(a) * 189, Math.sin(a) * 189, 2.1, T.dark); }
    });
    const glow = g.createRadialGradient(W / 2, 300, 10, W / 2, 300, 190); glow.addColorStop(0, T.neon + '66'); glow.addColorStop(1, T.neon + '00'); g.fillStyle = glow; g.fillRect(0, 0, W, H);
    // Farbzeichen in den Ecken
    for (const [s, x, y, r] of [['S', 66, 74, -0.2], ['H', W - 66, 74, 0.2]]) p.at(x, y, 0.62, r, () => p.form(SUIT[s], C.cream, 5));
  });
  Art.emblem(p, id, W / 2, 300, 1.66);
  // Band mit Namen
  p.form('M8 560 L52 536 L52 640 L8 616 L26 588 Z', T.dark, 5); p.form(`M${W - 8} 560 L${W - 52} 536 L${W - 52} 640 L${W - 8} 616 L${W - 26} 588 Z`, T.dark, 5);
  p.form(`M34 528 C150 508 ${W - 150} 508 ${W - 34} 528 L${W - 34} 640 C${W - 150} 620 150 620 34 640 Z`, C.gold, 6);
  p.line(`M44 538 C156 519 ${W - 156} 519 ${W - 44} 538 M44 629 C156 610 ${W - 156} 610 ${W - 44} 629`, C.ink, 2);
  p.both((x, k) => {
    x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = k ? '#000' : C.ink;
    const words = name.split(' '), two = name.length > 15;
    let a = name, b = '';
    if (two) { let best = 99; for (let i = 1; i < words.length; i++) { const l = words.slice(0, i).join(' '), r = words.slice(i).join(' '), d = Math.max(l.length, r.length); if (d < best) { best = d; a = l; b = r; } } }
    let size = two ? 60 : 104;
    do { x.font = `800 ${size}px "Grenze Gotisch"`; size -= 4; } while (Math.max(x.measureText(a).width, x.measureText(b).width) > W - 104 && size > 30);
    if (b) { x.fillText(a, W / 2, 565); x.fillText(b, W / 2, 565 + (size + 4) * 0.88); } else x.fillText(a, W / 2, 572 + (size + 4) * 0.27);
  });
  p.line(box, C.ink, 6);
};

// ---------- Aufdruck auf dem Tuch ----------
// Einfarbig, wird im Schader über das Tuch gelegt. Maß 1024 x 1024.
Art.print = function (g, id, name) {
  const S = 1024;
  g.clearRect(0, 0, S, S);
  g.save();
  g.translate(S / 2, S / 2);
  g.strokeStyle = g.fillStyle = '#fff'; g.lineJoin = 'round';
  g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 430, 0, 7); g.stroke();
  g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 412, 0, 7); g.stroke();
  g.beginPath(); g.arc(0, 0, 300, 0, 7); g.stroke();
  // Name rundherum
  const txt = (t, a0, up) => {
    g.save(); g.font = '600 82px "Grenze Gotisch"'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const ws = [...t].map(c => g.measureText(c).width + 6), R = 356, tot = ws.reduce((a, b) => a + b, 0) / R;
    let a = a0 + (up ? -tot / 2 : tot / 2);
    [...t].forEach((c, k) => { const w = ws[k] / R; a += (up ? w : -w) / 2; g.save(); g.rotate(a); g.translate(0, up ? -R : R); g.fillText(c, 0, 0); g.restore(); a += (up ? w : -w) / 2; });
    g.restore();
  };
  txt(name, 0, true); txt('Hinterzimmer', 0, false);
  for (const [s, a] of [['S', -1.571], ['H', 1.571]]) { g.save(); g.rotate(a); g.translate(0, -356); g.scale(0.62, 0.62); g.fill(new Path2D(SUIT[s])); g.restore(); }
  // Stern aus Ranken in der Mitte
  g.lineWidth = 3;
  for (let k = 0; k < 16; k++) { g.save(); g.rotate(k / 16 * 6.283); g.beginPath(); g.moveTo(0, -40); g.bezierCurveTo(60, -120, 60, -200, 0, -280); g.bezierCurveTo(-60, -200, -60, -120, 0, -40); g.globalAlpha = 0.5; g.stroke(); g.restore(); }
  g.globalAlpha = 1;
  g.restore();
};
})(globalThis.HZ);
