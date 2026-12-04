/* Erweiterungen 5: Netz-Ansicht (Kräftegraph), Tabellen-Kennzahl, Schreibziel, Wortwolke. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;

  // ---------- Netz ----------
  const G = { nodes: [], edges: [], byId: new Map(), cam: { x: 0, y: 0, k: 1 }, drag: null, hover: null, raf: 0, alpha: 0, sig: '' };
  function buildGraph() {
    const ui = A().ui, st = S.db.settings;
    const min = st.netMin ?? 0.35, onlyLinks = !!st.netLinks;
    let list = A().shown();
    if (ui.folder) list = list.filter(e => S.folderOf(e.id) === ui.folder);
    list = list.slice().sort((a, b) => b.created - a.created).slice(0, 500);
    const ids = new Set(list.map(e => e.id));
    const sig = [...ids].join() + min + onlyLinks + S.db.folders.length;
    if (sig === G.sig) return;
    G.sig = sig;
    const old = G.byId;
    G.nodes = list.map(e => { const o = old.get(e.id); return { id: e.id, x: o ? o.x : (Math.random() - 0.5) * 600, y: o ? o.y : (Math.random() - 0.5) * 600, vx: 0, vy: 0, f: S.folderOf(e.id), deg: 0 }; });
    G.byId = new Map(G.nodes.map(n => [n.id, n]));
    const seen = new Set(); G.edges = [];
    for (const n of G.nodes) for (const r of S.idx.related.get(n.id) || []) {
      if (!ids.has(r.id) || (onlyLinks ? !r.explicit : (!r.explicit && r.s < min))) continue;
      const k = n.id < r.id ? n.id + r.id : r.id + n.id; if (seen.has(k)) continue; seen.add(k);
      G.edges.push({ a: n, b: G.byId.get(r.id), s: r.explicit ? 1 : r.s, explicit: r.explicit }); n.deg++; G.byId.get(r.id).deg++;
    }
    G.alpha = 1;
    $('#netMeta').textContent = `${A().num(G.nodes.length)} Einträge, ${A().num(G.edges.length)} Verbindungen${G.nodes.length === 500 ? ' (die neuesten 500)' : ''}`;
  }
  function tick() {
    const N = G.nodes, a = G.alpha;
    if (a < 0.005) return false;
    // Abstoßung über ein grobes Gitter, damit es auch bei 500 Punkten flüssig bleibt
    const cell = 80, grid = new Map();
    N.forEach(n => { const k = Math.floor(n.x / cell) + ',' + Math.floor(n.y / cell); (grid.get(k) || grid.set(k, []).get(k)).push(n); });
    N.forEach(n => {
      const gx = Math.floor(n.x / cell), gy = Math.floor(n.y / cell);
      for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) for (const m of grid.get((gx + dx) + ',' + (gy + dy)) || []) {
        if (m === n) continue;
        let x = n.x - m.x, y = n.y - m.y, d2 = x * x + y * y || 0.01;
        if (d2 > 25600) continue;
        const f = 900 / d2 * a; n.vx += x * f / Math.sqrt(d2); n.vy += y * f / Math.sqrt(d2);
      }
      n.vx -= n.x * 0.004 * a; n.vy -= n.y * 0.004 * a;
    });
    G.edges.forEach(e => {
      const x = e.b.x - e.a.x, y = e.b.y - e.a.y, d = Math.sqrt(x * x + y * y) || 1, f = (d - 60) * 0.02 * e.s * a;
      e.a.vx += x / d * f; e.a.vy += y / d * f; e.b.vx -= x / d * f; e.b.vy -= y / d * f;
    });
    N.forEach(n => { if (G.drag && G.drag.node === n) return; n.vx *= 0.82; n.vy *= 0.82; n.x += n.vx; n.y += n.vy; });
    G.alpha *= 0.985;
    return true;
  }
  function draw() {
    const c = $('#net'); if (!c || !c.offsetParent) return;
    const dpr = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
    if (c.width !== w * dpr) { c.width = w * dpr; c.height = h * dpr; }
    const g = c.getContext('2d'), cam = G.cam, lit = A().ui.lit, light = A().theme() === 'light';
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.translate(w / 2 + cam.x, h / 2 + cam.y); g.scale(cam.k, cam.k);
    const hov = G.hover, nb = new Set();
    if (hov) G.edges.forEach(e => { if (e.a === hov) nb.add(e.b); if (e.b === hov) nb.add(e.a); });
    G.edges.forEach(e => {
      const on = hov && (e.a === hov || e.b === hov);
      g.strokeStyle = on ? (light ? 'rgba(168,132,30,.9)' : 'rgba(212,175,55,.9)') : e.explicit ? (light ? 'rgba(168,132,30,.45)' : 'rgba(212,175,55,.4)') : (light ? 'rgba(0,0,0,.09)' : 'rgba(255,255,255,.08)');
      g.lineWidth = (on ? 1.6 : 0.8) / cam.k;
      g.beginPath(); g.moveTo(e.a.x, e.a.y); g.lineTo(e.b.x, e.b.y); g.stroke();
    });
    const labels = S.db.settings.netLabels;
    G.nodes.forEach(n => {
      const dim = (lit && !lit.has(n.id)) || (hov && n !== hov && !nb.has(n));
      const r = 3 + Math.min(7, Math.sqrt(n.deg) * 1.6);
      g.globalAlpha = dim ? 0.18 : 1;
      g.fillStyle = S.folderColor(n.f);
      g.beginPath(); g.arc(n.x, n.y, r, 0, Math.PI * 2); g.fill();
      if (n === hov || (lit && lit.has(n.id))) { g.strokeStyle = light ? '#000' : '#fff'; g.lineWidth = 1.2 / cam.k; g.stroke(); }
      if ((labels && cam.k > 0.6 && !dim) || n === hov || nb.has(n)) {
        g.fillStyle = light ? '#222' : '#e6e6e1'; g.font = `${11 / cam.k}px Inter, sans-serif`;
        g.fillText(S.titleOf(S.idx.byId.get(n.id)).slice(0, 40), n.x + r + 3 / cam.k, n.y + 4 / cam.k);
      }
    });
    g.globalAlpha = 1;
  }
  function loop() { cancelAnimationFrame(G.raf); const step = () => { const moving = tick(); draw(); if (moving || G.drag) G.raf = requestAnimationFrame(step); }; G.raf = requestAnimationFrame(step); }
  function toWorld(ev) { const c = $('#net'), b = c.getBoundingClientRect(); return { x: (ev.clientX - b.left - c.clientWidth / 2 - G.cam.x) / G.cam.k, y: (ev.clientY - b.top - c.clientHeight / 2 - G.cam.y) / G.cam.k }; }
  function pick(ev) { const p = toWorld(ev); let best = null, bd = 144 / (G.cam.k * G.cam.k); G.nodes.forEach(n => { const d = (n.x - p.x) ** 2 + (n.y - p.y) ** 2; if (d < bd) { bd = d; best = n; } }); return best; }
  function setupNet() {
    const c = $('#net');
    c.addEventListener('pointerdown', (ev) => { const n = pick(ev); G.drag = { node: n, sx: ev.clientX, sy: ev.clientY, cx: G.cam.x, cy: G.cam.y, moved: false }; c.setPointerCapture(ev.pointerId); loop(); });
    c.addEventListener('pointermove', (ev) => {
      if (G.drag) {
        if (Math.abs(ev.clientX - G.drag.sx) + Math.abs(ev.clientY - G.drag.sy) > 3) G.drag.moved = true;
        if (G.drag.node) { const p = toWorld(ev); G.drag.node.x = p.x; G.drag.node.y = p.y; G.alpha = Math.max(G.alpha, 0.3); }
        else { G.cam.x = G.drag.cx + ev.clientX - G.drag.sx; G.cam.y = G.drag.cy + ev.clientY - G.drag.sy; }
        draw(); return;
      }
      const n = pick(ev); if (n !== G.hover) { G.hover = n; c.style.cursor = n ? 'pointer' : 'grab'; draw(); }
    });
    c.addEventListener('pointerup', () => { const d = G.drag; G.drag = null; if (d && !d.moved && d.node) S.UI.openEntry(d.node.id); });
    c.addEventListener('wheel', (ev) => { ev.preventDefault(); const k = Math.min(4, Math.max(0.2, G.cam.k * Math.exp(-ev.deltaY * 0.0015))); G.cam.k = k; draw(); }, { passive: false });
    const st = S.db.settings;
    const mn = $('#netMin'); mn.value = st.netMin ?? 0.35; $('#netMinVal').textContent = Math.round(mn.value * 100) + ' %';
    mn.addEventListener('input', () => { $('#netMinVal').textContent = Math.round(mn.value * 100) + ' %'; });
    mn.addEventListener('change', () => { S.setSetting('netMin', +mn.value); viewNetz(); });
    const lb = $('#netLabels'); lb.checked = !!st.netLabels; lb.addEventListener('change', () => { S.setSetting('netLabels', lb.checked); draw(); });
    const ol = $('#netLinks'); ol.checked = !!st.netLinks; ol.addEventListener('change', () => { S.setSetting('netLinks', ol.checked); viewNetz(); });
  }
  function viewNetz() { buildGraph(); loop(); }
  S.actions['net-reset'] = () => { G.cam = { x: 0, y: 0, k: 1 }; G.alpha = 1; loop(); };
  S.actions['net-png'] = () => { const a = document.createElement('a'); a.href = $('#net').toDataURL('image/png'); a.download = `sediment-netz-${A().dayKey(Date.now())}.png`; a.click(); };
  S.Net = G;

  // ---------- Schreibziel ----------
  const todayWords = () => {
    const k = A().dayKey(Date.now());
    let n = 0;
    S.idx.active.forEach(e => {
      if (e.messages) return;
      const wcount = (t) => (t.match(/\S+/g) || []).length;
      if (A().dayKey(e.created) === k) n += wcount(S.current(e));
      else {
        // Bearbeitungen von heute zählen mit dem Zuwachs
        const vs = e.versions; let prev = e.original;
        vs.forEach(v => { if (A().dayKey(v.at) === k) n += Math.max(0, wcount(v.text) - wcount(prev)); prev = v.text; });
      }
    });
    return n;
  };
  S.todayWords = todayWords;
  function renderGoal() {
    const box = $('#goalBox'); if (!box) return;
    const goal = S.db.settings.dailyGoal || 0;
    if (!goal) { box.innerHTML = '<button class="link" data-act="goal-set">Tagesziel setzen</button>'; return; }
    const n = todayWords(), pct = Math.min(100, Math.round(n / goal * 100));
    box.innerHTML = `<div class="goal"><span>Heute ${A().num(n)} von ${A().num(goal)} Wörtern${pct >= 100 ? ', Ziel erreicht' : ''}</span><div class="cov"><i style="width:${pct}%"></i></div><button class="link" data-act="goal-set">ändern</button></div>`;
  }
  S.actions['goal-set'] = () => {
    const v = prompt('Tagesziel in Wörtern (0 schaltet es aus):', S.db.settings.dailyGoal || 300);
    if (v === null) return; const n = Math.max(0, parseInt(v, 10) || 0); S.setSetting('dailyGoal', n); renderGoal();
  };

  // ---------- Wortwolke in der Statistik ----------
  function cloud() {
    const out = $('#statOut'); if (!out || $('#cloud')) return;
    const cnt = new Map();
    A().shown().forEach(e => { const t = S.idx.tags.get(e.id); if (t) [...t.manual, ...t.auto].forEach(x => cnt.set(x, (cnt.get(x) || 0) + 1)); });
    const top = [...cnt].sort((a, b) => b[1] - a[1]).slice(0, 60);
    if (!top.length) return;
    const mx = top[0][1], mn = top[top.length - 1][1];
    top.sort((a, b) => a[0].localeCompare(b[0], 'de'));
    const kp = out.querySelector('.kpis');
    kp.insertAdjacentHTML('afterend', `<h2 class="sub">Wortwolke</h2><div id="cloud" class="cloud">${top.map(([w, n]) => { const k = mx === mn ? 0.5 : (n - mn) / (mx - mn); return `<button data-tag="${A().esc(w)}" style="font-size:${(12 + k * 22).toFixed(1)}px;opacity:${(0.55 + k * 0.45).toFixed(2)}" title="${n} Einträge">${A().esc(w)}</button>`; }).join('')}</div>`);
  }

  // ---------- Schmale Bildschirme ----------
  const narrow = () => matchMedia('(max-width: 900px)').matches;
  S.actions['m-side'] = () => { document.body.classList.toggle('side-open'); document.body.classList.remove('panel-open'); };
  S.actions['m-panel'] = () => { document.body.classList.toggle('panel-open'); document.body.classList.remove('side-open'); };
  S.actions['m-search'] = () => S.openPalette && S.openPalette();
  document.addEventListener('click', (ev) => {
    if (!narrow()) return;
    // Nach einer Wahl in der Seitenleiste schließt sie sich, Klicks in die Mitte schließen beide Flächen
    if (ev.target.closest('#side [data-view], #side [data-folder], #side [data-id]')) setTimeout(() => document.body.classList.remove('side-open'), 0);
    else if (ev.target.closest('#main') && !ev.target.closest('[data-id]')) document.body.classList.remove('side-open', 'panel-open');
  });

  // ---------- Einbau ----------
  S.hooks.ready.push(() => {
    A().VIEWS.netz = viewNetz;
    setupNet();
    const ms = $('#tMeasure');
    ms.innerHTML = Object.entries(S.Table.MEASURES).map(([k, l]) => `<option value="${k}">${l}</option>`).join('');
    ms.addEventListener('change', () => S.UI.setTable({ measure: ms.value }));
    $('#writer').addEventListener('input', () => { clearTimeout(G.gt); G.gt = setTimeout(renderGoal, 400); });
    const openE = S.UI.openEntry;
    S.UI.openEntry = (id) => { openE(id); if (narrow()) { document.body.classList.add('panel-open'); document.body.classList.remove('side-open'); } };
    S.hooks.afterRender.push(() => {
      const v = A().ui.view;
      if (v !== 'netz') cancelAnimationFrame(G.raf);
      if (v === 'tabellen') ms.value = A().ui.table.measure || 'anzahl';
      if (v === 'schreiben') renderGoal();
      if (v === 'statistik') cloud();
    });
    window.addEventListener('resize', () => { if (A().ui.view === 'netz') draw(); });
    A().render();
  });
})();
