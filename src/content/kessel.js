(function (HZ) {
'use strict';
// Teekesselchen: Wort | Bedeutung | drei Hinweise von schwer nach leicht | zweite Bedeutung | drei Hinweise.
// Jeder Hinweis setzt den Satz "Mein Teekesselchen ..." fort.
HZ.content.kessel = HZ.lines(`
Bank|Sitzbank|steht oft im Park|hat manchmal eine Lehne|ist zum Sitzen da|Geldinstitut|macht nachts zu|hat einen Tresor|passt auf dein Geld auf
Schloss|Burg|wird von Touristen besucht|hat viele Zimmer und oft einen Park|war das Zuhause von Königen|Türschloss|klickt|steckt in der Tür|geht nur mit dem passenden Schlüssel auf
Birne|Obst|wächst am Baum|ist unten dicker als oben|liegt neben dem Apfel in der Obstschale|Glühbirne|wird sehr warm|hat ein Gewinde|leuchtet in der Lampe
Ball|Spielball|ist rund|springt gut|gehört ins Tor|Tanzfest|findet abends statt|verlangt feine Kleidung|ist zum Tanzen da
Blatt|am Baum|wird im Herbst bunt|hängt an einem Zweig|fällt im November vom Baum|Papier|ist meistens weiß|hat vier Ecken|wird beschrieben oder bedruckt
Strauß|Vogel|legt riesige Eier|rennt sehr schnell|steckt angeblich den Kopf in den Sand|Blumen|steht im Wasser|wird zum Geburtstag verschenkt|besteht aus Blumen
Hahn|Tier|ist früh wach|trägt einen roten Kamm|kräht auf dem Hof|Wasserhahn|tropft manchmal|wird auf- und zugedreht|lässt Wasser ins Waschbecken
Maus|Tier|passt durch kleine Löcher|hat einen langen Schwanz|wird von der Katze gejagt|am Computer|liegt gut in der Hand|hat zwei Tasten und ein Rad|bewegt den Zeiger auf dem Bildschirm
Flügel|Klavier|steht im Konzertsaal|hat drei Beine|hat 88 Tasten|beim Vogel|gibt es immer paarweise|besteht aus vielen Federn|braucht der Vogel zum Fliegen
Nagel|am Finger|wächst jeden Tag ein Stück|wird gefeilt und lackiert|sitzt vorn am Finger|aus Metall|hat einen Kopf|hält das Bild an der Wand|wird mit dem Hammer eingeschlagen
Mutter|Mama|sagt gern: Zieh dir was an|hat mindestens ein Kind|feiert im Mai ihren Tag|aus Metall|hat meistens sechs Kanten|hat innen ein Gewinde|gehört auf eine Schraube
Kiefer|Baum|bleibt im Winter grün|hat lange Nadeln|wächst im Wald und trägt Zapfen|Knochen|bewegt sich beim Kauen|steckt in deinem Gesicht|hält deine Zähne
Tau|Tropfen|verschwindet in der Morgensonne|macht die Schuhe nass|liegt früh auf der Wiese|Seil|ist sehr dick|hängt in der Turnhalle|macht Schiffe am Hafen fest
Ton|Klang|kann hoch oder tief sein|kommt aus dem Lautsprecher|ist zu hören|Erde|wird im Ofen hart|fühlt sich feucht und weich an|wird zu Vasen und Töpfen geformt
Zug|Eisenbahn|hat oft Verspätung|hält am Bahnhof|fährt auf Schienen|beim Schach|ist manchmal genial|dauert bei manchen ewig|wechselt beim Schach zwischen Weiß und Schwarz
Decke|im Zimmer|ist meistens weiß|trägt die Lampe|ist über deinem Kopf|zum Zudecken|ist weich|liegt auf dem Sofa|hält dich beim Schlafen warm
Schimmel|Pferd|frisst gern Äpfel|hat weißes Fell|lässt sich reiten|Pilz|mag es feucht|ist grün oder weiß und flauschig|macht altes Brot ungenießbar
Läufer|Teppich|ist lang und schmal|liegt gern im Flur|wird beim Putzen gesaugt|beim Schach|gibt es in einer Partie viermal|steht am Anfang neben König oder Dame|zieht schräg über das Brett
Bauer|Landwirt|steht früh auf|fährt Traktor|hat Kühe und Felder|beim Schach|steht am Anfang in der vorderen Reihe|ist der Kleinste auf dem Brett|kann am Ende zur Dame werden
Dame|Frau|wird höflich begrüßt|steht auf mancher Klotür|wird in der Rede vor den Herren begrüßt|Spielkarte|trägt auf dem Bild eine Krone|gibt es in jedem Blatt viermal|liegt zwischen Bube und König
Kater|Tier|schnurrt|hat Schnurrhaare|ist eine männliche Katze|nach der Feier|kommt erst am nächsten Morgen|brummt im Kopf|will nur Ruhe und viel Wasser
Kerze|aus Wachs|wird immer kleiner|steht auf der Geburtstagstorte|hat einen Docht|Turnübung|beginnt auf dem Rücken|macht man auf der Matte|streckt die Beine senkrecht nach oben
Brille|auf der Nase|wird gern verlegt|hat zwei Bügel|hilft beim Sehen|auf dem Klo|wird hoch- und runtergeklappt|sorgt in der WG für Streit|gehört auf die Toilette
Linse|Hülsenfrucht|ist klein und flach|gibt es in Rot, Braun und Grün|kommt in die Suppe|aus Glas|ist gewölbt|darf nicht zerkratzen|sitzt vorn an der Kamera
Waage|Messgerät|steht oft im Bad|sagt nach den Feiertagen die Wahrheit|zeigt Kilos an|Sternzeichen|kommt nach der Jungfrau|hat oft im Oktober Geburtstag|steht im Horoskop
Fliege|Insekt|läuft an der Decke|summt|landet gern auf dem Kuchen|am Hals|passt zum Anzug|sieht aus wie eine Schleife|wird am Kragen getragen
Schlange|Tier|häutet sich|hat keine Beine|zischt|an der Kasse|wird samstags besonders lang|verlangt Geduld|besteht aus wartenden Leuten
Absatz|am Schuh|macht größer|klackert auf dem Flur|sitzt hinten unter dem Schuh|im Text|macht das Lesen leichter|hat mehrere Sätze|beginnt mit einer neuen Zeile
Karte|Landkarte|lässt sich schlecht wieder zusammenfalten|hat Norden oben|zeigt Straßen und Städte|zum Spielen|hat eine Vorder- und eine Rückseite|wird gemischt|gibt es in Herz, Karo, Pik und Kreuz
Erde|Planet|dreht sich|ist zum größten Teil mit Wasser bedeckt|hat einen Mond und uns|im Blumentopf|ist dunkel und krümelig|klebt nach dem Umgraben an den Schuhen|kommt in den Blumentopf
Golf|Sport|braucht viel Rasen|hat 18 Löcher|spielt man mit Schläger und kleinem Ball|Meeresbucht|ist groß und salzig|liegt am Meer|gibt es vor Mexiko
Tor|beim Fußball|hat ein Netz|wird vom Keeper bewacht|lässt alle jubeln|Einfahrt|quietscht manchmal|ist größer als eine Tür|heißt in Berlin zum Beispiel Brandenburger
Feder|vom Vogel|wiegt fast nichts|kitzelt|wächst am Vogel|aus Metall|lässt sich zusammendrücken|ist spiralförmig|steckt in Matratze und Kugelschreiber
Leiter|zum Klettern|hat Sprossen|bringt angeblich Pech, wenn man darunter durchgeht|hilft beim Kirschenpflücken|Chef|hat das Sagen|trägt Verantwortung|führt eine Gruppe
Steuer|im Auto|ist rund|hat in der Mitte die Hupe|lenkt das Auto|Abgabe|freut fast niemanden|geht an den Staat|wird vom Lohn abgezogen
Stock|aus Holz|liegt im Wald herum|wird vom Hund zurückgebracht|hilft beim Gehen|Etage|hat eine Nummer|liegt über oder unter einem anderen|wird mit dem Fahrstuhl erreicht
Pflaster|auf der Haut|klebt|gibt es auch mit bunten Tieren|gehört auf kleine Wunden|auf der Straße|macht Radfahren holprig|besteht aus vielen Steinen|liegt in der Altstadt auf der Straße
Boxer|Hund|hat eine kurze Schnauze|sabbert manchmal|bellt|Sportler|trägt dicke Handschuhe|steht im Ring|kämpft mit den Fäusten
Scheibe|am Fenster|ist durchsichtig|zerbricht, wenn ein Fußball kommt|gehört ins Fenster|vom Brot|ist flach|wird abgeschnitten|wird mit Butter bestrichen
Kamm|fürs Haar|hat viele Zähne|passt in die Hosentasche|macht die Haare ordentlich|beim Hahn|ist rot|wackelt beim Picken|sitzt dem Hahn auf dem Kopf
Zylinder|Hut|ist hoch und schwarz|gehört zum Schornsteinfeger|ist beim Zauberer voller Kaninchen|im Motor|kommt selten allein|hat einen Kolben|steckt im Motor
Krone|vom König|ist oft aus Gold|hat Zacken|sitzt auf dem Kopf des Königs|vom Baum|ist im Sommer dicht und grün|bietet Vögeln Platz|ist der obere Teil vom Baum
Wurzel|von der Pflanze|ist meistens unsichtbar|sucht nach Wasser|hält den Baum in der Erde|in Mathe|steht auf dem Taschenrechner|ergibt bei neun drei|ist bei 25 genau fünf
Bogen|für Pfeile|wird gespannt|gehört zu Robin Hood|schießt Pfeile|für die Geige|ist mit Pferdehaar bespannt|gehört ins Orchester|streicht über die Saiten der Geige
Blüte|von der Blume|lockt Bienen an|duftet|wird später oft zur Frucht|Falschgeld|ist verboten|fällt an der Kasse auf|ist ein gefälschter Geldschein
Drachen|Fabeltier|wohnt in Höhlen|hütet Schätze|speit Feuer|aus Papier|hat einen langen Schwanz und eine Schnur|mag den Herbst|steigt bei Wind in die Luft
Gericht|Essen|steht auf der Speisekarte|wird gekocht|wird warm serviert|vor dem Richter|tagt oft öffentlich|hat einen Saal|fällt Urteile
Hering|Fisch|schwimmt im Schwarm|lebt in Nord- und Ostsee|wird als Rollmops gegessen|beim Zelten|ist aus Metall oder Plastik|verbiegt sich im harten Boden|hält das Zelt am Boden fest
Horn|vom Tier|ist hart und oft gebogen|gehört zur Ziege|wächst dem Stier am Kopf|Instrument|ist aus Blech|hat viele Windungen|wird im Orchester geblasen
Kapelle|kleine Kirche|ist still|steht manchmal am Wegrand|ist kleiner als eine Kirche|Musikgruppe|trägt oft Uniform oder Tracht|marschiert beim Umzug mit|spielt Blasmusik
Laster|Fahrzeug|hat sonntags meistens frei|ist groß und laut|bringt Waren über die Autobahn|Angewohnheit|ist schwer loszuwerden|macht trotzdem Spaß|ist das Gegenteil einer Tugend
Mandel|Nuss|hat eine braune Haut|wird auf dem Weihnachtsmarkt gebrannt|steckt im Marzipan|im Hals|gibt es zweimal|kann sich entzünden|sitzt hinten im Hals
Melone|Frucht|ist schwer und rund|besteht fast nur aus Wasser|ist innen rot oder gelb und hat Kerne|Hut|ist schwarz und steif|kennt man von alten Fotos aus London|gehört zu Charlie Chaplin
Note|in der Schule|steht im Zeugnis|reicht von eins bis sechs|gibt es nach jeder Klassenarbeit|in der Musik|hat oft ein Fähnchen|steht auf fünf Linien|sagt dir, welchen Ton du spielst
Nadel|zum Nähen|ist spitz|hat ein Öhr|braucht einen Faden|vom Baum|ist grün|piekst im Wohnzimmer durch die Socken|fällt im Januar vom Weihnachtsbaum
Pass|Ausweis|hat ein Foto, das keinem gefällt|wird am Flughafen gezeigt|brauchst du für Reisen in ferne Länder|in den Bergen|hat viele Kurven|ist im Winter oft gesperrt|führt über die Berge
Pony|Pferd|ist kleiner als seine Verwandten|trägt Kinder|wiehert|Frisur|hängt manchmal in die Augen|wird vorn geschnitten|fällt über die Stirn
Riegel|an der Tür|wird vorgeschoben|sichert den Stall|hält die Tür zu|zum Essen|passt in die Jackentasche|ist eine süße Stärkung|ist aus Schokolade oder Müsli
Ring|am Finger|hat keinen Anfang und kein Ende|ist oft aus Gold|wird zur Hochzeit getauscht|beim Boxen|ist eigentlich viereckig|hat Seile als Zaun|ist der Platz für den Boxkampf
Rolle|im Bad|ist immer leer, wenn man sie braucht|hängt neben der Toilette|ist aus Papier|im Theater|muss man auswendig lernen|kann groß oder klein sein|wird von einem Schauspieler gespielt
Satz|aus Wörtern|endet mit einem Punkt|hat Subjekt und Prädikat|besteht aus Wörtern|beim Tennis|geht meistens bis sechs|besteht aus mehreren Spielen|braucht man im Tennis mehrfach zum Sieg
Schale|vom Obst|landet auf dem Kompost|ist bei der Banane gelb|wird vor dem Essen abgezogen|Gefäß|steht auf dem Tisch|ist offen und rund|ist voller Obst oder Chips
Schirm|gegen Regen|wird im Bus vergessen|klappt bei Sturm um|hält den Regen ab|an der Mütze|zeigt nach vorn|schützt die Augen vor der Sonne|gehört zur Baseballkappe
Schild|am Straßenrand|ist oft rund oder dreieckig|steht am Straßenrand|verrät das Tempolimit|vom Ritter|ist schwer|trägt oft ein Wappen|schützt den Ritter
Stern|am Himmel|ist sehr weit weg|ist fast nur nachts zu sehen|funkelt am Himmel|Auszeichnung|macht Köche stolz|hängt am Hoteleingang|gibt es bei Bewertungen bis zu fünfmal
Tafel|in der Schule|ist grün oder schwarz|quietscht manchmal|wird mit Kreide beschrieben|Süßes|wiegt oft 100 Gramm|hat Stücke zum Abbrechen|ist aus Schokolade
Veilchen|Blume|ist klein|duftet|blüht im Frühling violett|im Gesicht|tut weh|schillert in vielen Farben|ist ein blaues Auge
Viertel|in der Stadt|hat eigene Läden und Kneipen|hat seinen eigenen Ruf|ist ein Teil der Stadt|Bruchteil|ist weniger als die Hälfte|sind bei einer Stunde 15 Minuten|sind 25 Prozent
Wirbel|im Rücken|gibt es beim Menschen mehr als zwanzigmal|ist ein Knochen|gehört zum Rückgrat|im Wasser|dreht sich|ist gefährlich für Schwimmer|entsteht, wenn das Badewasser abläuft
Zelle|im Körper|ist winzig|siehst du nur unter dem Mikroskop|hat einen Kern|im Gefängnis|ist klein und karg|hat Gitter am Fenster|wird abends abgeschlossen
Auflauf|Essen|kommt aus dem Ofen|ist mit Käse überbacken|wird mit Nudeln oder Kartoffeln gemacht|viele Leute|entsteht, wenn etwas passiert|sorgt für Gedränge|ist eine Menschenmenge
Bienenstich|Kuchen|hat eine Cremefüllung|liegt beim Bäcker|hat Mandeln obendrauf|auf der Haut|passiert im Sommer|schwillt an|kommt von einem Insekt
Eis|zum Schlecken|tropft auf das T-Shirt|gibt es in der Waffel|schmeckt nach Vanille oder Schokolade|auf dem See|ist glatt|knackt gefährlich|ist gefrorenes Wasser
Kohle|Brennstoff|ist schwarz|wurde im Ruhrgebiet abgebaut|glüht auf dem Grill|Geld|fehlt am Ende des Monats|ist Umgangssprache|steckt im Portemonnaie
Anhänger|am Auto|hat keinen Motor|hilft beim Umzug|wird vom Auto gezogen|an der Kette|ist klein und oft ein Herz|glänzt|baumelt an der Halskette
Angel|zum Fischen|hat eine Schnur|verlangt viel Geduld|hat einen Haken mit Wurm|an der Tür|quietscht ohne Öl|ist aus Metall|hält die Tür am Rahmen
Barren|Turngerät|hat zwei Holme|steht in der Turnhalle|gehört bei Olympia zum Turnen der Männer|aus Gold|ist sehr schwer|liegt im Tresor|ist aus Gold
Becken|zum Schwimmen|ist gekachelt|riecht nach Chlor|ist im Schwimmbad|am Schlagzeug|glänzt golden|scheppert|gehört zum Schlagzeug
Berliner|Gebäck|ist mit Zucker bestreut|ist mit Marmelade gefüllt|heißt anderswo Krapfen oder Pfannkuchen|Mensch|sagt „icke“|wohnt an der Spree|lebt in der Hauptstadt
Dichtung|am Rohr|ist oft aus Gummi|sitzt im Wasserhahn|verhindert, dass es tropft|Literatur|reimt sich manchmal|stammt zum Beispiel von Goethe|besteht aus Versen
Kette|Schmuck|glitzert|kann aus Perlen sein|wird um den Hals getragen|am Fahrrad|braucht Öl|springt manchmal ab|verbindet Pedale und Hinterrad
Kiwi|Frucht|hat eine pelzige Schale|ist innen grün|wird ausgelöffelt|Vogel|kommt aus Neuseeland|ist nachts aktiv|ist ein Vogel, der nicht fliegen kann
Kreuz|Spielkarte|ist schwarz|gibt es neben Pik, Herz und Karo|ist eine Farbe im Kartenspiel|am Rücken|mag kein schweres Heben|tut nach dem Umzug weh|sitzt unten im Rücken
Mühle|Gebäude|klappert am Bach|dreht sich im Wind|macht aus Korn Mehl|Brettspiel|braucht neun Steine pro Spieler|ist ein altes Brettspiel|ist fertig, wenn drei Steine in einer Reihe liegen
Star|Vogel|hat glänzende Federn|macht andere Vögel nach|fliegt im Herbst in riesigen Schwärmen|Berühmtheit|gibt Autogramme|läuft über den roten Teppich|ist berühmt
Stollen|Gebäck|gibt es im Dezember|ist voller Rosinen|kommt aus Dresden und ist weiß bestäubt|im Berg|ist dunkel|liegt tief im Berg|wurde von Bergleuten gegraben
Umschlag|für Briefe|wird zugeklebt|hat manchmal ein Fenster|trägt Adresse und Briefmarke|bei Fieber|ist ein altes Hausmittel|ist kühl und feucht|wird bei Fieber um die Wade gewickelt
Weide|Baum|steht gern am Wasser|lässt die Zweige hängen|liefert Ruten für Körbe|für Kühe|hat einen Zaun|ist grün und saftig|ernährt die Kühe
Zopf|Frisur|wird geflochten|hält lange Haare zusammen|war bei Rapunzel besonders lang|Gebäck|besteht aus Hefeteig|gibt es oft zu Ostern|wird geflochten und dann gebacken
Niete|Los|gibt es auf dem Jahrmarkt|enttäuscht|ist ein Los ohne Gewinn|aus Metall|hält Blech zusammen|glänzt|sitzt an der Jeans
Ente|Tier|watschelt|schwimmt auf dem Teich|quakt|in der Zeitung|stimmt nicht|steht trotzdem in der Zeitung|ist eine Falschmeldung
Löffel|Besteck|liegt in der Schublade|hilft bei der Suppe|rührt den Kaffee um|beim Hasen|gibt es paarweise|hört alles|ist das Ohr vom Hasen
Mark|Geld|liegt bei manchen noch in der Schublade|hatte 100 Pfennig|war das Geld vor dem Euro|im Knochen|ist weich|steckt innen|kommt aus dem Knochen in die Suppe
Hamburger|Essen|hat ein weiches Brötchen|wird mit Pommes bestellt|ist mit Fleisch, Salat und Ketchup belegt|Mensch|sagt „Moin“|kennt den Hafen|lebt an Elbe und Alster
Wiener|Wurst|liegt in heißem Wasser|wird mit Senf gegessen|kommt meistens im Paar|Mensch|geht gern ins Kaffeehaus|fährt im Prater Riesenrad|lebt in Österreichs Hauptstadt
Futter|für Tiere|riecht nicht immer gut|steht im Napf|frisst der Hund|in der Jacke|ist selten zu sehen|hält warm|ist der Stoff innen in der Jacke
Geschirr|für den Tisch|zerbricht leicht|steht im Schrank|muss nach dem Essen gespült werden|für den Hund|hat Gurte|gibt es statt Halsband|trägt der Hund beim Gassigehen
Rock|Kleidung|hat keine Beine|kann kurz oder lang sein|tragen in Schottland auch Männer|Musik|ist laut|braucht E-Gitarren|ist Musik mit Schlagzeug und Bass
Raupe|Tier|frisst den ganzen Tag|kriecht über Blätter|wird zum Schmetterling|Fahrzeug|ist oft gelb und sehr schwer|hat Ketten statt Räder|schiebt auf der Baustelle Erde weg
Schalter|fürs Licht|sitzt an der Wand|klickt|macht das Licht an|bei der Post|hat oft eine Glasscheibe|hat Öffnungszeiten|verkauft Briefmarken oder Fahrkarten
Tonne|für Müll|stinkt im Sommer|steht im Hof|wird von der Müllabfuhr geleert|Gewicht|ist sehr viel|passt zu Elefanten und Autos|sind 1000 Kilogramm
Pickel|auf der Haut|kommt immer vor dem Fototermin|ist rot|sollst du nicht ausdrücken|am Berg|hat eine Spitze aus Stahl|hängt am Rucksack von Bergsteigern|schlägt Löcher ins Eis
Bremse|am Fahrrad|quietscht|wird an der roten Ampel gebraucht|hält das Fahrrad an|Insekt|fliegt im Sommer|mag Pferde und Kühe|sticht und saugt Blut
Gabel|Besteck|hat Zinken|liegt links vom Teller|spießt Nudeln auf|am Fahrrad|ist manchmal gefedert|hält das Vorderrad|sitzt unter dem Lenker
Fach|in der Schule|hat ein eigenes Heft|kann Mathe oder Deutsch sein|steht im Stundenplan|im Schrank|ist für Ordnung da|gibt es im Schrank öfter|ist ein Teil vom Regal
Messe|in der Kirche|beginnt oft mit Glockenläuten|wird vom Priester gefeiert|findet sonntags in der Kirche statt|Ausstellung|hat viele Hallen|verteilt Kugelschreiber und Prospekte|gibt es in Frankfurt für Bücher
Gang|im Haus|ist lang und schmal|verbindet Zimmer|heißt auch Flur|am Fahrrad|wird geschaltet|gibt es beim Rad oft 21 Mal|hilft dir den Berg hinauf
Korb|zum Tragen|kommt mit zum Picknick|ist geflochten|trägt den Einkauf|Abfuhr|tut weh|bekommt man beim Flirten|heißt: Nein danke
Schnecke|Tier|trägt ihr Haus mit sich|ist langsam|hinterlässt eine Schleimspur|Gebäck|ist aufgerollt|hat Zimt oder Rosinen|liegt beim Bäcker
Ohrwurm|Insekt|versteckt sich unter Blumentöpfen|hat hinten zwei Zangen|ist ein kleines braunes Insekt|Lied|geht den ganzen Tag nicht weg|kommt oft aus dem Radio|ist ein Lied, das im Kopf bleibt
Fingerhut|Pflanze|ist giftig|blüht oft rosa|sieht aus wie viele kleine Glocken|zum Nähen|ist klein und aus Metall|hat viele Dellen|schützt vor der Nadel
Eselsohr|am Tier|ist lang und grau|dreht sich nach Geräuschen|sitzt am Kopf eines Grautiers|im Buch|ärgert die Bücherei|markiert eine Stelle|ist eine umgeknickte Ecke im Buch
`).map((l) => { const t = l.split('|'); return { w: t[0], a: t.slice(1, 5), b: t.slice(5, 9) }; });
})(globalThis.HZ);
