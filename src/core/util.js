// Kleine Helfer: Mathematik, Zufall, Kurven, DOM.
export const PI = Math.PI, TAU = Math.PI * 2, DEG = Math.PI / 180;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, x) => clamp((x - a) / (b - a));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrapPi = (a) => { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; };
export const angleLerp = (a, b, t) => a + wrapPi(b - a) * t;
export const angleDamp = (a, b, k, dt) => a + wrapPi(b - a) * (1 - Math.exp(-k * dt));
export const dist2 = (ax, az, bx, bz) => { const x = ax - bx, z = az - bz; return x * x + z * z; };
export const sign = (x) => (x < 0 ? -1 : 1);

// Wiederholbarer Zufall (mulberry32). Levels und Texturen sehen so auf jedem Rechner gleich aus.
export function makeRng(seed = 1) {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (lo, hi) => lo + (hi - lo) * r();
  r.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * r());
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.chance = (p) => r() < p;
  r.sign = () => (r() < 0.5 ? -1 : 1);
  return r;
}
export const rnd = makeRng((Date.now() ^ (Math.random() * 1e9)) >>> 0);
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export function shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// Zieht aus einer Liste, ohne sich zu wiederholen, bis alles einmal dran war.
export class Bag {
  constructor(items) { this.items = items; this.pool = []; this.last = null; }
  next() {
    if (!this.pool.length) { this.pool = shuffle(this.items); if (this.pool.length > 1 && this.pool[this.pool.length - 1] === this.last) this.pool.unshift(this.pool.pop()); }
    return (this.last = this.pool.pop());
  }
}

export const ease = {
  in: (t) => t * t, out: (t) => 1 - (1 - t) * (1 - t), inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)),
  outBack: (t) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  outElastic: (t) => (t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1),
  outBounce: (t) => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; },
};

// Geldbeträge in D-Mark. Es ist 1999.
const NF = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });
export const money = (n) => NF.format(Math.round(n)) + ' DM';
export const num = (n) => NF.format(Math.round(n));

// DOM-Kurzform: el('div.klasse#id', {onclick}, kinder...)
export function el(sel, props, ...kids) {
  const m = sel.match(/^([a-z0-9-]+)?((?:[.#][\w-]+)*)$/i);
  const e = document.createElement((m && m[1]) || 'div');
  if (m && m[2]) for (const p of m[2].match(/[.#][\w-]+/g)) p[0] === '.' ? e.classList.add(p.slice(1)) : (e.id = p.slice(1));
  if (props && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) { kids.unshift(props); props = null; }
  if (props) for (const k in props) {
    const v = props[k];
    if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k === 'data') Object.assign(e.dataset, v);
    else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v);
  }
  const add = (c) => { if (c == null || c === false) return; if (Array.isArray(c)) c.forEach(add); else e.append(c instanceof Node ? c : document.createTextNode(String(c))); };
  kids.forEach(add);
  return e;
}
export const $ = (s, r = document) => r.querySelector(s);

// Rauschen für Texturen und Bewegung.
export function makeNoise(seed = 7) {
  const r = makeRng(seed), p = new Uint8Array(512), g = new Float32Array(256);
  for (let i = 0; i < 256; i++) { p[i] = i; g[i] = r() * 2 - 1; }
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
  for (let i = 0; i < 256; i++) p[256 + i] = p[i];
  const f = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const n2 = (x, y, px = 256, py = 256) => {
    let xi = Math.floor(x), yi = Math.floor(y); const xf = x - xi, yf = y - yi;
    const x0 = ((xi % px) + px) % px & 255, x1 = (((xi + 1) % px) + px) % px & 255, y0 = ((yi % py) + py) % py & 255, y1 = (((yi + 1) % py) + py) % py & 255;
    const u = f(xf), v = f(yf);
    return lerp(lerp(g[p[p[x0] + y0]], g[p[p[x1] + y0]], u), lerp(g[p[p[x0] + y1]], g[p[p[x1] + y1]], u), v);
  };
  const fbm = (x, y, oct = 4, px = 256, py = 256) => { let a = 0.5, s = 0, q = 1; for (let i = 0; i < oct; i++) { s += a * n2(x * q, y * q, px * q, py * q); a *= 0.5; q *= 2; } return s; };
  return { n2, fbm };
}
export const noise = makeNoise(1999);
