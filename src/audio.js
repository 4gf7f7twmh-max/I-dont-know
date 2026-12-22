(function (HZ) {
'use strict';

// Alle Geräusche entstehen im Gerät, es wird keine Tondatei geladen.
const A = HZ.Audio = { on: true, music: false };
let ac = null, out = null, noise = null, room = null;

A.unlock = function () {
  if (!ac) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    ac = new C();
    out = ac.createDynamicsCompressor();
    out.threshold.value = -14; out.ratio.value = 5; out.connect(ac.destination);
    const n = ac.sampleRate, b = ac.createBuffer(1, n, n), d = b.getChannelData(0);
    for (let k = 0; k < n; k++) d[k] = Math.random() * 2 - 1;
    noise = b;
    // Kurzer Nachhall wie in einem kleinen Raum
    const len = Math.floor(n * 0.9), r = ac.createBuffer(2, len, n);
    for (let c = 0; c < 2; c++) { const x = r.getChannelData(c); for (let k = 0; k < len; k++) x[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / len, 3.4); }
    const v = ac.createConvolver(); v.buffer = r;
    room = ac.createGain(); room.gain.value = 0.16; room.connect(v); v.connect(out);
  }
  if (ac.state === 'suspended') ac.resume();
  if (A.music && !band) A.play(true);
};
const env = (g, t, a, peak, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
function hiss(t, type, f0, f1, q, peak, a, d, wet) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; s.loop = true; s.playbackRate.value = 0.9 + Math.random() * 0.2;
  f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + a + d);
  env(g, t, a, peak, d);
  s.connect(f); f.connect(g); g.connect(out); if (wet !== 0) g.connect(room);
  s.start(t, Math.random() * 0.8); s.stop(t + a + d + 0.05);
}
function tone(t, type, f0, f1, peak, a, d, wet, cut) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + a + d);
  env(g, t, a, peak, d);
  let n = o;
  if (cut) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; o.connect(f); n = f; }
  n.connect(g); g.connect(out); if (wet !== 0) g.connect(room);
  o.start(t); o.stop(t + a + d + 0.05);
}
const SND = {
  tick: (t) => hiss(t, 'highpass', 4200, 2600, 0.4, 0.09, 0.002, 0.03, 0),
  deal: (t) => { hiss(t, 'bandpass', 3600, 1500, 0.8, 0.17, 0.006, 0.075); hiss(t + 0.045, 'highpass', 3000, 2200, 0.3, 0.07, 0.001, 0.028, 0); },
  slap: (t, p) => { const v = p || 1; hiss(t, 'bandpass', 2400, 900, 0.7, 0.42 * v, 0.001, 0.055); hiss(t, 'highpass', 5200, 3000, 0.4, 0.16 * v, 0.001, 0.02, 0); tone(t, 'sine', 170, 62, 0.40 * v, 0.002, 0.085); },
  trump: (t) => { SND.slap(t, 1.25); tone(t, 'sine', 110, 34, 0.62, 0.003, 0.26); for (const [f, g] of [[932, 0.07], [1397, 0.05], [1865, 0.035], [2794, 0.022]]) tone(t + 0.012, 'triangle', f, f * 0.997, g, 0.004, 0.5); },
  whoosh: (t) => hiss(t, 'bandpass', 500, 1900, 0.9, 0.16, 0.09, 0.14),
  kratz: (t) => hiss(t, 'bandpass', 2600 + Math.random() * 1500, 2200, 1.1, 0.05, 0.004, 0.05, 0),
  chip: (t) => { for (let k = 0; k < 3; k++) { const f = 3000 + Math.random() * 1900, d = k * (0.028 + Math.random() * 0.02); tone(t + d, 'triangle', f, f * 0.985, 0.085, 0.001, 0.045); hiss(t + d, 'bandpass', 5200, 4800, 2, 0.06, 0.001, 0.014, 0); } },
  turn: (t) => { for (const [d, f] of [[0, 659.3], [0.11, 987.8]]) { tone(t + d, 'sine', f, f, 0.13, 0.004, 0.3); tone(t + d, 'sine', f * 3.98, f * 3.98, 0.02, 0.002, 0.07); } },
  no: (t) => { tone(t, 'square', 138, 118, 0.07, 0.003, 0.09, 0, 700); tone(t + 0.10, 'square', 118, 100, 0.07, 0.003, 0.12, 0, 700); },
  tap: (t) => { tone(t, 'sine', 620, 430, 0.055, 0.001, 0.035, 0); hiss(t, 'highpass', 5000, 4000, 0.5, 0.03, 0.001, 0.012, 0); },
  slow: (t) => { for (const d of [0, 0.5]) tone(t + d, 'sine', 1250, 1180, 0.05, 0.001, 0.04, 0); },
  knock: (t) => { for (const d of [0, 0.17]) { tone(t + d, 'sine', 260, 120, 0.5, 0.001, 0.07); hiss(t + d, 'bandpass', 900, 500, 1.4, 0.3, 0.001, 0.04); } },
  clink: (t) => { for (const [f, g] of [[2093, 0.09], [3322, 0.06], [4710, 0.035], [6271, 0.02]]) tone(t, 'sine', f, f, g, 0.001, 0.75); hiss(t, 'highpass', 7000, 5000, 0.5, 0.09, 0.001, 0.02); },
  splat: (t) => { hiss(t, 'lowpass', 1600, 160, 1.4, 0.55, 0.002, 0.17); tone(t, 'sine', 210, 55, 0.32, 0.002, 0.12); },
  splash: (t) => { hiss(t, 'bandpass', 900, 3400, 0.6, 0.3, 0.02, 0.4); hiss(t + 0.05, 'highpass', 2500, 5200, 0.4, 0.1, 0.04, 0.5); tone(t, 'sine', 320, 90, 0.2, 0.004, 0.18); },
  neon: (t) => { for (let k = 0; k < 4; k++) hiss(t + k * 0.05 + Math.random() * 0.03, 'highpass', 6000, 3500, 0.7, 0.035, 0.001, 0.012, 0); tone(t, 'sawtooth', 100, 100, 0.012, 0.02, 0.28, 0, 900); },
  shuffle: (t) => { for (let k = 0; k < 13; k++) hiss(t + k * 0.026, 'bandpass', 2600 + k * 120, 1700, 1, 0.075, 0.001, 0.022, 0); },
  sting: (t) => { for (const [d, f] of [[0, 220], [0, 277.2], [0, 329.6], [0.16, 440]]) tone(t + d, 'sawtooth', f, f, 0.075, 0.012, 0.42, 1, 1700); },
  win: (t) => { const n = [392, 493.9, 587.3, 784, 987.8, 1174.7]; n.forEach((f, k) => { tone(t + k * 0.085, 'sawtooth', f, f, 0.075, 0.008, k === 5 ? 0.9 : 0.2, 1, 2600); tone(t + k * 0.085, 'triangle', f / 2, f / 2, 0.09, 0.008, 0.2); }); for (const f of [392, 587.3, 784]) tone(t + 0.6, 'sawtooth', f, f, 0.05, 0.02, 1, 1, 1900); },
  lose: (t) => { [[0, 233, 226], [0.3, 220, 213], [0.6, 208, 200], [0.9, 196, 146]].forEach(([d, a, b], k) => { tone(t + d, 'sawtooth', a, b, 0.13, 0.03, k === 3 ? 0.85 : 0.24, 1, 780); tone(t + d, 'square', a / 2, b / 2, 0.04, 0.03, 0.24, 0, 420); }); },
  boom: (t) => { hiss(t, 'lowpass', 2600, 60, 0.7, 0.9, 0.002, 0.9); tone(t, 'sine', 130, 26, 0.95, 0.002, 0.7); hiss(t + 0.03, 'bandpass', 900, 140, 0.8, 0.5, 0.004, 0.5); for (let k = 0; k < 10; k++) hiss(t + 0.15 + Math.random() * 0.8, 'highpass', 3500, 2400, 0.8, 0.09, 0.001, 0.03, 0); },
  howl: (t) => { const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(), v = ac.createOscillator(), vg = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(610, t + 0.7); o.frequency.setValueAtTime(610, t + 1.3); o.frequency.exponentialRampToValueAtTime(300, t + 2.7); v.frequency.value = 5.2; vg.gain.value = 9; v.connect(vg); vg.connect(o.frequency); f.type = 'bandpass'; f.frequency.value = 760; f.Q.value = 1.4; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.6); g.gain.setValueAtTime(0.16, t + 1.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8); o.connect(f); f.connect(g); g.connect(out); g.connect(room); o.start(t); v.start(t); o.stop(t + 2.9); v.stop(t + 2.9); },
  bell: (t) => { for (const d of [0, 1.1]) for (const [f, g, l] of [[196, 0.20, 2.4], [392, 0.12, 1.8], [470, 0.07, 1.4], [588, 0.06, 1.1], [784, 0.04, 0.9]]) tone(t + d, 'sine', f, f * 0.998, g, 0.004, l); },
  cricket: (t) => { for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) tone(t + k * 0.5 + j * 0.055, 'sine', 4350, 4300, 0.018, 0.004, 0.03, 0); },
  dice: (t, p) => { const v = p || 1, f = 1500 + Math.random() * 900; hiss(t, 'bandpass', f * 1.5, f, 2.2, 0.34 * v, 0.001, 0.028); tone(t, 'triangle', f, f * 0.8, 0.10 * v, 0.001, 0.03); tone(t, 'sine', 240, 130, 0.16 * v, 0.001, 0.04); },
  rattle: (t) => { for (let k = 0; k < 15; k++) { const d = k * 0.058 + Math.random() * 0.03, f = 1900 + Math.random() * 1500; hiss(t + d, 'bandpass', f, f * 0.8, 3, 0.15, 0.001, 0.022); tone(t + d, 'triangle', f * 0.7, f * 0.6, 0.045, 0.001, 0.02); } },
  cupdown: (t) => { tone(t, 'sine', 210, 90, 0.5, 0.001, 0.10); hiss(t, 'bandpass', 1300, 600, 1.1, 0.34, 0.001, 0.05); SND.dice(t + 0.03, 0.4); },
  drum: (t) => { for (let k = 0; k < 16; k++) hiss(t + k * 0.052, 'bandpass', 420 + Math.random() * 80, 300, 1.2, 0.05 + 0.011 * k, 0.001, 0.045); },
  thud: (t) => { tone(t, 'sine', 95, 32, 0.8, 0.002, 0.5); hiss(t, 'lowpass', 500, 80, 0.8, 0.4, 0.002, 0.25); },
  fist: (t) => { tone(t, 'sine', 190, 88, 0.42, 0.001, 0.09); hiss(t, 'lowpass', 900, 300, 0.8, 0.22, 0.001, 0.05); },
  crowd: (t) => { for (let k = 0; k < 5; k++) { hiss(t + Math.random() * 0.12, 'bandpass', 700 + Math.random() * 900, 900 + Math.random() * 700, 2.2, 0.10, 0.09, 0.5); } for (let k = 0; k < 9; k++) hiss(t + 0.08 + Math.random() * 0.6, 'bandpass', 1900 + Math.random() * 900, 1500, 1.4, 0.10, 0.001, 0.03); },
  quiek: (t) => { for (const [d, a, b, l] of [[0, 700, 1500, 0.09], [0.10, 1500, 520, 0.26], [0.42, 620, 1100, 0.06], [0.49, 1100, 430, 0.2]]) { tone(t + d, 'sawtooth', a, b, 0.10, 0.008, l, 1, 2600); tone(t + d, 'square', a * 1.01, b * 1.01, 0.035, 0.008, l, 0, 1900); } },
  schmatz: (t) => { hiss(t, 'bandpass', 900, 3200, 3.4, 0.26, 0.05, 0.045); tone(t + 0.085, 'sine', 420, 1500, 0.22, 0.002, 0.05); hiss(t + 0.09, 'highpass', 3000, 5000, 0.6, 0.16, 0.001, 0.03); },
  patsch: (t) => { for (const d of [0, 0.20]) { hiss(t + d, 'bandpass', 1500, 520, 0.8, 0.62, 0.001, 0.07); hiss(t + d, 'highpass', 4000, 2200, 0.5, 0.2, 0.001, 0.025); tone(t + d, 'sine', 230, 90, 0.3, 0.001, 0.07); } },
  schnee: (t) => { hiss(t, 'lowpass', 1500, 380, 0.7, 0.5, 0.002, 0.10); for (let k = 0; k < 9; k++) hiss(t + 0.03 + k * 0.024, 'highpass', 5200 - k * 260, 3800, 0.8, 0.10 - k * 0.008, 0.001, 0.026, 0); },
  knall: (t) => { hiss(t, 'highpass', 1200, 700, 0.5, 0.62, 0.001, 0.05); tone(t, 'sine', 420, 80, 0.5, 0.001, 0.09); for (let k = 0; k < 12; k++) hiss(t + 0.08 + Math.random() * 0.8, 'bandpass', 3600 + Math.random() * 2600, 3000, 2, 0.045, 0.001, 0.03, 0); },
  scratch: (t, p) => { hiss(t, 'bandpass', 3400, 2300, 1.6, 0.16 * (p || 1), 0.01, 0.17); hiss(t + 0.02, 'highpass', 5200, 4200, 0.8, 0.05 * (p || 1), 0.01, 0.13); },
  saege: (t, p) => { for (let k = 0; k < 4; k++) hiss(t + k * 0.17, 'bandpass', k % 2 ? 1500 : 2300, k % 2 ? 950 : 1700, 2.6, 0.34 * (p || 1), 0.025, 0.12); },
  hupe: (t, p) => { for (const f of [277, 349]) { tone(t, 'sawtooth', f, f, 0.12 * (p || 1), 0.012, 0.16, 1, 1500); tone(t + 0.24, 'sawtooth', f, f, 0.12 * (p || 1), 0.012, 0.34, 1, 1500); } },
  flatter: (t) => { for (let k = 0; k < 16; k++) hiss(t + k * 0.042, 'bandpass', 1300 + (k % 2) * 700 + k * 40, 1100, 1.1, 0.15 - k * 0.006, 0.006, 0.026, 0); },
  burn: (t) => { hiss(t, 'lowpass', 300, 2600, 0.8, 0.34, 0.12, 0.5); for (let k = 0; k < 8; k++) hiss(t + 0.1 + Math.random() * 0.5, 'highpass', 4000, 3000, 0.8, 0.08, 0.001, 0.02, 0); },
};
// Einzelner Ton, zum Beispiel für Merkspiele
A.note = function (f, len) { if (!A.on || !ac) return; const t = ac.currentTime + 0.005; tone(t, 'triangle', f, f, 0.22, 0.008, Math.max(0.08, len)); tone(t, 'sine', f * 2, f * 2, 0.05, 0.008, Math.max(0.06, len * 0.7)); };
const lastAt = {};
A.go = function (name, p, delay) {
  if (!A.on || !ac || ac.state !== 'running' || document.hidden) return;
  const t = ac.currentTime + (delay || 0), gap = name === 'deal' || name === 'tick' ? 0.028 : 0.045;
  if (lastAt[name] && t - lastAt[name] < gap) return;
  lastAt[name] = t;
  try { SND[name](t + 0.001, p); } catch (e) { /* Ton ist nie wichtig genug für einen Absturz */ }
};

// ---------- Kneipenmusik: Kontrabass, Besen, Klavier. Wird laufend neu gespielt. ----------
let band = null;
const BLUES = [[0, 'm'], [0, 'm'], [0, 'm'], [0, '7'], [5, 'm'], [5, 'm'], [0, 'm'], [0, 'm'], [8, '7'], [7, '7'], [0, 'm'], [7, '7']];
A.play = function (on) {
  A.music = on;
  if (!on || !ac) { if (band) { clearInterval(band.iv); const g = band.g; g.gain.linearRampToValueAtTime(0.0001, ac.currentTime + 0.4); band = null; } return; }
  if (band) return;
  const g = ac.createGain(); g.gain.value = 0.0001; g.gain.linearRampToValueAtTime(0.5, ac.currentTime + 1.5); g.connect(out); g.connect(room);
  const b = band = { g, beat: 0, at: ac.currentTime + 0.2, prev: 45 };
  const q = 60 / 104, hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const pluck = (t, m, v) => { const o = ac.createOscillator(), h = ac.createGain(), f = ac.createBiquadFilter(); o.type = 'triangle'; o.frequency.value = hz(m); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(180, t + 0.4); env(h, t, 0.006, 0.34 * v, 0.46); o.connect(f); f.connect(h); h.connect(g); o.start(t); o.stop(t + 0.6); };
  const brush = (t, v, d) => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), h = ac.createGain(); s.buffer = noise; f.type = 'bandpass'; f.frequency.value = 6800; f.Q.value = 0.6; env(h, t, 0.008, 0.055 * v, d); s.connect(f); f.connect(h); h.connect(g); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.1); };
  const keys = (t, ms, v, d) => { for (const m of ms) { const o = ac.createOscillator(), h = ac.createGain(), f = ac.createBiquadFilter(); o.type = 'triangle'; o.frequency.value = hz(m) * (1 + (Math.random() - 0.5) * 0.002); f.type = 'lowpass'; f.frequency.value = 1500; env(h, t, 0.006, 0.05 * v, d); o.connect(f); f.connect(h); h.connect(g); o.start(t); o.stop(t + d + 0.1); } };
  b.iv = setInterval(() => {
    if (document.hidden) { b.at = Math.max(b.at, ac.currentTime + 0.1); return; }
    while (b.at < ac.currentTime + 0.5) {
      const bar = Math.floor(b.beat / 4) % 12, i = b.beat % 4, [root, kind] = BLUES[bar], R = 45 + root - (root > 6 ? 12 : 0), t = b.at + Math.random() * 0.006;
      const nx = 45 + BLUES[(bar + 1) % 12][0], tones = kind === 'm' ? [0, 3, 7, 10, 12] : [0, 4, 7, 10, 12];
      let m = i === 0 ? R : i === 3 ? nx - (nx > 51 ? 12 : 0) + (Math.random() < 0.5 ? 1 : -1) : R + tones[1 + Math.floor(Math.random() * 3)];
      if (m === b.prev) m += 12 * (m < 48 ? 1 : -1);
      b.prev = m;
      pluck(t, m, i === 0 ? 1 : 0.82);
      brush(t, i % 2 ? 1.15 : 0.6, i % 2 ? 0.12 : 0.2);
      if (i % 2) brush(t + q * 0.66, 0.5, 0.05);
      if (Math.random() < (i === 1 ? 0.5 : i === 3 ? 0.28 : 0.08)) keys(t + q * (Math.random() < 0.5 ? 0.66 : 0), tones.slice(1, 4).map(x => x + R + 24 - (R > 50 ? 12 : 0)), 1, 0.16 + Math.random() * 0.5);
      if (i === 0 && bar % 4 === 2 && Math.random() < 0.6) { const pent = [0, 3, 5, 6, 7, 10, 12], s = 69; let k = 3 + Math.floor(Math.random() * 3); for (let n = 0; n < 5; n++) { keys(t + q * (n * 0.5 + (n % 2 ? 0.16 : 0)), [s + pent[k]], 1.3, 0.2); k = Math.max(0, Math.min(6, k + (Math.random() < 0.6 ? -1 : 1))); } }
      b.at += q; b.beat++;
    }
  }, 120);
};
A.haptic = function (p) { if (HZ.Prefs && !HZ.Prefs.vib) return; try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* gibt es nicht überall */ } };
})(globalThis.HZ);
