(function (HZ) {
'use strict';

// Schnick, Schnack, Schnuck: Fäuste schütteln, Zeichen zeigen, Fans sammeln
const { esc, stamp } = HZ.UI;
const P = HZ.Play, T = HZ.Table, A = HZ.Audio, G = HZ.Gfx, St = HZ.Stage;
const V = () => P.v;
const S = 'stroke="#101833" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"', skin = '#f3c79b', cuff = (c) => `<path d="M-20 34h40l4 16h-48Z" fill="${c}" ${S}/>`;
const HAND = {
  s: (c) => `<svg viewBox="-50 -50 100 100">${cuff(c)}<path d="M-28 20C-36 6-36-14-27-20c5-5 14-4 16 1 3-8 16-8 18-1 4-6 14-5 16 2 8-1 12 6 11 14l-1 12C33 26 20 36 4 36h-9C-16 36-24 32-28 20Z" fill="${skin}" ${S}/><path d="M-11-18v15M7-17v14M23-14v12" fill="none" ${S}/><path d="M-27 4C-10-4 10-2 12 9c-2 10-22 9-32 6" fill="${skin}" ${S}/></svg>`,
  c: (c) => `<svg viewBox="-50 -50 100 100">${cuff(c)}<path d="M-12 4-24-36c-2-11 13-14 16-3L0-10 8-39c3-11 18-8 16 3L15 4" fill="${skin}" ${S}/><path d="M-20 22C-27 8-22-4-9-4h20c12 0 20 8 16 22-2 13-12 19-24 19S-16 33-20 22Z" fill="${skin}" ${S}/><path d="M-19 8C-8 0 8 2 9 11c-2 8-14 8-22 6" fill="${skin}" ${S}/></svg>`,
  p: (c) => `<svg viewBox="-50 -50 100 100">${cuff(c)}<path d="M-19 26C-28 14-40 6-41-3c1-8 10-7 15-1l6 7-5-33c-1-10 11-11 13-2l4 19 0-27c1-10 14-10 14 0l1 27 6-23c3-9 14-6 13 3l-4 27 7-13c5-8 14-4 11 5C37 6 34 18 27 27 20 37-10 38-19 26Z" fill="${skin}" ${S}/></svg>`,
  b: (c) => `<svg viewBox="-50 -50 100 100">${cuff(c)}<path d="M-31 6C-31-20-18-32 2-32s33 12 32 36C33 26 20 37 2 37S-31 28-31 6Z" fill="${skin}" ${S}/><ellipse cx="1" cy="-4" rx="18" ry="16" fill="#1c2b4d" ${S}/><path d="M-10-1c6 5 16 5 22 0" fill="none" stroke="#7fc6ff" stroke-width="4" stroke-linecap="round"/><path d="M-13-28c1 6 1 8 2 11M7-31c0 6 0 7-1 11M26-24c-3 5-5 7-8 10" fill="none" ${S}/></svg>`,
};
const NAME = { s: 'Stein', c: 'Schere', p: 'Papier', b: 'Brunnen' };
const WHY = { sc: 'Stein macht Schere stumpf', cp: 'Schere schneidet Papier', ps: 'Papier wickelt Stein ein', bs: 'Stein fällt in den Brunnen', bc: 'Schere fällt in den Brunnen', pb: 'Papier deckt den Brunnen zu' };
let shown = 0, timers = [];
const later = (f, ms) => timers.push(setTimeout(f, ms));
// Welches Duell zeigt die große Bühne? Das eigene, sonst das des eigenen Favoriten
function focus(v) {
  const has = (i) => v.pairs.findIndex(q => q.a === i || q.b === i);
  let k = v.me >= 0 ? has(v.me) : -1;
  if (k < 0 && v.me >= 0) k = has(v.boss[v.me]);
  return k < 0 ? 0 : k;
}
const fans = (v, i) => v.boss.filter((b, k) => b === i && k !== i && !v.seats[k].gone).length;
function side(v, q, i, left) {
  const z = v.phase !== 'wahl', open = z && (shown === v.ph || !q.neu), sign = open ? (q.a === i ? q.pa : q.pb) : i === v.me && v.my ? v.my : '', w = q.a === i ? q.wa : q.wb, n = fans(v, i), c = left ? '#2a63b0' : '#d3372a';
  const cls = open && q.win >= 0 ? (q.win === i ? 'win' : 'lose') : '';
  return `<div class="duel ${cls} ${left ? 'l' : 'r'}" data-k="d${i}">${St.face(v.seats[i].id)}<b>${esc(P.at(i))}</b><small>${n ? `${n} ${n === 1 ? 'Fan' : 'Fans'}` : 'noch keine Fans'}</small>${q.need > 1 ? `<div class="wins">${'<i class="on"></i>'.repeat(Math.min(w, q.need))}${'<i></i>'.repeat(Math.max(0, q.need - w))}</div>` : ''}<div class="fist ${z && !open ? 'shake' : ''} ${sign && !z ? 'ready' : ''}" data-k="f${v.ph}${open ? 'o' : ''}">${HAND[sign || 's'](c)}</div><span class="sg">${sign ? NAME[sign] : z ? '' : i === v.me ? 'Wähl!' : v.seats[i].done ? 'Fertig' : 'überlegt'}</span></div>`;
}
let lastHopp = 0;
P.add('schnick', {
  must: () => { const v = V(); return v.phase === 'wahl' && v.me >= 0 && v.seats[v.me].ask && !v.seats[v.me].done && !v.hold; },
  turn: () => false,
  seat: (s, i) => { const v = V(), out = v.boss[i] !== i; return { out: s.gone, tg: s.pts ? `${s.pts} P.` : '', mark: v.champ === i ? 'star' : out ? 'fan' : '', done: v.phase === 'wahl' ? s.done : false }; },
  sub: () => { const v = V(); return v.left === 2 ? 'Finale' : v.left > 2 ? `Noch ${v.left}` : ''; },
  hint() { const v = V(); if (v.phase === 'sieger') return ''; if (v.me >= 0 && v.bye === v.me) return 'Du hast Freilos und bist eine Runde weiter.'; return ''; },
  btns() {
    const v = V();
    if (v.me < 0) return [];
    if (v.phase === 'sieger') return St.more(v);
    return v.seats[v.me].ask || v.bye === v.me ? [] : [['hopp', `Für ${P.at(v.boss[v.me])} jubeln`, 'glow']];
  },
  hopp() { const n = performance.now(); if (n - lastHopp < 320) return; lastHopp = n; P.act({ type: 'hopp' }); },
  stage() {
    const v = V();
    if (v.phase === 'sieger') return `<div class="stagehead" data-k="sg">${v.champ === v.me ? 'Du gewinnst das Turnier!' : `${esc(P.at(v.champ))} gewinnt das Turnier!`}</div>${St.who(v.seats[v.champ].id, 'big')}<div class="waiting">${v.round < v.rounds ? `Turnier ${v.round} von ${v.rounds}. Gleich wird neu gelost.` : 'Das war das letzte Turnier.'}</div>`;
    const k = focus(v), q = v.pairs[k];
    if (!q) return '';
    const left = q.b === v.me || (v.me >= 0 && v.boss[v.me] === q.b && q.a !== v.me) ? q.b : q.a, right = left === q.a ? q.b : q.a, open = v.phase !== 'wahl' && (shown === v.ph || !q.neu), a = left === q.a ? q.pa : q.pb, b = left === q.a ? q.pb : q.pa;
    let mid = '';
    if (open) { const w = a === b ? '' : WHY[a + b] || WHY[b + a]; mid = `<div class="why" data-k="why${v.ph}">${a === b ? 'Gleichstand! Noch einmal.' : w}</div>`; }
    const pick = v.phase === 'wahl' && v.me >= 0 && v.seats[v.me].ask && !v.my;
    const rest = v.pairs.map((x, j) => [x, j]).filter(([, j]) => j !== k);
    return `<div class="versus" data-k="vs${q.a}_${q.b}">${side(v, q, left, true)}<div class="gegen">gegen</div>${side(v, q, right, false)}</div>${mid}`
      + (pick ? `<div class="signs" data-k="signs">${v.signs.map(x => `<button data-do="move" data-x="pick" data-y="${x}" aria-label="${NAME[x]}">${HAND[x]('#e3aa3e')}<span>${NAME[x]}</span></button>`).join('')}</div>` : '')
      + (rest.length && !pick ? `<div class="mini" data-k="mini">${rest.slice(0, 8).map(([x]) => { const o = v.phase !== 'wahl' && (shown === v.ph || !x.neu); return `<div data-k="m${x.a}_${x.b}"><span class="${o && x.win === x.a ? 'w' : o && x.win >= 0 ? 'x' : ''}">${St.face(v.seats[x.a].id)}</span><em>${o ? `${HAND[x.pa]('#2a63b0')}${HAND[x.pb]('#d3372a')}` : 'gegen'}</em><span class="${o && x.win === x.b ? 'w' : o && x.win >= 0 ? 'x' : ''}">${St.face(v.seats[x.b].id)}</span></div>`; }).join('')}</div>` : '');
  },
  leave() { timers.forEach(clearTimeout); timers = []; },
}, {
  runde(e) { A.go('shuffle'); if (e.n === 2) stamp('Finale!', { ms: 1200, sound: 'sting' }); else if (e.n > 2 && V().stage > 1) stamp(e.n <= 4 ? 'Halbfinale' : `Noch ${e.n}`, { ms: 1000, cls: 'soft' }); },
  nochmal() { stamp('Noch mal!', { ms: 700, cls: 'soft' }); },
  zeig() {
    const no = V().ph;
    ['Schnick', 'Schnack', 'Schnuck!'].forEach((w, k) => later(() => { if (!V() || V().ph !== no) return; stamp(w, { ms: 480, cls: 'soft' }); A.go('fist'); A.haptic(12); }, k * 520));
    later(() => {
      const v = V();
      if (!v || v.ph !== no) return;
      shown = no; P.redraw(); A.go('slap', 1.2); G.shake = 6;
      const q = v.pairs[focus(v)], me = q && (q.a === v.me || q.b === v.me);
      if (q && q.win >= 0) { if (me && q.win === v.me) { A.go('sting', 1, 0.1); const s = P.spotOf(v.seats[v.me].id); if (s) P.FX.confetti(40, s.x, s.y); A.haptic([20, 30, 60]); } else if (me) { A.go('no', 1, 0.15); A.haptic(120); } else A.go('crowd', 1, 0.1); }
    }, 3 * 520 + 60);
  },
  hopp(e, x) { x.pop(e.p, `${P.mine(e.to) ? 'Du' : P.nm(e.to)}!`, 'say'); A.go('crowd'); const q = P.spotOf(e.to); if (q) P.FX.confetti(9, q.x, q.y); },
  sieger(e) { stamp(P.mine(e.p) ? 'Du bist Meister!' : `${P.nm(e.p)}\nist Meister!`, { ms: 1700, sound: 'win' }); P.FX.confetti(120); if (P.mine(e.p)) A.haptic([40, 40, 40, 40, 120]); },
});
void T;
})(globalThis.HZ);
