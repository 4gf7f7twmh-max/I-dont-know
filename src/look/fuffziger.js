(function (HZ) {
'use strict';

// Falscher Fuffziger: Wortkarte, Hinweise, Wahl, Auflösung
const { esc, stamp } = HZ.UI;
const P = HZ.Play, A = HZ.Audio, G = HZ.Gfx, St = HZ.Stage;
const V = () => P.v;
const NOTE = '<svg viewBox="0 0 120 66"><path d="M4 6h112v54H4Z" fill="#c7e3b0" stroke="#101833" stroke-width="5" stroke-linejoin="round"/><path d="M12 14h96v38H12Z" fill="none" stroke="#4c7f3c" stroke-width="3"/><circle cx="60" cy="33" r="17" fill="#e3aa3e" stroke="#101833" stroke-width="4"/><circle cx="54" cy="31" r="4.500" fill="#fff" stroke="#101833" stroke-width="2.500"/><circle cx="66" cy="31" r="4.500" fill="#fff" stroke="#101833" stroke-width="2.500"/><path d="M60 38c-4-3-9-2-11 2 3 5 9 4 11 1 2 3 8 4 11-1-2-4-7-5-11-2Z" fill="#5a3320" stroke="#101833" stroke-width="2"/></svg>';
let hide = false;
const own = (v) => (v.me < 0 ? '' : `<button class="secret ${hide ? 'zu' : ''}" data-k="geheim" data-do="move" data-x="zeig">${hide ? 'Geheimes Wort zeigen' : v.fake === v.me ? `Du bist der Fuffziger. Thema: ${esc(v.kat)}` : `Geheim: <b>${esc(v.word)}</b>`}</button>`);
const hints = (v) => { const by = v.seats.map(() => []); for (const s of v.said) by[s.i].push(s.no ? '…' : s.t || 'laut gesagt'); return by; };

P.add('fuffziger', {
  must: () => { const v = V(); return v.me >= 0 && v.seats[v.me].ask && !v.seats[v.me].done && !v.hold; },
  turn: (i) => V().at === i,
  seat: (s, i) => { const v = V(); return { out: s.gone, tg: s.pts ? `${s.pts} P.` : '', mark: v.phase === 'fazit' && i === v.fake ? 'star' : '', done: v.phase === 'wort' || v.phase === 'wahl' ? s.done : false }; },
  sub: () => { const v = V(); return `Wort ${v.round} von ${v.rounds}`; },
  hint() {
    const v = V(), me = v.me >= 0 && v.seats[v.me].ask && !v.seats[v.me].done;
    if (v.phase === 'hinweis') return v.at === v.me ? '' : `${P.at(v.at)} gibt einen Hinweis.`;
    if (v.phase === 'wahl') return me ? 'Redet darüber. Wer ist der Falsche?' : '';
    return '';
  },
  btns() {
    const v = V(), me = v.me >= 0 && v.seats[v.me].ask && !v.seats[v.me].done;
    if (v.phase === 'fazit') return St.more(v);
    if (v.phase === 'wort' && me) return [['ok', 'Verstanden', 'glow']];
    if (v.phase === 'hinweis' && v.at === v.me) return [['laut', 'Hab es laut gesagt', 'paper']];
    return [];
  },
  zeig() { hide = !hide; P.redraw(); },
  stage() {
    const v = V(), me = v.me >= 0 && v.seats[v.me].ask && !v.seats[v.me].done, open = v.seats.filter(s => s.ask && !s.done && !s.gone).length;
    if (v.phase === 'wort') {
      if (v.me < 0) return St.wait(open, 'schauen noch auf ihr Wort.');
      const card = v.fake === v.me ? St.card({ k: 'w' + v.round, cls: 'green', kick: 'Pst, nur für dich', title: 'Du bist der Falsche Fuffziger', more: `<div class="noteimg">${NOTE}</div><p class="mid">Das Thema ist <b>${esc(v.kat)}</b>. Mehr weißt du nicht. Tu so, als ob.</p>` })
        : St.card({ k: 'w' + v.round, kick: `Geheimes Wort, Thema ${esc(v.kat)}`, more: `<div class="wort">${esc(v.word)}</div><small>${v.nah ? 'Einer hat ein ähnliches Wort und weiß nichts davon. Vielleicht du?' : 'Einer am Tisch kennt es nicht. Findet ihn.'}</small>` });
      return card + (me ? '' : St.wait(open, open === 1 ? 'schaut noch.' : 'schauen noch.'));
    }
    const by = hints(v);
    if (v.phase === 'hinweis') {
      const mine = v.at === v.me;
      return `${own(v)}<div class="hints ${v.seats.length > 7 ? 'many' : ''}" data-k="hints">${v.seats.map((s, i) => (s.gone ? '' : `<div class="hrow ${i === v.at ? 'at' : ''}" data-k="h${i}">${St.face(s.id)}<b>${esc(P.at(i))}</b><span>${by[i].map(t => `<i class="${t === 'laut gesagt' ? 'laut' : ''}">${esc(t)}</i>`).join('')}${i === v.at ? '<em>…</em>' : ''}</span></div>`)).join('')}</div>`
        + (mine ? St.input({ k: 'tipp' + v.said.length, send: 'tipp', max: 30, ph: v.fake === v.me ? 'Bluff!' : 'Ein Hinweis, ein Wort', label: 'Sagen' }) : '');
    }
    if (v.phase === 'wahl') return `${own(v)}<div class="stagehead small">Wer ist der Falsche Fuffziger?</div>${St.faces(v.seats.filter((s, i) => !s.gone && i !== v.me).map(s => s.id), { sel: v.my >= 0 ? v.seats[v.my].id : '', off: !me, cls: 'noted', note: (id) => { const i = v.seats.findIndex(s => s.id === id); return `<small>${esc(by[i].filter(t => t !== 'laut gesagt').join(', ') || (by[i].length ? 'laut gesagt' : ''))}</small>`; } })}${me ? '' : St.wait(open, open === 1 ? 'überlegt noch.' : 'überlegen noch.')}`;
    if (v.phase === 'raten') {
      const f = v.fake === v.me;
      return f ? `<div class="stagehead">Ertappt!<small>Eine Chance hast du noch: Wie heißt das Wort? Thema ${esc(v.kat)}</small></div><div class="wordrow" data-k="alle">${v.said.filter(s => s.t && s.i !== v.fake).map((s, k) => `<span data-k="a${k}">${esc(s.t)}</span>`).join('')}</div>${St.input({ k: 'raten', send: 'raten', max: 30, ph: 'Das Wort ist …', label: 'Raten' })}` : `${St.who(v.seats[v.fake].id, 'big')}<div class="stagehead">Ertappt!<small>${esc(P.at(v.fake))} darf noch das Wort raten.</small></div>`;
    }
    if (v.phase !== 'fazit' || !v.res) return '';
    const r = v.res, rows = v.by.map((b, i) => ({ id: v.seats[i].id, n: b.length, by: b.map(k => v.seats[k].id), cls: i === v.fake ? 'first' : '' })).filter(x => x.n).sort((a, b) => b.n - a.n);
    return St.card({ k: 'f' + v.round, cls: 'slim', kick: v.near ? `Das Wort, der Fuffziger hatte „${esc(v.near)}“` : 'Das Wort war', more: `<div class="wort">${esc(v.word)}</div>` })
      + `<div class="stagehead small">${esc(P.at(v.fake))} ${v.fake === v.me ? 'warst' : 'war'} der Falsche Fuffziger<small>${r.caught ? (r.knew ? `Ertappt, aber das Wort erraten: 2 Punkte` : r.guess ? `Ertappt, und „${esc(r.guess)}“ war falsch geraten` : 'Ertappt!') : 'Davongekommen: 3 Punkte'}</small></div>`
      + (rows.length ? St.votes(rows, { k: 'v' + v.round }) : '');
  },
  leave() { hide = false; },
}, {
  wort() { A.go('deal'); hide = false; },
  dran(e) { if (P.mine(e.p)) { A.go('turn'); A.haptic([25, 25, 50]); } },
  sagt(e, x) { x.pop(e.p, e.t || 'Laut gesagt', 'say'); A.go('tap'); if (e.t) St.speak(e.t); },
  wahl() { stamp('Wer blufft?', { ms: 1200, sound: 'sting' }); },
  ertappt(e) { stamp('Ertappt!', { ms: 1400, color: '#c7ff5a', sound: 'burn' }); G.shake = 7; if (P.mine(e.p)) A.haptic([60, 40, 120]); },
  weg(e) { HZ.UI.toast(`${P.nm(e.p)} war der Falsche Fuffziger und ist weg. Es gibt ein neues Wort.`); },
  fazit(e) {
    const v = V();
    stamp(e.caught ? (e.knew ? 'Trotzdem gewusst!' : 'Erwischt!') : 'Davongekommen!', { ms: 1500, sound: 'sting' });
    if (v.me < 0 || !v.res) return;
    const n = v.res.gain[v.me];
    if (n) setTimeout(() => { P.pop(v.seats[v.me].id, `+${n}`, 'good'); const q = P.spotOf(v.seats[v.me].id); if (q) P.FX.confetti(24 * n, q.x, q.y); }, 800);
  },
});
})(globalThis.HZ);
