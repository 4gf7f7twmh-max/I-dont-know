(function (HZ) {
'use strict';

// Koffer packen: offener Koffer, die Sachen als Anhänger
const { esc, stamp } = HZ.UI;
const P = HZ.Play, A = HZ.Audio, G = HZ.Gfx, St = HZ.Stage;
const V = () => P.v;
const dran = (v) => v.cur === v.me && !v.hold && (v.phase === 'pack' || v.phase === 'neu');
const DECKEL = '<svg class="kfd" viewBox="0 0 340 74" preserveAspectRatio="none"><path d="M12 74L30 14Q34 4 46 4H294Q306 4 310 14L328 74Z" fill="#a5562a" stroke="#191d2e" stroke-width="5" stroke-linejoin="round"/><path d="M30 68L44 20Q46 15 52 15H288Q294 15 296 20L310 68Z" fill="#7c2f3e" stroke="#191d2e" stroke-width="2.500"/><path d="M96 15L84 68M244 15L256 68" stroke="#d9a338" stroke-width="7"/></svg>';

P.add('koffer', {
  must: () => dran(V()),
  turn: (i) => V().cur === i && V().phase !== 'zeig',
  seat: (s, i) => { const v = V(); return { out: s.gone || v.l[i] <= 0, tg: v.l[i] <= 0 ? 'raus' : '', dots: v.l[i] > 0 ? v.l[i] : -1, done: false }; },
  sub: () => { const n = V().n; return n ? `${n} ${n === 1 ? 'Ding' : 'Dinge'} im Koffer` : ''; },
  hint() {
    const v = V();
    if (v.phase === 'pack') return dran(v) ? (v.pos ? `Weiter mit Nummer ${v.pos + 1}.` : 'Was kam zuerst in den Koffer?') : `${P.at(v.cur)} zählt auf.`;
    if (v.phase === 'neu') return dran(v) ? '' : `${P.at(v.cur)} packt etwas dazu.`;
    return '';
  },
  stage() {
    const v = V(), z = v.phase === 'zeig', ich = dran(v);
    const l = v.liste.map((d, k) => `<div data-k="i${k}" class="${z && k === v.pos ? 'fehlt' : ''}" style="--i:${z ? k : 0};--r:${(k * 37) % 7 - 3}deg"><b>${k + 1}</b>${esc(d)}</div>`).join('');
    const kopf = z ? `<div class="stagehead">${v.fehl < 0 ? 'Zeit um!' : 'Falsch gepackt!'}<small>${v.pos < v.liste.length ? `Nummer ${v.pos + 1} war ${esc(v.liste[v.pos])}` : ''}</small></div>` : '';
    const koffer = `<div class="kof" data-k="kof">${DECKEL}<div class="kfi${v.liste.length > 9 ? ' eng' : ''}">${l || `<p>${v.phase === 'neu' && !v.n ? 'Noch leer' : 'Ich packe meinen Koffer und nehme mit …'}</p>`}</div></div>`;
    if (v.phase === 'neu') return `${koffer}${ich ? `<div class="stagehead small" data-k="wn">Was kommt ${v.n ? 'noch ' : ''}hinein?</div><div class="kfw" data-k="kw">${v.wahl.map((d, k) => `<button data-k="w${k}${esc(d)}" data-do="move" data-x="neu" data-y="${k}">${esc(d)}</button>`).join('')}</div>` : St.wait(0, `${esc(P.at(v.cur))} sucht etwas aus.`)}`;
    if (v.phase === 'pack') { const da = v.liste; return `${koffer}<div class="kfk${ich ? '' : ' zu'}" data-k="kk">${v.kachel.map((d, k) => { const w = da.includes(d); return `<button data-k="k${k}" data-do="move" data-x="ding" data-y="${k}" class="${w ? 'weg' : ''}" ${w || !ich ? 'disabled' : ''}>${esc(d)}</button>`; }).join('')}</div>`; }
    return kopf + koffer;
  },
}, {
  dran(e) { A.go('whoosh', 0.6); if (P.mine(e.p)) { A.go('turn'); A.haptic([25, 25, 50]); } },
  rein(e) { A.go('slap', 0.8); A.note(330 * Math.pow(2, Math.min(14, e.n) / 12), 0.12); if (P.mine(e.p)) A.haptic(10); },
  dazu(e) { A.go('thud', 0.8); A.go('knock', 0.8, 0.15); G.shake = 3; stamp(`+ ${e.t}`, { ms: 1100, cls: 'soft' }); St.speak(e.t); },
  falsch(e, x) { A.go('lose', 0.7); G.shake = 7; x.pop(e.p, e.raus ? 'Raus!' : 'Ein Leben weg', 'bad'); if (P.mine(e.p)) A.haptic([90, 40, 140]); if (e.raus) A.go('crowd', 1, 0.3); },
});
})(globalThis.HZ);
