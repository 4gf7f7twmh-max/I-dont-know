(function (HZ) {
'use strict';

// Scharade: Begriffskarte für den einen, Bühne für die anderen
const { esc, stamp } = HZ.UI;
const P = HZ.Play, A = HZ.Audio, St = HZ.Stage;
const V = () => P.v;
const S = 'stroke="#101833" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"';
const ART = {
  mime: `<svg viewBox="-50 -50 100 100"><path d="M-28-4c0-38 56-38 56 0 0 24-14 38-28 38S-28 20-28-4Z" fill="#fff" ${S}/><path d="M-34-16c-8-22 24-34 46-28 22 6 24 22 12 28-16-8-42-8-58 0Z" fill="#d3372a" ${S}/><path d="M-12-10v22M12-10v22" fill="none" ${S}/><circle cx="-12" cy="2" r="4" fill="#101833"/><circle cx="12" cy="2" r="4" fill="#101833"/><path d="M-8 18c4 5 12 5 16 0" fill="none" ${S}/><path d="M-44 30v-18c0-5 7-5 7 0v-6c0-5 7-5 7 0v26Z" fill="#fff" ${S}/><path d="M44 30v-18c0-5-7-5-7 0v-6c0-5-7-5-7 0v26Z" fill="#fff" ${S}/></svg>`,
  wort: `<svg viewBox="-50 -50 100 100"><path d="M-40-34H36c6 0 8 4 8 8V8c0 6-4 8-8 8H2L-16 38V16h-24c-5 0-8-3-8-8v-34c0-5 3-8 8-8Z" fill="#fffaf0" ${S}/><path d="M-32-16h54M-32 0h36" fill="none" stroke="#a9b3c9" stroke-width="6" stroke-linecap="round"/><path d="M20 22 44 46M44 22 20 46" stroke="#d3372a" stroke-width="9" stroke-linecap="round"/></svg>`,
  lied: `<svg viewBox="-50 -50 100 100"><path d="M-14 26V-32l44-10v56" fill="none" ${S} stroke-width="8"/><path d="M-14-18 30-28" ${S} stroke-width="10"/><ellipse cx="-24" cy="28" rx="13" ry="10" fill="#e3aa3e" ${S}/><ellipse cx="20" cy="18" rx="13" ry="10" fill="#e3aa3e" ${S}/></svg>`,
};
const HOW = { mime: 'Nur mit Händen, Füßen und Gesicht. Kein Wort, kein Geräusch.', wort: 'Mit Worten, aber ohne das Wort selbst und ohne die vier Tabuwörter.', lied: 'Nur die Melodie summen oder pfeifen. Kein Text.' };
const DO = { mime: 'macht etwas vor', wort: 'erklärt etwas', lied: 'summt ein Lied' };

P.add('scharade', {
  must: () => { const v = V(); return v.me === v.star && (v.phase === 'bereit' || v.phase === 'zeigen'); },
  turn: (i) => { const v = V(); return v.phase !== 'bilanz' && i === v.star; },
  seat: (s, i) => { const v = V(); return { out: s.gone, tg: s.pts ? `${s.pts} P.` : '', mark: i === v.star ? 'star' : '', done: false }; },
  sub: () => { const v = V(); return `${HZ.MODE[v.mode]}, ${v.round} von ${v.rounds}`; },
  btns() {
    const v = V();
    if (v.phase === 'bilanz') return St.more(v);
    if (v.me !== v.star) return [];
    return v.phase === 'bereit' ? [['los', 'Los, 60 Sekunden', 'glow']] : [['weiter', 'Nächster', 'paper']];
  },
  stage() {
    const v = V(), me = v.me === v.star, nm = esc(P.at(v.star)), got = v.done.filter(d => d.by >= 0).length;
    if (v.phase === 'bereit') return me ? St.card({ k: 'b' + v.round, cls: 'red', kick: 'Du bist dran', title: HZ.MODE[v.mode], more: `<div class="modeimg">${ART[v.mode]}</div><p class="mid">${HOW[v.mode]}</p>` })
      : `${St.who(v.seats[v.star].id, 'big')}<div class="stagehead">${v.star === v.me ? '' : `${nm} ${DO[v.mode]}`}<small>${v.mode === 'mime' ? 'Augen auf und laut raten!' : 'Ohren auf und laut raten!'}</small></div><div class="modeimg soft">${ART[v.mode]}</div>`;
    if (v.phase === 'zeigen') {
      const clock = St.clock('uhr' + v.ph), row = `<div class="cliprow" data-k="clip">${clock}<div class="score"><b>${got}</b><small>erraten</small></div></div>`;
      if (me) {
        if (!v.word) return row;
        return row + St.card({ k: 'z' + v.done.length, cls: 'slim', kick: HZ.MODE[v.mode], more: `<div class="wort ${v.word.t.length > 18 ? 'lang' : ''}">${esc(v.word.t)}</div>${v.word.tabu.length ? `<div class="tabu"><small>Tabu</small>${v.word.tabu.map(t => `<s>${esc(t)}</s>`).join('')}</div>` : ''}` })
          + (v.mode === 'wort' ? St.input({ k: 'tipp', send: 'tipp', max: 60, ph: 'Erklär laut oder tipp es', label: 'Sagen' }) : '')
          + `<div class="stagehead small">Wer hat es erraten?</div>${St.faces(v.seats.filter((s, i) => !s.gone && i !== v.me).map(s => s.id), { do: 'hat' })}`;
      }
      return row + `${St.who(v.seats[v.star].id, 'mid2')}<div class="stagehead small">${nm} ${DO[v.mode]}${v.kat ? `<small>Thema: ${esc(v.kat)}</small>` : ''}</div>`
        + (v.tips.length ? `<div class="wordrow tips" data-k="tips">${v.tips.map((t, k) => `<span data-k="t${v.done.length}_${k}">${esc(t)}</span>`).join('')}</div>` : '')
        + (v.wrong.length ? `<div class="wordrow falsch" data-k="wrong">${v.wrong.map((w, k) => `<span class="bad" data-k="x${k}${esc(w.t)}">${esc(w.t)}</span>`).join('')}</div>` : '')
        + (v.me >= 0 ? St.input({ k: 'rate', send: 'rate', max: 50, ph: 'Ruf es laut oder tipp es', label: 'Raten' }) : '');
    }
    return `<div class="stagehead" data-k="e${v.round}">${got} ${got === 1 ? 'Begriff' : 'Begriffe'} erraten<small>${v.star === v.me ? 'von dir gezeigt' : `gezeigt von ${nm}`}</small></div><div class="hints" data-k="bil${v.round}">${v.done.map((d, k) => `<div class="hrow" data-k="d${k}">${d.by >= 0 ? St.face(v.seats[d.by].id) : '<div class="face leer"></div>'}<b class="${d.by < 0 ? 'weg' : ''}">${esc(d.t)}</b><span>${d.by >= 0 ? `<i>${esc(P.at(d.by))}</i>` : ''}</span></div>`).join('')}</div>${v.last ? `<div class="waiting">Offen blieb: ${esc(v.last)}</div>` : ''}`;
  },
}, {
  dran(e) { A.go('deal'); if (P.mine(e.p)) { A.go('turn', 1, 0.15); A.haptic([25, 25, 50]); } },
  los() { stamp('Los!', { ms: 700, sound: 'sting' }); },
  hat(e, x) { x.pop(e.p, `${e.t}!`, 'good'); A.go('sting'); const q = P.spotOf(e.p); if (q) P.FX.confetti(26, q.x, q.y); if (P.mine(e.p)) A.haptic([20, 30, 50]); },
  weiter(e) { A.go('whoosh'); if (V().me !== V().star) HZ.UI.toast(`Es war: ${e.t}`); },
  tipp(e, x) { x.pop(e.p, e.t, 'say'); A.go('tick'); St.speak(e.t, { queue: true }); },
  rate(e, x) { x.pop(e.p, `${e.t}?`, 'say'); A.go('no', 0.5); },
  ende(e) { stamp('Zeit um!', { ms: 1200, sound: 'burn' }); if (e.n > 3) P.FX.confetti(80); },
});
P.GAME.scharade.hat = (id) => P.act({ type: 'hat', x: id });
HZ.UI.does.hat = (id) => P.GAME.scharade.hat(id);
})(globalThis.HZ);
