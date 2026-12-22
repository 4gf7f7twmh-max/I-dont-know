(function (HZ) {
'use strict';

// Entweder oder: zwei Karten, eine Entscheidung
const { esc, stamp } = HZ.UI;
const P = HZ.Play, A = HZ.Audio, St = HZ.Stage;
const V = () => P.v;

P.add('entweder', {
  must: () => { const v = V(); return v.phase === 'frage' && v.me >= 0 && !v.seats[v.me].done && !v.hold; },
  turn: (i) => { const v = V(); return v.phase === 'frage' && i === v.star; },
  seat: (s, i) => { const v = V(); return { out: s.gone, tg: s.pts ? `${s.pts} P.` : '', mark: i === v.star ? 'star' : '', done: v.phase === 'frage' ? s.done : v.hit.includes(i) }; },
  btns: () => (V().phase === 'zeig' ? St.more(V()) : []),
  hint: () => { const v = V(); if (v.phase !== 'frage') return ''; const n = v.seats.filter(s => s.ask && !s.done && !s.gone).length; return v.me >= 0 && !v.seats[v.me].done ? (v.star === v.me ? 'Sei ehrlich. Die anderen raten gerade.' : '') : `Noch ${n} überlegen.`; },
  stage() {
    const v = V(), me = v.star === v.me, z = v.phase === 'zeig', done = v.me < 0 || v.seats[v.me].done || z;
    const head = v.all4 ? (z ? (v.won ? 'Die Mehrheit hat gesprochen' : 'Unentschieden, keine Punkte') : 'Was nimmst du?') : z ? `${esc(P.at(v.star))} nimmt …` : me ? 'Was nimmst du?' : `Was nimmt ${esc(P.at(v.star))}?`;
    const side = (k, cls) => {
      const q = 'ab'[k], ids = z ? v.sides[k].filter(i => i !== v.star).map(i => v.seats[i].id) : [];
      const c = `tcard ${cls} eo ${v.my === q ? 'mine' : ''} ${z ? (v.won === q ? 'won' : 'lostc') : ''}`;
      const inner = `<p class="${v.card[k].length > 26 ? 'mid' : ''}">${esc(v.card[k])}</p>${z ? `<div class="crew">${ids.map((id, j) => `<i style="--j:${j}">${HZ.Art.avatar((HZ.App.member(id) || { av: 0 }).av)}</i>`).join('')}</div>` : ''}`;
      return done ? `<div class="${c}" data-k="${q}${v.round}">${inner}</div>` : `<button class="${c}" data-k="${q}${v.round}" data-do="move" data-x="${q}">${inner}</button>`;
    };
    return `${v.star >= 0 ? St.who(v.seats[v.star].id, 'mid2') : ''}<div class="stagehead" data-k="kopf${v.round}${v.phase}">${head}</div><div class="eos" data-k="eos${v.round}">${side(0, 'red')}<div class="oder">oder</div>${side(1, 'blue')}</div>`;
  },
}, {
  karte() { A.go('deal'); const v = V(); if (v.card) St.speak(`${v.card[0]}, oder ${v.card[1]}?`); },
  zeig(e) {
    const v = V();
    A.go('sting');
    if (v.mine) { stamp(v.all4 ? 'Mehrheit!' : 'Richtig!', { ms: 1000, cls: 'soft' }); const q = P.spotOf(v.seats[v.me].id); if (q) P.FX.confetti(34, q.x, q.y); A.haptic([20, 30, 40]); } else if (v.me >= 0 && v.my && v.me !== v.star && e.won) { A.haptic(60); A.go('no', 1, 0.2); }
    if (v.star === v.me && !e.n) stamp('Keiner kennt dich!', { ms: 1400, cls: 'soft' });
  },
});
})(globalThis.HZ);
