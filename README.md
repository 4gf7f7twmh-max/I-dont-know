# Hinterzimmer

43 Spiele im Browser, jeder am eigenen Handy. Acht Kartenspiele auf einem 3D-Tisch, dazu Partyspiele, Ratespiele und Würfelspiele. Es braucht kein Konto und keine Installation. Die Seite ist eine einzige Datei von rund 1,4 MB.

## Online spielen

https://htmlpreview.github.io/?https://github.com/4gf7f7twmh-max/I-dont-know/blob/claude/quirky-ramanujan-h1vsfx/public/index.html

htmlpreview.github.io lädt die Datei direkt aus diesem Repository. Neue Commits auf dem Branch sind nach etwa fünf Minuten online.

1. Eine Person tippt auf „Mit Freunden spielen“ und schickt den Link mit „Einladen“ in die Gruppe. Den QR-Code oder den vierstelligen Raumcode gibt es auch.
2. Die anderen öffnen den Link und sind im Raum. Freie Plätze lassen sich mit Computergegnern füllen.
3. Vor jedem Spiel, das jemand noch nicht kennt, erklärt es der Wirt in einem kurzen Film. Die Regeln stehen immer hinter dem Fragezeichen oben.

Wer die Seite neu lädt oder kurz kein Netz hat, landet wieder am selben Platz. In der Zwischenzeit spielt der Computer weiter.

## Die Spiele

Karten: Durak, Mau-Mau, Präsident, Stiche raten, Schwimmen, Lügen, Poker, Blackjack.

Party: Wahrheit oder Pflicht, Ich hab noch nie, Wer würde eher, Heiße Kartoffel, Reise nach Jerusalem, Hütchenspiel, Topfschlagen, Tauziehen, Zwei wahr eins gelogen, Wer war’s, Busfahrer, Bingo, Falscher Fuffziger, Werwolf, Scharade.

Grips: Entweder oder, Wer bin ich, Wackelstuhl, Teekesselchen, Käsekästchen, Schiffe versenken, Pärchen, Koffer packen, Kneipenquiz, Pi mal Daumen, Flunkerlexikon, Zwei Dumme ein Gedanke, Stadt Land Fluss, Kritzelei, Stille Post.

Würfel und Reflexe: Schnick Schnack Schnuck, Mäxchen, Zehntausend, Lügenbecher, Kneipensport.

Die meisten Spiele gehen mit bis zu 20 Leuten. Wo weniger passen, steht es auf dem Plakat. Beim Spieleabend stellt ihr mehrere Spiele zusammen, die Punkte werden addiert und am Ende gibt es eine Siegerehrung.

Das Stammtischbuch (oben rechts hinter dem Kronkorken) schreibt mit, wer wie oft gewonnen hat und wer der Durak war, sobald mindestens zwei Menschen mitspielen. Es liegt nur auf dem eigenen Handy. Vom 1. Dezember bis 6. Januar hängt im Startraum eine Lichterkette, abschaltbar in den Einstellungen.

Beim Poker und Blackjack geht es um Spielchips ohne Geldwert.

## Wie es ohne Server funktioniert

Das Handy des Gastgebers führt den Raum und prüft jeden Zug. Die anderen verbinden sich direkt mit ihm (WebRTC). Klappt das im Mobilfunknetz nicht, laufen die Nachrichten über ein öffentliches MQTT-Relay: broker.hivemq.com, broker.emqx.io oder test.mosquitto.org, je nachdem, welches schneller antwortet. Alle Nachrichten sind zwischen den Handys verschlüsselt (ECDH P-256 und AES-GCM), das Relay kann weder Karten noch Namen lesen.

Ein zweites Handy bekommt laufend eine Sicherung des Spielstands. Geht der Gastgeber, übernimmt es sofort. Bricht seine Verbindung ohne Abschied ab, dauert das rund zehn Sekunden.

Die Relays sind kostenlose Dienste ohne Zusage. Sind alle drei gestört, kommt kein Raum zustande. Gegen den Computer lässt sich trotzdem spielen.

## Lokal starten

Node.js 18 oder neuer:

```
npm install
npm start
```

Danach läuft das Spiel auf http://localhost:3000. Im selben WLAN spielen die anderen über die IP-Adresse des Rechners mit. Läuft die Seite über `server.js`, führt der Server die Räume, und niemand muss sein Handy offen lassen. Die Seite erkennt das selbst.

Für einen eigenen Server im Netz liegt eine `render.yaml` bei: auf https://render.com anmelden, „New“ und „Blueprint“ wählen, dieses Repository aussuchen.

## Entwickeln

`node build.js` baut aus `src/` die eine Datei `public/index.html`. Fremder Code steckt nicht darin, bis auf die Schriften Grenze, Grenze Gotisch und Barlow (SIL Open Font License).

- `src/games/`: Regeln und Computergegner, je Spiel eine Datei
- `src/look/`: Aussehen und Bedienung der Partyspiele
- `src/content/`: Fragen, Wörter und Aufgaben
- `src/room.js`, `src/net.js`: Raum und Verbindung
- `src/gfx.js`, `src/mesh.js`, `src/table.js`: 3D-Tisch, Gegenstände, Karten
- `src/guides.js`: die Erklärfilme
- `src/musik.js`, `src/audio.js`: Musikbox und Geräusche, alles im Gerät erzeugt

Ein neues Partyspiel braucht `src/games/<id>.js`, `src/look/<id>.js`, einen Film in `src/guides.js`, Farben und Zeichen in `src/art/signs.js` und einen Eintrag in `src/list.js`.

`npm test` spielt alle Spiele mit Computergegnern durch und prüft Regeln, Raum und Server. Einzelne Partyspiele: `node test/party.js 10 huetchen,topf`.
