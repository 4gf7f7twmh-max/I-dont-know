(function (HZ) {
'use strict';

// Wackelstuhl: der Wirt auf seinem Stuhl, die Säge, das Wort und die Buchstaben
const { esc, stamp } = HZ.UI;
const P = HZ.Play, A = HZ.Audio, G = HZ.Gfx, Art = HZ.Art, St = HZ.Stage;
const V = () => P.v, ABC = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜß'], K = '#191d2e';
const dran = (v) => v.phase === 'zug' && v.cur === v.me && !v.hold && !v.seats[v.me].done;
// Stuhl mit Wirt. n: Schnitte bis jetzt
function szene(v) {
  const n = v.cut, m = v.max, d = 21 * n / m, weg = v.ende === 2;
  const bein = weg ? `<path d="M176 128L197 128L195 160L176 163Z" fill="#a5672c" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>` : `<path d="M176 128L197 128L197 156L${197 - d} 160L197 164L197 200L176 200Z" fill="#a5672c" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>`;
  return `<div class="wst${weg ? ' weg' : ''}${n > 5 ? ' arg' : ''}" data-k="wst" style="--n:${n}"><svg viewBox="0 0 300 214">
    <ellipse cx="150" cy="203" rx="118" ry="9" fill="rgba(0,0,0,.42)"/>${n ? `<ellipse cx="190" cy="203" rx="${9 + n * 4}" ry="${2 + n * 0.9}" fill="#e8c186" stroke="${K}" stroke-width="2.4"/>` : ''}
    ${weg ? `<path d="M174 176L198 172L198 200L176 200Z" fill="#a5672c" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>` : ''}
    <g class="stuhl"><path d="M96 30L112 30L112 128L96 128ZM188 30L204 30L204 128L188 128Z" fill="#8a5423" stroke="${K}" stroke-width="4" stroke-linejoin="round"/><path d="M104 38H196V56H104ZM104 70H196V84H104Z" fill="#a5672c" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M112 130L124 130L122 186L112 186ZM103 128L118 128L116 200L102 200Z" fill="#8a5423" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>${bein}
      <svg class="wirt1" x="98" y="8" width="104" height="116" viewBox="0 0 100 112" overflow="visible">${Art.WIRT.replace(/<svg[^>]*viewBox="([^"]+)"[^>]*>/, (q, b) => `<svg viewBox="${b}" width="100" height="112" overflow="visible">`)}</svg>
      <path d="M88 118H212V134H88Z" fill="#c0803c" stroke="${K}" stroke-width="4" stroke-linejoin="round"/></g>
    ${weg ? '' : `<g class="saege" data-k="sg${n}"><path d="M${200 - d} 152L286 146L286 172L${200 - d} 168Z" fill="#dfe5ee" stroke="${K}" stroke-width="3.6" stroke-linejoin="round"/><path d="M${202 - d} 168l5 6 5-6 5 6 5-6 5 6 5-6 5 6 5-6 5 6 5-6 5 6 5-6 5 6 5-6" fill="none" stroke="${K}" stroke-width="2.6"/><path d="M272 138H292Q300 138 300 148V172Q300 182 290 182H276Q268 182 268 172V148Q268 138 272 138Z" fill="#d3372a" stroke="${K}" stroke-width="4"/><path d="M280 150V170" stroke="${K}" stroke-width="7" stroke-linecap="round"/></g>`}
  </svg><div class="kerben">${Array.from({ length: m }, (_, k) => `<i class="${k < n ? 'x' : ''}"></i>`).join('')}</div></div>`;
}
P.add('galgen', {
  must: () => { const v = V(); return dran(v) || (v.phase === 'wort' && v.geb === v.me && !v.seats[v.me].done); },
  turn: (i) => { const v = V(); return v.phase === 'zug' ? v.cur === i : v.phase === 'wort' && v.geb === i; },
  seat: (s, i) => { const v = V(); return { out: s.gone, tg: s.pts ? `${s.pts} P.` : '', done: false, bd: v.geb === i ? 'Wort' : '', mark: v.held === i ? 'star' : '' }; },
  sub: () => `Wort ${V().round} von ${V().rounds}`,
  hint() {
    const v = V();
    if (v.phase === 'zug') return dran(v) ? 'Tipp einen Buchstaben an oder löse das Wort.' : v.voll ? `Dein Wort ist ${v.voll}. Nichts verraten!` : `${P.at(v.cur)} ist dran.`;
    return '';
  },
  btns: () => (V().phase === 'ende' ? St.more(V()) : []),
  stage() {
    const v = V(), ich = dran(v);
    if (v.phase === 'wort') return v.geb === v.me && !v.seats[v.me].done ? `<div class="stagehead">Denk dir ein Wort aus<small>Mindestens vier Buchstaben, keine Zahlen. Die anderen raten es.</small></div>${St.input({ k: 'neuwort', send: 'wort', ph: 'Dein Wort', max: 24, label: 'Los' })}` : `${szene(v)}<div class="stagehead">${esc(P.at(v.geb))} denkt sich ein Wort aus<small>Der Wirt sitzt noch bequem</small></div>`;
    const lang = v.w.length, wort = `<div class="wsw" data-k="w${v.round}" style="--l:${Math.max(9, lang)}">${v.w.map((c, k) => (c === ' ' || c === '-' ? `<s data-k="b${k}">${c}</s>` : `<b data-k="b${k}${c}" class="${c === '_' ? '' : 'da'}">${c === '_' ? '' : c}</b>`)).join('')}</div>`;
    if (v.phase === 'ende') return `${szene(v)}<div class="stagehead">${v.ende === 2 ? 'Der Stuhl ist durch!' : v.held === v.me ? 'Du hast es gelöst!' : `${esc(P.at(v.held))} hat es gelöst!`}<small>${v.ende === 2 ? 'Alle Punkte aus dieser Runde sind weg' : v.cut ? `${v.cut} ${v.cut === 1 ? 'Schnitt' : 'Schnitte'} im Holz` : 'Kein einziger Kratzer am Stuhl'}</small></div>${wort}`;
    return `${szene(v)}<div class="wsa" data-k="art">${esc(v.art)}</div>${wort}<div class="wsk${ich ? '' : ' aus'}" data-k="tasten">${ABC.map(c => { const u = v.t.includes(c); return `<button data-k="t${c}" data-do="move" data-x="b" data-y="${c}" ${u || !ich ? 'disabled' : ''} class="${u ? (v.falsch.includes(c) ? 'x' : 'ok') : ''}">${c}</button>`; }).join('')}</div>${ich ? St.input({ k: 'loes' + v.round, send: 'loes', ph: 'Ganzes Wort', max: 30, label: 'Lösen' }) : ''}`;
  },
  leave() { St.hush(); },
}, {
  wort() { A.go('deal'); },
  los() { A.go('shuffle'); },
  treffer(e, x) { x.pop(e.p, `${e.c}${e.n > 1 ? `, ${e.n} mal` : ''}`, 'say good'); A.go('turn'); if (P.mine(e.p)) A.haptic(25); },
  saeg(e, x) { x.pop(e.p, e.c.length > 1 ? `${esc(e.c)}?` : `Kein ${e.c}`, 'bad'); A.go('saege'); A.haptic(P.mine(e.p) ? [30, 30, 30, 30] : 15); G.shake = 2 + e.n * 0.7; if (e.n === 6) stamp('Es knarzt!', { ms: 900, cls: 'soft' }); },
  zeit(e, x) { x.pop(e.p, 'Zu langsam', 'bad'); },
  geloest(e) { const me = P.mine(e.p); A.go('win'); P.FX.confetti(me ? 110 : 50); if (me) A.haptic([40, 40, 40, 40, 120]); },
  bruch() { A.go('saege', 0.8); setTimeout(() => { A.go('boom'); A.go('knall', 0.8, 0.05); G.shake = 16; A.haptic([140, 40, 220]); stamp('Rumms!', { ms: 1200, color: '#ff7a59' }); }, 620); A.go('crowd', 1, 1); },
});
})(globalThis.HZ);
