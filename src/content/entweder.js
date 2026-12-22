(function (HZ) {
'use strict';
// Zwei Möglichkeiten je Zeile, getrennt durch einen senkrechten Strich
HZ.content.entweder = HZ.lines(`
Berge|Meer
Hund|Katze
Nie wieder Käse|Nie wieder Schokolade
Immer zu früh|Immer zu spät
Fliegen können|Unsichtbar sein
Pommes mit Ketchup|Pommes mit Mayo
Eine Woche ohne Handy|Eine Woche ohne warmes Wasser
In die Vergangenheit reisen|In die Zukunft reisen
Zelten|Hotel
Süß|Salzig
Nur noch flüstern|Nur noch schreien
Frühaufsteher|Nachteule
Im Sommer frieren|Im Winter schwitzen
Pizza|Döner
Nie wieder Musik|Nie wieder Filme
Tausend Freunde|Ein einziger bester Freund
Immer die Wahrheit sagen müssen|Immer lügen müssen
Kaffee|Tee
Mit Tieren reden|Alle Sprachen sprechen
Reich und unbekannt|Berühmt und pleite
Ohne Ellenbogen leben|Ohne Knie leben
Kartoffelsalat mit Mayo|Kartoffelsalat mit Brühe
Dusche|Badewanne
Ein Pferd so groß wie eine Ente|Eine Ente so groß wie ein Pferd
Anrufen|Schreiben
Zwei Stunden Stau|Zwei Stunden Zugverspätung
Für immer Montag|Für immer Februar
Stadt|Dorf
Nie wieder Brot|Nie wieder Nudeln
Jeden Tag dasselbe Essen|Jeden Tag etwas, das du nicht kennst
Achterbahn|Geisterbahn
Mit den Fingern essen, immer|Mit Stäbchen essen, immer
Dein Handy zeigt allen deine Suchanfragen|Dein Handy zeigt allen deine Fotos
Vorne im Bus|Hinten im Bus
Rückwärts laufen, einen Tag lang|Auf einem Bein hüpfen, eine Stunde lang
Glühwein|Eis
Spinne im Bett|Schlange im Bad
Sofa|Tanzfläche
Ein Jahr allein auf einer Insel|Ein Jahr mit zwanzig Leuten in einer Wohnung
Buch|Film
Popcorn süß|Popcorn salzig
Klugscheißer am Tisch|Schnarcher im Zimmer
Drei Wünsche heute|Zehn Wünsche in zehn Jahren
Immer nass|Immer hungrig
Tattoo im Gesicht|Glatze für immer
Fenster|Gang
Sport machen|Sport schauen
Nie wieder putzen|Nie wieder kochen
Das eigene Todesdatum kennen|Die eigene Todesursache kennen
Ananas auf der Pizza|Rosinen im Kuchen
Mit dem Rad zur Arbeit|Mit dem Boot zur Arbeit
Ein Tag als Vogel|Ein Tag als Fisch
Socken in Sandalen|Mütze im Hochsommer
Einen Song für immer|Nie wieder denselben Song
Alles vergessen|Alles merken
Immer Rückenwind|Immer grüne Ampeln
Eine Million sofort|Zehntausend jeden Monat, ein Leben lang
Weihnachten|Geburtstag
Unter Wasser atmen|Durch Wände gehen
Zahnarzt|Steuererklärung
Leberkäse|Currywurst
Alles doppelt so schnell machen|Nur halb so viel schlafen müssen
Ohne Internet|Ohne Auto, Bus und Bahn
Fünf Kinder|Keine Kinder
Knoblauch in jedem Essen|Zimt in jedem Essen
Mit dem Chef in die Sauna|Mit der Familie zum Speeddating
Nach Hause gehen, wenn es am schönsten ist|Bleiben, bis das Licht angeht
Vampir|Werwolf
Wasser aus dem Hahn|Wasser aus der Flasche
Ein fliegendes Fahrrad|Ein sprechendes Auto
Zehn Minuten früher da|Gar nicht gekommen
Nur noch weiße Kleidung|Nur noch neonfarbene Kleidung
Klavier spielen können|Gitarre spielen können
Rolltreppe|Fahrstuhl
Den ersten Pfannkuchen essen|Den letzten Pfannkuchen essen
Peinliches Foto als Profilbild|Peinliches Lied als Klingelton
Mit einem Clown wohnen|Mit einem Pantomimen wohnen
Zehn Jahre jünger|Zehn Zentimeter größer
Alle Filme mit Happy End|Alle Filme mit Überraschung am Ende
Immer ein Lied im Kopf|Immer ein Stein im Schuh
Karneval|Silvester
Im Regen tanzen|Im Schnee schlafen
Astronaut|Tiefseetaucher
Alles auf der Welt probieren|Nie wieder Bauchschmerzen
Zwiebel roh essen|Zitrone samt Schale essen
Schlafen im Sitzen|Essen im Liegen
Fernbedienung für Menschen|Rückspultaste fürs Leben
Ketchup selbst gemacht|Ketchup aus der Flasche
Mit Oma in den Club|Mit dem Chef ins Karaoke
Nur noch Barfuß|Nur noch Gummistiefel
Nudelsalat|Nudelauflauf
Den Traumjob ohne Geld|Den Langweilerjob mit viel Geld
Gedanken lesen|Gedanken verstecken
Drache als Haustier|Einhorn als Haustier
Fünf Stunden wandern|Fünf Stunden Möbel aufbauen
Croissant|Brezel
Achtzig Jahre im selben Haus|Jedes Jahr umziehen
Immer gewinnen, aber keiner klatscht|Immer verlieren, aber alle jubeln
`).map(s => s.split('|'));
})(globalThis.HZ);
