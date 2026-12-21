(function (HZ) {
'use strict';

// Wahrheit oder Pflicht auf dem Tisch: eine echte Flasche, die sich andrehen lässt
const { esc, stamp, does } = HZ.UI;
const P = HZ.Play, T = HZ.Table, A = HZ.Audio, G = HZ.Gfx, X = G.Thing, R = G.rot, St = HZ.Stage;
const PI = Math.PI, TAU = PI * 2;
const V = () => P.v;

const sp = { a: 0.7, from: 0.7, to: 0.7, t: 9, T: 4.3, last: 0, near: -1, roll: 0, hold: null };
const wrap = (x) => ((x % TAU) + TAU) % TAU;
function land() {
  const v = V(), i = v ? v.cur : -1;
  if (i < 0) return;
  const q = T.L.seat[i];
  G.kick(0.35); G.shake = 5 * T.L.U;
  A.go('clink'); A.haptic(i === v.me ? [40, 50, 120] : 20);
  stamp(i === v.me ? 'Du!' : P.at(i), { ms: 900, cls: 'soft' });
  if (q) P.FX.stars(q.x, q.y, 22, [1, 0.8, 0.35]);
}
// Flasche in der Mitte, dreht sich um ihren Schwerpunkt und wird von der Reibung gebremst
function bottle(v, L, t) {
  const dt = Math.min(0.05, Math.max(0, t - sp.last)), U = L.U, [cu, cv] = G.toTable(L.cx, L.cy), s = Math.min(230 * U, L.ra ? Math.min(L.ra, L.rb) * 1.45 : 230 * U);
  sp.last = t;
  let speed = 0;
  if (sp.hold) sp.a += (sp.hold.a - sp.a) * Math.min(1, dt * 26);
  else if (sp.t < sp.T) {
    const was = sp.a;
    sp.t += dt;
    const x = Math.min(1, sp.t / sp.T);
    sp.a = sp.from + (sp.to - sp.from) * (1 - Math.pow(1 - x, 2.35));
    speed = Math.abs(sp.a - was) / Math.max(dt, 0.001);
    sp.roll += (sp.a - was) * 0.35;
    if (x >= 1) { sp.a = sp.to; land(); }
    // Bei jedem, an dem der Hals vorbeikommt, tickt es
    let best = -1, d = 9;
    v.seats.forEach((q, i) => { if (!L.seat[i] || !L.ring) return; const w = Math.abs(wrap(St.angle(i) - sp.a + PI) - PI); if (w < d) { d = w; best = i; } });
    if (best !== sp.near) { sp.near = best; A.go('tick'); if (best === v.me) A.haptic(10); }
  }
  const c = Math.cos(sp.a), sn = -Math.sin(sp.a), h = 0.137 * s, u = cu - c * s * 0.44, w = cv - sn * s * 0.44;
  X.shade(cu, cv, s * 0.60, h * 0.6, 0.72, sp.a, s * 0.20);
  G.decal(cu + 10 * U, cv - 14 * U, 0.4, s * 0.42, [0.25, 0.9, 0.35], 0.16, 3, 0, undefined, sp.a, s * 0.17);
  if (speed > 3) { const k = Math.min(1, (speed - 3) / 14); G.decal(cu, cv, h, s * 0.56, [0.55, 0.9, 0.6], 0.10 * k, 4, 0.5); }
  X.bottle(u, w, s, R.mul(R.y(sp.a), R.mul(R.z(-PI / 2), R.y(sp.roll))), h);
}
const spinTo = (i, n) => { const g = St.angle(i); sp.from = sp.a; sp.to = sp.a + n * TAU + wrap(g - sp.a); sp.t = 0; sp.hold = null; };

const FACE = {
  w: '<svg viewBox="-50 -50 100 100"><circle r="40" fill="#fff" stroke="#101833" stroke-width="5"/><path d="M-22-8c6-9 14-9 20 0M4-8c6-9 14-9 20 0" fill="none" stroke="#101833" stroke-width="5" stroke-linecap="round"/><path d="M-20 12c10 14 32 14 42-2-2 24-38 28-42 2Z" fill="#d3372a" stroke="#101833" stroke-width="4" stroke-linejoin="round"/></svg>',
  p: '<svg viewBox="-50 -50 100 100"><path d="M8-44-26 6h20l-10 38L30-10H8Z" fill="#ffd166" stroke="#101833" stroke-width="5" stroke-linejoin="round"/></svg>',
};
let run = 0;                     // Nummer der laufenden Stoppuhr
P.add('wop', {
  mode: (v) => (v.phase === 'flasche' || v.phase === 'dreh' ? 'ring' : 'bench'),
  turn: (i) => { const v = V(); return v.phase === 'flasche' ? i === v.spinner : v.phase === 'wahl' && i === v.cur; },
  seat(s, i) { const v = V(); return { out: s.gone, tg: s.pts ? `${s.pts} P.` : '', mark: ['wahl', 'aufgabe', 'fazit'].includes(v.phase) && i === v.cur ? 'star' : '', done: v.phase === 'aufgabe' || v.phase === 'eigene' ? s.done : false }; },
  hint() {
    const v = V(), me = v.me === v.cur;
    if (v.phase === 'eigene') return v.wrote >= 2 ? 'Danke. Gleich geht es los.' : '';
    if (v.phase === 'flasche') return v.spinner === v.me ? 'Wisch an der Flasche oder tipp auf Drehen.' : `${P.at(v.spinner)} dreht die Flasche.`;
    if (v.phase === 'wahl') return me ? 'Was nimmst du?' : `${P.at(v.cur)} überlegt.`;
    if (v.phase === 'aufgabe') return me ? (v.swap ? '' : 'Tauschkarten sind alle.') : v.me >= 0 && !v.seats[v.me].done ? 'Zählt das?' : 'Warten auf die anderen.';
    return '';
  },
  btns() {
    const v = V(), me = v.me === v.cur;
    if (v.phase === 'flasche' && v.spinner === v.me) return [['spin', 'Drehen', 'glow']];
    if (v.phase === 'aufgabe') return me ? [['no', 'Kneifen', 'paper'], ...(v.swap ? [['swap', `Tauschen (${v.swap})`, 'paper']] : [])] : v.seats[v.me].done ? [] : [['nein', 'Gekniffen', 'paper'], ['ja', 'Gilt!', 'glow']];
    return [];
  },
  spin() { P.act({ type: 'spin', x: 0.35 + Math.random() * 0.5 }); },
  grab(kind, x, y, name, el) {
    const v = V();
    if (v.phase !== 'flasche' || v.spinner !== v.me) return;
    const r = el.getBoundingClientRect(), w = Math.atan2(-(y - r.height / 2), x - r.width / 2), now = performance.now();
    if (kind === 'down') { sp.hold = { w, a: sp.a, v: 0, t: now, sum: 0 }; return; }
    const h = sp.hold;
    if (!h) return;
    if (kind === 'move') { const d = wrap(w - h.w + PI) - PI, dt = Math.max(1, now - h.t); h.w = w; h.a += d; h.sum += Math.abs(d); h.v = h.v * 0.6 + d / dt * 1000 * 0.4; h.t = now; return; }
    const pw = Math.abs(h.v);
    sp.hold = null; sp.from = sp.to = sp.a; sp.t = sp.T;
    if (now - h.t < 120 && (pw > 2.2 || (h.sum < 0.05 && now - h.t < 60))) P.act({ type: 'spin', x: Math.min(1, pw / 26) });
  },
  deco(v, L, t) { if (L.ring) bottle(v, L, t); },
  items(v, L, ctx) { if (L.ring) ctx.keep.push([L.cx, L.cy, 122 * L.U]); return []; },
  stage() {
    const v = V(), me = v.me === v.cur, who = v.cur >= 0 ? P.at(v.cur) : '';
    if (v.phase === 'eigene') {
      if (v.me < 0 || v.wrote >= 2) return St.wait(v.seats.filter(s => s.ask && !s.done).length, 'schreiben noch.');
      return `<div class="stagehead">${v.wrote ? 'Jetzt eine Aufgabe' : 'Schreib eine Frage'}<small>${v.wrote ? 'Etwas, das jeder hier machen kann.' : 'Etwas, das du von jemandem hier wissen willst.'}</small></div>${St.input({ k: 'eig' + v.wrote, send: 'eigene', max: 120, ph: v.wrote ? 'Sprich drei Minuten wie …' : 'Was war dein …' })}`;
    }
    if (v.phase === 'flasche') return v.spinner === v.me ? '<div class="hit ringhit" data-grab="flasche"></div>' : '';
    if (v.phase === 'dreh') return '';
    if (v.phase === 'wahl') return me ? `<div class="stagehead">Wahrheit oder Pflicht?</div><div class="pair"><button class="tcard blue pickc" data-do="move" data-x="w">${FACE.w}<h3>Wahrheit</h3><small>1 Punkt</small></button><button class="tcard red pickc" data-do="move" data-x="p">${FACE.p}<h3>Pflicht</h3><small>2 Punkte</small></button></div>`
      : `${St.who(v.seats[v.cur].id, 'big')}<div class="pair soft"><div class="tcard blue pickc">${FACE.w}</div><div class="tcard red pickc">${FACE.p}</div></div>`;
    if (!v.task) return '';
    const t = v.task, truth = v.kind === 'w', by = t.by >= 0 ? `Geschrieben von ${esc(P.at(t.by))}` : '';
    const card = St.card({ k: 'a' + v.round + t.t.slice(0, 24), cls: truth ? 'blue' : 'red', kick: `${truth ? 'Wahrheit' : 'Pflicht'} für ${me ? 'dich' : esc(who)}`, text: St.names(t.t), more: by ? `<small>${by}</small>` : '' });
    if (v.phase === 'fazit') return card + `<div class="verdict ${v.ok ? 'ok' : ''}" data-k="urteil">${v.ok ? `Gilt! +${truth ? 1 : 2}` : 'Gekniffen'}</div>`;
    let more = '';
    if (t.sec) more += run === v.round ? St.watch(t.sec, 'uhr' + v.round) : me ? `<button class="btn" data-do="move" data-x="los">Stoppuhr starten: ${t.sec} s</button>` : `<div class="waiting">${esc(who)} startet gleich die Stoppuhr: ${t.sec} Sekunden.</div>`;
    if (v.said) more += `<div class="saidbox" data-k="s${v.said.length}">${St.names(v.bot || !truth ? v.said : v.said)}</div>`;
    if (me && truth) more += St.input({ k: 'ant' + v.round, send: 'say', max: 140, ph: 'Antwort tippen oder laut sagen', label: 'Zeigen' });
    const n = v.seats.filter(s => s.ask && !s.done && !s.gone).length;
    if (me) more += St.wait(n, n === 1 ? 'muss noch entscheiden, ob es gilt.' : 'entscheiden noch, ob es gilt.');
    return card + more;
  },
  leave() { sp.t = sp.T; run = 0; },
}, {
  deal: () => {},
  spin(e) { const v = V(), i = v.seats.findIndex(s => s.id === e.to); run = 0; if (i < 0 || !T.L.ring) return; spinTo(i, e.n); A.go('whoosh'); if (v.me >= 0 && e.p === v.seats[v.me].id) A.haptic(24); },
  wahl() { A.go('sting'); A.go('deal'); const t = V().task; if (t) setTimeout(() => St.speak(St.plain(t.t)), 500); },
  swap(e, x) { x.pop(e.p, 'Andere Karte!', ''); A.go('deal'); const t = V().task; if (t) St.speak(St.plain(t.t)); },
  said(e, x) { x.pop(e.p, 'Hat geantwortet', 'good'); A.go('sting'); },
  los() { run = V().round; A.go('turn'); P.redraw(); },
  schrieb: () => {},
  fazit(e, x) { run = 0; x.pop(e.p, e.ok ? `+${e.n}` : 'Gekniffen', e.ok ? 'good' : 'bad'); A.go(e.ok ? 'sting' : 'lose'); const q = P.spotOf(e.p); if (e.ok && q) P.FX.confetti(e.n * 34, q.x, q.y); },
});
void does;
})(globalThis.HZ);
