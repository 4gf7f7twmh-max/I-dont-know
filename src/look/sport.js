(function (HZ) {
'use strict';

// Kneipensport: zehn kleine Prüfungen. Jede baut ihre Bühne selbst und meldet am Ende eine Zahl.
const { esc, stamp } = HZ.UI;
const P = HZ.Play, T = HZ.Table, A = HZ.Audio, G = HZ.Gfx, X = G.Thing, St = HZ.Stage, Art = HZ.Art;
const V = () => P.v, D = HZ.SPORT, R = Math.random, pick = (a) => a[Math.floor(R() * a.length)];
const S = 'stroke="#101833" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"';
const cap = (c) => `<svg viewBox="-24 -24 48 48"><path d="${(() => { let d = ''; for (let k = 0; k <= 84; k++) { const a = k / 84 * 2 * Math.PI, r = 20.5 + 1.7 * Math.cos(a * 21); d += `${k ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; } return d; })()}Z" fill="${c || '#d3372a'}" stroke="#101833" stroke-width="2.500"/><circle r="14.500" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.800"/><path d="M0-9l2.600 5.600 6.100.700-4.500 4.200 1.200 6-5.400-3-5.400 3 1.200-6-4.500-4.200 6.100-.700Z" fill="#ffd98c"/></svg>`;
const SHOW = {
  blitz: `<svg viewBox="-50 -50 100 100"><path d="M-16-46h32v10h-32Z" fill="#c3c9d6" ${S}/><path d="M-24-36h48l8 40c0 22-14 34-32 34S-32 26-32 4Z" fill="#7dff7a" ${S}/><path d="M6-22-12 8h12l-6 22 20-32H2Z" fill="#fff" ${S} stroke-width="4"/></svg>`,
  arm: `<svg viewBox="-50 -50 100 100"><path d="M-46 40h92" ${S} stroke-width="8"/><path d="M-38 38-18-6l12 8-10 36Z" fill="#f3c79b" ${S}/><path d="M38 38 18-6 6 2l10 36Z" fill="#b98262" ${S}/><path d="M-20-8c-6-16 6-30 20-28 14-2 24 14 18 28-8 12-30 12-38 0Z" fill="#f3c79b" ${S}/><path d="M-6-32v18M6-32v16" fill="none" ${S} stroke-width="4"/></svg>`,
  nagel: `<svg viewBox="-50 -50 100 100"><path d="M-44 22h88v22h-88Z" fill="#b07a3e" ${S}/><path d="M-22 22V2M-30 0h16" ${S} fill="none" stroke-width="7"/><path d="M-6-34 26-46l8 20L2-14Z" fill="#8d95b5" ${S}/><path d="M12-20 36 18" stroke="#101833" stroke-width="14" stroke-linecap="round"/><path d="M12-20 36 18" stroke="#c9862b" stroke-width="7" stroke-linecap="round"/></svg>`,
  korken: cap('#d3372a'),
  zehn: `<svg viewBox="-50 -50 100 100"><path d="M-8-46H8v12H-8Z" fill="#d3372a" ${S}/><circle cy="6" r="36" fill="#fffaf0" ${S}/><path d="M0 6V-16M0 6l14 10" ${S} fill="none"/><circle cy="6" r="4" fill="#101833"/></svg>`,
  augen: `<svg viewBox="-50 -50 100 100"><path d="M-46 0C-24-34 24-34 46 0 24 34-24 34-46 0Z" fill="#fff" ${S}/><circle r="17" fill="#2a63b0" ${S}/><circle r="7" fill="#101833"/><circle cx="-6" cy="-6" r="4" fill="#fff"/></svg>`,
  farbe: `<svg viewBox="-50 -50 100 100"><path d="M-40-30H0V10h-40Z" fill="#d3372a" ${S}/><path d="M0-30h40V10H0Z" fill="#2a63b0" ${S}/><path d="M-20 2h40v38h-40Z" fill="#e3aa3e" ${S}/></svg>`,
  merk: `<svg viewBox="-50 -50 100 100"><circle cx="-22" cy="-20" r="19" fill="#d3372a" ${S}/><circle cx="22" cy="-20" r="19" fill="#ffd34d" ${S}/><circle cx="-22" cy="22" r="19" fill="#2f8f4e" ${S}/><circle cx="22" cy="22" r="19" fill="#2a63b0" ${S}/></svg>`,
  zeche: `<svg viewBox="-50 -50 100 100"><path d="M-28-44h56v86l-9-7-9 7-10-7-10 7-9-7-9 7Z" fill="#fffaf0" ${S}/><path d="M-16-26h20M-16-12h20M-16 2h20M12-26h6M12-12h6M12 2h6" stroke="#8a93a8" stroke-width="4" stroke-linecap="round"/><path d="M-16 20h34" stroke="#d3372a" stroke-width="6" stroke-linecap="round"/></svg>`,
  fang: `<svg viewBox="-50 -50 100 100"><circle cx="4" cy="-14" r="24" fill="#fffaf0" ${S}/><circle cx="4" cy="-14" r="14" fill="none" stroke="#d3372a" stroke-width="5"/><path d="M-34 40c-8-16 0-26 10-20l8 6 22-4c8 0 8 10 0 11l26-3c8 0 8 9 0 11L4 48h-24Z" fill="#f3c79b" ${S}/></svg>`,
};
// ---------- Gerüst ----------
let run = null, best = null;
const q = (el, s) => el.querySelector(s);
function mount(el, id) {
  stop();
  el._on = id;
  const t = [], me = run = { el, id, live: true, deco: null, U: T.L.U };
  me.after = (f, ms) => t.push(setTimeout(() => { if (me.live) f(); }, ms));
  me.loop = (f) => { let last = performance.now(); const go = (n) => { if (!me.live) return; const dt = Math.min(0.05, (n - last) / 1000); last = n; if (f(dt, n) !== false) requestAnimationFrame(go); }; requestAnimationFrame(go); };
  me.tap = (e, f) => e.addEventListener('pointerdown', (x) => { x.preventDefault(); if (me.live) f(x); });
  me.done = (x, wait) => { if (me.sent) return; me.sent = true; best = x; me.after(() => { me.live = false; P.act({ type: 'fertig', x }); }, wait === undefined ? 1100 : wait); };
  me.stop = () => { me.live = false; t.forEach(clearTimeout); };
  GAME[id](me, el);
  // Kurz vor Schluss abgeben, was da ist, statt leer auszugehen
  if (me.now) me.after(() => { if (!me.sent) me.done(me.now(), 0); }, D[id].lim - 2600);
}
function stop() { if (run) run.stop(); run = null; }

const GAME = {
  blitz(m, el) {
    el.innerHTML = `<div class="lampe rot"><i></i></div><div class="gross">Warte …</div><div class="klein">Versuch 1 von 3</div>`;
    const lamp = q(el, '.lampe'), big = q(el, '.gross'), small = q(el, '.klein');
    let n = 0, t0 = 0, st = 'rot', top = 9999;
    m.now = () => top;
    const next = () => { if (n >= 3) { small.textContent = ''; big.textContent = top < 9999 ? `Bester: ${Math.round(top)} ms` : 'Nur Frühstarts'; m.done(top, 1200); return; } n++; st = 'rot'; lamp.className = 'lampe rot'; big.textContent = 'Warte …'; small.textContent = `Versuch ${n} von 3`; const k = n; m.after(() => { if (st !== 'rot' || n !== k) return; lamp.className = 'lampe gruen'; big.textContent = 'Jetzt!'; requestAnimationFrame(() => { t0 = performance.now(); st = 'gruen'; }); }, 1300 + R() * 2700); };
    m.tap(el, (e) => {
      if (st === 'gruen') { const x = Math.max(60, (e.timeStamp > t0 - 5 && e.timeStamp < performance.now() + 5 ? e.timeStamp : performance.now()) - t0); st = 'aus'; top = Math.min(top, x); lamp.className = 'lampe'; big.textContent = `${Math.round(x)} ms`; small.textContent = x < 220 ? 'Blitzartig!' : x < 300 ? 'Sehr flott.' : x < 400 ? 'Geht noch schneller.' : 'Bist du wach?'; A.go('sting'); A.haptic(20); m.after(next, 1300); } else if (st === 'rot') { st = 'aus'; lamp.className = 'lampe'; big.textContent = 'Zu früh!'; small.textContent = 'Der Versuch ist weg.'; A.go('no'); A.haptic([40, 40, 40]); m.after(next, 1400); }
    });
    next();
  },
  arm(m, el) {
    el.innerHTML = `<div class="gross">0</div><div class="klein">Los, tippen!</div><svg class="armd" viewBox="-110 -96 220 150"><path d="M-104 44h208v14h-208Z" fill="#7a4a22" ${S}/><g class="dreh"><path d="M-9 44-24 30-13-22h26l11 52-15 14Z" fill="#f3c79b" ${S}/><path d="M-13-22C-34-40-24-78 0-78s34 38 13 56c-8 8-18 8-26 0Z" fill="#f3c79b" ${S}/><path d="M-12-74v22M0-77v24M12-74v22" ${S} stroke-width="3.500" fill="none"/><path d="M-26 34-19 6h38l7 28-26 12Z" fill="#2a63b0" ${S}/></g></svg><div class="klein dim">Wer drückt am schnellsten?</div>`;
    const big = q(el, '.gross'), arm = q(el, '.dreh'), small = q(el, '.klein');
    let n = 0, t0 = 0, end = false, a = 34;
    m.now = () => n;
    m.tap(el, () => { if (end) return; if (!t0) t0 = performance.now(); n++; big.textContent = n; big.classList.remove('huepf'); void big.offsetWidth; big.classList.add('huepf'); if (n % 2) A.go('fist', 0.5); A.haptic(6); });
    m.loop((dt) => { if (t0 && !end) { const left = 7 - (performance.now() - t0) / 1000; small.textContent = left > 0 ? `Noch ${Math.ceil(left)} s` : 'Stopp!'; if (left <= 0) { end = true; A.go('sting'); G.shake = 6; m.done(n, 1500); } } const goal = 34 - Math.min(96, n * 1.75); a += (goal - a) * Math.min(1, dt * 9); arm.setAttribute('transform', `rotate(${(a + (t0 && !end ? Math.sin(performance.now() / 28) * 1.6 : 0)).toFixed(1)} 0 44)`); return !(end && Math.abs(goal - a) < 0.2); });
    m.after(() => { if (!n) m.done(0, 0); }, 20000);
  },
  nagel(m, el) {
    el.innerHTML = `<div class="gross">0 %</div><svg class="holz" viewBox="-110 -110 220 208"><g class="nagel"><path d="M-3.500-70h7V6l-3.500 10-3.500-10Z" fill="#c3c9d6" ${S} stroke-width="3.500"/><path d="M-13-78h26v9h-26Z" fill="#dfe5ee" ${S} stroke-width="3.500"/></g><path d="M-96 10h192v82h-192Z" fill="#b07a3e" ${S}/><path d="M-82 26h70M-60 46h110M10 30h70M-80 64h60M20 62h64M-50 80h96" stroke="#7a4a22" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M-5 10h10v6H-5Z" fill="#3a2110"/><g class="hammer" transform="rotate(48 96 -66)"><path d="M6-72 100-62l2-14L6-86Z" fill="#c9862b" ${S} stroke-width="4"/><path d="M-20-98h36v44h-36Z" fill="#8d95b5" ${S}/></g></svg><div class="skala"><i class="mitte"></i><b></b></div><div class="klein">Triff die Mitte. Schlag 1 von 5</div>`;
    const big = q(el, '.gross'), nail = q(el, '.nagel'), ham = q(el, '.hammer'), zg = q(el, '.skala b'), small = q(el, '.klein:last-child');
    m.now = () => Math.round(deep * 10) / 10;
    let n = 0, deep = 0, w = R() * 6, x = 0, hold = false, shown = 0, swing = 0, tilt = 0;
    m.tap(el, () => {
      if (hold || n >= 5) return;
      hold = true; n++;
      const ok = Math.max(0, 1 - Math.abs(x)), add = Math.min(100 - deep, 26 * Math.pow(ok, 1.25));
      swing = 1; A.go('knock', 0.5 + ok); A.go('thud', 0.6 * ok); A.haptic(ok > 0.85 ? [30, 20, 60] : 18); G.shake = 3 + 6 * ok;
      deep += add; if (ok < 0.45) tilt += (x > 0 ? 1 : -1) * 5;
      small.textContent = ok > 0.93 ? 'Volltreffer!' : ok > 0.75 ? 'Guter Schlag.' : ok > 0.45 ? 'Geht so.' : 'Krumm geschlagen!';
      m.after(() => { if (n >= 5) { small.textContent = deep > 99.5 ? 'Der sitzt!' : 'Das waren fünf Schläge.'; m.done(Math.round(deep * 10) / 10, 1300); } else { hold = false; small.textContent = `Triff die Mitte. Schlag ${n + 1} von 5`; } }, 800);
    });
    m.loop((dt) => {
      if (!hold) { w += dt * (3.1 + n * 0.75); x = Math.sin(w); zg.style.left = `${50 + x * 47}%`; }
      swing = Math.max(0, swing - dt * 3.4); const s = swing > 0.72 ? (1 - swing) / 0.28 : swing / 0.72;
      ham.setAttribute('transform', `rotate(${(48 - 52 * (swing ? s : 0)).toFixed(1)} 96 -66) translate(0 ${(shown * 0.62).toFixed(1)})`);
      shown += (deep - shown) * Math.min(1, dt * 16); big.textContent = `${Math.round(shown)} %`;
      nail.setAttribute('transform', `translate(0 ${(shown * 0.72).toFixed(1)}) rotate(${tilt} 0 10)`);
    });
  },
  korken(m, el) {
    el.innerHTML = `<div class="klein oben">Versuch 1 von 3. Wisch den Korken nach oben.</div><div class="gross mitteil"></div>`;
    const L = T.L, U = L.U, msg = q(el, '.klein'), big = q(el, '.gross'), rect = () => el.getBoundingClientRect(), b0 = rect(), far = G.toTable(L.cx, b0.top + 62 * U)[1], home = G.toTable(L.cx, b0.bottom - 54 * U), rad = L.px(23, b0.bottom - 54 * U), cm = (far - home[1]) / 62;
    let c = null, tr = [], drag = null, n = 0, top = 999, st = 'warte', fall = 0;
    m.now = () => top;
    const neu = () => { if (n >= 3) { big.textContent = top < 999 ? `Bester: ${D.korken.say(top)}` : 'Dreimal drüber!'; msg.textContent = ''; m.done(top, 1300); return; } n++; c = { u: home[0], v: home[1], h: 0, a: R() * 6, w: 0, vu: 0, vv: 0 }; st = 'warte'; big.textContent = ''; msg.textContent = `Versuch ${n} von 3. Wisch den Korken nach oben.`; A.go('chip'); };
    const at = (e) => G.toTable(e.clientX, e.clientY);
    m.tap(el, (e) => { if (st !== 'warte' || !c) return; const p = at(e); if (Math.hypot(p[0] - c.u, p[1] - c.v) > rad * 3.2) return; drag = e.pointerId; tr = [[e.timeStamp, p[0], p[1]]]; try { el.setPointerCapture(e.pointerId); } catch (x) { /* egal */ } });
    el.addEventListener('pointermove', (e) => { if (drag !== e.pointerId || st !== 'warte') return; const p = at(e); tr.push([e.timeStamp, p[0], p[1]]); if (tr.length > 14) tr.shift(); c.u = p[0]; c.v = Math.min(p[1], home[1] + (far - home[1]) * 0.34); if (p[1] > home[1] + (far - home[1]) * 0.34) los(); });
    const los = () => {
      if (st !== 'warte') return;
      // Tempo aus den letzten rund 70 ms, auch wenn das Handy gerade ruckelt
      const l = tr[tr.length - 1]; let k = tr.length - 1; while (k > 0 && l[0] - tr[k][0] < 70) k--;
      const old = tr[k], dt = Math.max(0.012, (l[0] - old[0]) / 1000), vu = (l[1] - old[1]) / dt, vv = (l[2] - old[2]) / dt;
      drag = null;
      if (vv < 90 * U) { c.u = home[0]; c.v = home[1]; return; }
      const sp = Math.min(1, 2600 * U / Math.hypot(vu, vv)) * 0.8;
      c.vu = vu * sp; c.vv = vv * sp; c.w = c.vu * 0.03 + (R() - 0.5) * 8; st = 'rutscht'; A.go('whoosh', 0.7); msg.textContent = '';
    };
    el.addEventListener('pointerup', (e) => { if (drag === e.pointerId) { const p = at(e), l = tr[tr.length - 1]; if (Math.hypot(p[0] - l[1], p[1] - l[2]) > 1 || e.timeStamp - l[0] > 60) tr.push([e.timeStamp, ...p]); los(); } });
    el.addEventListener('pointercancel', () => { drag = null; });
    const end = (x) => { st = 'liegt'; if (x === null) { big.textContent = 'Drüber!'; A.go('no'); A.haptic([40, 40, 40]); } else { const v = Math.round(x * 10) / 10; top = Math.min(top, v); big.textContent = D.korken.say(v); A.go(v < 3 ? 'sting' : 'tap'); if (v < 3) P.FX.confetti(30); } m.after(neu, 1500); };
    let t0 = performance.now();
    m.deco = () => {
      const n2 = performance.now(), all = Math.min(0.5, (n2 - t0) / 1000), w = L.px(150, b0.top + 62 * U);
      t0 = n2;
      // Kreidelinie
      for (let k = -11; k <= 11; k++) G.decal(L.W / 2 - G.cam.cx + k * w / 11, far, 0.5, w / 17, [1, 0.98, 0.92], 0.8 - 0.1 * ((k * 7) % 3), 3, 0, undefined, 0, 2.6 * U);
      if (!c) return;
      // Kleine feste Schritte: gleich weit auf jedem Handy, egal wie flüssig es malt
      for (let left = all; left > 0; left -= 1 / 120) {
        const dt = Math.min(left, 1 / 120);
        if (st === 'rutscht') {
          const v = Math.hypot(c.vu, c.vv), f = 1100 * U * dt;
          if (v <= f) { c.vu = c.vv = 0; const d = (far - c.v) / cm; end(d < 0 ? null : d); } else { c.vu -= c.vu / v * f; c.vv -= c.vv / v * f; }
          c.u += c.vu * dt; c.v += c.vv * dt; c.a += c.w * dt; c.w *= Math.exp(-dt * 1.1);
          if (Math.abs(c.u) > w * 1.5) { c.vu *= -0.6; c.u = Math.sign(c.u) * w * 1.5; A.go('chip', 0.5); }
          if (c.v > far + rad * 0.4 && st === 'rutscht') { st = 'weg'; end(null); fall = 0.01; }
        } else if (fall) { fall += dt; c.v += c.vv * dt; c.h = Math.max(-40 * U, c.h - fall * 60 * U); if (fall > 0.7) fall = 0; }
      }
      const r = G.rot.y(c.a);
      X.shade(c.u, c.v, rad * 1.3, 2, 0.7);
      X.cap(c.u, c.v, 0.5 + (drag !== null ? 3 * U : 0), rad, r);
    };
    neu();
  },
  zehn(m, el) {
    el.innerHTML = `<div class="gross uhr">0,0</div><button class="rund">Start</button><div class="klein">Versuch 1 von 2</div>`;
    const big = q(el, '.uhr'), b = q(el, '.rund'), small = q(el, '.klein');
    let t0 = 0, n = 1, top = 60000, st = 'aus', tick = 0;
    m.now = () => Math.round(top);
    m.tap(b, (e) => {
      const now = Math.min(performance.now(), e.timeStamp > 1 ? e.timeStamp : 1e15);
      if (st === 'aus') { st = 'an'; t0 = now; tick = 0; b.textContent = 'Stopp'; b.classList.add('rot'); A.go('tap'); } else if (st === 'an') {
        const x = now - t0, d = Math.abs(x - 10000); if (x < 400) return;
        st = 'zeig'; top = Math.min(top, d); big.classList.remove('weg'); big.textContent = `${(x / 1000).toFixed(2).replace('.', ',')} s`; b.disabled = true; small.textContent = d < 100 ? 'Unfassbar genau!' : d < 400 ? 'Sehr gut.' : x < 10000 ? 'Zu früh.' : 'Zu spät.'; A.go(d < 400 ? 'sting' : 'knock'); A.haptic(20);
        m.after(() => { if (n >= 2) { m.done(Math.round(top), 0); return; } n++; st = 'aus'; b.disabled = false; b.textContent = 'Start'; b.classList.remove('rot'); big.textContent = '0,0'; small.textContent = 'Versuch 2 von 2'; }, 2000);
      }
    });
    m.loop(() => { if (st !== 'an') return; const x = (performance.now() - t0) / 1000; if (x < 3) { big.textContent = x.toFixed(1).replace('.', ','); if (Math.floor(x) > tick) { tick++; A.go('tick'); } } else { big.classList.add('weg'); big.textContent = '?'; } if (x > 25) { st = 'zeig'; m.done(Math.round(top), 0); } });
  },
  augen(m, el) {
    el.innerHTML = `<div class="klein">Haufen 1 von 3</div><div class="haufen"></div><div class="wahl4"></div>`;
    const small = q(el, '.klein'), box = q(el, '.haufen'), w = q(el, '.wahl4'), C = ['#d3372a', '#2a63b0', '#e3aa3e', '#2f8f4e'];
    let n = 0, err = 0;
    m.now = () => err + 5 * (4 - n);
    const go = () => {
      if (n >= 3) { small.textContent = D.augen.say(err); w.innerHTML = ''; m.done(err, 900); return; }
      n++; const N = 7 + n * 3 + Math.floor(R() * 7), pts = []; small.textContent = `Haufen ${n} von 3. Augen auf!`; w.innerHTML = '';
      for (let g = 0; pts.length < N && g < 4000; g++) { const p = [6 + R() * 88, 9 + R() * 82]; if (pts.every(z => Math.hypot(z[0] - p[0], (z[1] - p[1]) * 0.72) > 10.5 - g / 900)) pts.push(p); }
      const K = pts.length;
      m.after(() => {
        box.innerHTML = pts.map(p => `<i style="left:${p[0].toFixed(1)}%;top:${p[1].toFixed(1)}%;transform:translate(-50%,-50%) rotate(${Math.floor(R() * 360)}deg)">${cap(pick(C))}</i>`).join(''); A.go('chip');
        m.after(() => {
          box.innerHTML = ''; small.textContent = 'Wie viele waren es?'; A.go('whoosh');
          const lo = Math.max(3, K - 2 - Math.floor(R() * 5));
          w.innerHTML = Array.from({ length: 8 }, (_, k) => `<button data-n="${lo + k}">${lo + k}</button>`).join('');
          for (const b of w.children) m.tap(b, () => { if (w._z) return; w._z = 1; const x = +b.dataset.n, d = Math.abs(x - K); err += d; b.classList.add(d ? 'falsch' : 'richtig'); small.textContent = d ? `Es waren ${K}, also ${d} daneben.` : `Stimmt, es waren ${K}!`; A.go(d ? 'no' : 'sting'); m.after(() => { w._z = 0; go(); }, 1500); });
        }, 1700 + n * 150);
      }, 800);
    };
    go();
  },
  farbe(m, el) {
    const F = { Rot: '#ff4a38', Blau: '#4a9bff', Gelb: '#ffd93d', Grün: '#4be07a' }, K = Object.keys(F);
    el.innerHTML = `<div class="cliprow">${St.watch(20, 'f')}<div class="score"><b>0</b><small>Punkte</small></div></div><div class="wortf"></div><div class="farben">${K.map(k => `<button data-f="${k}" style="background:${F[k]}">${k}</button>`).join('')}</div>`;
    const sc = q(el, '.score b'), word = q(el, '.wortf'), row = q(el, '.farben');
    let n = 0, ink = '', last = '';
    const neu = () => { let a = pick(K), b = pick(K); if (R() < 0.8) while (b === a) b = pick(K); if (a + b === last) { neu(); return; } last = a + b; ink = b; word.textContent = a; word.style.color = F[b]; word.classList.remove('huepf'); void word.offsetWidth; word.classList.add('huepf'); };
    for (const b of row.children) m.tap(b, () => { if (m.sent) return; const ok = b.dataset.f === ink; n += ok ? 1 : -1; sc.textContent = n; A.go(ok ? 'tap' : 'no'); if (!ok) { A.haptic([30, 30, 30]); word.classList.add('nope'); setTimeout(() => word.classList.remove('nope'), 300); } neu(); });
    neu();
    m.after(() => { word.textContent = 'Stopp!'; m.done(n, 900); }, 20000);
  },
  merk(m, el) {
    const C = ['#d3372a', '#ffd34d', '#2f8f4e', '#2a63b0'], F = [262, 330, 392, 523];
    el.innerHTML = `<div class="klein">Schau genau hin</div><div class="deckel4">${C.map((c, k) => `<button data-k="${k}" style="--c:${c}"><i></i></button>`).join('')}</div><div class="gross">0</div>`;
    const small = q(el, '.klein'), row = q(el, '.deckel4'), big = q(el, '.gross'), seq = [];
    let at = 0, st = 'zeig', ok = 0;
    const flash = (k, ms) => { const b = row.children[k]; b.classList.add('an'); A.note(F[k], ms / 1000); m.after(() => b.classList.remove('an'), ms); };
    const zeig = () => { st = 'zeig'; small.textContent = 'Schau genau hin'; let l = -1; if (seq.length) l = seq[seq.length - 1]; seq.push(Math.floor(R() * 4)); if (seq.length > 2 && seq[seq.length - 1] === l && seq[seq.length - 3] === l) seq[seq.length - 1] = (l + 1) % 4; const v = Math.max(230, 520 - seq.length * 28); seq.forEach((k, j) => m.after(() => flash(k, v * 0.72), 550 + j * v)); m.after(() => { st = 'du'; at = 0; small.textContent = `Jetzt du: ${seq.length} ${seq.length === 1 ? 'Deckel' : 'Deckel'}`; }, 550 + seq.length * v); };
    for (const b of row.children) m.tap(b, () => {
      if (st !== 'du') return;
      const k = +b.dataset.k; flash(k, 200); A.haptic(10);
      if (seq[at] !== k) { st = 'aus'; small.textContent = 'Falsch! Es ging hier weiter.'; A.go('burn'); A.haptic([60, 40, 90]); flash(seq[at], 900); m.done(ok, 1700); return; }
      at++; if (at === seq.length) { ok = seq.length; big.textContent = ok; st = 'zeig'; if (ok >= 20) { m.done(ok, 600); return; } m.after(zeig, 650); }
    });
    m.after(zeig, 400);
    m.after(() => m.done(ok, 0), 90000);
  },
  zeche(m, el) {
    const I = [['Bier', 380], ['Brezel', 220], ['Limo', 290], ['Currywurst', 450], ['Kaffee', 250], ['Wasser', 200], ['Pommes', 350], ['Saft', 310], ['Suppe', 490], ['Käsebrot', 420], ['Nüsse', 180], ['Kakao', 330]], eur = (c) => `${Math.floor(c / 100)},${String(c % 100).padStart(2, '0')} €`;
    el.innerHTML = `<div class="cliprow">${St.watch(30, 'z')}<div class="score"><b>0</b><small>Punkte</small></div></div><div class="bon"></div><div class="wahl4 zwei"></div>`;
    const sc = q(el, '.score b'), bon = q(el, '.bon'), w = q(el, '.wahl4');
    let n = 0, c = 0;
    const neu = () => {
      c++; const k = c < 3 ? 2 : c < 7 ? 3 : 4, l = []; while (l.length < k) { const x = pick(I); if (!l.includes(x)) l.push(x); }
      const sum = l.reduce((s, x) => s + x[1], 0), o = [sum]; while (o.length < 4) { const x = sum + pick([-100, -50, -30, -20, -10, 10, 20, 30, 50, 100, 110, -110]); if (x > 0 && !o.includes(x)) o.push(x); }
      bon.innerHTML = l.map(x => `<p><span>${x[0]}</span><b>${eur(x[1])}</b></p>`).join('');
      w.innerHTML = o.sort(() => R() - 0.5).map(x => `<button data-x="${x}">${eur(x)}</button>`).join('');
      for (const b of w.children) m.tap(b, () => { if (w._z || m.sent) return; w._z = 1; const ok = +b.dataset.x === sum; n += ok ? 1 : -1; sc.textContent = n; b.classList.add(ok ? 'richtig' : 'falsch'); A.go(ok ? 'chip' : 'no'); if (!ok) A.haptic([30, 30, 30]); m.after(() => { w._z = 0; neu(); }, ok ? 180 : 500); });
    };
    neu();
    m.after(() => m.done(n, 700), 30000);
  },
  fang(m, el) {
    el.innerHTML = `<div class="score fangs"><b>0</b></div><div class="himmel"></div>`;
    const sc = q(el, '.score b'), sky = q(el, '.himmel'), all = [], U = m.U;
    let n = 0, t = 0, nx = 0.2;
    const W = () => sky.clientWidth, H = () => sky.clientHeight;
    m.loop((dt) => {
      t += dt; nx -= dt;
      if (t < 15 && nx <= 0) { nx = Math.max(0.26, 0.62 - t * 0.026) * (0.7 + R() * 0.6); const kind = R() < 0.12 ? 'gold' : R() < 0.24 ? 'tomate' : 'deckel', e = document.createElement('button'), s = (kind === 'gold' ? 50 : 62) * U; e.className = 'fall ' + kind; e.innerHTML = kind === 'tomate' ? Art.THROW.tomate : cap(kind === 'gold' ? '#ffcf3d' : pick(['#d3372a', '#2a63b0', '#2f8f4e'])); e.style.width = e.style.height = s + 'px'; const o = { e, x: s / 2 + R() * (W() - s), y: -s, s, v: (150 + t * 17 + R() * 90) * U * Math.max(0.8, H() / (520 * U)), a: R() * 360, w: (R() - 0.5) * 300, kind }; m.tap(e, () => { if (o.weg) return; o.weg = true; n += kind === 'gold' ? 3 : kind === 'tomate' ? -2 : 1; sc.textContent = n; A.go(kind === 'tomate' ? 'splat' : 'chip'); A.haptic(kind === 'tomate' ? [40, 30, 40] : 8); e.classList.add('hin'); setTimeout(() => e.remove(), 220); }); sky.appendChild(e); all.push(o); }
      for (const o of all) { if (o.weg) continue; o.y += o.v * dt; o.a += o.w * dt; o.e.style.transform = `translate(${(o.x - o.s / 2).toFixed(1)}px,${o.y.toFixed(1)}px) rotate(${o.a.toFixed(0)}deg)`; if (o.y > H()) { o.weg = true; o.e.remove(); } }
      if (t > 15 && all.every(o => o.weg)) { m.done(n, 700); return false; }
      if (t > 19) { m.done(n, 0); return false; }
    });
  },
};

P.add('sport', {
  must: () => { const v = V(); return v.phase === 'bereit' && v.me >= 0 && !v.seats[v.me].done && !v.hold; },
  turn: () => false,
  seat: (s) => ({ out: s.gone, tg: s.pts ? `${s.pts} P.` : '', done: V().phase !== 'wertung' && s.done }),
  sub: () => `${V().round} von ${V().rounds}`,
  btns() { const v = V(); if (v.phase === 'wertung') return St.more(v); return v.phase === 'bereit' && v.me >= 0 && !v.seats[v.me].done ? [['ok', 'Bereit', 'glow']] : []; },
  stage() {
    const v = V(), d = D[v.d], me = v.me >= 0 && !v.seats[v.me].done && v.seats[v.me].ask, open = v.seats.filter(s => s.ask && !s.done && !s.gone).length;
    if (v.phase === 'bereit') { stop(); return St.card({ k: 'b' + v.round, kick: `Prüfung ${v.round}`, title: d.name, more: `<div class="modeimg">${SHOW[v.d]}</div><p class="mid">${esc(d.how)}</p>` }) + (me ? '' : St.wait(open, open === 1 ? 'ist noch nicht bereit.' : 'sind noch nicht bereit.')); }
    if (v.phase === 'los') {
      if (me) return `<div class="arena ${v.d}" data-own="1" data-k="arena${v.ph}"></div>`;
      if (run && !run.live) stop();
      return `<div class="modeimg">${SHOW[v.d]}</div>${v.my !== null && v.my !== undefined ? `<div class="stagehead">${esc(d.say(v.my))}<small>Dein Ergebnis</small></div>` : best !== null && v.me >= 0 ? `<div class="stagehead">${esc(d.say(best))}<small>Dein Ergebnis</small></div>` : ''}${St.wait(open, open === 1 ? 'schwitzt noch.' : 'schwitzen noch.')}`;
    }
    stop();
    if (!v.res) return '';
    return `<div class="stagehead small">${esc(d.name)}</div><div class="hints rang ${v.res.length > 7 ? 'many' : ''}" data-k="r${v.round}">${v.res.map(q2 => `<div class="hrow ${q2.r === 1 ? 'at' : ''}" data-k="r${q2.i}"><em class="pl">${q2.r}</em>${St.face(v.seats[q2.i].id)}<b>${esc(P.at(q2.i))}</b><span class="erg">${esc(d.say(q2.x))}</span><strong>+${q2.n}</strong></div>`).join('')}</div>${v.res.length ? '' : '<div class="waiting">Niemand ist fertig geworden.</div>'}`;
  },
  after(el) { const a = el.querySelector('.arena'), v = V(); if (a && !a._on) { best = null; mount(a, v.d); } if (!a && run) stop(); },
  items: () => [],
  deco() { if (run && run.live && run.deco) run.deco(); },
  leave() { stop(); best = null; },
}, {
  sport() { A.go('deal'); },
  los() { stamp('Los!', { ms: 650, sound: 'sting' }); },
  fertig(e, x) { if (!P.mine(e.p)) x.pop(e.p, 'Fertig', ''); },
  wertung(e) { A.go('sting'); for (const id of e.w) { const s = P.spotOf(id); if (s) P.FX.confetti(40, s.x, s.y); } if (e.w.some(P.mine)) { stamp('Gewonnen!', { ms: 1300, color: '#ffd34d', y: T.L.barY - 78 * T.L.U }); A.haptic([30, 30, 80]); } },
});
HZ.capSvg = cap;
})(globalThis.HZ);
