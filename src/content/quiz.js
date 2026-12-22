(function (HZ) {
'use strict';
// Kneipenquiz. Frage|richtige Antwort|falsch|falsch|falsch|kurze Erklärung
HZ.content.quiz = HZ.lines(`
Wie viele Herzen hat ein Krake?|Drei|Eins|Zwei|Acht|Zwei Herzen pumpen durch die Kiemen, eins durch den Körper.
Welcher Planet ist der größte im Sonnensystem?|Jupiter|Saturn|Erde|Neptun|In den Jupiter würden mehr als tausend Erden passen.
Welches Tier schläft im Stehen und im Liegen?|Pferd|Fledermaus|Faultier|Igel|Für den Tiefschlaf legt sich ein Pferd kurz hin.
Wie heißt die Hauptstadt von Australien?|Canberra|Sydney|Melbourne|Perth|Canberra wurde extra als Hauptstadt gebaut, weil Sydney und Melbourne sich nicht einig wurden.
Wie viele Tasten hat ein normales Klavier?|88|76|80|92|52 weiße und 36 schwarze.
Was ist botanisch gesehen eine Sammelnussfrucht?|Erdbeere|Kirsche|Pflaume|Traube|Die kleinen Körnchen außen sind die Nüsschen, das Rote ist nur der Blütenboden.
Welches Metall ist bei Zimmertemperatur flüssig?|Quecksilber|Blei|Zinn|Aluminium|Es wird erst bei etwa minus 39 Grad fest.
Wie viele Bundesländer hat Deutschland?|16|14|15|18|Drei davon sind Stadtstaaten: Berlin, Hamburg und Bremen.
Welches Land hat die meisten Einwohner in Afrika?|Nigeria|Ägypten|Südafrika|Kenia|In Nigeria leben mehr als 200 Millionen Menschen.
Wer malte die Mona Lisa?|Leonardo da Vinci|Michelangelo|Raffael|Rembrandt|Sie hängt im Louvre in Paris.
In welcher Stadt steht der Louvre?|Paris|London|Rom|Madrid|Er war früher ein Königspalast.
Wie lange braucht das Licht von der Sonne zur Erde ungefähr?|8 Minuten|8 Sekunden|80 Minuten|1 Tag|Es sind rund 150 Millionen Kilometer.
Was fressen Pandas fast ausschließlich?|Bambus|Fisch|Eukalyptus|Gras|Sie brauchen davon mehrere Kilo am Tag.
Welche Farbe hat das Blut von Kraken?|Blau|Rot|Grün|Schwarz|Es enthält Kupfer statt Eisen.
Wie viele Zähne hat ein erwachsener Mensch mit allen Weisheitszähnen?|32|28|30|36|Je acht in jedem Viertel des Mundes.
In welchem Jahr fiel die Berliner Mauer?|1989|1987|1990|1991|Am 9. November 1989.
Welcher Fluss fließt durch Köln?|Rhein|Main|Elbe|Donau|Er entspringt in der Schweiz und mündet in den Niederlanden in die Nordsee.
Welcher ist der längste Fluss Europas?|Wolga|Donau|Rhein|Dnepr|Sie ist über 3500 Kilometer lang und mündet ins Kaspische Meer.
Was ist das Gegenteil von konkav?|Konvex|Konform|Komplex|Konstant|Konkav ist nach innen gewölbt, konvex nach außen.
Aus welchem Land kommt der Gouda?|Niederlande|Schweiz|Dänemark|Belgien|Gouda ist eine Stadt in Südholland.
Wie viele Spieler einer Fußballmannschaft stehen beim Anpfiff auf dem Feld?|11|10|12|9|Zehn Feldspieler und ein Torwart.
Welches Tier ist das größte der Welt?|Blauwal|Elefant|Walhai|Pottwal|Er wird rund 30 Meter lang.
Was misst man mit einem Barometer?|Luftdruck|Temperatur|Windstärke|Luftfeuchtigkeit|Fällt der Druck, wird das Wetter oft schlechter.
Welche Stadt heißt auch „Ewige Stadt“?|Rom|Athen|Jerusalem|Istanbul|
Wie viele Ecken hat ein Würfel?|8|6|12|10|Dazu 12 Kanten und 6 Flächen.
Was ergibt sieben mal acht?|56|54|58|64|
Welches Vitamin bildet die Haut mit Hilfe von Sonnenlicht?|Vitamin D|Vitamin C|Vitamin A|Vitamin K|
Welches Land hat die Form eines Stiefels?|Italien|Griechenland|Portugal|Kroatien|
Wie heißt das kleinste Land der Welt?|Vatikanstadt|Monaco|San Marino|Liechtenstein|Es ist kleiner als ein halber Quadratkilometer.
Welcher Vogel legt die größten Eier?|Strauß|Emu|Pinguin|Albatros|Ein Straußenei wiegt etwa anderthalb Kilo.
Was ist H₂O?|Wasser|Salz|Sauerstoff|Essig|
Welche Insel gehört zu Dänemark und ist die größte der Welt?|Grönland|Island|Bornholm|Irland|Sie ist rund sechsmal so groß wie Deutschland.
Wie heißt der höchste Berg Deutschlands?|Zugspitze|Watzmann|Feldberg|Brocken|2962 Meter.
In welchem Meer liegt Mallorca?|Mittelmeer|Atlantik|Nordsee|Schwarzes Meer|
Was wird in Karat gemessen, wenn es um Diamanten geht?|Gewicht|Härte|Farbe|Glanz|Ein Karat sind 0,2 Gramm.
Wie viele Tage hat ein Schaltjahr?|366|365|364|367|
Wer komponierte „Die Zauberflöte“?|Mozart|Beethoven|Bach|Wagner|Uraufführung war 1791 in Wien.
Welcher Komponist war am Ende seines Lebens fast völlig taub?|Beethoven|Mozart|Bach|Brahms|Die Neunte Sinfonie hat er so gut wie nicht mehr gehört.
Welche Zutat macht den Hefeteig luftig?|Hefe|Salz|Butter|Zucker|Hefe erzeugt Kohlendioxid.
Welches Tier kann seinen Kopf fast ganz nach hinten drehen?|Eule|Adler|Katze|Papagei|Bis zu 270 Grad.
Wie heißt ein weibliches Schwein?|Sau|Kuh|Ricke|Zibbe|Das Männchen heißt Eber.
Wie heißt der Vater vom Fohlen?|Hengst|Wallach|Bock|Bulle|
Was ist ein Oxymoron?|Ein Widerspruch in sich|Ein Dinosaurier|Ein Edelgas|Ein Reinigungsmittel|Zum Beispiel „Hassliebe“ oder „alter Knabe“.
Welche Sprache spricht man in Brasilien?|Portugiesisch|Spanisch|Brasilianisch|Italienisch|
Wie viele Saiten hat eine normale Geige?|4|5|6|7|G, D, A und E.
In welchem Land steht Machu Picchu?|Peru|Mexiko|Bolivien|Chile|Die Inkastadt liegt auf über 2400 Metern.
Wofür steht das „W“ in WC?|Water|Wasch|Warm|Wand|WC kommt von „water closet“.
Wo ist das menschliche Skelett am beweglichsten?|Schultergelenk|Knie|Ellenbogen|Handgelenk|
Wie heißt das größte Organ des Menschen?|Haut|Leber|Lunge|Darm|Bei Erwachsenen sind es knapp zwei Quadratmeter.
Welches Gas atmen Pflanzen bei Licht aus?|Sauerstoff|Stickstoff|Kohlendioxid|Helium|
Woraus besteht ein Diamant?|Kohlenstoff|Silizium|Quarz|Eis|Genau wie Bleistiftminen, nur anders angeordnet.
Welche Farbe entsteht aus Blau und Gelb im Malkasten?|Grün|Lila|Orange|Braun|
Wie nennt man Angst vor engen Räumen?|Klaustrophobie|Arachnophobie|Agoraphobie|Akrophobie|Arachnophobie ist die Angst vor Spinnen.
Welche Karte ist beim Skat der höchste Trumpf?|Kreuz-Bube|Kreuz-Ass|Herz-Ass|Pik-Bube|Der „Alte“ sticht alles.
Wie viele Karten hat ein Skatblatt?|32|36|52|24|
Wie viele Felder hat ein Schachbrett?|64|49|81|100|Acht mal acht.
Welche Schachfigur springt über andere?|Springer|Läufer|Turm|Dame|
Woher kommt der Name „Montag“?|Vom Mond|Vom Monat|Von Mönchen|Von einem König|
In welchem Monat wird das Oktoberfest eröffnet?|September|Oktober|August|November|Es endet am ersten Sonntag im Oktober oder kurz danach.
Was ist im Bier nach dem bayerischen Reinheitsgebot von 1516 nicht erwähnt?|Hefe|Wasser|Hopfen|Gerste|Wie Hefe wirkt, wusste man damals noch nicht genau.
Aus welcher Pflanze wird Tequila gemacht?|Agave|Kaktus|Zuckerrohr|Mais|Viele halten die Agave für einen Kaktus, sie ist keiner.
Aus welcher Pflanze macht man Schokolade?|Kakaobaum|Kaffeestrauch|Vanille|Johannisbrotbaum|
Welches Gewürz ist das teuerste der Welt?|Safran|Vanille|Kardamom|Zimt|Man braucht über 100.000 Blüten für ein Kilo.
Was ist in echtem Marzipan drin?|Mandeln|Haselnüsse|Kokos|Walnüsse|Dazu kommt Zucker.
Wo steht der Schiefe Turm?|Pisa|Venedig|Florenz|Neapel|Er steht auf weichem Boden und neigte sich schon beim Bau.
Wie heißt die Währung in Japan?|Yen|Won|Yuan|Baht|Won gehört zu Korea, Yuan zu China.
Wie heißt die Hauptstadt von Kanada?|Ottawa|Toronto|Vancouver|Montreal|
Wie heißt die Hauptstadt der Türkei?|Ankara|Istanbul|Izmir|Antalya|
Welches Land gewann die Fußball-WM 2014?|Deutschland|Argentinien|Brasilien|Spanien|1:0 gegen Argentinien nach Verlängerung.
Wie hoch steht es, wenn es beim Tennis 40:40 heißt?|Einstand|Vorteil|Satzball|Break|
Wie lang ist ein Marathon?|42,195 km|40 km|45,5 km|50 km|Die krumme Länge stammt von den Spielen 1908 in London.
Wie viele Ringe hat das olympische Zeichen?|5|4|6|7|Sie stehen für die fünf Erdteile.
Welche Sportart spielt man mit einem Shuttlecock?|Badminton|Curling|Golf|Lacrosse|So heißt der Federball auf Englisch.
Welcher Planet ist der Sonne am nächsten?|Merkur|Venus|Mars|Erde|
Welcher Planet ist der heißeste?|Venus|Merkur|Mars|Jupiter|Ihre dichte Lufthülle hält die Wärme, es sind über 450 Grad.
Wer betrat als erster Mensch den Mond?|Neil Armstrong|Buzz Aldrin|Juri Gagarin|Michael Collins|Am 21. Juli 1969 nach deutscher Zeit.
Wer war der erste Mensch im Weltall?|Juri Gagarin|Neil Armstrong|Alan Shepard|Sigmund Jähn|Am 12. April 1961.
Wer schrieb „Faust“?|Goethe|Schiller|Lessing|Kleist|
Wer schrieb „Romeo und Julia“?|Shakespeare|Molière|Goethe|Dante|
Wie heißen die Brüder, die deutsche Märchen gesammelt haben?|Grimm|Mann|Humboldt|Wright|Jacob und Wilhelm.
Wer flog 1903 mit dem ersten Motorflugzeug?|Die Brüder Wright|Otto Lilienthal|Graf Zeppelin|Charles Lindbergh|Lilienthal flog vorher schon mit Gleitern.
Was hat Johannes Gutenberg entwickelt?|Buchdruck mit beweglichen Lettern|Dampfmaschine|Glühbirne|Fernrohr|Das war um 1450 in Mainz.
Welches Tier ist auf der 1-Euro-Münze aus Deutschland?|Adler|Bär|Löwe|Pferd|
Wie viele Cent-Münzen gibt es beim Euro?|6|5|7|8|1, 2, 5, 10, 20 und 50 Cent.
Was bedeutet „in vino veritas“?|Im Wein liegt Wahrheit|Der Sieg ist nah|Wein macht müde|Ich kam, ich sah|
Was heißt „carpe diem“?|Nutze den Tag|Vorsicht, Karpfen|Der Tag ist um|Frieden für alle|
Welches Tier hängt fast sein ganzes Leben im Baum und klettert etwa einmal die Woche zum Klo hinunter?|Faultier|Koala|Orang-Utan|Lemur|Warum es dafür extra hinuntersteigt, ist bis heute nicht ganz geklärt.
Wie viele Beine hat eine Spinne?|8|6|10|12|Insekten haben sechs.
Wie viele Beine hat ein Hummer mit seinen Scheren?|10|8|6|12|Er gehört zu den Zehnfußkrebsen.
Welches Tier wechselt für seine Tarnung die Farbe?|Chamäleon|Zebra|Dachs|Lama|Meist geht es dabei aber um Stimmung und Temperatur.
Was machen Bienen aus Nektar?|Honig|Wachs|Gelee Royale|Pollen|
Wovon ernähren sich Koalas?|Eukalyptus|Bambus|Bananen|Termiten|
Welches Säugetier legt Eier?|Schnabeltier|Fledermaus|Biber|Gürteltier|Auch Ameisenigel legen Eier.
Können Pinguine fliegen?|Nein, keiner|Ja, kurze Strecken|Nur die kleinen|Nur im Wind|Dafür schwimmen manche schneller als 20 km/h.
Wo leben Eisbären in freier Natur?|Rund um den Nordpol|Rund um den Südpol|An beiden Polen|In Island|Pinguine und Eisbären begegnen sich also nie.
Welche Himmelsrichtung zeigt eine Kompassnadel?|Norden|Osten|Süden|Westen|
Wo geht die Sonne auf?|Im Osten|Im Westen|Im Norden|Im Süden|
Wie heißt das Hormon, das Zucker aus dem Blut holt?|Insulin|Adrenalin|Melatonin|Cortisol|Es kommt aus der Bauchspeicheldrüse.
Welche Blutgruppe gilt beim Spenden von roten Blutkörperchen als Universalspender?|0 negativ|A positiv|B negativ|AB positiv|
Wo im Körper sitzt der Steigbügel?|Im Ohr|Im Fuß|In der Hand|Im Knie|Er ist der kleinste Knochen des Menschen.
Wie viel Prozent ist ein Viertel?|25|20|40|15|
Welche Zahl ist eine Primzahl?|17|15|21|27|
Was ist ein Dutzend?|12|10|20|6|
Wie nennt man ein Dreieck mit drei gleich langen Seiten?|Gleichseitig|Gleichschenklig|Rechtwinklig|Stumpfwinklig|
Wie viele Minuten hat ein Tag?|1440|1240|1400|2400|24 mal 60.
Welches Instrument hat Pedale und sehr viele Pfeifen?|Orgel|Klavier|Cembalo|Akkordeon|
Zu welcher Instrumentenfamilie gehört das Saxofon?|Holzblasinstrumente|Blechblasinstrumente|Streichinstrumente|Schlagwerk|Es ist aus Blech, der Ton entsteht aber an einem Holzblatt.
Welches Land liegt zwischen Frankreich und Spanien in den Pyrenäen?|Andorra|Monaco|San Marino|Luxemburg|
Welche Stadt hat mehr Brücken als Venedig?|Hamburg|Heidelberg|Dresden|Bonn|Hamburg hat rund 2500 Brücken.
Wie heißt der Kanal zwischen Atlantik und Pazifik?|Panamakanal|Suezkanal|Ärmelkanal|Nord-Ostsee-Kanal|
Was verbindet der Suezkanal?|Mittelmeer und Rotes Meer|Schwarzes Meer und Mittelmeer|Atlantik und Pazifik|Nordsee und Ostsee|
Zu welchem Land gehört die Insel Sizilien?|Italien|Griechenland|Spanien|Malta|
Welches Land hat ein Ahornblatt auf der Flagge?|Kanada|Libanon|Schweiz|Neuseeland|Libanon hat eine Zeder.
Welche Farben hat die Flagge von Österreich?|Rot-Weiß-Rot|Rot-Weiß|Weiß-Rot-Weiß|Rot-Gold-Rot|
Welches Land hat eine quadratische Flagge?|Schweiz|Nepal|Japan|Dänemark|Auch die Flagge der Vatikanstadt ist quadratisch.
Was ist Tofu?|Geronnene Sojamilch|Gepresster Reis|Ein Pilz|Fermentierter Fisch|
Aus welchem Getreide wird Popcorn gemacht?|Mais|Hafer|Reis|Weizen|Das Wasser im Korn wird zu Dampf und sprengt die Hülle.
Was ist im klassischen Pesto alla genovese?|Basilikum|Petersilie|Rucola|Minze|Dazu Pinienkerne, Käse, Knoblauch und Olivenöl.
Welcher Käse gehört auf eine klassische Pizza Margherita?|Mozzarella|Gouda|Feta|Brie|
Wie viel wiegt ein Liter Wasser ungefähr?|1 Kilo|1 Pfund|2 Kilo|800 Gramm|
Bei welcher Temperatur kocht Wasser auf Meereshöhe?|100 °C|90 °C|110 °C|120 °C|Auf hohen Bergen kocht es früher.
Was ist schneller, Schall oder Licht?|Licht|Schall|Beide gleich|Das wechselt|Darum sieht man den Blitz vor dem Donner.
Wie weit ist ein Gewitter weg, wenn zwischen Blitz und Donner neun Sekunden liegen?|Etwa 3 km|Etwa 9 km|Etwa 1 km|Etwa 30 km|Der Schall braucht rund drei Sekunden für einen Kilometer.
Wer entdeckte das Penicillin?|Alexander Fleming|Louis Pasteur|Robert Koch|Marie Curie|1928, weil eine Probe verschimmelt war.
Welche Forscherin bekam zwei Nobelpreise in zwei verschiedenen Fächern?|Marie Curie|Lise Meitner|Ada Lovelace|Rosalind Franklin|Physik 1903 und Chemie 1911.
Wer stellte die Formel E = mc² auf?|Albert Einstein|Isaac Newton|Max Planck|Niels Bohr|
Welches Bauwerk steht in Agra in Indien?|Taj Mahal|Angkor Wat|Petra|Alhambra|Ein Mogulherrscher ließ es als Grabmal für seine Frau bauen.
Wie heißt der größte Ozean?|Pazifik|Atlantik|Indischer Ozean|Arktischer Ozean|
Welche Wüste heißt übersetzt „Leeres Viertel“?|Rub al-Chali|Gobi|Atacama|Namib|Sie liegt auf der Arabischen Halbinsel.
Welches Tier ist mit dem Elefanten näher verwandt, als man denkt?|Seekuh|Nashorn|Nilpferd|Tapir|
Was ist ein Kolibri?|Ein Vogel|Ein Fisch|Ein Schmetterling|Eine Orchidee|Er kann auf der Stelle und sogar rückwärts fliegen.
Womit riechen Schlangen vor allem?|Mit der Zunge|Mit den Augen|Mit der Haut|Mit dem Schwanz|Sie bringt Duftstoffe zu einem Organ im Gaumen.
Wie heißt eine Gruppe von Wölfen?|Rudel|Herde|Schwarm|Rotte|Eine Rotte gibt es bei Wildschweinen.
Wie heißt die männliche Honigbiene?|Drohne|Arbeiter|König|Hummel|
Was bedeutet das italienische Wort „Tiramisu“?|Zieh mich hoch|Süßer Kuss|Kaltes Glück|Kleiner Turm|
Welches Tier verschenkt man an Silvester als Marzipanfigur, weil es Glück bringen soll?|Schwein|Katze|Storch|Esel|
Welche Berufsgruppe trägt schwarz und soll Glück bringen?|Schornsteinfeger|Bestatter|Kellner|Richter|
Was feiert man am 3. Oktober in Deutschland?|Tag der Deutschen Einheit|Mauerfall|Reformationstag|Tag der Arbeit|
Welcher Tag ist der Reformationstag?|31. Oktober|1. November|11. November|6. Dezember|
Wann beginnt der Karneval im Rheinland offiziell?|Am 11.11. um 11:11 Uhr|Am 1.1. um 0 Uhr|Am 6.1. um 11 Uhr|Am 31.10. um 24 Uhr|
Was steht auf dem Kopf, wenn man „SOS“ umdreht?|SOS|505|OSO|Nichts Sinnvolles|Das Wort bleibt gleich.
Welche Taste liegt auf einer deutschen Tastatur rechts neben dem L?|Ö|K|Ä|P|
Wie viele Zentimeter hat ein Zoll ungefähr?|2,54|1,85|3,05|2,2|
Was bedeutet die Abkürzung „z. B.“?|Zum Beispiel|Zu Besuch|Zur Bestätigung|Zum Bahnhof|
`).map(l => { const [q, a, b, c, d, w] = l.split('|'); return { q, a, f: [b, c, d], w: w || '' }; });
})(globalThis.HZ);
