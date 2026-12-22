(function (HZ) {
'use strict';

// Spieleabend: mehrere Spiele hintereinander, dazwischen der Zwischenstand, am Ende das Treppchen in 3D.
const UI = HZ.UI, { $, esc, btn, does, sheet, stamp } = UI, Art = HZ.Art, G = HZ.Gfx, T = HZ.Table, A = HZ.Audio, P = HZ.Play, Net = HZ.Net, I = Art.ICON, X = G.Thing, R = G.rot;
const Ab = HZ.Abend = { live: false };
const RUB = [['mix', 'Gemischt'], ['karten', 'Karten'], ['party', 'Party'], ['grips', 'Grips'], ['wuerfel', 'Würfel']];
const plan = { n: 5, cat: 'mix', list: [] };
const cat = (id) => HZ.games[id].cat || 'karten';
const heads = () => HZ.App.room.members.filter(m => !m.gone && (m.bot || m.on)).length;
const pool = (c) => { const n = heads(); return HZ.order.filter(id => n >= HZ.games[id].min && n <= HZ.games[id].max && (c === 'mix' || cat(id) === c)); };
Ab.now = () => { const r = HZ.App.room; return r && r.abend; };

// ---------- Zusammenstellen ----------
function roll() {
  const out = [], all = pool(plan.cat);
  if (plan.cat === 'mix') {
    // Reihum aus jeder Rubrik, damit nicht drei Kartenspiele am Stück kommen
    const by = HZ.shuffle(['party', 'karten', 'grips', 'wuerfel']).map(c => HZ.shuffle(all.filter(id => cat(id) === c)));
    for (let k = 0; out.length < plan.n && k < 40; k++) { const q = by[k % by.length]; if (q.length) out.push(q.pop()); }
  } else out.push(...HZ.shuffle(all.slice()).slice(0, plan.n));
  plan.list = out;
}
function setup(spin) {
  const seg = (list, on, act) => `<div class="seg wide">${list.map(([k, n]) => `<button data-do="${act}" data-x="${k}" class="${String(k) === String(on) ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  const rows = plan.list.map((id, k) => `<button class="prow" data-do="abswap" data-x="${k}" style="--k:${k}"><i>${k + 1}</i><canvas data-emb="${id}"></canvas><span>${esc(HZ.games[id].name)}<small>${k === plan.list.length - 1 && k ? 'Letztes Spiel, zählt doppelt' : esc(HZ.CATS.find(c => c[0] === cat(id))[1])}</small></span>${I.mix}</button>`).join('');
  sheet('Spieleabend', `<p>Mehrere Spiele am Stück, eine Wertung: 5, 3 und 2 Punkte für die ersten drei, 1 für alle dahinter. Das letzte Spiel zählt doppelt. Bei Gleichstand entscheiden die Siege.</p>
    ${seg([[3, 'Drei Spiele'], [5, 'Fünf'], [7, 'Sieben']], plan.n, 'abn')}${seg(RUB, plan.cat, 'abcat')}
    <div class="plist${spin ? ' spin' : ''}">${rows || '<p>Für so viele Leute gibt es in dieser Rubrik kein Spiel.</p>'}</div>
    <p class="hint">Tipp auf ein Spiel, um es auszutauschen.</p><div class="duo">${btn('abroll', 'Neu mischen', 'paper mid', undefined, 'mix')}${plan.list.length ? btn('abgo', 'Los', 'mid') : ''}</div>`, { id: 'abend', cls: 'abend' });
  UI.emblems($('sheet'));
}
does.abend = () => { if (!plan.list.length || plan.list.some(id => !pool('mix').includes(id))) roll(); setup(true); };
does.abn = (n) => { plan.n = +n; roll(); setup(true); };
does.abcat = (c) => { plan.cat = c; roll(); setup(true); };
does.abroll = () => { A.go('shuffle'); roll(); setup(true); };
does.abswap = (k) => { const free = pool(plan.cat).filter(id => !plan.list.includes(id)); if (!free.length) { UI.toast('Mehr passende Spiele gibt es hier nicht.'); return; } plan.list[k] = HZ.pick(free); A.go('deal'); setup(); };
does.abgo = () => { UI.close(); A.go('sting'); Net.send({ t: 'abend', list: plan.list }); Net.send({ t: 'start', intro: 1 }); };
does.aboff = () => { UI.close(); Net.send({ t: 'abend' }); };

// Was läuft, was kommt noch
does.abinfo = function () {
  const a = Ab.now();
  if (!a) return;
  sheet('Spieleabend', `<div class="plist">${a.list.map((id, k) => `<div class="prow${k < a.n ? ' weg' : k === a.n ? ' jetzt' : ''}"><i>${k + 1}</i><canvas data-emb="${id}"></canvas><span>${esc(HZ.games[id].name)}<small>${k < a.n ? 'gespielt' : k === a.n ? 'als Nächstes' : k === a.list.length - 1 ? 'zählt doppelt' : 'kommt noch'}</small></span></div>`).join('')}</div>${a.n ? `<h3>Stand</h3>${table(a).map((q, k) => `<div class="rank${HZ.App.isMe(q.id) ? ' me' : ''}"><i>${k + 1}</i><div class="av">${face(a, q.id)}</div><div class="n">${esc(nameOf(a, q.id))}</div><b>${q.p}</b></div>`).join('')}` : ''}${HZ.App.amHost() ? `<div class="stack">${btn('aboff', 'Abend beenden', 'paper mid')}</div>` : ''}`, { id: 'abinfo', cls: 'abend' });
  UI.emblems($('sheet'));
};

// ---------- Zwischenstand ----------
const table = (a, old) => Object.keys(a.pts).map(id => ({ id, p: a.pts[id] - (old && a.plus ? a.plus[id] || 0 : 0), w: a.wins[id] || 0 })).sort((x, y) => y.p - x.p || y.w - x.w || (a.who[x.id] || [''])[0].localeCompare((a.who[y.id] || [''])[0]));
const face = (a, id) => { const m = HZ.App.member(id); return Art.avatar(m ? m.av : (a.who[id] || [0, 0])[1]); };
const nameOf = (a, id) => (HZ.App.isMe(id) ? 'Du' : (HZ.App.member(id) || {}).name || (a.who[id] || ['Gast'])[0]);
Ab.next = () => { const a = Ab.now(); return a && a.n < a.list.length ? a.list[a.n] : ''; };
// Knöpfe für den Gastgeber nach einem Spiel
Ab.ends = function (inStand) {
  const a = Ab.now(), id = Ab.next(), host = HZ.App.amHost(), boss = HZ.App.member(HZ.App.room.host);
  const nx = id ? `<div class="nx"><canvas data-emb="${id}"></canvas><span><small>Spiel ${a.n + 1} von ${a.list.length}</small>${esc(HZ.games[id].name)}</span></div>` : '';
  return `${nx}${host ? btn('start', id ? 'Weiter geht’s' : 'Zur Siegerehrung', 'big') : `<p>${esc(boss ? boss.name : 'Der Gastgeber')} ${id ? 'startet gleich das nächste Spiel.' : 'ruft gleich zur Siegerehrung.'}</p>`}${inStand ? '' : btn('abstand', 'Zwischenstand', 'paper mid', undefined, 'score')}${host && id ? '<button class="link" data-do="lobby">Pause, zurück in den Raum</button>' : ''}`;
};
does.abstand = () => Ab.stand();
Ab.stand = function (still) {
  const a = Ab.now(), o = $('over');
  if (!a || !a.n) return;
  const was = table(a, true), now = table(a), top = Math.max(1, now[0].p), rh = 47;
  o.innerHTML = `<div class="menu res stand"><h2>Zwischenstand</h2><p class="sub">nach Spiel ${a.n} von ${a.list.length}</p><div class="in"><div class="bars" style="height:${now.length * rh}px">${was.map((q, k) => `<div class="bar${HZ.App.isMe(q.id) ? ' me' : ''}" data-id="${esc(q.id)}" style="transform:translateY(${k * rh}px)"><div class="av">${face(a, q.id)}</div><div class="tr"><b style="width:${Math.round(q.p / top * 100)}%"></b><span>${esc(nameOf(a, q.id))}</span></div><em>${q.p}</em></div>`).join('')}</div></div><div class="ends">${Ab.ends(true)}</div></div>`;
  UI.emblems(o);
  o.hidden = false;
  o.dataset.k = 'stand';
  const el = (id) => o.querySelector(`.bar[data-id="${CSS.escape(id)}"]`), done = () => now.forEach((q, k) => { const e = el(q.id); if (!e) return; e.querySelector('b').style.width = Math.round(q.p / top * 100) + '%'; e.querySelector('em').textContent = q.p; e.style.transform = `translateY(${k * rh}px)`; e.classList.toggle('one', k === 0); });
  if (still) { done(); return; }
  setTimeout(() => {
    if (o.dataset.k !== 'stand' || o.hidden) return;
    now.forEach((q) => {
      const e = el(q.id), n = a.plus ? a.plus[q.id] || 0 : 0;
      if (!e) return;
      e.querySelector('b').style.width = Math.round(q.p / top * 100) + '%';
      if (n) { const u = document.createElement('u'); u.textContent = '+' + n; e.appendChild(u); }
      const em = e.querySelector('em'), from = q.p - n;
      for (let k = 1; k <= n; k++) setTimeout(() => { em.textContent = from + k; }, k * 620 / n);
    });
    for (let k = 0; k < 8; k++) A.go('tick', 1, k * 0.075);
  }, 520);
  setTimeout(() => { if (o.dataset.k !== 'stand' || o.hidden) return; done(); A.go('whoosh'); if (was[0].id !== now[0].id) A.go('sting', 1, 0.35); }, 1350);
};

// ---------- Siegerehrung ----------
let t0 = 0, top = [], box = null, fired = {};
const once = (k, t, f) => { if (!fired[k] && G.time - t0 > t) { fired[k] = true; f(); } };
const soft = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const back = (t) => { t = Math.max(0, Math.min(1, t)); const c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const METAL = [[1, 0.72, 0.28], [0.80, 0.85, 0.92], [0.88, 0.50, 0.27]];
// Wann der Block hochfährt und wann der Kopf landet, je Platz
const UP = [[4.3, 6.6], [2.5, 3.7], [0.9, 2.0]];
// Wer den Abend gewonnen hat: Punkte, bei Gleichstand Siege. Mehrere nur, wenn auch die gleich sind
Ab.sieger = (a) => { const t = table(a); return t.filter(x => x.p === t[0].p && x.w === t[0].w).map(x => x.id); };
Ab.podium = function (again) {
  const a = Ab.now();
  if (!a || !a.done) return;
  if (Ab.live) { if (again) foot(); return; }
  Ab.live = true;
  top = table(a).slice(0, 3);
  fired = {};
  t0 = G.time;
  $('over').hidden = true;
  UI.clearStamp();
  $('table').classList.add('show');
  box = document.createElement('div');
  box.id = 'podium';
  box.innerHTML = top.map((q, k) => `<div class="pp p${k + 1}" data-k="${k}"><div class="pf"><div class="hat">${k ? '' : Art.HAT.krone}</div>${face(a, q.id)}</div><b>${esc(nameOf(a, q.id))}</b><small>${q.p} Punkte</small></div>`).join('') + top.map((q, k) => `<div class="pn" data-k="${k}">${k + 1}</div>`).join('') + '<div class="pfoot"></div>';
  $('table').appendChild(box);
  T.show = show;
  HZ.Props.kram(null);
  G.tintTo = [0.34, 0.32, 0.46];
  A.go('bell');
  stamp('Siegerehrung', { ms: 1500 });
  foot();
};
function foot() {
  const a = Ab.now(), host = HZ.App.amHost(), rest = a ? table(a).slice(3) : [], boss = HZ.App.member(HZ.App.room.host);
  if (!box || !a) return;
  box.querySelector('.pfoot').innerHTML = `${rest.length ? `<div class="prest">${rest.map((q, k) => `<span><i>${k + 4}</i>${face(a, q.id)}<b>${esc(nameOf(a, q.id))}</b><em>${q.p}</em></span>`).join('')}</div>` : ''}${host ? btn('lobby', 'Zurück in den Raum', 'big') : `<p>${esc(boss ? boss.name : 'Der Gastgeber')} öffnet gleich wieder den Raum.</p>`}`;
}
Ab.stop = function () {
  if (!Ab.live) return;
  Ab.live = false;
  T.show = null;
  if (box) box.remove();
  box = null;
  $('table').classList.remove('show');
  G.tintTo = [1, 1, 1];
};
function show() {
  const L = T.L, U = L.U, t = G.time - t0, port = L.port, two = top.length;
  if (!box) return;
  const w = (port ? 56 : 50) * U, gap = w * 2.08, y0 = port ? L.H * 0.60 : L.H * 0.70, [u0, v0] = G.toTable(L.cx, y0), hs = [128, 92, 62].map(x => x * U * (port ? 1.1 : 0.95)), at = [0, -1, 1];
  // Zwei Kerzen als Rahmen
  [-1, 1].forEach((s, k) => { const cu = u0 + s * (port ? 158 : 230) * U, cv = v0 - 34 * U, c = G.candles[k]; X.kerze(cu, cv, 58 * U, 1, k * 3 + 1); c[0] = cu; c[1] = cv; c[2] = 0.55 * (0.9 + 0.1 * Math.sin(t * 9 + k * 2)); c[3] = 130 * U; });
  for (const k of [2, 1, 0]) {
    if (k >= two) continue;
    const [a, b] = UP[k], q = back((t - a) / 0.9), h = hs[k], u = u0 + at[k] * gap, sink = h * (1 - Math.min(1.06, q)), v = v0 + (k ? 0 : 10 * U);
    if (t < a) continue;
    once('r' + k, a, () => { A.go('thud'); A.haptic(20); for (let j = 0; j < 12; j++) { const s = G.screen(...G.world(u + (j - 6) * w * 0.17, v - w, 0)); G.emit({ x: s[0], y: s[1], z: 4, vx: (j - 6) * 9 * U, vy: -14 - Math.random() * 22, d: 1.6, r: 8 * U, gr: 22 * U, c: [0.5, 0.42, 0.36], a: 0.30, life: 1.1 + Math.random() * 0.5, kind: 10, m1: 0.5 }); } });
    X.shade(u, v, w * 1.75, h * 0.7, 0.62);
    G.solid({ mesh: 'block', mat: 8, u, v, h: h / 2 - sink, s: w, sy: h / (2 * w), col: METAL[k], par: [0.9, 1, 0, 0] });
    // Kopf fällt von oben auf den Block und federt nach
    const e = box.querySelector(`.pp[data-k="${k}"]`), n = box.querySelector(`.pn[data-k="${k}"]`), s = G.screen(...G.world(u, v, h - sink)), f = (t - b) / 0.42, z = G.screen(...G.world(u, v - w, h * 0.52 - sink));
    const fall = f < 1 ? -(1 - f * f) * L.H * 0.62 : -Math.abs(Math.sin((t - b - 0.42) * 7)) * 26 * U * Math.exp(-(t - b - 0.42) * 3.4), hop = t > 9 ? -Math.abs(Math.sin(t * 3.1 + k * 1.3)) * (k ? 4 : 9) * U : 0;
    e.style.opacity = f > 0 ? 1 : 0;
    e.style.transform = `translate(${s[0].toFixed(1)}px,${(s[1] + fall + hop).toFixed(1)}px)`;
    n.style.opacity = q > 0.6 ? 1 : 0;
    n.style.transform = `translate(${z[0].toFixed(1)}px,${z[1].toFixed(1)}px) translate(-50%,-50%)`;
    once('f' + k, b + 0.40, () => {
      e.classList.add('da');
      if (k) { A.go('fist'); A.go('crowd', 1, 0.1); P.FX.stars(s[0], s[1] - 40 * U, 16, METAL[k]); G.shake = 4; return; }
      A.go('boom'); A.go('win', 1, 0.15); A.go('crowd', 1, 0.4); A.go('crowd', 1, 1.1); G.shake = 13; G.kick(1.2); A.haptic([60, 40, 60, 40, 200]);
      G.tintTo = [1.08, 1.0, 0.92];
      P.FX.confetti(200); setTimeout(() => { if (Ab.live) P.FX.confetti(140); }, 900); setTimeout(() => { if (Ab.live) P.FX.confetti(140); }, 2300);
      P.FX.stars(s[0], s[1] - 50 * U, 40, [1, 0.85, 0.4]);
    });
  }
  once('drum', 5.0, () => { A.go('drum'); A.go('drum', 1, 0.8); });
  // Scheinwerfer von oben, nach der Landung kreisend
  if (!G.lite && t > 4.6) for (const s of [-1, 1]) { const k = soft((t - 4.6) / 0.8) * (0.8 + 0.2 * Math.sin(t * 2 + s)), sw = t > 6.6 ? Math.sin(t * 0.9 + s) * 0.10 : (1 - soft((t - 4.6) / 1.6)) * s * 0.35, x0 = L.cx + s * L.W * 0.46, y1 = -20, len = L.H * 0.66, an = Math.atan2(y0 - 150 * U - y1, L.cx - x0) + sw; G.spot(x0, y1, 40, len, [1, 0.86, 0.58], 0.34 * k, 11, 0, undefined, an, 74 * U); }
  // Der Pokal kommt zuletzt und dreht sich vor dem Treppchen
  if (t > 7.0) { const f = Math.min(1, (t - 7.0) / 0.5), h = (1 - f * f) * 520 * U + (f >= 1 ? Math.abs(Math.sin((t - 7.5) * 8)) * 16 * U * Math.exp(-(t - 7.5) * 4) : 0), pv = v0 - w - (port ? 92 : 44) * U; X.trophy(u0, pv, h, (port ? 118 : 74) * U, t * 1.1); once('cup', 7.5, () => { A.go('clink'); A.go('thud'); G.shake = 5; const s = G.screen(...G.world(u0, pv, 60 * U)); P.FX.stars(s[0], s[1], 26, [1, 0.8, 0.35]); box.classList.add('fertig'); }); if (Math.random() < 0.05) { const s = G.screen(...G.world(u0 + (Math.random() - 0.5) * 40 * U, pv, (30 + Math.random() * 60) * U)); P.FX.stars(s[0], s[1], 1, [1, 0.95, 0.75]); } }
  if (t > 11 && Math.random() < 0.006) P.FX.confetti(50);
}
})(globalThis.HZ);
