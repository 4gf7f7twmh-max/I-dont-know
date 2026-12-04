/* Der Kern: jeder Eintrag ist ein Punkt. Richtung = Ordner, Abstand zur Mitte = Zeit
   (alte Einträge liegen innen, neue außen, wie Gesteinsschichten). KI-Gespräche kreisen als Ring. */
(() => {
  'use strict';
  const K = {
    cv: null, ctx: null, pts: [], links: [], labels: [], lit: null,
    yaw: 0.6, pitch: -0.32, zoom: 1, auto: true, running: false, hover: null,
    sprites: new Map(), cb: {}, w: 0, h: 0, dpr: 1, intro: 0,
  };

  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let s = seed || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)) >>> 0) / 4294967296; }
  const gauss = (r) => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

  function fib(i, n) {
    const y = 1 - (i + 0.5) / n * 2, r = Math.sqrt(1 - y * y), th = Math.PI * (3 - Math.sqrt(5)) * i;
    return [Math.cos(th) * r, y * 0.85, Math.sin(th) * r];
  }

  function sprite(color, size) {
    const key = color + size;
    if (K.sprites.has(key)) return K.sprites.get(key);
    const c = document.createElement('canvas'); c.width = c.height = size * 2;
    const g = c.getContext('2d'), grd = g.createRadialGradient(size, size, 0, size, size, size);
    grd.addColorStop(0, '#fff'); grd.addColorStop(0.18, color); grd.addColorStop(0.45, color + '55'); grd.addColorStop(1, color + '00');
    g.fillStyle = grd; g.fillRect(0, 0, size * 2, size * 2);
    K.sprites.set(key, c);
    return c;
  }

  /** points: [{id, folder, color, t, chat, deg}], folders: [{id, name, color}] */
  function setData(points, folders, links) {
    const fi = new Map(folders.map((f, i) => [f.id, i]));
    const dirs = folders.map((f, i) => norm(fib(i, Math.max(folders.length, 2))));
    const sizes = new Map(); points.forEach(p => sizes.set(p.folder, (sizes.get(p.folder) || 0) + 1));
    const old = new Map(K.pts.map(p => [p.id, p]));
    K.pts = points.map(p => {
      const r = rng(hash(p.id));
      let pos;
      const i = fi.get(p.folder);
      if (p.chat) {
        const base = i != null ? Math.atan2(dirs[i][2], dirs[i][0]) : r() * Math.PI * 2;
        const a = base + gauss(r) * 0.35, rad = 1.32 + r() * 0.22 + p.t * 0.08;
        const tilt = 0.38;
        const x = Math.cos(a) * rad, z = Math.sin(a) * rad, y = gauss(r) * 0.025;
        pos = [x, y * Math.cos(tilt) - z * Math.sin(tilt) * 0.25, z];
      } else {
        const rad = 0.28 + 0.7 * Math.pow(p.t, 0.8);
        let d;
        if (i == null) d = norm([gauss(r), gauss(r), gauss(r)]);
        else {
          const spread = 0.26 + Math.min(0.3, Math.sqrt(sizes.get(p.folder) || 1) * 0.02);
          d = norm([dirs[i][0] + gauss(r) * spread, dirs[i][1] + gauss(r) * spread, dirs[i][2] + gauss(r) * spread]);
        }
        pos = [d[0] * rad, d[1] * rad, d[2] * rad];
      }
      const prev = old.get(p.id);
      return { ...p, x: pos[0], y: pos[1], z: pos[2], from: prev ? [prev.x, prev.y, prev.z] : [pos[0] * 0.05, pos[1] * 0.05, pos[2] * 0.05], born: prev ? 1 : 0 };
    });
    const byId = new Map(K.pts.map(p => [p.id, p]));
    K.links = (links || []).map(([a, b]) => [byId.get(a), byId.get(b)]).filter(l => l[0] && l[1]);
    K.labels = folders.map((f, i) => ({ name: f.name, color: f.color, d: dirs[i], n: sizes.get(f.id) || 0 })).filter(l => l.n);
    K.intro = 0;
  }

  function resize() {
    const r = K.cv.getBoundingClientRect();
    K.dpr = window.devicePixelRatio || 1;
    K.w = r.width; K.h = r.height;
    K.cv.width = Math.max(1, r.width * K.dpr); K.cv.height = Math.max(1, r.height * K.dpr);
  }

  function project(x, y, z) {
    const cy = Math.cos(K.yaw), sy = Math.sin(K.yaw), cp = Math.cos(K.pitch), sp = Math.sin(K.pitch);
    const x1 = x * cy - z * sy, z1 = x * sy + z * cy;
    const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
    const f = 3.4 / (3.4 + z2), s = Math.min(K.w, K.h) * 0.3 * K.zoom * f;
    return { sx: K.w / 2 + x1 * s, sy: K.h / 2 - y2 * s, depth: z2, f };
  }

  function frame() {
    if (!K.running) return;
    if (K.auto && !K.drag) K.yaw += 0.0016;
    K.intro = Math.min(1, K.intro + 0.012);
    draw();
    requestAnimationFrame(frame);
  }

  function draw() {
    const { ctx, dpr } = K;
    const css = getComputedStyle(document.documentElement);
    const gold = css.getPropertyValue('--gold').trim() || '#d4af37';
    const silver = css.getPropertyValue('--silver').trim() || '#c0c6cc';
    const light = document.documentElement.dataset.theme === 'light';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, K.w, K.h);

    // Schichtlinien
    ctx.lineWidth = 0.6;
    for (const rad of [0.45, 0.7, 0.98]) {
      ctx.beginPath();
      for (let a = 0; a <= 64; a++) {
        const t = a / 64 * Math.PI * 2, p = project(Math.cos(t) * rad, 0, Math.sin(t) * rad);
        a ? ctx.lineTo(p.sx, p.sy) : ctx.moveTo(p.sx, p.sy);
      }
      ctx.strokeStyle = gold; ctx.globalAlpha = 0.12; ctx.stroke();
    }
    ctx.globalAlpha = 1;

    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const k = ease(K.intro);
    const proj = K.pts.map(p => {
      const bk = p.born ? 1 : k;
      const x = p.from[0] + (p.x - p.from[0]) * bk, y = p.from[1] + (p.y - p.from[1]) * bk, z = p.from[2] + (p.z - p.from[2]) * bk;
      return { p, ...project(x, y, z) };
    });
    const pmap = new Map(proj.map(q => [q.p.id, q]));

    // Verbindungen
    ctx.lineWidth = 0.5;
    ctx.strokeStyle = gold;
    for (const [a, b] of K.links) {
      const litA = !K.lit || K.lit.has(a.id), litB = !K.lit || K.lit.has(b.id);
      if (!(litA && litB)) continue;
      const pa = pmap.get(a.id), pb = pmap.get(b.id);
      ctx.globalAlpha = (K.lit ? 0.35 : 0.1) * Math.min(pa.f, pb.f);
      ctx.beginPath(); ctx.moveTo(pa.sx, pa.sy); ctx.lineTo(pb.sx, pb.sy); ctx.stroke();
    }

    proj.sort((a, b) => b.depth - a.depth);
    for (const q of proj) {
      const lit = !K.lit || K.lit.has(q.p.id);
      const base = (q.p.chat ? 1.6 : 2.2 + Math.sqrt(q.p.deg || 0) * 0.9) * q.f * Math.sqrt(K.zoom);
      const size = Math.max(1.2, lit && K.lit ? base * 1.5 : base);
      ctx.globalAlpha = lit ? (0.55 + 0.45 * q.f) : 0.07;
      const sp = sprite(q.p.color, 16);
      const s = size * 4;
      ctx.drawImage(sp, q.sx - s / 2, q.sy - s / 2, s, s);
      if (K.hover === q.p.id) {
        ctx.globalAlpha = 1; ctx.strokeStyle = light ? '#000' : '#fff'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(q.sx, q.sy, size + 4, 0, Math.PI * 2); ctx.stroke();
      }
    }
    K.proj = proj;

    // Ordnernamen
    ctx.globalAlpha = 1;
    ctx.font = '500 11px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const l of K.labels) {
      const p = project(l.d[0] * 1.12, l.d[1] * 1.12, l.d[2] * 1.12);
      if (p.depth > 0.5) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, (0.5 - p.depth))) * k;
      ctx.fillStyle = silver;
      ctx.fillText(l.name.toUpperCase(), p.sx, p.sy);
    }
    ctx.globalAlpha = 1;
  }

  function pick(mx, my) {
    if (!K.proj) return null;
    let best = null, bd = 12 * 12;
    for (const q of K.proj) {
      if (K.lit && !K.lit.has(q.p.id)) continue;
      const d = (q.sx - mx) ** 2 + (q.sy - my) ** 2;
      if (d < bd) { bd = d; best = q.p; }
    }
    return best;
  }

  function init(canvas, cb) {
    K.cv = canvas; K.ctx = canvas.getContext('2d'); K.cb = cb;
    new ResizeObserver(resize).observe(canvas);
    resize();
    let down = null, moved = false;
    canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, yaw: K.yaw, pitch: K.pitch }; moved = false; K.drag = true; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => {
      const r = canvas.getBoundingClientRect();
      if (down) {
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
        K.yaw = down.yaw + dx * 0.006;
        K.pitch = Math.max(-1.3, Math.min(1.3, down.pitch + dy * 0.006));
      } else {
        const p = pick(e.clientX - r.left, e.clientY - r.top);
        K.hover = p ? p.id : null;
        canvas.style.cursor = p ? 'pointer' : 'grab';
        K.cb.onHover && K.cb.onHover(p, e.clientX - r.left, e.clientY - r.top);
      }
    });
    canvas.addEventListener('pointerup', e => {
      const r = canvas.getBoundingClientRect();
      if (!moved) { const p = pick(e.clientX - r.left, e.clientY - r.top); if (p && K.cb.onPick) K.cb.onPick(p); }
      down = null; K.drag = false;
    });
    canvas.addEventListener('pointerleave', () => { K.hover = null; K.cb.onHover && K.cb.onHover(null); });
    canvas.addEventListener('wheel', e => { e.preventDefault(); K.zoom = Math.max(0.4, Math.min(4, K.zoom * Math.exp(-e.deltaY * 0.0012))); }, { passive: false });
  }

  S.Kern = {
    init, setData,
    setLit: (set) => { K.lit = set; },
    start: () => { if (!K.running) { K.running = true; resize(); requestAnimationFrame(frame); } },
    stop: () => { K.running = false; },
    toggleAuto: () => (K.auto = !K.auto),
    reset: () => { K.zoom = 1; K.pitch = -0.32; },
  };
})();
