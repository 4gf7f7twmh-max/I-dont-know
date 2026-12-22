/* Rezepte, Fotos, Preise und Internet-Pakete auf Vollständigkeit prüfen */
const fs = require('fs'), path = require('path'), { root, lade, gleich, ja, keine, ende } = require('./lader.js');
const text = r => [r.n, r.desc].concat(r.ing, r.tips || [], ...[r.prep, r.post].concat(Object.values(r.m).map(m => m.s)).map(L => (L || []).map(s => s[1])));

/* ---------- eigene Rezepte ---------- */
const R = RECIPES, doppelt = L => L.filter((x, i) => L.indexOf(x) !== i);
ja(R.length >= 193, 'mindestens 193 eigene Rezepte'); keine(doppelt(R.map(r => r.id)), 'doppelte ID'); keine(doppelt(R.map(r => r.n)), 'doppelter Name');
keine(R.filter(r => !r.n || !r.desc || !CATS[r.c] || !(r.p > 0) || !r.ing.length || ![1, 2, 3].includes(r.d) || ![0, 1, 2].includes(r.v || 0)).map(r => r.id), 'Pflichtfeld fehlt');
keine(R.flatMap(r => Object.entries(r.m).filter(([d, m]) => !DEVICES[d] || !(m.t > 0) || !m.s || !m.s.length).map(([d]) => r.id + '/' + d)), 'Gerät ohne Zeit oder Schritte');
keine(R.flatMap(r => [r.prep, r.post].concat(Object.values(r.m).map(m => m.s)).flat().filter(s => s && (!ACTIONS[s[0]] || !s[1])).map(s => r.id + ': ' + s[0])), 'Schritt ohne gültige Technik oder Text');
keine(R.filter(r => r.c === 'sterne' && !/^st-(kalbsjus|beurre-blanc|hollandaise)$/.test(r.id) && !(r.plate && r.plate.els && r.plate.els.length)).map(r => r.id), 'Anrichteplan fehlt');
keine(R.filter(r => !KA_IMG[r.id] || KA_IMG[r.id].length !== 5).map(r => r.id), 'Foto fehlt');
keine(R.filter(r => { const p = KA_PREIS[r.id]; return !p || !(p[0] > 0) || p[1] < p[0] || p[1] > 60; }).map(r => r.id + ' ' + KA_PREIS[r.id]), 'Preis fehlt oder ist unplausibel');

/* ---------- Rezepte aus dem Internet ---------- */
const W = []; global.KA_WEB_CHUNK = (n, L) => L.forEach(x => W.push(Object.assign(x, { paket: n })));
const pakete = fs.readdirSync(path.join(root, 'data/web')).filter(f => /^chunk-\d+\.js$/.test(f)); pakete.forEach(f => lade('data/web/' + f)); lade('data/web/index.js'); lade('data/web/suche.js');
const I = KA_WEB_INDEX, idx = Object.fromEntries(I.map(x => [x[0], x]));
gleich([W.length, new Set(W.map(x => x.i)).size], [I.length, I.length], 'jedes Rezept steht genau einmal im Verzeichnis und in den Paketen');
keine(W.filter(x => !idx[x.i] || idx[x.i][7] !== x.paket || idx[x.i][1] !== x.n).map(x => x.i), 'Paket und Verzeichnis passen nicht zusammen');
keine(W.filter(x => !x.g.length || !x.s.length || !CATS[x.c] || !(x.t > 0) || !/^https:\/\/(de|en)\.wikibooks\.org\//.test(x.u)).map(x => x.i), 'Pflichtfeld fehlt');
keine(I.filter(x => !x[12] || !(x[12][0] >= 0) || x[12][1] < x[12][0]).map(x => x[0]), 'Preis fehlt');
keine(W.filter(x => x.im && x.im.length !== 5).map(x => x.i), 'Fotoangabe unvollständig');
gleich(KA_SUCHE.r.split(' ').length, I.length, 'Suchverzeichnis hat einen Eintrag je Rezept');
const wn = KA_SUCHE.w.split(' ').length; keine(KA_SUCHE.r.split(/[ .!]/).filter(x => x && !(parseInt(x, 36) < wn)), 'Suchverzeichnis verweist auf ein unbekanntes Wort');
const weg = (fs.readFileSync(path.join(root, 'tools/refresh_wikibooks.py'), 'utf8').match(/^RAUS = \{[^}]*\}/m) || [''])[0].match(/wb-(?:de|en)-\d+/g) || [];
ja(weg.length > 0, 'Liste der ausgeblendeten Rezepte gelesen'); keine(weg.filter(id => idx[id]), 'ausgeblendetes Rezept taucht wieder auf');

/* ---------- alles auf Deutsch ---------- */
const EN = new Set('the and with into until about over from for that this then add stir cook heat bake place remove serve mix pour cover drain cut slice chop minutes hours cup cups tablespoon tablespoons teaspoon teaspoons pound pounds ounce ounces large small medium fresh ground water flour sugar beef pork onion garlic pepper salt which when your you are not can will should'.split(' '));
const englisch = t => { const L = String(t).toLowerCase().match(/[a-zäöüß]+/g) || [], n = L.filter(w => EN.has(w)).length; return n >= 2 && n / L.length > .15; };
keine(R.flatMap(r => text(r).filter(englisch).map(t => r.id + ': ' + t)), 'englischer Text in eigenen Rezepten');
keine(W.flatMap(x => [x.n, x.desc].concat(x.g, x.s, x.x || []).filter(t => t && englisch(t)).map(t => x.i + ': ' + t.slice(0, 120))), 'englischer Text in Internet-Rezepten');
keine(W.flatMap(x => x.g.filter(t => /^(Zutat|Schritt) \d+:/.test(t) || !t.trim() || /\{\{|\]\]|<\/?[a-z]/.test(t)).map(t => x.i + ': ' + t)), 'Reste der Quelle in Zutaten');
keine(W.flatMap(x => x.s.filter(t => !t.trim() || /\{\{|\]\]|<\/?[a-z]+>/.test(t)).map(t => x.i + ': ' + t.slice(0, 120))), 'Reste der Quelle in Schritten');
ende('Daten (' + R.length + ' eigene, ' + W.length + ' aus dem Internet, ' + I.filter(x => x[8]).length + ' davon mit Foto)');
