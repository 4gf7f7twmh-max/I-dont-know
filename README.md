# Durak

Durak als Web-Spiel für 2 bis 20 Leute. Jeder spielt am eigenen Handy im Browser, eine App muss niemand installieren.

## So spielt ihr

1. Eine Person öffnet die Seite, gibt ihren Namen ein und tippt auf „Neuen Raum erstellen“.
2. Mit „Einladungslink teilen“ geht der Link per WhatsApp, Signal usw. an die anderen. Alternativ tippen sie den vierstelligen Raumcode ein.
3. Wenn alle drin sind, startet der Gastgeber das Spiel.

Handkarte antippen wählt sie aus, ein zweites Antippen spielt sie. Als Verteidiger tippst du erst deine Karte und dann die Tischkarte, die du schlagen willst. Wer die Seite neu lädt oder kurz die Verbindung verliert, landet automatisch wieder im selben Spiel.

Gespielt wird Podkidnoy (alle dürfen dazulegen), Verschieben (Perevodnoy) lässt sich in der Lobby einschalten. Bis 6 Spieler mit 36 Karten, bis 8 mit 52, darüber mit mehreren Decks. Die Regeln stehen auch im Spiel unter „Spielregeln“.

## Online spielen

Das Spiel ist hier erreichbar, ohne eigenen Server:

https://htmlpreview.github.io/?https://github.com/4gf7f7twmh-max/I-dont-know/blob/claude/quirky-ramanujan-h1vsfx/public/index.html

htmlpreview.github.io lädt die Dateien direkt aus diesem Repository. Neue Commits auf dem Branch sind nach etwa fünf Minuten online. Einladungslinks hängen den Raumcode hinter ein #, zum Beispiel `…/index.html#r=ABCD&b=0`.

So funktioniert es ohne Server: Das Handy des Gastgebers führt den Raum und prüft alle Züge. Die anderen Handys schicken ihre Züge über ein öffentliches MQTT-Relay (broker.emqx.io, ersatzweise broker.hivemq.com) an den Gastgeber. Jede Nachricht ist Ende-zu-Ende verschlüsselt (ECDH P-256 und AES-GCM), das Relay sieht also weder Karten noch Namen. Daraus folgt eine Einschränkung: Der Gastgeber muss die Seite offen lassen. Schließt er sie oder sperrt er das Handy, pausiert das Spiel, bis er zurück ist. Der Spielstand bleibt dabei auf seinem Handy gespeichert.

## Lokal starten

Node.js 18 oder neuer:

```
npm install
npm start
```

Danach läuft das Spiel auf http://localhost:3000. Im selben WLAN können die anderen über die IP-Adresse des Rechners mitspielen, zum Beispiel http://192.168.178.20:3000.

## Mit eigenem Server (kostenlos bei Render)

Läuft die Seite über `server.js`, verwaltet der Server die Räume und der Gastgeber muss nicht online bleiben. Die Seite erkennt das automatisch.

1. Auf https://render.com mit dem GitHub-Konto anmelden.
2. „New“ und dann „Blueprint“ wählen, dieses Repository auswählen. Render liest die Datei `render.yaml` und richtet alles ein.
3. Nach ein paar Minuten gibt es eine Adresse wie https://durak-xxxx.onrender.com. Die an Freunde schicken, fertig.

Der kostenlose Render-Tarif legt den Server nach etwa 15 Minuten ohne Besucher schlafen. Der erste Aufruf danach dauert dann rund eine halbe Minute. Laufende Räume gehen dabei verloren, während eines Spiels passiert das nicht, weil die Verbindungen offen sind.

Jeder andere Anbieter, der Node.js mit WebSockets ausführt (Railway, Fly.io, ein eigener Server), funktioniert genauso: `npm install`, dann `npm start`. Der Port kommt aus der Umgebungsvariable `PORT`.

## Dateien

- `public/game.js`: Spielregeln
- `public/room.js`: Raumverwaltung, läuft im Node-Server oder im Browser des Gastgebers
- `public/net.js`: Verbindung über WebSocket (eigener Server) oder verschlüsseltes MQTT-Relay (ohne Server)
- `public/app.js`, `style.css`, `index.html`: Oberfläche
- `public/vendor/mqtt.min.js`: MQTT.js 5.18.0
- `server.js`: optionaler Node-Server
