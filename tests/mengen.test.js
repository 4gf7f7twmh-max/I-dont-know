/* Portionen umrechnen, Einzahl und Mehrzahl, Einkaufsliste */
const { gleich, keine, ende } = require('./lader.js'), M = window.MENGE;
const z = (zeile, f) => { const x = M.split(zeile, f); return (x.q + ' ' + x.t).trim(); };

[ // Zeile, Faktor, Ergebnis
  ['400 g Spaghetti', 2, '800 g Spaghetti'], ['600 g Mehl', 2, '1,2 kg Mehl'], ['1,2 kg Kartoffeln', .5, '600 g Kartoffeln'], ['1 kg Hähnchen', 1.5, '1,5 kg Hähnchen'], ['250 ml Milch', 3, '750 ml Milch'], ['500 ml Brühe', 3, '1,5 l Brühe'],
  ['1 Zwiebel', 2, '2 Zwiebeln'], ['2 Zwiebeln', .5, '1 Zwiebel'], ['1 rote Zwiebel', 3, '3 rote Zwiebeln'], ['2 rote Paprika', .5, '1 rote Paprika'], ['1 Ei', 4, '4 Eier'], ['4 Eier', .25, '1 Ei'], ['3 Eier', .5, '1½ Eier'], ['1 großer Apfel', 2, '2 große Äpfel'],
  ['2 große Äpfel', .5, '1 großer Apfel'], ['1 Knoblauchzehe', 3, '3 Knoblauchzehen'], ['1 Dose Tomaten (400 g)', 2, '2 Dosen Tomaten (400 g)'], ['4 Koteletts (700 g)', .5, '2 Koteletts (350 g)'], ['1 EL Öl', 3, '3 EL Öl'], ['½ TL Salz', 2, '1 TL Salz'], ['1 TL Zimt', .5, '½ TL Zimt'],
  ['2–3 EL Zucker', 2, '4–6 EL Zucker'], ['1/2 Bund Petersilie', 2, '1 Bund Petersilie'], ['Salz', 3, 'Salz'], ['Pfeffer', .5, 'Pfeffer'], ['je 2 Scheiben Käse', 2, 'je 2 Scheiben Käse']
].forEach(([a, f, b]) => gleich(z(a, f), b, a + ' × ' + f));
gleich([.1, .25, .34, .5, .66, .75, 1, 1.5, 2.33, 4.4, 11.6].map(M.frac), ['⅛', '¼', '⅓', '½', '⅔', '¾', '1', '1½', '2⅓', '4½', '12'], 'Brüche');
gleich(['1', '1,5', '½', '1½', '1/2', '1.500'].map(M.num), [1, 1.5, .5, 1.5, .5, 1500], 'Zahlen lesen');

/* bei Faktor 1 bleibt jede Zeile, wie sie ist; andere Faktoren liefern nie kaputte Zahlen */
const alle = RECIPES.flatMap(r => r.ing.filter(x => x[0] !== '#'));
keine(alle.filter(x => z(x, 1) !== x.replace(/\s+/g, ' ')), 'Zeile ändert sich bei gleicher Portionszahl');
keine(alle.filter(x => [.25, .5, 2, 3].some(f => /NaN|undefined|Infinity|\d\.\d|^0(?![,.])/.test(z(x, f)))), 'kaputte Zahl nach dem Umrechnen');

const G = L => M.gruppen(L.map((t, i) => ({ id: i, t }))).map(g => (g.amount + ' ' + g.label).trim());
gleich(G(['2 Zwiebeln', '1 Zwiebel, fein gewürfelt', '1 rote Zwiebel']), ['3 Zwiebeln', '1 rote Zwiebel'], 'gleiche Zutaten zusammenfassen');
gleich(G(['400 g Mehl', '0,7 kg Mehl']), ['1,1 kg Mehl'], 'Gramm und Kilo addieren');
gleich(G(['1 Dose Kokosmilch', '2 Dosen Kokosmilch']), ['3 Dosen Kokosmilch'], 'Dosen addieren');

Object.entries({
  'Obst & Gemüse': ['2 Zwiebeln', '1 Bund Petersilie', '3 Möhren', 'Saft von 1 Zitrone', '200 g Champignons', '1 Knolle Fenchel', '2 Knoblauchzehen'], 'Fleisch & Wurst': ['500 g Hackfleisch', '4 Hähnchenschenkel', '150 g Speck', '2 Entenbrüste'], Fisch: ['400 g Lachsfilet', '200 g Garnelen'],
  'Kühlregal': ['250 ml Milch', '4 Eier', '200 g Butter', '100 g Parmesan', '1 Becher Sahne'], 'Vorrat & Backen': ['500 g Mehl', '400 g Spaghetti', '1 Dose Tomaten', '2 EL Olivenöl', '1 Päckchen Backpulver'], 'Gewürze & Soßen': ['1 TL Salz', 'Pfeffer', '2 EL Sojasauce', '1 TL Paprikapulver', '1 EL Nước mắm (Fischsauce)'],
  'Brot & Backwaren': ['4 Scheiben Toast', '1 Baguette'], 'Getränke': ['200 ml Weißwein'], 'Tiefkühl': ['300 g TK-Erbsen']
}).forEach(([abt, L]) => L.forEach(x => gleich(M.abteilung(x.replace(/^[\d½]+ (g|ml|EL|TL)? ?/, '')), abt, 'Abteilung für ' + x)));
gleich(['Wasser', '200 ml Wasser', '1 l kochendes Wasser', '1 Wassermelone', 'Mineralwasser'].map(M.kaufen), [false, false, false, true, true], 'Leitungswasser kommt nicht auf die Liste');
ende('Mengen und Einkaufsliste');
