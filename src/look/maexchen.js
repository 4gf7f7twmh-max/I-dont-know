(function (HZ) {
'use strict';

// Mäxchen: Der Becher wandert um den Tisch, unter ihm klappern zwei echte Würfel
const { esc, stamp } = HZ.UI;
const P = HZ.Play, T = HZ.Table, A = HZ.Audio, G = HZ.Gfx, D = HZ.Dice, St = HZ.Stage;
const V = () => P.v, M = HZ.MAX, sm = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const c = { u: 0, v: 0, s: 0, open: 0, on: false, last: 0, shake: -9, turn: 0, reveal: -9, hit: false, ph: -1, spot: null };
const now = () => performance.now() / 1000;
const two = (n, cls) => (n ? `<span class="paar ${cls || ''}">${St.die(Math.floor(n / 10))}${St.die(n % 10)}</span>` : '');
const mine = (v) => v.me >= 0 && v.at === v.me && !v.over;
// Wo steht der Becher gerade?
function goal(v, L) {
  const U = L.U;
  if (v.phase === 'auf' || !L.ring) { const q = c.spot || { x: L.cx, y: L.cy, h: 200 * U, u: U }; return [...G.toTable(q.x, q.y + q.h * 0.30), L.px(Math.min(104 * U, q.h * 0.5) / U, q.y)]; }
  const q = L.seat[v.at];
  if (!q) return [...G.toTable(L.cx, L.cy), 70 * U];
  let x = L.cx + (q.x - L.cx) * (L.port ? 0.55 : 0.74), y = L.cy + (q.y - L.cy) * (L.port ? 0.72 : 0.60);
  if (Math.abs(x - L.cx) < 150 * U && Math.abs(y - L.cy) < 84 * U) y = L.cy + (q.y < L.cy ? -84 : 100) * U;
  return [...G.toTable(x, y + 24 * U), L.px(66, y)];
}
function pair(n, u, v, a, s) {
  const x = Math.floor(n / 10), y = n % 10;
  for (const [k, d] of [[x, -1], [y, 1]]) { const du = d * a * 1.42, dv = d * a * 0.32 - s * 0.10; D.shadow(u + du, v + dv, a, a, 0); G.Thing.die(u + du, v + dv, a, a, D.face(k, d * 0.24 + c.turn * 0.1)); }
}
P.add('maexchen', {
  mode: (v) => (v.phase === 'sagen' && v.at === v.me ? 'bench' : 'ring'),
  must: () => { const v = V(); return mine(v) && v.phase !== 'auf' && !v.hold; },
  turn: (i) => { const v = V(); return v.phase !== 'auf' && i === v.at; },
  seat: (s, i) => { const v = V(); return { out: s.gone || !v.leb[i], dots: T.L.ring ? v.leb[i] : 0, tg: !v.leb[i] ? 'raus' : T.L.ring ? '' : `${v.leb[i]} Deckel`, done: false, mark: v.leb[i] ? '' : 'dead' }; },
  sub: () => `Runde ${V().round}`,
  hint() {
    const v = V();
    if (v.phase === 'auf') return '';
    if (!mine(v)) return v.phase === 'wurf' ? `${P.at(v.at)} würfelt gleich.` : v.phase === 'sagen' ? `${P.at(v.at)} überlegt sich etwas.` : `${P.at(v.at)} muss sich entscheiden.`;
    return '';
  },
  btns() {
    const v = V();
    if (!mine(v)) return [];
    if (v.phase === 'wurf') return [['wurf', 'Würfeln', 'glow']];
    if (v.phase === 'glaub') return [['hoch', v.say === 21 ? 'Aufdecken (2 Deckel)' : 'Aufdecken!', 'red'], ['glaub', v.say === 21 ? 'Glauben (1 Deckel)' : 'Glauben', 'glow']];
    return [];
  },
  stage() {
    const v = V(), said = v.say ? `<div class="ansage" data-k="an${v.chain.length}_${v.n}">${St.face(v.seats[v.from].id)}<div><small>${esc(P.du(v.from))} ${v.from === v.me ? 'sagst' : 'sagt'}</small><b>${esc(M.name(v.say))}</b></div>${two(v.say)}</div>` : '';
    if (v.phase === 'auf') {
      const r = v.res;
      return `${St.hole(150, 'auf')}<div class="mid0 breit" data-k="auf${v.n}"><h3>${r.d ? (r.lie ? `${esc(P.du(r.from))} ${r.from === v.me ? 'hast' : 'hat'} gelogen` : `${esc(P.du(r.from))} ${r.from === v.me ? 'hast' : 'hat'} die Wahrheit gesagt`) : `${esc(P.du(r.by))} ${r.by === v.me ? 'glaubst' : 'glaubt'} das Mäxchen`}</h3><p>${r.d ? `Angesagt ${esc(M.name(r.say))}, darunter ${esc(M.name(r.d))}. ` : ''}${esc(P.du(r.loser))} ${r.loser === v.me ? 'verlierst' : 'verliert'} ${r.cost === 1 ? 'einen Deckel' : 'zwei Deckel'}${r.out ? ` und ${r.loser === v.me ? 'bist' : 'ist'} raus` : ''}.</p></div>`;
    }
    if (v.phase === 'sagen' && v.at === v.me) {
      const lo = M.rang(v.say), has = M.rang(v.d), b = (n) => `<button data-do="move" data-x="sag" data-y="${n}" data-k="n${n}" class="${n === v.d ? 'sel' : ''} ${n === 21 ? 'max' : ''}">${n === 21 ? 'Mäxchen' : n}</button>`;
      return `${said ? `<div class="waiting">Du musst über <b>${esc(M.name(v.say))}</b> kommen.</div>` : '<div class="waiting">Du fängst an. Alles ist erlaubt.</div>'}${St.hole(196, 'peek')}<div class="stagehead small">Du hast ${esc(M.name(v.d))}<small>${has > lo ? 'Sag die Wahrheit oder leg was drauf.' : 'Zu wenig. Jetzt hilft nur eine Lüge.'}</small></div><div class="maxgrid" data-k="grid">${M.ORDER.filter((n, k) => k > lo).map(b).join('')}</div>`;
    }
    if (said) return said + (mine(v) ? '<div class="waiting">Glaubst du das?</div>' : '');
    return v.phase === 'wurf' ? `<div class="stagehead small">${mine(v) ? 'Du fängst an' : `${esc(P.at(v.at))} fängt an`}<small>Neue Runde</small></div>` : '';
  },
  after() { c.spot = St.spot(); },
  items: () => [],
  deco(v, L, t) {
    const dt = Math.min(0.05, Math.max(0, t - c.last)), g = goal(v, L), n = now(), U = L.U;
    c.last = t;
    if (!c.on) { c.on = true; c.u = g[0]; c.v = g[1]; c.s = g[2]; }
    const k = 1 - Math.exp(-dt * 8);
    c.u += (g[0] - c.u) * k; c.v += (g[1] - c.v) * k; c.s += (g[2] - c.s) * k;
    c.turn += Math.hypot(g[0] - c.u, g[1] - c.v) * dt * 0.01;
    const st = n - c.shake, SH = 1.0, busy = st < SH, a = c.s * 0.165;
    if (!busy && !c.hit) { c.hit = true; A.go('cupdown'); G.kick(0.25); const p = G.fromTable(c.u, c.v, 0); P.FX.dust({ x: p[0], y: p[1], z: 4 }, 6); A.haptic(14); }
    const peek = v.phase === 'sagen' && v.at === v.me && !busy && st > SH + 0.25, show = v.phase === 'auf' && v.res && v.res.d, rt = n - c.reveal;
    c.open += ((peek ? 1 : 0) - c.open) * (1 - Math.exp(-dt * 9));
    if ((peek || c.open > 0.02) && v.d) pair(v.d, c.u, c.v, a, c.s);
    let pose = { u: c.u, v: c.v, h: 0, tilt: sm(c.open) * 1.12, turn: c.turn };
    if (busy) pose = D.shake(pose, st, SH, U);
    if (show) { const o = sm((rt - 0.75) / 0.5); if (o > 0) pair(v.d, c.u, c.v, a, c.s); pose = { u: c.u + o * 60 * U, v: c.v + o * 120 * U, h: o * 210 * U, tilt: o * 0.6, turn: c.turn }; if (o >= 1) pose = null; }
    if (pose) D.cup(pose, c.s);
  },
  leave() { c.on = false; c.shake = -9; c.hit = true; c.open = 0; },
}, {
  runde(e) { if (P.mine(e.p)) A.go('turn', 1, 0.2); },
  wurf() { c.shake = now(); c.hit = false; A.go('rattle'); },
  sagt(e, x) { x.pop(e.p, M.name(e.x), 'say'); A.go(e.x === 21 ? 'sting' : 'tap'); St.speak(e.x === 21 ? 'Mäxchen!' : M.name(e.x)); if (e.x === 21) stamp('Mäxchen?', { ms: 1100, cls: 'soft', color: '#ffd34d' }); },
  auf(e, x) {
    c.reveal = now();
    const w = e.d ? 1250 : 300;
    if (e.d) A.go('drum');
    setTimeout(() => {
      if (!P.v || P.v.g !== 'maexchen') return;
      stamp(!e.d ? 'Geglaubt' : e.lie ? 'Gelogen!' : 'Stimmt!', { ms: 1300, color: e.lie ? 'var(--red)' : '#2f8f4e', cls: 'ink', sound: e.lie ? 'burn' : 'sting' });
      G.shake = 7; G.kick(0.4);
      if (P.mine(e.loser)) A.haptic([60, 40, 120]);
    }, w);
    x.pop(e.loser, e.cost === 1 ? 'Ein Deckel weg' : 'Zwei Deckel weg', 'bad', w + 1100);
    if (e.out) x.pop(e.loser, 'Raus!', 'bad', w + 2500);
  },
});
})(globalThis.HZ);
