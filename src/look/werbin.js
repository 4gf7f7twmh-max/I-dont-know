(function (HZ) {
'use strict';

// Wer bin ich? Zettel auf der Stirn, Fragenliste, Antworten
const { esc, stamp } = HZ.UI;
const P = HZ.Play, A = HZ.Audio, G = HZ.Gfx, St = HZ.Stage;
const V = () => P.v, Q = () => HZ.content.werbin.q;
const mine = (v) => v.phase === 'zug' && v.cur === v.me && !v.hold;
const SAY = ['Nein', 'Ja', 'Jein'];
// Figur mit Klebezettel. name: Text oder null für das Fragezeichen
const stirn = (id, name, k, cls) => `<div class="stirn ${cls || ''}" data-k="${esc(k)}">${St.face(id)}<div class="zettelchen${name && name.length > 13 ? ' lang' : name ? '' : ' frage'}">${name ? esc(name) : '?'}</div></div>`;
const chips = (l) => (l.length ? `<div class="fakten">${l.map(([k, a]) => `<span class="a${a}" data-k="f${k}">${Q()[k][1]}</span>`).join('')}</div>` : '');

P.add('werbin', {
  must: () => { const v = V(); return mine(v) || (v.phase === 'laut' && v.me >= 0 && v.seats[v.me].ask && !v.seats[v.me].done); },
  turn: (i) => { const v = V(); return i === v.cur && v.phase !== 'zettel' && v.phase !== 'zeig'; },
  seat: (s, i) => { const v = V(); return { out: s.gone, tg: v.wer[i] || '?', mark: v.ok[i] > 0 ? 'star' : '', done: false, cls: 'klebt' + (v.ok[i] ? ' fertig' : '') }; },
  sub: () => { const v = V(); return v.rounds > 1 ? `Durchgang ${v.round} von ${v.rounds}` : ''; },
  hint() {
    const v = V();
    if (v.phase === 'zug' && v.cur !== v.me) return `${P.at(v.cur)} überlegt sich eine Frage.`;
    if (v.phase === 'laut' && v.cur === v.me) return 'Stell deine Frage laut. Die anderen tippen die Antwort.';
    return '';
  },
  btns() {
    const v = V();
    if (v.phase === 'zettel' || v.phase === 'zeig') return St.more(v);
    if (v.phase === 'laut' && v.me >= 0 && v.seats[v.me].ask && !v.seats[v.me].done) return [['ja', 'Ja', 'glow'], ['jein', 'Jein', 'paper'], ['nein', 'Nein', 'red']];
    if (mine(v)) { const b = []; if (v.laut) b.push(['laut', 'Laut fragen', 'blue']); if (v.can) b.push(['verrat', 'Verrat’s mir', 'paper']); return b; }
    return [];
  },
  stage() {
    const v = V(), cur = v.seats[v.cur], me = v.cur === v.me;
    if (v.phase === 'zettel') return `<div class="stagehead">Zettel auf die Stirn<small>Lest, was bei den anderen steht. Und verratet nichts.</small></div>${v.me >= 0 ? stirn(v.seats[v.me].id, null, 'ich' + v.rr, 'gross') : ''}`;
    if (v.phase === 'zeig') return `<div class="stagehead">Das wart ihr</div><div class="stirnen" data-k="z${v.rr}">${v.seats.map((s, i) => ({ s, i })).filter(x => !x.s.gone).sort((a, b) => (v.ok[a.i] > 0 ? v.ok[a.i] : 99) - (v.ok[b.i] > 0 ? v.ok[b.i] : 99)).map(({ s, i }) => `<div class="wz" data-k="w${esc(s.id)}">${stirn(s.id, v.wer[i], 's' + s.id, v.ok[i] > 0 ? 'ok' : '')}<span>${esc(HZ.App.name(s.id))}${v.ok[i] > 0 ? `, ${v.ok[i]}.` : ''}</span></div>`).join('')}</div>`;
    const l = v.last, say = v.phase === 'antwort' && l ? `<div class="bescheid a${l.a}" data-k="a${v.ph}">${l.k ? `<p>${Q()[l.k][0]}</p>` : ''}<b>${SAY[l.a]}</b></div>` : v.phase === 'raten' && l ? `<div class="bescheid ${l.ok ? 'a1' : 'a0'}" data-k="r${v.ph}">${l.t ? `<p>„Bin ich ${esc(l.t)}?“</p><b>${l.ok ? 'Richtig!' : 'Leider nein'}</b>` : `<p>Aufgelöst</p><b>${esc(l.was)}</b>`}</div>` : '';
    const top = stirn(cur.id, me && !v.ok[v.cur] ? null : v.wer[v.cur], 'c' + v.rr + cur.id, mine(v) ? 'klein' : 'gross');
    if (mine(v)) return `<div class="werkopf">${top}<div>${chips(v.mine) || '<div class="waiting">Wer oder was bist du? Tipp eine Frage an.</div>'}</div></div><div class="fragen" data-k="fr${v.rr}">${Object.keys(Q()).filter(k => !v.mine.some(m => m[0] === k)).map(k => `<button data-k="q${k}" data-do="move" data-x="frage" data-y="${k}">${Q()[k][0]}</button>`).join('')}</div>${St.input({ k: 'raten' + v.rr, send: 'raten', max: 40, ph: 'Ich bin …', label: 'Raten' })}`;
    return top + chips(me ? v.mine : v.facts) + (say || (v.phase === 'laut' ? `<div class="stagehead small">${me ? 'Frag die anderen' : `${esc(HZ.App.name(cur.id))} fragt laut`}<small>${me ? 'Eine Frage, auf die Ja oder Nein passt.' : 'Stimmt das für die Figur auf dem Zettel?'}</small></div>` : ''));
  },
}, {
  zettel() { A.go('deal'); for (let k = 1; k < Math.min(8, V().seats.length); k++) A.go('slap', 0.5, k * 0.12); },
  dran(e) { if (P.mine(e.p)) { A.go('turn'); A.haptic(25); } },
  laut(e, x) { x.pop(e.p, 'fragt laut', 'say'); A.go('knock', 0.5); },
  antwort(e, x) {
    A.go('tap');
    setTimeout(() => { A.go(e.a === 1 ? 'turn' : e.a ? 'chip' : 'no'); if (P.mine(e.p)) A.haptic(e.a === 1 ? [20, 30, 40] : 60); }, 420);
    if (!P.mine(e.p) && e.k) x.pop(e.p, Q()[e.k][0], 'say');
  },
  raten(e, x) {
    const me = P.mine(e.p);
    if (!me) x.pop(e.p, `Bin ich ${e.t}?`, 'say');
    A.go('drum');
    setTimeout(() => {
      if (!P.v || P.v.g !== 'werbin') return;
      if (!e.ok) { A.go('no'); if (me) A.haptic([60, 40, 60]); return; }
      A.go('win'); A.go('crowd', 1, 0.3); G.shake = 6;
      stamp(`${me ? 'Du bist' : `${P.nm(e.p)} ist`}\n${e.n}!`, { ms: 1700 });
      const q = P.spotOf(e.p); if (q) { P.FX.confetti(70, q.x, q.y); P.pop(e.p, `+${e.g}`, 'good', 500); }
      if (me) { P.FX.confetti(120); A.haptic([40, 40, 160]); }
    }, 700);
  },
  verrat(e, x) { A.go('lose'); x.pop(e.p, 'gibt auf', 'bad'); },
  zeig() { A.go('sting'); },
});
})(globalThis.HZ);
