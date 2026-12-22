(function (HZ) {
'use strict';

// Käsekästchen: Karopapier, Kugelschreiberstriche, der Finger schiebt den Strich zurecht
const { esc } = HZ.UI;
const P = HZ.Play, A = HZ.Audio, T = HZ.Table, St = HZ.Stage;
const V = () => P.v, K = HZ.kasten, INK = ['#2456b8', '#d2322a', '#1f8a48', '#1d1f2b', '#c9680c', '#8a35a8'];
let hov = -1, fresh = 0;
const jit = (k, a) => ((Math.sin(k * 12.9898 + a * 78.233) * 43758.5453) % 1) * 0.5;
// Handgezogener Strich: leicht daneben, leicht gebogen
function bahn(v, k) {
  const [x, y, a, b] = K.ort(v.w, v.h, k).map(n => n * 10), q = a > x, o = [jit(k, 1), jit(k, 2), jit(k, 3), jit(k, 4)];
  return q ? `M${x - 0.6 + o[0]} ${y + o[1]}Q${(x + a) / 2} ${y + o[2] * 2.4} ${a + 0.6 + o[3]} ${b + o[0]}` : `M${x + o[0]} ${y - 0.6 + o[1]}Q${x + o[2] * 2.4} ${(y + b) / 2} ${a + o[3]} ${b + 0.6 + o[1]}`;
}
const kritzel = (x, y, s) => { let d = `M${x + 1.2} ${y + 2.4}`; for (let k = 0; k < 7; k++) d += `L${x + (k % 2 ? 1.1 + jit(s, k) : 8.8 + jit(s, k))} ${y + 1.6 + k * 1.15}`; return d; };
const dran = (v) => v.phase === 'zug' && v.cur === v.me && !v.hold && v.seats[v.me].ask && !v.seats[v.me].done;

P.add('kaestchen', {
  bare: true,
  must: () => dran(V()),
  turn: (i) => V().phase === 'zug' && V().cur === i,
  seat: (s, i) => ({ out: s.gone, tg: String(s.pts), cls: 'tinte t' + i % 6, done: false }),
  sub: () => { const v = V(); return `${[...v.b].filter(c => c === '.').length} Kästchen frei`; },
  hint() { const v = V(); return v.phase !== 'zug' ? '' : dran(v) ? (fresh && performance.now() - fresh < 2600 ? 'Dein Kästchen! Noch ein Strich.' : 'Finger aufs Papier, schieben, loslassen.') : `${P.at(v.cur)} ist dran.`; },
  stage() {
    const v = V(), n = v.e.length;
    let s = '';
    for (let b = 0; b < v.b.length; b++) if (v.b[b] !== '.') s += `<path data-k="f${b}" class="fuell" d="${kritzel((b % v.w) * 10, Math.floor(b / v.w) * 10, b)}" stroke="${INK[parseInt(v.b[b], 36) % 6]}"/>`;
    for (let k = 0; k < n; k++) if (v.e[k] !== '.') s += `<path data-k="e${k}" class="strich${k === v.last ? ' neu' : ''}" d="${bahn(v, k)}" stroke="${INK[parseInt(v.e[k], 36) % 6]}"/>`;
    for (let y = 0; y <= v.h; y++) for (let x = 0; x <= v.w; x++) s += `<circle data-k="p${x}_${y}" cx="${x * 10}" cy="${y * 10}" r="0.95"/>`;
    const wer = [...v.b].map((c, b) => (c === '.' ? '' : `<div class="kkb" data-k="b${b}" style="left:${((b % v.w) * 10 + 8) / (v.w * 10 + 6) * 100}%;top:${(Math.floor(b / v.w) * 10 + 8) / (v.h * 10 + 6) * 100}%;width:${6.4 / (v.w * 10 + 6) * 100}%">${St.face(v.seats[parseInt(c, 36)].id)}</div>`)).join('');
    return `<div class="kkp${dran(v) ? ' dran' : ''}" data-k="papier" data-grab="papier" style="--w:${v.w};--h:${v.h};--ink:${v.me >= 0 ? INK[v.me % 6] : '#000'}"><svg viewBox="-3 -3 ${v.w * 10 + 6} ${v.h * 10 + 6}">${s}<path data-k="hov" id="kkhov" class="hov" d="" stroke="${INK[Math.max(0, v.me) % 6]}"/></svg>${wer}</div>`;
  },
  after() { const e = document.getElementById('kkhov'); if (e) e.setAttribute('d', hov >= 0 && V().e[hov] === '.' ? bahn(V(), hov) : ''); },
  grab(art, x, y, name, el) {
    const v = V();
    if (name !== 'papier' || !dran(v)) { hov = -1; return; }
    if (art === 'up') { const k = hov; hov = -1; if (k >= 0 && v.e[k] === '.') { P.act({ type: 'strich', x: k }); A.go('scratch', 0.8); A.haptic(20); } P.redraw(); return; }
    const X = x / el.clientWidth * (v.w * 10 + 6) - 3, Y = y / el.clientHeight * (v.h * 10 + 6) - 3;
    let best = -1, d0 = 9;
    for (let k = 0; k < v.e.length; k++) {
      if (v.e[k] !== '.') continue;
      const [a, b, c, d] = K.ort(v.w, v.h, k).map(n => n * 10), q = Math.hypot(X - Math.max(a, Math.min(c, X)), Y - Math.max(b, Math.min(d, Y))) + Math.hypot(X - (a + c) / 2, Y - (b + d) / 2) * 0.12;
      if (q < d0) { d0 = q; best = k; }
    }
    if (best !== hov) { hov = best; if (best >= 0) { A.go('tick', 0.5); A.haptic(6); } }
    document.getElementById('kkhov').setAttribute('d', hov >= 0 ? bahn(v, hov) : '');
  },
  leave() { hov = -1; },
}, {
  strich(e, x) {
    if (!P.mine(e.p)) A.go('scratch', 0.7);
    if (!e.n) return;
    A.go('turn', 1, 0.12); x.pop(e.p, e.n > 1 ? 'Zwei auf einen Streich!' : '+1', 'say good');
    if (P.mine(e.p)) { fresh = performance.now(); A.haptic([25, 25, 60]); const q = P.spotOf(e.p); if (q) P.FX.confetti(16, q.x, q.y); }
  },
  zeit(e, x) { x.pop(e.p, 'Zu langsam', 'bad'); },
  fertig() { A.go('sting'); },
});
void esc; void T;
})(globalThis.HZ);
