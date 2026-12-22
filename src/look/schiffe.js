(function (HZ) {
'use strict';

// Schiffe versenken: oben das fremde Meer zum Draufschießen, darunter das eigene
const { esc, stamp } = HZ.UI;
const P = HZ.Play, A = HZ.Audio, G = HZ.Gfx, St = HZ.Stage;
const V = () => P.v;
const nm = (i) => { const v = V(); return i === v.me ? 'Du' : HZ.App.name(v.seats[i].id); };
// Ein Schiff als Rumpf über seinen Feldern
const rumpf = (s, g, cls) => { const a = s[0], q = s.length > 1 && s[1] - s[0] === g, p = 100 / g; return `<i class="schiff ${q ? 'hoch' : ''} n${s.length} ${cls || ''}" style="left:${(a % g) * p}%;top:${((a / g) | 0) * p}%;width:${(q ? 1 : s.length) * p}%;height:${(q ? s.length : 1) * p}%"><u></u></i>`; };
const F = ['', 'wasser', 'treffer', 'wrack', 'frei'];
function meer(f, g, ships, wracks, tipp, wahl, key) {
  return `<div class="see0 ${tipp ? 'an' : ''}" data-k="${key}" style="--n:${g}">${ships.map(s => rumpf(s, g, wracks.some(w => w[0] === s[0]) ? 'kaputt' : '')).join('')}${f.map((x, c) => (tipp && !x ? `<button class="z ${wahl === c ? 'wahl' : ''}" data-do="move" data-x="schuss" data-y="${c}" aria-label="Feld ${String.fromCharCode(65 + c % g)}${((c / g) | 0) + 1}"></button>` : `<span class="z ${F[x]} ${wahl === c ? 'wahl' : ''}" data-c="${c}"></span>`)).join('')}</div>`;
}
const flott = (v) => { const w = v.wrack.map(s => s.length); return `<div class="flott">${v.lang.map(n => { const k = w.indexOf(n); if (k >= 0) w.splice(k, 1); return `<i class="${k >= 0 ? 'weg' : ''}" style="--l:${n}"></i>`; }).join('')}</div>`; };
P.add('schiffe', {
  must: () => { const v = V(), m = v.me >= 0 && v.seats[v.me]; return !!m && m.ask && !m.done; },
  turn: () => false,
  seat: (s, i) => { const v = V(), aus = v.phase !== 'bau' && !v.ring.includes(i); return { out: s.gone || (aus && !v.over), tg: v.phase === 'bau' ? '' : aus ? 'versenkt' : `${s.pts} P.`, bd: v.phase !== 'bau' && !aus ? v.rest[i] : '', done: s.ask && s.done, cls: v.phase === 'feuer' && i === v.ziel && v.wer === v.me ? 'hot' : '', mark: v.over && v.ring[0] === i ? 'star' : '' }; },
  sub: () => (V().round ? `Runde ${V().round}` : ''),
  hint() {
    const v = V(), m = v.me >= 0 ? v.seats[v.me] : null;
    if (v.phase === 'bau') return m && m.done ? 'Warten auf die anderen.' : 'So liegen deine Schiffe.';
    if (v.phase === 'feuer') return !v.ring.includes(v.me) ? 'Deine Flotte liegt am Grund.' : m && m.done ? 'Schuss geladen. Gleich knallt es.' : 'Tipp auf ein Feld.';
    return '';
  },
  btns: () => { const v = V(), m = v.me >= 0 && v.seats[v.me]; return v.phase === 'bau' && m && !m.done ? [['neu', 'Neu verteilen', 'paper'], ['fertig', 'Passt so', 'glow']] : []; },
  stage() {
    const v = V(), g = v.gr, m = v.mein;
    if (v.phase === 'bau') return m ? `<div class="stagehead" data-k="b">Deine Flotte</div><div class="hafen gross" data-k="h">${meer(m.f, g, m.s, [], false, -1, 'eig')}</div>` : St.wait(v.seats.filter(s => s.ask && !s.done).map(s => s.id), 'stellen noch auf.');
    if (!v.feld) return '';
    const ich = v.wer === v.me, an = v.phase === 'feuer' && ich && !v.seats[v.me].done, kap = m ? m.s.filter(s => s.every(c => m.f[c] === 3)) : [];
    return `<div class="seeschlacht" data-k="ss"><div class="fremd"><p class="seekopf">${ich ? 'Meer von' : `${esc(nm(v.wer))} schießt auf`} <b>${esc(nm(v.ziel))}</b></p>${meer(v.feld, g, v.wrack, v.wrack, an, v.wahl, 'z' + v.ziel)}${flott(v)}</div>${m ? `<div class="hafen klein" data-k="mein"><p class="seekopf">${v.ring.includes(v.me) ? 'Deine Schiffe' : 'Versenkt'}</p>${meer(m.f, g, m.s, kap, false, -1, 'eig')}</div>` : ''}</div>`;
  },
}, {
  bau() { A.go('splash', 0.6); },
  neu() { A.go('splash', 0.5); },
  feuer() { const v = V(); if (v.ring.includes(v.me)) A.go('turn'); },
  knall(e, x) {
    const v = V(), ich = e.l.find(q => P.mine(q[0])), auf = e.l.find(q => P.mine(q[1])), ort = (sel, c) => { const n = document.querySelector(`${sel} [data-c="${c}"]`); if (!n) return null; const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    A.go('whoosh'); A.go('boom', 0.35);
    const bild = (q, sel, laut) => {
      const o = ort(sel, q[2]);
      if (!o) return;
      if (q[3]) { P.FX.sparks(o[0], o[1], 20, q[3] > 1 ? 46 : 26, [1, 0.62, 0.22], 0.6); A.go('knall', laut); G.shake = Math.max(G.shake, q[3] > 1 ? 9 : 5); } else { P.FX.splash(o[0], o[1]); A.go('splash', laut * 0.8); }
    };
    const z = v.feld ? '.fremd' : null;
    setTimeout(() => {
      const zeig = ich || e.l.find(q => v.wer >= 0 && q[0] === v.seats[v.wer].id);
      if (zeig && z) bild(zeig, z, 1);
      if (ich) { if (ich[3]) { A.haptic(ich[3] > 1 ? [60, 40, 160] : [50]); stamp(ich[3] === 3 ? `${P.nm(ich[1])}\nist versenkt!` : ich[3] === 2 ? 'Versenkt!' : 'Treffer!', { ms: ich[3] === 3 ? 1700 : 1000, color: '#ffd34d', sound: ich[3] > 1 ? 'sting' : '' }); } else stamp('Wasser', { ms: 600, cls: 'soft', color: '#9fd8f0' }); }
    }, 260);
    if (auf) setTimeout(() => { bild(auf, '.klein', 0.6); if (auf[3]) { A.haptic([90, 40, 60]); x.pop(auf[1], auf[3] === 3 ? 'Untergegangen!' : 'Volltreffer!', 'bad'); } if (auf[3] === 3) stamp('Du bist gesunken!', { ms: 1500, cls: 'soft', color: '#ff7a59', sound: 'lose' }); }, 950);
    for (const q of e.l) if (q[3] === 3 && !P.mine(q[0]) && !P.mine(q[1])) x.pop(q[1], 'Versenkt', 'bad', 700);
  },
});
})(globalThis.HZ);
