/* Suche, Filter, Vorschläge, ähnliche Gerichte und Resteküche */
const { gleich, ja, keine, ende } = require('./lader.js'), D = window.DATEN;
(async () => {
  let t = Date.now(); await D.loadIndex(); await D.loadZutaten(); const L = D.alle();
  ja(Date.now() - t < 1500, 'Verzeichnis und Zutaten in unter 1,5 Sekunden bereit'); ja(L.length > 4500, 'alle Rezepte da');
  const s = (q, f) => D.finden(Object.assign({ q }, f || {})), namen = L => L.slice(0, 10).map(r => r.n).join(' | ');
  const erste = (q, rx, f) => { const L = s(q, f); ja(L.length && rx.test(L.slice(0, 3).map(r => r.n).join(' | ')), '„' + q + '“ soll oben ' + rx + ' zeigen, zeigt aber: ' + namen(L)); };
  erste('Carbonara', /Carbonara/); erste('Lachs', /Lachs/); erste('Käsekuchen', /Käsekuchen/); erste('kasekuchen', /Käsekuchen/i); erste('Hähnchen Curry', /Curry/); erste('Kürbis', /Kürbis/); erste('Döner', /Döner/); erste('Pfannkuchen', /Pfannkuchen|Pancakes/); erste('tiramisu', /Tiramisu/); erste('Pancakes', /Pancakes/);
  keine(s('Lauch').slice(0, 30).filter(r => /knoblauch/i.test(r.n)).map(r => r.n), '„Lauch“ findet Knoblauch');
  keine(s('Eis').slice(0, 20).filter(r => /reis|speise/i.test(r.n) && !/eis\b/i.test(r.n)).map(r => r.n), '„Eis“ findet Reis');
  keine(s('Kuchen ohne Ei').slice(0, 40).filter(r => (r.ing || []).some(x => /\bEier?\b/.test(x))).map(r => r.n), 'Gericht mit Ei trotz „ohne Ei“');
  keine(s('Eintopf ohne Schweinefleisch').filter(r => /\b(Speck|Schinken|Bacon)\b/.test((r.ing || []).join(' '))).map(r => r.n), 'Speck trotz „ohne Schweinefleisch“');
  ja(s('Curry ohne Milch').some(r => /Kokosmilch/.test((r.ing || []).join(' '))), 'Kokosmilch zählt nicht als Milch');
  keine(s('vegan Suppe').slice(0, 60).filter(r => r.v !== 2).map(r => r.n), 'nicht vegan trotz „vegan“');
  keine(s('', { time: 30 }).filter(r => r.min > 30).map(r => r.n), 'länger als 30 Minuten'); keine(s('', { cat: 'suppen' }).filter(r => r.c !== 'suppen').map(r => r.n), 'falsche Kategorie');
  keine(s('', { price: 8 }).filter(r => !r.price || (r.price[0] + r.price[1]) * 2 > 8).map(r => r.n), 'teurer als 8 €');
  ja(s('xqzv').length === 0, 'Unsinn findet nichts');
  Object.entries({ Spagetti: /spag/i, Brokoli: /brokkoli/i, Zuchini: /zucchini/i, Lasange: /lasagne/i, Kartofel: /kartoffel/i, Gulash: /gulasch/i, Tiramissu: /tiramisu/i }).forEach(([q, rx]) => ja(rx.test((D.meintest(q) || {}).wort || ''), 'Vorschlag für ' + q + ': ' + JSON.stringify(D.meintest(q))));
  gleich(D.meintest('xqzv'), null, 'kein Vorschlag für Unsinn');
  for (let m = 0; m < 12; m++) { const S = D.saison(m); ja(L.filter(r => S.passt(r)).length >= 60, 'genug Rezepte der Saison im ' + S.name); }
  [['carbonara', /spaghetti|pasta|nudel|penne/i], ['tiramisu', /tiramisu|creme|dessert|kuchen/i], ['ramen', /ramen|nudel|suppe/i]].forEach(([id, rx]) => { const A = D.aehnlich(D.byId(id), 6); ja(A.length === 6 && !A.some(r => r.id === id) && rx.test(namen(A)), 'ähnliche Gerichte zu ' + id + ': ' + namen(A)); });
  [['Eier', 'Kartoffeln'], ['Hackfleisch', 'Reis', 'Paprika'], ['Bananen']].forEach(v => { const A = D.reste(v, {}); ja(A.length >= 10 && A[0].da === v.length, 'Resteküche ' + v.join(', ') + ': ' + A.slice(0, 5).map(x => x.r.n + ' (' + x.da + ')').join(' | ')); });
  keine(D.reste(['Bananen'], {}).slice(0, 8).filter(x => /kochbanane/i.test(x.r.n)).map(x => x.r.n), 'Kochbananen für „Bananen“');
  ja(D.tagesrezept() && D.tagesrezept().n, 'Rezept des Tages'); ja(D.landListe().length > 60, 'Länderliste');
  t = Date.now(); ['Hähnchen', 'schnelle Suppe', 'Reis mit Bohnen', 'italienisch', 'Kuchen ohne Ei'].forEach(q => s(q)); ja(Date.now() - t < 900, 'fünf Suchen in ' + (Date.now() - t) + ' ms');
  ende('Suche');
})();
