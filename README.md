# Kochatlas

Kochbuch-Web-App für die Familie. Sie läuft im Browser auf iPhone, Android und Computer, lässt sich auf den Home-Bildschirm legen und startet auch ohne Internet. Es gibt keine Anmeldung, und die App braucht keinen KI-Dienst.

Die App liegt auf GitHub Pages: https://4gf7f7twmh-max.github.io/I-dont-know/

Auf dem iPhone: Seite in Safari öffnen, Teilen antippen, „Zum Home-Bildschirm“ wählen.

## Was drin ist

- 193 eigene Rezepte mit 382 Anleitungen, getrennt nach Gerät (Herd, Ofen, Airfryer, Thermomix, Mikrowelle, Schnellkochtopf, Slow Cooker, Grill, Sous-vide). 24 davon sind Sterneküche, 18 eigene Kreationen, 18 schnelle Gerichte bis 25 Minuten.
- 4345 Rezepte aus Wikibooks: 647 aus dem deutschen Kochbuch, 3698 aus dem englischen Cookbook. Lizenz CC BY-SA 4.0, jede Rezeptseite verlinkt das Original. Namen, Zutaten und Zwischenüberschriften der englischen Rezepte sind mit eigenen Tabellen übersetzt, US-Maße in Gramm und Milliliter umgerechnet. Zubereitung, Beschreibung und Tipps hat ein Sprachmodell übersetzt. Das passiert einmal beim Erstellen der Daten, nicht in der App.
- Kochmodus im Vollbild mit gezeichneter Technik je Schritt, Temperatur, Ofenart, Thermomix-Stufe, Kerntemperatur und mehreren Timern. Ein unterbrochener Kochvorgang lässt sich fortsetzen.
- Geschätzter Preis pro Portion und für 4 Personen als Spanne vom Discounter bis zur Markenware. Grundlage ist eine eigene Preistabelle für deutsche Supermärkte (`js/prices.js`).
- Suche mit Tippfehlerhilfe und Ausschlüssen („Kuchen ohne Ei“), Filter nach Gerät, Zeit, Preis, Ernährung und Land, Resteküche (Zutaten eingeben, passende Rezepte sehen), Wochenplan mit gemeinsamer Einkaufsliste nach Abteilungen.
- Anrichtepläne für die Sterneküche und eine Anrichte-Schule mit 12 Techniken.
- Echte Fotos für alle eigenen und 3062 der Wikibooks-Rezepte. 799 davon gehören zum Rezept, die übrigen zeigen dasselbe Gericht aus Wikimedia Commons, Wikipedia oder Wikidata und sind als Beispielfoto gekennzeichnet. Rezepte ohne Foto zeigen ein Symbol.
- Eigene Rezepte mit Foto, Favoriten, Notizen und eine Sicherungsdatei für den Umzug auf ein anderes Gerät.

## Änderungen veröffentlichen

GitHub Pages zeigt den Stand des Zweigs `claude/cookbook-app-instructions-f2tgsf`. Vor jedem Hochladen von Hand:

```
node tools/release.js
node tests/run.js
```

`tools/release.js` trägt hinter jede Datei ihren Stand ein (`js/app.js?v=…`), schreibt die Dateiliste in `sw.js` und erzeugt unter `r/` je Rezept eine kleine Seite, damit geteilte Links in WhatsApp Foto und Namen zeigen. Ohne diesen Schritt bekommen Handys Änderungen an den Dateien nicht mit. Ausnahme ist `config.js`: Diese Datei kann man direkt auf GitHub ändern. Die App holt sie beim Öffnen im Hintergrund, beim Start danach gilt die Änderung.

`tests/run.js` prüft Daten, Mengenrechnung, Schritterkennung, Suche, Offline-Speicher, Server und klickt die Oberfläche mit Playwright durch. Ohne Playwright entfällt der Klicktest (`node tests/run.js ohne-browser`).

## Schnellstart auf dem eigenen Rechner

Node.js ab Version 18 installieren (nodejs.org), dann im Projektordner:

```
npm start
```

Die App läuft unter http://localhost:8080, inklusive Familien-Synchronisierung. Andere Geräte im selben WLAN erreichen sie über die IP-Adresse des Rechners, z. B. http://192.168.1.20:8080.

## Familien-Synchronisierung einrichten

Auf GitHub Pages bleibt die Einkaufsliste auf dem jeweiligen Gerät und lässt sich als Text oder Link teilen. Damit alle dieselbe Liste live sehen, braucht die App eine Stelle, die sie speichert. Es gibt zwei Wege.

### Weg 1: Eigener Kochatlas-Server

Der Server in `server/server.js` liefert die App aus und synchronisiert die Familienlisten. Er braucht nur Node.js, keine weiteren Pakete und keine Datenbank. Die Daten liegen als JSON-Dateien im Ordner `server-data/` (über `DATA_DIR` änderbar).

Mit Docker:

```
docker build -t kochatlas .
docker run -d -p 8080:8080 -v kochatlas-daten:/data --restart unless-stopped kochatlas
```

Geeignet sind zum Beispiel ein kleiner virtueller Server (ab etwa 4 Euro im Monat), ein Raspberry Pi oder ein NAS zu Hause. Für HTTPS einen Reverse-Proxy davorsetzen (Caddy oder nginx mit Let's Encrypt). HTTPS ist nötig, damit Handys die App installieren und offline nutzen können.

Beispiel Caddy, komplette Konfiguration:

```
kochatlas.example.de {
  reverse_proxy localhost:8080
}
```

Wichtig bei kostenlosen Hosting-Angeboten: Viele löschen die Festplatte bei jedem Neustart. Dann gehen die Familienlisten verloren. Den Ordner `DATA_DIR` auf ein dauerhaftes Laufwerk legen.

Einstellungen über Umgebungsvariablen:

| Variable | Bedeutung | Standard |
| --- | --- | --- |
| `PORT` | Port | 8080 |
| `HOST` | Adresse | 0.0.0.0 |
| `DATA_DIR` | Ordner für die Familiendaten | ./server-data |
| `CORS_ORIGIN` | erlaubte Herkunft, wenn die App woanders liegt als der Server | * |

Liegt die App auf einem anderen Host (z. B. GitHub Pages) als der Server, in `config.js` die Serveradresse eintragen: `server: 'https://kochatlas.example.de'`.

### Weg 2: Statisches Hosting plus Firebase (ohne eigenen Server)

Die App selbst ist eine statische Website und läuft auf GitHub Pages, Netlify, Cloudflare Pages oder jedem Webspace. Für die Familien-Synchronisierung übernimmt dann Google Firebase Firestore die Rolle des Servers. Der kostenlose Tarif reicht für viele Familien.

1. Unter console.firebase.google.com ein Projekt anlegen.
2. Firestore Database erstellen (Produktionsmodus, Region z. B. europe-west3 Frankfurt).
3. Unter Firestore > Regeln den Inhalt von `docs/firestore.rules` einfügen und veröffentlichen.
4. Unter Projekteinstellungen > Allgemein > Deine Apps eine Web-App hinzufügen und die angezeigte Konfiguration in `config.js` bei `firebase:` eintragen, zum Beispiel:

```js
window.KOCHATLAS_CONFIG = {
  sync: 'auto',
  server: '',
  firebase: { apiKey: '…', authDomain: '…', projectId: '…', appId: '…' }
};
```

5. `config.js` speichern. Wer die App nicht auf GitHub Pages betreibt, lädt den Projektordner ohne `server/`, `server-data/`, `tools/` und `tests/` hoch.

Hinweis: Die Firebase-Anbindung ist geschrieben, aber nicht mit einem echten Firebase-Projekt getestet. Der eigene Server (Weg 1) ist vollständig getestet.

## Sicherheit der Familien

Der 16-stellige Familiencode ist der Schlüssel zur Liste (etwa 80 Bit Zufall, nicht erratbar). Wer ihn kennt, kann die Liste lesen und schreiben. Es gibt keine Konten und keine Passwörter. Die Liste aller Familien ist nicht abrufbar. Der Server begrenzt Anfragen pro IP, Textlängen, Listengröße und Mitgliederzahl.

## Aufbau

```
index.html            Einstieg, lädt alle Skripte
config.js             Einstellungen für die Synchronisierung
sw.js                 Offline-Speicher
js/kern.js            Speicher, Hilfen, Blätter, stückweises Nachladen
js/daten.js           Rezepte laden, Suche, Filter, Vorschläge, Resteküche
js/mengen.js          Portionen, Einzahl und Mehrzahl, Einkaufsliste
js/schritte.js        Technik, Temperatur und Zeit aus Text erkennen
js/karten.js          Rezeptkarten, Fotos, Preise
js/start.js           Startseite und Entdecken
js/rezept.js          Rezeptseite, Teilen
js/kochen.js          Kochmodus und Timer
js/einkauf.js         Einkaufsliste und Familie
js/plan.js            Wochenplan und Resteküche
js/meine.js           eigene Rezepte, Einstellungen, Sicherung
js/welt.js            Länder und Anrichte-Schule
js/app.js             Seitenwechsel, Ereignisse, Aktualisierung
js/sync.js            Familien-Synchronisierung
js/animations.js      gezeichnete Techniken
js/plating.js         Anrichtepläne
js/devices.js, js/icons.js, js/prices.js   Geräte und Kategorien, Symbole, Preistabelle
data/*.js             eigene Rezepte, Fotos, Preise
data/web/             Wikibooks-Rezepte: Verzeichnis, Zutatenverzeichnis, 18 Pakete
r/                    Seiten für geteilte Links, erzeugt
fonts/                Manrope und Big Shoulders Display (SIL Open Font License)
server/               Kochatlas-Server mit Test
tests/                automatische Tests
tools/                Import, Übersetzung, Fotos, Preise, Veröffentlichung
docs/firestore.rules  Sicherheitsregeln für Firebase
```

Rezeptpakete und Fotos lädt die App erst, wenn sie gebraucht werden, und lange Listen baut sie nur rund um den sichtbaren Bereich auf. Das hält den Speicherbedarf auf dem iPhone niedrig. Deshalb verzichtet die Oberfläche auch auf Schatten, Filter und Daueranimationen.

## Rezepte ergänzen

Ein Rezept ist ein Objekt in einer der Dateien unter `data/`:

```js
R({
  id: 'mein-rezept', n: 'Name', c: 'pasta', k: 'Italien', d: 1, p: 4, v: 1,
  desc: 'Kurzbeschreibung',
  ing: ['400 g Spaghetti', '#Soße', '2 Knoblauchzehen'],
  prep: [['chop', 'Knoblauch hacken.']],
  m: {
    herd: { t: 20, s: [
      ['boil', 'Nudeln kochen.', { h: 'hoch', t: 9 }],
      ['flip', 'In der Soße schwenken.', { h: 'hoch', t: 1 }]
    ] },
    tm: { t: 25, s: [
      ['tm', 'Soße 5 Min./100 °C/Linkslauf/Stufe 1.', { t: 5, c: 100, l: true, s: 1 }]
    ] }
  }
});
```

Danach `node tools/release.js` laufen lassen. Ein Foto für das neue Rezept trägt `tools/add_photos.py` ein, den Preis `tools/build_search.js`.

Felder: `c` Kategorie (siehe `js/devices.js`), `d` Schwierigkeit 1 bis 3, `p` Portionen, `v` 0 = mit Fleisch/Fisch, 1 = vegetarisch, 2 = vegan. `prep` und `post` gelten für alle Geräte, `m` enthält die Schritte pro Gerät mit Gesamtzeit `t` in Minuten. Optional `plate` für einen Anrichte-Plan (Beispiele in `data/13-sterne.js`).

Ein Schritt ist `[technik, text, optionen]`. Optionen: `t` Minuten, `sec` Sekunden, `c` Temperatur in °C oder `'Varoma'`, `mo` Ofenmodus (`OU`, `U`, `G`, `UG`), `h` Herdhitze (`max`, `hoch`, `mittel`, `niedrig`), `s` Thermomix-Stufe (Zahl, `'teig'`, `'sanft'`), `l` Linkslauf, `k` Kerntemperatur, `w` Watt, `lvl` Slow-Cooker-Stufe, `p` Druckstufe, `i` Ofeninhalt (`cake`, `loaf`, `pizza`, `roast`, `tray`, `cookies`, `dish`).

## Wikibooks-Rezepte neu aufbereiten

```
python3 tools/refresh_wikibooks.py ORDNER --laden    # Wikitexte holen (de.json, en.json)
python3 tools/refresh_wikibooks.py ORDNER            # Zutaten, Portionen, Zeiten, Ernährung, Kategorien neu lesen
node tools/compute_prices.js                         # Portionen schätzen, Preise rechnen
node tools/compact_index.js                          # Bildpfade im Verzeichnis kürzen
node tools/build_search.js                           # Zutatenverzeichnis und Güte
node tools/release.js
```

Die Reihenfolge muss so bleiben. Übersetzungstabellen liegen in `tools/translations/` (englisch TAB deutsch): `names.tsv` Rezeptnamen, `cores.tsv` Zutaten, `preps.tsv` Zusätze wie „fein gehackt“, `heads.tsv` Zwischenüberschriften, `zeilen.tsv` ganze Zeilen. `namen_de.tsv` verbessert Tippfehler in deutschen Rezeptnamen. Fehlt ein Eintrag, nennt `refresh_wikibooks.py` ihn am Ende. 17 Seiten, die keine kochbaren Rezepte sind, stehen dort in der Liste `RAUS`.

Angaben, die im Original fehlen, schätzt das Skript: die Zeit aus Zubereitung und Kategorie (in der App mit „ca.“), die Portionen aus dem Gewicht der Zutaten.

## Fotos neu zuordnen

Die Bilder werden nicht kopiert, sondern direkt von der Quelle geladen (Wikimedia Commons, TheMealDB, Flickr über Openverse). Die Zuordnung läuft in fünf Schritten:

1. `tools/match_images.py`: zuerst das eigene Foto eines Wikibooks-Rezepts, sonst das Hauptfoto des Wikipedia-Artikels mit exakt passendem Namen.
2. `tools/match_images_more.py`: für die übrigen Rezepte Teile des Namens als Wikipedia-Artikel („Easy Chicken Curry with Rice“ → „Chicken curry“), angenommen nur, wenn die Kurzbeschreibung des Artikels ein Gericht nennt. Ein einzelnes Allgemeinwort wie „Soup“ oder „Kuchen“ reicht nicht. Danach eine Suche in Commons, bei der der Dateiname die wichtigen Wörter des Rezeptnamens enthalten muss.
3. `tools/photo_filter.py`: prüft die Treffer aus Schritt 2 und entfernt Fehlgriffe. Verworfen werden Artikel über Zutaten, Geräte oder Begriffe („Potato“, „Slow cooker“, „Wine“), Titel, die im Rezeptnamen nur hinter „with“ oder „mit“ stehen, Commons-Dateien ohne Essens-Kategorie oder in Kategorien für Personen, Orte, Tiere, Werbung usw., und Dateien, deren Name ein anderes Gericht als Hauptmotiv nennt. Eine kurze Handliste fängt Weiterleitungen auf ein falsches Gericht ab.
4. `tools/match_images_round3.py`: für die dann noch übrigen Rezepte Wikidata (gleicher Name, Beschreibung nennt ein Gericht), Commons mit dem englischen Namen (deutsche Rezepte über `tools/de_en_names.tsv`), TheMealDB und Openverse (Flickr und andere Plattformen, nur Creative-Commons- und gemeinfreie Fotos). Openverse erlaubt ohne Anmeldung 200 Anfragen am Tag; mit demselben Zwischenspeicher macht ein zweiter Lauf am nächsten Tag weiter. Die Prüfung aus Schritt 3 läuft am Ende automatisch.
5. `tools/fix_small_images.py`: stellt Fotos mit kleinem Original auf eine Vorschaugröße um, die Wikimedia ausliefert, und bereinigt Fotografennamen.

```
python3 tools/match_images.py builtin.json                  # Schritt 1, alles
python3 tools/match_images.py builtin.json --nur-eigene     # Schritt 1, nur die eigenen Rezepte
CACHE=cache.json MATCH_LOG=r2.json python3 tools/match_images_more.py   # Schritt 2
CACHE=cache.json python3 tools/photo_filter.py r2.json      # Schritt 3 (--trocken zeigt nur an)
CACHE=cache.json python3 tools/match_images_round3.py       # Schritt 4
python3 tools/fix_small_images.py                           # Schritt 5
```

`builtin.json` ist eine Liste `[[id, name], …]` der eigenen Rezepte. Für die eigenen Rezepte ohne passenden Wikipedia-Artikel sind die Fotos von Hand ausgesucht und stehen direkt in `data/images.js`.

Eigene Rezepte, die man in der App anlegt, bekommen ein Foto über den Editor. Es wird verkleinert und nur auf dem jeweiligen Gerät gespeichert.

## Hinweise

- Die eigenen Kreationen sind neue Kombinationen aus erprobten Techniken, als Ganzes nicht in einer Testküche nachgekocht.
- Thermomix-Angaben beziehen sich auf TM5 und TM6. Beim TM31 gehen höchstens 100 °C.
- Heißluftfritteusen heizen je nach Modell unterschiedlich. Die Zeiten sind Richtwerte.
- Thermomix ist eine Marke der Vorwerk SE & Co. KG. Diese App hat keine Verbindung zu Vorwerk.
- Internet-Rezepte: Autorinnen und Autoren von Wikibooks, Lizenz CC BY-SA 4.0.
- Fotos: Wikimedia Commons, TheMealDB und Fotoplattformen wie Flickr (über Openverse). Fotograf, Lizenz und Quelle stehen bei jedem Foto auf der Rezeptseite.
- Die eigenen Kreationen gibt es so nirgends als Foto. Sie zeigen ein Foto des nächstverwandten Gerichts, gekennzeichnet als „Ähnliches Gericht“ (bei den Miso-Karamell-Brownies zum Beispiel Brownies). Die Sterne-Teller zeigen Beispielfotos ähnlicher Teller, den genauen Aufbau zeigt der Anrichte-Plan.
