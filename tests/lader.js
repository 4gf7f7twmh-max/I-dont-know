/* Lädt Daten und Rechenkern der App ohne Browser, in derselben Reihenfolge wie index.html. */
const fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..');
const lies = f => fs.readFileSync(path.join(root, f), 'utf8'), lade = f => vm.runInThisContext(lies(f), { filename: f });
global.window = global; global.matchMedia = () => ({ matches: false, addEventListener() {} }); global.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} }; global.addEventListener = () => {};
global.document = {
  querySelector() { return null; }, querySelectorAll() { return []; }, addEventListener() {}, createElement() { return { remove() {} }; }, documentElement: { classList: { add() {}, remove() {}, toggle() {} } },
  head: { appendChild(s) { try { lade(s.src.replace(/\?.*/, '')); setImmediate(s.onload); } catch (e) { console.error(e); setImmediate(s.onerror); } } }
};
const dateien = [...lies('index.html').matchAll(/<script defer src="([^"?]+)/g)].map(m => m[1]);
dateien.filter(f => !/^js\/(sync|start|rezept|kochen|einkauf|meine|plan|welt|app)\.js/.test(f)).forEach(lade);

let n = 0, fehler = 0;
const gleich = (ist, soll, was) => { n++; const a = JSON.stringify(ist), b = JSON.stringify(soll); if (a !== b) { fehler++; console.log('  FEHLER ' + was + '\n    ist  ' + a + '\n    soll ' + b); } };
const ja = (bed, was) => { n++; if (!bed) { fehler++; console.log('  FEHLER ' + was); } };
/* prüft eine ganze Liste und zeigt höchstens fünf Verstöße */
const keine = (L, was) => { n++; if (L.length) { fehler++; console.log('  FEHLER ' + L.length + ' × ' + was + '\n    ' + L.slice(0, +process.env.ZEIGE || 5).map(x => typeof x === 'string' ? x : JSON.stringify(x)).join('\n    ')); } };
const ende = name => { console.log((fehler ? fehler + ' von ' + n + ' Prüfungen fehlgeschlagen' : n + ' Prüfungen in Ordnung') + ': ' + name); if (fehler) process.exitCode = 1; };
module.exports = { root, lies, lade, dateien, gleich, ja, keine, ende };
