// Kapitel 1: der Heizungskeller von Aas & Geier, Januar 1998.
import { Level } from '../game/level.js';
import { STL, BLK, RED, GLD, WHT, WDD, MT, SP, FAB, WD, signMat, paintMat, gCyl, gSph, gTor, gBox } from '../gfx/kit.js';
import { PI, TAU } from '../core/util.js';
import { stube } from './sets.js';
import { CALLS } from '../story/calls.js';

// Wer in den Kessel fliegt, spart Heizkosten
const ofen = (L) => (a) => { if (a.isBoss) { if (a.beaten || a.ofenT > L.time) return; a.ofenT = L.time + 2.5; L.fx.fireball(a.center, 0.9); L.sound('feuerstoss', a.center, 1); a.damage({ amount: 34, dir: L.g.player ? a.dirTo(L.g.player).clone() : a.center, kind: 'ofen', part: 'chest', push: 8, up: 2, stun: 9, from: L.g.player }); return; } if (a.isPlayer) { if (a.ofenT > L.time) return; a.ofenT = L.time + 0.8; L.sound('feuerstoss', a.center, 1); a.damage({ amount: 14, dir: a.forward().clone().negate().setZ(1), kind: 'ofen', part: 'chest', push: 8, up: 1 }); return; } if (a.verheizt || a.canHit === false) return; a.verheizt = true; L.fx.fireball(a.center, 1.3); L.sound('feuerstoss', a.center, 1); L.sound('bumm', a.center, 0.5); for (let i = 0; i < 3; i++) L.fx.puff(a.center, 0x2a2420, 0.9, 0.7, 2.4, 6, { up: 1.6 }); const by = a.lastHit && a.lastHit.from; if (!a.dead) { a.hp = 0; a.die({ kind: 'ofen', dir: a.forward().clone(), push: 0.5, clean: true, from: by }); } L.fx.after(0.12, () => { if (!a.gone) { a.keep = false; L.remove(a); } }); };

export function buildK1(game) {
  const L = new Level(game, {
    seed: 11, bg: 0x0a0b08, fog: [0x10120c, 14, 46], bounds: { x0: -26, z0: -10, x1: 20, z1: 10 },
    light: { sky: 0x8fae8a, ground: 0x3a2a18, amb: 1.1, key: 0xe8ffd0, keyK: 1.5, dir: [0.25, 1, 0.3], ext: 11 },
    env: { top: 0x3a4a34, mid: 0x1c2018, bottom: 0x1a100a, lamps: [[0xd8ffd0, 9, 0, 6, 0, 6, 0.5], [0xff7a30, 10, 0, 0.5, -7, 3, 2], [0xd8ffd0, 6, 5, 5, 3, 4, 0.4]] }, bake: 0.8, envK: 0.8, rim: 0x7a9a60, rimK: 0.9,
    grade: { exposure: 1.7, sat: 1.05, contrast: 1.10, vig: 1.0, tint: [0.98, 1.03, 0.90], shadow: [0.02, 0.07, 0.05], floor: { y: 0, k: 0.5, rough: 0.7, h: 3.55 }, bloom: 0.10 },
  });
  const k = L.kit, r = k.r;
  // Halle
  k.floor('beton', -12, -8, 12, 8); k.ceil('beton', -12, -8, 12, 8, 4.2, 3, 0x8a8a80);
  k.wall('ziegel', -12, -8, 12, -8, 4.2, { sc: 2.4 });
  k.wall('putzgruen', -12, 8, 12, 8, 4.2, { sc: 4.2 });
  k.wall('putzgruen', -12, -8, -12, 8, 4.2, { sc: 4.2, open: [{ t: 8, w: 1.6, h: 2.4 }] });
  // Trennwand zu Büro und Küche
  k.wall('putzgruen', 12, -8, 12, 8, 4.2, { sc: 4.2, open: [{ t: 3.2, w: 4.4, h: 1.9, y: 0.9 }, { t: 6.9, w: 1.2, h: 2.2 }, { t: 12, w: 1.4, h: 2.3 }] });
  k.window(12, 0.9, -4.8, PI / 2, 4.4, 1.9); k.doorframe(12, -1.1, PI / 2, 1.2, 2.2); k.doorframe(12, 4, PI / 2, 1.4, 2.3); k.doorframe(-12, 0, PI / 2, 1.6, 2.4, 0x33362e);
  // Rabatz' Büro
  k.floor('teppichrot', 12, -8, 18.5, 0); k.ceil('decke', 12, -8, 18.5, 0, 3.2, 2); k.wall('tapete', 12, -8, 18.5, -8, 4.2); k.wall('tapete', 18.5, -8, 18.5, 0, 4.2); k.wall('tapete', 18.5, 0, 12, 0, 4.2);
  k.desk(15.6, -5.4, PI, { kind: 'chef', w: 2.0, d: 0.95, big: 1.15 }); k.sofa(17.7, -2.2, -PI / 2, 2.0, 0x1a1a1e); k.safe(13.0, -7.4, 0, 0.8); k.plant(18.0, -7.4, 1.1); k.shelf(16.6, -7.75, 0, 1.6, 2.1, { wood: true, col: WDD });
  k.bild(18.36, 1.9, -5.2, -PI / 2, 1.3, 1.6, 'rabatz', (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#5a0f3a'); q.addColorStop(1, '#e06a20'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = '#d98f63'; g.beginPath(); g.ellipse(w / 2, h * 0.42, 74, 92, 0, 0, 7); g.fill(); g.fillStyle = '#241208'; g.fillRect(w / 2 - 78, h * 0.18, 156, 52); g.fillRect(w / 2 - 86, h * 0.2, 26, 190); g.fillRect(w / 2 + 60, h * 0.2, 26, 190); g.fillRect(w / 2 - 34, h * 0.49, 68, 15); g.fillStyle = '#e0559a'; g.fillRect(w / 2 - 110, h * 0.64, 220, 200); g.fillStyle = '#f0d020'; g.fillRect(w / 2 - 14, h * 0.64, 28, 160); g.fillStyle = '#fff'; g.fillRect(w / 2 - 24, h * 0.54, 48, 10); g.font = '900 34px Arial'; g.textAlign = 'center'; g.fillText('MITARBEITER', w / 2, h - 46); g.fillText('DES JAHRHUNDERTS', w / 2, h - 12); });
  k.tube(15.2, 3.05, -4, 1.2, 0, 0xffd8a0, 7, 8); k.light(15.6, 1.4, -5.2, 0x60ff90, 1.4, 4);
  // Kaffeeküche
  k.floor('bodenfliesen', 12, 0, 18.5, 8); k.ceil('decke', 12, 0, 18.5, 8, 3.2, 2); k.wall('fliesen', 18.5, 0, 18.5, 8, 4.2); k.wall('fliesen', 18.5, 8, 12, 8, 4.2); k.wall('fliesen', 12.12, 0.12, 18.5, 0.12, 4.2, { th: 0.04 });
  k.at(16.2, 0, 7.55, PI, () => { k.bx(3.6, 0.88, 0.62, 0xb9b2a0, SP, 0, 0.44, 0); k.bx(3.7, 0.05, 0.68, 0x6a6458, [0.3, 0], 0, 0.9, 0); for (let i = 0; i < 6; i++) { k.bx(0.56, 0.72, 0.02, 0xa79f8a, SP, -1.5 + i * 0.6, 0.46, 0.32); k.bx(0.02, 0.12, 0.02, STL, MT, -1.3 + i * 0.6, 0.62, 0.34); } k.bx(0.5, 0.06, 0.4, STL, [0.2, 0.9], 0.9, 0.93, 0); k.rod(0.9, 0.95, -0.15, 0.9, 1.25, -0.15, 0.015, STL, MT); k.rod(0.9, 1.25, -0.15, 0.9, 1.2, 0.05, 0.015, STL, MT); k.col(3.6, 0.92, 0.66, 0, 0, 0, 0, { low: true, kind: 'holz' }); k.bx(3.6, 0.6, 0.32, 0xb9b2a0, SP, 0, 1.95, -0.14); for (let i = 0; i < 5; i++) k.mug(-0.2 + i * 0.13, 0.925, 0.1 + (i % 2) * 0.1); });
  k.coffee(17.3, 7.5, PI, 0.93); k.cooler(12.6, 7.4, PI); k.table(14.6, 3.4, 0.55, 0.75, 0xc8b890); k.papers(14.6, 0.78, 3.4, 5, 0.3); k.mug(14.8, 0.77, 3.2);
  k.tube(15.2, 3.05, 4, 1.2, 0, 0xe8ffe8, 7, 8, { flick: 0.5 }); k.at(15.2, 0, 7.88, PI, () => k.quad(signMat('WER DEN KAFFEE HOLT,\nBLEIBT PRAKTIKANT.', { bg: '#e8dfc0', color: '#5a120e', w: 512, h: 220, border: '#5a120e' }), 1.1, 0.48, 0, 1.36, 0));
  // Eingang mit Treppe zur Straße
  k.floor('beton', -22, -2, -12, 2); k.ceil('beton', -22, -2, -12, 2, 3.2, 3, 0x77776c); k.wall('putzgruen', -22, -2, -12, -2, 3.4, { sc: 4.2 }); k.wall('putzgruen', -12, 2, -22, 2, 3.4, { sc: 4.2 });
  k.stairs(-22.0, 0, -PI / 2, 3.6, 12, 0.2, 0.3, 'beton'); k.wall('beton', -25.8, -2, -22, -2, 6, { sc: 3 }); k.wall('beton', -22, 2, -25.8, 2, 6, { sc: 3 }); k.wall('beton', -25.7, 2, -25.7, -2, 6, { sc: 3 }); k.col(0.2, 6, 4, -25.0, 2.2, 0, 0, {});
  k.at(-25.56, 2.4, 0, PI / 2, () => { k.bx(1.3, 2.2, 0.06, 0x4a5a4a, [0.4, 0.5], 0, 1.1, 0); k.quad(paintMat('strasse', 64, 64, (g) => { g.fillStyle = '#dfeaff'; g.fillRect(0, 0, 64, 64); }, { lit: 2.6 }), 1.0, 0.9, 0, 1.55, 0.05); }); k.light(-24.4, 4.4, 0, 0xc0d8ff, 9, 9);
  k.tube(-17, 3.05, 0, 1.2, PI / 2, 0xe0ffd8, 6, 8, { blink: 0.7 });
  k.at(-17, 0, -1.86, 0, () => k.quad(signMat('BEWERBER BITTE EINZELN.\nODER ALLE. EGAL.', { bg: '#d8d0b0', color: '#221a10', w: 512, h: 200, border: '#221a10' }), 1.7, 0.66, 0, 1.75, 0));
  // Kesselecke
  const fire = k.boiler(0, -6.6, 0); L.fire = fire; L.furnace = { x: 0, z: -5.5 };
  k.boiler(-4.2, -6.7, 0.0); k.boiler(4.2, -6.7, 0.0);
  k.pipe([[-11.7, 3.5, -7.6], [-6, 3.5, -7.6], [-6, 3.7, 0], [-6, 3.7, 7.7]], 0.12, 0x6a5a48); k.pipe([[-11.7, 3.2, -7.4], [11.7, 3.2, -7.4]], 0.08, 0x8a3a22); k.pipe([[6, 3.7, -7.6], [6, 3.7, 7.7]], 0.14, 0x5a6258); k.pipe([[6.5, 3.55, -7.6], [6.5, 3.55, 7.7]], 0.06, 0x9a4a2a); k.pipe([[-11.8, 3.85, 4], [11.8, 3.85, 4]], 0.09, 0x5a5a50); k.pipe([[-11.7, 0.3, 7.7], [-11.7, 3.6, 7.7]], 0.07, 0x8a3a22); k.pipe([[11.6, 0.1, -7.6], [11.6, 3.9, -7.6]], 0.10, 0x6a5a48);
  for (const [x, z] of [[-6, 2.5], [6, -2], [2, 4]]) { k.p(gTor(0.16, 0.02, 7, 18), RED, MT, x, 3.45, z, PI / 2); k.rod(x, 3.45, z, x, 3.8, z, 0.018, STL, MT); }
  // Schreibtische: zwei Reihen, zehn Telefone
  L.desks = []; for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) { const x = -8 + i * 4, z = j ? 3.2 : -1.4; k.desk(x, z, PI, { kind: 'keller', phoneCol: [0x2a2a30, 0x8a1c1c, 0x2a4a3a, 0xb0a890][r.int(0, 3)], turn: r.range(-0.3, 0.3), cell: r.int(0, 15) }); L.desks.push({ x, z }); }
  // Lampen
  for (const [x, z, o] of [[-8, -3.4, {}], [0, -2.4, {}], [8, -3.4, { flick: 0.4 }], [-8, 2.2, { blink: 0.45 }], [0, 2.8, {}], [8, 2.2, {}]]) { k.tube(x, 3.55, z, 1.5, 0, 0xdcffc8, 10, 9.5, o); k.rod(x - 0.6, 3.6, z, x - 0.6, 4.2, z, 0.008, BLK, SP); k.rod(x + 0.6, 3.6, z, x + 0.6, 4.2, z, 0.008, BLK, SP); }
  // Wände
  const post = (t, x, y, z, yaw, w, h, o) => k.at(x, 0, z, yaw, () => k.quad(signMat(t, Object.assign({ w: 512, h: Math.round(512 * h / w) }, o)), w, h, 0, y, 0));
  post('MITLEID IST EIN\nKOSTENFAKTOR.', -8.5, 2.35, 7.88, PI, 2.4, 0.9, { bg: '#7a1414', color: '#f4ead0', border: '#f4ead0' }); post('WER AUFLEGT,\nLEGT SICH SELBER AUF.', 8.6, 2.35, 7.88, PI, 2.4, 0.9, { bg: '#d8c890', color: '#1a1410' });
  post('AAS & GEIER', 0, 2.72, 7.87, PI, 3.4, 0.62, { bg: '#12100c', color: '#d9a63a', border: '#d9a63a', bw: 6 }); post('WERTPAPIERHANDEL SEIT 1961', 0, 2.26, 7.87, PI, 3.0, 0.22, { bg: '#12100c', color: '#b8b09a' });
  k.at(-3.6, 0, 7.86, PI, () => k.quad(paintMat('rangliste', 512, 512, (g, w, h) => { g.fillStyle = '#e8ece8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a8a88'; g.lineWidth = 14; g.strokeRect(0, 0, w, h); g.fillStyle = '#b0151c'; g.font = '900 46px Arial'; g.fillText('RANGLISTE KW 3', 44, 72); g.fillStyle = '#1a2a6a'; g.font = '700 32px "Comic Sans MS", cursive'; [['1. Rabatz', '212.000'], ['2. Rabatz', '188.400'], ['3. Pumpe', '1.250'], ['4. Weber (tot)', '900'], ['5. Weber (Aushilfe)', '40'], ['6. Yildiz', 'weint'], ['7. Lehmann', 'verkauft Auto'], ['8. Neuer', '?']].forEach(([a, b], i) => { g.fillText(a, 40, 136 + i * 46); g.fillText(b, 344, 136 + i * 46); }); }), 1.7, 1.7, 0, 1.75, 0));
  k.clock(3.3, 2.7, 7.86, PI, 1.4, 7, 58);
  // Gerümpel
  for (const [x, z, y, s] of [[-11.2, -6.9, 0, 1], [-10.3, -7.2, 0, 0.8], [-11.1, -6.9, 0.8, 0.8], [10.6, -6.6, 0, 1], [10.9, -5.5, 0, 0.7]]) k.crate(x, z, r.range(-0.2, 0.2), s, y, r.chance(0.6) ? 'PROSPEKTE' : null);
  k.barrel(-8.9, -7.1, 0x5a3a1a); k.barrel(8.4, -7.1, 0x3a4a5a); k.barrel(9.1, -7.3, 0x5a3a1a); k.cabinet(-11.6, 3.4, PI / 2); k.cabinet(-11.6, 3.95, PI / 2, 3); k.cabinet(-11.6, 4.5, PI / 2); k.shelf(-10, 7.7, PI, 2.0, 2.2); k.shelf(10.4, 7.7, PI, 1.8, 2.2); k.flipchart(9.6, -1.0, -PI / 2 - 0.2, 'k1'); k.leiter(-11.75, -3.5, PI / 2, 3.8); k.copier(-11.3, 6.4, PI / 2);
  for (let i = 0; i < 26; i++) k.papers(r.range(-10, 10), 0, r.range(-3.6, 6.5), 1, 0.3);
  for (const [x0, z0, x1, z1] of [[-8, -1.0, -8, 3], [-4, -1.0, -4.3, 3], [0, -1, 0.2, 3.1], [4, -1, 3.9, 3], [8, -1, 8, 3]]) k.rod(x0, 0.012, z0, x1, 0.012, z1, 0.012, BLK, FAB, 5);
  // Bewegliches
  for (const d of L.desks) L.props.add('stuhl', d.x + r.range(-0.2, 0.2), 0, d.z + 0.95, r.range(-0.5, 0.5) + PI);
  L.props.add('eimer', -5.9, 0, 2.6); L.props.add('eimer', 2.1, 0, 4.4); for (const [x, z] of [[-2.2, -3.2], [6.8, 5.4], [-9.8, 1.2], [13.9, 3.5]]) L.props.add('flasche', x, x > 13 ? 0.77 : 0, z); L.props.add('topf', -10.9, 0, 2.4); L.props.add('topf', 11.0, 0, 6.9); for (let i = 0; i < 5; i++) L.props.add('ordner', r.range(-9, 9), 0, r.range(4.6, 7), r() * TAU);
  // Wohnzimmer der Kundschaft, weit draußen
  L.seats = {}; [...Object.keys(CALLS).map((c) => [c, CALLS[c].set]), ['erna', 'bieder']].forEach(([c, set], i) => { L.seats[c] = stube(k, -27 + i * 6, 46, set); });
  L.hazard(0, -5.45, 0.75, 'ofen', { h: 1.3, fn: ofen(L) }); L.finish(); return L;
}
