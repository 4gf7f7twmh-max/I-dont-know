#!/usr/bin/env node
/* Letzter Schritt der Datenaufbereitung:
   1. data/web/suche.js: Zutatenverzeichnis der Internet-Rezepte für Suche und Resteküche. Ein Wort je Zutat („!“ trennt weitere
      Wörter der Zeile ab), Zahlen in Basis 36, Reihenfolge wie data/web/index.js. Die App lädt es erst, wenn jemand sucht.
   2. Güte 0–9 je Rezept in Spalte 14 des Index: genug Schritte, Zutaten mit Mengen, Portionen, Zeit, Beschreibung, eigenes Foto.
      Danach sortiert die App „Empfohlen“.
   3. data/preise.js: Preis je Portion der eigenen Rezepte (data/01 bis 16), damit das Handy beim Start nicht rechnen muss.
   Aufruf: node tools/build_search.js */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), web = path.join(root, 'data/web');
global.window = global;
for (const f of ['devices', 'icons', 'mengen', 'schritte', 'prices']) (0, eval)(fs.readFileSync(path.join(root, 'js', f + '.js'), 'utf8'));
const fold = SCHRITTE.fold;

const R = {};
for (const f of fs.readdirSync(web).filter(f => f.startsWith('chunk-')).sort()) {
  const s = fs.readFileSync(path.join(web, f), 'utf8');
  for (const r of JSON.parse(s.slice(s.indexOf('['), s.lastIndexOf(']') + 1))) R[r.i] = r;
}
const src = fs.readFileSync(path.join(web, 'index.js'), 'utf8'), a = src.indexOf('[', src.indexOf('KA_WEB_INDEX')), b = src.lastIndexOf(']');
const idx = JSON.parse(src.slice(a, b + 1));

const STOPP = new Set('und oder mit von de al in ohne a la zum zur nach stuck stucke gramm liter tasse tassen dose dosen glas packung packungen packchen scheibe scheiben bund menge masse art sorte wahl beutel groesse zutat zutaten rest reste saft schale abrieb teil teile halfte topping glasur kugel wurfel streifen ring blattchen boden form portion geschmack zehe zehen prise prisen zweig zweige haut bedarf garnieren braten frittieren bestreuen bestauben einfetten servieren handvoll becher stange stangen kopf spritzer loffel tropfen pck schuss spalten stucken flasche ringe minuten optional mischung belieben vortag bestreichen anrichten ausbacken kochen backen form arbeitsflache verzieren dekoration'.split(' '));
const words = s => fold(s).split(/[^a-z0-9]+/).filter(w => w.length > 1 && !/^\d+$/.test(w));
function zeile(l) {
  const p = MENGE.posten(l), W = words(p.key), haupt = W.filter(w => !STOPP.has(w)).pop();
  const nomen = (l.replace(/\([^)]*\)/g, ' ').replace(/\s(?:zum|zur|nach|für|als|am besten|ersatzweise)\s.*$/, '').match(/[A-ZÄÖÜ][A-Za-zÀ-ÿß-]+/g) || []).flatMap(words).filter(w => w.length > 2 && !STOPP.has(w));
  return [haupt, nomen];
}
const zahl = new Map(), Z = [];
for (const e of idx) {
  const r = R[e[0]], k = [], x = [];
  for (const l of r.g) {
    if (l[0] === '#') continue;
    const [h, n] = zeile(l);
    if (h && !k.includes(h)) k.push(h);
    for (const w of n) if (!k.includes(w) && !x.includes(w) && !k.some(y => y.startsWith(w.slice(0, -2)) && y.length <= w.length + 2)) x.push(w);
  }
  Z.push([k, x.filter(w => !k.includes(w))]);
  for (const w of k.concat(x)) zahl.set(w, (zahl.get(w) || 0) + 1);
  /* Güte */
  const s = r.s.filter(t => t[0] !== '#'), g = r.g.filter(t => t[0] !== '#'), mit = g.filter(t => /^(?:etwa |ca\. ?)?[\d½¼¾⅓⅔⅛]/.test(t)).length;
  let q = (s.length >= 3 || s.join(' ').length > 420 ? 2 : 0) + (g.length >= 4 ? 1 : 0) + (mit / g.length >= .6 ? 2 : 0) + (r.pe ? 0 : 1) + (r.te ? 0 : 1) + (r.desc ? 1 : 0) + (r.im && r.im[4] === 'r' ? 1 : 0);
  while (e.length < 13) e.push(0);
  e[13] = q;
}
const W = [...zahl.keys()].sort((x, y) => zahl.get(y) - zahl.get(x) || (x < y ? -1 : 1)), nr = new Map(W.map((w, i) => [w, i.toString(36)]));
const code = L => L.map(w => nr.get(w)).join('.');
const out = '/* Zutatenverzeichnis der Internet-Rezepte, erzeugt von tools/build_search.js */\nwindow.KA_SUCHE={w:"' + W.join(' ') + '",r:"' + Z.map(([k, x]) => code(k) + '!' + code(x)).join(' ') + '"};\n';
fs.writeFileSync(path.join(web, 'suche.js'), out);
fs.writeFileSync(path.join(web, 'index.js'), src.slice(0, a) + JSON.stringify(idx) + src.slice(b + 1));

for (const f of fs.readdirSync(path.join(root, 'data')).filter(f => /^\d+-.*\.js$/.test(f)).sort()) (0, eval)(fs.readFileSync(path.join(root, 'data', f), 'utf8'));
const P = {}; for (const r of RECIPES) P[r.id] = PRICE.estimate(r.ing, r.p) || 0;
fs.writeFileSync(path.join(root, 'data/preise.js'), '/* Preis je Portion [von, bis] in Euro für die eigenen Rezepte, erzeugt von tools/build_search.js aus js/prices.js */\nwindow.KA_PREIS=' + JSON.stringify(P) + ';\n');
const V = {}; idx.forEach(e => V[e[13]] = (V[e[13]] || 0) + 1);
console.log(W.length, 'Zutatenwörter,', Math.round(out.length / 1000), 'KB · Güte', JSON.stringify(V), '· eigene Preise', Object.keys(P).length);
if (process.argv.includes('--liste')) console.log(W.slice(0, 400).join(' '));
