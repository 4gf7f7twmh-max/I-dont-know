# Sediment

Ein lokales zweites Gehirn, das sich selbst ordnet. Notizen, Dateien und KI-Gespräche kommen herein, Sediment vergibt Schlagwörter, bildet Ordner, verknüpft Verwandtes und zeigt alles als dreidimensionalen Kern.

## Starten

Einfach: `sediment/index.html` im Browser öffnen. Es braucht keine Installation. Alle Daten liegen in der IndexedDB des Browsers.

Mit Claude-Abo: Node.js (ab 18) installieren und im Ordner `sediment` `node server/sediment-server.js` (oder `npm start`) ausführen. Der Browser öffnet `http://localhost:4321`. Der Server hat keine Abhängigkeiten.

Ins Internet geht die App nur für die Schriften (Google Fonts) und, wenn ein API-Schlüssel hinterlegt ist, für Anfragen an die Claude-API.

## Mit Claude Pro oder Max verbinden

Sediment bringt einen MCP-Server mit. Claude Desktop und Claude Code, beide im Abo enthalten, verbinden sich damit und steuern Sediment über dieselben 83 Werkzeuge wie das Chatfeld der App. Ein API-Schlüssel ist dafür nicht nötig.

Claude Desktop, Datei `claude_desktop_config.json` (Einstellungen, Entwickler, Konfiguration bearbeiten):

```json
{
  "mcpServers": {
    "sediment": { "command": "node", "args": ["/PFAD/ZU/sediment/server/sediment-server.js", "--mcp"] }
  }
}
```

Claude Code:

```
claude mcp add sediment -- node "/PFAD/ZU/sediment/server/sediment-server.js" --mcp
```

Unter „Mehr“ zeigt die App beides mit dem richtigen Pfad zum Kopieren an.

Ablauf: Claude ruft ein Werkzeug auf, der MCP-Prozess reicht es an den lokalen Server weiter, der schickt es an die geöffnete Sediment-Seite, dort läuft es auf deinen Daten. Ist die Seite zu, öffnet der Server sie. Der Server hört nur auf 127.0.0.1, nimmt API-Anfragen nur vom eigenen Ursprung an und Werkzeugaufrufe nur mit einem Token aus `~/.sediment/bridge-token`.

Hinweis: Der Browser trennt Daten nach Adresse. Wer vorher die Datei-Version genutzt hat, exportiert dort eine Sicherung und spielt sie unter `http://localhost:4321` über „Hinzufügen“ ein.

## Ansichten

- Kern: jeder Eintrag ist ein Punkt. Die Richtung zeigt den Ordner, der Abstand zur Mitte das Alter (innen alt, außen neu). KI-Gespräche kreisen als Ring. Ziehen dreht, Mausrad zoomt, Klick öffnet.
- Netz: alle Einträge als Kräftegraph, verbunden nach Ähnlichkeit oder nur über [[Verweise]].
- Notizen: alle Einträge mit Filter, sieben Sortierungen, Mehrfachauswahl, Farbmarkierung und Archiv (`ist:archiviert`). Alt+N öffnet von überall eine Schnellnotiz.
- Schreiben: neue Notiz oder neue Version einer bestehenden, mit eigenen Vorlagen, Fokus-Timer und ähnlichen Einträgen schon beim Tippen. Eine Stilprüfung zeigt Füllwörter, Sätze über 30 Wörter und Wiederholungen. Ein Text kann als Zeitkapsel bis zu einem Datum verschlossen werden. Textbausteine wie `;gruss` werden beim Tippen ersetzt, eine Zeile `Ziel: 800 Wörter` zeigt den Fortschritt, und `19,99*3=` rechnet beim Tippen. `![[Titel]]` bettet einen anderen Eintrag ein, `[[Titel#Abschnitt]]` verweist auf eine Überschrift.
- Zeitachse: Aktivität der letzten 52 Wochen, darunter die Einträge nach Tagen.
- Tabellen: zwei Eigenschaften auf den Achsen (Ordner, Monat, Jahr, Wochentag, Tageszeit, Quelle, Bereich, Schlagwort), eine dritte als Filter, zehn Formen (Zahlen, Wärmebild, Balken, Linien, Blasen, Wellen, Ring, Kacheln, Netz, Rangliste), vier Kennzahlen (Anzahl, Wörter, Wörter je Eintrag, Anteil).
- Lebende Akten: eine Seite pro Ordner mit Stand, Themen, offenen Fragen und Aufgaben, jeweils mit Quellenangabe. Als Markdown exportierbar.
- Aufgaben: alle Zeilen mit `- [ ]` aus allen Notizen, abhakbar, mit Fälligkeit über `@2026-12-10` oder `@10.12.`, Priorität mit `!!!`, Wiederholung mit `@wöchentlich` und Export als Kalenderdatei, dazu offene Fragen.
- Tafel: Einträge als Karten in Spalten nach einem Schlagwort-Schema (etwa Status: offen, laufend, erledigt). Ziehen ändert den Wert.
- Lernkarten: jede Zeile `Frage :: Antwort` ist eine Karte, wiederholt nach einem einfachen Abstandsplan. Zeilen wie `Begriff: Erklärung` schlägt Sediment als Karten vor.
- Kalender: Monatsansicht mit Einträgen je Tag, fälligen Aufgaben und Wiedervorlagen, dazu ein Wochenrückblick als Notiz und Gewohnheiten mit 30-Tage-Raster und Serie.
- Notizen: als Karten, als sortierbare Tabelle oder als Bildergalerie. Der Bestandscheck unter „Mehr“ findet Verweise ins Leere, fast leere Notizen und gleiche Titel.
- Fundstücke: Namen mit Anrede oder als @Name, Links nach Website, Zitate, E-Mail-Adressen, Telefonnummern, Orte und Abkürzungen.
- Statistik: Kennzahlen, Serien, Verlauf pro Monat, Verteilung nach Ordner, Quelle, Wochentag und Tageszeit, Jahreskalender, Stimmungsverlauf aus Zeilen wie `Stimmung: 4`.
- Hinzufügen: ChatGPT- und Claude-Export (`conversations.json`), Claude-Code- und Codex-Verläufe (`.jsonl`), Gemini aus Google Takeout, Evernote (`.enex`), Google Keep, WhatsApp (`.txt`), Telegram (`result.json`), X/Twitter (`tweets.js`), Mastodon (`outbox.json`), Browser-Lesezeichen, Kalender (`.ics`), Readwise, Anki, Notion, Obsidian Canvas, Simplenote, Jupyter, Pocket, Goodreads, Untertitel (`.srt`, `.vtt`), E-Mails (`.eml`), Kontakte (`.vcf`), RSS und Atom, Joplin, TiddlyWiki, Zotero, Discord, Slack, Messenger und Instagram, Day One, Roam (JSON), Word (`.docx`), OpenDocument (`.odt`), EPUB, Google Tasks, Todoist, Trello, Instapaper, Raindrop, Letterboxd, Kindle-Notizbuch (HTML), Kindle (`My Clippings.txt`), OPML, CSV, HTML, Markdown/Text einzeln oder als Ordner, ZIP-Archive mit all dem, Sediment-Sicherung (auch verschlüsselt).
- Mehr: API-Schlüssel und Modell, 7 Themen, 7 Paletten, Schriftgröße, Ordner und Bereiche, Schlagwort-Schemata, eigene Schlagwörter umbenennen oder entfernen, Duplikate, Live-Aufzeichnung und Ordnerabgleich, Ausschlussregeln, SHA-256-Fingerabdruck, Suchen und Ersetzen über alle Notizen, Exporte (JSON, Markdown, CSV, ICS, PNG, eine HTML-Seite, OPML, ein Ordner als ZIP).

## Suchen und Tastatur

Strg K (Cmd K) öffnet die Befehlspalette. Das Filterfeld unter „Notizen“ und die Palette verstehen Operatoren, etwa `ordner:geige nach:2026-03 hat:frage -ist:chat` oder `#sauerteig wörter:>200`. Suchen lassen sich in der Seitenleiste speichern. `?` zeigt alle Tastenkürzel. Die vollständige Liste steht in [FUNKTIONEN.md](FUNKTIONEN.md).

## Live-Aufzeichnung, Ordnerabgleich, Sicherung

Nur wenn Sediment mit `npm start` läuft. Unter „Mehr“:

- Live-Aufzeichnung beobachtet `~/.claude/projects` und `~/.codex/sessions` alle drei Sekunden. Neue Sitzungen kommen als Eintrag dazu, laufende werden ergänzt.
- Ordnerabgleich schreibt jede Notiz als Markdown-Datei mit `sediment_id` in einen Ordner unterhalb deines Benutzerordners, etwa einen Obsidian-Tresor. Änderungen dort werden zu neuen Versionen, neue Dateien zu neuen Einträgen. Gelöschte Dateien löschen nichts in Sediment.
- Einmal am Tag wird eine Sicherung nach `~/.sediment/backups` geschrieben, die letzten 14 bleiben.

## Deine KI

Das Panel rechts steuert die App. Ohne API-Schlüssel versteht es einfache deutsche Befehle, zum Beispiel:

- „Zeig mir alles über die Masterarbeit aus dem Frühling“
- „Tabelle Ordner nach Monat als Wellen“
- „Öffne die Zeitachse im Oktober“
- „Wann habe ich zuerst über X geschrieben?“
- „Die Ordner A und B sind dasselbe Projekt“
- „Benenne A in B um“, „Bilde meine Ordner“
- „Das ist nicht meins“ (bei geöffnetem Eintrag)
- „Es sollte 400 heißen, nicht 4.000“ (bei geöffnetem Eintrag)
- „Lass meine Nachrichten aus ChatGPT raus“
- „Bring meine Akten auf Stand“, „Rückgängig“
- „Statistik“, „Heute vor einem Jahr“, „Finde Duplikate“
- „Notiere: …“, „Hefte das an“, „filter ordner:geige hat:frage“

Optional: Mit einem eigenen Anthropic-API-Schlüssel (unter „Mehr“, getrennt vom Abo abgerechnet) antwortet Claude direkt im Chatfeld der App, über das offizielle JavaScript-SDK. Der Schlüssel bleibt im Browser.

## Sperre und Verschlüsselung

Unter „Mehr“ lässt sich eine PIN setzen, die die Oberfläche sperrt, auch automatisch nach einer Weile ohne Eingabe. Die PIN verschlüsselt die Daten im Browser nicht. Eine Kopie, die ohne Passwort niemand lesen kann, ist die verschlüsselte Sicherung (AES-256-GCM, Schlüssel per PBKDF2 aus dem Passwort). Sie wird unter „Hinzufügen“ wieder eingespielt.

## Private Einträge

Ein Eintrag, den du im Eintragsfeld als „Privat“ markierst, bleibt für Claude unsichtbar: Suche, Lesen und Ändern über die Claude-API, Claude Desktop oder Claude Code finden ihn nicht. Im lokalen Modus und in der App selbst bleibt er normal sichtbar.

## Datenmodell

Originale werden nie verändert. Jede Bearbeitung oder Korrektur legt eine neue Version an. Alles, was die Maschine ableitet (Ordner, Schlagwörter, Akten), liegt getrennt vom Original und ist mit „automatisch“, „von deiner KI“ oder „von dir“ markiert. Jede Änderung lässt sich rückgängig machen.

## Dateien

- `js/store.js`: Speicher, Versionen, Rückgängig
- `js/analyze.js`: TF-IDF, Schlagwörter, Ähnlichkeit, Ordnerbildung
- `js/importers.js`: Importformate
- `js/kern.js`: 3D-Darstellung
- `js/table.js`: Tabellen-Baukasten
- `js/tools.js`: Werkzeugliste (App und MCP)
- `js/ai.js`: Ausführung der Werkzeuge, lokale Befehle, Claude-API
- `server/sediment-server.js`: lokaler Server und MCP-Server
- `js/demo.js`: Beispieldaten
- `js/app.js`: Oberfläche
- `js/x-query.js`: Suchoperatoren, gespeicherte Suchen, Anheften, eigene Schlagwörter, Befehlspalette, Tastenkürzel
- `js/x-views.js`: Statistik, Kalender, Vorlagen, Duplikate, Schemata, Exporte, Themen
- `js/x-live.js`: Live-Aufzeichnung, Ordnerabgleich, Sicherung
- `js/x-graph.js`: Netz-Ansicht, Tabellen-Kennzahl, Tagesziel, Wortwolke, schmale Bildschirme
- `js/x-finds.js`: Fundstücke, private Einträge, Wiedervorlage, Ordnerfarben, Sprache, Verlauf, Zeitraffer
- `js/x-secure.js`: ZIP, verschlüsselte Sicherung, PIN-Sperre, Bilder, Schnellfilter, Akte-Erweiterungen
- `js/x-more.js`: Aufgaben, Sortierung, Mehrfachauswahl, Versionsvergleich, Erwähnungen, Schreibhilfen
- `js/x-learn.js`: Tafel, Lernkarten, Fokus-Timer, eigene Vorlagen, Stimmung
- `js/x-plan.js`: Kalender, Suchen und Ersetzen, HTML- und Ordner-Export, Wochenrückblick
- `js/x-daily.js`: Gewohnheiten, Aufteilen, Lesemodus, Platzhalter in Vorlagen
- `js/x-mark.js`: Archiv, Farbmarken, Schnellnotiz, Fußnoten, Hinweiskästen
- `js/x-link.js`: Gesprächssuche, Nachbarschaftsnetz, Schlagwort-Vorschläge, eingetippte Lernkarten, OPML
- `js/x-check.js`: Bestandscheck, Zeitkapseln, Tabellen- und Bildansicht, Stilprüfung, Kartenvorschläge
- `js/x-work.js`: Prioritäten, wiederkehrende Aufgaben, Textbausteine, Wortziel, Glossar, Demnächst, Später lesen, Ordnerstatistik
- `js/x-calc.js`: Einbetten, Abschnittsverweise, Rechnen, Summen, Schreibanstöße, Suche im Eintrag, Zeilenwerkzeuge
- `js/x-extract.js`: Kontakte, Orte, Abkürzungen, Geburtstage, Nummerieren, Inhaltsverzeichnis, Typografie, Notizvergleich, Mindmap, Papierkorb, Speicherplatz
- `js/x-io.js`: Import von Word, ODT, EPUB und weiteren Diensten, Frontmatter, Word-Export, CSV-Exporte, Einklappen, Lesefortschritt, Zurück und Vor
- `js/x-review.js`: Monats- und Jahresrückblick, Gewohnheiten pausieren, Schreibfeld-Schrift, benannte Versionen, Weg zwischen Einträgen, Operator-Vorschläge, Ordnerreihenfolge
- `js/x-focus.js`: Feiertage und Kalenderwochen, Datums- und Einheitenrechnung, Pomodoro, Schreibsprint, Wort- und Satzstatistik, Lesestelle, Countdowns, hoher Kontrast
- `js/x-edit.js`: Bearbeiten im Schreibfeld: Zeilen verschieben und duplizieren, Einrücken, Tabellenwerkzeuge, Suchen und Ersetzen, Fußnoten, Statuszeile
- `js/x-tasks.js`: Eisenhower-Matrix, Aufgaben verschieben, „wartet auf“, Zeiterfassung mit Bericht, Portionen umrechnen, Einkaufsliste
- `js/x-formats.js`: Import von Org-mode, reStructuredText, AsciiDoc, LaTeX, Textile, MediaWiki, RTF, BibTeX und RIS, Zitate mit Literaturverzeichnis, Export als LaTeX und Org
- `js/x-money.js`: Haushaltsbuch aus Notizzeilen mit Budgets, Daueraufträgen und Monatsübersicht, Kanban-Board für Aufgaben
- `js/x-media.js`: Mediathek für Bücher, Filme, Serien, Podcasts und Hörbücher mit Bewertung, Status, Fortschritt, Lesetempo, Leseziel und Jahresbilanz
- `js/x-people.js`: Kontaktpflege mit Gesprächsprotokoll, Rhythmus und Erinnerung, Verlauf, Ansicht „Personen“ und vCard-Export
- `js/x-projects.js`: Projekte mit Status, Frist, Meilensteinen, Ampel, Fortschritt aus eigenen und verlinkten Aufgaben und Zeitleiste
- `js/x-metrics.js`: Messreihen aus Zeilen wie „Gewicht: 72,4 kg“ mit Diagramm, Trend, Ziel, Wochentagen, Zusammenhang zweier Reihen und Schnelleintrag
- `js/x-decide.js`: Entscheidungsjournal mit gewichtetem Pro und Contra, Bewertungsmatrix, Wahl, Prüftermin, Zufriedenheit und Kalibrierung
