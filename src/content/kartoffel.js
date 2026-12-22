(function (HZ) {
'use strict';
// Kategorie: Wörter, die den Computergegnern dazu einfallen
HZ.content.kartoffel = HZ.lines(`
Dinge im Kühlschrank: Milch, Butter, Käse, Senf, Joghurt, Eier, Wurst, Ketchup, Marmelade, Gurkenglas
Tiere mit vier Beinen: Hund, Katze, Pferd, Kuh, Löwe, Elefant, Reh, Igel, Giraffe, Zebra, Fuchs
Sachen, die man am Strand findet: Muschel, Sand, Handtuch, Eimer, Alge, Sonnenschirm, Flaschenpost, Möwe
Berufe: Bäcker, Lehrerin, Pilotin, Koch, Tischler, Ärztin, Polizist, Gärtnerin, Friseur, Klempner
Automarken: Volkswagen, Opel, Ford, Audi, Fiat, Toyota, Skoda, Volvo, Seat, Honda
Dinge, die rund sind: Ball, Teller, Rad, Münze, Knopf, Pizza, Mond, Murmel, Keks
Ausreden fürs Zuspätkommen: Stau, Bus verpasst, Wecker kaputt, Schlüssel weg, Katze krank, Verlaufen, Falscher Tag
Städte in Deutschland: Berlin, Hamburg, München, Köln, Leipzig, Bremen, Kassel, Rostock, Mainz, Ulm, Kiel
Hauptstädte: Paris, London, Rom, Madrid, Wien, Oslo, Lissabon, Warschau, Athen, Tokio
Gemüse: Karotte, Brokkoli, Gurke, Paprika, Spinat, Zwiebel, Kohl, Lauch, Radieschen, Sellerie
Obstsorten: Apfel, Birne, Kirsche, Banane, Pflaume, Traube, Kiwi, Mango, Erdbeere, Zitrone
Pizzabeläge: Salami, Pilze, Ananas, Oliven, Schinken, Zwiebeln, Mais, Thunfisch, Rucola, Peperoni
Dinge, die man im Bad braucht: Seife, Zahnbürste, Handtuch, Kamm, Shampoo, Spiegel, Föhn, Klopapier
Schimpfwörter, die Oma sagen darf: Schlingel, Lausbub, Schussel, Trampeltier, Hornochse, Schlawiner, Rotznase
Märchenfiguren: Rotkäppchen, Froschkönig, Rapunzel, Hänsel, Gretel, Rumpelstilzchen, Frau Holle, Dornröschen
Sportarten: Fußball, Tennis, Judo, Schwimmen, Handball, Rudern, Boxen, Turnen, Hockey, Curling
Sachen, die rot sind: Tomate, Feuerwehr, Kirsche, Blut, Rose, Stoppschild, Erdbeere, Ketchup
Wörter, die auf „-ung“ enden: Zeitung, Wohnung, Rechnung, Kleidung, Übung, Heizung, Meinung, Werbung
Dinge in einer Handtasche: Schlüssel, Handy, Taschentuch, Lippenstift, Geldbeutel, Kaugummi, Kassenzettel
Musikinstrumente: Klavier, Geige, Trompete, Flöte, Gitarre, Trommel, Harfe, Tuba, Triangel, Orgel
Länder in Europa: Frankreich, Spanien, Italien, Polen, Dänemark, Irland, Griechenland, Finnland, Kroatien
Länder außerhalb von Europa: Japan, Brasilien, Kanada, Ägypten, Indien, Mexiko, Kenia, Australien, Peru
Tiere im Wasser: Hai, Wal, Delfin, Karpfen, Qualle, Seestern, Krabbe, Aal, Tintenfisch, Seepferdchen
Dinge, die stinken: Mülleimer, Käse, Sportsocken, Fischmarkt, Stinktier, Auspuff, Faules Ei, Gülle
Eissorten: Vanille, Schokolade, Erdbeere, Zitrone, Pistazie, Stracciatella, Haselnuss, Mango, Walnuss
Dinge, die man verleiht und nie wiederbekommt: Kugelschreiber, Feuerzeug, Regenschirm, Buch, Tupperdose, Ladekabel
Schulfächer: Mathe, Deutsch, Englisch, Sport, Kunst, Biologie, Musik, Chemie, Erdkunde, Physik
Körperteile: Arm, Bein, Nase, Ohr, Knie, Finger, Bauch, Ellenbogen, Schulter, Zeh, Hals
Kosenamen für Verliebte: Schatz, Hase, Mausi, Bärchen, Liebling, Spatz, Schnucki, Engel
Flüsse: Rhein, Elbe, Donau, Spree, Main, Mosel, Nil, Themse, Oder, Weser, Isar
Brettspiele und Kartenspiele: Schach, Mühle, Dame, Halma, Skat, Rommé, Mau-Mau, Durak, Backgammon
Getränke: Wasser, Cola, Kaffee, Tee, Milch, Apfelsaft, Limonade, Kakao, Bier, Wein
Brotsorten und Brötchen: Schwarzbrot, Toast, Brezel, Baguette, Laugenstange, Schrippe, Knäckebrot, Zwiebelbrot
Käsesorten: Gouda, Emmentaler, Camembert, Feta, Mozzarella, Parmesan, Harzer, Brie, Edamer
Sachen mit Rädern: Fahrrad, Auto, Rollschuhe, Koffer, Kinderwagen, Zug, Skateboard, Bürostuhl, Traktor
Dinge, die man nachts hört: Eule, Kühlschrank, Schnarchen, Sirene, Regen, Wind, Nachbarn, Grillen
Blumen: Rose, Tulpe, Nelke, Sonnenblume, Veilchen, Lilie, Orchidee, Krokus, Dahlie, Margerite
Bäume: Eiche, Buche, Tanne, Birke, Kiefer, Linde, Ahorn, Kastanie, Weide, Fichte
Vögel: Amsel, Adler, Spatz, Taube, Meise, Pinguin, Storch, Papagei, Eule, Rabe, Schwan
Insekten: Biene, Ameise, Mücke, Käfer, Fliege, Wespe, Libelle, Heuschrecke, Marienkäfer, Hummel
Haustiere: Hund, Katze, Hamster, Wellensittich, Goldfisch, Meerschweinchen, Kaninchen, Schildkröte
Hunderassen: Dackel, Pudel, Boxer, Labrador, Mops, Beagle, Schäferhund, Dogge, Collie, Terrier
Werkzeuge: Hammer, Säge, Zange, Schraubenzieher, Bohrer, Feile, Wasserwaage, Axt, Meißel
Küchengeräte: Toaster, Mixer, Herd, Waffeleisen, Wasserkocher, Pfanne, Reibe, Backofen, Sieb
Dinge, die man falten kann: Papier, Handtuch, Hemd, Serviette, Landkarte, Zeitung, Klappstuhl, Regenschirm
Sachen, die man auf den Grill legt: Bratwurst, Steak, Maiskolben, Käse, Spieße, Zucchini, Paprika, Fisch
Süßigkeiten: Schokolade, Gummibärchen, Lakritz, Lutscher, Bonbon, Marzipan, Kaugummi, Nougat, Zuckerwatte
Wörter mit doppeltem S: Wasser, Tasse, Kissen, Messer, Schlüssel, Klasse, Sessel, Fass, Nuss
Wörter mit Ü: Tür, Schlüssel, Mütze, Übung, Küche, Würfel, Gemüse, Brücke, Müll, Hügel
Wörter, die mit „Z“ anfangen: Zebra, Zahn, Zitrone, Zug, Zaun, Zelt, Zeitung, Zucker, Zwerg, Zunge
Namen, die mit „M“ anfangen: Max, Maria, Martin, Mia, Moritz, Marlene, Michael, Monika, Mehmet, Mats
Namen mit vier Buchstaben: Anna, Otto, Emma, Finn, Lena, Paul, Kurt, Jana, Lisa, Tina
Dinge, die kleben: Honig, Kaugummi, Tapete, Pflaster, Klebeband, Harz, Briefmarke, Sirup
Dinge, die man im Keller findet: Spinnen, Marmelade, Fahrrad, Werkzeug, Kartoffeln, Alte Farbe, Umzugskarton, Schlitten
Gründe zu feiern: Geburtstag, Hochzeit, Silvester, Beförderung, Freitag, Neues Auto, Abitur, Taufe
Tänze: Walzer, Tango, Salsa, Polka, Foxtrott, Rumba, Ballett, Samba, Quickstepp
Kleidungsstücke: Hose, Hemd, Socke, Jacke, Rock, Mütze, Schal, Pullover, Unterhose, Krawatte
Sachen an einem Weihnachtsbaum: Kugeln, Lichter, Lametta, Stern, Strohstern, Zuckerstange, Kerzen, Engel
Dinge, die Kinder sammeln: Steine, Sticker, Kastanien, Muscheln, Murmeln, Autogramme, Stöcke, Karten
Dinge im Büro: Tacker, Locher, Drucker, Schreibtisch, Bildschirm, Kaffeemaschine, Kugelschreiber, Ordner
Dinge, die fliegen: Flugzeug, Vogel, Drachen, Ballon, Biene, Rakete, Frisbee, Hubschrauber, Schneeball
Dinge, die gelb sind: Banane, Sonne, Zitrone, Küken, Post, Butter, Gummiente, Sonnenblume, Mais
Dinge, die immer weg sind, wenn man sie braucht: Schlüssel, Fernbedienung, Brille, Stift, Schere, Ladekabel, Regenschirm
Gewürze: Salz, Pfeffer, Paprika, Curry, Zimt, Muskat, Oregano, Kümmel, Chili, Basilikum
Suppen und Eintöpfe: Linsensuppe, Gulaschsuppe, Kartoffelsuppe, Hühnersuppe, Erbsensuppe, Kürbissuppe, Tomatensuppe
Dinge mit Knöpfen: Hemd, Fahrstuhl, Fernbedienung, Radio, Waschmaschine, Jacke, Akkordeon, Telefon
Wörter, die sich auf „Haus“ reimen: Maus, Laus, Strauß, Klaus, Schmaus, Raus, Nikolaus, Applaus
Wörter, die sich auf „Tasche“ reimen: Flasche, Asche, Masche, Lasche, Wasche, Nasche
Dinge, die man im Urlaub vergisst: Zahnbürste, Ladekabel, Ausweis, Badehose, Sonnencreme, Socken, Schlafanzug
Sachen, die lauter sind als ein Staubsauger: Presslufthammer, Flugzeug, Sirene, Konzert, Kreissäge, Donner, Feuerwerk
Sachen, die im Wasser schwimmen: Boot, Ente, Holz, Eisberg, Korken, Luftmatratze, Seerose, Schwimmring
Krankheiten und Wehwehchen: Schnupfen, Husten, Masern, Hexenschuss, Bauchweh, Grippe, Muskelkater, Schluckauf
Tiere im Zoo: Löwe, Affe, Giraffe, Pinguin, Elefant, Tiger, Flamingo, Nashorn, Krokodil, Erdmännchen
Dinge, die man auf dem Spielplatz findet: Schaukel, Rutsche, Sandkasten, Wippe, Klettergerüst, Eimer, Schaufel, Karussell
Orte für ein erstes Date: Kino, Café, Park, Zoo, Restaurant, Eisdiele, Bowlingbahn, Museum, Weihnachtsmarkt
Dinge, die man auf dem Jahrmarkt findet: Karussell, Zuckerwatte, Riesenrad, Losbude, Geisterbahn, Autoscooter, Schießbude
Inseln: Sylt, Rügen, Mallorca, Kreta, Sizilien, Usedom, Teneriffa, Fehmarn, Island, Madagaskar
Tiere auf dem Bauernhof: Kuh, Schwein, Huhn, Ziege, Schaf, Pferd, Gans, Esel, Hahn, Ente
Möbel: Stuhl, Tisch, Sofa, Schrank, Bett, Regal, Kommode, Sessel, Hocker, Vitrine
Fortbewegungsmittel: Auto, Fahrrad, Zug, Bus, Schiff, Flugzeug, Roller, Straßenbahn, Kutsche, Schlitten
Sachen, die ein Pirat hat: Augenklappe, Holzbein, Schatzkarte, Säbel, Papagei, Schiff, Hakenhand, Rum
Sachen, die eine Hexe braucht: Besen, Kessel, Katze, Hut, Zauberbuch, Kröte, Kräuter, Warze
Dinge, die weich sind: Kissen, Watte, Teddy, Butter, Wolle, Marshmallow, Decke, Moos
Dinge, die kälter sind als dieses Zimmer: Eiswürfel, Schneemann, Nordpol, Gefriertruhe, Gletscher, Eis am Stiel, Winterwind
Gerichte mit Kartoffeln: Pommes, Püree, Kartoffelsalat, Bratkartoffeln, Rösti, Klöße, Gratin, Reibekuchen
Dinge aus Holz: Tisch, Zaun, Stuhl, Geige, Zahnstocher, Bleistift, Tür, Schachbrett, Fass
Dinge aus Glas: Fenster, Flasche, Vase, Brille, Spiegel, Glühbirne, Marmeladenglas, Aquarium
Verben für „gehen“: laufen, schlendern, rennen, schleichen, spazieren, marschieren, stapfen, trödeln, wandern
Sätze, die Eltern ständig sagen: Räum dein Zimmer auf, Hast du Hausaufgaben, Zieh eine Jacke an, Nicht in dem Ton, Es gibt gleich Essen
Sätze, die Lehrer ständig sagen: Ruhe bitte, Handy weg, Schlagt Seite zehn auf, Der Gong gilt nicht für euch, Wer hat die Hausaufgabe
Kuchen und Torten: Käsekuchen, Apfelkuchen, Marmorkuchen, Schwarzwälder Kirschtorte, Bienenstich, Streuselkuchen, Muffin, Sachertorte
Bundesländer: Bayern, Hessen, Sachsen, Thüringen, Saarland, Hamburg, Bremen, Brandenburg, Niedersachsen, Berlin
Dinge, die man anzünden kann: Kerze, Kamin, Streichholz, Lagerfeuer, Grill, Fackel, Wunderkerze, Räucherstäbchen
Dinge mit Stacheln: Igel, Kaktus, Rose, Kastanie, Seeigel, Stacheldraht, Brombeere, Distel
Was man bei einem Umzug braucht: Kartons, Helfer, Transporter, Klebeband, Pizza, Geduld, Decken, Sackkarre
Dinge, die Lärm machen: Trommel, Baustelle, Baby, Rasenmäher, Hupe, Wecker, Hund, Laubbläser
`).map(l => { const k = l.lastIndexOf(': '); return { k: l.slice(0, k), w: l.slice(k + 2).split(', ') }; });
})(globalThis.HZ);
