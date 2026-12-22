#!/usr/bin/env node
/* Rechnet für alle Internet-Rezepte Portionen und Preise aus.
   1. Nennt die Quelle keine Portionszahl (Feld pe), wird sie aus der Zutatenmenge geschätzt. Maßstab ist die mittlere Menge pro Portion
      derselben Kategorie bei Rezepten mit bekannter Portionszahl. Fehlen zu viele Mengenangaben, bleibt es bei 4 (pe = 2).
   2. Preis pro Portion [von, bis] in Euro kommt als Spalte 13 in data/web/index.js, gleiche Rechnung wie in der App (js/prices.js).
   Aufruf: node tools/compute_prices.js [--liste] */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), web = path.join(root, 'data/web');
global.window = global;
(0, eval)(fs.readFileSync(path.join(root, 'js/prices.js'), 'utf8'));
const files = fs.readdirSync(web).filter(f => f.startsWith('chunk-')).sort().map(f => {
  const m = /^([\s\S]*?KA_WEB_CHUNK\(\s*\d+\s*,\s*)(\[[\s\S]*\])(\s*\)\s*;?\s*)$/.exec(fs.readFileSync(path.join(web, f), 'utf8'));
  return { f, pre: m[1], recs: JSON.parse(m[2]), post: m[3] };
});
const all = files.flatMap(x => x.recs), R = Object.fromEntries(all.map(r => [r.i, r]));

function mass(r) {
  let g = 0, mit = 0, n = 0;
  for (const x of r.g) {
    if (x[0] === '#') continue;
    n++;
    if (/^(?:etwa |ca\. ?)?[\d½¼¾⅓⅔⅛]/.test(x)) mit++; else if (/nach (?:geschmack|belieben|bedarf)|zum |optional|etwas|prise/i.test(x)) n--;
    let c = PRICE.calc(x)[1]; c = isFinite(c) ? Math.min(c, 5000) : 0;
    if (/^[^a-zäöü]*(?:l|ml|liter|el|tassen?)?\s*(?:\S+[ns] )?(?:koch|eis)?wasser\b/i.test(x) && r.c !== 'suppen' && r.c !== 'getraenke') c *= 0.4;   // Koch- und Teigwasser verdampft
    if (/zum (?:frittieren|ausbacken|braten|kochen)/i.test(x)) c = Math.min(c, 30);
    g += c;
  }
  return { g, ok: n >= 2 && mit / n >= 0.6 && g >= 120 };
}
const GRENZEN = { kuchen: [6, 20], brot: [4, 24], dessert: [2, 16], saucen: [4, 16], getraenke: [1, 12], fruehstueck: [1, 8], snacks: [2, 12] };
const by = {};
for (const r of all) { r._m = mass(r); if (!r.pe && r.p >= 2 && r._m.ok) (by[r.c] = by[r.c] || []).push(r._m.g / r.p); }
const med = {}; for (const c in by) { by[c].sort((a, b) => a - b); med[c] = by[c][by[c].length >> 1]; }
let est = 0, ohne = 0;
for (const r of all) {
  if (!r.pe && r._m.ok && r._m.g / r.p > (r.c === 'suppen' || r.c === 'getraenke' ? 1500 : 1100)) r.pe = 1;      // „1 Kuchen“, „1 Topf“: das sind keine Portionen
  if (r.pe) {
    const [lo, hi] = GRENZEN[r.c] || [2, 10];
    if (/gewürz|masala|mischung|\brub\b/i.test(r.n) && r.c === 'saucen') { r.p = 12; r.pe = 1; est++; }
    else if (r._m.ok) { let p = Math.max(lo, Math.min(hi, Math.round(r._m.g / med[r.c]))); if (p > 8) p = Math.round(p / 2) * 2; r.p = p; r.pe = 1; est++; }
    else { r.p = 4; r.pe = 2; ohne++; }
  }
  delete r._m;
}
for (const x of files) fs.writeFileSync(path.join(web, x.f), x.pre + JSON.stringify(x.recs) + x.post);

const src = fs.readFileSync(path.join(web, 'index.js'), 'utf8');
const a = src.indexOf('[', src.indexOf('KA_WEB_INDEX')), b = src.lastIndexOf(']');
const idx = JSON.parse(src.slice(a, b + 1));
let n = 0; const list = [];
for (const e of idx) {
  const r = R[e[0]], p = r ? PRICE.estimate(r.g, r.p || 4) : null;
  while (e.length < 12) e.push(0);
  e[12] = p || 0; if (p) { n++; list.push([p[0], e[1], r.p || 4, r.pe || '', e[0]]); }
}
fs.writeFileSync(path.join(web, 'index.js'), src.slice(0, a) + JSON.stringify(idx) + src.slice(b + 1));
console.log('Gramm je Portion:', Object.keys(med).map(c => c + ' ' + Math.round(med[c])).join(', '));
console.log('Portionen geschätzt:', est, 'ohne Mengenangaben:', ohne, '· Preise für', n, 'von', idx.length, 'Rezepten');
if (process.argv.includes('--liste')) { list.sort((x, y) => y[0] - x[0]); console.log(list.slice(0, 60).concat(list.slice(-25)).map(x => x.join(' | ')).join('\n')); }
