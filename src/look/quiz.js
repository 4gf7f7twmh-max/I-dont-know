(function (HZ) {
'use strict';

// Kneipenquiz: Frage oben, vier Knöpfe, Joker links und rechts der Uhr
const { esc, stamp } = HZ.UI;
const P = HZ.Play, A = HZ.Audio, G = HZ.Gfx, T = HZ.Table, St = HZ.Stage;
const V = () => P.v, AB = 'ABCD';
let seen = '', t0 = 0;
const open = (v) => v.seats.filter(s => s.ask && !s.done && !s.gone).length;
const free = (v) => v.me >= 0 && v.seats[v.me].ask && !v.seats[v.me].done && !v.hold;
const rows = (v) => v.seats.filter(s => !s.gone).map(s => ({ id: s.id, pts: s.pts }));

P.add('quiz', {
  must: () => { const v = V(); return (v.phase === 'frage' || v.phase === 'einsatz') && free(v); },
  turn: () => false,
  seat: (s, i) => { const v = V(), z = v.res; return { out: s.gone, tg: s.pts ? `${s.pts} P.` : '', mark: z && z.fast === i ? 'star' : '', done: v.phase === 'frage' || v.phase === 'einsatz' ? s.done : !!z && z.pick[i] === v.card.r }; },
  sub: () => { const v = V(); return `Frage ${Math.max(1, v.round)} von ${v.rounds}`; },
  btns: () => (V().phase === 'zeig' || V().phase === 'stand' ? St.more(V()) : []),
  hint: () => { const v = V(), n = open(v); return v.phase === 'frage' && !free(v) ? `Noch ${n} ${n === 1 ? 'überlegt' : 'überlegen'}.` : ''; },
  a(k) { const v = V(); if (!free(v)) return false; return P.act({ type: 'a', x: +k, ms: Math.round(performance.now() - t0) }); },
  stage() {
    const v = V();
    if (v.phase === 'stand') return `<div class="stagehead">Zwischenstand</div>${v.seats.length < 9 ? St.hole(120, 'pokal') : ''}${St.scores(rows(v))}`;
    if (v.phase === 'einsatz') {
      const me = v.me >= 0 ? v.seats[v.me].pts : 0, f = free(v);
      return St.card({ k: 'einsatz', cls: 'red', kick: 'Letzte Frage', title: 'Wie viel setzt du?', text: v.me >= 0 ? `Du hast ${me} ${me === 1 ? 'Punkt' : 'Punkte'}. Richtig: Einsatz dazu und 5 extra. Falsch: Einsatz weg.` : 'Jetzt wird gesetzt.' })
        + (v.me >= 0 ? `<div class="setz" data-k="setz">${[['Nichts', 0], ['Die Hälfte', Math.floor(me / 2)], ['Alles', me]].map(([t, n], k) => `<button data-do="move" data-x="setz" data-y="${k}" class="${v.my2 === k ? 'sel' : ''}"${f ? '' : ' disabled'}><b>${n}</b>${t}</button>`).join('')}</div>` : '') + (f ? '' : St.wait(open(v), 'überlegen noch.'));
    }
    const c = v.card, z = v.phase === 'zeig', f = free(v) && v.phase === 'frage';
    if (!c) return '';
    if (seen !== v.no + '/' + v.round) { seen = v.no + '/' + v.round; t0 = performance.now(); }
    const jo = (type, text, has, on) => (v.me < 0 || v.final ? '<span class="joker leer"></span>' : `<button class="joker ${on ? 'an' : has ? '' : 'weg'}" data-do="move" data-x="${type}"${has && f ? '' : ' disabled'}><b>${type === 'halb' ? '½' : '×2'}</b>${text}</button>`);
    const head = z ? '' : `<div class="cliprow" data-k="kopf">${jo('halb', 'Halbieren', v.half, v.weg.length)}${St.clock('uhr' + v.ph)}${jo('doppelt', 'Doppelt', v.can2, v.dbl)}</div>`;
    return `${head}${St.card({ k: 'q' + v.round, cls: 'slim blue', kick: v.final ? 'Letzte Frage' : `Frage ${v.round}`, text: esc(c.q) })}
      <div class="antw ${z ? 'zeig' : ''}" data-k="antw${v.round}">${c.o.map((o, k) => {
    const who = z ? v.seats.filter((s, i) => v.res.pick[i] === k) : [];
    return `<button data-k="a${k}" data-do="move" data-x="a" data-y="${k}" class="${v.my === k ? 'mein' : ''} ${v.weg.includes(k) ? 'raus' : ''} ${z ? (k === c.r ? 'gut' : 'schlecht') : ''}"${f && !v.weg.includes(k) ? '' : ' disabled'}><i>${AB[k]}</i><span>${esc(o)}</span>${who.length ? `<em>${who.slice(0, 8).map(s => St.face(s.id)).join('')}</em>` : ''}</button>`;
  }).join('')}</div>${z && c.w ? `<div class="wissen" data-k="w${v.round}">${esc(c.w)}</div>` : ''}`;
  },
  after(el) { St.run(el); },
  deco(v, L, t) {
    if (v.phase !== 'stand' || v.seats.length > 8) return;
    const q = St.spot(), p = G.toTable(q.x, q.y + q.h * 0.42), a = L.px(120 * (q.u / L.U), q.y);
    G.Thing.trophy(p[0], p[1], 0, a, t * 0.9);
  },
  leave() { seen = ''; },
}, {
  frage() { A.go('deal'); seen = ''; const c = V().card; if (c) St.speak(c.q); },
  joker(e, x) { x.pop(e.p, e.w === 'halb' ? 'Halbiert!' : 'Doppelt!', 'say'); A.go('neon'); },
  einsatz() { stamp('Alles oder nichts', { ms: 1500, sound: 'boom' }); },
  stand() { A.go('drum'); },
  zeig(e) {
    const v = V(), z = v.res, g = v.me >= 0 && z ? z.g[v.me] : undefined;
    A.go(e.n ? 'sting' : 'lose');
    if (g === undefined) return;
    const id = v.seats[v.me].id, q = P.spotOf(id), ok = z.pick[v.me] === e.r;
    if (g) P.pop(id, g > 0 ? `+${g}` : `−${-g}`, g > 0 ? 'good' : 'bad');
    if (ok) { stamp(v.rows[v.me] >= 3 ? `${v.rows[v.me]} in Folge!` : z.fast === v.me && e.n > 1 ? 'Schnellste Antwort!' : 'Richtig!', { ms: 1100, cls: 'soft', y: 0.5 }); if (q) P.FX.confetti(v.final ? 90 : 30, q.x, q.y); A.haptic([20, 30, 40]); } else { A.haptic(80); if (v.final && g < 0) { stamp('Weg ist weg', { ms: 1300, cls: 'soft', sound: 'burn' }); G.shake = 6; } }
  },
});
void T;
})(globalThis.HZ);
