(function (HZ) {
'use strict';

// Teekesselchen: zwei Emaillekessel in 3D, die mit jedem Hinweis stärker dampfen
const { esc, stamp, toast } = HZ.UI;
const P = HZ.Play, T = HZ.Table, A = HZ.Audio, G = HZ.Gfx, X = G.Thing, St = HZ.Stage;
const V = () => P.v, FARBE = [[0.74, 0.11, 0.07], [0.08, 0.27, 0.58]];
let platz = [], hops = [0, 0], glut = [0, 0], dampf = 0, letzter = 0;
const rat = () => { const v = V(); return v.phase === 'rate' && v.me >= 0 && v.seats[v.me].ask && !v.got.includes(v.me) && !v.hold; };
const seite = (k, l, bed, v) => `<div class="tkessel k${k}" data-k="tk${k}"><div class="tkplatz"></div><div class="tkliste"><b class="tkname">${bed ? esc(bed) : `Kessel ${k + 1}`}</b>${l.map((t, i) => `<div class="tkinfo${v.phase === 'rate' && 2 * i + k + 1 === v.n ? ' neu' : ''}" data-k="ti${v.round}x${k}x${i}">${esc(t)}</div>`).join('')}</div></div>`;

P.add('kessel', {
  must: rat,
  turn: () => false,
  seat: (s, i) => { const v = V(); return { out: s.gone, tg: s.pts ? `${s.pts} P.` : '', done: v.got.includes(i), mark: v.phase === 'zeig' && v.got[0] === i ? 'star' : '' }; },
  sub: () => `Wort ${V().round} von ${V().rounds}`,
  btns() { const v = V(); return v.phase === 'zeig' ? St.more(v) : []; },
  hint() { const v = V(); return v.phase !== 'rate' ? '' : v.me >= 0 && v.got.includes(v.me) ? 'Erraten! Nichts verraten.' : v.n > 1 ? '' : 'Beide Kessel meinen dasselbe Wort.'; },
  stage() {
    const v = V(), z = v.phase === 'zeig', me = v.me >= 0 && v.got.includes(v.me);
    let kopf;
    if (z) kopf = `<div class="stagehead" data-k="loes${v.round}">${esc(v.word)}<small>${v.got.length ? `${v.got.length} Mal erraten` : 'Keiner ist draufgekommen'}</small></div>`;
    else kopf = `<div class="tkopf" data-k="kopf">${St.clock('uhr' + v.ph)}<div><div class="tktitel">Mein Teekesselchen …</div><div class="tkwert">${me ? `Es ist: <b>${esc(v.word)}</b>` : v.mask ? `<span class="luecke">${[...v.mask].map(c => `<i>${c === '_' ? '' : esc(c)}</i>`).join('')}</span>` : `Jetzt richtig: <b>${7 - v.n} ${v.n === 6 ? 'Punkt' : 'Punkte'}</b>`}</div></div></div>`;
    const wer = z && v.got.length ? `<div class="whos ${v.got.length > 5 ? 'many' : ''}" data-k="got">${v.got.slice(0, 10).map((i) => `<div class="who hot" data-k="g${i}">${St.face(v.seats[i].id)}<span>${esc(P.at(i))}</span><b class="n">+${v.gain[i] || 0}</b></div>`).join('')}</div>` : '';
    return `${kopf}<div class="tkessels" data-k="ks">${seite(0, v.a, v.ba, v)}${seite(1, v.b, v.bb, v)}</div>${wer}${!z && rat() ? St.input({ k: 'rate', send: 'rate', max: 40, ph: 'Welches Wort?', label: 'Raten' }).replace('data-send', 'data-stay="1" data-send') : ''}`;
  },
  after(el) { platz = [...el.querySelectorAll('.tkplatz')].map(q => { const r = q.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height, r.height, r.width]; }); },
  deco(v, L, t) {
    const dt = Math.min(0.1, t - letzter || 0.016); letzter = t; dampf -= dt;
    const puff = dampf < 0;
    if (puff) dampf = G.lite ? 0.16 : 0.07;
    platz.forEach(([x, y, h, w], k) => {
      const s = Math.min(h * 0.92, w * 0.62), [a, b] = G.toTable(x, y - h * 0.30), z = v.phase === 'zeig';
      const kraft = z ? 1 : Math.max(0, (v.n - k) / 6), an = !z && (v.n - 1) % 2 === k;
      hops[k] = Math.max(0, hops[k] - dt * 1.6); glut[k] += ((an ? 1 : 0.25) - glut[k]) * Math.min(1, dt * 5);
      const ruck = hops[k] > 0 ? Math.abs(Math.sin(hops[k] * 19)) * 0.13 * hops[k] : Math.max(0, Math.sin(t * 31 + k * 2)) * 0.018 * kraft;
      G.decal(a, b, 0.4, s * 1.5, [1, 0.5, 0.18], 0.42 * glut[k], 3, 0);
      const m = X.kessel(a, b, s, k ? Math.PI + 0.35 : -0.35, FARBE[k], ruck);
      if (puff && kraft > 0.05 && Math.random() < 0.35 + kraft * 0.6) { const p = G.fromTable(m[0], m[1], m[2]); G.emit({ x: p[0], y: p[1], z: 40, vx: (k ? -1 : 1) * (16 + Math.random() * 20) * L.U, vy: -(34 + 44 * kraft + Math.random() * 16) * L.U, vz: 0, g: -8, d: 0.9, r: (4 + 3 * kraft) * L.U, gr: (15 + 15 * kraft) * L.U, c: [0.94, 0.95, 1], a: 0.10 + 0.13 * kraft, life: 0.9 + Math.random() * 0.8, kind: 10, m1: 0.5, fade: 'in' }); }
    });
  },
  items: () => [],
  leave() { platz = []; hops = [0, 0]; },
}, {
  tipp(e) { const k = (e.n - 1) % 2; hops[k] = 1; A.go(e.n === 1 ? 'turn' : 'clink', 0.8); if (e.n === 1) stamp(`${V().round}. Wort`, { ms: 700, cls: 'soft' }); if (e.n === 6) toast('Letzter Hinweis!'); },
  rate(e, x) { x.pop(e.p, `${e.t}?`, 'say'); A.go('tick'); if (P.mine(e.p)) A.haptic(12); },
  nah(e, x) { if (P.mine(e.p)) { toast('Ganz nah dran! Achte auf die Schreibweise.'); A.go('neon'); A.haptic([20, 20, 20]); } else x.pop(e.p, 'fast!', 'say'); },
  hat(e, x) { x.pop(e.p, `+${e.x}`, 'good'); A.go('sting'); if (P.mine(e.p)) { stamp(e.x > 4 ? 'Stark!' : 'Erraten!', { ms: 900, cls: 'soft' }); const q = P.spotOf(e.p); if (q) P.FX.confetti(e.x > 4 ? 80 : 40, q.x, q.y); A.haptic([20, 30, 50]); } },
  zeig(e) { hops = [1, 1]; A.go('pfiff'); if (!e.n) A.go('lose', 0.5, 0.5); },
});
void T;
})(globalThis.HZ);
