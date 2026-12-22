/* Technik, Temperatur und Zeit aus dem Text erkennen */
const { gleich, keine, ende } = require('./lader.js'), S = window.SCHRITTE;
[ // Text, Technik, erwartete Optionen
  ['Die Zwiebeln fein würfeln.', 'chop', {}], ['Bei 180 °C Umluft 25 Minuten backen.', 'bake', { t: 25, c: 180, mo: 'U' }], ['Im vorgeheizten Ofen bei 200 °C Ober-/Unterhitze 1 Stunde garen.', 'bake', { t: 60, c: 200, mo: 'OU' }],
  ['Hähnchen in der Pfanne bei starker Hitze 5 Minuten anbraten.', 'fry', { t: 5, h: 'hoch' }], ['Zugedeckt bei niedriger Hitze 1 1/2 Stunden schmoren.', 'simmer', { t: 90, h: 'niedrig' }], ['5 Minuten anbraten, dann 20 Minuten köcheln lassen.', 'simmer', { t: 20, tt: [300, 1200] }],
  ['Den Teig 10 Minuten kneten.', 'knead', { t: 10 }], ['Den Teig zugedeckt eine Stunde gehen lassen.', 'rest', { t: 60 }], ['Über Nacht in den Kühlschrank stellen.', 'chill', {}], ['Mit Salz und Pfeffer abschmecken.', 'season', {}],
  ['Bis zu einer Kerntemperatur von 54 °C braten.', 'fry', { k: 54 }], ['Die Suppe fein pürieren.', 'blend', {}], ['Auf Tellern anrichten und servieren.', 'serve', {}], ['30 Sekunden bei 600 Watt in der Mikrowelle erwärmen.', 'micro', { sec: 30, w: 600 }],
  ['[Backen] Alles in die Form geben.', 'bake', {}], ['Den Braten in Scheiben schneiden.', 'chop', {}], ['Eine Viertelstunde ruhen lassen.', 'rest', { t: 15 }], ['Hält sich im Kühlschrank etwa 3 Tage.', 'chill', {}]
].forEach(([t, a, o]) => { const x = S.auto(t); gleich([x[0], x[2]], [a, o], t); });
gleich(S.auto('5 Min / Varoma / Stufe 1 dampfgaren', 'tm').slice(0, 1).concat(S.auto('5 Min / Varoma / Stufe 1 dampfgaren', 'tm')[2]), ['tm', { t: 5, c: 'Varoma', s: 1 }], 'Thermomix');
gleich(S.auto('Bake at 350°F for 20 minutes', null, 'en')[2], { t: 20, c: 175 }, 'englischer Text mit Fahrenheit');
gleich([45, 60, 95, 1440, 2880, 90].map(S.fmtTime), ['45 Min', '1 Std', '1 Std 35 Min', '1 Tag', '2 Tage', '1 Std 30 Min'], 'Zeitangaben');
gleich([30, 90, 600, 5400].map(S.fmtDur), ['30 Sek', '1:30 Min', '10 Min', '1 Std 30 Min'], 'Dauer für Timer');
gleich(S.zutatenIn('Zwiebeln und Knoblauch in Olivenöl anschwitzen.', ['2 Zwiebeln', '3 Knoblauchzehen', '2 EL Olivenöl', '400 g Tomaten']), ['2 Zwiebeln', '3 Knoblauchzehen', '2 EL Olivenöl'], 'Zutaten eines Schritts');

/* jede Technik der eigenen Rezepte hat eine Zeichnung */
const alle = RECIPES.flatMap(r => Object.keys(r.m).flatMap(d => S.steps(r, d).map(s => ({ id: r.id, d, s }))));
keine(alle.filter(x => !ACTIONS[x.s.a]), 'unbekannte Technik');
keine([...new Set(alle.map(x => x.s.a))].filter(a => { try { return !/<svg/.test(window.ANIM.scene(a, {}, {})); } catch (e) { return true; } }), 'Technik ohne Zeichnung');
ende('Schritte erkennen');
