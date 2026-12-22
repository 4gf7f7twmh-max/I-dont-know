(function (HZ) {
'use strict';

// Topfschlagen: dunkler Tisch, der Kochlöffel hinterlässt glühende Flecken, der Topf taucht erst beim Treffer auf
const { esc, stamp } = HZ.UI;
const P = HZ.Play, T = HZ.Table, A = HZ.Audio, G = HZ.Gfx, X = G.Thing, St = HZ.Stage, R = G.rot;
const V = () => P.v, { stufe, WORT } = HZ.games.topf;
const GLUT = [[0.12, 0.30, 1], [0.16, 0.42, 1], [0.20, 0.78, 0.86], [1, 0.72, 0.14], [1, 0.26, 0.06], [0.4, 1, 0.45]];
const HEX = ['#2a5fd0', '#2a6fe0', '#3d9aa8', '#e0a02a', '#ff4a24', '#46d070'];
let schlag = null, sperre = 0, offen = 0, zeigt = 0;
function geo(L) { const U = L.U, s = Math.min(G.W - 22 * U, L.y1 - L.y0 - (L.port ? 26 : 8) * U, 420 * U), cy = (L.y0 + L.y1) / 2 + (L.port ? 6 : 2) * U; return { x: L.cx - s / 2, y: cy - s / 2, s, at: (x, y) => G.toTable(L.cx - s / 2 + x * s, cy - s / 2 + y * s) }; }
const frei = () => { schlag = null; sperre = 0; offen = 0; zeigt = 0; };
const suche = () => { const v = V(); return v.phase === 'such' && v.me >= 0 && v.seats[v.me].ask && !v.fund.includes(v.me); };

P.add('topf', {
  frei: true,
  must: suche,
  turn: () => false,
  seat: (s, i) => { const v = V(), h = v.warm[i], n = v.fund.indexOf(i), such = v.phase === 'such'; return { out: s.gone, tg: such ? (n >= 0 ? `${n + 1}.` : h >= 0 ? WORT[h] : '') : `${s.pts} P.`, cls: such ? (n >= 0 ? 'k5' : h >= 0 ? 'k' + h : '') : '', done: false, mark: v.phase === 'zeig' && n === 0 ? 'star' : '' }; },
  sub: () => `Runde ${V().round} von ${V().rounds}`,
  hint() {
    const v = V(), n = v.fund.indexOf(v.me);
    if (v.phase === 'bereit') return 'Der Topf wird versteckt.';
    if (v.phase === 'zeig') return '';
    if (n >= 0) return n ? `Gefunden als ${n + 1}. Die anderen suchen noch.` : 'Du warst zuerst da!';
    if (v.fund.length) return 'Schnell, die Zeit läuft ab!';
    return v.meine.length ? '' : 'Tipp auf den Tisch und such den Topf.';
  },
  btns: () => [],
  stage() {
    const v = V(), l = v.meine[v.meine.length - 1], an = suche();
    return `<div class="topffeld ${an ? '' : 'zu'}" data-grab="topf" data-k="feld"></div>${an && l ? `<div class="gradzahl" data-k="g${v.zahl[v.me]}" style="--c:${HEX[l[2]]}">${WORT[l[2]]}</div>` : ''}${v.phase === 'zeig' && !v.fund.length ? '<div class="stagehead" data-k="kein">Keiner hat ihn gefunden</div>' : ''}`;
  },
  after(el) {
    const g = geo(T.L), r = el.getBoundingClientRect(), f = el.querySelector('.topffeld'), z = el.querySelector('.gradzahl');
    if (f) Object.assign(f.style, { left: g.x - r.left + 'px', top: g.y - r.top + 'px', width: g.s + 'px', height: g.s + 'px' });
    if (z) Object.assign(z.style, { left: T.L.cx - r.left + 'px', top: g.y - r.top + 10 * T.L.U + 'px' });
  },
  deco(v, L, t) {
    const g = geo(L), U = L.U, now = performance.now(), da = v.ort && (v.phase === 'zeig' || v.fund.includes(v.me) || v.me < 0), dunkel = v.phase === 'such' && !da, s = Math.min(118 * U, g.s * 0.34);
    G.tintTo = v.over ? [1, 1, 1] : dunkel ? [0.30, 0.34, 0.52] : v.phase === 'bereit' ? [0.55, 0.58, 0.78] : [1, 1, 1];
    v.meine.forEach(([x, y, h], k) => {
      const [a, b] = g.at(x, y), neu = k === v.meine.length - 1, c = GLUT[h], f = neu ? 1 : 0.30 + 0.45 * (k / v.meine.length), r = g.s * (0.10 + h * 0.012);
      G.decal(a, b, 0.6 + k * 0.01, r * (neu ? 1.7 + 0.1 * Math.sin(t * 7) : 1.35), c, (dunkel ? 0.62 : 0.4) * f, 3, 0);
      G.decal(a, b, 0.7 + k * 0.01, r * 0.55, [Math.min(1, c[0] + 0.4), Math.min(1, c[1] + 0.35), Math.min(1, c[2] + 0.3)], 0.55 * f, 3, 0);
    });
    if (da) {
      const [a, b] = g.at(v.ort[0], v.ort[1]);
      if (!zeigt) zeigt = now;
      const e = (now - zeigt) / 1000, sprung = e < 0.5 ? 1 + 0.22 * Math.sin(Math.min(1, e / 0.5) * Math.PI) : 1;
      offen += ((e > 0.25 ? 1 : 0) - offen) * 0.16;
      G.decal(a, b, 0.5, s * (1.35 + 0.08 * Math.sin(t * 4)), [1, 0.68, 0.28], 0.55, 3, 0);
      X.topf(a, b, s * sprung, offen);
      if (Math.random() < 0.05) { const p = G.fromTable(a, b, s * 0.7); P.FX.stars(p[0], p[1], 2, [1, 0.8, 0.4]); }
    }
    // Der Löffel schwebt über dem letzten Schlag und saust beim nächsten herunter
    if (v.me >= 0 && v.phase !== 'zeig' && !v.fund.includes(v.me)) {
      const l = schlag || { x: 0.5, y: 0.5, at: -9999 }, a = (now - l.at) / 1000, [p, q] = g.at(l.x, l.y), S = 132 * U;
      const h = a < 0.07 ? 0.5 * (1 - a / 0.07) : a < 0.42 ? Math.sin((a - 0.07) / 0.35 * Math.PI / 2) * 0.42 : 0.42 + Math.sin(t * 2.6) * 0.03, w = a < 0.42 ? 0 : Math.sin(t * 2.1) * 0.05;
      X.loeffel(p, q, h * S, S, R.mul(R.z(-0.55 + w), R.x(0.42 - h * 0.5)));
    }
  },
  items: () => [],
  grab(art, x, y, name, el) {
    if (art !== 'down' || !suche()) return;
    const now = performance.now(), r = el.getBoundingClientRect(), a = Math.max(0, Math.min(1, x / r.width)), b = Math.max(0, Math.min(1, y / r.height));
    if (now < sperre) return;
    sperre = now + 330;
    schlag = { x: a, y: b, at: now };
    A.go('fist', 0.8); A.haptic(18);
    P.act({ type: 'klopf', x: Math.round(a * 1000) / 1000, y: Math.round(b * 1000) / 1000 });
  },
  leave: () => { frei(); G.tintTo = [1, 1, 1]; },
}, {
  bereit() { frei(); A.go('cupdown'); A.go('clink', 0.5, 0.3); },
  such() { A.go('turn'); A.haptic(30); stamp('Such!', { ms: 600, cls: 'soft' }); },
  klopf(e) { if (P.mine(e.p)) { const v = V(), g = geo(T.L), l = v.meine[v.meine.length - 1]; if (l) P.FX.ring({ x: g.x + l[0] * g.s, y: g.y + l[1] * g.s }, g.s * 0.17, GLUT[e.h], 0.9); if (e.h === 4) { A.go('trump', 0.6); A.haptic([20, 20, 40]); } else if (e.h === 3) A.go('tap'); } else A.go('knock', 0.25); },
  fund(e, x) {
    const me = P.mine(e.p);
    A.go('bell'); x.pop(e.p, `${e.n}. +${Math.max(1, 4 - e.n)}`, 'good');
    if (me) { stamp('Topf!', { ms: 1100, sound: 'sting' }); A.haptic([40, 30, 90]); const v = V(), g = geo(T.L), o = v.ort || [0.5, 0.5]; P.FX.confetti(e.n === 1 ? 110 : 50, g.x + o[0] * g.s, g.y + o[1] * g.s); G.shake = 6; }
    else if (e.n === 1 && suche()) { stamp(`${P.nm(e.p)}\nhat ihn!`, { ms: 900, cls: 'soft' }); A.go('slow'); }
  },
  zeig(e) { A.go('drum', 0.6); if (!e.l.length) A.go('lose', 0.6); },
});
void esc; void St; void stufe;
})(globalThis.HZ);
