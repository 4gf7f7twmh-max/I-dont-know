(function (HZ) {
'use strict';

// Die Bildgeschichten zu „So geht's“. Je Bild: Überschrift, Text des Wirts, Darsteller auf der Fläche 340 x 214.
const F = HZ.Guide.of, Art = HZ.Art, S = HZ.Guide.S, Ink = HZ.Ink;
const K = '#101833', LN = `stroke="${K}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const COL = ['#16182a', '#e0332a', '#f5862b', '#f2bd14', '#35a24a', '#2b6fd6', '#8240b8', '#7b4a24', '#ef7fb0', '#8b93a5'];
// ---------- Requisiten ----------
const suit = { S: 'M20 4C26 13 36 18 36 26C36 32 28 35 23 30C23 34 25 36 27 38H13C15 36 17 34 17 30C12 35 4 32 4 26C4 18 14 13 20 4Z', H: 'M20 37C-2 21 3 5 12 5C17 5 20 9 20 12C20 9 23 5 28 5C37 5 42 21 20 37Z', D: 'M20 3L35 20L20 37L5 20Z', C: 'M20 4A8 8 0 0127 16A8 8 0 1123 29C23 33 25 36 27 38H13C15 36 17 33 17 29A8 8 0 1113 16A8 8 0 0120 4Z' };
const farb = (s, x, y, w) => S.svg(`<svg viewBox="0 0 40 40"><rect x="-4" y="-4" width="48" height="48" rx="9" fill="#fffaf0" ${LN}/><path d="${suit[s]}" fill="${s === 'H' || s === 'D' ? '#d3372a' : K}"/></svg>`, x, y, w || 32);
const herz = (x, y, w, c) => S.svg(`<svg viewBox="-50 -50 100 100"><path d="M0 40C-60 0-46-42-20-40-8-39 0-28 0-20 0-28 8-39 20-40 46-42 60 0 0 40Z" fill="${c || '#ff4b3a'}" stroke="${K}" stroke-width="7"/></svg>`, x, y, w || 22);
const krone = (x, y, w, h) => S.svg(Art.HAT[h || 'krone'], x, y, w || 50, (w || 50) * 0.69, 0, 7);
const becher = (x, y, w) => S.svg(`<svg viewBox="0 0 80 90"><path d="M14 6H66L74 84H6Z" fill="#7a3f1c" ${LN}/><path d="M12 22H68M9 66H71" stroke="#e3aa3e" stroke-width="4"/><path d="M20 12L16 78" stroke="rgba(255,255,255,.25)" stroke-width="6" stroke-linecap="round"/></svg>`, x, y, w || 74, (w || 74) * 1.12, 0, 5);
const deckel = (x, y, w, c) => S.svg(`<svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="27" fill="${c || '#f6e8c8'}" ${LN}/><circle cx="30" cy="30" r="20" fill="none" stroke="#d3372a" stroke-width="3.500"/></svg>`, x, y, w || 30);
const flasche = (x, y, w, r) => S.svg(`<svg viewBox="0 0 40 130"><path d="M15 4H25V34C25 46 34 50 34 64V118C34 126 6 126 6 118V64C6 50 15 46 15 34Z" fill="#2f7d46" ${LN}/><path d="M7 72H33V104H7Z" fill="#fdf3dc" ${LN}/><path d="M13 3H27V12H13Z" fill="#e3aa3e" ${LN}/><path d="M12 62V114" stroke="rgba(255,255,255,.4)" stroke-width="4" stroke-linecap="round"/></svg>`, x, y, w || 32, (w || 32) * 3.25, r || 0);
const kartoffel = (x, y, w) => S.svg(`<svg viewBox="0 0 80 70"><path d="M22 10C40-2 66 8 72 26 80 46 62 66 40 64 16 66 2 50 8 32 10 22 14 14 22 10Z" fill="#c98f3e" ${LN}/><path d="M22 10C40-2 66 8 72 26 60 16 40 14 22 26Z" fill="rgba(255,240,190,.45)"/><path d="M24 34c4 2 6 1 8-1M50 26c3 3 6 3 9 1M42 48c4 2 7 1 9-1" fill="none" stroke="#7b4a24" stroke-width="3.500" stroke-linecap="round"/><path d="M34 2c-6-6 2-8-2-14M46 0c-6-6 2-8-2-14" fill="none" stroke="#ffcf6a" stroke-width="4" stroke-linecap="round"/></svg>`, x, y, w || 46, (w || 46) * 0.88, 0, 6);
const peng = (x, y, w) => S.svg(`<svg viewBox="-60 -60 120 120"><path d="${Array.from({ length: 24 }, (_, k) => { const a = k / 24 * 6.283, r = k % 2 ? 32 : 56 - (k % 3) * 6; return `${k ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; }).join('')}Z" fill="#ff7a2b" ${LN}/><path d="${Array.from({ length: 20 }, (_, k) => { const a = k / 20 * 6.283 + 0.1, r = k % 2 ? 16 : 32; return `${k ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; }).join('')}Z" fill="#ffe27a"/></svg>`, x, y, w || 90, w || 90, 0, 8);
const mond = (x, y, w) => S.svg(`<svg viewBox="0 0 60 60"><path d="M38 6A26 26 0 1054 40 21 21 0 0138 6Z" fill="#ffe9a8" ${LN}/></svg>`, x, y, w || 40);
const sonne = (x, y, w) => S.svg(`<svg viewBox="-34 -34 68 68"><path d="${Array.from({ length: 24 }, (_, k) => { const a = k / 24 * 6.283, r = k % 2 ? 19 : 31; return `${k ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; }).join('')}Z" fill="#ffcf3f" ${LN}/><circle r="15" fill="#ffe27a"/></svg>`, x, y, w || 44);
const chip = (x, y, c, w) => S.svg(`<svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="19" fill="${c || '#c8322b'}" ${LN}/><circle cx="22" cy="22" r="16" fill="none" stroke="#fbf3e0" stroke-width="5" stroke-dasharray="7 9.800"/><circle cx="22" cy="22" r="9.500" fill="none" stroke="#fbf3e0" stroke-width="1.500"/></svg>`, x, y, w || 28);
const HAND = { stein: '<path d="M14 24C14 10 30 6 40 10 52 8 66 14 66 30V44C66 60 54 68 40 68 22 68 12 58 12 44Z" fill="#f3c79b" LN/><path d="M28 12V30M41 11V30M54 14V31M14 34C24 30 36 34 38 42" fill="none" LN/>', schere: '<path d="M24 40L12 8C11 2 20 0 23 6L36 32 44 6C47-1 56 1 55 8L50 40C56 42 60 50 56 58 50 68 40 72 32 68 18 64 12 50 24 40Z" fill="#f3c79b" LN/><path d="M34 46C42 42 52 44 54 50M30 56C38 52 48 54 50 59" fill="none" LN/>', papier: '<path d="M12 40C4 34 8 26 16 30L22 34 17 9C16 3 24 1 26 7L31 28 32 4C32-2 41-2 41 4L42 28 48 7C50 1 58 3 57 9L52 32 60 20C64 15 71 19 68 25L56 54C52 66 42 72 32 68 22 66 18 52 12 40Z" fill="#f3c79b" LN/>' };
const hand = (n, x, y, w) => S.svg(`<svg viewBox="0 0 80 74">${HAND[n].replace(/LN/g, LN)}</svg>`, x, y, w || 54, (w || 54) * 0.92, 0, 4);
const uhr = (n, x, y, w) => S.svg(`<svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="26" fill="#1b130f" ${LN}/><circle cx="30" cy="30" r="22" fill="none" stroke="#e3aa3e" stroke-width="5" stroke-dasharray="104 40" transform="rotate(-90 30 30)"/><text x="30" y="38" text-anchor="middle" font-size="22" font-weight="700" fill="#fdf3dc">${n}</text></svg>`, x, y, w || 46);
// Kritzelei: Striche entstehen zwischen t0 und t1
const kritzel = (w, x, y, b, t0, t1) => {
  const d = HZ.content.kritzel.find(q => q.w === w) || HZ.content.kritzel[0], l = Ink.join(Ink.doodle(d, 7)), n = l.reduce((a, s) => a + s.p.length, 0);
  let at = 0;
  return S.svg(`<svg viewBox="0 0 512 460"><rect x="4" y="4" width="504" height="452" rx="14" fill="#fffdf4" stroke="${K}" stroke-width="12"/>${l.map(s => { const a = at / n; at += s.p.length; let p = ''; for (let k = 0; k < s.p.length; k += 2) p += `${k ? 'L' : 'M'}${s.p[k].toFixed(0)} ${s.p[k + 1].toFixed(0)}`; return `<path d="${p}" fill="none" stroke="${COL[s.c] || K}" stroke-width="${[7, 12, 24, 46][s.w]}" stroke-linecap="round" stroke-linejoin="round"${t1 ? ` pathLength="1" stroke-dasharray="1.02" data-d="${(t0 + (t1 - t0) * a).toFixed(2)},${(t0 + (t1 - t0) * at / n).toFixed(2)}"` : ''}/>`; }).join('')}</svg>`, x, y, b, b * 0.9);
};
const kreis = (n, r, cx, cy, a0) => Array.from({ length: n }, (_, k) => { const a = (a0 === undefined ? -Math.PI / 2 : a0) + k / n * 2 * Math.PI; return [cx + Math.cos(a) * r[0], cy + Math.sin(a) * r[1]]; });
const { card, back, hid, av, say, tag, text, note, btn, die, sign, ok, no, arrow, tap, svg } = S;

// ========== Kartenspiele ==========
F.durak = [
  ['Trumpf', 'Jeder bekommt sechs Karten. Die Farbe der Karte unter dem Stapel ist Trumpf und schlägt jede andere.', () => [
    card('H7', 104, 62, 90), back(66, 62), back(68, 60), back(70, 58), tag('Herz ist Trumpf', 226, 44).in(3.2).big(4.2),
    ...['S9', 'CK', 'D8', 'H6', 'SJ', 'DA'].map((c, k) => hid(c, 85 + k * 34, 158 + Math.abs(k - 2.5) * 3, (k - 2.5) * 6).in(0.3 + k * 0.28, 70, 58).flip(2.2 + k * 0.07))]],
  ['Schlagen', 'Wird eine Karte gegen dich gelegt, schlägst du sie: höher in derselben Farbe oder mit Trumpf.', () => [
    av(5, 60, 38), av('me', 170, 182), card('S8', 122, 88).in(0.5, 60, 38), card('D9', 226, 88).in(2.5, 60, 38), card('SJ', 138, 98, 13).in(1.5, 170, 230), ok(158, 58).in(2), card('H6', 242, 98, 13).in(3.6, 170, 230), ok(262, 58).in(4.1), tag('höher', 122, 152, 'paper').in(2.1), tag('Trumpf', 240, 152).in(4.2)]],
  ['Dazulegen', 'Alle anderen dürfen Karten dazulegen, deren Wert schon auf dem Tisch liegt. Höchstens sechs pro Runde.', () => [
    av(0, 40, 48), av(8, 300, 48), av('me', 170, 184), card('S8', 80, 100), card('SJ', 94, 108, 12), card('C8', 162, 100).in(1, 40, 48), say('Noch eine Acht!', 98, 26).in(1.1), card('DJ', 246, 100).in(2.8, 300, 48), say('Und ein Bube!', 236, 26).in(2.9)]],
  ['Geschafft?', 'Alles geschlagen: Die Karten kommen weg und du greifst an. Sonst nimmst du alles auf und setzt aus.', () => [
    svg('<svg viewBox="0 0 4 190"><path d="M2 4V186" stroke="rgba(255,255,255,.35)" stroke-width="3" stroke-dasharray="8 8"/></svg>', 170, 107, 4, 190),
    card('S8', 60, 78).to(1.6, -60, 60, -60), card('SJ', 74, 86, 12).to(1.6, -70, 70, -40), ok(120, 60).in(0.7), tag('Du greifst an', 86, 168, 'green').in(2.2),
    card('D9', 232, 78).to(3.4, 252, 300, 20), card('C8', 288, 78).to(3.5, 268, 300, -20), card('S9', 246, 86, 12).to(3.4, 260, 300, 40), no(214, 40).in(2.7), tag('Alles aufnehmen', 254, 168, 'red').in(3.9)]],
  ['Der Durak', 'Ist der Stapel leer, zieht keiner mehr nach. Wer als Letzter noch Karten hat, ist der Durak.', () => [
    av(1, 60, 62), av(2, 125, 44), av(9, 215, 44), ok(86, 40, 26).in(0.6), ok(150, 24, 26).in(1), ok(240, 24, 26).in(1.4), av(6, 170, 140, 66), krone(170, 100, 74, 'narr').in(2.6, 170, -40), back(232, 150, 12).in(1.8), back(248, 154, 24).in(1.9), text('Durak!', 72, 150, 32).in(3.2)]],
];
F.maumau = [
  ['Was passt?', 'Leg eine Karte, die in Farbe oder Wert zur obersten passt. Hast du nichts Passendes, ziehst du eine.', () => [
    back(108, 62), back(110, 60), card('H9', 186, 62), card('H4', 120, 160, -8).to(1.6, 188, 63, 5), card('S9', 170, 156).to(3.6, 186, 61, -4), card('C7', 220, 160, 8), tap(1.4, 120, 160), tap(3.4, 170, 156), tag('gleiche Farbe', 276, 46, 'paper').in(2).out(3.4), tag('gleicher Wert', 276, 46).in(4)]],
  ['Sieben und Acht', 'Bei einer Sieben zieht der Nächste zwei Karten, außer er legt selbst eine Sieben. Bei einer Acht setzt er aus.', () => [
    av('me', 60, 172), av(7, 280, 52), card('S7', 150, 100).in(0.5, 60, 172), back(280, 110, -8).in(1.5, 170, -40), back(296, 112, 8).in(1.7, 170, -40), tag('+2', 316, 74, 'red').in(1.9), card('S8', 156, 102, 6).in(3.4, 60, 172), say('Ich setze aus', 236, 170).in(4)]],
  ['Bube', 'Ein Bube passt immer. Danach wünschst du dir eine Farbe. Bube auf Bube geht nicht.', () => [
    card('D8', 90, 90), card('CJ', 96, 92, 7).in(0.6, 90, 240), farb('S', 180, 90).in(1.2), farb('H', 222, 90).in(1.3).big(2.5, 1.35), farb('D', 264, 90).in(1.4), farb('C', 306, 90).in(1.5), tap(2.4, 222, 92), say('Ich wünsche mir Herz!', 224, 158).in(3)]],
  ['Mau!', 'Bei der vorletzten Karte tippst du auf Mau. Vergisst du es und jemand erwischt dich, ziehst du zwei.', () => [
    card('H9', 170, 58), card('HK', 96, 158, -6).to(2.6, 172, 60, 5), card('S3', 146, 156, 6), btn('Mau', 250, 160).in(0.4).big(1.7, 0.9), tap(1.6, 250, 160), say('Mau!', 60, 104, 'gold').in(1.9), av('me', 40, 172)]],
];
F.praesident = [
  ['Höher legen', 'Einer legt gleiche Karten. Die anderen müssen genauso viele mit höherem Wert legen. Farben sind egal.', () => [
    av(1, 50, 46), av(4, 290, 46), av('me', 170, 184), card('S8', 150, 96, -6).in(0.5, 50, 46), card('D8', 176, 96, 6).in(0.6, 50, 46), card('HT', 156, 100, -3).in(2, 290, 46), card('CT', 182, 100, 9).in(2.1, 290, 46), card('SK', 152, 104, -8).in(3.5, 170, 240), card('DK', 178, 104, 4).in(3.6, 170, 240), tag('zwei Könige', 262, 130).in(4)]],
  ['Passen', 'Kommst du nicht drüber, passt du und bist für diesen Stich raus. Wer zuletzt liegt, spielt neu aus.', () => [
    card('SA', 170, 92), av(0, 50, 60), av(3, 290, 60), av('me', 170, 180), say('Ich passe', 74, 112).in(0.8), say('Ich auch', 268, 112).in(1.7), tag('Du spielst neu aus', 170, 32, 'green').in(2.8), card('SA', 170, 92).to(3.6, 170, -60), card('C7', 170, 96).in(4.2, 170, 240)]],
  ['Oben und unten', 'Wer zuerst fertig ist, ist Präsident, der Letzte das Arschloch. In der nächsten Runde gibt er seine zwei besten Karten ab.', () => [
    av(2, 80, 110, 62), krone(80, 70, 60).in(0.4, 80, -30), tag('Präsident', 80, 162), av(5, 262, 118, 54), tag('Letzter', 262, 162, 'red'), card('SA', 262, 74, -8, 0.8).in(1).to(1.8, 140, 84, 8), card('DK', 276, 76, 8, 0.8).in(1.1).to(2, 158, 88, 14), card('C7', 120, 128, 0, 0.8).in(3).to(3.6, 214, 100, -6), card('H8', 128, 130, 8, 0.8).in(3.1).to(3.8, 232, 104, 6)]],
];
F.schwimmen = [
  ['31 ist das Ziel', 'Du hast drei Karten. Nur Karten einer Farbe zählen zusammen: Ass elf, Bilder zehn, der Rest wie aufgedruckt.', () => [
    card('HA', 96, 88, -6, 1.3).in(0.3), card('HK', 170, 84, 0, 1.3).in(0.9), card('HT', 244, 88, 6, 1.3).in(1.5), tag('11', 96, 152).in(0.7), tag('10', 170, 152).in(1.3), tag('10', 244, 152).in(1.9), text('31 Punkte!', 170, 190, 28).in(2.6)]],
  ['Tauschen', 'In der Mitte liegen drei Karten offen. Tausch eine, tausch alle drei oder schieb weiter.', () => [
    card('S7', 110, 58), card('DQ', 170, 58), card('H9', 230, 58).to(2.4, 230, 158), card('HA', 110, 158), card('HT', 170, 158), card('C8', 230, 158).to(2.4, 230, 58), tap(1.2, 230, 160), tap(2.2, 230, 60), tag('30 Punkte', 292, 158).in(3.1)]],
  ['Klopfen', 'Reicht dir dein Blatt, klopfst du. Dann hat jeder andere noch genau einen Zug und es wird aufgedeckt.', () => [
    btn('Klopfen', 170, 150).big(1.2, 0.88), tap(1.1, 170, 150), text('Klopf, klopf!', 170, 104, 23).in(1.4).wob(1.8), av(0, 60, 52), av(6, 170, 40), av(10, 280, 52), tag('noch ein Zug', 60, 98, 'paper').in(2.3), tag('noch ein Zug', 280, 98, 'paper').in(2.6)]],
  ['Drei Leben', 'Wer am wenigsten Punkte hat, verliert ein Leben. Ohne Leben schwimmst du. Noch einmal verloren, und du gehst unter.', () => [
    av('me', 80, 96, 62), herz(54, 40), herz(80, 34).out(1.8), herz(106, 40).out(1), svg('<svg viewBox="0 0 160 60"><path d="M0 18C20 2 40 2 60 18S100 34 120 18 150 6 160 12V60H0Z" fill="#1597a5" stroke="#101833" stroke-width="3"/><path d="M0 34C20 18 40 18 60 34S100 50 120 34 150 22 160 28" fill="none" stroke="#9ff3f5" stroke-width="3"/></svg>', 80, 140, 160, 60).in(3.2, 80, 260), herz(54, 40).out(2.6), tag('Du schwimmst', 80, 178, 'blue').in(3.7), text('Feuer!', 252, 40, 30), card('SA', 218, 104, -10), card('HA', 252, 100), card('DA', 286, 104, 10), note('Drei Asse schlagen alles. Alle anderen verlieren ein Leben.', 252, 176, 150, 'dark')]],
];
F.luegen = [
  ['Verdeckt ablegen', 'Leg ein bis drei Karten verdeckt ab und sag, was es ist. Stimmen muss das nicht.', () => [
    av('me', 60, 168), card('HQ', 140, 158, -5).out(1.5), card('S4', 182, 158, 5).out(1.6), back(160, 74, -4).in(1.5, 140, 158), back(176, 76, 6).in(1.6, 182, 158), say('Zwei Damen!', 70, 112, 'gold').in(2.2), tag('gelogen', 272, 158, 'red').in(3.2)]],
  ['Lüge!', 'Der Nächste legt dazu und behauptet dasselbe. Oder er ruft „Lüge!“ und es wird aufgedeckt.', () => [
    av('me', 52, 160), av(7, 288, 54), hid('HQ', 150, 100, -5).flip(2.2), hid('S4', 188, 102, 6).flip(2.4), btn('Lüge!', 288, 106, 'red').in(0.7).big(1.4, 0.88), tap(1.3, 288, 108), text('Lüge!', 172, 34, 34).in(1.7), no(214, 74, 30).in(3)]],
  ['Wer nimmt den Stapel?', 'War es gelogen, nimmt ihn der Lügner. War es ehrlich, nimmt ihn der Zweifler.', () => [
    av(1, 66, 62), av(4, 274, 62), tag('Lügner', 66, 104, 'red').in(0.4), ...[0, 1, 2, 3].map(k => back(160 + k * 7, 104 - k * 2, k * 7 - 10).to(1.5 + k * 0.08, 60 + k * 10, 150, k * 9 - 12)), tag('Stapel für dich', 80, 190, 'paper').in(2.3), say('Erwischt!', 266, 112).in(1.9)]],
  ['Karten loswerden', 'Asse darfst du nie ansagen. Vier Gleiche fliegen von selbst raus. Wer keine Karten mehr hat, gewinnt.', () => [
    card('SA', 66, 70, -5), no(92, 40, 30).in(0.7), tag('nicht ansagen', 66, 128, 'red').in(1), ...['S9', 'H9', 'D9', 'C9'].map((c, k) => card(c, 170 + k * 38, 70, (k - 1.5) * 5).to(2.4 + k * 0.1, 200 + k * 30, -60, 40)), tag('Vier Gleiche: weg', 228, 128, 'green').in(1.9), av('me', 106, 172), krone(106, 140, 44).in(3.6, 106, -30)]],
];
F.poker = [
  ['Zwei plus fünf', 'Du bekommst zwei verdeckte Karten. In die Mitte kommen nach und nach fünf offene, die alle nutzen.', () => [
    ...['HK', 'S9', 'DK', 'C4', 'HA'].map((c, k) => hid(c, 66 + k * 52, 64).in(1 + [0, 0.1, 0.2, 1.4, 2.5][k], 170, -50).flip(1.5 + [0, 0.1, 0.2, 1.4, 2.5][k])), card('SK', 148, 162, -6).in(0.2, 170, -50), card('CA', 192, 162, 6).in(0.4, 170, -50), tag('nur für dich', 276, 166, 'paper').in(0.8)]],
  ['Setzen', 'Vor jeder neuen Karte wird gesetzt: aussteigen, mitgehen oder erhöhen. Steigen alle aus, gewinnst du ohne zu zeigen.', () => [
    btn('Aussteigen', 66, 172, 'paper'), btn('Mitgehen', 172, 172), btn('Erhöhen', 276, 172, 'red'), tap(1.3, 172, 172), chip(150, 74, '#c8322b').in(0.3), chip(164, 66, '#2566b8').in(0.4), chip(176, 80, '#17784f').in(0.5), chip(192, 70, '#c8322b').in(1.7, 172, 172), chip(184, 58, '#2a2d3a').in(1.8, 172, 172), tag('Topf 250', 262, 66).in(2.1), av(3, 60, 62), av(8, 60, 116, 36)]],
  ['Was ist besser?', 'Es zählt das beste Blatt aus fünf der sieben Karten. Von oben nach unten wird es stärker.', () => [
    ...[['Paar', ['SK', 'HK']], ['Zwei Paare', ['S9', 'D9', 'S4', 'C4']], ['Drilling', ['SQ', 'HQ', 'DQ']], ['Straße', ['S5', 'H6', 'D7', 'C8', 'S9']]].flatMap(([n, c], r) => [tag(n, 52, 28 + r * 52, 'paper').in(0.2 + r * 0.35), ...c.map((q, k) => card(q, 114 + k * 20, 28 + r * 52, 0, 0.66).in(0.25 + r * 0.35 + k * 0.05))]),
    ...[['Flush', ['H2', 'H6', 'H9', 'HJ', 'HK']], ['Full House', ['SA', 'HA', 'DA', 'S8', 'H8']], ['Vierling', ['S7', 'H7', 'D7', 'C7']]].flatMap(([n, c], r) => [tag(n, 282, 18 + r * 67).in(1.7 + r * 0.4), ...c.map((q, k) => card(q, 244 + k * 19, 50 + r * 67, 0, 0.6).in(1.75 + r * 0.4 + k * 0.05))])]],
  ['Chips', 'Jeder startet mit 1500 Spielchips ohne Geldwert. Die Pflichteinsätze steigen. Wer keine Chips mehr hat, ist raus.', () => [
    av('me', 80, 84, 58), av(6, 260, 84, 58), ...[0, 1, 2, 3, 4].map(k => chip(80 + (k % 2) * 4, 188 - k * 6, ['#c8322b', '#2566b8', '#17784f'][k % 3], 32)), ...[0, 1, 2].map(k => chip(260, 188 - k * 6, ['#2566b8', '#c8322b', '#17784f'][k], 32).to(1.6 + k * 0.2, 82, 158 - k * 6)), tag('raus', 260, 38, 'red').in(2.6), krone(80, 40, 54).in(3, 80, -30)]],
];
F.blackjack = [
  ['Näher an 21', 'Alle spielen gegen die Bank. Du willst näher an 21 kommen als sie, ohne drüber zu gehen. Bilder zählen zehn, das Ass elf oder eins.', () => [
    tag('Bank 18', 60, 56, 'dark'), card('CT', 142, 54, -4).in(0.2, 170, -50), card('S8', 176, 54, 4).in(0.4, 170, -50), tag('Du 20', 60, 158), card('HK', 142, 156, -4).in(0.6, 170, -50), card('DQ', 176, 156, 4).in(0.8, 170, -50), text('Gewonnen!', 266, 108, 27).in(1.8)]],
  ['Zu viel', 'Du nimmst so viele Karten, wie du willst. Kommst du über 21, ist dein Einsatz weg.', () => [
    card('CT', 110, 100, -6), card('S6', 146, 98), tag('16', 128, 40, 'paper').out(2.3), btn('Karte', 270, 160), tap(1.2, 270, 160), card('D9', 184, 100, 6).in(1.7, 270, -50), tag('25', 128, 40, 'red').in(2.5), text('Drüber!', 264, 86, 30).in(2.8).wob(3.1)]],
  ['Deine Knöpfe', 'Doppeln: Einsatz mal zwei und genau eine Karte. Teilen geht bei zwei Gleichen, dann spielst du zwei Hände.', () => [
    btn('Doppeln', 80, 40), chip(56, 92, '#c8322b', 34), chip(82, 92, '#c8322b', 34).in(0.9), card('H5', 60, 158, -6), card('S6', 88, 158), card('DT', 122, 160, 10).in(1.4, 170, -50), btn('Teilen', 256, 40, 'blue'), card('S8', 246, 112, -4).to(2.6, 216, 132, -5), card('H8', 268, 112, 4).to(2.6, 292, 132, 5), card('DT', 234, 140, 6).in(3.2, 170, -50), card('CA', 312, 140, 10).in(3.5, 170, -50)]],
  ['Auszahlung', 'Die Bank zieht bis 17. Gewinnst du, kommt dein Einsatz doppelt zurück. Ass und Zehner sofort zahlt anderthalbfach.', () => [
    card('SA', 92, 92, -8, 1.25).in(0.3), card('HK', 142, 90, 6, 1.25).in(0.6), text('Blackjack!', 116, 164, 28).in(1.1), chip(236, 126, '#c8322b', 38), chip(236, 118, '#c8322b', 38).in(1.8, 236, -30), chip(276, 126, '#e3aa3e', 38).in(2.1, 276, -30), tag('Einsatz + 1½', 256, 168).in(2.5)]],
];

// ========== Partyspiele ==========
F.wop = [
  ['Flasche drehen', 'Wer dran ist, wischt die Flasche an. Auf wen sie zeigt, den trifft es.', () => {
    const p = kreis(6, [128, 74], 170, 104);
    return [...p.map((q, k) => (k === 2 ? av(k, q[0], q[1], 42).big(3.1, 1.4) : av(k, q[0], q[1], 42))), flasche(170, 104, 25, 0).go(0.5, 2.5, { r: 1202 }, 'cubic-bezier(.12,.75,.25,1)')];
  }],
  ['Du wählst', 'Wahrheit heißt ehrlich antworten, Pflicht heißt eine Aufgabe erledigen.', () => [
    note('<b>Wahrheit</b>Worüber hast du zuletzt laut gelacht?', 92, 92, 134, 'blue').in(0.3, -90, 92), note('<b>Pflicht</b>Rede zwei Runden lang wie ein Pirat.', 248, 92, 134, 'red').in(0.6, 430, 92).big(2.3, 1.12), tap(2.1, 248, 120), say('Arrr!', 250, 178, 'gold').in(2.9)]],
  ['Gilt das?', 'Die anderen stimmen ab. Eine Wahrheit bringt einen Punkt, eine Pflicht zwei.', () => [
    av('me', 170, 74, 62), ...[[0, 46], [4, 118], [8, 222], [11, 294]].flatMap(([k, x], n) => [av(k, x, 168, 42), (n === 3 ? no : ok)(x + 20, 144, 26).in(0.8 + n * 0.4)]), tag('+2', 214, 46).in(2.8).big(3.3, 1.4)]],
  ['Kein Zwang', 'Zweimal darfst du die Karte tauschen. Und kneifen geht immer, das kostet nur die Punkte.', () => [
    note('<b>Pflicht</b>Ruf deine Oma an.', 110, 92, 120, 'red').to(1.7, -90, 92, -20), note('<b>Pflicht</b>Zehn Kniebeugen.', 110, 92, 120, 'red').in(2, 110, -80), btn('Tauschen', 262, 74, 'paper'), tap(1.3, 262, 76), btn('Kneifen', 262, 142, 'paper').in(3)]],
];
F.nie = [
  ['Noch nie?', 'Auf der Karte steht ein Satz. Du tippst verdeckt an, ob du das schon gemacht hast. Ehrlich!', () => [
    note('<small>Ich hab noch nie</small>im Kino geschlafen.', 170, 66, 210).in(0.2, 170, -70), btn('Noch nie', 98, 164, 'blue'), btn('Hab ich schon', 238, 164, 'red').big(1.9, 0.9), tap(1.8, 238, 166)]],
  ['Einschätzen', 'Dann rätst du, wie viele aus der Runde es schon getan haben.', () => [
    ...[0, 2, 5, 9].map((k, n) => av(k, 62 + n * 72, 58, 48)), text('Wie viele waren es?', 170, 112, 24).in(0.4), ...[0, 1, 2, 3, 4, 5].map(n => note(`${n}`, 60 + n * 44, 164, 32)).map((q, n) => (n === 3 ? q.big(2, 1.35) : q)), tap(1.9, 192, 166)]],
  ['Aufdecken', 'Genau getroffen bringt zwei Punkte, um einen daneben einen Punkt. Wer mag, erzählt die Geschichte dazu.', () => [
    ...[0, 2, 5, 9].flatMap((k, n) => [av(k, 62 + n * 72, 78, 50), (n === 1 ? no : ok)(86 + n * 72, 52, 26).in(0.6 + n * 0.5)]), say('Das war im dritten Teil …', 214, 134).in(3), text('Drei haben es getan', 170, 178, 25).in(2.4)]],
];
F.eher = [
  ['Wer passt am besten?', 'Auf der Karte steht eine Frage. Alle tippen verdeckt die Person an, auf die sie am besten passt.', () => [
    note('<small>Wer würde eher</small>den Schlüssel im Kühlschrank vergessen?', 170, 62, 230).in(0.2, 170, -70), ...[1, 4, 6, 11].map((k, n) => { const q = av(k, 62 + n * 72, 158, 50); return n === 2 ? q.big(1.9, 1.25) : q; }), tap(1.8, 206, 160)]],
  ['Die Finger fallen', 'Haben alle gewählt, siehst du, wer auf wen gezeigt hat.', () => [
    av(1, 50, 54), av(4, 50, 160), av(11, 290, 54), av('me', 290, 156), av(6, 170, 106, 62), arrow(80, 62, 134, 90, 8).in(0.8), arrow(80, 152, 134, 124, -8).in(1.1), arrow(262, 148, 206, 122, 8).in(1.4), arrow(280, 82, 288, 126, -10, '#fdf3dc').in(1.7), tag('3 Finger', 170, 158, 'red').in(2.3).big(2.8)]],
  ['Punkte', 'Wer mit der Mehrheit gestimmt hat, bekommt einen Punkt. Verteidigen ist erlaubt, hilft aber selten.', () => [
    av(6, 170, 70, 66), say('Das war ein einziges Mal!', 170, 126, 'red').in(0.8).wob(1.3), ...[1, 4, 'me'].map((k, n) => av(k, 80 + n * 90, 176, 42)), ...[0, 1, 2].map(n => tag('+1', 106 + n * 90, 154).in(2 + n * 0.25))]],
];
F.kartoffel = [
  ['Kategorie', 'Wer die Kartoffel hat, sagt etwas Passendes und tippt auf Weiter. Dann fliegt sie zum Nächsten.', () => {
    const p = kreis(5, [122, 66], 170, 116);
    return [note('Käsesorten', 170, 100, 120), ...p.map((q, k) => av(k === 3 ? 'me' : [0, 2, 7, 0, 10][k], q[0], q[1] - 6, 40)), kartoffel(p[3][0] + 26, p[3][1] - 14, 34).to(1.7, p[4][0] + 24, p[4][1] - 14).to(3.2, p[0][0] + 24, p[0][1] - 14), say('Gouda!', p[3][0] - 14, p[3][1] - 46).in(0.6).out(1.9), say('Feta!', p[4][0] + 6, p[4][1] - 44).in(2.3).out(3.4), say('Brie!', p[0][0] + 74, p[0][1] - 14).in(3.8)];
  }],
  ['Sie wird heiß', 'Niemand weiß, wann sie platzt. Je heller sie glüht, desto länger ist sie schon unterwegs.', () => [
    kartoffel(170, 100, 96).wob(0.6).wob(1.4).wob(2).wob(2.5).wob(2.9), peng(170, 100, 190).in(3.4), svg('<svg viewBox="0 0 180 60"><text x="90" y="46" text-anchor="middle" font-family="Grenze Gotisch" font-weight="800" font-size="54" fill="#fff" stroke="#101833" stroke-width="9" paint-order="stroke" stroke-linejoin="round">Peng!</text></svg>', 170, 102, 180, 60, 0, 9).in(3.5)]],
  ['Striche', 'Bei wem sie platzt, der bekommt einen Strich. Am Ende gewinnt, wer die wenigsten hat. Doppelt sagen gilt nicht.', () => [
    av(7, 84, 84, 60), text('Peng!', 84, 34, 24).in(0.5), tag('+1 Strich', 84, 142, 'red').in(0.9), av('me', 252, 84, 60), tag('0 Striche', 252, 142, 'green').in(1.6), krone(252, 44, 54).in(2.2, 252, -40)]],
];
F.fuffziger = [
  ['Das geheime Wort', 'Alle bekommen dasselbe Wort. Nur einer nicht: Der Falsche Fuffziger kennt bloß das Thema.', () => [
    ...[0, 3, 5, 9].flatMap((k, n) => [av(k, 56 + n * 76, 62, 46), (n === 2 ? note('<small>Essen</small>?', 56 + n * 76, 136, 64, 'red') : note('Pizza', 56 + n * 76, 136, 64)).in(0.6 + n * 0.3)]), tag('Falscher Fuffziger', 208, 186, 'red').in(2.6)]],
  ['Hinweise', 'Reihum sagt jeder ein Wort dazu. Zu deutlich verrät es dem Fuffziger, zu vage macht dich verdächtig.', () => [
    ...[0, 3, 5, 9].map((k, n) => av(k, 56 + n * 76, 150, 46)), say('Rund', 56, 98).in(0.5), say('Ofen', 132, 80).in(1.4), say('Lecker?', 208, 98, 'gold').in(2.3).wob(2.8), say('Käse', 284, 80).in(3.2), text('Wer blufft?', 170, 34, 27).in(3.9)]],
  ['Abstimmen', 'Dann diskutiert ihr und jeder wählt heimlich. Hat der Fuffziger allein die meisten Stimmen, ist er ertappt.', () => [
    av(0, 56, 60), av(3, 56, 156), av(9, 284, 60), av(5, 176, 106, 62), arrow(84, 66, 140, 92, 8).in(0.7), arrow(84, 150, 140, 124, -8).in(1), arrow(256, 66, 212, 90, -8).in(1.3), text('Ertappt!', 176, 170, 32).in(2.1).wob(2.5)]],
  ['Letzte Chance', 'Ertappt? Dann darf er noch das Wort raten. Richtig: zwei Punkte für ihn. Kommt er davon, sind es drei.', () => [
    av(5, 80, 96, 62), say('War es Pizza?', 184, 60, 'gold').in(0.6), ok(262, 60).in(1.5), tag('+2', 80, 150).in(1.9), text('Mist!', 240, 128, 26).in(2.3), av(0, 210, 172, 40), av(9, 270, 172, 40)]],
];
F.werwolf = [
  ['Deine Rolle', 'Jeder bekommt heimlich eine Rolle. Das Handy ist der Spielleiter, deshalb können alle mitspielen.', () => [
    ...[['Dorf', '#35507d', 11], ['Werwolf', '#7c150f', 1], ['Seherin', '#6b4fa8', 2], ['Wächter', '#8a5a16', 4]].flatMap(([n, c, k], i) => [svg(`<svg viewBox="0 0 70 100"><rect x="3" y="3" width="64" height="94" rx="9" fill="${c}" ${LN}/><rect x="9" y="9" width="52" height="82" rx="6" fill="none" stroke="#e3aa3e" stroke-width="2"/></svg>`, 56 + i * 76, 92, 64, 92, 0, 1).in(0.3 + i * 0.35, 170, 260), av(k, 56 + i * 76, 82, 42).in(0.6 + i * 0.35), tag(n, 56 + i * 76, 122, i === 1 ? 'red' : 'paper').in(0.7 + i * 0.35)]), text('Psst, geheim!', 170, 180, 25).in(2.4)]],
  ['Nacht', 'Nachts tippt jeder jemanden an, damit sich keiner verrät. Die Wölfe suchen ein Opfer, die Seherin prüft eine Person.', () => [
    svg('<svg viewBox="0 0 340 214"><path d="M0 0H340V214H0Z" fill="#070b22" opacity=".62"/><path d="M40 30h.1M96 62h.1M214 24h.1M250 76h.1M160 70h.1M24 88h.1" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>', 170, 107, 340, 214, 0, 0), mond(302, 38, 44), ...[0, 7, 9, 3].map((k, n) => av(k, 62 + n * 64, 132, 46)), text('Alle tippen', 130, 40, 27), tap(1.2, 62, 134), tap(1.7, 190, 134), tap(2.2, 254, 134), tag('Wolf?', 126, 88, 'blue').in(2.8), no(190, 92, 30).in(3.4)]],
  ['Tag', 'Am Tag wird geredet und gezeigt. Wer allein die meisten Stimmen hat, fliegt raus. Bei Gleichstand passiert nichts.', () => [
    sonne(302, 38, 52), av(0, 62, 90), av(7, 140, 66), av(3, 62, 166), av(8, 250, 142, 58), say('Du warst das!', 108, 26).in(0.6), arrow(92, 96, 212, 130, 10).in(1.3), arrow(162, 84, 224, 116, 6).in(1.7), arrow(92, 164, 210, 150, -8).in(2.1), text('Raus!', 250, 92, 28).in(2.8)]],
  ['Wer gewinnt?', 'Das Dorf gewinnt, wenn alle Wölfe raus sind. Die Wölfe gewinnen, sobald sie die Hälfte der Lebenden sind.', () => [
    note('<b>Dorf</b>Kein Wolf mehr da', 92, 92, 132, 'blue').in(0.4), note('<b>Wölfe</b>So viele Wölfe wie Dorfleute', 248, 92, 132, 'red').in(1.4), av(0, 60, 168, 40).in(0.8), av(11, 104, 168, 40).in(0.9), av(1, 226, 168, 40).in(1.8), av(5, 270, 168, 40).in(1.9)]],
];
F.scharade = [
  ['Nur du siehst es', 'Reihum steht einer auf und hat 60 Sekunden. Der Begriff steht nur auf seinem Handy.', () => [
    av('me', 78, 108, 64), svg(`<svg viewBox="0 0 90 150"><rect x="4" y="4" width="82" height="142" rx="14" fill="#1b1a26" ${LN}/><rect x="11" y="16" width="68" height="112" rx="5" fill="#fdf3dc"/><circle cx="45" cy="138" r="4" fill="#8d8a94"/></svg>`, 192, 106, 98, 163).in(0.3), text('<span style="color:#101833;text-shadow:none">Pinguin</span>', 192, 92, 23).in(0.8), uhr(60, 290, 60, 54).in(1.2), tag('geheim', 192, 128, 'red').in(1.6)]],
  ['Drei Arten', 'Vormachen geht ohne Worte. Erklären geht ohne die Tabuwörter. Beim Summen gibt es nur die Melodie.', () => [
    note('<b>Vormachen</b>watscheln und frieren', 60, 92, 102, 'eng').in(0.3), note('<b>Erklären</b>ohne Eis, Frack, Vogel, Südpol', 170, 92, 102, 'eng').in(1), note('<b>Summen</b>hm hm hmmm', 280, 92, 102, 'eng').in(1.7), text('ohne Worte', 60, 172, 18).in(0.6), text('ohne Tabu', 170, 172, 18).in(1.3), text('ohne Text', 280, 172, 18).in(2)]],
  ['Erraten!', 'Alle rufen durcheinander. Hat es jemand, tippst du auf sein Gesicht. Beide bekommen einen Punkt.', () => [
    av(4, 66, 100), av(8, 170, 100), av(11, 274, 100), say('Ente!', 66, 48).in(0.4), say('Frack?', 170, 48).in(0.9), say('Pinguin!', 274, 48, 'gold').in(1.5), tap(2.4, 274, 104), tag('+1', 304, 74).in(2.9), tag('+1 für dich', 170, 176, 'green').in(3.1)]],
];
F.schnick = [
  ['Was schlägt was?', 'Stein macht die Schere stumpf, Schere schneidet Papier, Papier wickelt den Stein ein.', () => [
    hand('stein', 170, 44, 62), hand('schere', 274, 156, 62), hand('papier', 66, 156, 62), arrow(208, 58, 262, 116, -14).in(0.6), arrow(234, 166, 108, 166, -10).in(1.4), arrow(76, 116, 134, 58, -14).in(2.2)]],
  ['Duell', 'Ihr werdet zu Paaren ausgelost und spielt gleichzeitig. Bei Gleichstand gleich noch einmal.', () => [
    av('me', 60, 60), av(4, 280, 60), text('Schnick', 170, 42, 24).in(0.3).out(0.9), text('Schnack', 170, 42, 24).in(1).out(1.6), text('Schnuck!', 170, 42, 30).in(1.7), hand('papier', 98, 142, 74).in(1.9, 98, 260), hand('stein', 242, 142, 74).in(1.9, 242, 260), ok(140, 112).in(2.7), tag('gewonnen', 98, 192, 'green').in(3)]],
  ['Fans', 'Wer verliert, wird Fan des Siegers und feuert ihn an. Seine eigenen Fans kommen mit. So geht es bis zum Finale.', () => [
    av('me', 104, 74, 60), av(4, 268, 90, 44).to(1, 58, 150), av(2, 300, 140, 34).to(1.3, 104, 162), av(9, 246, 144, 34).to(1.5, 146, 150), say('Los, los, los!', 214, 60, 'gold').in(2.3).wob(2.7), text('Drei Fans!', 240, 150, 27).in(2.6)]],
];
F.entweder = [
  ['Zwei Möglichkeiten', 'Reihum ist einer die Hauptperson und wählt heimlich, was er nehmen würde.', () => [
    note('<b>Berge</b>', 92, 74, 110, 'blue').in(0.3), text('oder', 170, 74, 22), note('<b>Meer</b>', 248, 74, 110, 'red').in(0.5).big(2, 1.15), av(2, 170, 154, 56), krone(170, 118, 44).in(0.8), tap(1.9, 248, 84)]],
  ['Tippen', 'Alle anderen tippen, was er wohl genommen hat. Richtig bringt einen Punkt.', () => [
    note('<b>Berge</b>', 92, 48, 110, 'blue'), note('<b>Meer</b>', 248, 48, 110, 'red'), av(0, 70, 170, 42).to(0.8, 66, 108), av(5, 130, 170, 42).to(1.2, 224, 108), av('me', 200, 170, 42).to(1.6, 278, 108), ok(302, 86, 26).in(2.7), ok(246, 86, 26).in(2.7), no(90, 86, 26).in(2.7), tag('+1', 250, 164).in(3.2)]],
  ['Mehrheit', 'Mit der Einstellung „Mehrheit“ wählen alle für sich. Wer in der größeren Gruppe landet, bekommt den Punkt.', () => [
    note('<b>Pizza</b>', 92, 46, 110), note('<b>Pasta</b>', 248, 46, 110), ...[0, 3, 7].map((k, n) => av(k, 54 + n * 38, 108, 40).in(0.4 + n * 0.3)), ...[10].map((k) => av(k, 248, 108, 40).in(1.4)), tag('3 zu 1', 170, 164).in(2).big(2.5), text('+1', 92, 164, 30).in(2.8)]],
];
F.maexchen = [
  ['Unter dem Becher', 'Du würfelst verdeckt mit zwei Würfeln. Der höhere zählt als Zehner: Fünf und Drei sind 53.', () => [
    die(5, 98, 116, 44), die(3, 148, 116, 44), becher(122, 104, 116).wob(0.4).wob(1).to(2, 122, -80), text('53', 252, 104, 60).in(2.6)]],
  ['Rangfolge', 'Über den normalen Zahlen stehen die Päsche von 11 bis 66. Ganz oben steht das Mäxchen: 2 und 1.', () => [
    ...[['31 bis 65', [6, 5], 'normale Zahlen'], ['11 bis 66', [4, 4], 'Päsche'], ['Mäxchen', [2, 1], 'schlägt alles']].flatMap(([a, d, c], r) => [die(d[0], 68, 178 - r * 66, 38).in(0.3 + r * 0.8), die(d[1], 112, 178 - r * 66, 38).in(0.4 + r * 0.8), text(a, 208, 166 - r * 66, 26).in(0.5 + r * 0.8), tag(c, 208, 193 - r * 66, r === 2 ? '' : 'paper').in(0.6 + r * 0.8)])]],
  ['Ansagen oder lügen', 'Sag etwas Höheres an als dein Vorgänger, ob es stimmt oder nicht. Der Nächste glaubt dir oder deckt auf.', () => [
    av('me', 60, 70), av(7, 284, 70), becher(60, 152, 62), say('62!', 122, 44, 'gold').in(0.5), say('Hm …', 226, 44).in(1.3), btn('Glaub ich', 214, 130).in(1.8), btn('Aufdecken', 260, 176, 'red').in(2.1), tap(3.2, 260, 178)]],
  ['Bierdeckel', 'Aufgedeckt verliert der Lügner einen Deckel, sonst der Zweifler. Beim Mäxchen sind es zwei. Ohne Deckel bist du raus.', () => [
    av('me', 90, 70, 58), ...[0, 1, 2].map(k => (k === 2 ? deckel(54 + k * 36, 142, 34).to(1.6, 54 + k * 36, 260) : deckel(54 + k * 36, 142, 34))), text('Gelogen!', 90, 28, 24).in(0.8), av(7, 250, 70, 58), ...[0, 1, 2].map(k => deckel(214 + k * 36, 142, 34)), say('Wusste ich es doch', 250, 186).in(2.2)]],
];
F.zehntausend = [
  ['Was zählt?', 'Eine Eins zählt 100, eine Fünf 50. Drei Gleiche zählen das Hundertfache ihrer Augen, drei Einser 1000.', () => [
    die(1, 60, 44, 44).in(0.2), text('100', 124, 44, 28).in(0.4), die(5, 208, 44, 44).in(0.8), text('50', 268, 44, 28).in(1), ...[0, 1, 2].map(k => die(4, 60 + k * 50, 110, 44).in(1.5 + k * 0.12)), text('400', 246, 110, 28).in(2), ...[0, 1, 2].map(k => die(1, 60 + k * 50, 172, 44).in(2.6 + k * 0.12)), text('1000', 250, 172, 32).in(3.1)]],
  ['Rauslegen', 'Du würfelst mit sechs Würfeln und legst mindestens einen raus, der zählt.', () => [
    die(1, 60, 146, 42).to(1.6, 120, 52), die(3, 104, 154, 42, 8), die(5, 150, 144, 42).to(2.8, 172, 52), die(6, 196, 156, 42, -10), die(2, 240, 146, 42, 6), die(4, 284, 154, 42, -5), tap(1.4, 60, 148), tap(2.6, 150, 146), text('150', 246, 52, 32).in(3.3)]],
  ['Weiter oder sichern?', 'Mit den restlichen Würfeln darfst du weitermachen. Zählt im nächsten Wurf nichts, ist alles aus diesem Zug weg.', () => [
    btn('Weiter würfeln', 100, 172), btn('Sichern', 262, 172, 'paper'), text('450', 170, 34, 34).out(2.6), tap(1, 100, 174), die(2, 100, 98, 42, -9).in(1.6, 100, 260), die(3, 152, 104, 42, 7).in(1.65, 100, 260), die(6, 204, 96, 42, 14).in(1.7, 100, 260), die(4, 254, 102, 42, -6).in(1.75, 100, 260), text('Alles weg!', 170, 34, 32).in(2.8).wob(3.1)]],
  ['Einstieg und Ziel', 'Für den Einstieg brauchst du 350 Punkte in einem Zug. Hast du alle sechs Würfel raus, darfst du mit allen neu würfeln.', () => [
    tag('Einstieg: 350', 92, 48, 'paper').in(0.3), ...[1, 1, 5, 4, 4, 4].map((n, k) => die(n, 52 + k * 47, 108, 40).in(0.8 + k * 0.12)), text('Alle sechs! Noch mal!', 170, 168, 27).in(2.2).big(2.8, 1.12), tag('Ziel erreicht: letzte Runde', 232, 48).in(3)]],
];
F.dudo = [
  ['Dein Becher', 'Alle würfeln gleichzeitig. Du siehst nur deine eigenen Würfel.', () => [
    becher(66, 64, 58), becher(170, 48, 58), becher(274, 64, 58), av('me', 40, 168, 44), ...[5, 5, 1, 3, 2].map((n, k) => die(n, 102 + k * 44, 164, 38).in(0.8 + k * 0.1)), text('?', 66, 64, 34), text('?', 170, 50, 34), text('?', 274, 64, 34)]],
  ['Bieten', 'Sag, wie viele Würfel mit einer Zahl alle zusammen haben. Der Nächste muss höher bieten: mehr Würfel oder mehr Augen.', () => [
    av(0, 56, 70), av(6, 170, 70), av('me', 284, 70), say('Drei Vierer', 62, 22).in(0.4), say('Drei Fünfer', 170, 22).in(1.5), say('Vier Fünfer!', 272, 22, 'gold').in(2.6), ...[0, 1, 2].map(k => die(4, 26 + k * 30, 136, 27).in(0.7)), ...[0, 1, 2].map(k => die(5, 140 + k * 30, 136, 27).in(1.8)), ...[0, 1, 2, 3].map(k => die(5, 234 + k * 29, 136, 26).in(2.9)), tag('mehr Augen', 170, 180, 'paper').in(2), tag('mehr Würfel', 284, 180, 'paper').in(3.1)]],
  ['Lüge!', 'Glaubst du es nicht, ruf „Lüge!“. Alle Becher gehen hoch und es wird gezählt. Einser sind Joker und zählen immer mit.', () => [
    ...[[5, 2], [1, 3], [5, 6]].flatMap((d, k) => [die(d[0], 50 + k * 110, 104, 38), die(d[1], 92 + k * 110, 104, 38), becher(71 + k * 110, 92, 96).to(1.6 + k * 0.2, 71 + k * 110, -90)]), text('Lüge!', 170, 34, 34).in(0.6).out(1.7), ok(50, 142, 28).in(2.7), ok(160, 142, 28).in(3.1), ok(270, 142, 28).in(3.5), text('Drei Fünfer', 170, 186, 27).in(4)]],
  ['Würfel weg', 'Wer falsch lag, verliert Würfel. Ohne Würfel bist du raus. Bei „Genau!“ muss die Zahl exakt stimmen, dann bekommst du einen zurück.', () => [
    av(6, 78, 58, 54), ...[2, 3, 6].map((n, k) => (k === 2 ? die(n, 40 + k * 40, 124, 34).to(1.2, 40 + k * 40, 260) : die(n, 40 + k * 40, 124, 34))), tag('minus eins', 78, 172, 'red').in(1.8), av('me', 256, 58, 54), ...[4, 5].map((n, k) => die(n, 218 + k * 40, 124, 34)), die(1, 298, 124, 34).in(3, 298, -40), say('Genau!', 256, 172, 'gold').in(2.3)]],
];
F.sport = [
  ['Zehn Prüfungen', 'Alle machen gleichzeitig dieselbe Aufgabe, jeder auf seinem Handy. Was zu tun ist, steht vorher auf der Karte.', () => ['Blitzmerker', 'Armdrücken', 'Nageln', 'Korken schnippen', 'Zehn Sekunden', 'Augenmaß', 'Farbenrausch', 'Deckel merken', 'Zeche rechnen', 'Deckel fangen'].map((n, k) => tag(n, k % 2 ? 252 : 88, 28 + Math.floor(k / 2) * 40, k % 3 === 0 ? '' : k % 3 === 1 ? 'paper' : 'dark').in(0.2 + k * 0.22))],
  ['Ein Beispiel', 'Beim Nageln schlägst du zu, wenn der Zeiger in der Mitte steht.', () => [
    svg(`<svg viewBox="0 0 200 26"><rect x="2" y="2" width="196" height="22" rx="11" fill="#1b130f" ${LN}/><rect x="80" y="4" width="40" height="18" fill="#2f8f4e"/></svg>`, 170, 172, 200, 26), svg(`<svg viewBox="0 0 10 36"><rect x="1" y="1" width="8" height="34" rx="4" fill="#ff5638" ${LN}/></svg>`, 80, 172, 10, 36, 0, 5).to(0.3, 260, 172, 0, 1, 0.9).to(1.2, 80, 172, 0, 1, 0.9).to(2.1, 170, 172, 0, 1, 0.45), tap(2.5, 170, 174), text('Volltreffer!', 170, 122, 27).in(2.8), sign('sport', 170, 58, 92)]],
  ['Punkte', 'Der Beste bekommt fünf Punkte, der Zweite drei, der Dritte zwei, alle anderen einen.', () => [
    ...[[4, 5], [1, 3], [9, 2], [0, 1]].flatMap(([k, n], r) => [av(k, 60, 34 + r * 49, 38).in(0.3 + r * 0.3), svg(`<svg viewBox="0 0 160 26"><rect x="2" y="2" width="${40 + n * 23}" height="22" rx="8" fill="#e3aa3e" ${LN}/></svg>`, 176, 34 + r * 49, 160, 26).in(0.5 + r * 0.3), text(`+${n}`, 292, 34 + r * 49, 27).in(0.6 + r * 0.3)])]],
];
F.quiz = [
  ['Schnell und richtig', 'Alle sehen dieselbe Frage. Eine von vier Antworten stimmt. Je schneller, desto mehr Punkte: zehn bis drei.', () => [
    note('Wie viele Beine hat eine Spinne?', 150, 40, 220), uhr(20, 300, 42, 48), ...['Sechs', 'Acht', 'Zehn', 'Zwölf'].map((t, k) => { const q = btn(t, k % 2 ? 250 : 90, k < 2 ? 112 : 168, k === 1 ? '' : 'paper'); return k === 1 ? q.big(1.4, 0.9) : q; }), tap(1.3, 250, 114), tag('+9', 302, 88, 'green').in(2)]],
  ['Zwei Joker', '„Halbieren“ streicht zwei falsche Antworten. „Doppelt“ zählt die Punkte zweimal. Jeder geht nur einmal.', () => [
    ...['Sechs', 'Acht', 'Zehn', 'Zwölf'].map((t, k) => { const q = btn(t, k % 2 ? 250 : 90, k < 2 ? 40 : 96, 'paper'); return k === 0 || k === 3 ? q.out(1.6) : q; }), btn('Halbieren', 96, 170, 'blue').big(1.2, 0.9), tap(1.1, 96, 172), btn('Doppelt', 246, 170, 'red').in(2.4).big(3, 1.15)]],
  ['Finale', 'Vor der letzten Frage setzt du nichts, die Hälfte oder alles. Richtig heißt Einsatz dazu, falsch heißt weg.', () => [
    text('Einsatz?', 170, 34, 30), btn('Nichts', 62, 96, 'paper'), btn('Die Hälfte', 170, 96), btn('Alles', 280, 96, 'red'), tap(1.2, 280, 98), av('me', 170, 166, 50), text('48', 104, 168, 34).in(0.4).out(2.2), text('96', 104, 168, 40).in(2.5), text('Mutig!', 250, 168, 26).in(2.8)]],
];
F.schaetzen = [
  ['Eine Zahl', 'Jede Antwort ist eine Zahl. Alle schätzen gleichzeitig und verdeckt.', () => [
    note('Wie viele Zähne hat ein Erwachsener, wenn alle da sind?', 170, 58, 230).in(0.2, 170, -70), svg(`<svg viewBox="0 0 150 46"><rect x="2" y="2" width="146" height="42" rx="11" fill="#fff" ${LN}/></svg>`, 128, 158, 150, 46), text('<span style="color:#101833;text-shadow:none">30</span>', 128, 158, 28).in(1.2), btn('Ab damit', 266, 158).big(2.2, 0.9), tap(2.1, 266, 160)]],
  ['Wer ist am nächsten?', 'Am nächsten dran gibt drei Punkte, dann zwei, dann einen. Genau getroffen gibt zwei extra.', () => [
    svg('<svg viewBox="0 0 300 20"><path d="M4 10H296" stroke="#fdf3dc" stroke-width="5" stroke-linecap="round"/></svg>', 170, 122, 300, 20), av(0, 60, 96, 38).in(0.4, 60, -40), av('me', 180, 96, 38).in(0.7, 180, -40), av(7, 290, 96, 38).in(1, 290, -40), text('20', 60, 146, 20), text('30', 180, 158, 20), text('48', 290, 146, 20), tag('32', 206, 132, 'green').in(1.8).big(2.3, 1.5), tag('+3', 180, 58).in(2.8), tag('+2', 60, 58, 'paper').in(3.1), tag('+1', 290, 58, 'paper').in(3.4)]],
];
F.lexikon = [
  ['Ein seltsames Wort', 'Das Wort gibt es wirklich, aber kaum jemand kennt es. Denk dir eine Erklärung aus, die echt klingt.', () => [
    note('<b>Nunatak</b>Was könnte das sein?', 170, 60, 220).in(0.2, 170, -70), av('me', 48, 146, 48), note('Mantel aus Robbenfell', 196, 146, 200, 'sheet').in(1.6)]],
  ['Welche stimmt?', 'Alle Erklärungen werden gemischt. Tipp an, welche du für die richtige hältst.', () => [
    ...['Mantel aus Robbenfell', 'Gipfel, der aus dem Gletscher ragt', 'Suppe aus getrocknetem Fisch'].map((t, k) => { const q = note(t, 170, 42 + k * 62, 250).in(0.3 + k * 0.35); return k === 1 ? q.big(2.2, 1.1) : q; }), tap(2.1, 250, 108)]],
  ['Punkte', 'Die richtige gefunden: zwei Punkte. Für jeden, der auf deine Erklärung hereinfällt, bekommst du einen.', () => [
    note('Mantel aus Robbenfell', 170, 54, 210), tag('von dir', 170, 90, 'dark').in(0.4), av(4, 90, 146, 46).in(0.9, 90, 260), av(8, 170, 146, 46).in(1.2, 170, 260), av(3, 250, 146, 46).in(1.5, 250, 260), text('Dreimal reingefallen: +3', 170, 192, 23).in(2.3)]],
];
F.gedanke = [
  ['Eine Aufgabe', 'Alle bekommen dieselbe Aufgabe und schreiben eine Antwort auf. Absprechen gilt nicht.', () => [
    note('Etwas Gelbes', 170, 42, 170).in(0.2, 170, -60), ...[1, 4, 'me', 8].map((k, n) => av(k, 56 + n * 76, 164, 46)), ...['Banane', 'Sonne', 'Banane', 'Taxi'].map((t, n) => hidden(t, 56 + n * 76, 110, 0.8 + n * 0.3))]],
  ['Gleiche Gedanken', 'Steht deine Antwort auch bei jemand anderem, gibt es Punkte: zu zweit drei, zu dritt zwei, ab vier einen.', () => [
    av(1, 56, 164, 46), av(4, 132, 164, 46), av('me', 208, 164, 46), av(8, 284, 164, 46), note('Banane', 56, 108, 66).to(1.2, 132, 48), note('Banane', 208, 108, 66).to(1.2, 204, 48), note('Sonne', 132, 108, 66).out(2.2), note('Taxi', 284, 108, 66).out(2.4), tag('+3', 56, 112).in(2.9), tag('+3', 208, 112).in(3), tag('0', 132, 112, 'dark').in(3.1), tag('0', 284, 112, 'dark').in(3.2)]],
];
function hidden(t, x, y, at) { return note(t, x, y, 66).in(at); }
F.slf = [
  ['Stopp!', 'Das Alphabet läuft durch, einer ruft „Stopp!“. Mit diesem Buchstaben fängt alles an.', () => [
    ...['A', 'K', 'R', 'E'].map((c, k) => text(c, 170, 84, 80).in(0.2 + k * 0.42).out(0.45 + k * 0.42)), text('B', 170, 84, 104).in(2.1).big(2.6, 1.15), btn('Stopp!', 170, 172, 'red').big(1.9, 0.88), tap(1.8, 170, 174)]],
  ['Ausfüllen', 'Schreib in jede Zeile ein Wort. Wer zuerst fertig ist, drückt „Fertig“. Dann bleiben den anderen zehn Sekunden.', () => [
    ...[['Stadt', 'Berlin'], ['Land', 'Belgien'], ['Fluss', 'Bode'], ['Tier', 'Biber']].flatMap(([a, b], r) => [tag(a, 62, 32 + r * 40, 'paper'), note(b, 178, 32 + r * 40, 130, 'sheet').in(0.6 + r * 0.6)]), btn('Fertig', 284, 184).in(2.8).big(3.4, 0.9), tap(3.3, 284, 186), uhr(10, 294, 60, 52).in(3.8)]],
  ['Vergleichen', 'Sonst keiner hat es: zehn Punkte. Mehrere: fünf. Nur du hast etwas: zwanzig. Zweifelhaftes tippst du an.', () => [
    av(0, 46, 44, 38), note('Bremen', 140, 44, 120, 'sheet'), text('5', 250, 44, 28).in(0.9), av('me', 46, 104, 38), note('Bremen', 140, 104, 120, 'sheet'), text('5', 250, 104, 28).in(1.1), av(9, 46, 166, 38), note('Bibbelstadt', 140, 166, 120, 'sheet').wob(2.2), tap(2, 170, 168), text('0', 250, 166, 28).in(2.9), no(290, 166, 30).in(2.9)]],
];
F.malen = [
  ['Such dir ein Wort aus', 'Reihum malt einer. Drei Wörter stehen zur Wahl, schwere bringen mehr Punkte.', () => [
    ...[['Leicht', 'Fisch'], ['Mittel', 'Leuchtturm'], ['Schwer', 'Heimweh']].map(([a, b], k) => { const q = note(`<small>${a}</small>${b}`, 170, 42 + k * 64, 170).in(0.3 + k * 0.3); return k === 0 ? q.big(2, 1.1) : q; }), tap(1.9, 230, 48)]],
  ['Malen und raten', 'Du hast 80 Sekunden. Alle sehen jeden Strich sofort und tippen, was es sein könnte. Buchstaben malen gilt nicht.', () => [
    kritzel('Fisch', 122, 108, 190, 0.4, 3.4), av(7, 276, 64, 42), av(2, 276, 158, 42), say('Ballon?', 276, 26).in(1.3), say('Fisch!', 276, 114, 'gold').in(3.1), ok(306, 140, 28).in(3.6)]],
  ['Punkte', 'Wer es zuerst errät, bekommt fünf Punkte, dann vier, drei und zwei. Wer malt, bekommt einen für jeden, der es errät.', () => [
    av('me', 80, 84, 62), tag('gemalt', 80, 34, 'paper'), tag('+3', 80, 142).in(2), ...[[7, 5], [2, 4], [4, 3]].flatMap(([k, n], r) => [av(k, 200, 38 + r * 62, 44).in(0.4 + r * 0.4), text(`+${n}`, 270, 38 + r * 62, 30).in(0.6 + r * 0.4)])]],
];
F.post = [
  ['Ein Satz', 'Alle schreiben gleichzeitig einen verrückten Satz. Dann wandert er zum Nächsten.', () => [
    av('me', 60, 104, 52), note('Ein Fisch fährt Fahrrad', 186, 104, 170, 'sheet').in(0.5).to(2.8, 480, 104), arrow(120, 172, 300, 172, -8).in(2)]],
  ['Malen', 'Der Nächste malt, was da steht, ohne Buchstaben und Zahlen. Danach geht nur das Bild weiter.', () => [
    say('Ein Fisch fährt Fahrrad', 170, 24), kritzel('Fisch', 170, 124, 176, 0.4, 3.2), av(4, 44, 124, 46), arrow(272, 124, 322, 124, 0).in(3.4)]],
  ['Beschreiben', 'Wer das Bild bekommt, kennt den Satz nicht. Er schreibt auf, was er sieht. Und so weiter.', () => [
    kritzel('Fisch', 100, 100, 160), av(8, 240, 56, 48), note('Ein Goldfisch im Urlaub', 246, 130, 150, 'sheet').in(1.2), text('Aha.', 246, 186, 24).in(2.4)]],
  ['Das Album', 'Am Ende blättert ihr alles zusammen durch. Für jedes Herz bekommt der Künstler einen Punkt.', () => [
    note('Ein Fisch fährt Fahrrad', 76, 40, 128, 'sheet').in(0.3), arrow(76, 66, 104, 92, 6).in(0.8), kritzel('Fisch', 170, 112, 116).in(1), arrow(238, 128, 262, 150, -6).in(1.8), note('Ein Goldfisch im Urlaub', 260, 180, 132, 'sheet').in(2), herz(232, 62, 34).in(2.8).big(3.3, 1.4), herz(262, 80, 26).in(3.1), tag('+2', 296, 58).in(3.5)]],
];
F.wahr = [
  ['Drei Sätze', 'Jeder schreibt drei Sätze über sich selbst. Zwei sind wahr, einer ist gelogen.', () => [
    av('me', 44, 104, 52), note('Ich habe mal eine Ziege gehütet.', 206, 46, 220, 'sheet').in(0.5), note('Ich war schon in Island.', 206, 104, 220, 'sheet').in(1.4), note('Ich habe einen Onkel im Zirkus.', 206, 162, 220, 'sheet').in(2.3), ok(322, 40).in(3.2), ok(322, 98).in(3.5), no(322, 156).in(3.8)]],
  ['Die Lüge suchen', 'Deine Sätze liegen gemischt auf dem Tisch. Alle anderen tippen auf den, der gelogen sein soll.', () => [
    note('Ich war schon in Island.', 178, 44, 226, 'sheet'), note('Onkel im Zirkus', 178, 102, 226, 'sheet'), note('Eine Ziege gehütet', 178, 160, 226, 'sheet'), av(5, 36, 102, 42), av(9, 308, 160, 34).in(1.2, 380, 214), av(15, 308, 102, 34).in(1.9, 380, 214), av(2, 276, 162, 34).in(2.5, 380, 214)]],
  ['Punkte', 'Wer die Lüge findet, bekommt einen Punkt. Für jeden, der danebenliegt, bekommst du einen.', () => [
    note('Eine Ziege gehütet', 150, 52, 200, 'sheet'), ok(56, 44).in(0.8), av(9, 236, 52, 36), av(2, 270, 52, 36), note('Onkel im Zirkus', 150, 146, 200, 'red').in(1.4), av(15, 250, 146, 40), tag('+1', 292, 146).in(2.2), av('me', 306, 84, 46).in(2.6), tag('+2', 306, 40).in(3)]],
];
F.werbin = [
  ['Der Zettel', 'Auf deiner Stirn klebt ein Zettel. Alle können ihn lesen, nur du nicht.', () => [
    av('me', 170, 116, 96), note('?', 170, 74, 74, 'sheet').in(0.5, 170, -30).big(1.2, 1.1), av(3, 46, 160, 46), say('Haha!', 62, 112).in(1.8), av(11, 296, 160, 46), say('Au weia.', 276, 112).in(2.4)]],
  ['Fragen', 'Tipp eine Frage an. Bei Ja darfst du weiterfragen, bei Nein ist der Nächste dran.', () => [
    av('me', 52, 104, 60), note('Bin ich ein Tier?', 206, 40, 190, 'sheet').in(0.4), tag('Ja', 300, 72).in(1.2), note('Habe ich ein Fell?', 206, 108, 190, 'sheet').in(1.8), tag('Ja', 300, 140).in(2.6), note('Kann ich fliegen?', 206, 176, 190, 'sheet').in(3.2), no(306, 178).in(4)]],
  ['Laut fragen', 'Eigene Fragen stellst du laut. Dann tippen die anderen auf Ja, Nein oder Jein.', () => [
    av('me', 52, 70, 54), say('Hatte ich schon mal Fernsehen?', 204, 44).in(0.4), av(4, 62, 160, 42), tag('Nein', 62, 194, 'red').in(1.6), av(6, 170, 160, 42), tag('Nein', 170, 194, 'red').in(2), av(18, 278, 160, 42), tag('Jein', 278, 194, 'paper').in(2.4)]],
  ['Raten', 'Du hast eine Ahnung? Schreib den Namen hin. Je früher du es weißt, desto mehr Punkte.', () => [
    av('me', 80, 116, 84), note('?', 80, 80, 66, 'sheet').out(2.4), say('Bin ich der gestiefelte Kater?', 226, 60).in(0.6), note('Der gestiefelte Kater', 80, 80, 80, 'sheet').in(2.4), ok(240, 130).in(2.6).big(3.2), tag('+5', 290, 130).in(3.4)]],
];
const hocker = (x, y, w, c) => S.svg(`<svg viewBox="0 0 80 84"><path d="M22 26L10 80M58 26L70 80M40 28V82M14 60H66" fill="none" stroke="${K}" stroke-width="11" stroke-linecap="round"/><path d="M22 26L10 80M58 26L70 80M40 28V82M14 60H66" fill="none" stroke="#a5672c" stroke-width="5" stroke-linecap="round"/><path d="M6 16C6 4 74 4 74 16V24C74 36 6 36 6 24Z" fill="${c || '#d3372a'}" ${LN}/></svg>`, x, y, w || 46, (w || 46) * 1.05, 0, 3);
const noten = (x, y) => S.svg('<svg viewBox="0 0 60 50"><path d="M16 38V12L46 6V32" fill="none" stroke="#ffd34d" stroke-width="5" stroke-linejoin="round"/><ellipse cx="10" cy="39" rx="8" ry="6" fill="#ffd34d"/><ellipse cx="40" cy="33" rx="8" ry="6" fill="#ffd34d"/></svg>', x, y, 40, 33);
const runde = (o, a) => { const at = (w) => [170 + Math.cos(w) * 122, 108 + Math.sin(w) * 66]; o.at = at; [0.3, 0.9, 1.5, 2.1, 2.7, 3.3].forEach((t, k) => o.to(t, ...at(a + (k + 1) * 0.62))); return o; };
const lauf = (k, a, w) => runde(av(k, 170 + Math.cos(a) * 122, 108 + Math.sin(a) * 66, w || 38), a);
F.stuhl = [
  ['Im Kreis', 'Solange die Musik spielt, laufen alle um die Hocker. Finger weg vom Bildschirm.', () => [
    hocker(126, 108, 44), hocker(170, 122, 44, '#2a6fc0'), hocker(214, 108, 44, '#e3aa3e'), lauf('me', 2.6, 44), lauf(4, 4.2), lauf(9, 5.8), lauf(15, 7.4), noten(30, 30).in(0.3).wob(1), noten(310, 30).in(0.9).wob(1.4)]],
  ['Hinsetzen', 'Stoppt die Musik, tippst du sofort auf einen freien Hocker. Ist er besetzt, such den nächsten.', () => [
    hocker(80, 130, 56), hocker(170, 138, 56, '#2a6fc0'), hocker(260, 130, 56, '#e3aa3e'), text('Stopp!', 170, 34, 34).in(0.4).out(2.4), av(4, 80, 30, 44).to(1, 80, 88), av(9, 316, 60, 44).to(1.3, 260, 88), av('me', 170, 60, 46).in(1).to(2, 170, 96), tap(170, 128, 1.7)]],
  ['Raus', 'Wer keinen Hocker bekommt, ist raus. Dann kommt ein Hocker weg und die Musik spielt weiter.', () => [
    hocker(90, 128, 56), av(4, 90, 86, 44), hocker(170, 136, 56, '#2a6fc0'), av('me', 170, 94, 46), hocker(250, 128, 56, '#e3aa3e').in(0).to(3, 250, 280), av(9, 250, 86, 44).to(3, 250, 40), av(15, 312, 96, 44).in(0.5).to(1.8, 400, 240), tag('Raus', 296, 40, 'red').in(1)]],
];
F.busfahrer = [
  ['Vier Fragen', 'Rot oder Schwarz? Höher oder tiefer? Dazwischen oder außerhalb? Welche Farbe? Daneben kostet Kilometer.', () => [
    hid('H9', 70, 92, 0, 1.3).flip(1), tag('Rot', 70, 160).in(0.4), ok(96, 50).in(1.4), hid('SK', 146, 92, 0, 1.3).flip(2.2), tag('Höher', 146, 160).in(1.7), ok(172, 50).in(2.6), hid('D3', 222, 92, 0, 1.3).flip(3.4), tag('Dazwischen', 222, 160).in(2.9), no(248, 50).in(3.8), tag('+3 km', 296, 92, 'red').in(4.1), back(296, 160)]],
  ['Die Pyramide', 'Karte für Karte wird umgedreht. Hast du denselben Wert, legst du ihn ab und verschenkst Kilometer.', () => [
    ...[80, 126, 172, 218].map(x => back(x, 158, 0, 0.8)), ...[103, 149, 195].map(x => back(x, 98, 0, 0.8)), hid('C7', 126, 38, 0, 0.8).flip(0.8), back(172, 38, 0, 0.8), card('D7', 290, 170, 6).in(0).to(2, 290, 96), av('me', 296, 190, 40), tag('3 km für Uschi', 278, 34).in(2.8)]],
  ['Der Busfahrer', 'Wer am Ende die meisten Karten hat, muss fahren: viermal am Stück richtig höher oder tiefer ansagen.', () => [
    av(3, 170, 34, 46), krone(170, 8, 34, 'narr').in(0.4), card('S5', 60, 120), card('HJ', 115, 120).in(1), card('C4', 170, 120).in(2), card('D9', 225, 120).in(3), back(280, 120), tag('Höher', 115, 176).in(0.7), tag('Tiefer', 170, 176).in(1.7), tag('Höher', 225, 176).in(2.7)]],
  ['Von vorn', 'Ein Fehler kostet einen Kilometer und die Fahrt beginnt neu. Es gewinnt, wer die wenigsten Kilometer hat.', () => [
    card('S5', 60, 120).to(2.6, -60, 120), card('HJ', 115, 120).to(2.7, -60, 120), card('HA', 170, 120).in(1).to(3.4, 60, 120), no(196, 80).in(1.5).out(3), tag('+1 km', 250, 120, 'red').in(1.8), text('Zurück auf Anfang', 170, 30, 26).in(2.2)]],
];
const kugel = (n, x, y, c, w) => S.svg(`<svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="27" fill="${c}" ${LN}/><circle cx="30" cy="30" r="16" fill="#fffaf0"/><text x="30" y="38" text-anchor="middle" font-family="Grenze Gotisch" font-weight="800" font-size="23" fill="${K}">${n}</text></svg>`, x, y, w || 50, w || 50, 0, 3);
const loskarte = (x, y, w, z, st) => S.svg(`<svg viewBox="0 0 132 150"><rect x="3" y="3" width="126" height="144" rx="8" fill="#fffdf4" ${LN}/><rect x="9" y="9" width="114" height="26" rx="4" fill="#d3372a"/><text x="66" y="30" text-anchor="middle" font-family="Grenze Gotisch" font-weight="800" font-size="23" fill="#fff">Bingo</text>${z.map((n, k) => `<g transform="translate(${10 + (k % 3) * 38} ${40 + Math.floor(k / 3) * 35})"><rect width="36" height="33" rx="4" fill="${st && st.includes(k) ? '#ffe27a' : '#fff'}" stroke="#cdbd98" stroke-width="1.5"/><text x="18" y="24" text-anchor="middle" font-family="Barlow SC" font-weight="800" font-size="21" fill="${K}">${n}</text>${st && st.includes(k) ? '<circle cx="18" cy="16.500" r="13" fill="rgba(211,40,60,.62)"/>' : ''}</g>`).join('')}</svg>`, x, y, w, w * 150 / 132, 0, 2);
F.bingo = [
  ['Kugeln', 'Der Wirt zieht alle paar Sekunden eine Kugel. Steht die Zahl auf deiner Karte, tipp sie an.', () => [
    loskarte(230, 108, 146, [3, 14, 22, 7, 16, 25, 9, 18, 30]), kugel(16, 74, 60, '#2566c8', 62).in(0.4), tag('Das halbe Skatblatt', 82, 116).in(0.7), tap(230, 116, 1.6), loskarte(230, 108, 146, [3, 14, 22, 7, 16, 25, 9, 18, 30], [4]).in(2)]],
  ['Selber rufen', 'Drei in einer Reihe, auch schräg? Dann drück sofort auf Bingo. Das Spiel sagt dir nicht Bescheid.', () => [
    loskarte(110, 104, 146, [3, 14, 22, 7, 16, 25, 9, 18, 30], [2, 4, 6]), btn('Bingo!', 262, 120, 'red').in(0.7), tap(262, 124, 1.4), text('+3', 262, 58, 40).in(1.9)]],
  ['Verrufen', 'Wer ohne volle Reihe ruft, muss zwei Kugeln lang aussetzen.', () => [
    loskarte(110, 104, 146, [3, 14, 22, 7, 16, 25, 9, 18, 30], [2, 4]), btn('Bingo!', 262, 74, 'red'), tap(262, 78, 0.7), no(262, 130).in(1.2), tag('Setzt aus', 262, 176, 'red').in(1.5)]],
];
const karo = (l, f) => S.svg(`<svg viewBox="0 0 172 172"><rect x="2" y="2" width="168" height="168" rx="5" fill="#fffdf5" ${LN}/><path d="M${[14, 38, 62, 86, 110, 134, 158].map(q => `${q} 4V168M4 ${q}H168`).join('M')}" stroke="#bcd3ea" stroke-width="1.2"/>${(f || []).map(([x, y, c]) => `<rect x="${17 + x * 48}" y="${17 + y * 48}" width="42" height="42" fill="${c}" opacity=".35"/>`).join('')}${l.map(([x, y, a, b, c]) => `<path d="M${14 + x * 48} ${14 + y * 48}L${14 + a * 48} ${14 + b * 48}" stroke="${c}" stroke-width="6" stroke-linecap="round"/>`).join('')}${[0, 1, 2, 3].flatMap(x => [0, 1, 2, 3].map(y => `<circle cx="${14 + x * 48}" cy="${14 + y * 48}" r="4.6" fill="${K}"/>`)).join('')}</svg>`, 118, 107, 190, 190, 0, 2);
const BL = '#2456b8', RO = '#d2322a', K3 = [[0, 0, 1, 0, BL], [0, 0, 0, 1, RO], [1, 0, 1, 1, BL], [2, 1, 3, 1, RO], [1, 2, 1, 3, BL]];
F.kaestchen = [
  ['Ein Strich', 'Reihum zeichnet jeder einen Strich zwischen zwei Punkte. Finger aufs Papier, schieben, loslassen.', () => [
    karo(K3.slice(0, 3)), av('me', 276, 70, 54), av(8, 276, 150, 44), tap(166, 78, 1), karo(K3.slice(0, 4)).in(1.6)]],
  ['Kästchen zu', 'Wer den vierten Strich setzt, bekommt das Kästchen und ist gleich noch mal dran.', () => [
    karo(K3), av('me', 276, 90, 58), tap(72, 78, 0.9), karo(K3.concat([[0, 1, 1, 1, BL]]), [[0, 0, BL]]).in(1.5), tag('+1, noch mal!', 276, 150).in(1.8)]],
  ['Aufpassen', 'Hat ein Kästchen schon zwei Striche, setz nicht den dritten. Den vierten macht sonst der Nächste.', () => [
    karo([[1, 1, 2, 1, BL], [1, 1, 1, 2, RO]]), av('me', 276, 60, 46), karo([[1, 1, 2, 1, BL], [1, 1, 1, 2, RO], [2, 1, 2, 2, BL]]).in(1), no(186, 100).in(1.2).out(2.4), av(8, 276, 150, 54).in(1.8), karo([[1, 1, 2, 1, BL], [1, 1, 1, 2, RO], [2, 1, 2, 2, BL], [1, 2, 2, 2, RO]], [[1, 1, RO]]).in(2.5)]],
];
const setzer = (w, x, y, c) => S.svg(`<svg viewBox="0 0 ${w.length * 30} 40">${[...w].map((b, k) => `<rect x="${k * 30 + 2}" y="2" width="26" height="36" rx="4" fill="${b === '_' ? 'rgba(12,6,5,.6)' : c || '#fff6e2'}" stroke="${b === '_' ? '#fff6e2' : K}" stroke-width="2"/>${b === '_' ? '' : `<text x="${k * 30 + 15}" y="29" text-anchor="middle" font-family="Barlow SC" font-weight="800" font-size="25" fill="${K}">${b}</text>`}`).join('')}</svg>`, x, y, w.length * 28, 37, 0, 3);
const kippel = (n, weg) => S.svg(`<svg viewBox="0 0 140 130"><g ${weg ? 'transform="rotate(64 70 116)"' : ''}><path d="M30 10V74M104 10V74" stroke="${K}" stroke-width="14"/><path d="M30 10V74M104 10V74M30 24H104" stroke="#8a5423" stroke-width="7"/><svg x="32" y="0" width="72" height="78" viewBox="0 0 130 140">${Art.WIRT.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</svg><rect x="20" y="72" width="94" height="12" rx="3" fill="#c0803c" ${LN}/><path d="M32 84V122" stroke="${K}" stroke-width="13"/><path d="M32 84V120" stroke="#8a5423" stroke-width="7"/><path d="M92 84H108V${100}L${108 - n * 2} 103L108 106V122H92Z" fill="#a5672c" ${LN}/></g>${weg ? '' : `<path d="M${108 - n * 2} 98L138 94V110L${108 - n * 2} 107Z" fill="#dfe5ee" ${LN}/>`}</svg>`, 78, 100, 150, 139, 0, 2);
F.galgen = [
  ['Buchstaben raten', 'Wer dran ist, tippt einen Buchstaben an. Kommt er vor, gibt es Punkte und du bist noch mal dran.', () => [
    kippel(0), tag('Ein Tier', 242, 34), setzer('_____', 242, 80), setzer('E', 206, 150), tap(206, 154, 0.8), setzer('___E_', 242, 80).in(1.4), tag('+1, noch mal', 262, 180).in(1.7)]],
  ['Die Säge', 'Kommt der Buchstabe nicht vor, wird am Stuhl vom Wirt gesägt und der Nächste ist dran.', () => [
    kippel(1).out(1.5), kippel(4).in(1.5).wob(2), setzer('___E_', 242, 80), setzer('X', 206, 150), tap(206, 154, 0.7), no(250, 150).in(1.3)]],
  ['Rumms', 'Nach acht Schnitten bricht der Stuhl und alle Punkte aus der Runde sind weg. Löst das Wort vorher!', () => [
    kippel(7).out(1.2), kippel(8, 1).in(1.2), text('Rumms!', 236, 60, 36).in(1.4), tag('Punkte weg', 236, 120, 'red').in(1.9)]],
];
F.werwars = [
  ['Heimlich schreiben', 'Alle bekommen dieselbe Frage und schreiben eine Antwort. Namen stehen nicht dabei.', () => [
    note('Womit kann man dich bestechen?', 170, 38, 236, 'red'), av('me', 60, 122, 52), note('Kuchen', 60, 180, 90).in(0.8), av(6, 170, 122, 46), note('Käsebrot', 170, 180, 90).in(1.3), av(11, 280, 122, 46), note('Ein freier Montag', 280, 180, 104).in(1.7)]],
  ['Von wem ist das?', 'Eine Antwort nach der anderen erscheint. Tipp auf den, der sie geschrieben hat.', () => [
    note('Käsebrot', 170, 50, 190), av(3, 70, 140, 50), av(6, 170, 140, 50), av(11, 270, 140, 50), tap(170, 144, 1.2), ok(196, 112).in(1.8), text('+2', 170, 194, 30).in(2)]],
  ['Verstellen', 'Ist es deine eigene Antwort, bekommst du einen Punkt für jeden, der danebentippt.', () => [
    note('Kuchen', 170, 50, 190), av('me', 170, 134, 58), av(3, 64, 134, 44), no(64, 92).in(0.8), av(11, 276, 134, 44), no(276, 92).in(1.2), text('+2', 170, 190, 32).in(1.7)]],
];
const bildkarte = (g, x, y, w) => sign(g, x, y, w || 60);
F.paare = [
  ['Zwei aufdecken', 'Alle Karten liegen verdeckt. Wer dran ist, tippt zwei an.', () => [
    ...[0, 1, 2, 3].flatMap(c => [0, 1].map(r => S.svg(`<svg viewBox="0 0 60 70"><rect x="3" y="3" width="54" height="64" rx="8" fill="#22779f" stroke="#fdf3dc" stroke-width="4"/><text x="30" y="47" text-anchor="middle" font-family="Grenze Gotisch" font-weight="800" font-size="32" fill="#ffd98c">?</text></svg>`, 68 + c * 68, 62 + r * 88, 60, 70, 0, 2))), S.svg('<svg viewBox="0 0 60 70"><rect x="3" y="3" width="54" height="64" rx="8" fill="#e06a3a" stroke="#fdf3dc" stroke-width="4"/></svg>', 136, 62, 60, 70, 0, 3).in(1), bildkarte('kartoffel', 136, 62, 50).in(1.1), tap(136, 66, 0.6)]],
  ['Passt!', 'Zeigen beide dasselbe Bild, gehört dir das Paar und du bist gleich noch mal dran.', () => [
    ...[110, 230].flatMap(x => [S.svg('<svg viewBox="0 0 60 70"><rect x="3" y="3" width="54" height="64" rx="8" fill="#e06a3a" stroke="#fdf3dc" stroke-width="4"/></svg>', x, 80, 84, 98, 0, 2).in(x > 200 ? 0.8 : 0), bildkarte('kartoffel', x, 80, 70).in(x > 200 ? 0.9 : 0)]), text('=', 170, 82, 40).in(1.4), av('me', 110, 176, 46), tag('Dein Paar, noch mal!', 226, 176).in(1.7)]],
  ['Merken', 'Passen sie nicht, drehen sie sich wieder um und der Nächste ist dran. Merk dir, was wo lag.', () => [
    S.svg('<svg viewBox="0 0 60 70"><rect x="3" y="3" width="54" height="64" rx="8" fill="#e06a3a" stroke="#fdf3dc" stroke-width="4"/></svg>', 110, 80, 84, 98, 0, 2).out(2), bildkarte('kartoffel', 110, 80, 70).out(2), S.svg('<svg viewBox="0 0 60 70"><rect x="3" y="3" width="54" height="64" rx="8" fill="#3a78c9" stroke="#fdf3dc" stroke-width="4"/></svg>', 230, 80, 84, 98, 0, 2).out(2), bildkarte('maexchen', 230, 80, 70).out(2), no(170, 80).in(0.8).out(2), ...[110, 230].map(x => S.svg(`<svg viewBox="0 0 60 70"><rect x="3" y="3" width="54" height="64" rx="8" fill="#22779f" stroke="#fdf3dc" stroke-width="4"/><text x="30" y="47" text-anchor="middle" font-family="Grenze Gotisch" font-weight="800" font-size="32" fill="#ffd98c">?</text></svg>`, x, 80, 84, 98, 0, 2).in(2.1)), av(8, 170, 176, 46).in(2.4)]],
];
const koffer = (x, y, w) => S.svg(`<svg viewBox="0 0 170 104"><path d="M8 40L18 8Q20 3 26 3H144Q150 3 152 8L162 40Z" fill="#a5562a" ${LN}/><path d="M18 36L26 12H144L152 36Z" fill="#7c2f3e"/><rect x="5" y="38" width="160" height="62" rx="9" fill="#a5562a" ${LN}/><rect x="13" y="45" width="144" height="47" rx="5" fill="#6b2836"/></svg>`, x, y, w || 170, (w || 170) * 104 / 170, 0, 1);
F.koffer = [
  ['Etwas einpacken', 'Ich packe meinen Koffer und nehme mit: Wer anfängt, legt etwas hinein.', () => [
    koffer(170, 120, 200), av('me', 46, 60, 50), note('eine Tuba', 170, 40, 120, 'sheet').to(1.2, 170, 136)]],
  ['Aufzählen', 'Der Nächste tippt alles in der richtigen Reihenfolge an und packt dann etwas Neues dazu.', () => [
    koffer(170, 66, 190), av(9, 40, 60, 46), note('Tuba', 126, 82, 66, 'sheet').in(1), note('Kaktus', 200, 82, 76, 'sheet').in(2), note('Kaktus', 80, 172, 92), note('Tuba', 182, 172, 78), note('Toaster', 278, 172, 88), tap(182, 178, 0.6), tap(80, 178, 1.6)]],
  ['Vergessen?', 'Ein Fehler kostet ein Leben. Danach seht ihr noch einmal alles der Reihe nach.', () => [
    av('me', 60, 100, 60), note('Toaster', 170, 100, 100), tap(170, 106, 0.6), no(206, 72).in(1.1), S.svg('<svg viewBox="0 0 40 36"><path d="M20 34C2 22 1 10 6 5C12 0 18 4 20 9C22 4 28 0 34 5C39 10 38 22 20 34Z" fill="#e0342b" stroke="#191d2e" stroke-width="3"/></svg>', 256, 100, 42, 38), S.svg('<svg viewBox="0 0 40 36"><path d="M20 34C2 22 1 10 6 5C12 0 18 4 20 9C22 4 28 0 34 5C39 10 38 22 20 34Z" fill="#e0342b" stroke="#191d2e" stroke-width="3"/></svg>', 302, 100, 42, 38).out(1.4)]],
];
F.stiche = [
  ['Ansagen', 'Jeder schaut in seine Karten und sagt an, wie viele Stiche er macht. Die offene Karte zeigt den Trumpf.', () => [
    card('H7', 50, 62, -7), tag('Trumpf Herz', 56, 122), card('HA', 142, 150, -8), card('S9', 180, 146), card('D4', 218, 150, 8), av('me', 300, 52, 48), say('Ein Stich', 236, 104).in(0.9), av(6, 170, 36, 42), say('Null', 212, 62).in(1.7)]],
  ['Farbe bedienen', 'Wer dran ist, legt dieselbe Farbe wie der Erste. Nur wer keine hat, darf etwas anderes legen.', () => [
    av(6, 84, 34, 40), card('S6', 84, 104), card('SK', 170, 30).in(0.7).to(0.8, 170, 104), av(9, 170, 34, 40), card('S9', 256, 200).in(1.4).to(1.5, 256, 104), av('me', 256, 34, 40), ok(282, 66).in(2)]],
  ['Trumpf sticht', 'Die höchste Karte holt den Stich. Liegt ein Trumpf, holt ihn der höchste Trumpf.', () => [
    card('S6', 84, 96), card('SK', 170, 96), card('H2', 256, 96).in(0.8).big(1.4), tag('Trumpf', 256, 156).in(1.1), tag('Stich!', 256, 36).in(1.6)]],
  ['Genau treffen', 'Genau so viele Stiche wie angesagt: zehn Punkte und einen je Stich. Sonst gibt es nichts.', () => [
    av('me', 80, 74, 54), tag('2 angesagt, 2 gemacht', 194, 66), text('+12', 306, 68, 30).in(0.9), av(9, 80, 158, 48), tag('1 angesagt, 3 gemacht', 194, 156), text('0', 306, 158, 30).in(1.5)]],
];
const rot1 = (x, y, w) => S.svg(`<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="#e0332a" ${LN}/><path d="M12 15C14 11 17 9 21 9" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="4" stroke-linecap="round"/></svg>`, x, y, w || 30, w || 30, 0, 3);
F.huetchen = [
  ['Gut hinschauen', 'Der Wirt legt die rote Kugel unter einen Becher. Merk dir, unter welchen.', () => [
    rot1(170, 142, 30), becher(66, 118, 74), becher(170, 58, 74).to(1.7, 170, 118), becher(274, 118, 74), arrow(170, 204, 170, 172).out(1.7)]],
  ['Er schiebt', 'Dann tauscht er die Becher, immer schneller. Lass deinen nicht aus den Augen.', () => [
    becher(66, 118, 74).to(1.6, 170, 118), becher(170, 118, 74).to(0.4, 274, 118).to(2.6, 66, 118), becher(274, 118, 74).to(0.4, 170, 118).to(1.6, 66, 118).to(2.6, 274, 118), tag('Nicht blinzeln', 170, 36)]],
  ['Alle tippen', 'Stehen die Becher still, tippt jeder gleichzeitig. Richtig bringt zwei Punkte, der Schnellste bekommt einen dazu.', () => [
    rot1(66, 142, 30).in(2, 66, 142), becher(66, 118, 74).to(2, 66, 50), becher(170, 118, 74), becher(274, 118, 74), tap(1, 66, 122), av('me', 66, 190, 40).in(1.3), av(6, 274, 190, 40).in(1.6), ok(92, 176, 26).in(2.4), no(300, 176, 26).in(2.6), text('+3', 124, 60, 30).in(2.6)]],
];
const topfbild = (x, y, w) => S.svg(`<svg viewBox="0 0 100 90"><path d="M14 40C2 38 2 56 14 55M86 40C98 38 98 56 86 55" fill="none" ${LN}/><path d="M14 34H86L82 76C80 86 20 86 18 76Z" fill="#d9703a" ${LN}/><path d="M10 34C14 14 86 14 90 34Z" fill="#ef8a4c" ${LN}/><circle cx="50" cy="13" r="7" fill="#e3aa3e" ${LN}/></svg>`, x, y, w || 80, (w || 80) * 0.9, 0, 4);
const loeffel = (x, y, w) => S.svg(`<svg viewBox="0 0 60 120"><path d="M25 50L27 6C27 1 33 1 33 6L35 50Z" fill="#b9793c" ${LN}/><path d="M30 46C48 48 52 78 44 98C38 112 22 112 16 98C8 78 12 48 30 46Z" fill="#cf9150" ${LN}/></svg>`, x, y, w || 40, (w || 40) * 2, 0, 6);
const fleck = (x, y, c, w) => S.svg(`<svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="27" fill="${c}" opacity=".35"/><circle cx="30" cy="30" r="17" fill="${c}" opacity=".8"/></svg>`, x, y, w || 54, w || 54, 0, 1);
F.topf = [
  ['Wo steht der Topf?', 'Irgendwo auf dem Tisch steht ein Topf. Ihr habt die Augen verbunden und seht ihn nicht.', () => [
    topfbild(232, 108, 84).out(1.3), text('?', 110, 108, 54).in(1.6), text('?', 232, 108, 54).in(1.8), av('me', 170, 186, 42)]],
  ['Klopfen', 'Tipp auf den Tisch, dann schlägt dein Löffel zu. Blau ist kalt, Gelb ist warm, Rot ist heiß.', () => [
    loeffel(70, 60, 34).to(1.2, 160, 74).to(2.2, 214, 52), fleck(70, 100, '#2a6fe0').in(0.5), tag('eiskalt', 70, 146).in(0.6), fleck(160, 114, '#f2bd14').in(1.6), tag('warm', 160, 160).in(1.7), fleck(214, 92, '#ff3b1f').in(2.6), tag('heiß!', 262, 140).in(2.7)]],
  ['Topf!', 'Alle suchen gleichzeitig. Der Erste bekommt drei Punkte, der Zweite zwei, danach gibt es einen.', () => [
    topfbild(170, 92, 104).in(0.5), text('Topf!', 170, 28, 34).in(0.9), av('me', 70, 172, 44), tag('+3', 112, 172).in(1.2), av(6, 180, 172, 44), tag('+2', 222, 172).in(1.7), av(9, 278, 172, 44), tag('+1', 318, 172).in(2.2)]],
];
const see = (x, y, w, m) => S.svg(`<svg viewBox="0 0 120 120"><rect x="3" y="3" width="114" height="114" rx="10" fill="#1f6fa8" ${LN}/>${[1, 2, 3].map(k => `<path d="M${3 + k * 28.500} 3V117M3 ${3 + k * 28.500}H117" stroke="rgba(255,255,255,.28)" stroke-width="2"/>`).join('')}${m || ''}</svg>`, x, y, w, w, 0, 1);
const boot = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="11" fill="#93a3b5" stroke="${K}" stroke-width="3"/>`;
const kessel = (x, y, w, c, um) => S.svg(`<svg viewBox="-70 -84 170 160"><g${um ? ' transform="translate(30 0) scale(-1 1)"' : ''}><path d="M-34 -34C-40 -90 40 -90 34 -34" fill="none" stroke="${K}" stroke-width="12"/><path d="M-34 -34C-40 -90 40 -90 34 -34" fill="none" stroke="#e3aa3e" stroke-width="6"/><path d="M44 2C62 4 66-28 86-34L94-20C84-12 78 30 50 36Z" fill="${c}" ${LN}/><path d="M-40-28H40C66-8 66 50 44 64H-44C-66 50-66-8-40-28Z" fill="${c}" ${LN}/><path d="M-34-28C-28-46 28-46 34-28Z" fill="${c}" ${LN}/><circle cy="-47" r="7" fill="#e3aa3e" ${LN}/><path d="M-46-4C-54 14-52 38-42 50-46 30-44 8-34-12Z" fill="rgba(255,255,255,.45)"/></g></svg>`, x, y, w, w * 0.94, 0, 5);
const seil = (x, y, w, dx) => S.svg(`<svg viewBox="0 0 300 40"><path d="M4 20H296" stroke="${K}" stroke-width="15" stroke-linecap="round"/><path d="M4 20H296" stroke="#d9b071" stroke-width="9" stroke-linecap="round"/><path d="M14 24l6-8M34 24l6-8M54 24l6-8M74 24l6-8M94 24l6-8M114 24l6-8M134 24l6-8M154 24l6-8M174 24l6-8M194 24l6-8M214 24l6-8M234 24l6-8M254 24l6-8M274 24l6-8" stroke="#8a5f2c" stroke-width="3"/><path d="M150 18V-14L172 -6L150 2" fill="#ff5a3a" stroke="${K}" stroke-width="3" transform="translate(0 6)"/></svg>`, x, y, w, w * 0.134);
const balken = (x, y, w, z, m) => S.svg(`<svg viewBox="0 0 220 40"><rect x="3" y="8" width="214" height="24" rx="12" fill="#1c2412" stroke="${K}" stroke-width="4"/><rect x="${z}" y="10" width="40" height="20" rx="5" fill="#d9ff6a"/><path d="M${m} 2V38" stroke="#fff" stroke-width="6" stroke-linecap="round"/></svg>`, x, y, w, w * 0.182);
F.tau = [
  ['Zwei Mannschaften', 'Die App teilt euch auf. Rot zieht nach links, Blau nach rechts.', () => [
    seil(170, 110, 300), av(6, 44, 104, 44).in(0.3), av('me', 96, 104, 48).in(0.6), av(9, 244, 104, 44).in(0.9), av(2, 296, 104, 44).in(1.2), tag('Rot', 70, 164, 'red').in(1.6), tag('Blau', 270, 164, 'paper').in(1.8)]],
  ['Im richtigen Moment', 'Ein Strich läuft über den Balken. Tipp, wenn er im hellen Feld ist. Alle ziehen gleichzeitig.', () => [
    balken(170, 60, 250, 126, 40).out(1), balken(170, 60, 250, 126, 96).in(1).out(1.8), balken(170, 60, 250, 126, 146).in(1.8), btn('Zieh!', 170, 132).in(0.2).big(1.9, 0.9), tap(1.8, 170, 136), text('97 %', 170, 186, 28).in(2.3)]],
  ['Gemeinsam stark', 'Es zählt der Schnitt eurer Mannschaft. Mit jedem Zug wird der Strich schneller.', () => [
    seil(170, 116, 300).to(1.6, 128, 116), av(6, 44, 110, 44).to(1.6, 26, 110), av('me', 96, 110, 48).to(1.6, 66, 110), av(9, 244, 110, 44).to(1.6, 206, 110), av(2, 296, 110, 44).to(1.6, 258, 110), tag('71 %', 80, 48, 'green').in(0.6), tag('54 %', 260, 48, 'red').in(0.8), text('Ruck!', 170, 180, 30).in(1.6)]],
  ['Über die Linie', 'Zieht ihr das Seil über eure Linie, gewinnt ihr die Runde und jeder bekommt drei Punkte.', () => [
    av(6, 70, 104, 54), av('me', 140, 100, 60), krone(140, 60, 56).in(1, 140, -30), text('Gewonnen!', 252, 92, 28).in(1.3), tag('+3', 70, 156).in(1.8), tag('+3', 140, 156).in(2), tag('+1 für die meiste Kraft', 246, 146, 'paper').in(2.8)]],
];
F.kessel = [
  ['Ein Wort, zwei Dinge', 'Gesucht wird ein Wort, das zwei verschiedene Dinge heißt. Jeder Kessel beschreibt eins davon.', () => [
    kessel(70, 120, 96, '#d3372a'), kessel(270, 120, 96, '#2b6fd6', 1), say('steht im Park', 78, 40).in(0.6), say('hat einen Tresor', 256, 40).in(1.8), text('Bank', 170, 110, 32).in(3.2), tag('Sitzbank', 70, 182, 'paper').in(3.8), tag('Geldbank', 270, 182, 'paper').in(4)]],
  ['Erst schwer, dann leicht', 'Abwechselnd kommt aus jedem Kessel ein Hinweis. Mit jedem wird es leichter.', () => [
    kessel(58, 110, 86, '#d3372a'), kessel(282, 110, 86, '#2b6fd6', 1), tag('kitzelt', 148, 50, 'paper').in(0.5, 58, 80), tag('ist aus Metall', 196, 86, 'paper').in(1.5, 282, 80), tag('wächst am Vogel', 144, 122, 'paper').in(2.5, 58, 80), tag('steckt in der Matratze', 190, 158, 'paper').in(3.5, 282, 80)]],
  ['Eintippen', 'Weißt du es, tippst du das Wort ein. Falsch raten kostet nichts, versuch es so oft du willst.', () => [
    av('me', 60, 92, 60), say('Stift?', 150, 50).in(0.6).out(1.9), no(150, 84, 26).in(1.2).out(1.9), say('Feder!', 156, 56, 'gold').in(2.3), ok(222, 56).in(2.8), btn('Raten', 250, 150).in(0.2).big(2.2, 0.9), tap(2.1, 250, 152), tag('+4', 60, 146).in(3.1)]],
  ['Punkte', 'Beim ersten Hinweis gibt es sechs Punkte, beim letzten noch einen. Dann hilft dir auch der erste Buchstabe.', () => [
    ...[6, 5, 4, 3, 2, 1].map((n, k) => tag(`${n}`, 50 + k * 48, 72 + k * 5, k ? (k > 4 ? 'red' : 'paper') : 'green').in(0.3 + k * 0.3)), text('F _ _ _ _', 170, 146, 34).in(2.6)]],
];
F.schiffe = [
  ['Deine Flotte', 'Deine Schiffe liegen schon im Wasser. Gefällt dir das nicht, verteilst du sie neu.', () => [
    see(110, 104, 170, boot(7, 7, 80, 22) + boot(64, 64, 22, 50) + boot(7, 64, 22, 22)), btn('Neu verteilen', 262, 84, 'paper').in(0.4), btn('Passt so', 262, 138).in(0.7), tap(1.4, 262, 140)]],
  ['Alle feuern', 'Tipp auf ein Feld im Meer deines Nachbarn. Alle schießen gleichzeitig, keiner muss warten.', () => [
    av('me', 44, 104, 44), see(170, 104, 164), arrow(74, 104, 100, 104, 0), tap(0.8, 192, 84), peng(192, 84, 44).in(1.2), tag('Treffer!', 288, 60).in(1.4), chip(150, 124, '#d8eefb', 18).in(2.2), tag('Wasser', 288, 140, 'paper').in(2.4)]],
  ['Versenkt', 'Ein Treffer bringt einen Punkt, ein versenktes Schiff zwei dazu. Neben einem Schiff liegt nie ein zweites.', () => [
    see(130, 104, 170, boot(36, 36, 78, 22).replace('#93a3b5', '#3a4150')), peng(104, 84, 34), peng(144, 84, 34), peng(184, 84, 34).in(0.9), text('Versenkt!', 268, 74, 26).in(1.2), tag('+3', 268, 122).in(1.6)]],
  ['Wer schwimmt noch?', 'Ohne Schiffe bist du raus, und dein Jäger bekommt deinen Nachbarn als Ziel. Der Letzte gewinnt zehn Punkte extra.', () => [
    av(6, 66, 100, 50), av(9, 170, 100, 50).big(1.2, 0.8), av('me', 274, 100, 54), arrow(98, 92, 136, 92, 0).out(1.2), no(192, 72, 28).in(1.1), arrow(98, 78, 240, 78, -40).in(1.6), tag('neues Ziel', 170, 32).in(1.9)]],
];
void sign; void hid;
})(globalThis.HZ);
