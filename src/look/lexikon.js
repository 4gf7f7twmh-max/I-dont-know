(function (HZ) {
'use strict';

// Flunkerlexikon: Wortkarte, eigene Erklärung, Liste zum Antippen, Auflösung
const { esc, stamp } = HZ.UI;
const P = HZ.Play, A = HZ.Audio, G = HZ.Gfx, St = HZ.Stage;
const V = () => P.v;
const open = (v) => v.seats.filter(s => s.ask && !s.done && !s.gone);
const free = (v) => v.me >= 0 && v.seats[v.me].ask && !v.seats[v.me].done && !v.hold;

P.add('lexikon', {
  must: () => { const v = V(); return (v.phase === 'schreib' || v.phase === 'wahl') && free(v); },
  turn: () => false,
  seat: (s, i) => { const v = V(); return { out: s.gone, tg: s.pts ? `${s.pts} P.` : '', mark: v.knew.includes(i) ? 'star' : '', done: v.phase === 'zeig' ? false : s.done }; },
  sub: () => { const v = V(); return `Wort ${v.round} von ${v.rounds}`; },
  btns: () => (V().phase === 'zeig' ? St.more(V()) : []),
  hint: () => { const v = V(), o = open(v); return v.phase === 'zeig' || free(v) || !o.length ? '' : `${o.length === 1 ? P.at(v.seats.indexOf(o[0])) : `Noch ${o.length}`} ${v.phase === 'schreib' ? (o.length === 1 ? 'flunkert noch.' : 'flunkern noch.') : o.length === 1 ? 'überlegt noch.' : 'überlegen noch.'}`; },
  stage() {
    const v = V(), f = free(v);
    if (v.phase === 'schreib') {
      const in1 = v.me >= 0 && v.who.includes(v.me);
      return St.card({ k: 'w' + v.round, kick: 'Was ist das denn?', more: `<div class="wort ${v.word.length > 13 ? 'lang' : ''}">${esc(v.word)}</div><small>${in1 ? 'Erfinde eine Erklärung, die echt klingt. Kurz und trocken wirkt am besten.' : 'Diese Runde schreiben andere. Gleich darfst du raten.'}</small>` })
        + (f ? St.input({ k: 'lex', send: 'text', max: 80, ph: 'Das ist …', label: 'Fertig' }) : v.my ? `<div class="saidbox" data-k="mein">„${esc(v.my)}“</div>` : '');
    }
    if (!v.defs) return '';
    const z = v.phase === 'zeig', head = St.card({ k: 'w' + v.round, cls: 'slim', kick: z ? '' : 'Was ist richtig?', more: `<div class="wort lang">${esc(v.word)}</div>` });
    if (!z) return head + `<div class="defs ${v.defs.length > 5 ? 'many' : ''}" data-k="defs${v.round}">${v.defs.map((d, k) => `<button data-k="d${k}" data-do="move" data-x="nimm" data-y="${k}" class="${v.my === k ? 'mein' : ''} ${d.own ? 'eigen' : ''}"${f && !d.own ? '' : ' disabled'} style="--i:${k}"><span>${esc(d.t)}</span>${d.own ? '<small>deine</small>' : ''}</button>`).join('')}</div>${v.knew.includes(v.me) ? '<div class="waiting">Du kennst das Wort. 3 Punkte, jetzt nichts verraten.</div>' : ''}`;
    // Erst die Flunkereien, die meistgewählte zuletzt, dann die Wahrheit
    const l = v.defs.map((d, k) => ({ d, k, n: v.res.by[k].length })).sort((a, b) => (a.d.real ? 1 : 0) - (b.d.real ? 1 : 0) || a.n - b.n);
    return head + `<div class="defs zeig ${l.length > 5 ? 'many' : ''}" data-k="zeig${v.round}">${l.map((x, i) => `<div data-k="d${x.k}" class="def ${x.d.real ? 'echt' : ''}" style="--i:${i}"><span>${esc(x.d.t)}</span><div class="dz">${x.d.real ? '<b>Stimmt!</b>' : x.d.wirt ? '<b>Vom Wirt</b>' : `<b>${esc(P.list(x.d.by.map(P.at)))}</b>`}${x.n ? `<em>${v.res.by[x.k].slice(0, 9).map(k => St.face(v.seats[k].id)).join('')}</em>` : `<small>${x.d.real ? 'keiner' : 'niemand'}</small>`}</div></div>`).join('')}</div>`;
  },
}, {
  wort() { A.go('deal'); St.speak(V().word); },
  wahl(e) { stamp('Was stimmt?', { ms: 1100, sound: 'sting' }); for (const id of e.knew) P.pop(id, 'Kennt es! +3', 'good'); },
  zeig() {
    const v = V(), n = v.defs ? v.defs.length : 0;
    A.go('drum');
    for (let k = 0; k < n; k++) A.go('slap', 0.7, 0.2 + k * 0.42);
    setTimeout(() => {
      if (!P.v || P.v.g !== 'lexikon' || P.v.phase !== 'zeig' || !P.v.res) return;
      const g = P.v.res.g, me = P.v.me;
      A.go('sting');
      for (const i in g) if (g[i]) { const id = P.v.seats[i].id, q = P.spotOf(id); P.pop(id, `+${g[i]}`, 'good'); if (q && +i === me) { P.FX.confetti(20 + 12 * g[i], q.x, q.y); A.haptic([20, 30, 40]); } }
      const best = P.v.defs.map((d, k) => ({ d, n: P.v.res.by[k].length })).filter(x => !x.d.real && x.d.by.length && x.n > 1).sort((a, b) => b.n - a.n)[0];
      if (best) { stamp(`${best.n} reingefallen!`, { ms: 1500, sound: 'crowd' }); G.shake = 4; }
    }, 300 + n * 420);
  },
});
})(globalThis.HZ);
