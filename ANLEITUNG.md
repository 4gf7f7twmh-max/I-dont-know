# Anleitung für Myzel

Myzel ist dein lokales Gedächtnis für KI-Assistenten. Alles liegt auf deinem Mac in `~/.myzel`: die Datenbank, die Notizen (Ordner `vault`), Sicherungen und das Protokoll der App. Nichts wird in eine Cloud geladen.

## Starten

Öffne Myzel aus dem Programme-Ordner oder über Spotlight. Das Fenster zu schließen beendet die App nicht, sie bleibt im Dock. Beenden mit ⌘Q. Im Menü kannst du „Beim Anmelden öffnen“ einschalten, dann startet Myzel nach jeder Anmeldung von selbst.

Dieselbe Oberfläche gibt es im Browser, wenn die App läuft: http://127.0.0.1:4747

## Die Reiter

| Kürzel | Reiter | Wofür |
|---|---|---|
| ⌘1 | Netz | alle Einträge als räumliches Netz, gruppiert nach Themen |
| ⌘2 | Fragen | eine Frage an einen Agenten stellen; Myzel gibt passendes Vorwissen mit |
| ⌘3 | Notizen | Markdown-Notizen mit `[[Links]]`, `#tags` und Vorschau |
| ⌘4 | Graph | Verbindungen zwischen Notizen |
| ⌘5 | Canvas | Notizen und Karten frei auf einer Fläche anordnen |
| ⌘6 | Ansichten | Tabellen über Notizen mit Filtern |
| ⌘7 | Gedächtnis | Einträge suchen, ansehen, bearbeiten |
| ⌘8 | Agenten | welche Assistenten verfügbar sind und wie viel sie genutzt wurden |
| ⌘9 | Pflege | Vorschläge für Bezüge, Duplikate und Aufräumregeln, alles rückgängig zu machen |
| | Erweiterungen | Plugins und Zugriffsprotokoll der Agenten |
| ⌘, | Einstellungen | Konfiguration |

⌘K sucht eine Notiz, ⌘P öffnet die Befehlsliste.

## Im Terminal

```bash
myzel suche "Greed Street"                 # suchen
myzel merke "Titel" "Inhalt" --projekt x   # etwas festhalten
myzel zeige <id>                           # einen Eintrag ganz anzeigen
myzel projekte                             # Projekte mit Anzahl der Einträge
myzel notiz neu "Ideen"                    # neue Notiz
myzel import datei.pdf                     # PDF, Markdown, Text, Webseite oder Chat-Export
myzel import --auto                        # Chats sofort einlesen statt auf die App zu warten
myzel sicherung voll                       # Datenbank und Notizen sichern
myzel --hilfe                              # alle Befehle
```

## Was schon drin ist

Myzel enthält deine Claude-Code-Gespräche, nach Vorhaben geordnet: Greed Street, DockBar, KnightRiderBar, GlowBar, mindOS, Pegelblick, Luxus-Design, Piano Quest und Myzel selbst. Zu jedem Vorhaben gibt es zusätzlich einen Eintrag mit dem Stand in Kurzform, dazu einen über deinen Mac.

## Mit Claude verbinden

Claude Desktop ist bereits verbunden. Frag dort zum Beispiel „Was weiß Myzel über Greed Street?“. Claude darf lesen und Neues ergänzen, aber nichts löschen und nichts sehen, was du als privat markiert hast. Nach einer Änderung an der Verbindung Claude Desktop einmal ganz beenden (⌘Q) und neu öffnen.

Claude Code im Terminal ist ebenfalls installiert und verbunden (`claude mcp list` zeigt „myzel“). Nach einer neuen Installation trägt `myzel mcp einrichten` Myzel wieder bei Claude Code, Codex und Antigravity ein; mit `--probelauf` siehst du vorher, was sich ändern würde.

## Chats von ChatGPT, Gemini und claude.ai übernehmen

ChatGPT und Gemini erlauben keinem Programm, deine Chats direkt abzuholen. Jeder Anbieter gibt sie aber als Export heraus. Myzel liest diese Exporte von selbst ein: beim Start der App und danach jede Stunde. Gesucht wird im Ordner Downloads und in `~/.myzel/eingang`. Du musst die ZIP-Datei nicht entpacken. Ein neuer Export später bringt nur die neuen und geänderten Gespräche dazu, nichts wird doppelt angelegt.

### ChatGPT

1. Auf chatgpt.com oder in der App: Profilbild, Einstellungen, Datenkontrollen, „Daten exportieren“, bestätigen.
2. OpenAI schickt eine E-Mail mit einem Download-Link. Der Link gilt nur begrenzt.
3. ZIP herunterladen, sie landet im Ordner Downloads. Fertig: Myzel nimmt sie beim nächsten Start auf, sofort mit `myzel import --auto`.

### Gemini

1. takeout.google.com öffnen und „Auswahl aufheben“ klicken.
2. Weiter unten „Meine Aktivitäten“ anhaken. Bei „Alle Aktivitätsdaten enthalten“ nur „Gemini Apps“ auswählen.
3. Bei „Mehrere Formate“ für die Aktivitätsdaten JSON statt HTML einstellen. Mit HTML kann Myzel die Datei nicht lesen.
4. „Nächster Schritt“, Dateityp ZIP, Größe 2 GB, „Export erstellen“. Google schickt eine E-Mail, die ZIP in Downloads speichern.

### Claude (claude.ai und Claude-App)

1. Auf claude.ai: Einstellungen, Datenschutz, „Daten exportieren“.
2. ZIP aus der E-Mail herunterladen, Myzel übernimmt den Rest.

Die Chats landen im Projekt „allgemein“ und tragen als Quelle chatgpt, gemini oder claude. Ein anderes Standardprojekt stellst du in `~/.myzel/config.json` mit `"projekt": "<name>"` ein.

### Ohne Export: die Browser-Erweiterung für Chrome

Mit der Erweiterung landen Chats aus ChatGPT, Gemini und Claude direkt beim Chatten in Myzel. Das klappt, sobald eine Antwort fertig ist, ein Export ist nicht nötig. Einmal einrichten:

1. In Myzel im App-Menü „Browser-Erweiterung einrichten …“ wählen und „Chrome und Ordner öffnen“ klicken. Der Schlüssel liegt danach in der Zwischenablage.
2. In Chrome auf der Seite chrome://extensions oben rechts den Entwicklermodus einschalten.
3. „Entpackte Erweiterung laden“ klicken und den Ordner `~/.myzel/erweiterung` wählen. Mit ⇧⌘. zeigt der Dateidialog versteckte Ordner.
4. Die Optionen öffnen sich: Schlüssel mit ⌘V einfügen, „Verbindung prüfen“ klicken.

Ab dann gilt: Ein Klick auf das Myzel-Symbol in der Chrome-Leiste speichert das offene Gespräch sofort. Markierten Text auf jeder Seite speicherst du mit Rechtsklick, „Markierung in Myzel speichern“. Ein grüner Haken am Symbol heißt gespeichert. Ein rotes Ausrufezeichen heißt, dass Myzel nicht läuft oder der Schlüssel falsch ist. Ändern ChatGPT, Gemini oder Claude den Aufbau ihrer Seiten, findet die Erweiterung die Nachrichten eventuell nicht mehr. Dann bleibt der Export als Weg. Nach einem Update der App den Menüpunkt erneut wählen und in chrome://extensions bei Myzel auf „Neu laden“ klicken.

### ChatGPT und Gemini als Agenten

Damit Myzel selbst Fragen an diese Dienste stellen kann und sie das Gedächtnis nutzen, brauchen sie ihre Kommandozeilen. Für ChatGPT ist das Codex. Es ist installiert und eingetragen, es fehlt nur deine Anmeldung: `CODEX_HOME=~/.myzel/codex/konto1 codex login`. Für Gemini ist es die Antigravity-CLI `agy`. Danach `myzel mcp einrichten` und `myzel agenten`, um zu sehen, ob Myzel sie findet. Wie die Anmeldung bei einem Dienst genau abläuft, entscheidet der Anbieter und kann sich ändern.

Ohne Kommandozeile geht es von Hand: Im Reiter Fragen den Agenten „manuell“ wählen. Myzel kopiert die Frage samt Vorwissen, du fügst sie bei ChatGPT, Gemini oder Perplexity ein und die Antwort zurück. Dann wird auch die Antwort gespeichert.

## Datenschutz und Sicherung

Einträge mit `--privat` werden verschlüsselt gespeichert. Agenten sehen sie nur, wenn du es in den Rechten ausdrücklich erlaubst (`myzel rechte`). Jeder Zugriff eines Agenten steht im Protokoll (`myzel protokoll`).

Myzel legt regelmäßig selbst Vollsicherungen an. Zurückholen mit `myzel sicherung liste` und `myzel wiederherstellen <name>`; das wird beim nächsten Start eingespielt.

## Wenn etwas nicht geht

- Die App startet nicht oder findet keine Agenten: `~/.myzel/app.log` ansehen, dort stehen die gefundenen Programme und die Ergebnisse des automatischen Imports.
- Claude Desktop sieht Myzel nicht: `~/Library/Logs/Claude/mcp-server-myzel.log` ansehen, Claude Desktop ganz beenden und neu öffnen.
- Ein Export wird nicht übernommen: `myzel import --auto --alle` ausführen und die Meldungen lesen. Bei Gemini prüfen, ob JSON statt HTML gewählt war.
