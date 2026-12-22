(function (HZ) {
'use strict';

// Zwei Dumme, ein Gedanke: gleiche Antworten rutschen zusammen
const { esc, stamp } = HZ.UI;
const P = HZ.Play, A = HZ.Audio, St = HZ.Stage;
const V = () => P.v;
const open = (v) => v.seats.filter(s => s.ask && !s.done && !s.gone).length;
const group = (v) => (v.res && v.me >= 0 ? v.res.find(g => g.by.includes(v.me)) : null);

P.add('gedanke', {
  must: () => { const v = V(); return v.phase === 'frage' && v.me >= 0 && !v.seats[v.me].done && !v.hold; },
  turn: () => false,
  seat: (s, i) => { const v = V(), g = v.res && v.res.find(x => x.by.includes(i)); return { out: s.gone, tg: s.pts ? `${s.pts} P.` : '', mark: g && g.by.length === 2 ? 'star' : '', done: v.phase === 'frage' ? s.done : false }; },
  sub: () => { const v = V(); return `Frage ${v.round} von ${v.rounds}`; },
  btns: () => (V().phase === 'zeig' ? St.more(V()) : []),
  hint: () => { const v = V(), n = open(v); return v.phase === 'frage' && n && (v.me < 0 || v.seats[v.me].done) ? `Noch ${n} ${n === 1 ? 'denkt' : 'denken'} nach.` : ''; },
  stage() {
    const v = V(), z = v.phase === 'zeig';
    const card = St.card({ k: 'q' + v.round, cls: z ? 'slim' : '', kick: z ? '' : 'Schreib, was ein anderer auch schreibt', text: esc(v.q) });
    if (!z) return card + (v.me < 0 ? '' : v.my !== null ? `<div class="saidbox" data-k="mein">${esc(v.my)}</div>` : St.input({ k: 'ged', send: 'text', max: 40, ph: 'Ein Wort reicht' }));
    const n = v.res.length;
    return card + `<div class="grps ${n > 6 ? 'many' : ''}" data-k="grp${v.round}">${v.res.map((g, k) => `<div class="grp g${Math.min(3, g.by.length)} ${g.by.includes(v.me) ? 'mein' : ''}" data-k="g${k}" style="--i:${k}"><b>${esc(g.t)}</b><em>${g.by.slice(0, 7).map(i => St.face(v.seats[i].id)).join('')}${g.by.length > 7 ? `<u>+${g.by.length - 7}</u>` : ''}</em><strong>${g.p ? '+' + g.p : '0'}</strong></div>`).join('')}</div>${n ? '' : '<div class="waiting">Keiner hat etwas geschrieben.</div>'}`;
  },
}, {
  frage() { A.go('deal'); St.speak(V().q); },
  zeig(e) {
    const v = V(), g = group(v);
    A.go('whoosh');
    for (let k = 0; k < Math.min(8, v.res.length); k++) A.go('slap', 0.6, 0.15 + k * 0.1);
    if (!g) return;
    const two = g.by.length === 2, id = v.seats[v.me].id, q = P.spotOf(id);
    setTimeout(() => {
      stamp(two ? 'Zwei Dumme!' : g.by.length > 2 ? `${g.by.length} Dumme` : 'Ganz allein', { ms: 1300, cls: 'soft', sound: g.p ? 'sting' : 'cricket' });
      if (!g.p) return;
      P.pop(id, `+${g.p}`, 'good');
      if (two && q) { P.FX.confetti(50, q.x, q.y); const o = P.spotOf(v.seats[g.by.find(i => i !== v.me)].id); if (o) P.FX.confetti(30, o.x, o.y); A.haptic([20, 30, 60]); }
    }, 420);
    void e;
  },
});
})(globalThis.HZ);
