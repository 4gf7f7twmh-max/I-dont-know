(function (HZ) {
'use strict';

// Bingo: Schüssel mit Kugeln, Karte zum Stempeln
const { esc, stamp } = HZ.UI;
const P = HZ.Play, A = HZ.Audio, G = HZ.Gfx, X = G.Thing, St = HZ.Stage;
const V = () => P.v;
const HUE = [[0.86, 0.17, 0.14], [0.16, 0.42, 0.78], [0.93, 0.68, 0.16], [0.18, 0.60, 0.34], [0.60, 0.28, 0.66]];
let marks = new Set(), key = '', jig = 0, last = 0;
const col = (x) => Math.min(V().n - 1, Math.floor((x - 1) / (V().max / V().n)));
const ball = (x, cls) => `<div class="kugel k${col(x)} ${cls || ''}" data-k="k${x}"><b>${x}</b></div>`;
const mine = (v) => v.card && HZ.bingoLinien(v.n).some(l => l.every(k => !v.card[k] || v.raus.includes(v.card[k])));
function card(c, o) {
  const v = V(), n = v.n;
  return `<div class="bgk n${n}" data-k="${o.k}">${n === 5 ? [...'BINGO'].map((x, k) => `<b class="k${k}">${x}</b>`).join('') : '<b class="voll">Bingo</b>'}${c.map((x, k) => {
    const m = !x || (o.all ? v.raus.includes(x) : marks.has(k));
    return `<button data-k="z${k}" ${o.all ? 'disabled' : `data-do="bstempel" data-x="${k}"`} class="${m ? 'm' : ''}${o.line && o.line.includes(k) ? ' reihe' : ''}" style="--r:${(k * 47) % 40 - 20}deg;--i:${o.line ? o.line.indexOf(k) : 0}">${x || '<u>frei</u>'}${m && x ? '<i></i>' : ''}</button>`;
  }).join('')}</div>`;
}
HZ.UI.does.bstempel = (k, el) => {
  const v = V(); k = +k;
  if (!v || !v.card || v.phase !== 'zug' || marks.has(k) || !v.card[k]) return;
  if (!v.raus.includes(v.card[k])) { A.go('no', 0.6); A.haptic(40); if (el) { el.classList.remove('nix'); void el.offsetWidth; el.classList.add('nix'); } return; }
  marks.add(k); A.go('fist'); A.haptic(18); P.redraw();
};

P.add('bingo', {
  turn: () => false,
  must: () => false,
  seat: (s, i) => { const v = V(); return { out: s.gone, tg: s.pts ? `${s.pts} P.` : '', done: false, mark: v.phase === 'bingo' && v.win.includes(i) ? 'star' : '' }; },
  sub: () => `Runde ${V().round} von ${V().rounds}`,
  hint() {
    const v = V();
    if (v.phase === 'neu') return 'Neue Karten. Gleich kommt die erste Kugel.';
    if (v.phase === 'zug') return v.me < 0 ? '' : v.raus.length < v.lock ? 'Falsch gerufen. Du setzt kurz aus.' : v.n === 3 ? 'Drei in einer Reihe? Dann ruf!' : 'Fünf in einer Reihe? Dann ruf!';
    return '';
  },
  btns() {
    const v = V();
    if (v.me < 0) return [];
    if (v.phase === 'zug') return [['bingo', 'Bingo!', 'red', v.raus.length < v.lock]];
    if (v.phase === 'bingo') return !v.win.includes(v.me) && v.win.length && mine(v) ? [['bingo', 'Ich auch!', 'glow'], ...St.more(v).map(b => [b[0], b[1], 'paper', b[3]])] : St.more(v);
    return [];
  },
  bingo() { P.act({ type: 'bingo' }); },
  stage() {
    const v = V(), k = v.round + ':' + v.n;
    if (k !== key || !v.raus.length) { key = k; marks = new Set(); }
    if (v.phase === 'bingo') {
      if (!v.show) return '<div class="stagehead">Der Topf ist leer<small>Keiner hat gerufen</small></div>';
      const l = v.win.map(i => (i === v.me ? 'du' : esc(P.at(i))));
      return `<div class="stagehead">${v.show.i === v.me ? 'Du hast' : `${esc(P.at(v.show.i))} hat`} Bingo!<small>${l.length > 1 ? `Auch gerufen: ${St.list(l.slice(1))}` : `${v.raus.length} Kugeln waren draußen`}</small></div>${card(v.show.c, { k: 'show', all: 1, line: v.show.l })}`;
    }
    const x = v.raus[v.raus.length - 1];
    return `<div class="ziehung" data-k="zieh"><div class="hole" data-k="hole"></div><div class="jetzt1" data-k="j">${x ? ball(x, 'gross') : ''}</div><p data-k="p${x || 0}">${x ? esc(HZ.content.bingo[x - 1]) : `Runde ${v.round}`}</p></div>
      <div class="kugeln" data-k="alt">${v.raus.slice(0, -1).slice(-9).reverse().map(y => ball(y)).join('')}</div>${v.card ? card(v.card, { k: 'karte' + v.round }) : ''}`;
  },
  deco(v, L, t) {
    if (v.phase === 'bingo') return;
    const q = St.spot(), u = q.u, [a, b] = G.toTable(q.x, q.y + 16 * u), dt = Math.min(0.05, Math.max(0, t - last)), s = 60 * u, left = Math.min(15, Math.ceil((v.max - v.raus.length) / v.max * 15));
    last = t; jig = Math.max(0, jig - dt * 1.6);
    X.shade(a, b, s * 1.25, s * 0.4, 0.6);
    G.solid({ mesh: 'schale', mat: 10, u: a, v: b, h: 0, s, col: [0.44, 0.25, 0.11], par: [0.5, 0, 0, 0], both: true });
    for (let k = 0; k < left; k++) {
      const w = k * 2.4 + jig * jig * 5, r = Math.sqrt((k % 9 + 0.5) / 9) * 0.62 * s, top = k > 8;
      G.solid({ mesh: 'ball', mat: 0, u: a + Math.cos(w) * r * (top ? 0.55 : 1), v: b + Math.sin(w) * r * (top ? 0.55 : 1), h: s * (top ? 0.66 : 0.40) + Math.abs(Math.sin(t * 17 + k * 2)) * jig * s * 0.5, s: s * 0.185, col: HUE[k % 5], col2: HUE[k % 5], par: [0.9, 0, 1, 0] });
    }
  },
  leave() { St.hush(); key = ''; marks = new Set(); },
}, {
  neu() { A.go('shuffle'); },
  zug(e) { jig = 1; A.go('dice', 0.7); A.go('knock', 0.7, 0.18); St.speak(`${e.x}. ${HZ.content.bingo[e.x - 1]}`); },
  falsch(e, x) { x.pop(e.p, 'Verrufen!', 'bad'); A.go('crowd', 0.8); if (P.mine(e.p)) { A.go('no'); A.haptic([60, 40, 60]); } },
  bingo(e, x) {
    for (const id of e.p) x.pop(id, 'Bingo!', 'say good');
    if (e.first) stamp(e.p.some(P.mine) ? 'Bingo!' : `Bingo,\n${P.nm(e.p[0])}!`, { ms: 1400, sound: 'sting' });
    if (e.p.some(P.mine)) { A.go('win'); P.FX.confetti(110); A.haptic([40, 40, 40, 40, 120]); } else A.go('crowd', 1, 0.2);
  },
  leer() { stamp('Alles verschlafen', { ms: 1300, cls: 'soft', sound: 'lose' }); },
});
})(globalThis.HZ);
