(function (HZ) {
'use strict';

// Wer würde eher: Gesichter antippen, dann fallen die Finger
const { esc, stamp } = HZ.UI;
const P = HZ.Play, A = HZ.Audio, G = HZ.Gfx, St = HZ.Stage;
const V = () => P.v;

P.add('eher', {
  must: () => { const v = V(); return v.phase === 'frage' && v.me >= 0 && !v.seats[v.me].done && !v.hold; },
  turn: () => false,
  seat: (s, i) => { const v = V(); return { out: s.gone, tg: s.pts ? `${s.pts} P.` : '', mark: v.top.includes(i) ? 'star' : '', done: v.phase === 'frage' || v.phase === 'eigene' ? s.done : false }; },
  btns: () => (V().phase === 'zeig' ? St.more(V()) : []),
  hint: () => { const v = V(); return v.phase === 'frage' ? (v.me >= 0 && !v.seats[v.me].done ? 'Tipp jemanden an. Auch dich selbst.' : `Noch ${v.seats.filter(s => s.ask && !s.done && !s.gone).length} überlegen.`) : ''; },
  stage() {
    const v = V();
    if (v.phase === 'eigene') return St.own(v, { title: ['Schreib eine Frage', 'Und noch eine'], sub: ['Sie geht weiter nach: „Wer würde eher …“'], ph: ['einen Bären umarmen?', 'im Stehen einschlafen?'] });
    if (!v.card) return '';
    const by = v.card.by >= 0 ? `<small>Geschrieben von ${esc(P.at(v.card.by))}</small>` : '';
    const card = St.card({ k: 'e' + v.round, cls: v.phase === 'zeig' ? 'slim' : '', kick: 'Wer würde eher …', text: esc(v.card.t), more: by });
    if (v.phase === 'frage') return card + St.faces(v.seats.filter(s => !s.gone).map(s => s.id), { sel: v.my >= 0 ? v.seats[v.my].id : '', off: v.me < 0 || v.seats[v.me].done });
    const rows = v.by.map((b, i) => ({ id: v.seats[i].id, n: b.length, by: b.map(k => v.seats[k].id), cls: v.top.includes(i) ? 'first' : '' })).filter(r => r.n).sort((a, b) => b.n - a.n);
    return card + (rows.length ? St.votes(rows, { k: 'st' + v.round }) : '<div class="waiting">Keiner hat gewählt.</div>');
  },
}, {
  karte() { A.go('deal'); const c = V().card; if (c) St.speak('Wer würde eher ' + c.t); },
  zeig(e) {
    const v = V(), n = v.by ? v.by.filter(b => b.length).length : 0;
    A.go('whoosh');
    for (let k = 0; k < Math.min(n, 9); k++) A.go('slap', 0.7, 0.12 + k * 0.09);
    if (!e.top.length) return;
    const me = v.me >= 0 && e.top.includes(v.seats[v.me].id);
    setTimeout(() => {
      stamp(e.top.length > 2 ? 'Unentschieden' : e.top.map(id => (P.mine(id) ? 'Du' : P.nm(id))).join('\nund ') + '!', { ms: 1300, cls: 'soft', sound: 'sting' });
      G.shake = 5;
      if (me) A.haptic([40, 40, 120]);
      for (const id of e.top.slice(0, 3)) { const q = P.spotOf(id); if (q) P.FX.stars(q.x, q.y, 20, [1, 0.8, 0.35]); }
    }, 260);
  },
});
})(globalThis.HZ);
