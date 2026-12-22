(function (HZ) {
'use strict';

// Wer war's? Zettel mit der Antwort, Gesichter zum Tippen, dann fällt die Maske
const { esc, stamp } = HZ.UI;
const P = HZ.Play, A = HZ.Audio, St = HZ.Stage;
const V = () => P.v;
const frage = (v) => HZ.content.werwars[v.q].q;

P.add('werwars', {
  must: () => { const v = V(); return v.me >= 0 && v.seats[v.me].ask && !v.seats[v.me].done; },
  turn: () => false,
  seat: (s, i) => { const v = V(); return { out: s.gone, tg: s.pts ? `${s.pts} P.` : '', done: s.done, mark: v.von === i ? 'star' : '' }; },
  sub: () => { const v = V(); return `Frage ${v.round} von ${v.rounds}${v.at >= 0 && v.at < v.n && v.phase !== 'stand' ? `, Antwort ${v.at + 1} von ${v.n}` : ''}`; },
  hint() {
    const v = V(), n = v.seats.filter(s => s.ask && !s.done && !s.gone).length;
    if (v.phase === 'raten') return v.eigen ? 'Das ist deine. Tipp auf jemand anderen und lass dir nichts anmerken.' : v.me >= 0 && !v.seats[v.me].done ? 'Von wem ist das?' : `Noch ${n} überlegen.`;
    return '';
  },
  btns: () => (['loesung', 'stand'].includes(V().phase) ? St.more(V()) : []),
  stage() {
    const v = V(), me = v.me >= 0 ? v.seats[v.me] : null;
    if (v.phase === 'schreib') return `<div class="tcard ink big" data-k="q${v.round}"><p>${esc(frage(v))}</p></div>${me && !me.done ? St.input({ k: 'ww' + v.round, send: 'text', ph: 'Deine Antwort', max: 70 }) : St.wait(v.seats.filter(s => s.ask && !s.done && !s.gone).length, 'schreiben noch.')}`;
    if (v.phase === 'stand') return `<div class="stagehead">Zwischenstand</div>${St.scores(v.seats.filter(s => !s.gone).map(s => ({ id: s.id, pts: s.pts })), { k: 'ww' + v.round })}`;
    const blatt = `<div class="wwq" data-k="wq">${esc(frage(v))}</div><div class="wwz${v.phase === 'loesung' ? ' auf' : ''}" data-k="z${v.round}_${v.at}"><p>${esc(v.text)}</p>${v.phase === 'loesung' ? `<div class="wwf" data-k="wf">${St.face(v.seats[v.von].id)}<b>${v.von === v.me ? 'Du' : esc(P.at(v.von))}</b></div>` : '<u>?</u>'}</div>`;
    if (v.phase === 'raten') return blatt + St.faces(v.wahl.filter(i => i !== v.me && !v.seats[i].gone).map(i => v.seats[i].id), { sel: v.my >= 0 ? v.seats[v.my].id : '', off: !me || me.done });
    const ok = Object.keys(v.st).map(Number).filter(i => v.st[i] === v.von), no = Object.keys(v.st).map(Number).filter(i => v.st[i] !== v.von);
    const zeile = (l, cls, t) => (l.length ? `<div class="wwr ${cls}" data-k="${cls}"><span>${t}</span>${l.map(i => `<div data-k="s${i}">${St.face(v.seats[i].id)}${cls === 'no' ? `<i>${St.face(v.seats[v.st[i]].id)}</i>` : ''}</div>`).join('')}</div>` : '');
    return blatt + zeile(ok, 'ok', 'Erkannt, +2') + zeile(no, 'no', 'Daneben');
  },
  vote(id) { const v = V(); if (v.phase !== 'raten' || v.seats[v.me].done) return; A.go('tap'); P.act({ type: 'vote', x: id }); },
  leave() { St.hush(); },
}, {
  frage() { A.go('deal'); St.speak(frage(V())); },
  raten() { A.go('whoosh', 0.7); St.speak(V().text); },
  leer() { stamp('Keiner schreibt was?', { ms: 1300, cls: 'soft' }); },
  loesung(e, x) {
    const me = V().me >= 0 ? V().seats[V().me].id : '';
    A.go('sting');
    if (e.ok.includes(me)) { A.go('turn', 1, 0.3); A.haptic([25, 25, 50]); const q = P.spotOf(me); if (q) P.FX.confetti(24, q.x, q.y); }
    if (P.mine(e.p) && e.f) { x.pop(e.p, `+${e.f}`, 'say good', 500); A.haptic(40); }
    if (!e.ok.length && e.f > 1) stamp('Keiner hat’s gewusst!', { ms: 1200, cls: 'soft', sound: 'crowd' });
  },
});
})(globalThis.HZ);
