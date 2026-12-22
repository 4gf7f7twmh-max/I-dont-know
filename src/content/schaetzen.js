(function (HZ) {
'use strict';
// Pi mal Daumen. Frage|Zahl|Einheit|Erklärung
HZ.content.schaetzen = HZ.lines(`
Wie viele Stufen hat der Eiffelturm bis zur Spitze?|1665|Stufen|Besucher dürfen nur bis zur zweiten Etage laufen.
Wie hoch ist die Zugspitze?|2962|Meter|Der höchste Berg Deutschlands.
Wie hoch ist der Mount Everest?|8849|Meter|Gemessen 2020 von China und Nepal.
Wie viele Knochen hat ein erwachsener Mensch?|206|Knochen|Babys haben mehr, viele wachsen später zusammen.
Wie hoch ist der Kölner Dom?|157|Meter|Er war um 1880 kurz das höchste Gebäude der Welt.
Wie weit ist der Mond im Schnitt von der Erde weg?|384400|Kilometer|Das ist fast zehnmal um die Erde.
Wie lang ist der Äquator?|40075|Kilometer|
Wie viele Sekunden hat ein Tag?|86400|Sekunden|24 mal 60 mal 60.
Wie viele Minuten hat eine Woche?|10080|Minuten|
Wie viele Stunden hat ein normales Jahr?|8760|Stunden|365 mal 24.
Wie schnell ist der Schall in der Luft ungefähr?|1235|km/h|Bei 20 Grad.
Wie viele Meter läuft man bei einem Marathon?|42195|Meter|
In welchem Jahr sank die Titanic?|1912||In der Nacht zum 15. April.
In welchem Jahr wurde der Eiffelturm fertig?|1889||Für die Weltausstellung in Paris.
In welchem Jahr entdeckte Kolumbus Amerika?|1492||
In welchem Jahr betrat der erste Mensch den Mond?|1969||
In welchem Jahr begann die Französische Revolution?|1789||
In welchem Jahr wurde Mozart geboren?|1756||
In welchem Jahr starb Johann Wolfgang von Goethe?|1832||
In welchem Jahr fanden die ersten Olympischen Spiele der Neuzeit statt?|1896||In Athen.
In welchem Jahr wurde das bayerische Reinheitsgebot erlassen?|1516||
In welchem Jahr kam der Euro als Bargeld?|2002||
In welchem Jahr trat das Grundgesetz in Kraft?|1949||
In welchem Jahr meldete Carl Benz sein Auto zum Patent an?|1886||
Wie viele Karten sind in einem Rommé-Spiel mit allen Jokern?|110|Karten|Zweimal 52 und sechs Joker. Manche Blätter haben weniger Joker.
Wie viele Felder hat ein Roulette-Kessel in Europa?|37|Felder|Die Zahlen 1 bis 36 und die Null.
Wie viele Tasten hat ein normales Klavier?|88|Tasten|
Wie viele Zähne hat ein ausgewachsener Hund?|42|Zähne|
Wie viele Tage ist eine Elefantenkuh ungefähr trächtig?|660|Tage|Fast zwei Jahre.
Wie viele Tage brütet ein Huhn ein Ei aus?|21|Tage|
Wie viele Tage ist eine Katze ungefähr trächtig?|63|Tage|
Wie viele Tage ist ein Pferd ungefähr trächtig?|340|Tage|
Wie lang wird ein Blauwal höchstens ungefähr?|33|Meter|
Wie schnell kann ein Gepard auf kurzer Strecke etwa rennen?|110|km/h|
Wie schnell kann ein Strauß ungefähr laufen?|70|km/h|
Wie viel Grad hat die Oberfläche der Sonne ungefähr?|5500|°C|
Bei wie viel Grad schmilzt Gold?|1064|°C|
Bei wie viel Grad schmilzt Eisen?|1538|°C|
Wie kalt ist der absolute Nullpunkt, ohne das Minus?|273|°C unter null|Genau sind es minus 273,15 Grad.
Wie viele Länder sind Mitglied der Vereinten Nationen?|193|Länder|
Wie viele Länder sind Mitglied der Europäischen Union?|27|Länder|Seit dem Austritt Großbritanniens.
Wie viele Bundesstaaten haben die USA?|50|Staaten|
Wie viele Kantone hat die Schweiz?|26|Kantone|
Wie viele Sterne sind auf der Flagge der EU?|12|Sterne|Die Zahl hat nichts mit den Mitgliedsländern zu tun.
Wie viele Streifen hat die Flagge der USA?|13|Streifen|Für die ersten dreizehn Kolonien.
Wie viele Buchstaben hat das griechische Alphabet?|24|Buchstaben|
Wie viele Elemente stehen im Periodensystem?|118|Elemente|
Wie viele Rippen hat ein Mensch normalerweise?|24|Rippen|Zwölf Paare.
Wie viele Muskeln hat ein Mensch ungefähr?|650|Muskeln|
Wie lang ist der Dünndarm eines Erwachsenen ungefähr, in Zentimetern?|500|cm|Zwischen drei und sechs Metern, je nach Messung.
Wie viele Liter Blut hat ein Erwachsener ungefähr?|5|Liter|
Wie oft schlägt ein Herz am Tag ungefähr?|100000|Mal|Bei rund 70 Schlägen pro Minute.
Wie viele Kilometer Autobahn gibt es in Deutschland ungefähr?|13000|Kilometer|
Wie viele Kilometer fließt der Rhein ungefähr?|1230|Kilometer|
Wie viele Kilometer fließt die Donau ungefähr?|2850|Kilometer|
Wie viele Quadratkilometer groß ist Deutschland ungefähr?|357600|km²|
Wie viele Quadratkilometer groß ist das Saarland ungefähr?|2570|km²|
Wie tief ist der Bodensee an der tiefsten Stelle?|251|Meter|
Wie tief ist der Marianengraben ungefähr?|11000|Meter|
Wie hoch ist der Berliner Fernsehturm?|368|Meter|
Wie hoch ist die Freiheitsstatue mit Sockel?|93|Meter|
Wie hoch ist der Burj Khalifa in Dubai?|828|Meter|
Wie hoch ist die Cheops-Pyramide heute ungefähr?|139|Meter|Früher waren es etwa 146 Meter.
Wie viele Stufen hat der Turm des Ulmer Münsters bis zur Aussicht oben?|768|Stufen|
Wie schwer ist ein normaler Fußball in Gramm?|430|Gramm|Erlaubt sind 410 bis 450 Gramm.
Wie schwer ist ein Straußenei ungefähr?|1500|Gramm|
Wie schwer ist eine 1-Euro-Münze in Milligramm?|7500|mg|
Wie breit ist ein Fußballtor von innen, in Zentimetern?|732|cm|
Wie hoch hängt ein Basketballkorb, in Zentimetern?|305|cm|
Wie lang ist ein Tennisplatz ungefähr, in Zentimetern?|2377|cm|
Wie lang ist die Golden Gate Bridge ungefähr?|2737|Meter|
Wie lang war der längste Zeppelin, die Hindenburg?|245|Meter|
Wie viele Punkte sind auf einem Würfel insgesamt?|21|Punkte|1+2+3+4+5+6.
Wie viele Figuren gehören zu einem Schachspiel?|32|Figuren|
Wie viele Steine hat ein normales Domino?|28|Steine|
Wie viele Kreuzungen hat ein großes Go-Brett?|361|Punkte|19 mal 19.
Wie viel ist 17 mal 23?|391||
Wie viel ist die Hälfte von 7318?|3659||
Wie viel ergeben alle Zahlen von 1 bis 100 zusammen?|5050||Carl Friedrich Gauß soll das als Schulkind im Kopf gerechnet haben.
Wie viele Kerzen brennen am Adventskranz über alle vier Adventssonntage zusammengezählt?|10|Kerzen|1+2+3+4.
`).map(l => { const [q, n, u, w] = l.split('|'); return { q, n: +n, u: u || '', w: w || '' }; });
})(globalThis.HZ);
