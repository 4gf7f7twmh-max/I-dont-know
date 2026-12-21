(function (HZ) {
'use strict';

// QR-Code für den Einladungslink: Byte-Modus, Fehlerkorrektur M, Version 1 bis 15.
const ECW = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24];
const BLK = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10];
const TOTAL = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346, 404, 466, 532, 581, 655];
const ALIGN = [0, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58], [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70]];
const EXP = [], LOG = [];
for (let k = 0, x = 1; k < 255; k++) { EXP[k] = x; LOG[x] = k; x <<= 1; if (x > 255) x ^= 0x11d; }
const mul = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);

function ecc(data, n) {
  let g = [1];
  for (let k = 0; k < n; k++) { const h = new Array(g.length + 1).fill(0); g.forEach((c, i) => { h[i] ^= c; h[i + 1] ^= mul(c, EXP[k]); }); g = h; }
  const r = data.concat(new Array(n).fill(0));
  for (let k = 0; k < data.length; k++) { const f = r[k]; if (f) for (let i = 0; i < g.length; i++) r[k + i] ^= mul(g[i], f); }
  return r.slice(data.length);
}
HZ.qr = function (text) {
  const bytes = [...new TextEncoder().encode(text)];
  let v = 1;
  const cap = (x) => TOTAL[x] - ECW[x] * BLK[x];
  while (v < 16 && cap(v) < bytes.length + (v > 9 ? 3 : 2)) v++;
  if (v > 15) return null;
  let bits = '0100' + bytes.length.toString(2).padStart(v > 9 ? 16 : 8, '0') + bytes.map(b => b.toString(2).padStart(8, '0')).join('');
  const D = cap(v);
  bits += '0'.repeat(Math.min(4, D * 8 - bits.length));
  while (bits.length % 8) bits += '0';
  const d = bits.match(/.{8}/g).map(b => parseInt(b, 2));
  for (let k = 0; d.length < D; k++) d.push(k % 2 ? 17 : 236);
  // Blöcke verschränken
  const nb = BLK[v], short = Math.floor(D / nb), longs = D % nb, blocks = [];
  let p = 0;
  for (let k = 0; k < nb; k++) { const n = short + (k >= nb - longs ? 1 : 0), x = d.slice(p, p + n); p += n; blocks.push([x, ecc(x, ECW[v])]); }
  const all = [];
  for (let k = 0; k <= short; k++) for (const [x] of blocks) if (k < x.length) all.push(x[k]);
  for (let k = 0; k < ECW[v]; k++) for (const [, e] of blocks) all.push(e[k]);
  const n = 17 + v * 4, m = Array.from({ length: n }, () => new Array(n).fill(null)), fix = m.map(r => r.slice());
  const set = (y, x, on) => { if (y >= 0 && x >= 0 && y < n && x < n) { m[y][x] = on ? 1 : 0; fix[y][x] = 1; } };
  const finder = (y, x) => { for (let i = -1; i < 8; i++) for (let j = -1; j < 8; j++) { const a = Math.max(Math.abs(i - 3), Math.abs(j - 3)); set(y + i, x + j, a !== 2 && a < 4); } };
  finder(0, 0); finder(0, n - 7); finder(n - 7, 0);
  for (const a of ALIGN[v]) for (const b of ALIGN[v]) { if (fix[a][b]) continue; for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) set(a + i, b + j, Math.max(Math.abs(i), Math.abs(j)) !== 1); }
  for (let k = 8; k < n - 8; k++) { if (!fix[6][k]) set(6, k, k % 2 === 0); if (!fix[k][6]) set(k, 6, k % 2 === 0); }
  set(n - 8, 8, 1);
  const fmt = (mask) => { let x = mask << 10, g = 0x537; for (let k = 4; k >= 0; k--) if (x >> (k + 10) & 1) x ^= g << k; return ((mask << 10) | x) ^ 0x5412; };
  const put = (mask) => { const f = fmt(mask); for (let k = 0; k < 15; k++) { const b = f >> k & 1; if (k < 6) set(k, 8, b); else if (k < 8) set(k + 1, 8, b); else set(n - 15 + k, 8, b); if (k < 8) set(8, n - 1 - k, b); else if (k < 9) set(8, 7, b); else set(8, 14 - k, b); } };
  put(0);
  if (v > 6) { let x = v << 12; for (let k = 5; k >= 0; k--) if (x >> (k + 12) & 1) x ^= 0x1f25 << k; x |= v << 12; for (let k = 0; k < 18; k++) { const b = x >> k & 1; set(Math.floor(k / 3), n - 11 + k % 3, b); set(n - 11 + k % 3, Math.floor(k / 3), b); } }
  let q = 0;
  for (let x = n - 1, upw = true; x > 0; x -= 2) { if (x === 6) x--; for (let i = 0; i < n; i++) { const y = upw ? n - 1 - i : i; for (const c of [x, x - 1]) if (!fix[y][c]) { m[y][c] = q < all.length * 8 ? all[q >> 3] >> (7 - (q & 7)) & 1 : 0; q++; } } upw = !upw; }
  const MASK = [(y, x) => (y + x) % 2, (y) => y % 2, (y, x) => x % 3, (y, x) => (y + x) % 3, (y, x) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2, (y, x) => (y * x) % 2 + (y * x) % 3, (y, x) => ((y * x) % 2 + (y * x) % 3) % 2, (y, x) => ((y + x) % 2 + (y * x) % 3) % 2];
  let best = null, low = Infinity;
  for (let k = 0; k < 8; k++) {
    put(k);
    const c = m.map((r, y) => r.map((b, x) => (fix[y][x] ? m[y][x] : b ^ (MASK[k](y, x) === 0 ? 1 : 0))));
    let s = 0, dark = 0;
    for (const L of [c, c[0].map((_, x) => c.map(r => r[x]))]) for (const r of L) { let run = 1; for (let x = 1; x < n; x++) { if (r[x] === r[x - 1]) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else run = 1; } const t = r.join(''); for (const f of ['10111010000', '00001011101']) for (let i = t.indexOf(f); i >= 0; i = t.indexOf(f, i + 1)) s += 40; }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { dark += c[y][x]; if (y && x && c[y][x] === c[y - 1][x] && c[y][x] === c[y][x - 1] && c[y][x] === c[y - 1][x - 1]) s += 3; }
    s += Math.floor(Math.abs(dark / n / n - 0.5) * 20) * 10;
    if (s < low) { low = s; best = c; }
  }
  return best;
};
HZ.qrSvg = function (text) {
  const m = HZ.qr(text);
  if (!m) return '';
  const n = m.length;
  let d = '';
  m.forEach((r, y) => r.forEach((b, x) => { if (b) d += `M${x + 3} ${y + 3}h1v1h-1z`; }));
  return `<svg viewBox="0 0 ${n + 6} ${n + 6}" shape-rendering="crispEdges" role="img" aria-label="QR-Code mit dem Einladungslink"><rect width="${n + 6}" height="${n + 6}" fill="#fff"/><path d="${d}" fill="#191d2e"/></svg>`;
};
})(globalThis.HZ);
