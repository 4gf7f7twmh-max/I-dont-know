(function (HZ) {
'use strict';

// Werwolf: Mondlicht auf dem Tisch, Rollenkarten, Fingerzeige quer über die Runde
const { esc, stamp } = HZ.UI;
const P = HZ.Play, T = HZ.Table, A = HZ.Audio, G = HZ.Gfx, St = HZ.Stage;
const V = () => P.v;
const S = 'stroke="#0b0f28" stroke-width="4.500" stroke-linejoin="round" stroke-linecap="round"';
const ART = {
  w: `<svg viewBox="-50 -50 100 100"><circle r="42" cy="-2" fill="#ffe9b0" ${S}/><path d="M-32 48c0-18 4-24 7-32l-7-40 17 14c10-4 20-4 30 0l17-14-7 40c3 8 7 14 7 32Z" fill="#4a5170" ${S}/><path d="M-21 6l15 4c-2 6-11 5-15-4Zm42 0L6 10c2 6 11 5 15-4Z" fill="#ffd34d" ${S} stroke-width="2.500"/><path d="M-11 18c4-5 18-5 22 0l-4 16c-4 5-10 5-14 0Z" fill="#8d95b5" ${S} stroke-width="3"/><path d="M-6 19c3-3 9-3 12 0-2 5-10 5-12 0Z" fill="#0b0f28"/><path d="M-13 33c7 6 19 6 26 0-3 14-23 14-26 0Z" fill="#7a1420" ${S} stroke-width="3"/><path d="M-9 36l2 6 3-5M9 36l-2 6-3-5" fill="#fff"/></svg>`,
  s: `<svg viewBox="-50 -50 100 100"><path d="M-26 32h52l6 14h-64Z" fill="#7a4a22" ${S}/><circle cy="-4" r="34" fill="#8a7bff" ${S}/><path d="M-22-10c4-14 14-20 24-19-10 5-15 11-16 24Z" fill="#fff" opacity=".6"/><path d="M-18 6C-8-8 8-8 18 6 8 18-8 18-18 6Z" fill="#fff" ${S} stroke-width="3"/><circle cy="5" r="6.500" fill="#0b0f28"/><path d="M34-40l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" fill="#ffd98c" ${S} stroke-width="2.500"/></svg>`,
  n: `<svg viewBox="-50 -50 100 100"><path d="M-12-30C-12-50 12-50 12-30" fill="none" ${S} stroke-width="6"/><path d="M-20-30h40l5 12h-50Z" fill="#c9862b" ${S}/><path d="M-22-18h44l-4 48h-36Z" fill="#ffe27a" ${S}/><path d="M0 24c-12-6-9-18 0-30 9 12 12 24 0 30Z" fill="#ff8a2a" ${S} stroke-width="3"/><path d="M-24 30h48v13h-48Z" fill="#c9862b" ${S}/><path d="M-12-18l2 48M12-18l-2 48" ${S} stroke-width="3" fill="none"/></svg>`,
  f: `<svg viewBox="-50 -50 100 100"><path d="M-46 16c10-10 26-12 46-12s36 2 46 12c-12 14-80 14-92 0Z" fill="#3f6b33" ${S}/><path d="M-26 8c0-30 6-42 18-38 6 2 10 2 16 0 12-4 18 8 18 38-12 7-40 7-52 0Z" fill="#4f8a3a" ${S}/><path d="M-26 2c14 6 38 6 52 0v9c-14 6-38 6-52 0Z" fill="#7a4a22" ${S} stroke-width="3"/><path d="M18 2C18-20 28-38 44-44c0 18-6 36-18 46" fill="#d3372a" ${S} stroke-width="3.500"/></svg>`,
  d: `<svg viewBox="-50 -50 100 100"><path d="M-34 44V0L0-30 34 0v44Z" fill="#f3dfae" ${S}/><path d="M-44 4 0-38 44 4" fill="none" stroke="#a83a26" stroke-width="13" stroke-linejoin="round" stroke-linecap="round"/><path d="M-9 44V20H9v24Z" fill="#7a4a22" ${S}/><path d="M-26 8h12v12h-12ZM14 8h12v12H14Z" fill="#ffd34d" ${S} stroke-width="3"/><path d="M16-34v-10h9v18" fill="#a83a26" ${S} stroke-width="3"/></svg>`,
};
const WHAT = {
  w: 'Nachts sucht ihr zusammen ein Opfer aus. Am Tag tust du ganz harmlos.',
  s: 'Jede Nacht erfährst du von einer Person, ob sie ein Werwolf ist. Sei vorsichtig damit, was du sagst.',
  n: 'Jede Nacht beschützt du eine Person vor den Wölfen. Nie zweimal hintereinander dieselbe.',
  f: 'Du hast keine Aufgabe in der Nacht. Aber wenn es dich trifft, nimmst du noch jemanden mit.',
  d: 'Du hast keine besondere Gabe. Beobachte, frag nach und finde die Wölfe.',
};
const NIGHT = { w: 'Wen fresst ihr?', s: 'Wen willst du durchschauen?', n: 'Wen beschützt du?', f: 'Wen hast du im Verdacht?', d: 'Wen hast du im Verdacht?' };
const count = (v) => St.list(['w', 's', 'n', 'f', 'd'].filter(r => v.count[r]).map(r => `${v.count[r]} ${v.count[r] === 1 ? HZ.ROLE[r] : { w: 'Werwölfe', d: 'Dorfbewohner' }[r] || HZ.ROLE[r]}`));
const seen = (v) => (v.seen.length ? `<div class="sight" data-k="sight">${v.seen.slice(-6).map(s => `<span class="${s.w ? 'w' : ''}" data-k="s${s.i}">${esc(P.at(s.i))}: ${s.w ? 'Werwolf!' : 'harmlos'}</span>`).join('')}</div>` : '');
const live = (v) => v.me >= 0 && !v.out[v.me];
let chirp = 0;

P.add('werwolf', {
  mode: (v) => (v.phase === 'rolle' ? 'bench' : 'ring'),
  must: () => { const v = V(); return v.me >= 0 && v.seats[v.me].ask && !v.seats[v.me].done && !v.hold; },
  turn: (i) => V().shot === i,
  seat(s, i) {
    const v = V(), n = Object.values(v.votes).filter(x => x === i).length, k = v.known[i];
    return { out: s.gone || v.out[i], bd: n || '', tg: (v.out[i] || (k && i !== v.me && (k === 'w' || v.ghost))) ? HZ.ROLE[k] || '' : '', cls: k === 'w' ? 'hot' : '', mark: v.out[i] ? 'dead' : v.my === i ? (v.role === 'w' ? 'prey' : 'star') : k === 'w' && i !== v.me ? 'pack' : '', done: v.phase === 'nacht' || v.phase === 'tag' || v.phase === 'rolle' ? s.done : false };
  },
  sub: () => { const v = V(); return v.phase === 'rolle' ? '' : `${['tag', 'urteil', 'morgen'].includes(v.phase) ? 'Tag' : 'Nacht'} ${Math.max(1, v.night)}`; },
  who(id) {
    const v = V(), i = v.seats.findIndex(s => s.id === id);
    if (!live(v) && v.shot !== v.me) return false;
    if (v.hold || !v.seats[v.me].ask || v.seats[v.me].done) return false;
    if (v.phase === 'nacht' || v.phase === 'schuss') { P.act({ type: 'wer', x: id }); return true; }
    if (v.phase === 'tag' && i !== v.me) { if (!v.out[i]) P.act({ type: 'zeig', x: id }); return true; }
    return false;
  },
  hint() {
    const v = V(), me = v.me >= 0 && v.seats[v.me].ask && !v.seats[v.me].done;
    if (v.phase === 'nacht') return me ? 'Tipp am Tisch jemanden an.' : live(v) ? 'Schlaf gut. Gleich wird es hell.' : 'Du siehst alles und schweigst.';
    if (v.phase === 'schuss') return v.shot === v.me ? 'Tipp jemanden an, der mitkommt.' : `${P.at(v.shot)} war der Förster und nimmt jemanden mit.`;
    if (v.phase === 'tag') return !live(v) ? 'Du siehst alles und schweigst.' : v.seats[v.me].done ? 'Warten auf die anderen.' : v.votes[v.me] === undefined ? 'Redet. Dann tipp jemanden an.' : `Du zeigst auf ${P.at(v.votes[v.me])}.`;
    return '';
  },
  btns() {
    const v = V(), me = v.me >= 0 && v.seats[v.me].ask && !v.seats[v.me].done;
    if (!me) return [];
    if (v.phase === 'rolle') return [['ok', 'Verstanden', 'glow']];
    if (v.phase === 'tag') return v.votes[v.me] === undefined ? [['nix', 'Enthalten', 'paper']] : [['fest', 'Festlegen', 'red glow']];
    return [];
  },
  deco(v, L, t) {
    // Mondfleck auf dem Tuch, nachts zirpt es
    const night = v.phase === 'nacht' || v.phase === 'rolle' || (v.phase === 'schuss' && v.night), [u, w] = G.toTable(L.cx, L.cy);
    G.tintTo = v.over ? [1, 1, 1] : night ? [0.62, 0.70, 1.16] : v.phase === 'morgen' ? [1.08, 0.86, 0.80] : [1, 1, 1];
    if (night) { G.decal(u, w, 0.4, 170 * L.U, [0.55, 0.66, 1], 0.30 + 0.04 * Math.sin(t * 0.7), 3, 0); G.decal(u + Math.sin(t * 0.13) * 90 * L.U, w + 30 * L.U, 0.6, 120 * L.U, [0.02, 0.03, 0.10], 0.28, 3, 0); }
    if (night && t - chirp > 3.4) { chirp = t + Math.random() * 2; A.go('cricket'); }
  },
  items: () => [],
  stage() {
    const v = V(), alive = v.out.filter((o, i) => !o && !v.seats[i].gone).length, open = v.seats.filter(s => s.ask && !s.done && !s.gone).length;
    if (v.phase === 'rolle') {
      if (v.me < 0) return St.wait(open, 'schauen sich ihre Rolle an.');
      const mates = v.known.map((k, i) => (k === 'w' && i !== v.me ? P.at(i) : '')).filter(Boolean);
      return St.card({ k: 'rolle', cls: 'night', kick: 'Nur für deine Augen', title: v.role === 'w' ? 'Du bist ein Werwolf' : v.role === 's' ? 'Du bist die Seherin' : v.role === 'n' ? 'Du bist der Nachtwächter' : v.role === 'f' ? 'Du bist der Förster' : 'Du wohnst im Dorf', more: `<div class="roleimg">${ART[v.role]}</div><p class="mid">${WHAT[v.role]}</p>${mates.length ? `<small>Mit dir im Rudel: ${esc(St.list(mates))}</small>` : ''}` })
        + `<div class="waiting">Im Spiel: ${esc(count(v))}</div>` + (v.seats[v.me].done ? St.wait(open, open === 1 ? 'schaut noch.' : 'schauen noch.') : '');
    }
    if (v.phase === 'nacht') {
      const a = Object.entries(v.pack).map(([x, y]) => [+x, y]);
      if (!live(v)) return `<div class="mid0 night"><h3>Nacht ${v.night}</h3><p>${St.wait(open, 'sind noch wach.')}</p></div>`;
      return St.arrows(a, 'rudel') + `<div class="mid0 night" data-k="nacht${v.night}"><div class="roleimg klein">${ART[v.role]}</div><h3>${v.my >= 0 ? (v.role === 'w' ? `${esc(P.at(v.my))} riecht lecker` : 'Augen zu') : NIGHT[v.role]}</h3>${v.role === 's' ? seen(v) : ''}${v.my >= 0 ? St.wait(open, open === 1 ? 'ist noch wach.' : 'sind noch wach.') : ''}</div>`;
    }
    if (v.phase === 'tag') {
      const a = Object.entries(v.votes).filter(([x]) => !v.out[x]).map(([x, y]) => [+x, y]);
      return St.arrows(a, 'finger') + `<div class="mid0" data-k="tag${v.night}"><h3>Wer ist ein Wolf?</h3><p>${alive} leben noch. Im Spiel waren am Anfang ${esc(count(v))}.</p>${v.role === 's' && live(v) ? seen(v) : ''}</div>`;
    }
    if (v.phase === 'schuss') return `<div class="mid0 night" data-k="schuss"><div class="roleimg klein">${ART.f}</div><h3>${v.shot === v.me ? 'Wen nimmst du mit?' : 'Der Förster zielt'}</h3></div>`;
    const s = v.say;
    if (!s) return '';
    const head = s.t === 'morgen' ? (s.i < 0 ? 'Alle leben noch!' : `${esc(P.at(s.i))} ${s.i === v.me ? 'wurdest' : 'wurde'} gefressen`) : s.t === 'schuss' ? `${esc(P.at(s.i))} ${s.i === v.me ? 'musst' : 'muss'} mit` : s.i < 0 ? (s.tie ? 'Unentschieden' : 'Niemand gewählt') : `${esc(P.at(s.i))} ${s.i === v.me ? 'fliegst' : 'fliegt'} raus`;
    const text = s.i < 0 ? (s.t === 'morgen' ? (s.safe ? 'Der Nachtwächter war rechtzeitig da.' : 'Die Wölfe haben nichts erwischt.') : 'Heute muss keiner gehen.') : `Das war: ${HZ.ROLE[s.r]}`;
    return `<div class="mid0 ${s.i >= 0 && s.r === 'w' ? 'gut' : ''}" data-k="${s.t}${v.ph}">${s.i >= 0 ? `<div class="roleimg klein">${ART[s.r]}</div>` : ''}<h3>${head}</h3><p>${text}</p></div>`;
  },
  title: (r) => (r.team === 'w' ? 'Die Werwölfe gewinnen' : 'Das Dorf gewinnt'),
  leave() { G.tintTo = [1, 1, 1]; },
}, {
  nacht(e) { stamp(`Nacht ${e.n}`, { ms: 1500, cls: 'soft', color: '#8fa8ff' }); A.go('howl'); St.speak(e.n === 1 ? 'Es wird Nacht. Alle schließen die Augen. Die Werwölfe suchen sich ein Opfer.' : 'Es wird wieder Nacht.'); },
  morgen(e, x) {
    A.go('bell');
    St.speak(e.p ? `Es wird hell. ${P.nm(e.p)} wurde in der Nacht gefressen. Das war: ${HZ.ROLE[e.r]}.` : 'Es wird hell. Alle leben noch.');
    if (!e.p) { stamp('Alle leben!', { ms: 1500, color: '#ffd98c' }); return; }
    const q = P.spotOf(e.p);
    A.go('thud', 1, 0.5); G.shake = 8;
    if (q) setTimeout(() => P.FX.sparks(q.x, q.y, 20, 40, [0.8, 0.05, 0.08], 0.9), 500);
    if (P.mine(e.p)) A.haptic([200, 80, 260]);
    void x;
  },
  tag() { A.go('sting'); stamp('Redet!', { ms: 1000, cls: 'soft' }); },
  zeig(e) { A.go('tick'); if (P.mine(e.to)) A.haptic(22); },
  urteil(e) {
    A.go('knock'); A.go('thud', 1, 0.35); G.shake = 9;
    St.speak(e.p ? `${P.nm(e.p)} fliegt raus. Das war: ${HZ.ROLE[e.r]}.` : 'Unentschieden. Heute muss keiner gehen.');
    if (e.p && e.r === 'w') { stamp('Ein Wolf!', { ms: 1500, sound: 'sting', color: '#ffd98c' }); P.FX.confetti(70); } else if (e.p) stamp('Unschuldig!', { ms: 1500, cls: 'soft', color: '#ff8a78' });
    if (e.p && P.mine(e.p)) A.haptic([200, 80, 260]);
  },
  schuss(e) { A.go('sting'); if (P.mine(e.p)) A.haptic([60, 40, 60]); },
  tot(e) { A.go('boom'); G.shake = 12; St.speak(`${P.nm(e.p)} muss mit. Das war: ${HZ.ROLE[e.r]}.`); },
});
void T;
})(globalThis.HZ);
