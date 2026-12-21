(function (HZ) {
'use strict';

// Was sonst noch auf dem Tisch steht: Bierkrüge auf Deckeln mit den Strichen der Leute, die Lampe hängt darüber außerhalb des Bildes.
// Die Krüge weichen Karten und Namen aus, zittern bei jedem Schlag mit und werden nach und nach leer.

const G = HZ.Gfx, X = G.Thing, R = G.rot;
const PI = Math.PI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const Pr = HZ.Props = { on: true, mugs: new Map(), busy: 0 };
let obst = [];

const free = (x, y, r, skip) => obst.every(o => o[3] === skip || Math.hypot(o[0] - x, (o[1] - y) * 1.1) > o[2] + r);
// Hindernisse sammeln: Plätze, Namen, Karten und Schriften, alles in Bildschirmpunkten
function obstacles(v, L, items, labels, keep) {
  const U = L.U;
  obst = [];
  L.seat.forEach((q, i) => { if (!q) return; obst.push([q.x, q.y, q.s * 0.56, 0]); if (!q.me) { obst.push([q.x - 18 * U, q.y + q.s * 0.62 + 6 * U, 15 * U, 0], [q.x + 18 * U, q.y + q.s * 0.62 + 6 * U, 15 * U, 0], [q.x, q.y + q.s * 0.62 + 20 * U, 14 * U, 0]); } void i; });
  for (const it of items) { if (it.kind === 'hand') continue; const p = it.pose, s = G.screen(p.x, p.y, p.z), w = p.w * s[2]; obst.push([s[0], s[1], w * (it.kind === 'fan' ? 0.62 : 0.70), 0]); if (it.kind !== 'fan') obst.push([s[0], s[1] - w * 0.3, w * 0.5, 0], [s[0], s[1] + w * 0.3, w * 0.5, 0]); }
  for (const l of labels) obst.push([l.x, l.y, 20 * U, 0]);
  for (const k of keep || []) obst.push([k[0], k[1], k[2], 0]);
}
// Steht der Krug ganz auf dem Tuch und nicht auf dem Holzrand?
function onFelt(x, y, r) {
  const t = G.table, [u, v] = G.toTable(x, y);
  if (!t) return true;
  const a = t[1] - r, b = t[2] - r, k = Math.max(0, Math.min(t[3], a, b) - r * 0.4), dx = Math.abs(u) - (a - k), dy = Math.abs(v - t[0]) - (b - k);
  return dx <= 0 && dy <= 0 ? true : Math.hypot(Math.max(0, dx), Math.max(0, dy)) <= k;
}
function spots(i, L) {
  const U = L.U, q = L.seat[i], S = q.s;
  if (q.me) { const r = L.port ? L.W - 34 * U : Math.min(L.W - 44 * U, L.W / 2 + 350 * U), l = L.port ? 34 * U : Math.max(44 * U, L.W / 2 - 350 * U), y = L.barY; return [[r, y - 16 * U], [l, y - 16 * U], [r, y - 60 * U], [l, y - 60 * U], [r, y - 104 * U], [l, y - 104 * U]]; }
  if (q.side) { const d = -q.side; return [[q.x + d * (S * 0.5 + 22 * U), q.y + S * 0.30], [q.x + d * (S * 0.5 + 24 * U), q.y - S * 0.35], [q.x + d * (S * 0.5 + 40 * U), q.y + S * 0.7], [q.x + d * S * 0.1, q.y + S * 0.5 + 50 * U]]; }
  const c = Math.sign(L.cx - q.x) || 1;
  return [[q.x + c * (S * 0.5 + 24 * U), q.y + S * 0.42], [q.x - c * (S * 0.5 + 24 * U), q.y + S * 0.42], [q.x + c * (S * 0.5 + 18 * U), q.y + S * 0.95], [q.x - c * (S * 0.5 + 18 * U), q.y + S * 0.95], [q.x, q.y + S * 0.5 + 56 * U], [q.x + c * 40 * U, q.y + S * 0.5 + 48 * U], [q.x - c * 34 * U, q.y + S * 0.5 + 62 * U], [q.x + c * 62 * U, q.y + S * 0.5 + 66 * U]];
}
Pr.place = function (v, L, items, labels, keep, bare) {
  const seen = new Set();
  if (!Pr.on || !v) { Pr.mugs.clear(); return; }
  if (bare) { for (const m of Pr.mugs.values()) m.hide = true; return; }
  const U = L.U;
  obstacles(v, L, items, labels, keep);
  const small = v.seats.length > 9;
  v.seats.forEach((s, i) => {
    const q = L.seat[i];
    if (!q || (small && !q.me) || s.gone) return;
    let m = Pr.mugs.get(s.id);
    const n = q.me ? 40 : 29, rad = n * 0.62 * U, cand = spots(i, L), W = L.W;
    // Bleibt stehen, solange der Platz frei ist
    let best = null;
    if (m && m.sx !== undefined && m.L === L.W * 7 + L.H && free(m.sx, m.sy - n * 0.3 * U, rad, s.id)) best = [m.sx, m.sy];
    if (!best) for (const c of cand) { if (c[0] < rad * 0.7 || c[0] > W - rad * 0.7) continue; if (!onFelt(c[0], c[1], n * 0.62 * U) || !free(c[0], c[1] - n * 0.3 * U, rad, s.id)) continue; best = c; break; }
    if (!best) { if (m) m.hide = true; if (!m) return; seen.add(s.id); return; }
    const [u, w] = G.toTable(best[0], best[1]), size = L.px(n, best[1]);
    if (!m) { m = { level: 0.72 + Math.random() * 0.24, u, v: w, a: 0, turn: Math.random() * 6.28, lean: 0, lv: 0, next: 14 + Math.random() * 50, act: null }; Pr.mugs.set(s.id, m); }
    m.hide = false; m.sx = best[0]; m.sy = best[1]; m.L = L.W * 7 + L.H; m.tu = u; m.tv = w; m.s = size; m.seat = i; m.me = !!q.me;
    if (m.a === 0) { m.u = u; m.v = w; }
    const mem = HZ.App && HZ.App.member(s.id);
    m.l = mem ? mem.l : 0;
    obst.push([best[0], best[1] - n * 0.3 * U, rad, s.id]);
    seen.add(s.id);
  });
  for (const k of [...Pr.mugs.keys()]) if (!seen.has(k)) Pr.mugs.delete(k);
};
Pr.clear = () => Pr.mugs.clear();
Pr.bump = function (p) { for (const m of Pr.mugs.values()) m.lv += (Math.random() < 0.5 ? -1 : 1) * p * (1.6 + Math.random()); };
Pr.sip = function (id, big) { const m = Pr.mugs.get(id); if (m && !m.act && !m.hide && m.a > 0.9) m.act = { k: 'sip', t: 0, n: big ? 0.3 : 0.10 }; };
// Alle heben die Krüge und stoßen in der Mitte an
Pr.cheers = function () { let n = 0; for (const m of Pr.mugs.values()) if (!m.hide) { m.act = { k: 'prost', t: 0, n: 0.12 }; n++; } if (n) { HZ.Audio.go('clink', 1, 0.42); HZ.Audio.go('clink', 1, 0.52); } };
Pr.update = function (dt) {
  Pr.busy = 0;
  for (const [id, m] of Pr.mugs) {
    const k = 1 - Math.exp(-dt * 7);
    m.a += ((m.hide ? 0 : 1) - m.a) * (1 - Math.exp(-dt * 9));
    m.u += (m.tu - m.u) * k; m.v += (m.tv - m.v) * k;
    if (Math.abs(m.tu - m.u) + Math.abs(m.tv - m.v) > 1) Pr.busy++;
    m.lv += (-m.lean * 260 - m.lv * 7) * dt; m.lean += m.lv * dt;
    if (Math.abs(m.lean) > 0.004) Pr.busy++;
    if (m.act) {
      m.act.t += dt; Pr.busy++;
      const T = m.act.k === 'sip' ? 2.1 : m.act.k === 'prost' ? 1.9 : 1.2;
      if (m.act.k !== 'neu' && !m.act.done && m.act.t > T * 0.55) { m.act.done = true; m.level = Math.max(0.03, m.level - m.act.n); }
      if (m.act.k === 'neu' && !m.act.done && m.act.t > 0.6) { m.act.done = true; m.level = 0.94; if (m.me) HZ.Audio.go('knock', 0.4, 0.4); }
      if (m.act.t > T) { m.act = null; if (m.level < 0.14) m.next = 5; }
    } else if ((m.next -= dt) < 0) { m.next = 26 + Math.random() * 60; if (m.level < 0.14) m.act = { k: 'neu', t: 0, n: 0 }; else if (!G.lite) Pr.sip(id); }
  }
};
const sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
Pr.draw = function () {
  const L = HZ.Table.L;
  if (!L || !Pr.on) return;
  const U = L.U, cam = G.cam;
  for (const m of Pr.mugs.values()) {
    if (m.a < 0.03 || !m.s) continue;
    const q = L.seat[m.seat];
    // Deckel mit Strichen, bleibt liegen
    if (m.a > 0.5) {
      const cu = m.tu + m.s * 0.10, cv = m.tv - m.s * 0.10;
      X.coaster(cu, cv, m.s * 0.60, m.turn, m.l);
      for (let k = 0; k < Math.min(10, m.l); k++) { const a = -0.62 + (k % 5) * 0.16 + (k > 4 ? 0.95 : 0), r0 = m.s * 0.36, r1 = m.s * 0.54, c = Math.cos(a - PI / 2), s = Math.sin(a - PI / 2); if (k % 5 === 4) { const b = a - 0.62, d = a - 0.04; G.stroke(cu + Math.cos(b - PI / 2) * r0 * 1.05, cv + Math.sin(b - PI / 2) * r0 * 1.05, cu + Math.cos(d - PI / 2) * r1, cv + Math.sin(d - PI / 2) * r1, m.s * 0.045, 2.4, [0.10, 0.10, 0.16], 0.9); } else G.stroke(cu + c * r0, cv + s * r0, cu + c * r1, cv + s * r1, m.s * 0.045, 2.4, [0.10, 0.10, 0.16], 0.9); }
    }
    let u = m.u, v = m.v, h = 0.05 * m.s, r = R.mul(R.z(m.lean), R.y(m.turn)), a = m.a;
    if (m.act && q) {
      const t = m.act.t;
      if (m.act.k === 'sip') {
        const [su, sv] = m.me ? [m.tu, m.tv - 150 * U] : G.toTable(q.x, q.y), up = sm(t / 0.5) * (1 - sm((t - 1.55) / 0.5)), tilt = sm((t - 0.45) / 0.35) * (1 - sm((t - 1.4) / 0.3));
        const du = su - m.u, dv = sv - m.v, d = Math.hypot(du, dv) || 1;
        u += du * up * 0.62; v += dv * up * 0.62; h += up * 46 * U;
        const ax = Math.atan2(dv, du);
        r = R.mul(R.y(-ax), R.mul(R.z(-tilt * 0.85), R.y(ax + m.turn))); void d;
      } else if (m.act.k === 'prost') {
        const [cu, cv] = G.toTable(L.cx, L.cy), up = sm(t / 0.42) * (1 - sm((t - 0.95) / 0.6)), n = Pr.mugs.size, du = cu - m.u, dv = cv - m.v, d = Math.hypot(du, dv) || 1, stay = (22 + n * 5) * U, f = Math.max(0, 1 - stay / d);
        u += du * up * f; v += dv * up * f; h += up * 60 * U;
        const ax = Math.atan2(dv, du), tl = Math.max(0, Math.sin(clamp((t - 0.36) / 0.4, 0, 1) * PI)) * 0.4;
        r = R.mul(R.y(-ax), R.mul(R.z(-tl), R.y(ax + m.turn)));
        if (!m.act.fx && t > 0.42) { m.act.fx = true; const w = G.screen(...G.world(u, v, h + m.s)); if (HZ.Play && HZ.Play.FX) HZ.Play.FX.stars(w[0], w[1], 5, [1, 0.92, 0.7]); }
      } else {
        const go = sm(t / 0.55) * (1 - sm((t - 0.62) / 0.55)), [su, sv] = m.me ? [m.tu + (m.sx > L.cx ? 160 : -160) * U, m.tv] : G.toTable(q.x, q.y - 60 * U);
        u += (su - m.u) * go; v += (sv - m.v) * go; h += go * 30 * U; a *= 1 - go * 0.6;
      }
    }
    if (a < 0.98) { h += (1 - a) * 50 * U; }
    X.mug(u, v, m.s * (0.5 + 0.5 * a), { h, level: m.level, r, a });
  }
  void cam;
};
})(globalThis.HZ);
