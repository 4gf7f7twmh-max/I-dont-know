(function (HZ) {
'use strict';

// Pi mal Daumen: Zahl eintippen, dann läuft die richtige hoch und alle stehen auf dem Strahl
const { esc, stamp } = HZ.UI;
const P = HZ.Play, A = HZ.Audio, St = HZ.Stage;
const V = () => P.v;
const open = (v) => v.seats.filter(s => s.ask && !s.done && !s.gone).length;
const show = (n, c) => (c.j ? String(Math.round(n)) : HZ.zahlText(n)) + (c.u ? ` ${c.u}` : '');
const off = (x, c) => { if (!x.d) return 'genau!'; const over = x.n > c.n; if (c.j) return `${Math.round(x.d)} ${Math.round(x.d) === 1 ? 'Jahr' : 'Jahre'} zu ${over ? 'spät' : 'früh'}`; const p = x.d / c.n * 100; return `${p < 1 ? 'knapp' : p > 999 ? 'viel' : Math.round(p) + ' %'} zu ${over ? 'hoch' : 'tief'}`; };
const pos = (x, c) => 50 + 43 * Math.tanh(c.j ? (x.n - c.n) / 70 : 1.5 * Math.log(Math.max(1e-6, x.n) / c.n));

P.add('schaetzen', {
  must: () => { const v = V(); return v.phase === 'frage' && v.me >= 0 && !v.seats[v.me].done && !v.hold; },
  turn: () => false,
  seat: (s, i) => { const v = V(), z = v.res; return { out: s.gone, tg: s.pts ? `${s.pts} P.` : '', mark: z && z.length && z[0].i === i && !z[0].over ? 'star' : '', done: v.phase === 'frage' ? s.done : false }; },
  sub: () => { const v = V(); return `Frage ${v.round} von ${v.rounds}`; },
  btns: () => (V().phase === 'zeig' ? St.more(V()) : []),
  hint: () => { const v = V(), n = open(v); return v.phase === 'frage' && n && (v.me < 0 || v.seats[v.me].done) ? `Noch ${n} ${n === 1 ? 'schätzt' : 'schätzen'}.` : ''; },
  stage() {
    const v = V(), c = v.card, z = v.phase === 'zeig';
    if (!c) return '';
    const card = St.card({ k: 'q' + v.round, cls: z ? 'slim' : '', kick: z ? '' : v.drueber ? 'Drüber ist raus' : 'Schätz mal', text: esc(c.q) });
    if (!z) return card + (v.me < 0 ? '' : v.my !== null ? `<div class="topf" data-k="mein"><small>Deine Schätzung</small><b>${esc(show(v.my, c))}</b></div>` : St.input({ k: 'zahl', send: 'zahl', max: 18, mode: 'decimal', ph: c.j ? 'Jahreszahl' : c.u ? `Zahl in ${c.u}` : 'Zahl' }));
    const l = v.res, my = l.findIndex(x => x.i === v.me), top = l.slice(0, l.length > 7 ? 5 : 7);
    if (my >= top.length) top.push(l[my]);
    const lane = [];
    const faces = l.slice().sort((a, b) => pos(a, c) - pos(b, c)).map((x) => { const p = pos(x, c); let k = 0; while (lane[k] !== undefined && p - lane[k] < 11) k++; lane[k] = p; return `<i data-k="f${x.i}" class="${x === l[0] && !x.over ? 'erst' : ''} ${x.over ? 'drueber' : ''}" style="left:${p.toFixed(1)}%;--l:${Math.min(k, 3)};--d:${(1500 + (l.length - l.indexOf(x)) * 90)}ms">${St.face(v.seats[x.i].id)}</i>`; }).join('');
    return `${card}<div class="aufl" data-k="aufl${v.round}">${St.count(c.n, 'n' + v.round, { unit: c.u, plain: c.j, from: c.j ? c.n - 90 : 0 })}</div>
      <div class="strahl" data-k="strahl${v.round}" style="--lanes:${Math.min(4, lane.length)}"><b></b><u></u>${faces}</div>
      <div class="hints rang ${top.length > 5 ? 'many' : ''}" data-k="liste${v.round}">${top.map((x, k) => `<div class="hrow ${x.i === v.me ? 'at' : ''}" data-k="z${x.i}" style="--i:${k}"><i class="pl">${l.indexOf(x) + 1}</i>${St.face(v.seats[x.i].id)}<b>${esc(P.at(x.i))}</b><span>${esc(show(x.n, c))}<br>${esc(off(x, c))}</span><strong>${x.g ? '+' + x.g : ''}</strong></div>`).join('')}</div>
      ${c.w ? `<div class="wissen" data-k="w${v.round}">${esc(c.w)}</div>` : ''}`;
  },
  after(el) { St.run(el); },
}, {
  frage() { A.go('deal'); const c = V().card; if (c) St.speak(c.q); },
  zeig(e) {
    A.go('drum');
    setTimeout(() => {
      const v = P.v;
      if (!v || v.g !== 'schaetzen' || v.phase !== 'zeig' || !v.res) return;
      const x = v.res.find(q => q.i === v.me);
      if (e.hit) stamp('Volltreffer!', { ms: 1400, sound: 'crowd' });
      if (e.p) { const q = P.spotOf(e.p); if (q) P.FX.stars(q.x, q.y, 22, [1, 0.8, 0.35]); }
      if (x && x.g) { P.pop(v.seats[v.me].id, `+${x.g}`, 'good'); A.haptic([20, 30, 40]); const q = P.spotOf(v.seats[v.me].id); if (q && P.mine(e.p)) P.FX.confetti(46, q.x, q.y); }
    }, 1650);
  },
});
})(globalThis.HZ);
