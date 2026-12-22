(function (HZ) {
'use strict';

// Der Spieltisch: Aufstellung der Plätze, Lage jeder Karte, Kartenflug und Bedienung mit dem Finger.
// Jede Karte hat einen Schlüssel. Ändert sich ihre Ziellage, fliegt sie dorthin. Fehlende Nachrichten
// schaden deshalb nicht: Der Tisch zeigt immer den aktuellen Stand.

const G = HZ.Gfx, CELL = G.CELL, ASP = HZ.Art.CARD_H / HZ.Art.CARD_W;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const PI = Math.PI;
const jit = (s) => { let h = 7; for (let k = 0; k < s.length; k++) h = (h * 31 + s.charCodeAt(k)) | 0; return ((h >>> 0) % 1000) / 500 - 1; };   // -1..1, je Karte immer gleich

const T = HZ.Table = {
  view: null, L: null, ents: new Map(), leaving: [], labels: [], sel: new Set(), aim: null, hover: null, playable: null,
  on: { tap() {}, spot() {}, land() {} }, busy: 0, safe: { t: 0, b: 0, l: 0, r: 0 }, fast: 1,
};

// ---------- Aufstellung ----------
T.layout = function (v) {
  if (HZ.games[v.g].party) return partyLayout(v);
  const W = G.W, H = G.H, s = T.safe, port = H >= W * 0.95, n = v.seats.length, me = v.me;
  const U = port ? clamp(Math.min(W / 390, (H - s.t - s.b) / 740), 0.72, 1.6) : clamp(Math.min(W / 900, (H - s.t - s.b) / 500), 0.66, 1.55);
  const rest = me >= 0 ? n - 1 : n, L = { W, H, U, port, seat: [] };
  const S = L.size = (rest <= 4 ? 56 : rest <= 7 ? 50 : rest <= 11 ? 43 : rest <= 15 ? 37 : 33) * U;
  const cards = me >= 0 ? v.hand.length : 0, noHand = me < 0 || (v.g !== 'blackjack' && !cards);

  // Hand
  const base = v.g === 'schwimmen' || v.g === 'poker' ? 118 : 97;
  L.per = Math.max(6, Math.floor((W - 26 * U - 90 * U) / (27 * U)) + 1);
  L.rows = Math.max(1, Math.ceil(cards / L.per));
  L.hw = base * U * [1, 0.94, 0.86, 0.78][Math.min(3, L.rows - 1)];
  const hh = L.hw * ASP;
  L.rowGap = hh * 0.40;
  L.handY = H - s.b - hh * (port ? 0.40 : 0.34);
  L.handTop = noHand ? H - s.b - 84 * U : L.handY - (L.rows - 1) * L.rowGap - hh / 2 - 8 * U;
  L.barH = 48 * U;
  L.barY = L.handTop - 12 * U - L.barH;                 // Knopfleiste, Oberkante
  L.barX = port ? 0 : Math.max(0, W / 2 - 390 * U);
  L.me = { x: L.barX + 36 * U + s.l, y: L.barY + L.barH / 2, s: 46 * U };

  // Plätze der anderen: ein Bogen von links unten über oben nach rechts unten, im Uhrzeigersinn
  const mx = S / 2 + 13 * U + Math.max(s.l, s.r), yT = s.t + S / 2 + (port ? 64 : 30) * U, rc = port ? 74 * U : 90 * U;
  const yB = Math.max(yT + rc + 10, L.barY - S * 0.5 - 40 * U);
  const side = yB - yT - rc, top = W - 2 * mx - 2 * rc, arc = rc * PI / 2, total = 2 * side + 2 * arc + top;
  const gap = rest > 1 ? Math.min(total / (rest - 1), (port ? 142 : 190) * U) : 0;
  const at = (d) => {
    if (d < side) return [mx, yB - d];
    d -= side;
    if (d < arc) { const a = d / rc; return [mx + rc - Math.cos(a) * rc, yT + rc - Math.sin(a) * rc]; }
    d -= arc;
    if (d < top) return [mx + rc + d, yT];
    d -= top;
    if (d < arc) { const a = d / rc; return [W - mx - rc + Math.sin(a) * rc, yT + rc - Math.cos(a) * rc]; }
    d -= arc;
    return [W - mx, yT + rc + d];
  };
  const cx = W / 2;
  let low = yT, sides = false;
  for (let k = 0; k < rest; k++) {
    const i = me >= 0 ? (me + 1 + k) % n : k;
    const [x, y] = at(total / 2 + (k - (rest - 1) / 2) * gap);
    const sd = y > yT + rc * 0.45 ? (x < cx ? -1 : 1) : 0;
    if (sd) sides = true;
    L.seat[i] = { x, y, s: S, side: sd };
    if (!sd) low = Math.max(low, Math.min(y, yT + rc * 0.45));
  }
  if (me >= 0) L.seat[me] = { x: L.me.x, y: L.me.y, s: L.me.s, me: true };
  // Bühne: der freie Platz in der Mitte
  L.x0 = sides ? mx + S / 2 + 12 * U : 16 * U + s.l;
  L.x1 = W - L.x0;
  L.y0 = low + S / 2 + 26 * U;
  L.y1 = L.barY - 12 * U;
  L.cx = cx; L.cy = (L.y0 + L.y1) / 2;
  L.dropY = L.handTop - 6 * U;
  return room(L);
};
// Partyspiele: entweder sitzen alle im Kreis (ring) oder als Reihe am oberen Rand (bench), damit die Mitte frei ist
function partyLayout(v) {
  const W = G.W, H = G.H, s = T.safe, port = H >= W * 0.95, n = v.seats.length, me = v.me, ring = HZ.Play.GAME[v.g].mode(v) === 'ring';
  const U = port ? clamp(Math.min(W / 390, (H - s.t - s.b) / 740), 0.72, 1.6) : clamp(Math.min(W / 900, (H - s.t - s.b) / 440), 0.66, 1.55);
  const L = { W, H, U, port, seat: [], party: true, ring, rows: 1, per: 9, hw: 90 * U, rowGap: 0, handY: H + 200, handTop: H, dropY: H };
  L.barH = 54 * U;
  L.barY = H - s.b - L.barH - (port ? 12 : 6) * U;
  L.barX = port ? 0 : Math.max(0, W / 2 - 390 * U);
  const cx = W / 2, order = Array.from({ length: n }, (_, k) => (me >= 0 ? (me + k) % n : k));
  if (ring) {
    const S = L.size = (n <= 5 ? 62 : n <= 8 ? 55 : n <= 12 ? 47 : n <= 16 ? 40 : 35) * U;
    const yT = s.t + S / 2 + (port ? 66 : 24) * U, yB = L.barY - S / 2 - (port ? 30 : 16) * U, a = port ? W / 2 - S / 2 - 14 * U - Math.max(s.l, s.r) : Math.min(W / 2 - S - 60 * U, 330 * U), b = (yB - yT) / 2, cy = (yT + yB) / 2;
    // Gleiche Abstände auf der Ellipse
    const N = 240, len = [0];
    const pt = (k) => { const w = PI / 2 + k / N * 2 * PI; return [cx + Math.cos(w) * a, cy + Math.sin(w) * b]; };
    for (let k = 1; k <= N; k++) { const p = pt(k - 1), q = pt(k); len[k] = len[k - 1] + Math.hypot(q[0] - p[0], q[1] - p[1]); }
    order.forEach((i, k) => { const d = len[N] * k / n; let j = 0; while (len[j + 1] < d) j++; const p = pt(j + (d - len[j]) / Math.max(1e-6, len[j + 1] - len[j])); L.seat[i] = { x: p[0], y: p[1], s: S, side: 0, mine: i === me, ring: true }; });
    L.x0 = 14 * U + s.l; L.x1 = W - 14 * U - s.r; L.y0 = yT + S / 2 + 26 * U; L.y1 = yB - S / 2 - 8 * U;
    L.cx = cx; L.cy = cy; L.ra = a; L.rb = b;
  } else {
    const x0 = (port ? 8 : 62) * U + s.l, x1 = W - (port ? 8 : 62) * U - s.r, w = x1 - x0;
    let S = 44 * U, per = Math.floor(w / (S * 1.32));
    if (n > per) { S = 40 * U; per = Math.floor(w / (S * 1.28)); }
    if (n > per * 2) { S = 34 * U; per = Math.floor(w / (S * 1.25)); }
    if (n > per * 2 && !port) { S = 28 * U; per = Math.floor(w / (S * 1.2)); }
    L.size = S;
    const rows = Math.ceil(n / per), each = Math.ceil(n / rows), step = Math.min(w / each, S * 1.75), yy = s.t + (port ? 56 : 8) * U + S / 2, rh = S + (port ? 27 : 20) * U;
    order.forEach((i, k) => { const r = Math.floor(k / each), m = r < rows - 1 ? each : n - each * (rows - 1); L.seat[i] = { x: (x0 + x1) / 2 + ((k % each) - (m - 1) / 2) * step, y: yy + r * rh, s: S, side: 0, mine: i === me }; });
    L.x0 = 12 * U + s.l + (port ? 0 : 0); L.x1 = W - 12 * U - s.r; L.y0 = yy + (rows - 1) * rh + S / 2 + (port ? 28 : 22) * U; L.y1 = L.barY - 8 * U;
    L.cx = cx; L.cy = (L.y0 + L.y1) / 2;
  }
  L.me = { x: cx, y: L.barY, s: L.size };
  return room(L);
}
// Kamera, Tischplatte und Licht zur Aufstellung
function room(L) {
  const { W, H, U, port, cx } = L, s = T.safe;
  T.L = L;
  G.unit = U;
  G.setCam({ cx, cy: H * (port ? 0.42 : 0.40), P: (port ? 1150 : 1000) * U, tilt: port ? 0.70 : 0.66, y0: H + 30 * U });
  const fy = s.t + (port ? 118 : 74) * U, far = G.toTable(cx, fy)[1], near = (port ? 112 : 104) * U;
  const a = G.toTable(W * (port ? 0.985 : 0.9), fy)[0] + 18 * U, b = (far - near) / 2;
  G.table = [(far + near) / 2, a, b, Math.min(a, b) * (port ? 0.62 : 0.8)];
  const m = G.toTable(cx, L.cy);
  G.lamp.u0 = 0; G.lamp.v0 = m[1];
  G.pool = port ? [0, m[1], 330 * U, 420 * U] : [0, m[1], 470 * U, 330 * U];
  const pr = Math.min(W * (port ? 0.68 : 0.4), (L.y1 - L.y0) * 0.72, 330 * U);
  G.printAt = [0, m[1], pr, pr];
  // Der Tisch wird nach hinten kleiner. px(n, y) ist das Tischmaß, das dort am Bildschirm n Einheiten breit wirkt.
  L.px = (n, y) => n * U * Math.abs(G.toTable(cx + 1, y)[0]);
  // Freie Breite auf einer Höhe: Randplätze zählen nur, wo sie auch sitzen
  L.span = (y, h) => { let a = 14 * U + s.l, b = W - 14 * U - s.r; L.seat.forEach(q => { if (q && q.side && Math.abs(q.y - y) < h + q.s * 0.75) { if (q.side < 0) a = Math.max(a, q.x + q.s / 2 + 12 * U); else b = Math.min(b, q.x - q.s / 2 - 12 * U); } }); return Math.min(cx - a, b - cx); };
  return L;
}

// ---------- Lage der Karten ----------
// Alle Hilfen geben eine Ziellage in Weltkoordinaten zurück.
const flat = (sx, sy, w, r, h, f) => { const [u, v] = G.toTable(sx, sy), [x, y, z] = G.world(u, v, h || 0.6); return { x, y, z, p: 1, r: r || 0, f: f || 0, w }; };
const up = (x, y, z, w, r, f, p) => ({ x, y, z, p: p || 0, r: r || 0, f: f || 0, w });

function handPose(k, n, L) {
  const rows = L.rows, per = Math.ceil(n / rows), row = Math.floor(k / per), m = row < rows - 1 ? per : n - per * (rows - 1), i = k - row * per;
  const w = L.hw, step = m > 1 ? Math.min(w * (n <= 3 ? 0.86 : 0.64), (L.W - 26 * L.U - w) / (m - 1)) : 0;
  const da = Math.min(0.062, 0.52 / Math.max(3, m)), t = i - (m - 1) / 2, R = step / da || 1, a = t * da;
  return up(L.W / 2 + Math.sin(a) * R, L.handY - (rows - 1 - row) * L.rowGap + (1 - Math.cos(a)) * R, 12 + k * 0.4, w, a);
}
function fanPose(i, j, m, L) {
  const s = L.seat[i], a = (j - (m - 1) / 2) * Math.min(0.30, 1.5 / m), R = s.s * 0.80;
  return up(s.x + Math.sin(a) * R, s.y + s.s * 0.10 - Math.cos(a) * R * 0.92, 2 + j * 0.3, s.s * 0.50, a, PI);
}
// Offene Karten vor einem Platz
function openPose(i, j, m, w, L) {
  const s = L.seat[i], g = Math.min(w * 0.78, (s.side || !L.port ? 118 : 150) * L.U / Math.max(1, m)), d = s.s / 2 + (s.side ? 12 * L.U + (g * (m - 1) + w) / 2 : 43 * L.U + w * ASP * 0.42);
  const x = s.side ? s.x - s.side * d : clamp(s.x, 14 * L.U + (g * (m - 1) + w) / 2, L.W - 14 * L.U - (g * (m - 1) + w) / 2), y = s.side ? s.y : s.y + d;
  return up(x + (j - (m - 1) / 2) * g, y, 14 + j, w, (j - (m - 1) / 2) * 0.05, 0, 0.3);
}
const seatPose = (i, L, f) => { const s = L.seat[i]; return up(s.x, s.y, 4, s.s * 0.5, 0, f === undefined ? PI : f); };
T.seatOf = (id) => (T.view ? T.view.seats.findIndex(s => s.id === id) : -1);

// ---------- Karten im Bestand ----------
let uid = 0;
class Ent {
  constructor(k, card, pose) { this.k = k; this.c = card; this.cur = Object.assign({ tx: 0, ty: 0, bend: 0, dim: 0, hot: 0, a: 1, lift: 0, big: 1 }, pose); this.to = pose; this.from = pose; this.t = 1; this.dur = 1; this.arc = 0; this.ord = 0; this.wait = 0; }
  go(pose, o) {
    const a = this.to;
    if (this.t >= 1 || !o.force) {
      const same = Math.abs(a.x - pose.x) + Math.abs(a.y - pose.y) + Math.abs(a.z - pose.z) < 0.5 && Math.abs(a.r - pose.r) < 0.01 && a.f === pose.f && Math.abs(a.w - pose.w) < 0.5 && a.p === pose.p;
      if (same) return false;
    }
    const c = this.cur;
    this.from = { x: c.x, y: c.y, z: c.z, p: c.p, r: c.r, f: c.f, w: c.w };
    this.to = pose;
    const d = Math.hypot(pose.x - c.x, pose.y - c.y);
    this.t = 0;
    this.wait = (o.wait || 0) / 1000;
    this.dur = (o.dur || clamp(90 + d * 0.36, 140, 260)) / 1000 * T.fast;
    this.arc = o.arc === undefined ? (d > 60 ? clamp(d * 0.2, 18, 95) : 0) : o.arc;
    this.land = o.land || null;
    this.spin = o.spin || 0;
    return true;
  }
  get flying() { return this.t < 1; }
}

// items: [{ k, c, pose, ord, from, was, wait, land, dur, still }]
function sync(items, exit, first) {
  const seen = new Set();
  let news = 0;
  for (const it of items) {
    let e = T.ents.get(it.k), fresh = false;
    if (!e && it.was) { e = T.ents.get(it.was); if (e) { T.ents.delete(it.was); e.k = it.k; T.ents.set(it.k, e); if (T.drag && T.drag.e === e) T.drag = null; } }
    if (!e) {
      e = new Ent(it.k, it.c, Object.assign({}, it.from && !(first && it.still) ? it.from : it.pose));
      T.ents.set(it.k, e);
      fresh = !first;
      news++;
    }
    seen.add(it.k);
    if (it.c) e.c = it.c;
    e.ord = it.ord || 0;
    e.kind = it.kind || '';
    e.tap = it.tap;
    e.mark = it.mark || 0;
    e.noShadow = it.flatShadow === false;
    // Karten der anderen fliegen etwas langsamer und leuchten kurz nach, damit man sieht, was gelegt wurde
    const far = fresh && it.from && it.c && !it.dur && !it.still;
    if (e.go(it.pose, far ? Object.assign({}, it, { dur: 430 }) : it) && far) e.look = 1;
  }
  for (const [k, e] of T.ents) if (!seen.has(k)) {
    T.ents.delete(k);
    const pose = exit && exit(e);
    if (T.drag && T.drag.e === e) T.drag = null;
    if (!pose) continue;
    e.k = 'x' + (++uid);
    e.kind = 'leaving';
    e.tap = null; e.mark = 0;
    e.go(pose, { force: true, dur: pose.dur, wait: pose.wait || 0, land: pose.land });
    e.fade = pose.fade !== false;
    T.leaving.push(e);
  }
  return news;
}

// ---------- Die Tischbilder ----------
const SORT = { S: 0, H: 1, C: 2, D: 3 };
const sortBy = {
  durak: (v) => (c) => (c[0] === v.trump ? 1000 : 0) + SORT[c[0]] * 100 + HZ.rank(c),
  stiche: (v) => (c) => (c[0] === v.trump ? 1000 : 0) + SORT[c[0]] * 100 + HZ.rank(c),
  maumau: () => (c) => (HZ.rank(c) === 11 ? 1000 : 0) + SORT[c[0]] * 100 + HZ.rank(c),
  praesident: () => (c) => HZ.rank(c) * 10 + SORT[c[0]], luegen: () => (c) => HZ.rank(c) * 10 + SORT[c[0]],
  schwimmen: () => (c) => SORT[c[0]] * 100 + HZ.rank(c), poker: () => (c) => -HZ.rank(c) * 10 + SORT[c[0]],
};
T.sorted = (v) => { const f = (sortBy[v.g] || (() => () => 0))(v); return v.hand.slice().sort((a, b) => f(a) - f(b) || (a < b ? -1 : 1)); };

const last = (evs, e) => { for (let k = evs.length - 1; k >= 0; k--) if (evs[k].e === e) return evs[k]; return null; };

function deckItems(list, x, y, w, n, L, r) {
  const m = Math.min(11, Math.ceil(n / 3));
  for (let k = 0; k < m; k++) list.push({ k: 'd' + k, c: null, pose: flat(x + jit('d' + k) * 0.8, y, w, (r || 0) + jit('e' + k) * 0.025, 0.6 + k * 1.5 * L.U, PI), ord: 10 + k, still: true, arc: 0, flatShadow: k === 0, tap: k === m - 1 ? 'deck' : null });
}
function fans(list, v, L, deck, ctx, count) {
  const rest = v.seats.length - (v.me >= 0 ? 1 : 0), cap = rest > 11 ? 4 : rest > 7 ? 5 : 7;
  v.seats.forEach((s, i) => {
    if (i === v.me || !L.seat[i]) return;
    const m = Math.min(cap, count ? count(s, i) : s.n);
    for (let j = 0; j < m; j++) list.push({ k: `s${i}:${j}`, c: null, pose: fanPose(i, j, m, L), ord: 300 + i * 8 + j, from: ctx.src[s.id] || deck, wait: ctx.first ? 90 + j * 60 + i * 18 : 40 * j, dur: 230, kind: 'fan' });
  });
}
function handItems(list, v, L, deck, ctx) {
  const cards = T.sorted(v);
  cards.forEach((c, k) => {
    list.push({ k: c, c, pose: handPose(k, cards.length, L), ord: 2000 + k, kind: 'hand', tap: 'hand', from: ctx.src.me || deck, wait: ctx.first ? 120 + k * 62 : ctx.fresh.has(c) ? ctx.fresh.get(c) * 70 : 0, dur: ctx.first || ctx.fresh.has(c) ? 250 : 150, land: ctx.first || ctx.fresh.has(c) ? 'deal' : null });
  });
}

const S = {};
S.party = (v, L, ctx) => { const ui = HZ.Play.GAME[v.g]; if (ui.deco) ctx.deco = (t) => ui.deco(HZ.Play.v || v, T.L, t); if (ui.over) ctx.over = (t) => ui.over(HZ.Play.v || v, T.L, t); if (ui.items) return ui.items(v, L, ctx, { flat, up, deckItems, jit, seatPose }); return []; };

S.durak = (v, L, ctx) => {
  const it = [], U = L.U, over = v.over;
  const wide = !L.port, dx = wide ? L.x0 + 70 * U : L.cx - 34 * U, dy = wide ? L.cy : L.y0 + 42 * U, gx = wide ? L.x1 - 64 * U : L.x1 - 40 * U, gy = wide ? L.cy : L.y0 + 40 * U;
  const w = L.px(62, dy) / 0.86, deck = flat(dx, dy, w * 0.86, 0, 14, PI), bin = flat(gx, gy, w * 0.8, 0.3, 4, PI);
  if (v.deck > 0 && !over) {
    it.push({ k: v.deck > 1 || !v.hand.includes(v.trumpCard) ? v.trumpCard : 'tr', c: v.trumpCard, pose: flat(dx + 36 * U, dy + 2, w * 0.86, PI / 2, 0.5), ord: 5, from: deck, still: true, arc: 0 });
    deckItems(it, dx, dy, w * 0.86, v.deck - 1, L);
  }
  for (let k = 0; k < Math.min(7, Math.ceil(v.gone / 4)); k++) it.push({ k: 'g' + k, c: null, pose: flat(gx + jit('a' + k) * 9 * U, gy + jit('b' + k) * 7 * U, w * 0.78, jit('c' + k) * 1.5, 0.6 + k, PI), ord: 10 + k, still: true, arc: 0, wait: 170, from: flat(gx, gy, w * 0.78, 0, 1, PI) });
  const n = v.table.length, cols = wide ? 6 : 3, rows = Math.ceil(n / cols), top = wide ? L.y0 : dy + 58 * U, mid = (top + L.y1) / 2 - 2 * U, sw = wide ? L.x1 - L.x0 - 300 * U : 2 * L.span(mid, 60 * U);
  const stepX = Math.min(128 * U, sw / Math.max(1, Math.min(cols, Math.max(n, 2)))), stepY = Math.min(150 * U, (L.y1 - top) / Math.max(1, rows));
  const cs = Math.min(96, (stepX / U - 18), stepY / U * 0.74);
  T.slots = [];
  v.table.forEach((t, k) => {
    const row = Math.floor(k / cols), m = row < rows - 1 ? cols : n - cols * (rows - 1), x = L.cx + ((k % cols) - (m - 1) / 2) * stepX, y = mid + (row - (rows - 1) / 2) * stepY;
    const cw = L.px(cs, y), o = cs / 88 * U;
    T.slots.push({ x, y });
    const p = T.seatOf(t.by);
    it.push({ k: t.a, c: t.a, pose: flat(x - 9 * o, y - 7 * o, cw, jit(t.a) * 0.06 - 0.03, 1), ord: 100 + k * 4, from: p >= 0 && p !== v.me ? seatPose(p, L) : null, land: 'slap', tap: t.d ? null : 'a' + k });
    if (t.d) { const d = v.seats.findIndex(s => s.role === 'd'); it.push({ k: t.d, c: t.d, pose: flat(x + 11 * o, y + 10 * o, cw, 0.2 + jit(t.d) * 0.05, 3.2), ord: 101 + k * 4, from: d >= 0 && d !== v.me ? seatPose(d, L) : null, land: t.d[0] === v.trump && t.a[0] !== v.trump ? 'trump' : 'slap' }); }
  });
  const pick = last(ctx.evs, 'pickup');
  ctx.trash = pick ? seatPose(Math.max(0, T.seatOf(pick.p)), L) : bin;
  if (pick) ctx.src[pick.p] = flat(L.cx, mid, w, 0, 30, PI);
  if (pick && T.seatOf(pick.p) === v.me) ctx.src.me = null;
  fans(it, v, L, deck, ctx);
  handItems(it, v, L, deck, ctx);
  ctx.deco = () => { // Trumpfzeichen aufs Tuch gedruckt
    const [a, b] = G.toTable(v.deck > 0 ? dx + 88 * U : dx + 34 * U, dy + (v.deck > 0 ? 0 : 4)), red = v.trump === 'H' || v.trump === 'D';
    G.decal(a, b, 0.4, L.px(v.deck > 0 ? 15 : 30, dy), red ? [1, 0.36, 0.26] : [0.99, 0.95, 0.86], v.deck > 0 ? 0.95 : 0.8, 7, 0.75, CELL.suit + HZ.SUITS.indexOf(v.trump));
  };
  if (v.deck > 0) ctx.label('deck', dx - 2 * U, dy + 50 * U, `<b>${v.deck}</b>`, 'count');
  return it;
};

S.maumau = (v, L, ctx) => {
  const it = [], U = L.U, y = L.cy, cs = Math.min(106, (L.y1 - L.y0) / U * 0.46, L.span(y, 70 * U) / U * 0.62), w = L.px(cs, y), g = cs * U, dx = L.cx - g * 0.66, px = L.cx + g * 0.62;
  const deck = flat(dx, y, w, 0, 14, PI);
  deckItems(it, dx, y, w, v.deck, L);
  const by = last(ctx.evs, 'play'), who = by ? T.seatOf(by.p) : -1;
  const base = v.piled - v.top.length;
  v.top.forEach((c, k) => it.push({ k: c, c, pose: flat(px + jit(c) * 7 * U, y + jit(c + 'y') * 5 * U, w, jit(c + 'r') * 0.22, 1 + k * 1.1), ord: 100 + base + k, from: who >= 0 && who !== v.me ? seatPose(who, L) : deck, land: v.top.length - 1 === k ? (HZ.rank(c) === 7 || HZ.rank(c) === 11 ? 'trump' : 'slap') : null, tap: 'pile' }));
  ctx.trash = null;
  fans(it, v, L, deck, ctx);
  handItems(it, v, L, deck, ctx);
  const top = v.top[v.top.length - 1], wish = top && HZ.rank(top) === 11 && v.color !== top[0];
  ctx.deco = (t) => { // Laufendes Licht zeigt, in welche Richtung gespielt wird
    const [a, b] = G.toTable(L.cx - 4 * U, y), n = 36, R = w * 1.58, R2 = w * 1.22;
    for (let k = 0; k < n; k++) { const q = k / n * 2 * PI, f = ((k / n * 3 - (v.dir || 1) * t * 0.42) % 1 + 1) % 1, g = Math.pow(v.dir > 0 ? f : 1 - f, 3); G.decal(a - Math.cos(q) * R, b + Math.sin(q) * R2, 0.5, (2.6 + g * 3.2) * U, G.neon, 0.16 + g * 0.8, 3, 0.1); }
  };
  if (wish) ctx.over = (t) => { const p = G.screen(...G.world(...G.toTable(px, y), 74 * U)); const red = v.color === 'H' || v.color === 'D', col = red ? [1, 0.35, 0.28] : [0.85, 0.92, 1], b = Math.sin(t * 3) * 3 * U; G.spot(p[0], p[1] + b, 0, 62 * U, col, 0.34, 3, 0); G.spot(p[0], p[1] + b, 0, 33 * U, col, 0.95, 7, 0.55, CELL.suit + HZ.SUITS.indexOf(v.color)); };
  if (v.pend) ctx.label('pend', px + g * 0.62, y - g * 0.66, `+${v.pend}`, 'neon big');
  ctx.label('deck', dx, y + g * 0.76, `<b>${v.deck}</b>`, 'count');
  if (wish) ctx.label('wish', px, y + g * 0.78, `${HZ.SUIT_NAME[v.color]} gewünscht`, 'neon');
  return it;
};

S.praesident = (v, L, ctx) => {
  const it = [], U = L.U, y = L.cy + 8 * U, room = L.span(y, 70 * U) * 2, cs = Math.min(104, (L.y1 - L.y0) / U * 0.36), w = L.px(cs, y), deck = flat(L.cx, L.y0 + 20 * U, w * 0.6, 0, 20, PI);
  ctx.trash = flat(L.cx, L.y0 - 60 * U, w * 0.6, 0.4, 30, PI);
  const pl = v.trick ? v.trick.plays : [];
  pl.forEach((p, k) => {
    const age = pl.length - 1 - k, i = T.seatOf(p.by), m = p.cards.length, g = Math.min(cs * U * 0.46, (room - cs * U) / Math.max(1, m)), o = jit(p.cards[0]);
    p.cards.forEach((c, j) => it.push({ k: c, c, pose: flat(L.cx + (j - (m - 1) / 2) * g + o * 16 * U, y + 18 * U - Math.min(age, 3) * 30 * U, w, o * 0.13 + (j - (m - 1) / 2) * 0.07, 1 + (v.trick.more + k) * 0.6 + j * 0.3), ord: 100 + (v.trick.more + k) * 5 + j, from: i >= 0 && i !== v.me ? seatPose(i, L) : null, wait: j * 45, land: j === m - 1 ? (HZ.rank(c) === 14 || m > 2 ? 'trump' : 'slap') : 'tick' }));
  });
  if (!pl.length) ctx.trash = Object.assign(ctx.trash, { dur: 300 });
  fans(it, v, L, deck, ctx);
  handItems(it, v, L, deck, ctx);
  if (v.trick && v.trick.n > 1) ctx.label('need', L.cx, Math.min(L.y1 - 6 * U, y + 18 * U + cs * U * 0.80), `${['', '', 'Paare', 'Drillinge', 'Vierlinge'][v.trick.n] || v.trick.n + ' gleiche'}`, 'soft');
  return it;
};

S.stiche = (v, L, ctx) => {
  const it = [], U = L.U, n = v.seats.length, y = L.cy + (L.port ? 16 : 10) * U, cs = Math.min(n > 7 ? 80 : n > 5 ? 90 : 104, (L.y1 - L.y0) / U * 0.36), w = L.px(cs, y), wide = !L.port;
  const tx = wide ? L.x0 + 66 * U : L.x0 + 44 * U, ty = L.y0 + (wide ? 74 : 62) * U, tw = L.px(64, ty), deck = flat(tx, ty, tw, 0, 14, PI);
  const holt = last(ctx.evs, 'clear'), who = holt ? T.seatOf(holt.p) : -1;
  ctx.trash = who < 0 ? deck : who === v.me ? up(L.me.x, L.barY, 24, w * 0.4, 0, PI) : seatPose(who, L);
  if (v.phase !== 'ende') it.push({ k: v.tc, c: v.tc, pose: flat(tx, ty, tw, -0.12, 3), ord: 60, from: deck, wait: ctx.first ? 500 : 0, land: 'slap' });
  const quer = L.span(y, 70 * U) * 2, g = Math.min(cs * U * 0.86, (quer - cs * U) / Math.max(1, Math.max(3, v.tab.length) - 1)), m = v.tab.length;
  v.tab.forEach((t, k) => {
    const i = T.seatOf(t.by), o = jit(t.c), x = L.cx + (k - (m - 1) / 2) * g, hoch = v.win >= 0 && i === v.win;
    it.push({ k: t.c, c: t.c, pose: flat(x + o * 5 * U, y + o * 9 * U - (hoch ? 16 * U : 0), hoch ? w * 1.1 : w, o * 0.11, hoch ? 16 : 1 + k * 0.7), ord: 100 + k + (hoch ? 60 : 0), from: i >= 0 && i !== v.me ? seatPose(i, L) : null, land: t.c[0] === v.trump ? 'trump' : 'slap', mark: hoch });
    if (n < 9 || hoch) ctx.label('w' + t.by, x, Math.min(L.y1 - 4 * U, y + cs * U * 0.80), i === v.me ? 'Du' : ctx.name(t.by), hoch ? 'neon' : 'soft');
  });
  if (v.phase !== 'ende') ctx.label('trumpf', tx, ty + 56 * U, `Trumpf ${HZ.SUIT_NAME[v.trump]}`, 'soft');
  if (!m && v.phase !== 'ende') { const s = v.seats.reduce((q, x) => q + Math.max(0, x.bid), 0), alle = v.seats.every(x => x.bid >= 0); ctx.label('soll', L.cx, y, `${v.size} ${v.size === 1 ? 'Stich' : 'Stiche'}<small>${alle ? `${s} angesagt, ${s > v.size ? 'es wird eng' : 'es bleibt was übrig'}` : `${s} angesagt`}</small>`, 'neon big mitte'); }
  if (v.phase === 'ende') { const me = v.me >= 0 ? v.seats[v.me] : null; ctx.label('soll', L.cx, y, me ? (me.plus ? `Genau getroffen!<small>+${me.plus} Punkte</small>` : `Daneben<small>${me.bid} angesagt, ${me.got} gemacht</small>`) : `Runde ${v.no + 1} ist vorbei`, 'neon big mitte'); }
  fans(it, v, L, deck, ctx);
  handItems(it, v, L, deck, ctx);
  return it;
};

S.luegen = (v, L, ctx) => {
  const it = [], U = L.U, y = L.cy + 12 * U, cs = Math.min(98, (L.y1 - L.y0) / U * 0.38), w = L.px(cs, y), deck = flat(L.cx, L.y0 + 10 * U, w * 0.7, 0, 20, PI), shown = v.reveal ? v.reveal.cards : null;
  const lost = ctx.lost.slice(), pick = last(ctx.evs, 'pickup');
  let z = 0;
  v.lays.forEach((l, k) => {
    const lastOne = k === v.lays.length - 1, i = T.seatOf(l.by);
    for (let j = 0; j < l.n; j++) {
      const key = `l${k}:${j}`, a = jit(key + 'a'), b = jit(key + 'b');
      z++;
      if (lastOne && shown) {
        const m = shown.length, ww = Math.min(112 * U, (L.x1 - L.x0) / (m * 0.86 + 0.14)), c = shown[j];
        it.push({ k: c, was: key, c, pose: up(L.cx + (j - (m - 1) / 2) * ww * 0.9, L.cy - 6 * U, 40 * U + j, ww, (j - (m - 1) / 2) * 0.05, 0, 0.12), ord: 700 + j, wait: 260 + j * 230, dur: 330, arc: 60, land: 'slap', force: true });
        continue;
      }
      const was = i === v.me && !T.ents.has(key) ? lost.shift() : null;
      it.push({ k: key, was, c: null, pose: flat(L.cx + (lastOne ? (j - (l.n - 1) / 2) * 30 * U + a * 6 * U : a * 30 * U), y + (lastOne ? 22 * U + b * 5 * U : -10 * U + b * 22 * U), w, lastOne ? a * 0.2 + (j - (l.n - 1) / 2) * 0.12 : a * 2.6, 0.8 + z * 0.9, PI), ord: 100 + z, from: i >= 0 && i !== v.me ? seatPose(i, L) : null, wait: j * 55, land: j === l.n - 1 ? 'slap' : 'tick', tap: 'pile' });
    }
  });
  if (pick) { const i = T.seatOf(pick.p); ctx.trash = i === v.me ? up(L.cx, L.H + 80, 20, w, 0, PI) : seatPose(Math.max(0, i), L); if (i === v.me) ctx.src.me = flat(L.cx, y, w, 0, 30, PI); else ctx.src[pick.p] = flat(L.cx, y, w, 0, 30, PI); } else { const q = last(ctx.evs, 'quad'); ctx.trash = q ? flat(L.cx, L.y0, w * 0.6, 0, 40) : flat(L.cx, L.y0, w * 0.6, 0, 40, PI); }
  fans(it, v, L, deck, ctx);
  handItems(it, v, L, deck, ctx);
  if (v.claim !== null && !v.reveal) {
    const l = v.lays[v.lays.length - 1], who = l ? ctx.name(l.by) : '';
    ctx.label('claim', L.cx, Math.max(L.y0 + 8 * U, y - cs * U * 1.05), l ? `<small>${who}:</small> ${l.n === 1 ? (v.claim === 12 ? 'eine' : 'ein' + (v.claim === 11 || v.claim === 13 ? '' : 'e')) : ['', '', 'zwei', 'drei', 'vier'][l.n]} ${l.n === 1 ? HZ.rankName(v.claim) : HZ.rankPlural(v.claim)}` : HZ.rankPlural(v.claim), 'neon big');
  }
  const heap = v.lays.reduce((s, x) => s + x.n, 0);
  if (heap && !v.reveal) ctx.label('heap', L.cx, Math.min(L.y1 - 4 * U, y + cs * U * 1.08), `${heap} ${heap === 1 ? 'Karte' : 'Karten'} im Stapel`, 'soft');
  return it;
};

S.schwimmen = (v, L, ctx) => {
  const it = [], U = L.U, show = !!v.show, y = show ? L.cy + 26 * U : L.cy + (L.port ? 20 : 2) * U, cs = Math.min(108, (L.span(y, 70 * U) * 2 / U - 20) / 3, (L.y1 - L.y0) / U * (L.port ? 0.42 : show ? 0.62 : 0.57)), w = L.px(cs, y);
  const wide = !L.port, dx = wide ? L.x0 + 50 * U : L.cx, dy = wide ? L.cy : L.y0 + 26 * U, dw = L.px(60, dy), deck = flat(dx, dy, dw, 0, 14, PI), sw = last(ctx.evs, 'swap'), all = last(ctx.evs, 'all');
  if (!show || wide) deckItems(it, dx, dy, dw, v.deck, L, L.port ? PI / 2 : 0);
  const act = sw || all, who = act ? T.seatOf(act.p) : -1, far = who >= 0 && who !== v.me;
  v.mid.forEach((c, k) => it.push({ k: c, c, pose: flat(L.cx + (k - 1) * (cs + 9) * U, y, w, jit(c) * 0.04, 1), ord: 100 + k, from: far && !show ? seatPose(who, L) : deck, wait: ctx.first ? 400 + k * 90 : 0, land: 'slap', tap: 'm:' + c }));
  const o = 52 * U;
  if (show) v.seats.forEach((s, i) => { if (s.hand && i !== v.me) s.hand.forEach((c, j) => it.push({ k: c, was: `s${i}:${j}`, c, pose: openPose(i, j, 3, o, L), ord: 320 + i * 4 + j, wait: 150 * j, dur: 280, from: seatPose(i, L), land: j === 2 ? 'tick' : null })); });
  ctx.trash = far ? seatPose(who, L) : flat(dx, dy, dw, 0, 10, PI);
  fans(it, v, L, deck, ctx, (s) => (s.hand || s.out ? 0 : s.n));
  handItems(it, v, L, deck, ctx);
  if (show) v.seats.forEach((s, i) => { if (s.v !== null && i !== v.me) { const p = openPose(i, 1, 3, o, L), q = L.seat[i]; ctx.label('v' + i, p.x, p.y + o * 0.92, String(s.v).replace('.', ','), v.show.lose.includes(s.id) ? 'val bad' : 'val'); void q; } });
  return it;
};

const CHIP_VAL = [[500, 4], [100, 3], [50, 1], [25, 2], [5, 0]];
function stackOf(n) { const out = []; let r = n; for (const [val, col] of CHIP_VAL) { const c = Math.min(6, Math.floor(r / val)); r -= c * val; for (let k = 0; k < c; k++) out.push(col); } if (!out.length && n > 0) out.push(1); return out; }
function chips(sx, sy, n, r, cols) {
  const s = stackOf(n), [u, v] = G.toTable(sx, sy), m = Math.min(cols || 1, Math.max(1, Math.ceil(s.length / 6))), per = Math.ceil(s.length / m);
  for (let k = 0; k < m; k++) { const x = u + (k - (m - 1) / 2) * r * 2.12; G.chipShadow(x, v, r); s.slice(k * per, (k + 1) * per).forEach((c, j) => G.chip(x + jit(c + 'x' + j) * r * 0.07, v + jit(c + 'y' + j) * r * 0.07, j * r * 0.24, r, c)); }
}
T.chips = chips;
const betSpot = (i, L) => { const s = L.seat[i], d = s.s / 2 + (s.side ? 30 : 48) * L.U; return s.me ? [L.cx, L.y1 - 14 * L.U] : s.side ? [s.x - s.side * d, s.y] : [s.x + (L.cx - s.x) * 0.12, s.y + d]; };

S.poker = (v, L, ctx) => {
  const it = [], U = L.U, y = L.cy + 6 * U, open = v.show && !v.show.fold, deck = flat(L.cx, L.y0 + 8 * U, 50 * U, 0, 16, PI);
  const cs = Math.min(88, (L.span(y, 60 * U) * 2 / U - 20) / 5, (L.y1 - L.y0) / U * 0.44), w = L.px(cs, y), g = (cs + 5) * U;
  const best = open ? v.show.winners.reduce((a, x) => a.concat(x.cards || []), []) : [];
  v.board.forEach((c, k) => it.push({ k: c, c, pose: flat(L.cx + (k - 2) * g, y, w, 0, 1), ord: 100 + k, from: deck, wait: Math.max(0, k - ctx.boardWas) * 120, dur: 280, land: 'slap', mark: open && best.includes(c) ? 1 : 0 }));
  const o = 48 * U;
  v.seats.forEach((s, i) => { if (s.hand && i !== v.me) s.hand.forEach((c, j) => it.push({ k: c, was: `s${i}:${j}`, c, pose: openPose(i, j, 2, o, L), ord: 320 + i * 4 + j, wait: 120 * j, dur: 300, from: seatPose(i, L), land: 'tick', mark: best.includes(c) ? 1 : 0 })); });
  ctx.trash = deck;
  fans(it, v, L, deck, ctx, (s) => (s.hand || s.fold ? 0 : s.n));
  if (v.me >= 0) handItems(it, v, L, deck, ctx);
  const py = Math.max(L.y0 + 20 * U, y - cs * U * 1.02), paid = v.seats.reduce((a, s) => a + s.bet, 0);
  ctx.deco = () => {
    for (let k = v.board.length; k < 5; k++) { const [a, b] = G.toTable(L.cx + (k - 2) * g, y); G.decal(a, b, 0.3, w * 0.44, [0, 0, 0], 0.20, 5, 0, undefined, 0, w * 0.44 * ASP); }
    v.seats.forEach((s, i) => { if (s.bet && !v.show) { const p = betSpot(i, L); chips(p[0], p[1], s.bet, L.px(i === v.me ? 14 : 11, p[1]), 2); } });
    if (v.pot - paid > 0 || (v.pot && v.show)) chips(L.cx - 46 * U, py + 4 * U, v.show ? v.pot : v.pot - paid, L.px(13, py), 1);
  };
  v.seats.forEach((s, i) => { const p = betSpot(i, L); ctx.keep.push([p[0], p[1], 30 * U]); });
  ctx.keep.push([L.cx, py, 60 * U]);
  v.seats.forEach((s, i) => { if (s.bet && !v.show) { const p = betSpot(i, L); ctx.label('b' + i, p[0] + (i === v.me ? 34 * U : 0), p[1] + (i === v.me ? -2 * U : 21 * U), s.bet, 'bet'); } });
  if (v.pot) ctx.label('pot', L.cx + (v.pot - paid > 0 || v.show ? 14 * U : 0), py, `<small>Pot</small> ${v.pot}`, 'pot');
  return it;
};

S.blackjack = (v, L, ctx) => {
  const it = [], U = L.U, by = L.port ? Math.min(L.y0 + 138 * U, (L.y0 + L.y1) / 2) : L.y0 + (L.y1 - L.y0) * 0.60, cs = Math.min(84, (L.y1 - L.y0) / U * 0.4), w = L.px(cs, by), deck = flat(L.x1 + (L.port ? 10 : -50) * U, by - 40 * U, w * 0.7, 0.5, 20, PI), bank = v.bank || [];
  const bg = Math.min(cs * U * 0.72, (L.span(by, 60 * U) * 2 - cs * U) / Math.max(1, bank.length - 1));
  const deal = ctx.evs.some(e => e.e === 'deal'), own = [];
  bank.forEach((c, k) => it.push({ k: c || 'hole', was: k === 1 ? 'hole' : null, c, pose: flat(L.cx + (k - (bank.length - 1) / 2) * bg, by, w, 0, 1 + k, c ? 0 : PI), ord: 100 + k, from: deck, wait: deal ? 260 + k * 260 : 0, dur: 280, land: 'slap' }));
  v.seats.forEach((s, i) => {
    const mine = i === v.me, hs = s.hands || [];
    hs.forEach((h, hi) => h.cards.forEach((c, j) => {
      const m = h.cards.length;
      if (mine) {
        const many = hs.length > 1, half = Math.min(L.W, 620 * U), ww = Math.min(112 * U, half * (many ? 0.24 : 0.4)), gg = Math.min(ww * 0.52, half * (many ? 0.2 : 0.5) / Math.max(1, m - 1)), cx = L.W / 2 + (many ? (hi - (hs.length - 1) / 2) * half * (0.94 / hs.length) : 0);
        own[hi] = [Math.min(cx + (gg * (m - 1) + ww) / 2 + 4 * U, L.W - 26 * U), L.handTop + 26 * U];
        it.push({ k: c, c, pose: up(cx + (j - (m - 1) / 2) * gg, L.handY - 6 * U + (hs.length > 1 && hi !== s.at && !s.done ? 14 * U : 0), 12 + j, ww, (j - (m - 1) / 2) * 0.05), ord: 2000 + hi * 12 + j, from: deck, wait: deal ? j * 260 : 0, dur: 280, land: 'slap', kind: 'own' });
      } else { const all = hs.reduce((a, x) => a + x.cards.length, 0), idx = hs.slice(0, hi).reduce((a, x) => a + x.cards.length, 0) + j; it.push({ k: c, c, pose: openPose(i, idx, all, (v.seats.length > 8 ? 30 : 38) * U, L), ord: 320 + i * 12 + idx, from: deck, wait: deal ? j * 260 + 60 : 0, dur: 280 }); }
    }));
  });
  ctx.trash = flat(L.x0 - (L.port ? 30 : -30) * U, by - 40 * U, w * 0.7, -0.4, 20, PI);
  v.seats.forEach((s, i) => { const q = L.seat[i]; if (i === v.me) ctx.keep.push([L.port ? L.cx : L.cx - 150 * U, L.y1 - 26 * U, 54 * U]); else ctx.keep.push([q.side ? q.x : q.x + q.s * 0.78, q.side ? q.y - q.s * 0.86 : q.y + 2 * U, 20 * U]); });
  ctx.deco = () => { v.seats.forEach((s, i) => { const b = s.hands && s.hands.length ? s.hands.reduce((a, h) => a + h.bet, 0) : s.bet; if (!b) return; if (i === v.me) chips(L.port ? L.cx : L.cx - 150 * U, L.y1 - 26 * U, b, L.px(16, L.y1 - 26 * U), 3); else { const q = L.seat[i], cy = q.side ? q.y - q.s * 0.86 : q.y + 2 * U; chips(q.side ? q.x : q.x + q.s * 0.78, cy, b, L.px(9.5, cy), 1); } }); };
  const sum = (cs) => { let s = 0, a = 0; for (const c of cs) { if (!c) continue; const r = HZ.rank(c); s += r === 14 ? 11 : Math.min(10, r); if (r === 14) a++; } while (s > 21 && a) { s -= 10; a--; } return s; };
  T.sum = sum;
  if (bank.length) ctx.label('bank', L.cx, by + cs * U * 0.80, `<small>Bank</small> ${sum(bank)}`, sum(bank) > 21 ? 'val bad' : 'val');
  if (v.me >= 0) (v.seats[v.me].hands || []).forEach((h, hi, hs) => ctx.label('h' + hi, own[hi][0], own[hi][1], String(sum(h.cards)), `val${sum(h.cards) > 21 ? ' bad' : hs.length > 1 && hi === v.seats[v.me].at && !v.seats[v.me].done ? ' on' : ''}`));
  return it;
};

// ---------- Neuer Stand ----------
T.set = function (v, evs, name) {
  const old = T.view, first = !old || old.no !== v.no;
  if (first) { T.ents.clear(); T.leaving.length = 0; T.sel.clear(); T.aim = null; T.drag = null; T.hover = null; }
  T.view = v;
  const L = T.layout(v), was = old && !first ? old.hand : [];
  const fresh = new Map();
  if (!first) v.hand.filter(c => !was.includes(c)).forEach((c, k) => fresh.set(c, k));
  const ctx = { evs, first, src: {}, fresh, lost: was.filter(c => !v.hand.includes(c)), trash: null, name, boardWas: old && !first && old.board ? old.board.length : 0 };
  const labels = [];
  ctx.label = (k, x, y, html, cls) => labels.push({ k, x, y, html, cls });
  ctx.keep = [];
  const items = (S[v.g] || S.party)(v, L, ctx);
  if (HZ.Props) HZ.Props.place(v, L, items, labels, ctx.keep, L.party && (!L.ring || (HZ.Play.GAME[v.g].bare && HZ.Play.GAME[v.g].bare(v))));
  if (HZ.Props && !L.party) HZ.Props.kram(v, L, []);
  T.deco = ctx.deco; T.over = ctx.over; T.labels = labels;
  sync(items, () => (ctx.trash ? Object.assign({}, ctx.trash) : null), first && !evs.some(e => e.e === 'deal' || e.e === 'hand'));
  for (const c of [...T.sel]) if (!v.hand.includes(c)) T.sel.delete(c);
  if (T.aim && !v.hand.includes(T.aim.card)) T.aim = null;
  if (T.hover && !T.ents.has(T.hover)) T.hover = null;
};
// Nach Drehen oder Größenänderung alles ohne Flug an den neuen Platz
T.relayout = function (name) {
  if (!T.view) return;
  T.set(T.view, [], name);
  for (const e of T.ents.values()) { Object.assign(e.cur, e.to); e.t = 1; }
};
T.clear = function () { if (HZ.Props) HZ.Props.clear(); T.view = null; T.ents.clear(); T.leaving.length = 0; T.labels = []; T.sel.clear(); T.aim = null; T.drag = null; T.hover = null; T.deco = T.over = null; };

// ---------- Bewegung ----------
const ease = (t) => 1 - Math.pow(1 - t, 2.2);
function step(e, dt) {
  const c = e.cur;
  if (e.wait > 0) { e.wait -= dt; return; }
  if (e.t < 1) {
    e.t = Math.min(1, e.t + dt / e.dur);
    const s = ease(e.t), a = e.from, b = e.to, th = G.cam;
    c.p = lerp(a.p, b.p, s); c.r = lerp(a.r, b.r, s); c.f = lerp(a.f, b.f, s); c.w = lerp(a.w, b.w, s);
    const up2 = e.arc * 4 * s * (1 - s);
    c.x = lerp(a.x, b.x, s); c.y = lerp(a.y, b.y, s) - up2 * th.s * 0.8; c.z = lerp(a.z, b.z, s) + up2;
    c.bend = Math.sin(e.t * PI) * Math.min(1, e.arc / 60) * -c.w * 0.10;
    if (e.t >= 1) { c.bend = 0; if (e.land) { const l = e.land; e.land = null; T.on.land(e, l); } }
  }
}
T.update = function (dt) {
  const L = T.L;
  if (!T.view) return;
  T.busy = 0;
  if (HZ.Props) { HZ.Props.update(dt); T.busy += HZ.Props.busy; }
  for (const e of T.ents.values()) {
    step(e, dt);
    if (e.t < 1) T.busy++;
    const c = e.cur, k = 1 - Math.exp(-dt * 16);
    let dim = 0, lift = 0, big = 1, hot = 0;
    if (e.kind === 'hand') {
      const p = T.playable, ok = !p || p[e.c];
      dim = p && !ok ? 1 : 0;
      if (p && ok && !T.quiet) { lift = 9 * L.U; hot = 1; }
      if (T.sel.has(e.c) || (T.aim && T.aim.card === e.c)) lift = 30 * L.U;
      if (T.hover === e.c) { lift = Math.max(lift, 34 * L.U); big = 1.24; }
    }
    if (e.look && e.t >= 1) { e.look -= dt / 1.3; if (e.look <= 0) e.look = 0; else hot = Math.min(1, e.look * 2.2); }
    if (e.mark || (T.aim && e.tap && T.aim.spots.includes(e.tap)) || (T.glow && e.tap && T.glow.includes(e.tap))) hot = 1;
    c.dim += (dim - c.dim) * k; c.hot += (hot - c.hot) * k; c.lift += (lift - c.lift) * (1 - Math.exp(-dt * 24)); c.big += (big - c.big) * (1 - Math.exp(-dt * 24));
    c.bump = Math.max(0, (c.bump || 0) - dt * 3.2);
  }
  const d = T.drag;
  if (d) {
    const c = d.e.cur, k = 1 - Math.exp(-dt * 34), ox = c.x;
    d.e.t = 1;
    c.x += (d.x - c.x) * k; c.y += (d.y - 34 * L.U - c.y) * k; c.z += (60 - c.z) * k; c.r += (0 - c.r) * k; c.w += (L.hw * 1.12 - c.w) * k; c.lift *= 1 - k; c.big += (1 - c.big) * k;
    const vx = (c.x - ox) / Math.max(dt, 0.004);
    c.ty += (clamp(vx * 0.0009, -0.6, 0.6) - c.ty) * k * 0.6; c.p += ((d.y < L.dropY ? 0.45 : 0.06) - c.p) * k * 0.5;
  }
  for (const e of T.leaving) { step(e, dt); if (e.fade) e.cur.a = clamp((1 - e.t) * 3, 0, 1); }
  T.leaving = T.leaving.filter(e => e.t < 1);
};

const P = {};
function drawEnt(e, back) {
  const c = e.cur, L = T.L;
  Object.assign(P, c);
  P.tx = c.tx; P.ty = c.ty;
  if (e.kind === 'hand' && !(T.drag && T.drag.e === e)) {
    const sh = c.bump ? Math.sin(c.bump * 40) * 7 * c.bump * L.U : 0;
    P.x += Math.sin(c.r) * c.lift + sh; P.y -= Math.cos(c.r) * c.lift; P.w *= c.big; P.r *= lerp(1, 0.3, clamp((c.big - 1) * 4, 0, 1));
    if (c.big > 1.02) P.y -= (c.big - 1) * c.w * ASP * 0.5;
    P.ty += Math.sin(G.time * 0.9 + c.x * 0.02) * 0.035;
  }
  const own = e.kind === 'hand' || e.kind === 'own' || e.kind === 'fan' || c.p < 0.5;
  if (own) {
    if (e.kind === 'fan') G.under(P, 1, 2, 4 * L.U, 0.5); else G.under(P, -3 * L.U, 5 * L.U, 9 * L.U, 0.46 * c.a);
    if (c.hot > 0.02 && e.kind === 'hand') G.under(P, 0, 0, 5.5 * L.U, 0.62 * c.hot * (0.82 + 0.18 * Math.sin(G.time * 3.4)), G.neon);
  } else if (!e.noShadow) {
    const Y = G.cam.y0 - c.y, u = c.x - G.cam.cx, v = Y * G.cam.c - c.z * G.cam.s, h = Math.max(0.4, Y * G.cam.s + c.z * G.cam.c);
    G.shadow(P, u, v, h, 0.62 * c.a);
    if (c.hot > 0.02) G.under(P, 0, 0, 7 * L.U, 0.8 * c.hot * (0.7 + 0.3 * Math.sin(G.time * 5)), G.neon);
  }
  P.hot = c.hot * 0.3;
  G.card(P, e.c ? G.cellOf(e.c) : back, back);
}
let order = [];
T.draw = function () {
  if (!T.view) return;
  if (T.show) { T.show(G.time); return; }
  const back = G.backOf(T.view.g);
  if (HZ.Props) HZ.Props.draw();
  if (T.deco) T.deco(G.time);
  order.length = 0;
  for (const e of T.ents.values()) { e.z = e.ord + (e.t < 1 && e.arc > 0 && e.wait <= 0 && e.ord < 1000 ? 1000 : 0) + (T.hover === e.c && e.kind === 'hand' ? 500 : 0) + (T.drag && T.drag.e === e ? 5000 : 0); order.push(e); }
  for (const e of T.leaving) { e.z = 900 + e.ord * 0.01; order.push(e); }
  order.sort((a, b) => a.z - b.z);
  for (const e of order) drawEnt(e, back);
  if (T.over) T.over(G.time);
};

// ---------- Finger ----------
const box = new Float32Array(8);
function inQuad(x, y) {
  let s = 0;
  for (const [a, b] of [[0, 1], [1, 3], [3, 2], [2, 0]]) { const c = (box[b * 2] - box[a * 2]) * (y - box[a * 2 + 1]) - (box[b * 2 + 1] - box[a * 2 + 1]) * (x - box[a * 2]); if (c === 0) continue; if (!s) s = Math.sign(c); else if (Math.sign(c) !== s) return false; }
  return true;
}
function hit(x, y, hand) {
  let best = null;
  for (const e of T.ents.values()) {
    if (!e.tap || (hand ? e.tap !== 'hand' : e.tap === 'hand') || (best && best.z > e.z)) continue;
    Object.assign(P, e.cur);
    if (hand) { P.x += Math.sin(P.r) * P.lift; P.y -= Math.cos(P.r) * P.lift; }
    G.corners(P, box);
    // Nach unten hin darf der Finger daneben liegen, die Hand ragt aus dem Bild
    if (inQuad(x, y) || (hand && T.L && y > T.L.handTop && inQuad(x, Math.min(y, P.y)))) best = e;
  }
  return best;
}
T.shake = function (card) { const e = T.ents.get(card); if (e) e.cur.bump = 1; };

let press = null;
T.down = function (x, y, id) {
  if (!T.view || press) return;
  const h = hit(x, y, true);
  if (h) { press = { id, e: h, x, y, t: performance.now(), mode: 'tap' }; T.hover = h.c; return; }
  const s = hit(x, y, false);
  press = { id, spot: s ? s.tap : null, x, y, t: performance.now(), mode: s ? 'spot' : 'none' };
};
T.move = function (x, y, id) {
  if (!press || press.id !== id) return;
  const dx = x - press.x, dy = y - press.y;
  if (press.mode === 'tap' || press.mode === 'scrub') {
    const L = T.L, lead = press.mode === 'scrub' ? y < L.handTop - 14 * L.U : dy < -13 && -dy > Math.abs(dx) * 0.75;
    if (lead && press.e && T.canDrag !== false && T.ents.has(press.e.k)) { press.mode = 'drag'; T.hover = null; T.drag = { e: press.e, x, y }; T.on.lift(press.e.c); return; }
    if (press.mode === 'tap' && Math.abs(dx) > 13) press.mode = 'scrub';
    if (press.mode === 'scrub') { const h = hit(x, Math.max(y, L.handTop + 6), true); if (h && h.c !== T.hover) { press.e = h; T.hover = h.c; T.on.scrub(); } }
  } else if (press.mode === 'drag' && T.drag) { T.drag.x = x; T.drag.y = y; }
};
T.up = function (x, y, id, cancel) {
  if (!press || press.id !== id) return;
  const p = press;
  press = null;
  T.hover = null;
  if (p.mode === 'drag') {
    const d = T.drag;
    T.drag = null;
    if (!d) return;
    const e = d.e, back = () => { e.from = e.cur; e.t = 1; e.go(Object.assign({}, e.to), { force: true, dur: 190, arc: 0 }); e.cur.tx = e.cur.ty = 0; };
    e.cur.ty = 0; e.cur.p = Math.min(e.cur.p, 1);
    if (cancel || y > T.L.dropY || !T.on.tap(e.c, { x, y })) back();
    return;
  }
  if (cancel) return;
  if (p.mode === 'tap' && p.e && performance.now() - p.t < 480) T.on.tap(p.e.c, null);
  else if (p.mode === 'spot' && Math.hypot(x - p.x, y - p.y) < 24) T.on.spot(p.spot);
  else if (p.mode === 'none' && !(HZ.Props && Math.hypot(x - p.x, y - p.y) < 14 && HZ.Props.tap(x, y))) T.on.spot(null);
};
T.on.lift = T.on.scrub = () => {};
})(globalThis.HZ);
