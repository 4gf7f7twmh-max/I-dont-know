(function (HZ) {
'use strict';

// Hütchenspiel: Becher und Kugel in 3D, Tauschbahnen im Halbkreis
const { $, esc, stamp } = HZ.UI;
const P = HZ.Play, T = HZ.Table, A = HZ.Audio, G = HZ.Gfx, D = HZ.Dice, X = G.Thing, St = HZ.Stage;
const V = () => P.v, platz = HZ.games.huetchen.platz;
let start = 0, los = 0, auf = 0, letzt = 0, klack = -1, ver = null;
const glatt = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
function geo(L, n) {
  const U = L.U, wide = !L.port, g = Math.min((wide ? 132 : [0, 0, 0, 118, 92, 74][n]) * U, ((wide ? G.W * 0.72 : G.W - 8 * U) / n)), s = Math.min(g * (n > 4 ? 0.98 : 0.92), (wide ? 92 : 112) * U), y = L.cy + (wide ? 34 : 40) * U;
  return { s, y, at: (k) => G.toTable(L.cx + (k - (n - 1) / 2) * g, y), sx: (k) => L.cx + (k - (n - 1) / 2) * g };
}
// Der Wirt sitzt mit am Tisch und redet dazwischen
const SPRUCH = {
  zeig: ['Hier liegt sie. Seht ihr?', 'Schaut genau hin.', 'Da ist die Kleine.', 'Merkt euch den Becher.'],
  misch: ['Links, rechts, wieder links …', 'Und rum und rum …', 'Nicht einschlafen!', 'Jetzt wird es flott.', 'Alles sauber, keine Tricks.'],
  tipp: ['Na, wo ist sie?', 'Wer traut sich?', 'Ich verrate nichts.', 'Schnell, der Laden macht gleich zu.'],
  gut: ['Verflixt, gute Augen!', 'Das war zu leicht.', 'Na wartet, nächstes Mal!', 'Ihr habt geübt.'],
  schlecht: ['Ha! Wieder nichts!', 'So verdient man Geld.', 'Hinschauen, Leute!'],
};
const sagt = (v) => { const k = v.phase === 'auf' ? (v.gut.length * 2 >= v.wahl.length ? 'gut' : 'schlecht') : v.phase, l = SPRUCH[k]; return l ? l[(v.round * 3 + v.pos) % l.length] : ''; };
const legen = () => { start = los = auf = letzt = 0; klack = -1; ver = null; };
P.add('huetchen', {
  frei: true,
  must: () => { const v = V(); return v.phase === 'tipp' && v.me >= 0 && v.seats[v.me].ask && !v.seats[v.me].done; },
  turn: () => false,
  seat: (s, i) => { const v = V(); return { out: s.gone, tg: `${s.pts} P.`, done: v.phase === 'tipp' && s.done, mark: v.phase === 'auf' && v.schnell === i ? 'star' : '' }; },
  sub: () => `Runde ${V().round} von ${V().rounds}`,
  hint() {
    const v = V(), m = v.me >= 0 ? v.seats[v.me] : null;
    if (v.phase === 'zeig') return 'Merk dir den Becher.';
    if (v.phase === 'misch') return 'Nicht blinzeln.';
    if (v.phase === 'tipp') return m && m.done ? 'Mal sehen …' : 'Wo liegt die Kugel?';
    return '';
  },
  btns: () => [],
  stage() {
    const v = V();
    let h = `<div class="wirtda ${v.phase}" data-k="wirt"><div class="kopf">${HZ.Art.WIRT}</div><p data-k="sp${v.phase}${v.round}">${sagt(v)}</p></div>`;
    h += '<div class="fang huet" data-grab="becher" data-k="fang"></div>';
    if (v.phase === 'auf') for (let k = 0; k < v.n; k++) { const l = v.wahl.filter(x => x[1] === k).map(x => v.seats[x[0]].id); if (l.length) h += `<div class="hutfuss" data-k="f${k}" data-slot="${k}">${l.slice(0, 6).map(id => St.face(id)).join('')}${l.length > 6 ? `<b>+${l.length - 6}</b>` : ''}</div>`; }
    return h;
  },
  after(el) {
    const v = V(), g = geo(T.L, v.n), r = el.getBoundingClientRect();
    const w = el.querySelector('.wirtda');
    if (w) { w.style.left = T.L.cx - r.left + 'px'; w.style.top = (T.L.port ? T.L.y0 + 74 * T.L.U : g.y - g.s * 1.0) - r.top + 'px'; w.classList.toggle('neben', !T.L.port); if (!T.L.port) { w.style.left = T.L.cx - G.W * 0.40 - r.left + 'px'; } }
    for (const f of el.querySelectorAll('.hutfuss')) { f.style.left = g.sx(+f.dataset.slot) - r.left + 'px'; f.style.top = g.y + g.s * 0.34 - r.top + 'px'; f.style.width = g.s * 0.98 + 'px'; }
  },
  deco(v, L, t) {
    const U = L.U, g = geo(L, v.n), n = v.n, now = performance.now(), R = G.rot;
    if (!start) { start = now; if (v.phase === 'misch') los = now + 200; }
    const slot = Array.from({ length: n }, (_, k) => k), pos = Array.from({ length: n }, (_, k) => { const [u, w] = g.at(k); return { u, v: w, h: 0, tilt: 0, roll: 0, turn: k * 0.7 }; });
    let zuk = v.pos;                                   // Welcher Becher (Startplatz) trägt die Kugel
    if (v.phase === 'misch' && los) {
      const s = (now - los) / v.ms, k0 = Math.floor(s);
      for (let k = 0; k < Math.min(v.sw.length, Math.max(0, k0)); k++) { const [a, b] = v.sw[k], i = slot.indexOf(a), j = slot.indexOf(b); slot[i] = b; slot[j] = a; }
      for (let i = 0; i < n; i++) { const [u, w] = g.at(slot[i]); pos[i].u = u; pos[i].v = w; }
      if (k0 >= 0 && k0 < v.sw.length) {
        const [a, b, d] = v.sw[k0], i = slot.indexOf(a), j = slot.indexOf(b), f = glatt(s - k0), w = Math.sin(f * Math.PI), A0 = g.at(a), B0 = g.at(b), tief = Math.min(1.1, 0.55 + Math.abs(a - b) * 0.18) * g.s * 0.62, dir = d ? 1 : -1;
        const lean = Math.sin(f * Math.PI) * 0.14 * Math.sign(B0[0] - A0[0]);
        Object.assign(pos[i], { u: A0[0] + (B0[0] - A0[0]) * f, v: A0[1] + (B0[1] - A0[1]) * f + w * tief * dir, roll: lean });
        Object.assign(pos[j], { u: B0[0] + (A0[0] - B0[0]) * f, v: B0[1] + (A0[1] - B0[1]) * f - w * tief * dir, roll: -lean });
        if (klack !== k0) { klack = k0; A.go('whoosh', 1); A.go('tick', 0.5, v.ms / 1000 * 0.8); }
      }
    } else if (v.phase === 'tipp' || v.phase === 'auf') { for (let i = 0; i < n; i++) { slot[i] = platz(i, v.sw); const [u, w] = g.at(slot[i]); pos[i].u = u; pos[i].v = w; } }
    void zuk;
    // Heben: beim Zeigen nur der Becher mit der Kugel, beim Aufdecken erst die falschen, dann der richtige
    const heb = (i) => {
      if (v.phase === 'zeig') { const a = (now - start) / 1000; return i === v.pos ? glatt(a / 0.45) * (1 - glatt((a - 1.25) / 0.4)) : 0; }
      if (v.phase === 'auf') { const a = (now - (auf || now)) / 1000; return i === v.pos ? glatt((a - 0.75) / 0.35) : glatt((a - 0.1 - slot[i] * 0.07) / 0.35) * 0.72; }
      return 0;
    };
    const kugel = pos[v.pos], zeigt = v.phase === 'zeig' || v.phase === 'auf', kr = g.s * 0.17;
    const reihe = pos.map((p, i) => ({ p, i })).sort((a, b) => a.p.v - b.p.v);
    for (const { p, i } of reihe) {
      if (v.phase === 'tipp' && ver === null && v.me >= 0 && v.seats[v.me].ask && !v.seats[v.me].done) G.decal(p.u, p.v, 0.6, g.s * (0.66 + 0.03 * Math.sin(t * 6 + slot[i])), [1, 0.84, 0.42], 0.34, 3, 0);
      const mein = v.phase === 'tipp' ? (v.mein >= 0 ? v.mein : ver) : v.phase === 'auf' && v.me >= 0 ? (v.wahl.find(x => x[0] === v.me) || [0, -1])[1] : -1;
      if (mein === slot[i] && mein !== null) G.decal(p.u, p.v, 0.7, g.s * 0.74, v.phase === 'auf' ? (i === v.pos ? [0.35, 1, 0.5] : [1, 0.25, 0.18]) : [1, 0.84, 0.42], 0.75, 3, 0);
    }
    if (zeigt) {
      X.shade(kugel.u, kugel.v, kr * 1.5, 0, 0.75);
      if (v.phase === 'auf') G.decal(kugel.u, kugel.v, 0.9, g.s * (0.9 + 0.1 * Math.sin(t * 5)), [1, 0.72, 0.3], 0.5 * heb(v.pos), 3, 0);
      G.solid({ mesh: 'ball', mat: 0, u: kugel.u, v: kugel.v, h: kr, s: kr, r: R.id(), col: [0.86, 0.10, 0.08], par: [0.62, 0, 0, 0] });
    }
    for (const { p, i } of reihe) { const h = heb(i); D.cup({ u: p.u, v: p.v - h * g.s * 0.16, h: h * g.s * 0.86, tilt: h * 0.42, roll: p.roll, turn: p.turn }, g.s); }
    letzt = t;
  },
  items: () => [],
  grab(art, x, y, name, el) {
    if (art !== 'down') return;
    const v = V();
    if (v.me < 0 || v.phase !== 'tipp' || !v.seats[v.me].ask || v.seats[v.me].done || ver !== null) { if (v.phase === 'misch') A.go('no', 0.5); return; }
    const r = el.getBoundingClientRect(), g = geo(T.L, v.n), px = x + r.left;
    let best = 0;
    for (let k = 1; k < v.n; k++) if (Math.abs(g.sx(k) - px) < Math.abs(g.sx(best) - px)) best = k;
    ver = best;
    A.go('knock'); A.haptic(25);
    P.act({ type: 'tipp', x: best, y: Math.round(performance.now() - los) });
  },
  leave: legen,
}, {
  zeig(e) { legen(); start = performance.now(); if (e.n > 3 && (V().round === 4 || V().round === 8)) stamp(e.n === 4 ? 'Vier Becher!' : 'Fünf Becher!', { ms: 900, cls: 'soft' }); A.go('cupdown', 1, 1.5); },
  misch() { los = performance.now() + 220; klack = -1; },
  tipp() { los = performance.now(); ver = null; A.go('turn'); A.haptic(20); stamp('Wo ist sie?', { ms: 620, cls: 'soft' }); },
  auf(e, x) {
    auf = performance.now();
    A.go('drum', 0.7); A.go('cupdown', 1, 0.72);
    setTimeout(() => {
      const v = P.v;
      if (!v || v.g !== 'huetchen' || v.phase !== 'auf') return;
      const me = v.me >= 0 && e.ok.some(P.mine), mit = v.me >= 0;
      for (const id of e.ok) x.pop(id, id === e.s ? '+3' : '+2', 'good');
      if (!e.ok.length) { stamp('Keiner!\nDer Wirt grinst', { ms: 1500, cls: 'soft', sound: 'lose' }); return; }
      if (mit) stamp(me ? (P.mine(e.s) ? 'Schnellster!' : 'Richtig!') : 'Reingefallen!', { ms: 1200, cls: me ? '' : 'soft', color: me ? '#ffd34d' : '#ff7a59', sound: me ? 'sting' : 'no' });
      A.haptic(me ? [30, 30, 80] : [120]);
      if (me) { const g = geo(T.L, v.n); P.FX.confetti(P.mine(e.s) ? 90 : 45, g.sx(platz(v.pos, v.sw)), g.y); }
    }, 1080);
    setTimeout(() => P.redraw && P.redraw(), 1100);
  },
});
void $; void esc; void letzt;
})(globalThis.HZ);
