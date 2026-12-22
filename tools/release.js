#!/usr/bin/env node
/* Vor jedem Hochladen laufen lassen: node tools/release.js
   1. trägt in index.html hinter jede Skript- und Stildatei den Dateistand ein (?v=…), dazu die Stände der nachgeladenen Dateien (KA_V)
      und die Fassung der App (KA_FASSUNG). So kann kein Handy alte und neue Dateien mischen.
   2. trägt Fassung und Dateiliste in sw.js ein, damit die App ohne Internet startet und nach einem Update nur Geändertes neu lädt.
   3. schreibt r/<id>.html: eine kleine Seite je Rezept, damit geteilte Links in WhatsApp und Co. Foto und Namen zeigen.
   node tools/release.js --pruefen   ändert nichts und endet mit Fehler, wenn etwas davon veraltet ist */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');
const root = path.join(__dirname, '..'), PRUEFEN = process.argv.includes('--pruefen'), ADRESSE = 'https://4gf7f7twmh-max.github.io/I-dont-know/';
const lies = f => fs.readFileSync(path.join(root, f), 'utf8'), stand = f => crypto.createHash('sha1').update(fs.readFileSync(path.join(root, f))).digest('hex').slice(0, 8);
let veraltet = [], geschrieben = 0;
function schreib(f, neu) {
  const p = path.join(root, f), alt = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
  if (alt === neu) return;
  if (PRUEFEN) { veraltet.push(f); return; }
  fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, neu); geschrieben++;
}

/* ---------- index.html ---------- */
let html = lies('index.html');
const dateien = [...html.matchAll(/(?:src|href)="((?:js|css|data)\/[^"?]+)(?:\?v=\w+)?"/g)].map(m => m[1]);
const nach = ['data/web/index.js', 'data/web/suche.js', 'js/prices.js', ...fs.readdirSync(path.join(root, 'data/web')).filter(f => /^chunk-\d+\.js$/.test(f)).sort().map(f => 'data/web/' + f)];
const V = Object.fromEntries([...new Set(dateien), ...nach].map(f => [f, stand(f)]));
html = html.replace(/((?:src|href)=")((?:js|css|data)\/[^"?]+)(?:\?v=\w+)?"/g, (m, a, f) => a + f + '?v=' + V[f] + '"');
html = html.replace(/window\.KA_V = \{[^}]*\};/, () => 'window.KA_V = ' + JSON.stringify(Object.fromEntries(nach.map(f => [f, V[f]]))) + ';');
const rumpf = html.replace(/window\.KA_FASSUNG = '[^']*';/, "window.KA_FASSUNG = '';");
const FASSUNG = crypto.createHash('sha1').update(rumpf + lies('sw.js').replace(/\/\* >>> .*? <<< \*\//s, '')).digest('hex').slice(0, 8);
html = rumpf.replace("window.KA_FASSUNG = '';", () => "window.KA_FASSUNG = '" + FASSUNG + "';");
schreib('index.html', html);

/* ---------- sw.js ---------- */
/* config.js ändert man auch einmal von Hand auf GitHub, deshalb steht die Datei ohne Stand in der Liste */
const fest = ['config.js', 'fonts/manrope.woff2', 'fonts/big-shoulders.woff2', 'icon.svg', 'icon-180.png', 'icon-192.png', 'manifest.webmanifest'];
const kern = [...new Set(dateien)].map(f => f + '?v=' + V[f]).concat(fest);
schreib('sw.js', lies('sw.js').replace(/\/\* >>> .*? <<< \*\//s, () => '/* >>> eingetragen von tools/release.js */\nconst FASSUNG = ' + JSON.stringify(FASSUNG) + ';\nconst KERN = ' + JSON.stringify(kern, null, 1) + ';\nconst NACH = ' + JSON.stringify(nach.map(f => f + '?v=' + V[f]), null, 1) + ';\n/* <<< */'));

/* ---------- Seiten zum Teilen ---------- */
global.window = global; global.document = { addEventListener() {}, querySelector() { return null; }, documentElement: { classList: { add() {}, remove() {} } } }; global.matchMedia = () => ({ matches: false }); global.localStorage = { getItem() { return null; }, setItem() {} };
global.addEventListener = () => {};
const vm = require('vm'), lade = f => vm.runInThisContext(lies(f), { filename: f });
for (const f of new Set(dateien)) if (!/^(css\/|js\/(sync|start|rezept|kochen|einkauf|meine|plan|welt|app)\.js)/.test(f)) lade(f);
lade('data/web/index.js');
const esc = KA.esc, L = DATEN.alle(), da = new Set(L.map(r => r.id + '.html'));
for (const r of L) {
  const bild = r.im ? DATEN.photoUrl(r.im, 960) : ADRESSE + 'vorschau.jpg', text = [KA.zeitKurz(r.min), r.price ? KA.preis4(r.price) + ' für 4 Personen' : '', KA.kost(r), r.k].filter(Boolean).join(' · ');
  if (!/^https:/.test(bild)) throw new Error('Foto ohne Adresse: ' + r.id);
  schreib('r/' + r.id + '.html', '<!doctype html><html lang="de"><head><meta charset="utf-8"><title>' + esc(r.n) + ' · Kochatlas</title><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex">' +
    '<meta property="og:type" content="article"><meta property="og:site_name" content="Kochatlas"><meta property="og:title" content="' + esc(r.n) + '"><meta property="og:description" content="' + esc(text) + '"><meta property="og:image" content="' + esc(bild) + '"><meta name="twitter:card" content="summary_large_image">' +
    '<script>location.replace("../#r-' + r.id + '")</script></head><body><p><a href="../#r-' + r.id + '">' + esc(r.n) + ' in Kochatlas öffnen</a></p></body></html>\n');
}
/* Seiten von Rezepten, die es nicht mehr gibt */
const zuviel = fs.existsSync(path.join(root, 'r')) ? fs.readdirSync(path.join(root, 'r')).filter(f => !da.has(f)) : [];
if (zuviel.length) { if (PRUEFEN) veraltet.push(...zuviel.map(f => 'r/' + f)); else console.log('Nicht mehr gebrauchte Seiten in r/, bitte von Hand entfernen: ' + zuviel.join(', ')); }

/* ---------- Bericht ---------- */
const kb = L => Math.round(L.reduce((s, f) => s + zlib.gzipSync(fs.readFileSync(path.join(root, f))).length, 0) / 1024);
if (PRUEFEN) { if (veraltet.length) { console.log('Veraltet, bitte node tools/release.js laufen lassen: ' + veraltet.slice(0, 8).join(', ') + (veraltet.length > 8 ? ' und ' + (veraltet.length - 8) + ' weitere' : '')); process.exit(1); } console.log('Fassung ' + FASSUNG + ' ist auf dem Stand der Dateien'); }
else console.log('Fassung ' + FASSUNG + ' · ' + geschrieben + ' Dateien geschrieben · erster Start lädt ' + kb(['index.html', ...new Set(dateien)]) + ' KB (gepackt) und Schriften, danach das Verzeichnis mit ' + kb(['data/web/index.js']) + ' KB');
