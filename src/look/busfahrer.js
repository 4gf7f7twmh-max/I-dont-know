(function (HZ) {
'use strict';

// Busfahrer: Karten aufdecken, Pyramide, Busfahrt
const { esc, stamp } = HZ.UI;
const P = HZ.Play, A = HZ.Audio, G = HZ.Gfx, St = HZ.Stage, Art = HZ.Art;
const V = () => P.v;
const FRAGE = [['Rot oder Schwarz?', 'Daneben kostet 1 km'], ['Höher oder tiefer?', 'Daneben kostet 2 km'], ['Dazwischen oder außerhalb?', 'Daneben kostet 3 km'], ['Welche Farbe?', 'Daneben kostet 4 km']];
const KNOPF = [[['rot', 'Rot', 'red'], ['schwarz', 'Schwarz', 'dark']], [['hoch', 'Höher', 'glow'], ['tief', 'Tiefer', 'blue']], [['innen', 'Dazwischen', 'glow'], ['aussen', 'Außerhalb', 'blue']], [['S', 'Pik', 'dark'], ['H', 'Herz', 'red'], ['D', 'Karo', 'red'], ['C', 'Kreuz', 'dark']]];
const SAGT = { rot: 'Rot', schwarz: 'Schwarz', hoch: 'Höher', tief: 'Tiefer', innen: 'Dazwischen', aussen: 'Außerhalb', S: 'Pik', H: 'Herz', D: 'Karo', C: 'Kreuz' };
const free = (v) => v.me >= 0 && v.seats[v.me].ask && !v.seats[v.me].done && !v.hold;
const row = (k) => (k < 4 ? 1 : k < 7 ? 2 : k < 9 ? 3 : 4);
const km = (n) => `${n} km`;
const BUS = '<svg viewBox="0 0 200 104"><path d="M10 22C10 12 18 8 28 8H160C178 8 186 24 190 46L194 62V82H10Z" fill="#ffd34d" stroke="#191d2e" stroke-width="5" stroke-linejoin="round"/><path d="M20 20H48V46H20ZM56 20H84V46H56ZM92 20H120V46H92Z" fill="#a8e0ff" stroke="#191d2e" stroke-width="4" stroke-linejoin="round"/><path d="M130 20H158C168 20 174 32 178 48H130Z" fill="#a8e0ff" stroke="#191d2e" stroke-width="4" stroke-linejoin="round"/><path d="M10 58H193" stroke="#d3372a" stroke-width="8"/><path d="M182 66h11" stroke="#fff6d6" stroke-width="8" stroke-linecap="round"/><g class="rad" style="transform-origin:46px 84px"><circle cx="46" cy="84" r="16" fill="#2b2c38" stroke="#191d2e" stroke-width="4"/><path d="M46 74V94M36 84H56" stroke="#dfe5ee" stroke-width="4"/></g><g class="rad" style="transform-origin:152px 84px"><circle cx="152" cy="84" r="16" fill="#2b2c38" stroke="#191d2e" stroke-width="4"/><path d="M152 74V94M142 84H162" stroke="#dfe5ee" stroke-width="4"/></g></svg>';

P.add('busfahrer', {
  must: () => { const v = V(); return (v.phase === 'tipp' || v.phase === 'geben' || v.phase === 'bus') && free(v); },
  turn: (i) => { const v = V(); return i === v.drv && v.phase !== 'ziel'; },
  seat: (s, i) => { const v = V(); return { out: s.gone, tg: km(v.km[i]), ct: v.phase === 'bus' || v.phase === 'fahrt' || v.phase === 'ziel' ? undefined : v.h[i].length || undefined, done: v.phase === 'tipp' || v.phase === 'geben' ? s.done : false, mark: i === v.drv ? 'star' : '' }; },
  sub: () => { const v = V(); return v.at >= 0 && v.at < 10 ? `Karte ${v.at + 1} von 10` : v.at < 0 ? `Frage ${Math.min(4, v.q + 1)} von 4` : ''; },
  hint() {
    const v = V(), n = v.seats.filter(s => s.ask && !s.done && !s.gone).length;
    if (v.phase === 'geben') return free(v) ? 'Du hast den Wert! Wem schenkst du die Kilometer?' : `${St.list(v.seats.filter(s => s.ask && !s.done).slice(0, 3).map(s => P.nm(s.id)))} ${n === 1 ? 'verschenkt' : 'verschenken'} Kilometer.`;
    if (v.phase === 'tipp') return free(v) ? '' : `Noch ${n} überlegen.`;
    if (v.phase === 'bus') return free(v) ? 'Gleicher Wert zählt als daneben.' : '';
    return '';
  },
  btns() {
    const v = V();
    if (v.phase === 'tipp' && free(v)) return KNOPF[v.q].map(([k, n, c]) => ['t_' + k, n, c]);
    if (v.phase === 'bus' && free(v)) return [['hoch', 'Höher', 'glow'], ['tief', 'Tiefer', 'blue']];
    if (v.phase === 'ziel') return St.more(v);
    if ((v.phase === 'bus' || v.phase === 'fahrt') && v.me >= 0 && v.me !== v.drv) return [['hupe', 'Hupen', 'paper']];
    return [];
  },
  t_rot: () => P.act({ type: 'tipp', x: 'rot' }), t_schwarz: () => P.act({ type: 'tipp', x: 'schwarz' }), t_hoch: () => P.act({ type: 'tipp', x: 'hoch' }), t_tief: () => P.act({ type: 'tipp', x: 'tief' }), t_innen: () => P.act({ type: 'tipp', x: 'innen' }), t_aussen: () => P.act({ type: 'tipp', x: 'aussen' }),
  t_S: () => P.act({ type: 'tipp', x: 'S' }), t_H: () => P.act({ type: 'tipp', x: 'H' }), t_D: () => P.act({ type: 'tipp', x: 'D' }), t_C: () => P.act({ type: 'tipp', x: 'C' }),
  hupe() { P.act({ type: 'hupe' }); A.go('hupe'); },
  stage() {
    const v = V(), me = v.me;
    if (v.phase === 'tipp' || v.phase === 'auf') {
      const mine = me >= 0 ? v.h[me] : [], w = 78, n = v.phase === 'tipp' ? v.q : v.q + 1, r = v.res && me >= 0 ? v.res[me] : null;
      const cards = me < 0 ? '' : `<div class="pkr" data-k="mein">${Array.from({ length: 4 }, (_, k) => (k < n ? St.pk(mine[k], 'm' + k, w, k === n - 1 && v.phase === 'auf' ? 'flip' : '') : k === v.q && v.phase === 'tipp' ? St.pk('', 'm' + k, w, 'lockt') : `<div class="pk leer" data-k="l${k}" style="--w:${w}"></div>`)).join('')}</div>`;
      const rest = v.seats.map((s, i) => i).filter(i => i !== me && !v.seats[i].gone);
      return `<div class="stagehead" data-k="q${v.q}">${FRAGE[v.q][0]}<small>${FRAGE[v.q][1]}</small></div>${cards}${v.phase === 'tipp' ? (v.my ? `<div class="mysay" data-k="ms">Dein Tipp: ${SAGT[v.my]}</div>` : '') : r ? `<div class="bescheid ${r.ok ? 'a1' : 'a0'}" data-k="an${v.q}"><b>${r.ok ? 'Richtig!' : `Daneben, ${km(v.q + 1)}`}</b></div>` : ''}<div class="pkl" data-k="andere">${rest.map(i => `<div class="pko" data-k="o${i}">${St.face(v.seats[i].id)}<div class="pkr">${v.h[i].map((c, k) => St.pk(c, `o${i}_${k}`, 25, k === v.h[i].length - 1 && v.phase === 'auf' ? 'flip' : '')).join('')}</div>${v.res && v.res[i] ? `<i class="${v.res[i].ok ? 'ja' : 'nein'}"></i>` : ''}</div>`).join('')}</div>`;
    }
    if (v.at < 10 && ['pyramide', 'dreh', 'geben', 'gab'].includes(v.phase)) {
      const R = [[9], [7, 8], [4, 5, 6], [0, 1, 2, 3]], mine = me >= 0 ? v.h[me] : [], now = v.at >= 0 ? HZ.rank(v.pyr[v.at]) : 0, f = v.phase === 'geben' && free(v);
      const pyr = `<div class="pyr ${f ? 'eng' : ''}" data-k="pyr">${R.map((l, r) => `<div class="pkr" data-k="r${r}">${l.map(k => St.pk(v.pyr[k], 'p' + k, (f ? 44 : 58) * (HZ.Table.L.port ? 1 : 0.86), (k === v.at ? 'jetzt ' : '') + (v.pyr[k] ? 'flip' : ''))).join('')}<em>${4 - r} km</em></div>`).join('')}</div>`;
      const hand = mine.length ? `<div class="pkr hand" data-k="hand">${mine.map((c, k) => St.pk(c, 'h' + c + k, 46, now && HZ.rank(c) === now && v.phase !== 'gab' ? 'passt' : '')).join('')}</div>` : me >= 0 ? '<div class="waiting">Alle Karten los. Den Bus fährt jemand anders.</div>' : '';
      if (v.phase === 'pyramide') return `<div class="stagehead">Die Pyramide<small>Gleicher Wert auf der Hand? Ablegen und Kilometer verschenken.</small></div>${pyr}`;
      return pyr + (f ? St.faces(v.seats.filter((s, i) => i !== me && !s.gone).map(s => s.id), { do: 'busgib', note: (id) => `<small>${km(v.km[v.seats.findIndex(s => s.id === id)])}</small>` }) : v.phase === 'gab' ? `<div class="gibt" data-k="g${v.at}">${v.gab.slice(0, 4).map((g, k) => `<div data-k="g${k}" style="--i:${k}">${St.face(v.seats[g.i].id)}<b>${km(g.n)}</b>${St.face(v.seats[g.to].id)}</div>`).join('')}</div>` : '') + (v.phase === 'gab' ? '' : hand);
    }
    const id = v.drv >= 0 ? v.seats[v.drv].id : '';
    if (v.phase === 'fahrer') return `<div class="stagehead">${v.drv === me ? 'Du fährst den Bus' : `${esc(P.at(v.drv))} fährt den Bus`}<small>Die meisten Karten auf der Hand: ${v.h[v.drv].length}</small></div><div class="bus an" data-k="bus">${BUS}${St.face(id)}</div>`;
    if (v.phase === 'ziel') return `<div class="stagehead">${v.da ? 'Endstation!' : 'Feierabend!'}<small>${v.da ? (v.tries ? `${v.tries} ${v.tries === 1 ? 'Fehler' : 'Fehler'} unterwegs` : 'Fehlerfrei durchgekommen') : 'Zwölf Fehler, der Bus bleibt stehen'}</small></div><div class="bus ab" data-k="bus2">${BUS}${St.face(id)}</div>${St.scores(v.seats.filter(s => !s.gone).map((s) => ({ id: s.id, pts: v.km[v.seats.indexOf(s)] })), { k: 'km' })}`;
    const l = v.bus, w = 62;
    return `<div class="bus klein" data-k="bus">${BUS}${St.face(id)}</div><div class="pkr strecke" data-k="str${v.tries}">${Array.from({ length: 5 }, (_, k) => (k < l.length ? St.pk(l[k], `b${v.tries}_${k}`, w, k === l.length - 1 && k ? 'flip' : '') : k === l.length ? St.pk('', `b${v.tries}_${k}`, w, 'lockt') : `<div class="pk leer" data-k="bl${k}" style="--w:${w}"></div>`)).join('')}</div>${v.phase === 'fahrt' ? `<div class="bescheid ${v.ok ? 'a1' : 'a0'}" data-k="bf${v.ph}"><b>${v.ok ? 'Weiter!' : 'Daneben, 1 km'}</b></div>` : `<div class="waiting">${v.drv === me ? 'Ist die nächste Karte höher oder tiefer?' : `${esc(P.at(v.drv))} überlegt.`}</div>`}<div class="waiting">${v.tries ? `${v.tries} Fehler bisher` : 'Vier richtige Ansagen am Stück bis zur Endstation'}</div>`;
  },
  after(el) { St.cards(el); },
}, {
  frage() { A.go('deal'); },
  auf(e) {
    A.go('slap'); A.go('slap', 0.7, 0.1);
    const v = V(), me = v.me >= 0 && v.seats[v.me].id;
    setTimeout(() => { if (!P.v || P.v.phase !== 'auf') return; if (me && e.ok.includes(me)) { A.go('turn'); const q = P.spotOf(me); if (q) P.FX.confetti(22, q.x, q.y); } else if (me) { A.go('no'); A.haptic(90); } if (v.seats.length > 2 && e.ok.length === 0) stamp('Alle daneben!', { ms: 1200, cls: 'soft', sound: 'crowd' }); }, 520);
  },
  pyramide() { for (let k = 0; k < 10; k++) A.go('deal', 1, k * 0.09); },
  dreh() { A.go('slap'); },
  geben(e) { if (e.p.some(P.mine)) { A.go('turn'); A.haptic([25, 25, 50]); } },
  gab(e, x) { e.l.forEach(([a, b, n], k) => setTimeout(() => { A.go('coins' in P.FX ? 'chip' : 'tap'); x.pop(b, `+${n} km`, 'bad'); if (P.mine(b)) { A.haptic(80); G.shake = 5; } void a; }, 300 + k * 420)); },
  fahrer(e) { A.go('hupe'); A.go('crowd', 1, 0.4); G.shake = 6; if (P.mine(e.p)) A.haptic([120, 60, 200]); },
  los() { A.go('hupe'); },
  fahrt(e, x) { A.go('slap'); setTimeout(() => { if (e.ok) { A.go('turn'); if (e.n >= 5) { A.go('win'); P.FX.confetti(120); } } else { A.go('lose', 0.6); G.shake = 7; x.pop(e.p, '+1 km', 'bad'); if (P.mine(e.p)) A.haptic([80, 40, 120]); } }, 420); },
  ziel(e) { stamp(e.ok ? 'Endstation!' : 'Feierabend!', { ms: 1300, sound: e.ok ? 'win' : 'lose' }); A.go('hupe', 1, 0.5); },
  hupe(e, x) { if (!P.mine(e.p)) A.go('hupe', 0.6); x.pop(e.p, 'Tuut!', 'say'); },
});
HZ.UI.does.busgib = (id) => { A.go('tap'); P.act({ type: 'gib', x: id }); };
void Art;
})(globalThis.HZ);
