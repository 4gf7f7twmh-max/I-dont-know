/* Stände in index.html und sw.js aktuell, alle Dateien vorhanden, Skripte für ältere iPhones geeignet, jede Schaltfläche hat ihre Funktion */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), { root, lies, gleich, ja, keine, ende } = require('./lader.js');
let ok = true, aus = ''; try { aus = execFileSync(process.execPath, [path.join(root, 'tools/release.js'), '--pruefen'], { encoding: 'utf8' }); } catch (e) { ok = false; aus = e.stdout; } ja(ok, aus.trim());

const html = lies('index.html'), js = fs.readdirSync(path.join(root, 'js')).filter(f => /\.js$/.test(f)).map(f => 'js/' + f), code = Object.fromEntries(js.concat('sw.js').map(f => [f, lies(f)]));
const da = f => fs.existsSync(path.join(root, f.replace(/[?#].*/, '')));
keine([...html.matchAll(/(?:src|href)="(?!https?:|#|data:)([^"]+)"/g)].map(m => m[1]).filter(f => !da(f)), 'Datei aus index.html fehlt');
keine(js.filter(f => f !== 'js/prices.js' && !html.includes(f + '?v=')), 'Skript steht nicht in index.html');
keine(fs.readdirSync(path.join(root, 'css')).flatMap(f => [...lies('css/' + f).matchAll(/url\('?\.\.\/([^')]+)/g)].map(m => m[1])).filter(f => !da(f)), 'Schrift oder Bild aus dem Stil fehlt');
keine(JSON.parse(lies('manifest.webmanifest')).icons.map(i => i.src).concat('vorschau.jpg').filter(f => !da(f)), 'Symbol fehlt');

/* Safari ab Version 14.1: keine Rückwärtssuche in Mustern, keine neueren Funktionen */
[[/\(\?<[=!]/, 'Rückwärtssuche im Muster (Safari vor 16.4 bricht ab)'], [/\.at\(|structuredClone\(|Object\.hasOwn\(|\.findLast(?:Index)?\(|\.toSorted\(|\.toReversed\(|\.replaceAll\(|Array\.fromAsync/, 'Funktion fehlt in älterem Safari'], [/\bstatic\s*\{|\bimport\(/, 'zu neue Schreibweise']].forEach(([rx, was]) => keine(js.filter(f => rx.test(code[f])).map(f => f + ': ' + code[f].match(rx)[0]), was));

/* Eine Kennung, die wie eine Seite heißt, lässt den Browser beim Wechsel dorthin springen */
const alles = html + js.map(f => code[f]).join('\n'), seiten = [...new Set([...alles.matchAll(/KA\.view\.(\w+)\s*=/g)].map(m => m[1]))], kennungen = [...alles.matchAll(/\bid="([\w-]+)"/g)].map(m => m[1]);
ja(seiten.length >= 8, 'Seiten gefunden: ' + seiten.join(', ')); keine(kennungen.filter(k => seiten.includes(k)), 'Kennung heißt wie eine Seite');
const hat = (art, name) => new RegExp('KA\\.' + art + '\\.' + name + '\\s*=|' + art + '\\s*[:=][^;]*\\b' + name + '\\s*:').test(alles);
[['act', /data-act="(\w+)"/g], ['change', /data-change="(\w+)"/g], ['submit', /data-form="(\w+)"/g]].forEach(([art, rx]) => keine([...new Set([...alles.matchAll(rx)].map(m => m[1]))].filter(n => !hat(art, n)), art + ' ohne Funktion'));
/* geteilte Links */
const r = fs.readdirSync(path.join(root, 'r')), s = lies('r/carbonara.html'); ja(r.length >= RECIPES.length + 4000, 'Seiten zum Teilen: ' + r.length); ja(/og:title" content="Spaghetti Carbonara"/.test(s) && /og:image" content="https:\/\//.test(s) && /location\.replace\("\.\.\/#r-carbonara"\)/.test(s), 'Seite zum Teilen hat Namen, Foto und Weiterleitung');
ende('Fassung und Dateien');
