(function (HZ) {
'use strict';

// Pärchen: Bildkarten mit den Zeichen aller Spiele
const { stamp, emblems } = HZ.UI;
const P = HZ.Play, A = HZ.Audio, St = HZ.Stage, Art = HZ.Art;
const V = () => P.v;
const dran = (v) => v.phase === 'zug' && v.cur === v.me && !v.hold && v.auf.length < 2;

P.add('paare', {
  bare: true,
  must: () => dran(V()),
  turn: (i) => V().cur === i && V().phase !== 'ende',
  seat: (s) => ({ out: s.gone, tg: s.pts ? `${s.pts} ${s.pts === 1 ? 'Paar' : 'Paare'}` : '', done: false }),
  sub: () => { const n = V().weg.filter(x => x < 0).length / 2; return `Noch ${n} ${n === 1 ? 'Paar' : 'Paare'}`; },
  hint() { const v = V(); return v.phase !== 'zug' ? '' : dran(v) ? (v.auf.length ? 'Und die zweite?' : 'Tipp zwei Karten an.') : `${P.at(v.cur)} ist dran. Gut hinschauen!`; },
  stage() {
    const v = V();
    return `<div class="prk${dran(v) ? ' dran' : ''}" data-k="prk" style="--n:${v.w};--m:${v.h}">${v.bild.map((m, k) => {
      const t = m && Art.THEME[m], weg = v.weg[k] >= 0 && !v.auf.includes(k);
      return `<button data-k="q${k}" data-do="move" data-x="auf" data-y="${k}" class="${m ? 'auf' : ''}${weg ? ' weg' : ''}${v.auf.includes(k) && v.ok ? ' paar' : ''}${v.auf.includes(k) && v.ok === false ? ' nix' : ''}" ${m || !dran(v) ? 'disabled' : ''}><s></s><em${t ? ` style="--a:${t.sky || t.back};--b:${t.back}"` : ''}>${m ? `<canvas data-own="1" data-k="c${m}" data-emb="${m}"></canvas>` : ''}</em>${weg ? `<div class="prw">${St.face(v.seats[v.weg[k]].id)}</div>` : ''}</button>`;
    }).join('')}</div>`;
  },
  after(el) { emblems(el); },
}, {
  auf() { A.go('slap', 0.8); A.haptic(12); },
  paar(e, x) { setTimeout(() => { A.go('turn'); x.pop(e.p, 'Paar!', 'say good'); const q = P.spotOf(e.p); if (q) P.FX.confetti(P.mine(e.p) ? 26 : 10, q.x, q.y); if (P.mine(e.p)) A.haptic([25, 25, 60]); }, 380); },
  nix() { setTimeout(() => A.go('no', 0.4), 420); },
});
void stamp;
})(globalThis.HZ);
