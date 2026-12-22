(function (HZ) {
'use strict';

// Zwei wahr, eins gelogen: schreiben, raten, aufdecken
const { esc, stamp } = HZ.UI;
const P = HZ.Play, A = HZ.Audio, G = HZ.Gfx, St = HZ.Stage;
const V = () => P.v;
const free = (v) => v.me >= 0 && v.seats[v.me].ask && !v.seats[v.me].done && !v.hold;
let idea = 0;
HZ.UI.does.idee = () => { idea++; A.go('deal'); P.redraw(); };

P.add('wahr', {
  must: () => { const v = V(); return (v.phase === 'rate' || v.phase === 'schreib') && free(v); },
  turn: (i) => { const v = V(); return i === v.cur; },
  seat: (s, i) => { const v = V(); return { out: s.gone, tg: s.pts ? `${s.pts} P.` : '', mark: v.phase === 'zeig' && v.res.by[v.res.lie].includes(i) ? 'star' : '', done: v.phase === 'zeig' ? false : s.done }; },
  sub: () => { const v = V(); return v.cur >= 0 ? `${v.at} von ${v.n}` : ''; },
  btns() { const v = V(); if (v.phase === 'zeig') return St.more(v); if (v.phase === 'schreib' && free(v) && v.mine.length) return [['neu', 'Von vorn', 'paper']]; return []; },
  hint() { const v = V(), n = v.seats.filter(s => s.ask && !s.done && !s.gone).length; return v.phase === 'zeig' || free(v) || !n ? '' : v.phase === 'rate' && v.cur === v.me ? `Pokerface! Noch ${n} überlegen.` : v.phase === 'schreib' ? `Noch ${n} schreiben.` : `Noch ${n} überlegen.`; },
  stage() {
    const v = V();
    if (v.phase === 'schreib') {
      const n = v.mine.length, l = HZ.content.wahr.ideen, k0 = (idea + n * 7 + (v.me + 1) * 3) % l.length;
      const list = n ? `<div class="dreier klein">${v.mine.map((t, k) => `<div class="satz ${k === 2 ? 'nein' : 'ja'}" data-k="m${k}"><i>${k === 2 ? 'Lüge' : 'Wahr'}</i><span>${esc(t)}</span></div>`).join('')}</div>` : '';
      if (!free(v) || n > 2) return `<div class="stagehead">Deine Sätze stehen<small>Üb schon mal dein Pokerface.</small></div>${list}`;
      return `<div class="stagehead">${['Etwas Wahres über dich', 'Noch etwas Wahres', 'Jetzt eine Lüge'][n]}<small>${n === 2 ? 'Sie soll klingen wie die anderen beiden.' : 'Am besten etwas, das keiner glaubt.'}</small></div>${list}${St.input({ k: 'satz' + v.round + '_' + n, send: 'satz', max: 90, ph: n === 2 ? 'Ich habe noch nie …' : 'Ich habe einmal …', label: 'Weiter' })}<button class="idee" data-do="idee" data-k="idee"><b>Idee:</b> ${esc(l[k0])}</button>`;
    }
    if (v.cur < 0) return '';
    const z = v.phase === 'zeig', me = v.cur === v.me, f = free(v), id = v.seats[v.cur].id;
    const head = `<div class="ansage" data-k="an${v.round}_${v.at}">${St.face(id)}<div><small>Was ist gelogen bei</small><b>${me ? 'dir' : esc(HZ.App.name(id))}?</b></div></div>`;
    return head + `<div class="dreier ${z ? 'zeig' : ''}" data-k="d${v.round}_${v.at}">${v.s.map((t, k) => {
      const lie = z && v.res.lie === k, by = z ? v.res.by[k] : [];
      return `<${f ? 'button' : 'div'} data-k="s${k}" class="satz ${z ? (lie ? 'nein' : 'ja') : ''} ${v.my === k ? 'mein' : ''}" style="--i:${lie ? 2.6 : k === (v.res && v.res.lie < k ? k - 1 : k) ? k : k - 1}"${f ? ` data-do="move" data-x="tipp" data-y="${k}"` : ''}><span>${esc(t)}</span>${z ? `<i>${lie ? 'Gelogen' : 'Wahr'}</i>` : me && v.own === k ? '<i class="still">deine Lüge</i>' : ''}${by.length ? `<em>${by.slice(0, 10).map(q => St.face(v.seats[q].id)).join('')}</em>` : ''}</${f ? 'button' : 'div'}>`;
    }).join('')}</div>`;
  },
}, {
  schreib() { A.go('deal'); idea = Math.floor(Math.random() * 20); },
  rate(e) { A.go('deal'); A.go('deal', 1, 0.12); A.go('deal', 1, 0.24); if (!P.mine(e.p)) St.speak(`Was ist gelogen bei ${P.nm(e.p)}?`); },
  zeig(e) {
    const n = V().no;
    A.go('drum'); A.go('slap', 0.7, 0.25); A.go('slap', 0.7, 0.6);
    setTimeout(() => {
      const v = P.v;
      if (!v || v.g !== 'wahr' || v.no !== n || v.phase !== 'zeig') return;
      A.go('fist'); A.go('sting', 1, 0.1); G.shake = 7;
      stamp('Gelogen!', { ms: 1100, color: '#ff5638' });
      for (const i in v.res.g) { const id = v.seats[i].id, q = P.spotOf(id); P.pop(id, `+${v.res.g[i]}`, 'good', 500); if (q && +i === v.me) { P.FX.confetti(20 + 12 * v.res.g[i], q.x, q.y); A.haptic([20, 30, 40]); } }
      if (e.f > 2) setTimeout(() => stamp(`${e.f} sind\nreingefallen`, { ms: 1300, cls: 'soft', sound: 'crowd' }), 1200);
    }, 1150);
  },
});
})(globalThis.HZ);
