(function (HZ) {
'use strict';

// Tauziehen: das Seil mit beiden Mannschaften, darunter der Balken fürs Timing
const { esc, stamp } = HZ.UI;
const P = HZ.Play, T = HZ.Table, A = HZ.Audio, St = HZ.Stage;
const V = () => P.v, NAME = ['Rot', 'Blau'];
let schuss = null, raf = 0, tick0 = 0;
const lauf = (v) => Math.max(0, Math.min(1, (P.span() - P.left() - v.vor) / v.dauer));
const kann = () => { const v = V(); return v.phase === 'zieh' && v.me >= 0 && v.seats[v.me].ask && !v.seats[v.me].done && !schuss && !v.hold; };
function renne() {
  const v = V(), e = document.querySelector('.taktm');
  if (!e || !v || v.g !== 'tau' || v.phase !== 'zieh') { raf = 0; return; }
  if (!schuss) e.style.left = lauf(v) * 100 + '%';
  raf = requestAnimationFrame(renne);
}
// Plätze am Seil: vom Seilende zur Mitte, abwechselnd davor und dahinter
function reihe(v, t) {
  const l = v.team.map((x, i) => (x === t && !v.seats[i].gone ? i : -1)).filter(i => i >= 0), n = l.length, je = Math.min(12, 37 / Math.max(1, n));
  return l.map((i, k) => { const d = 11 + (k + 0.5) * je, kr = v.kraft && v.kraft[i]; return `<div class="zieher z${t}${i === v.me ? ' ich' : ''}${k % 2 && n > 3 ? ' hint' : ''}" data-k="z${i}" style="left:${t ? 50 + d : 50 - d}%;--d:${(k % 3) * 0.11}s">${kr !== undefined && kr !== null ? `<b class="kr${kr > 74 ? ' gut' : ''}">${kr}</b>` : ''}${St.face(v.seats[i].id)}${n < 5 ? `<span>${i === v.me ? 'Du' : esc(P.at(i))}</span>` : ''}</div>`; }).join('');
}

P.add('tau', {
  must: kann,
  turn: () => false,
  seat: (s, i) => { const v = V(); return { out: s.gone, tg: s.pts ? `${s.pts} P.` : '', cls: '', done: v.phase === 'zieh' && s.done, mark: v.phase === 'sieg' && v.best === i ? 'star' : '' }; },
  sub: () => `Runde ${V().round} von ${V().rounds}`,
  btns() { const v = V(); return v.phase === 'sieg' ? St.more(v) : []; },
  hint() {
    const v = V(), t = v.me >= 0 ? v.team[v.me] : -1;
    if (v.phase === 'auf') return t < 0 ? 'Gleich geht es los.' : 'Tipp, wenn der Strich im hellen Feld ist.';
    if (v.phase === 'zieh') return kann() ? 'Warte auf das helle Feld …' : '';
    return '';
  },
  stage() {
    const v = V(), t = v.me >= 0 ? v.team[v.me] : -1, z = v.phase, m = v.mit;
    const kopf = z === 'sieg' ? `<div class="stagehead" data-k="tks">${v.sieg < 0 ? 'Unentschieden' : `Team ${NAME[v.sieg]} gewinnt!`}${v.best >= 0 ? `<small>Am stärksten: ${v.best === v.me ? 'du' : esc(P.at(v.best))}, im Schnitt ${v.schnitt} %</small>` : ''}</div>`
      : `<div class="tauteam" data-k="tkt"><b class="t0">Rot${z === 'ruck' ? ` ${m[0]} %` : ''}</b><span>${t < 0 ? 'gegen' : `Du ziehst nach ${t ? 'rechts' : 'links'}`}</span><b class="t1">Blau${z === 'ruck' ? ` ${m[1]} %` : ''}</b></div>`;
    const balken = z === 'sieg' ? '' : `<div class="takt${z === 'zieh' ? ' an' : ''}" data-k="takt"><i class="taktz" style="left:${(v.zone[0] - v.zone[1]) * 100}%;width:${v.zone[1] * 200}%"></i><i class="taktm" style="left:${(schuss ? schuss.x : z === 'zieh' ? lauf(v) : 0) * 100}%"></i></div>`;
    const knopf = z === 'sieg' || v.me < 0 ? '' : `<div class="hauruck${kann() ? '' : ' zu'}${schuss ? (schuss.k > 74 ? ' gut' : schuss.k > 30 ? '' : ' mies') : ''}" data-grab="tau" data-k="hau" role="button" aria-label="Ziehen">${schuss && z !== 'auf' ? `${schuss.k} %` : z === 'zieh' ? 'Zieh!' : z === 'auf' ? 'Hau …' : 'Ruck!'}</div>`;
    return `${kopf}<div class="tau ${z}" data-k="tau" style="--x:${v.x / v.ziel}"><u class="tl"></u><u class="tm"></u><u class="tr"></u><div class="tauzug"><div class="seil"></div><div class="wimpel"></div>${reihe(v, 0)}${reihe(v, 1)}</div></div>${balken}${knopf}`;
  },
  after() { if (V().phase === 'zieh' && !raf) raf = requestAnimationFrame(renne); },
  grab(art, x, y) {
    if (art !== 'down' || !kann()) return;
    const v = V(), p = lauf(v), d = Math.abs(p - v.zone[0]), w = v.zone[1], k = Math.round(d <= w ? 100 - 24 * d / w : Math.max(0, 74 - (d - w) * 240));
    if (p <= 0) return;
    schuss = { x: p, k };
    A.go(k > 74 ? 'fist' : 'knock', 0.9); A.haptic(k > 74 ? [30, 20, 60] : 15);
    P.act({ type: 'zieh', x: k });
    P.redraw();
  },
  leave() { schuss = null; cancelAnimationFrame(raf); raf = 0; },
}, {
  auf() { schuss = null; A.go('drum', 0.7); const v = V(), t = v.me >= 0 ? v.team[v.me] : -1; stamp(t < 0 ? 'Tauziehen' : `Team ${NAME[t]}`, { ms: 1300, cls: 'soft' }); A.haptic(20); },
  zieh() { schuss = null; A.go('slow', 0.7); tick0 = performance.now(); },
  ruck(e) { A.go('thud', 0.8); const q = document.querySelector('.tau'); if (q) { const r = q.getBoundingClientRect(); for (const s of [0.16, 0.84]) P.FX.dust({ x: r.left + r.width * s, y: r.top + r.height * 0.84, z: 0 }, 7); } if (Math.abs(e.m[0] - e.m[1]) > 25) HZ.Gfx.shake = 4; },
  sieg(e) { const v = V(), ich = v.me >= 0 && v.team[v.me] === e.t; A.go(e.t < 0 ? 'no' : ich || v.me < 0 ? 'win' : 'lose'); A.go('crowd', 0.5, 0.2); if (e.t >= 0) { const q = document.querySelector('.tau'); if (q) { const r = q.getBoundingClientRect(); P.FX.confetti(90, r.left + r.width * (e.t ? 0.8 : 0.2), r.top + r.height * 0.4); } } if (ich) A.haptic([40, 30, 90]); },
});
void T; void tick0;
})(globalThis.HZ);
