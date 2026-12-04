# Sediment

Ein lokales zweites Gehirn, das sich selbst ordnet. Notizen, Dateien und KI-Gespräche kommen herein, Sediment vergibt Schlagwörter, bildet Ordner, verknüpft Verwandtes und zeigt alles als dreidimensionalen Kern.

## Starten

`sediment/index.html` im Browser öffnen. Es braucht keine Installation und keinen Server. Alle Daten liegen in der IndexedDB des Browsers. Ins Internet geht die App nur für die Schriften (Google Fonts) und, wenn ein API-Schlüssel hinterlegt ist, für Anfragen an Claude.

## Ansichten

- Kern: jeder Eintrag ist ein Punkt. Die Richtung zeigt den Ordner, der Abstand zur Mitte das Alter (innen alt, außen neu). KI-Gespräche kreisen als Ring. Ziehen dreht, Mausrad zoomt, Klick öffnet.
- Notizen: alle Einträge mit Filter.
- Schreiben: neue Notiz oder neue Version einer bestehenden.
- Zeitachse: Aktivität der letzten 52 Wochen, darunter die Einträge nach Tagen.
- Tabellen: zwei Eigenschaften auf den Achsen (Ordner, Monat, Jahr, Wochentag, Tageszeit, Quelle, Bereich, Schlagwort), eine dritte als Filter, sechs Formen (Zahlen, Wärmebild, Balken, Linien, Blasen, Wellen).
- Lebende Akten: eine Seite pro Ordner mit Stand, Themen, offenen Fragen und Aufgaben, jeweils mit Quellenangabe.
- Hinzufügen: ChatGPT- und Claude-Export (`conversations.json`), Claude-Code-Verläufe (`.jsonl`), Markdown/Text einzeln oder als Ordner, Sediment-Sicherung.
- Mehr: API-Schlüssel und Modell, Thema (Schwarz/Weiß), Palette, Ordner und Bereiche, Ausschlussregeln, SHA-256-Fingerabdruck, Export.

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

Mit einem eigenen Anthropic-API-Schlüssel (unter „Mehr“) antwortet Claude über das offizielle JavaScript-SDK und nutzt dieselben Werkzeuge. Der Schlüssel bleibt im Browser.

## Datenmodell

Originale werden nie verändert. Jede Bearbeitung oder Korrektur legt eine neue Version an. Alles, was die Maschine ableitet (Ordner, Schlagwörter, Akten), liegt getrennt vom Original und ist mit „automatisch“, „von deiner KI“ oder „von dir“ markiert. Jede Änderung lässt sich rückgängig machen.

## Dateien

- `js/store.js`: Speicher, Versionen, Rückgängig
- `js/analyze.js`: TF-IDF, Schlagwörter, Ähnlichkeit, Ordnerbildung
- `js/importers.js`: Importformate
- `js/kern.js`: 3D-Darstellung
- `js/table.js`: Tabellen-Baukasten
- `js/ai.js`: Werkzeuge, lokale Befehle, Claude
- `js/demo.js`: Beispieldaten
- `js/app.js`: Oberfläche
