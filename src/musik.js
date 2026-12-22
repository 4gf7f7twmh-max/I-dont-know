(function (HZ) {
'use strict';

// Musikbox: eigene Stücke, die das Gerät laufend selbst spielt. Es wird keine Tondatei geladen.
const A = HZ.Audio;
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const AK = { m: [0, 3, 7, 10], m6: [0, 3, 7, 9], '7': [0, 4, 7, 10], M: [0, 4, 7, 11], d: [0, 4, 7, 12] };
// "71,2 74,1 | r,3": Ton als MIDI-Nummer, Länge in Schlägen, r ist eine Pause
const noten = (s) => s.split('|').map((b) => { let at = 0; return b.trim().split(/\s+/).map((x) => { const [m, d] = x.split(','), e = { at, m: +m || 0, d: +d }; at += e.d; return e; }); });
const akkord = (x) => { const [r, k] = x.split(':'); return [+r, k || 'd']; };
const akkorde = (s) => s.trim().split(/\s+/).map(akkord);
// Zwei Akkorde in einem Takt: "48:7/53"
const doppelt = (s) => s.trim().split(/\s+/).map((x) => x.split('/').map(akkord));

// Die Spielleute für einen Tonkanal
function spielleute(ac, noise, ziele) {
  const g = ac.createGain();
  for (const z of ziele) g.connect(z);
  const env = (h, t, a, peak, d) => { h.gain.setValueAtTime(0.0001, t); h.gain.exponentialRampToValueAtTime(peak, t + a); h.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  const osz = (t, type, f, end, cut, h) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; if (cut) { const l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = cut; o.connect(l); l.connect(h); } else o.connect(h); h.connect(g); o.start(t); o.stop(end); return o; };
  const rausch = (t, type, f, q, v, d) => { const s = ac.createBufferSource(), l = ac.createBiquadFilter(), h = ac.createGain(); s.buffer = noise; l.type = type; l.frequency.value = f; l.Q.value = q; env(h, t, 0.004, v, d); s.connect(l); l.connect(h); h.connect(g); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.1); };
  return {
    g,
    bass(t, m, v) { const o = ac.createOscillator(), h = ac.createGain(), f = ac.createBiquadFilter(); o.type = 'triangle'; o.frequency.value = hz(m); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(180, t + 0.4); env(h, t, 0.006, 0.34 * v, 0.46); o.connect(f); f.connect(h); h.connect(g); o.start(t); o.stop(t + 0.6); },
    tuba(t, m, v, d) { const h = ac.createGain(); env(h, t, 0.018, 0.21 * v, d || 0.3); osz(t, 'sawtooth', hz(m), t + (d || 0.3) + 0.1, 430, h); },
    besen(t, v, d) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), h = ac.createGain(); s.buffer = noise; f.type = 'bandpass'; f.frequency.value = 6800; f.Q.value = 0.6; env(h, t, 0.008, 0.055 * v, d); s.connect(f); f.connect(h); h.connect(g); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.1); },
    klavier(t, ms, v, d) { for (const m of ms) { const h = ac.createGain(); env(h, t, 0.006, 0.05 * v, d); osz(t, 'triangle', hz(m) * (1 + (Math.random() - 0.5) * 0.002), t + d + 0.1, 1500, h); } },
    akkordeon(t, ms, v, d) { for (const m of ms) for (const c of [0.9965, 1.0035]) { const h = ac.createGain(); h.gain.setValueAtTime(0, t); h.gain.linearRampToValueAtTime(0.017 * v, t + 0.03); h.gain.setValueAtTime(0.017 * v, t + Math.max(0.04, d - 0.04)); h.gain.linearRampToValueAtTime(0, t + Math.max(0.06, d) + 0.03); osz(t, 'sawtooth', hz(m) * c, t + d + 0.12, 1900, h); } },
    glocke(t, ms, v, d) { for (const m of ms) { const h = ac.createGain(), k = ac.createGain(); env(h, t, 0.004, 0.055 * v, d); osz(t, 'sine', hz(m), t + d + 0.1, 0, h); env(k, t, 0.002, 0.012 * v, 0.12); osz(t, 'sine', hz(m) * 4, t + 0.25, 0, k); } },
    pizz(t, m, v) { const h = ac.createGain(); env(h, t, 0.003, 0.13 * v, 0.17); osz(t, 'triangle', hz(m), t + 0.3, 2400, h); },
    trommel(t, v) { const o = ac.createOscillator(), h = ac.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.12); env(h, t, 0.003, 0.4 * v, 0.2); o.connect(h); h.connect(g); o.start(t); o.stop(t + 0.3); },
    schnarre(t, v) { rausch(t, 'bandpass', 1900, 0.7, 0.13 * v, 0.11); },
    blech(t, v, d) { rausch(t, 'highpass', 7200, 0.5, 0.045 * v, d || 0.035); },
  };
}

// Zweite Stimme: der nächste Akkordton mindestens eine kleine Terz darunter
function unter(m, [r, k]) { for (let x = m - 3; x > m - 10; x--) if (AK[k].some(i => (r + i) % 12 === x % 12)) return x; return m - 12; }
const lage = (r, k, tief) => AK[k].slice(0, 3).map((i) => { let x = r + i; while (x < tief) x += 12; while (x >= tief + 12) x -= 12; return x; });

const BLUES = [[0, 'm'], [0, 'm'], [0, 'm'], [0, '7'], [5, 'm'], [5, 'm'], [0, 'm'], [0, 'm'], [8, '7'], [7, '7'], [0, 'm'], [7, '7']];
const WALZER = {
  a: noten('71,2 74,1 | 79,2 78,1 | 76,2 74,1 | 72,3 | 69,2 72,1 | 78,2 76,1 | 74,2 72,1 | 71,3 | 71,2 74,1 | 77,2 76,1 | 76,1 79,1 84,1 | 83,1 81,1 79,1 | 79,2 74,1 | 72,1 71,1 69,1 | 67,3 | 67,1 r,2'),
  ak: akkorde('43 43 50:7 50:7 50:7 50:7 43 43 43 43:7 48 48 43 50:7 43 43'),
  b: noten('76,3 | 79,1 76,1 72,1 | 74,3 | 77,1 74,1 71,1 | 71,2 74,1 | 79,2 77,1 | 76,3 | 72,1 r,2 | 76,3 | 79,1 76,1 72,1 | 77,3 | 81,1 77,1 74,1 | 74,2 79,1 | 77,1 74,1 71,1 | 72,3 | 72,1 r,2'),
  bk: akkorde('48 48 43:7 43:7 43:7 43:7 48 48 48 48 50:m 50:m 43:7 43:7 48 48'),
};
const POLKA = {
  a: noten('72,.5 77,.5 81,.5 77,.5 | 84,1 81,1 | 82,.5 79,.5 76,.5 79,.5 | 77,1 72,1 | 72,.5 77,.5 81,.5 77,.5 | 84,1 86,.5 84,.5 | 82,.5 79,.5 76,.5 72,.5 | 77,1.5 r,.5 | 86,.5 82,.5 77,.5 82,.5 | 84,.5 81,.5 77,1 | 79,.5 82,.5 79,.5 76,.5 | 77,.5 81,.5 84,1 | 86,.5 82,.5 77,.5 82,.5 | 84,.5 81,.5 77,1 | 76,.5 79,.5 82,.5 76,.5 | 77,1 r,1'),
  ak: akkorde('53 53 48:7 53 53 53 48:7 53 46 53 48:7 53 46 53 48:7 53'),
};
const RUNDE = {
  a: noten('77,1.5 76,.5 74,1 69,1 | 71,3 r,1 | 76,1.5 74,.5 72,1 67,1 | 69,3 r,1 | 77,1.5 79,.5 81,1 77,1 | 79,2 74,2 | 76,4 | r,1 70,1 72,1 76,1 | 81,2 79,1 77,1 | 80,2 77,1 74,1 | 79,2 76,1 71,1 | 73,2 76,1 79,1 | 77,1.5 76,.5 74,1 72,1 | 71,1.5 74,.5 77,1 76,1 | 72,3 r,1 | r,4'),
  ak: akkorde('50:m 43:7 48:M 45:m 50:m 43:7 48:M 48:7 53:M 53:m6 48:M 45:7 50:m 43:7 48:d 43:7'),
};
const TANGO = {
  a: noten('r,.5 76,.5 81,.5 80,.5 81,1 76,1 | 72,2 71,.5 69,.5 71,.5 72,.5 | 74,1.5 77,.5 81,1 77,1 | 76,3 r,1 | r,.5 76,.5 80,.5 83,.5 80,1 76,1 | 74,2 72,.5 71,.5 72,.5 74,.5 | 72,1.5 76,.5 81,1 76,1 | 69,3 r,1 | 77,2 76,.5 74,.5 76,.5 77,.5 | 81,2 77,2 | 76,2 74,.5 72,.5 74,.5 76,.5 | 81,3 r,1 | 75,1.5 78,.5 81,1 78,1 | 76,1.5 80,.5 83,1 80,1 | 81,1 76,1 72,1 76,1 | 71,1 80,1 76,1 r,1'),
  ak: akkorde('45:m 45:m 50:m 45:m 52:7 52:7 45:m 45:m 50:m 50:m 45:m 45:m 47:7 52:7 45:m 52:7'),
};
const NACHT = akkorde('53:m 49:M 56:M 51:7');

const PLATTEN = [
  { id: 'blues', name: 'Hinterzimmer-Blues', art: 'Bass, Besen und Klavier', c: '#c8372d', bpm: 104, takt: 4, form: 12, play(I, S, bar, i, t, q) {
    const [root, kind] = BLUES[bar], R = 45 + root - (root > 6 ? 12 : 0), nx = 45 + BLUES[(bar + 1) % 12][0], tones = AK[kind].concat(12);
    let m = i === 0 ? R : i === 3 ? nx - (nx > 51 ? 12 : 0) + (Math.random() < 0.5 ? 1 : -1) : R + tones[1 + Math.floor(Math.random() * 3)];
    if (m === S.prev) m += 12 * (m < 48 ? 1 : -1);
    S.prev = m;
    I.bass(t, m, i === 0 ? 1 : 0.82);
    I.besen(t, i % 2 ? 1.15 : 0.6, i % 2 ? 0.12 : 0.2);
    if (i % 2) I.besen(t + q * 0.66, 0.5, 0.05);
    if (Math.random() < (i === 1 ? 0.5 : i === 3 ? 0.28 : 0.08)) I.klavier(t + q * (Math.random() < 0.5 ? 0.66 : 0), tones.slice(1, 4).map(x => x + R + 24 - (R > 50 ? 12 : 0)), 1, 0.16 + Math.random() * 0.5);
    if (i === 0 && bar % 4 === 2 && Math.random() < 0.6) { const pent = [0, 3, 5, 6, 7, 10, 12]; let k = 3 + Math.floor(Math.random() * 3); for (let n = 0; n < 5; n++) { I.klavier(t + q * (n * 0.5 + (n % 2 ? 0.16 : 0)), [69 + pent[k]], 1.3, 0.2); k = Math.max(0, Math.min(6, k + (Math.random() < 0.6 ? -1 : 1))); } }
  } },
  { id: 'walzer', name: 'Walzer um halb drei', art: 'Akkordeon und Tuba', c: '#2f7d5a', laut: 1.5, bpm: 164, takt: 3, form: 64, play(I, S, bar, i, t, q) {
    const teil = Math.floor(bar / 16), b = bar % 16, B = teil > 1, ak = (B ? WALZER.bk : WALZER.ak)[b];
    if (i === 0) I.tuba(t, ak[0] + (b % 2 ? (ak[0] > 47 ? -5 : 7) : 0), 1, 0.34); else { I.akkordeon(t, lage(ak[0], ak[1], 59), 0.75, q * 0.45); I.besen(t, i === 2 ? 0.7 : 0.9, 0.06); }
    if (i === 0) for (const n of (B ? WALZER.b : WALZER.a)[b]) if (n.m) { const x = t + n.at * q; if (B) I.klavier(x, [n.m, n.m + 12], 1.25, n.d * q * 0.9); else I.akkordeon(x, teil % 2 ? [n.m, unter(n.m, ak)] : [n.m], 1.75, n.d * q * 0.94); }
  } },
  { id: 'polka', name: 'Der Tanzbär', art: 'Schnelle Polka, zum Mitklatschen', c: '#d8962a', laut: 1.45, bpm: 118, takt: 2, form: 32, play(I, S, bar, i, t, q) {
    const b = bar % 16, ak = POLKA.ak[b], zwei = bar > 15;
    I.tuba(t, i ? ak[0] - 5 : ak[0], 1, 0.2);
    I.akkordeon(t + q / 2, lage(ak[0], ak[1], 60), 0.8, q * 0.22);
    I.schnarre(t + q / 2, 0.55); I.blech(t, 0.6);
    if (i === 0) for (const n of POLKA.a[b]) if (n.m) I.akkordeon(t + n.at * q, zwei ? [n.m, unter(n.m, ak)] : [n.m], 1.7, n.d * q * 0.8);
    if (b === 7 || b === 15) { if (i === 1) { I.schnarre(t, 0.8); I.schnarre(t + q * 0.25, 0.6); } }
  } },
  { id: 'runde', name: 'Letzte Runde', art: 'Langsam, für nach Mitternacht', c: '#3b5aa6', laut: 1.25, bpm: 66, takt: 4, form: 32, play(I, S, bar, i, t, q) {
    const b = bar % 16, ak = RUNDE.ak[b];
    if (i === 0) { I.bass(t, ak[0], 1); I.glocke(t, AK[ak[1]].slice(1).map(x => { let y = ak[0] + x; while (y < 58) y += 12; return y; }), 0.75, q * 3.4); }
    if (i === 2) I.bass(t, ak[0] + (ak[0] > 47 ? -5 : 7), 0.8);
    if (i === 3 && Math.random() < 0.5) I.bass(t + q * 0.66, ak[0] + 12, 0.45);
    I.besen(t, i % 2 ? 0.95 : 0.5, i % 2 ? 0.2 : 0.34); I.besen(t + q * 0.66, 0.35, 0.06);
    if (i === 0) for (const n of RUNDE.a[b]) if (n.m) { const x = t + n.at * q + (Math.random() - 0.3) * 0.02; I.klavier(x, bar > 15 ? [n.m, n.m - 12] : [n.m], 1.6, Math.min(2.2, n.d * q * 1.1)); }
  } },
  { id: 'tango', name: 'Geheimsache', art: 'Tango in Moll', c: '#7a2f8f', laut: 1.55, bpm: 118, takt: 4, form: 32, play(I, S, bar, i, t, q) {
    const b = bar % 16, ak = TANGO.ak[b], hoch = bar > 15;
    if (i === 0) for (const [d, x, v] of [[0, 0, 1], [1.5, 7, 0.7], [2, 12, 0.8], [3, 7, 0.75]]) I.tuba(t + d * q, ak[0] + x - (ak[0] + x > 57 ? 12 : 0), v, 0.2);
    if (i !== 0) for (const m of lage(ak[0], ak[1], 58)) I.pizz(t, m, 0.55);
    if (i === 3) I.schnarre(t + q / 2, 0.5);
    I.blech(t, i ? 0.4 : 0.7);
    if (i === 0) for (const n of TANGO.a[b]) if (n.m) { const x = t + n.at * q; if (hoch) { I.klavier(x, [n.m, n.m - 12], 1.4, Math.max(0.16, n.d * q * 0.8)); if (n.d >= 1) I.akkordeon(x, [unter(n.m, ak)], 1, n.d * q * 0.9); } else I.akkordeon(x, [n.m], 1.8, n.d * q * (n.d < 1 ? 0.5 : 0.9)); }
  } },
  { id: 'bus', name: 'Nachtbus', art: 'Ruhiger Beat zum Nebenbeihören', c: '#1f8f9e', bpm: 82, takt: 4, form: 32, play(I, S, bar, i, t, q) {
    const ak = NACHT[bar % 4], sw = q * 0.58;
    if (i === 0 || i === 2) I.trommel(t, 1); if (i === 1 && bar % 2) I.trommel(t + sw, 0.6);
    if (i === 1 || i === 3) I.schnarre(t, 0.8);
    I.blech(t, 0.7); I.blech(t + sw, i === 3 ? 1 : 0.5, i === 3 ? 0.12 : 0.03);
    if (i === 0) { I.bass(t, ak[0] - (ak[0] > 52 ? 12 : 0), 1.1); I.glocke(t, AK[ak[1]].map((x, k) => { let y = ak[0] + x + (k ? 0 : 14); while (y < 60) y += 12; return y; }), 0.7, q * 3.6); }
    if (i === 2) I.bass(t + sw, ak[0] - (ak[0] > 52 ? 12 : 0) + 7, 0.7);
    if (i === 0 && bar % 4 === 0) { S.motiv = Array.from({ length: 4 }, () => [HZ.pick([0, 0.5, 1, 1.5, 2, 2.5, 3]), HZ.pick([65, 68, 70, 72, 75, 77])]).sort((a, b) => a[0] - b[0]); }
    if (i === 0 && bar % 2 === 0 && bar > 3 && S.motiv) for (const [d, m] of S.motiv) I.glocke(t + Math.floor(d) * q + (d % 1 ? sw : 0), [m], 1.3, q * 1.1);
  } },
];
// Alte Winterlieder als Spieluhr. Alle drei sind gemeinfrei: O Tannenbaum (1824), Stille Nacht (1818), Jingle Bells (1857)
const spieluhr = (mel, ak) => (I, S, bar, i, t, q) => {
  const l = ak[bar], a = i ? l[l.length - 1] : l[0];
  if (i === 0) { I.bass(t, a[0], 0.75); for (const n of mel[bar]) if (n.m) I.glocke(t + n.at * q, [n.m + 12, n.m + 24], 1.25, Math.max(0.5, n.d * q * 1.3)); } else I.glocke(t, lage(a[0], a[1], 60).slice(i % 2, 3), 0.42, q * 0.9);
};
const TANNE = '65,.75 65,.25 65,1 67,1 | 69,.75 69,.25 69,1.5 69,.5 | 67,.5 69,.5 70,1 64,1 |', TA = ' 53 53 48:7 ';
PLATTEN.push(
  { id: 'tanne', winter: true, name: 'O Tannenbaum', art: 'Als Spieluhr', c: '#1f7a3f', laut: 1.2, bpm: 96, takt: 3, form: 17, play: spieluhr(noten(`r,2 60,1 | ${TANNE} 67,1 65,1 60,1 | ${TANNE} 67,1 65,1 r,.5 72,.5 | 72,.5 69,.5 74,1.5 72,.5 | 72,.5 70,.5 70,1.5 70,.5 | 70,.5 67,.5 72,1.5 70,.5 | 70,.5 69,.5 69,1 60,1 | ${TANNE} 67,1 65,2`), doppelt(`53 ${TA} 48:7/53 ${TA} 48:7/53 53 48:7 48:7 53 ${TA} 48:7/53`)) },
  { id: 'nacht', winter: true, name: 'Stille Nacht', art: 'Als Spieluhr, ganz leise', c: '#27407a', laut: 1.1, bpm: 84, takt: 3, form: 24, play: spieluhr(noten('67,1.5 69,.5 67,1 | 64,3 | 67,1.5 69,.5 67,1 | 64,3 | 74,2 74,1 | 71,3 | 72,2 72,1 | 67,3 | 69,2 69,1 | 72,1.5 71,.5 69,1 | 67,1.5 69,.5 67,1 | 64,3 | 69,2 69,1 | 72,1.5 71,.5 69,1 | 67,1.5 69,.5 67,1 | 64,3 | 74,2 74,1 | 77,1.5 74,.5 71,1 | 72,3 | 76,3 | 72,1 67,1 64,1 | 67,1.5 65,.5 62,1 | 60,3 | r,3'), doppelt('48 48 48 48 43:7 43:7 48 48 53 53 48 48 53 53 48 48 43:7 43:7 48 48 48 43:7 48 48')) },
  { id: 'glocke', winter: true, name: 'Jingle Bells', art: 'Mit Schellen', c: '#c8202a', laut: 1.25, bpm: 176, takt: 4, form: 16, play: (() => { const s = spieluhr(noten('76,1 76,1 76,2 | 76,1 76,1 76,2 | 76,1 79,1 72,1.5 74,.5 | 76,4 | 77,1 77,1 77,1.5 77,.5 | 77,1 76,1 76,1 76,.5 76,.5 | 76,1 74,1 74,1 76,1 | 74,2 79,2 | 76,1 76,1 76,2 | 76,1 76,1 76,2 | 76,1 79,1 72,1.5 74,.5 | 76,4 | 77,1 77,1 77,1.5 77,.5 | 77,1 76,1 76,1 76,.5 76,.5 | 79,1 79,1 77,1 74,1 | 72,4').map(b => b.map(n => ({ at: n.at, d: n.d, m: n.m && n.m - 12 }))), doppelt('48 48 48 48 53 48 50:7 43:7 48 48 48 48 53 48 43:7 48')); return (I, S, bar, i, t, q) => { s(I, S, bar, i, t, q); I.blech(t, i % 2 ? 0.8 : 1.1, 0.07); I.blech(t + q / 2, 0.45, 0.04); }; })() },
);
A.platten = PLATTEN;
// Winterlieder stehen nur in der Winterzeit in der Kiste
A.kiste = () => PLATTEN.filter(p => !p.winter || (HZ.Winter && HZ.Winter.an()));

// Ein Spieler plant die Töne ein kleines Stück voraus
A.spieler = function (ac, noise, ziele, id, wechsel) {
  const I = spielleute(ac, noise, ziele), S = { prev: 45 }, P = { g: I.g, at: 0, beat: 0, pl: PLATTEN.find(p => p.id === id) || PLATTEN[0] };
  P.tick = (bis) => {
    while (P.at < bis) {
      const pl = P.pl, q = 60 / pl.bpm, takt = Math.floor(P.beat / pl.takt);
      pl.play(I, S, takt % pl.form, P.beat % pl.takt, P.at + Math.random() * 0.006, q);
      P.at += q; P.beat++;
      if (wechsel && P.beat >= pl.takt * pl.form * (pl.form < 20 ? 3 : 1)) { const l = A.kiste(); P.pl = l[(l.indexOf(pl) + 1) % l.length]; P.beat = 0; P.at += 1.2; P.g.gain.setValueAtTime(0.5 * (P.pl.laut || 1), P.at - 0.05); if (P.neu) P.neu(P.pl); }
    }
  };
  return P;
};

let band = null;
A.play = function (on) {
  A.music = on;
  const k = A.kanal();
  if (!on || !k) { if (band) { clearInterval(band.iv); const g = band.P.g, ac = band.ac; g.gain.cancelScheduledValues(ac.currentTime); g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), ac.currentTime); g.gain.linearRampToValueAtTime(0.0001, ac.currentTime + 0.3); setTimeout(() => g.disconnect(), 700); band = null; } return; }
  if (band) return;
  const { ac, noise, out, room } = k, id = (HZ.Prefs && HZ.Prefs.platte) || 'blues', wechsel = id === 'alle';
  const P = A.spieler(ac, noise, [out, room], wechsel ? HZ.pick(A.kiste()).id : id, wechsel);
  P.g.gain.value = 0.0001; P.g.gain.linearRampToValueAtTime(0.5 * (P.pl.laut || 1), ac.currentTime + 1);
  P.at = ac.currentTime + 0.15;
  P.neu = () => { if (A.onplatte) A.onplatte(); };
  band = { P, ac, iv: setInterval(() => {
    if (document.hidden) { P.at = Math.max(P.at, ac.currentTime + 0.1); return; }
    if (P.at < ac.currentTime - 0.2) P.at = ac.currentTime + 0.05;
    P.tick(ac.currentTime + 0.5);
  }, 120) };
};
A.spielt = () => (band ? band.P.pl.id : '');
A.auflegen = function (id) { if (HZ.Prefs) HZ.Prefs.platte = id; if (band) A.play(false); A.play(true); };
})(globalThis.HZ);
