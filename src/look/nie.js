(function (HZ) {
'use strict';

// Ich hab noch nie: Karte, zwei Knöpfe, Tipp, Auflösung
const { esc, stamp } = HZ.UI;
const P = HZ.Play, A = HZ.Audio, St = HZ.Stage;
const V = () => P.v;

P.add('nie', {
  must: () => { const v = V(); return v.phase === 'frage' && v.me >= 0 && !v.seats[v.me].done && !v.hold; },
  turn: () => false,
  seat: (s, i) => { const v = V(); return { out: s.gone, tg: s.pts ? `${s.pts} P.` : '', mark: v.phase === 'zeig' && v.did.includes(i) ? 'star' : '', done: v.phase === 'frage' || v.phase === 'eigene' ? s.done : false }; },
  btns() {
    const v = V();
    if (v.phase === 'zeig') return St.more(v);
    if (v.phase === 'frage' && !v.say && !v.seats[v.me].done) return [['nein', 'Noch nie', 'blue'], ['ja', 'Hab ich schon', 'red']];
    return [];
  },
  hint: () => '',
  stage() {
    const v = V(), here = v.seats.filter(s => !s.gone).length;
    if (v.phase === 'eigene') return St.own(v, { title: ['Schreib einen Satz', 'Und noch einen'], sub: ['Er geht weiter nach: „Ich hab noch nie …“'], ph: ['im Kino geweint.', 'eine Ziege gestreichelt.'] });
    if (!v.card) return '';
    const by = v.card.by >= 0 ? `<small>Geschrieben von ${esc(P.at(v.card.by))}</small>` : '';
    const card = St.card({ k: 'n' + v.round, cls: v.phase === 'zeig' ? 'slim' : '', kick: 'Ich hab noch nie …', text: esc(v.card.t), more: by });
    if (v.phase === 'frage') {
      const n = v.seats.filter(s => s.ask && !s.done && !s.gone).length;
      if (v.me < 0 || v.seats[v.me].done) return card + `<div class="mysay ${v.say}">${v.say === 'ja' ? 'Du: Hab ich schon' : v.say === 'nein' ? 'Du: Noch nie' : ''}${v.tip >= 0 ? `<small>Dein Tipp: ${v.tip}</small>` : ''}</div>` + St.wait(n, n === 1 ? 'überlegt noch.' : 'überlegen noch.');
      if (v.say) return card + `<div class="stagehead small">Wie viele von uns haben das schon?</div>${St.nums(0, here, { do: 'tipp', k: 'tipp' + v.round })}`;
      return card;
    }
    // Auflösung
    const did = v.did.map(i => v.seats[i].id), rest = v.seats.filter((s, i) => !s.gone && !v.did.includes(i)).map(s => s.id);
    const right = v.hit.filter(h => h[1] === 2).map(h => P.at(h[0])), near = v.hit.filter(h => h[1] === 1).length;
    return card + `<div class="big-n" data-k="n${v.round}"><b>${v.n}</b> von ${here} ${v.n === 1 ? 'hat' : 'haben'} das schon</div>`
      + (v.geheim ? '<div class="waiting">Wer? Das bleibt geheim.</div>' : `<div class="whos ${here > 8 ? 'many' : ''}" data-k="w${v.round}">${did.map((id, k) => `<div class="who hot" data-k="h${esc(id)}" style="animation-delay:${k * 90}ms">${St.face(id)}<span>${esc(HZ.App.name(id))}</span></div>`).join('')}${rest.map((id, k) => `<div class="who cold" data-k="c${esc(id)}" style="animation-delay:${(did.length + k) * 90}ms">${St.face(id)}<span>${esc(HZ.App.name(id))}</span></div>`).join('')}</div>`)
      + `<div class="waiting">${right.length ? `Genau getippt: ${esc(St.list(right))}${near ? `, knapp daneben: ${near}` : ''}` : near ? `Keiner genau, ${near} knapp daneben` : 'Darauf hat keiner getippt.'}</div>`;
  },
}, {
  karte() { A.go('deal'); const c = V().card; if (c) St.speak('Ich hab noch nie ' + c.t); },
  zeig(e) {
    const v = V(), here = v.seats.filter(s => !s.gone).length;
    A.go('sting');
    for (let k = 0; k < Math.min(e.n, 12); k++) A.go('clink', 1, 0.15 + k * 0.09);
    if (here > 2 && e.n === here) stamp('Alle!', { ms: 1200 }); else if (here > 2 && e.n === 0) stamp('Keiner!', { ms: 1200 });
    const me = v.me >= 0 && v.hit.find(h => h[0] === v.me);
    if (me) setTimeout(() => { P.pop(v.seats[v.me].id, `+${me[1]}`, 'good'); const q = P.spotOf(v.seats[v.me].id); if (q) P.FX.confetti(26 * me[1], q.x, q.y); }, 700);
  },
});
})(globalThis.HZ);
