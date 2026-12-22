(function (HZ) {
'use strict';

// Farben, Zeichen und Plakate der Spiele ohne Kartenblatt
const Art = HZ.Art, C = Art.C, E = Art.EMBLEM, L = C.ink;
Object.assign(Art.THEME, {
  wop:         { felt: '#7a1f4a', felt2: '#3a0b22', neon: '#ff4f8b', back: '#a3225c', dark: '#3a0a20', pop: '#ffd166', sky: '#d13a76' },
  nie:         { felt: '#1f5a6e', felt2: '#0b2833', neon: '#7fe3ff', back: '#1b6a86', dark: '#0a2a36', pop: '#ffe08a', sky: '#2f93b3' },
  eher:        { felt: '#7a3d12', felt2: '#371a06', neon: '#ffae3c', back: '#b35a14', dark: '#3a1b05', pop: '#4fd0c0', sky: '#dd7d23' },
  kartoffel:   { felt: '#6e2410', felt2: '#300d05', neon: '#ff7a2a', back: '#93300f', dark: '#2d0c04', pop: '#ffd34d', sky: '#cf5418' },
  fuffziger:   { felt: '#2f4a2a', felt2: '#132012', neon: '#c7ff5a', back: '#3f6b33', dark: '#14240f', pop: '#ff8f5a', sky: '#5f9a46' },
  werwolf:     { felt: '#26305e', felt2: '#0d1230', neon: '#8fa8ff', back: '#2a3674', dark: '#0b0f28', pop: '#ffd98c', sky: '#4154a6' },
  schnick:     { felt: '#5a2470', felt2: '#280d35', neon: '#ff7ae0', back: '#7a2f96', dark: '#270b33', pop: '#ffd34d', sky: '#a347c4' },
  scharade:    { felt: '#5e1a2c', felt2: '#290810', neon: '#ff6b6b', back: '#8b2038', dark: '#2b0810', pop: '#8fe0ff', sky: '#c23a52' },
  malen:       { felt: '#1d5c4d', felt2: '#0a2a23', neon: '#5dffc0', back: '#1c7a63', dark: '#08291f', pop: '#ff8f5a', sky: '#2fae8c' },
  post:        { felt: '#7a5a14', felt2: '#392805', neon: '#ffe14d', back: '#a87a15', dark: '#382704', pop: '#ff6a4d', sky: '#d8a429' },
  quiz:        { felt: '#1c3f8a', felt2: '#0a1a40', neon: '#5ab8ff', back: '#1f4aa6', dark: '#081838', pop: '#ffd34d', sky: '#3570dc' },
  schaetzen:   { felt: '#4d5a1a', felt2: '#222806', neon: '#e6ff4d', back: '#6b7a1c', dark: '#232805', pop: '#ff7a59', sky: '#99ad2e' },
  slf:         { felt: '#12607a', felt2: '#062a38', neon: '#4dd9ff', back: '#14749a', dark: '#062a3a', pop: '#8dff6a', sky: '#25a0cc' },
  lexikon:     { felt: '#5c3a1e', felt2: '#2a180a', neon: '#ffc48a', back: '#7a4a22', dark: '#2a1607', pop: '#7ad0ff', sky: '#a96a35' },
  gedanke:     { felt: '#6a2a6e', felt2: '#300f33', neon: '#ff9cf5', back: '#8d3893', dark: '#2f0c33', pop: '#ffe14d', sky: '#bb58c2' },
  entweder:    { felt: '#7a2a2a', felt2: '#350f12', neon: '#ff8a5a', back: '#a13232', dark: '#350c0f', pop: '#5ac8ff', sky: '#d1504a' },
  maexchen:    { felt: '#5a3316', felt2: '#281406', neon: '#ffb15a', back: '#7d4519', dark: '#281304', pop: '#ffe9b0', sky: '#b06a2a' },
  zehntausend: { felt: '#143f5e', felt2: '#071b2c', neon: '#6ad0ff', back: '#175281', dark: '#06192a', pop: '#ff6a5a', sky: '#2a7ab8' },
  dudo:        { felt: '#6a1f1f', felt2: '#2e0a0a', neon: '#ff6a4d', back: '#8c2620', dark: '#2c0806', pop: '#ffd98c', sky: '#c04432' },
  sport:       { felt: '#1f5e2e', felt2: '#0b2b13', neon: '#7dff7a', back: '#247a38', dark: '#09290f', pop: '#ffd34d', sky: '#3cab54' },
  wahr:        { felt: '#0f5a4a', felt2: '#05261f', neon: '#6affc4', back: '#14735f', dark: '#04241d', pop: '#ff7a5a', sky: '#26a386' },
  werbin:      { felt: '#1b466b', felt2: '#081c2e', neon: '#ffe14d', back: '#1f5f94', dark: '#071b2c', pop: '#ffe14d', sky: '#3f8fd0' },
  stuhl:       { felt: '#5e1f52', felt2: '#290a24', neon: '#ffb35a', back: '#83286f', dark: '#270820', pop: '#ffd34d', sky: '#bb4399' },
  busfahrer:   { felt: '#7a6412', felt2: '#372c04', neon: '#ffe34d', back: '#b08f12', dark: '#352a03', pop: '#ff5638', sky: '#e0bb2a' },
  huetchen:    { felt: '#7a2430', felt2: '#33090f', neon: '#ffcf5a', back: '#8e2b38', dark: '#2c0a10', pop: '#ffd34d', sky: '#d0503f' },
  topf:        { felt: '#2c4a5e', felt2: '#0f1e2a', neon: '#ff8a4a', back: '#35607a', dark: '#0c1a24', pop: '#ffc94d', sky: '#4f8fb3' },
  schiffe:     { felt: '#123f63', felt2: '#061a2c', neon: '#6fd3ff', back: '#175a8c', dark: '#051524', pop: '#ff8a4a', sky: '#3b9bd6' },
  tau:         { felt: '#41691f', felt2: '#172a08', neon: '#d9ff6a', back: '#56872b', dark: '#142708', pop: '#ff6a3a', sky: '#82b840' },
  kessel:      { felt: '#7a3416', felt2: '#331206', neon: '#ffb86a', back: '#9c4a1e', dark: '#2f1206', pop: '#7fd6ff', sky: '#d9803a' },
  stiche:      { felt: '#3a2a6e', felt2: '#181034', neon: '#b59cff', back: '#4a358f', dark: '#160d33', pop: '#ffd166', sky: '#6d53c4' },
  galgen:      { felt: '#3d4a5a', felt2: '#181f28', neon: '#a8d0ff', back: '#4a5d75', dark: '#141b24', pop: '#ffb14d', sky: '#6f8bac' },
  werwars:     { felt: '#5a2f6e', felt2: '#251030', neon: '#d99bff', back: '#7a3f96', dark: '#261033', pop: '#ffe14d', sky: '#a765c9' },
  paare:       { felt: '#1c5a7a', felt2: '#0a2636', neon: '#6fe0ff', back: '#22779f', dark: '#0a2836', pop: '#ff8a5a', sky: '#3aa5d0' },
  koffer:      { felt: '#7a4a1c', felt2: '#38200a', neon: '#ffc06a', back: '#a5662a', dark: '#38200a', pop: '#7fe0d0', sky: '#d08b45' },
  bingo:       { felt: '#7a1a56', felt2: '#360925', neon: '#ff5ac0', back: '#a3206f', dark: '#340820', pop: '#5affc8', sky: '#d43c98' },
  kaestchen:   { felt: '#2a5a5a', felt2: '#0f2828', neon: '#7dfff0', back: '#2f7a7a', dark: '#0c2828', pop: '#ff9a5a', sky: '#47a8a8' },
});

const star = (p, x, y, s, c, r) => p.at(x, y, s, r || 0, () => p.form('M0 -12 L3 -3 L12 0 L3 3 L0 12 L-3 3 L-12 0 L-3 -3 Z', c || C.gold, 2.4, L));
const die = (p, x, y, s, r, n, c) => p.at(x, y, s, r, () => {
  p.form('M-24 -30 L24 -30 Q30 -30 30 -24 L30 24 Q30 30 24 30 L-24 30 Q-30 30 -30 24 L-30 -24 Q-30 -30 -24 -30 Z', c || C.cream, 4, L);
  const q = { 1: [[0, 0]], 2: [[-14, -14], [14, 14]], 3: [[-15, -15], [0, 0], [15, 15]], 4: [[-14, -14], [14, 14], [14, -14], [-14, 14]], 5: [[-15, -15], [15, 15], [15, -15], [-15, 15], [0, 0]], 6: [[-14, -16], [14, 16], [14, -16], [-14, 16], [-14, 0], [14, 0]] }[n];
  for (const [a, b] of q) p.dot(a, b, 5.6, n === 1 ? C.red : L);
});
const sheep = '#fbf6ea';
Object.assign(E, {
  // Flasche mit Drehpfeilen
  wop(p, t) {
    for (const a of [0, Math.PI]) p.at(0, 0, 1, a, () => { p.line('M-70 -52 A86 86 0 0 1 34 -78', C.gold, 11); p.form('M58 -66 L24 -98 L22 -58 Z', C.gold, 3.6, L); });
    p.at(0, 0, 1, 0.72, () => {
      p.form('M-22 88 Q-28 88 -28 80 L-28 4 C-28 -22 -12 -24 -11 -44 L-11 -78 L11 -78 L11 -44 C12 -24 28 -22 28 4 L28 80 Q28 88 22 88 Z', '#2f8a4c', 5, L);
      p.form('M-14 -92 L14 -92 L14 -74 L-14 -74 Z', C.gold, 4, L);
      p.form('M-28 16 L28 16 L28 62 L-28 62 Z', C.cream, 4, L);
      p.at(-9, 40, 0.24, 0, () => p.fill(Art.SUIT.H, C.red)); p.at(12, 40, 0.24, 0, () => p.fill(Art.SUIT.H, L));
      p.line('M-19 2 C-19 -14 -8 -20 -5 -34', 'rgba(255,255,255,.6)', 5);
    });
    star(p, -78, 40, 1.1, t.pop); star(p, 80, -30, 0.9, t.pop);
  },
  // Unschuldslamm mit Heiligenschein und Teufelsschwanz
  nie(p, t) {
    p.line('M44 50 C86 56 96 20 74 4', C.red, 8); p.form('M74 4 L58 6 L78 -20 L92 6 Z', C.red, 3.6, L);
    p.both((g, k) => { g.beginPath(); g.ellipse(0, -84, 42, 12, 0, 0, 7); g.lineWidth = 15; g.strokeStyle = k ? '#000' : L; g.stroke(); g.lineWidth = 8.5; g.strokeStyle = k ? '#fff' : C.gold; g.stroke(); });
    p.form('M-52 60 C-86 56 -84 18 -60 14 C-72 -18 -40 -40 -20 -26 C-10 -50 26 -48 30 -24 C58 -34 78 -4 58 16 C80 26 74 62 46 60 C36 84 -36 84 -52 60 Z', sheep, 4.6, L);
    p.mirror(() => p.form('M-30 -6 C-54 -20 -72 -8 -72 4 C-58 14 -40 12 -30 4 Z', '#3d3743', 4, L));
    p.form('M-30 -8 C-30 -34 30 -34 30 -8 L24 34 C20 54 -20 54 -24 34 Z', '#4a4350', 4.4, L);
    p.form('M-34 -16 C-38 -40 -14 -50 0 -42 C16 -52 40 -40 34 -16 C24 -8 16 -18 8 -12 C2 -8 -6 -8 -10 -13 C-18 -18 -26 -8 -34 -16 Z', sheep, 4, L);
    p.mirror(() => { p.form('M-22 2 C-22 -8 -6 -8 -6 2 C-6 10 -22 10 -22 2 Z', '#fff', 2.6, L); }); p.dot(-12, 0, 4, L); p.dot(16, 0, 4, L);
    p.line('M-8 24 L-4 28 L0 24 L4 28 L8 24', '#e98b8b', 3.4); p.line('M-14 36 C-6 42 8 42 16 32', '#fff', 3.4);
  },
  // Zeigefinger
  eher(p, t) {
    p.dot(0, 0, 84, t.b); p.ring(0, 0, 84, L, 4.4); p.ring(0, 0, 68, C.gold, 3);
    for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; p.line(`M${Math.cos(a) * 76} ${Math.sin(a) * 76} L${Math.cos(a) * 94} ${Math.sin(a) * 94}`, C.gold, 5); }
    p.form('M-18 40 L-18 -52 C-18 -72 10 -72 10 -52 L10 -12 C24 -20 34 -14 34 -4 C44 -10 54 -4 54 6 C64 4 70 12 68 22 L60 62 C56 78 46 84 30 84 L2 84 C-16 84 -24 78 -34 64 L-56 34 C-62 22 -50 12 -38 18 Z', C.skin, 5, L);
    p.line('M10 -12 L10 16 M34 -4 L33 20 M54 6 L52 24', L, 4); p.form('M-14 -54 C-13 -66 5 -66 6 -54 L6 -46 C0 -42 -8 -42 -14 -46 Z', '#ffe9d0', 2.6, L);
    p.line('M-26 34 C-18 38 -10 48 -8 58', L, 3.4);
    p.form('M-24 82 L48 82 L52 100 L-28 100 Z', t.a, 4.6, L);
  },
  // Glühende Kartoffel mit Lunte
  kartoffel(p, t) {
    p.form('M-66 30 C-104 -20 -70 -46 -58 -74 C-44 -58 -40 -52 -36 -40 C-30 -76 -8 -92 6 -106 C8 -84 24 -72 30 -48 C38 -56 42 -64 44 -76 C70 -50 100 -14 66 32 Z', '#ff8a2a', 4.4, L);
    p.fill('M-46 22 C-68 -14 -46 -30 -40 -46 C-32 -36 -26 -28 -24 -18 C-20 -44 -6 -58 4 -70 C6 -50 20 -40 22 -20 C30 -26 34 -34 36 -40 C56 -20 66 -2 46 24 Z', '#ffd34d');
    p.form('M-62 34 C-66 -2 -34 -18 -4 -16 C34 -18 68 2 66 38 C64 72 34 88 0 86 C-36 88 -60 70 -62 34 Z', '#b9793a', 5, L);
    p.fill('M-46 22 C-40 2 -20 -6 0 -6 C-18 4 -34 12 -40 34 Z', 'rgba(255,255,255,.28)');
    for (const [x, y, r] of [[-38, 58, 0.4], [44, 14, -0.3], [36, 66, 0.2]]) p.oval(x, y, 7, 3.6, r, '#7d4a1e');
    p.mirror(() => { p.ball(-18, 24, 11, '#fff', 3.4); }); p.dot(-15, 26, 5, L); p.dot(21, 26, 5, L);
    p.line('M-34 8 L-12 14 M34 8 L12 14', L, 4.4); p.form('M-18 48 C-8 40 8 40 18 48 C14 64 -14 64 -18 48 Z', '#5e1414', 3.6, L); p.line('M-10 47 L-8 52 M0 45 L0 51 M10 47 L8 52', '#fff', 3);
    p.oval(-42, 34, 5, 9, 0.3, '#8fd8ff'); p.oval(48, 38, 4.4, 8, -0.3, '#8fd8ff');
  },
  // Fünfziger mit falschem Bart
  fuffziger(p, t) {
    for (const [a, c] of [[-0.24, '#6fae58'], [-0.05, '#c7e3b0']]) p.at(0, 4, 1, a, () => { p.form('M-92 -46 L92 -46 L92 50 L-92 50 Z', c, 4.6, L); });
    p.at(0, 4, 1, -0.05, () => { p.line('M-82 -36 L82 -36 L82 40 L-82 40 Z', '#4c7f3c', 3); for (const [x, y] of [[-66, -16], [66, 34]]) p.text('50', x, y, '800 30px Grenze', '#2f5a26'); });
    p.ball(0, 2, 42, C.gold, 4.6); p.ring(0, 2, 34, L, 2);
    p.text('50', 0, -10, '800 34px Grenze', L);
    p.mirror(() => { p.ball(-15, 6, 11.5, '#fff', 4); p.line('M-26 2 L-40 -4', L, 4); }); p.line('M-4 6 C-2 3 2 3 4 6', L, 4); p.dot(-13, 8, 4, L); p.dot(17, 8, 4, L);
    p.form('M0 22 C-8 14 -20 16 -26 26 C-32 34 -40 32 -42 28 C-40 44 -16 46 0 30 C16 46 40 44 42 28 C40 32 32 34 26 26 C20 16 8 14 0 22 Z', '#5a3320', 3.6, L);
  },
  // Wolf vor dem Mond
  werwolf(p, t) {
    p.ball(0, -6, 84, '#ffe9b0', 4.6); p.oval(-40, -44, 14, 10, 0.3, '#efd08a'); p.oval(48, -30, 9, 7, 0, '#efd08a'); p.oval(58, 24, 12, 9, 0.4, '#efd08a');
    p.form('M-62 98 C-60 60 -52 46 -46 30 L-60 -58 L-28 -28 C-10 -36 10 -36 28 -28 L60 -58 L46 30 C52 46 60 60 62 98 Z', '#4a5170', 5, L);
    p.mirror(() => { p.fill('M-52 -42 L-32 -22 L-42 -4 Z', '#2b3048'); p.form('M-40 8 L-12 16 C-16 26 -32 26 -40 8 Z', '#ffd34d', 3.6, L); p.dot(-23, 17, 3.8, L); p.fill('M-46 30 C-60 40 -58 60 -50 74 L-36 56 Z', '#6b7396'); });
    p.form('M-22 30 C-14 22 14 22 22 30 L16 62 C8 74 -8 74 -16 62 Z', '#8d95b5', 4, L); p.form('M-12 32 C-6 26 6 26 12 32 C8 42 -8 42 -12 32 Z', L, 2.4);
    p.form('M-30 60 C-14 74 14 74 30 60 C26 88 -26 88 -30 60 Z', '#7a1420', 4, L); p.form('M-20 67 L-15 80 L-9 70 Z M20 67 L15 80 L9 70 Z', '#fff', 2.4, L);
    p.line('M-8 -14 L0 -2 L8 -14', '#2b3048', 4);
  },
  // Stein, Schere, Papier
  schnick(p, t) {
    p.at(-34, 34, 1, -0.1, () => { p.form('M-46 8 C-50 -20 -24 -40 4 -36 C32 -40 50 -14 44 14 C42 36 14 44 -8 40 C-32 42 -44 30 -46 8 Z', '#9aa3b2', 5, L); p.line('M-28 -8 C-20 -22 -6 -26 6 -24', 'rgba(255,255,255,.7)', 5); p.line('M10 16 L22 8 L30 16', '#6b7484', 4); });
    p.at(42, 34, 1, 0.16, () => { p.form('M-32 -44 L22 -44 L36 -28 L36 44 L-32 44 Z', C.cream, 5, L); p.form('M22 -44 L22 -28 L36 -28 Z', '#d8c69c', 3.6, L); p.line('M-20 -20 L10 -20 M-20 -4 L24 -4 M-20 12 L24 12 M-20 28 L8 28', '#a9b3c9', 4); });
    p.at(0, -34, 1, 0, () => { p.mirror(() => { p.form('M-3 6 L-30 -58 C-22 -66 -14 -60 -12 -54 L10 2 Z', '#dfe5ee', 4, L); }); p.mirror(() => { p.line('M-9 12 L-22 30', L, 15); p.both((g, k) => { g.beginPath(); g.ellipse(-30, 40, 14, 18, 0.6, 0, 7); g.lineWidth = 15; g.strokeStyle = k ? '#000' : L; g.stroke(); g.lineWidth = 8; g.strokeStyle = k ? '#000' : C.red; g.stroke(); }); }); p.ball(0, 6, 7, C.gold, 3.4); });
  },
  // Pantomime mit Baskenmütze
  scharade(p, t) {
    p.form('M-58 100 L-50 66 L50 66 L58 100 Z', C.cream, 4.6, L); for (const y of [74, 86, 98]) p.line(`M-54 ${y} L54 ${y}`, L, 5);
    p.form('M-52 -6 C-54 -56 54 -56 52 -6 C52 42 26 66 0 66 C-26 66 -52 42 -52 -6 Z', '#fff', 4.8, L);
    p.form('M-62 -28 C-74 -68 -10 -92 40 -78 C82 -66 82 -36 60 -28 C30 -44 -30 -44 -62 -28 Z', C.red, 4.8, L); p.line('M12 -80 L18 -96', L, 6);
    p.mirror(() => { p.line('M-22 -14 L-22 24', L, 4); p.form('M-34 4 C-30 -8 -14 -8 -10 4 C-14 14 -30 14 -34 4 Z', '#fff', 3.6, L); p.dot(-22, 4, 5, L); p.line('M-34 -20 C-28 -28 -18 -28 -12 -22', L, 4); p.oval(-36, 24, 8, 6, 0, '#f3a6a0'); });
    p.form('M-20 36 C-10 28 10 28 20 36 C14 52 -14 52 -20 36 Z', C.red, 3.6, L); p.line('M-18 37 C-6 42 6 42 18 37', L, 3);
    p.mirror(() => { p.form('M-96 30 C-100 10 -88 6 -84 16 L-80 -6 C-78 -14 -68 -12 -69 -3 L-70 14 C-60 10 -58 20 -62 30 L-68 54 L-90 54 Z', '#fff', 4, L); });
  },
  // Stift und Kritzelschwein
  malen(p, t) {
    p.form('M-80 -70 L64 -82 L78 66 L-68 80 Z', '#fffdf4', 4.8, L);
    p.line('M-48 26 C-60 -4 -34 -30 0 -28 C36 -28 52 0 40 24 C30 48 -32 52 -48 26 Z M-34 40 L-38 58 M-18 46 L-20 62 M14 46 L18 62 M30 38 L38 54 M-48 6 C-66 4 -66 24 -50 22 M-34 -20 L-40 -40 L-20 -28', '#d3497a', 6);
    p.dot(-32, 2, 4, L); p.line('M42 6 C54 -2 58 10 50 12 C44 12 46 2 58 4', '#d3497a', 5);
    p.at(40, -30, 1, 0.68, () => { p.form('M-11 -76 L11 -76 L11 40 L0 64 L-11 40 Z', C.gold, 4.4, L); p.form('M-11 40 L11 40 L0 64 Z', C.skin, 3.6, L); p.fill('M-4 55 L4 55 L0 64 Z', L); p.form('M-11 -76 L11 -76 L11 -60 L-11 -60 Z', C.red, 3.8, L); p.line('M-3.5 -58 L-3.5 40 M3.5 -58 L3.5 40', 'rgba(0,0,0,.22)', 2.4); });
  },
  // Dosentelefon
  post(p, t) {
    p.line('M-34 -20 C-10 40 10 -50 34 12', L, 10); p.line('M-34 -20 C-10 40 10 -50 34 12', C.cream, 5);
    const can = (x, y, r, c) => p.at(x, y, 1, r, () => { p.form('M-32 -34 L32 -34 L32 34 C32 46 -32 46 -32 34 Z', c, 5, L); p.fill('M-32 -14 L32 -14 L32 20 C20 26 -20 26 -32 20 Z', C.cream); p.line('M-32 -14 L32 -14 M-32 20 C-20 26 20 26 32 20', L, 3); p.both((g, k) => { g.beginPath(); g.ellipse(0, -34, 32, 11, 0, 0, 7); g.fillStyle = k ? '#000' : '#5b6272'; g.fill(); g.strokeStyle = k ? '#000' : L; g.lineWidth = 5; g.stroke(); }); p.at(0, 3, 0.26, 0, () => p.fill(Art.SUIT.H, c)); });
    can(-54, 22, 0.5, C.red); can(54, -22, -2.5, '#2566b8');
    p.at(-10, -72, 1, -0.1, () => { p.form('M-34 -16 L34 -16 L34 18 L6 18 L-8 34 L-8 18 L-34 18 Z', C.cream, 4.4, L); p.text('…?', 0, 9, '800 30px Grenze', L); });
    star(p, 72, 68, 1.2, t.pop); star(p, -84, -44, 0.9, t.pop);
  },
  // Glühbirne mit Fragezeichen
  quiz(p, t) {
    for (let k = 0; k < 9; k++) { const a = -Math.PI + k / 8 * Math.PI, c = Math.cos(a), s = Math.sin(a); p.line(`M${c * 74} ${s * 74 - 14} L${c * 96} ${s * 96 - 14}`, C.gold, 7); }
    p.form('M-26 52 C-28 32 -58 22 -58 -18 C-58 -52 -32 -76 0 -76 C32 -76 58 -52 58 -18 C58 22 28 32 26 52 Z', '#ffe27a', 5, L);
    p.fill('M-44 -20 C-44 -44 -26 -60 -6 -62 C-24 -52 -32 -38 -32 -16 Z', 'rgba(255,255,255,.7)');
    p.text('?', 0, 20, '800 92px "Grenze Gotisch"', L);
    p.form('M-26 52 L26 52 L24 74 L-24 74 Z', '#c3c9d6', 4.6, L); p.line('M-26 60 L26 64 M-25 68 L25 72', L, 3); p.form('M-16 74 L16 74 L10 90 L-10 90 Z', '#6b7484', 4, L);
  },
  // Daumen am Zollstock
  schaetzen(p, t) {
    p.at(46, 0, 1, 0.14, () => { p.form('M-20 -94 L20 -94 L20 94 L-20 94 Z', '#ffd34d', 4.8, L); for (let k = 0; k < 13; k++) p.line(`M-20 ${-84 + k * 14} L${k % 3 ? -8 : 2} ${-84 + k * 14}`, L, k % 3 ? 3 : 4.4); });
    p.form('M-30 -4 C-34 -40 -30 -74 -14 -78 C4 -80 8 -60 6 -40 L4 -12 L26 -10 C40 -8 40 10 30 12 C40 18 38 32 28 34 C34 42 32 54 22 55 C26 66 20 76 6 76 L-28 76 C-46 76 -56 60 -56 34 C-56 12 -46 0 -30 -4 Z', C.skin, 5, L);
    p.line('M30 12 L10 12 M28 34 L10 34 M22 55 L8 55', L, 4); p.form('M-18 -62 C-16 -74 -2 -74 0 -62 L-1 -50 C-6 -46 -14 -46 -18 -50 Z', '#ffe9d0', 2.8, L);
    p.form('M-82 28 L-54 22 L-50 82 L-78 86 Z', t.a, 4.6, L);
  },
  // Globus mit Fähnchen
  slf(p, t) {
    p.line('M-54 62 C-20 92 60 84 84 26', C.gold, 9); p.form('M-24 82 L36 82 L46 98 L-34 98 Z', '#7a4a22', 4.6, L); p.line('M6 76 L6 84', L, 9);
    p.ball(0, 0, 66, '#3aa3e0', 5);
    const disc = new Path2D(); disc.arc(0, 0, 63.5, 0, 7);
    p.clip(disc, () => { p.form('M-70 -34 C-44 -60 -14 -54 -10 -34 C-8 -18 -30 -14 -28 4 C-26 22 -44 34 -60 24 Z', '#7ccf5a', 4, L); p.form('M12 -66 C40 -60 70 -40 66 -10 C56 -4 44 -18 30 -10 C14 -4 6 -20 14 -34 Z', '#7ccf5a', 4, L); p.form('M4 22 C20 10 44 16 48 34 C44 54 24 66 10 60 C-2 52 -6 34 4 22 Z', '#7ccf5a', 4, L); p.line('M20 28 C28 38 18 44 28 56', '#3aa3e0', 5); p.fill('M-60 -20 C-50 -52 -20 -64 0 -64 C-30 -52 -46 -34 -48 0 Z', 'rgba(255,255,255,.3)'); });
    p.line('M34 -34 L46 -96', L, 5.4); p.form('M46 -98 L88 -86 L42 -70 Z', C.red, 4, L);
  },
  // Buch mit langer Nase
  lexikon(p, t) {
    p.at(0, 6, 1, -0.08, () => {
      p.form('M-74 -66 C-74 -78 -66 -82 -56 -82 L62 -82 L62 74 L-56 74 C-68 74 -74 68 -74 58 Z', '#3a6fb8', 5, L);
      p.form('M-58 74 C-70 74 -72 56 -58 56 L62 56 L62 74 Z', '#fffdf4', 4, L); p.line('M-50 65 L60 65', '#c9b88c', 3);
      p.line('M-56 -82 L-56 56', L, 3.4); p.line('M-46 -72 L52 -72 L52 46 L-46 46 Z', C.gold, 3.6);
      p.mirror(() => { p.ball(-20, -22, 14, '#fff', 4); }); p.dot(-15, -20, 5.4, L); p.dot(25, -20, 5.4, L); p.line('M-36 -44 L-10 -40 M10 -46 L34 -50', L, 5);
      p.form('M0 -8 C22 -14 62 -10 98 4 C104 10 98 18 90 16 C58 14 22 16 2 14 C-10 10 -10 -4 0 -8 Z', C.skin, 4.6, L); p.oval(90, 9, 8, 5, 0.2, C.blush);
      p.line('M-22 28 C-8 38 14 36 24 26', L, 5);
    });
    p.at(74, -62, 1, 0.1, () => { p.form('M-26 -18 L26 -18 L26 14 L2 14 L-12 28 L-12 14 L-26 14 Z', C.cream, 4, L); p.text('§', 0, 9, '800 28px Grenze', L); });
  },
  // Zwei Köpfe, ein Gedanke
  gedanke(p, t) {
    p.form('M-52 -34 C-70 -36 -70 -64 -48 -66 C-44 -88 -12 -94 0 -78 C14 -94 46 -86 48 -66 C70 -64 70 -36 52 -34 Z', C.cream, 4.6, L); p.ball(-46, -16, 8, C.cream, 4); p.ball(46, -16, 8, C.cream, 4);
    p.at(0, -58, 0.5, 0, () => p.fill(Art.SUIT.H, C.red));
    const head = (x, c, f) => p.at(x, 44, 1, 0, () => p.at(0, 0, 1, 0, () => { p.form('M-34 56 C-34 40 34 40 34 56 Z', f, 4.6, L); p.ball(0, 8, 36, c, 4.8); p.dot(-12, 4, 4.6, L); p.dot(12, 4, 4.6, L); p.line('M-14 20 C-6 30 6 30 14 20', L, 4.4); }));
    head(-46, C.skin, C.red); head(46, '#c98f5f', '#2566b8');
    p.form('M-82 40 C-84 8 -62 -2 -44 2 C-26 -2 -12 10 -12 34 C-22 26 -30 22 -36 24 C-52 28 -70 26 -82 40 Z', '#7a3d16', 4, L); p.form('M12 34 C8 10 28 -2 46 2 C64 -4 84 10 82 36 C74 24 62 22 54 26 C40 20 22 24 12 34 Z', L, 4, L);
  },
  // Wegweiser
  entweder(p, t) {
    p.form('M-9 -88 L9 -88 L9 96 L-9 96 Z', '#7a4a22', 4.8, L);
    p.at(0, -46, 1, -0.05, () => { p.form('M-62 -26 L52 -26 L88 0 L52 26 L-62 26 Z', C.red, 5, L); p.text('A', -8, 17, '800 50px Grenze', '#fff'); });
    p.at(0, 22, 1, 0.05, () => { p.form('M62 -26 L-52 -26 L-88 0 L-52 26 L62 26 Z', '#2566b8', 5, L); p.text('B', 8, 17, '800 50px Grenze', '#fff'); });
    p.form('M-44 96 C-40 80 40 80 44 96 Z', '#4f8a3a', 4.6, L); p.ball(0, -92, 10, C.gold, 4);
  },
  // Lederbecher mit 21
  maexchen(p, t) {
    p.at(-18, -26, 1, -0.42, () => { p.form('M-42 -54 L42 -54 L54 44 C40 58 -40 58 -54 44 Z', '#8a4a20', 5.2, L); p.form('M-54 40 C-36 28 36 28 54 40 C40 60 -40 60 -54 40 Z', '#3a1a08', 4.6, L); p.line('M-45 -30 C-20 -22 20 -22 45 -30 M-51 20 C-26 28 26 28 51 20', C.gold, 4); p.fill('M-34 -44 L-22 -46 L-30 24 L-42 20 Z', 'rgba(255,255,255,.2)'); });
    die(p, -26, 62, 0.92, -0.22, 2); die(p, 46, 48, 1.0, 0.26, 1);
    star(p, 72, -34, 1.3, t.pop); star(p, 48, -74, 0.9, t.pop);
  },
  // Sechs Würfel
  zehntausend(p, t) {
    die(p, -52, -44, 0.92, -0.2, 1); die(p, 12, -58, 0.92, 0.1, 5); die(p, 62, -10, 0.9, 0.35, 1, '#ff8a78'); die(p, -66, 24, 0.9, 0.12, 5); die(p, -2, 10, 1.0, -0.1, 1);
    p.at(8, 66, 1, -0.05, () => { p.form('M-92 -22 L92 -22 L82 0 L92 22 L-92 22 L-82 0 Z', C.gold, 4.6, L); p.text('10.000', 0, 15, '800 44px Grenze', L); });
  },
  // Becher, unter dem es hervorlugt
  dudo(p, t) {
    die(p, -66, 62, 0.72, -0.2, 3); die(p, 70, 58, 0.72, 0.3, 5); die(p, 22, 78, 0.62, 0.1, 1);
    p.at(0, -4, 1, 0.06, () => {
      p.form('M-42 -72 C-20 -82 20 -82 42 -72 L58 46 C30 60 -30 60 -58 46 Z', '#8c2620', 5.2, L); p.line('M-45 -48 C-20 -40 20 -40 45 -48 M-56 32 C-28 42 28 42 56 32', C.gold, 4.6); p.fill('M-34 -64 L-22 -68 L-34 36 L-46 32 Z', 'rgba(255,255,255,.2)');
      p.form('M-34 -10 C-24 -24 24 -24 34 -10 C24 10 -24 10 -34 -10 Z', '#1a0806', 4, L); p.mirror(() => { p.ball(-14, -9, 8, '#ffe27a', 2.6); }); p.dot(-12, -8, 3.6, L); p.dot(16, -8, 3.6, L);
    });
  },
  // Stoppuhr mit Muskeln
  sport(p, t) {
    p.mirror(() => { p.form('M-52 14 C-84 24 -100 2 -96 -24 C-94 -38 -76 -40 -76 -28 C-88 -36 -96 -54 -82 -60 C-68 -64 -62 -52 -64 -36 C-66 -22 -66 -16 -50 -12 Z', C.skin, 4.6, L); });
    p.form('M-12 -84 L12 -84 L12 -64 L-12 -64 Z', '#c3c9d6', 4.6, L); p.form('M-22 -98 L22 -98 L22 -82 L-22 -82 Z', C.red, 4.6, L);
    p.ball(0, 10, 62, C.gold, 5.2); p.ball(0, 10, 47, '#fffdf4', 4);
    for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; p.line(`M${Math.cos(a) * 40} ${Math.sin(a) * 40 + 10} L${Math.cos(a) * 45} ${Math.sin(a) * 45 + 10}`, L, 3.4); }
    p.mirror(() => { p.dot(-15, 2, 5, L); p.line('M-26 -10 L-8 -6', L, 4.4); }); p.form('M-20 22 C-8 30 8 30 20 22 C16 42 -16 42 -20 22 Z', '#7a1420', 3.6, L);
    p.line('M0 10 L22 -18', C.red, 5); p.dot(0, 10, 4.4, L);
    p.mirror(() => p.line('M-24 70 L-34 94 L-46 94', L, 7));
  },
  // Omnibus von vorn
  // Zwei ehrliche Karten und eine mit Maske
  wahr(p, t) {
    for (const [x, y, r, c, k] of [[-40, 14, -0.24, C.cream, 1], [40, 14, 0.24, C.cream, 1], [0, -8, 0, '#ff8a6b', 0]]) p.at(x, y, 1, r, () => {
      p.form('M-36 -62 L36 -62 Q42 -62 42 -56 L42 56 Q42 62 36 62 L-36 62 Q-42 62 -42 56 L-42 -56 Q-42 -62 -36 -62 Z', c, 5, L);
      if (k) { p.line('M-14 -34 L-3 -22 L18 -48', '#2f8f4e', 9); p.line('M-22 6 L22 6 M-22 24 L22 24 M-22 42 L6 42', '#b9ae9a', 5); }
    });
    p.form('M-34 -26 C-34 -46 34 -46 34 -26 C34 -6 14 0 6 -12 L-6 -12 C-14 0 -34 -6 -34 -26 Z', L, 3, L); p.mirror(() => p.oval(-17, -23, 9, 7, 0.1, '#fff')); p.dot(-14, -22, 4, L); p.dot(20, -22, 4, L);
    p.form('M-7 0 L44 14 L-3 18 Z', '#ffd3b0', 4, L); p.line('M-16 36 C-6 46 8 46 18 34', L, 5);
    star(p, 66, -60, 1.2, t.pop); star(p, -70, -54, 0.9, t.pop);
  },
  // Kopf mit Klebezettel
  werbin(p, t) {
    p.form('M-58 96 C-54 62 -30 54 0 54 C30 54 54 62 58 96 Z', '#d3372a', 5, L);
    p.form('M-46 -8 C-46 -56 -26 -74 0 -74 C26 -74 46 -56 46 -8 C46 36 26 62 0 62 C-26 62 -46 36 -46 -8 Z', C.skin, 5, L);
    p.mirror(() => p.form('M-46 -6 C-62 -14 -64 20 -46 18 Z', C.skin, 4.4, L));
    p.form('M-50 -30 C-60 -84 -14 -98 4 -88 C36 -100 60 -66 50 -30 C42 -48 34 -58 26 -60 L-26 -60 C-36 -56 -44 -46 -50 -30 Z', '#6b3d20', 4.6, L);
    p.mirror(() => { p.ball(-18, 12, 10, '#fff', 3.6); }); p.dot(-15, 7, 4.6, L); p.dot(21, 7, 4.6, L);
    p.line('M0 16 C8 24 6 30 -2 30', L, 4.4); p.line('M-16 44 C-6 50 8 50 16 42', L, 5);
    p.at(0, -34, 1, -0.07, () => { p.form('M-34 -30 L34 -30 L34 20 L18 32 L-34 32 Z', '#ffe14d', 5, L); p.fill('M34 20 L18 20 L18 32 Z', '#d9b01f'); p.line('M34 20 L18 20 L18 32', L, 3.4); p.text('?', -4, 21, '800 58px Grenze', L); });
    star(p, 78, -52, 1.2, t.pop); star(p, -80, -30, 0.9, t.pop);
  },
  // Hocker und Noten
  stuhl(p, t) {
    p.line('M-30 14 L-50 92 M30 14 L50 92', L, 17); p.line('M-30 14 L-50 92 M30 14 L50 92', '#a5672c', 9);
    p.line('M-42 60 L42 60', L, 14); p.line('M-42 60 L42 60', '#a5672c', 7); p.line('M0 18 L0 94', L, 17); p.line('M0 18 L0 94', '#8a5422', 9);
    p.form('M-62 2 C-62 -18 62 -18 62 2 L62 14 C62 34 -62 34 -62 14 Z', '#8c2f26', 5, L); p.form('M-62 2 C-62 -18 62 -18 62 2 C62 22 -62 22 -62 2 Z', '#d3372a', 4.6, L); p.line('M-44 -2 C-30 -8 -14 -10 4 -10', 'rgba(255,255,255,.55)', 5);
    p.at(-34, -62, 1, -0.12, () => { p.line('M12 -30 L12 18', L, 9); p.form('M12 -32 C30 -26 40 -14 34 6 C32 -8 24 -14 12 -14 Z', C.gold, 4, L); p.oval(1, 20, 15, 11, -0.3, L); p.oval(1, 20, 10, 6.5, -0.3, C.gold); });
    p.at(42, -58, 0.86, 0.14, () => { p.line('M-14 -26 L-14 20 M26 -32 L26 14', L, 9); p.form('M-18 -28 L30 -36 L30 -22 L-18 -14 Z', t.pop, 4, L); p.oval(-24, 22, 14, 10, -0.3, L); p.oval(16, 16, 14, 10, -0.3, L); p.oval(-24, 22, 9, 6, -0.3, t.pop); p.oval(16, 16, 9, 6, -0.3, t.pop); });
    for (const a of [0.2, 3.35]) p.at(0, 18, 1, a, () => { p.line('M80 -14 A84 84 0 0 1 58 44', C.gold, 8); });
  },
  busfahrer(p, t) {
    p.mirror(() => p.form('M-54 60 L-34 60 L-34 90 L-54 90 Z', L, 3, L));
    p.form('M-68 -54 C-66 -80 -40 -84 0 -84 C40 -84 66 -80 68 -54 L72 68 L-72 68 Z', '#ffd34d', 5.2, L);
    p.form('M-46 -76 L46 -76 L46 -56 L-46 -56 Z', L, 3, L); p.text('ENDSTATION', 0, -60.5, '700 14.5px "Barlow SC"', '#ffb52e');
    p.form('M-56 -46 L56 -46 L58 10 L-58 10 Z', '#9fd8f0', 4.6, L); p.fill('M-48 -40 L-14 -40 L-34 4 L-52 4 Z', 'rgba(255,255,255,.5)');
    p.ball(14, -14, 16, C.skin, 4); p.form('M-4 -22 C0 -36 28 -36 32 -22 Z', '#26406e', 3.8, L); p.line('M-8 -21 L36 -21', L, 5); p.dot(9, -13, 2.6, L); p.dot(20, -13, 2.6, L); p.line('M8 -5 C12 -8 18 -8 21 -5', L, 3); p.both((g, k) => { g.beginPath(); g.ellipse(14, 9, 22, 7, 0, Math.PI, 0); g.lineWidth = 5; g.strokeStyle = k ? '#000' : L; g.stroke(); });
    p.form('M-72 26 L72 26 L72 40 L-72 40 Z', C.red, 4, L); p.mirror(() => { p.ball(-50, 54, 9, '#fff', 4); }); p.form('M-26 48 L26 48 L26 62 L-26 62 Z', '#3a3f52', 3.6, L);
  },
  huetchen(p, t) {
    const b = (x, y, s, r, f) => p.at(x, y, s, r, () => { p.form('M-30 -52 L30 -52 L44 44 C30 56 -30 56 -44 44 Z', f, 5.2, L); p.line('M-33 -32 C-14 -25 14 -25 33 -32 M-42 26 C-20 34 20 34 42 26', C.gold, 4.4); p.fill('M-24 -46 L-13 -48 L-22 34 L-35 31 Z', 'rgba(255,255,255,.24)'); });
    b(-62, 34, 0.84, 0, '#8a4a20'); b(62, 34, 0.84, 0, '#8a4a20');
    p.ball(0, 62, 19, '#e0332a', 4.6);
    b(8, -30, 0.94, 0.34, '#a5562a');
    p.line('M-70 -40 A78 60 0 0 1 -34 -74', t.pop, 8); p.form('M-40 -88 L-14 -78 L-34 -58 Z', t.pop, 3.6, L);
  },
  topf(p, t) {
    p.form('M-74 -4 C-94 -8 -94 22 -72 20 M74 -4 C94 -8 94 22 72 20', 'rgba(0,0,0,0)', 9, L);
    p.form('M-66 -14 L66 -14 L60 60 C58 78 -58 78 -60 60 Z', '#d9703a', 5.4, L); p.fill('M-54 -6 L-36 -6 L-38 64 L-50 58 Z', 'rgba(255,255,255,.35)');
    p.form('M-72 -14 C-66 -46 66 -46 72 -14 Z', '#ef8a4c', 5.2, L); p.ball(0, -46, 11, C.gold, 4.4); p.line('M-46 -26 C-28 -34 -10 -37 6 -37', 'rgba(255,255,255,.6)', 5);
    p.at(52, -48, 1, 0.72, () => { p.form('M-7 -8 L7 -8 L6 -66 C6 -74 -6 -74 -6 -66 Z', '#b9793c', 4.6, L); p.form('M0 -14 C20 -12 24 14 14 30 C8 40 -8 40 -14 30 C-24 14 -20 -12 0 -14 Z', '#cf9150', 4.8, L); });
    for (const [x, y, r] of [[-78, -44, 0.5], [-88, -66, 0.2]]) p.at(x, y, 1, r, () => p.line('M0 0 C8 -10 -8 -18 0 -28', t.pop, 7));
  },
  schiffe(p, t) {
    p.form('M-20 -30 L-6 -30 L-6 -62 L10 -62 L10 -30 L30 -30 L30 -6 L-34 -6 L-34 -18 L-20 -18 Z', '#dfe6ee', 4.8, L);
    p.form('M-6 -62 L10 -62 L10 -50 L-6 -50 Z', '#d3372a', 4, L); p.line('M30 -22 L62 -34', L, 11); p.line('M30 -22 L60 -33', '#8b93a5', 5); for (const x of [-22, -4, 14]) p.dot(x, -18, 4.4, '#5fb8e8');
    p.form('M-88 -8 L86 -8 L66 38 L-66 38 Z', '#5c6b80', 5.4, L); p.fill('M-80 -2 L78 -2 L74 8 L-76 8 Z', 'rgba(255,255,255,.28)'); p.fill('M-70 26 L70 26 L66 38 L-66 38 Z', '#d3372a');
    for (const [x, y] of [[74, -58], [88, -40]]) p.at(x, y, 1, 0.4, () => { p.line('M-9 0 L9 0 M0 -9 L0 9', t.pop, 6); });
    p.form('M-104 40 C-88 24 -72 24 -56 38 S-24 52 -8 38 40 24 56 38 88 52 104 38 L104 84 L-104 84 Z', '#2f8fd0', 4.8, L); p.line('M-88 60 C-74 50 -62 50 -48 60 M-20 62 C-6 52 6 52 20 62 M46 60 C60 50 72 50 86 60', 'rgba(255,255,255,.7)', 4.4);
  },
  stiche(p, t) {
    for (const [a, s, c] of [[-0.42, 'D', C.red], [0, 'S', L], [0.42, 'H', C.red]]) p.at(0, 70, 1, a, () => { p.form('M-34 -148 Q-34 -156 -26 -156 L26 -156 Q34 -156 34 -148 L34 -52 Q34 -44 26 -44 L-26 -44 Q-34 -44 -34 -52 Z', C.cream, 4.6, L); p.at(0, -104, 0.5, 0, () => p.fill(Art.SUIT[s], c)); });
    p.form('M-54 40 C-20 24 20 24 54 40 L46 84 C16 96 -16 96 -46 84 Z', C.gold, 5, L); p.text('3!', 0, 76, '800 46px Grenze', L);
  },
  tau(p, t) {
    p.line('M-104 26 C-60 10 60 10 104 26', L, 24); p.line('M-104 26 C-60 10 60 10 104 26', '#d9b071', 15);
    p.line('M-88 28 L-80 16 M-70 25 L-62 12 M-50 21 L-43 9 M46 9 L53 21 M65 12 L73 25 M83 16 L91 28', '#8a5f2c', 4.4);
    const faust = (x, r, c) => p.at(x, 16, 1, r, () => { p.form('M-28 -20 Q-28 -30 -18 -30 L16 -30 Q28 -30 28 -18 L28 18 Q28 30 16 30 L-16 30 Q-28 30 -28 18 Z', '#f3c79b', 5, L); p.line('M-28 -9 L10 -9 M-28 8 L10 8', L, 3.6); p.form('M26 -26 L52 -30 L52 32 L26 26 Z', c, 5, L); });
    p.at(0, 0, 1, 0, () => { faust(48, 0.06, '#2b6fd6'); }); p.at(0, 0, 1, 0, () => { p.at(-48, 16, 1, Math.PI - 0.06, () => { p.form('M-28 -20 Q-28 -30 -18 -30 L16 -30 Q28 -30 28 -18 L28 18 Q28 30 16 30 L-16 30 Q-28 30 -28 18 Z', '#f3c79b', 5, L); p.line('M-28 -9 L10 -9 M-28 8 L10 8', L, 3.6); p.form('M26 -26 L52 -30 L52 32 L26 26 Z', C.red, 5, L); }); });
    p.form('M-4 14 L-4 -66 L44 -50 L-4 -34', t.pop, 4.8, L); p.line('M-4 14 L-4 -68', L, 6);
  },
  kessel(p, t) {
    p.line('M-34 -34 C-40 -96 40 -96 34 -34', L, 15); p.line('M-34 -34 C-40 -96 40 -96 34 -34', C.gold, 7);
    p.form('M44 2 C62 4 66 -28 86 -34 L94 -20 C84 -12 78 30 50 36 Z', '#d3372a', 5, L);
    p.form('M-40 -28 L40 -28 C66 -8 66 50 44 64 L-44 64 C-66 50 -66 -8 -40 -28 Z', '#e0483a', 5.4, L); p.fill('M-46 -4 C-54 14 -52 38 -42 50 C-46 30 -44 8 -34 -12 Z', 'rgba(255,255,255,.45)');
    p.form('M-34 -28 C-28 -46 28 -46 34 -28 Z', '#ef6a55', 4.8, L); p.ball(0, -48, 8, C.gold, 4);
    p.text('2×', 2, 40, '800 46px Grenze', C.cream);
    for (const [x, y, r] of [[92, -46, 0.2], [104, -70, -0.1]]) p.at(x, y, 1, r, () => p.line('M0 0 C8 -10 -8 -18 0 -28', t.pop, 7));
  },
  galgen(p, t) {
    p.form('M-60 60 L60 60 L52 72 L-52 72 Z', '#a5672c', 4.6, L); p.line('M-44 72 L-52 98 M44 72 L52 98', '#7a4a22', 9); p.line('M-44 72 L-52 98 M44 72 L52 98', L, 2);
    p.form('M-36 60 L-40 -6 L40 -6 L36 60 Z', '#b9793a', 4.6, L); p.line('M-20 -6 L-18 60 M20 -6 L18 60', L, 3.4);
    p.at(-46, 84, 1, 0.5, () => { p.form('M-30 -9 L44 -9 L44 9 L-30 5 Z', '#dfe5ee', 3.6, L); });
    p.at(0, -46, 1, 0, () => { const s = ['?', 'A', '_']; s.forEach((c, k) => p.at((k - 1) * 48, 0, 1, (k - 1) * 0.1, () => { p.form('M-20 -26 L20 -26 L20 26 L-20 26 Z', C.cream, 4.4, L); p.text(c, 0, 13, '800 38px Grenze', k ? L : C.red); })); });
  },
  werwars(p, t) {
    p.at(-14, 0, 1, -0.1, () => { p.form('M-56 -78 L44 -78 L58 -62 L58 78 L-56 78 Z', C.cream, 5, L); p.line('M-38 -48 L36 -48 M-38 -24 L40 -24 M-38 0 L20 0', '#b9a98a', 6); p.text('?', 6, 66, '800 62px Grenze', C.red); });
    p.at(36, 26, 1, 0.5, () => { p.form('M-9 34 L9 34 L12 86 L-12 86 Z', C.gold, 4.6, L); p.ball(0, 0, 38, '#bfe6ff', 5.4); p.ball(-13, -4, 7, L, 1); p.ball(13, -4, 7, L, 1); p.dot(-15, -7, 2.4, '#fff'); p.dot(11, -7, 2.4, '#fff'); p.line('M-14 17 C-6 9 6 9 14 17', L, 4); });
  },
  paare(p, t) {
    const karte = (x, r) => p.at(x, 0, 1, r, () => { p.form('M-40 -62 Q-40 -70 -32 -70 L32 -70 Q40 -70 40 -62 L40 62 Q40 70 32 70 L-32 70 Q-40 70 -40 62 Z', C.cream, 5, L); p.form('M-30 -58 L30 -58 L30 58 L-30 58 Z', t.back, 2.6, L); p.at(0, 4, 0.62, 0, () => p.form(Art.SUIT.H, C.gold, 5, L)); });
    karte(-32, -0.2); karte(32, 0.18);
  },
  koffer(p, t) {
    p.form('M-22 -52 L-22 -72 Q-22 -80 -14 -80 L14 -80 Q22 -80 22 -72 L22 -52 L12 -52 L12 -70 L-12 -70 L-12 -52 Z', '#3a3f52', 4, L);
    p.form('M-80 -40 Q-80 -54 -66 -54 L66 -54 Q80 -54 80 -40 L80 58 Q80 72 66 72 L-66 72 Q-80 72 -80 58 Z', '#b5622e', 5.4, L); p.fill('M-74 -36 Q-74 -48 -62 -48 L62 -48 Q74 -48 74 -36 L74 -20 L-74 -20 Z', 'rgba(255,220,170,.28)');
    p.line('M-80 0 L80 0', L, 4.4); for (const x of [-44, 44]) { p.form(`M${x - 8} -54 L${x + 8} -54 L${x + 8} 72 L${x - 8} 72 Z`, C.gold, 4, L); p.form(`M${x - 12} -8 L${x + 12} -8 L${x + 12} 12 L${x - 12} 12 Z`, '#fff1c4', 4, L); }
    p.at(4, 38, 1, -0.25, () => { p.form('M-22 -13 L22 -13 L22 13 L-22 13 Z', '#7fe0d0', 3.6, L); }); p.at(-64, -26, 1, 0.3, () => p.ball(0, 0, 12, C.red, 3.6));
    p.form('M66 -54 C92 -78 98 -62 88 -44 L80 -34 Z', '#e8e2f5', 4, L);
  },
  bingo(p, t) {
    p.at(-14, 8, 1, -0.1, () => { p.form('M-62 -62 L62 -62 L62 70 L-62 70 Z', C.cream, 5, L); p.form('M-62 -62 L62 -62 L62 -34 L-62 -34 Z', C.red, 4, L); p.text('BINGO', 0, -40, '800 27px Grenze', '#fff'); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const x = -40 + c * 40, y = -14 + r * 33; p.line(`M${x - 18} ${y - 14} L${x + 18} ${y - 14} L${x + 18} ${y + 15} L${x - 18} ${y + 15} Z`, L, 2.4); if (r === c) p.dot(x, y, 12, '#5ac8ff'); p.text(['7', '21', '34', '12', '45', '60', '3', '28', '75'][r * 3 + c], x, y + 8, '800 21px Grenze', L); } });
    p.ball(66, -50, 27, C.gold, 4.8); p.ball(66, -50, 16, '#fff', 3); p.text('9', 66, -42, '800 24px Grenze', L); p.ball(72, 56, 22, '#2566b8', 4.6); p.ball(72, 56, 13, '#fff', 3); p.text('4', 72, 63, '800 20px Grenze', L);
  },
  kaestchen(p, t) {
    p.form('M-78 -78 L78 -78 L78 78 L-78 78 Z', '#fffdf4', 5, L);
    p.fill('M-52 -52 L0 -52 L0 0 L-52 0 Z', '#ffc9b5'); p.fill('M0 0 L52 0 L52 52 L0 52 Z', '#b5dcff');
    p.line('M-52 -52 L0 -52 L0 0 L-52 0 Z M0 -52 L52 -52', C.red, 7); p.line('M0 0 L52 0 L52 52 L0 52 Z M-52 0 L-52 52', '#2566b8', 7);
    for (const x of [-52, 0, 52]) for (const y of [-52, 0, 52]) p.dot(x, y, 7, L);
    p.text('A', -26, -12, '800 40px Grenze', C.red); p.text('B', 26, 40, '800 40px Grenze', '#2566b8');
  },
});
})(globalThis.HZ);
