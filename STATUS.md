# Stand

Stand 5. Dezember 2026, Version 0.11.0. Nachgebaut nach dem Briefing vom selben Tag, Schritte 1 bis 22 aus dessen Abschnitt 19.

## Enthalten und getestet

Gedächtnis mit Schema 6, FTS5, Verschlüsselung privater Inhalte, Vektoren mit sqlite-vec und Rückfall, Netzsuche (Volltext, Phrase, Vektor, Netz), Zeit und Gültigkeit, Gewichtung, Verdichtung, Duplikate, Hierarchie aus Bereichen und Themen.

Vault: Markdown mit Frontmatter, Wikilinks, Einbettungen, Callouts, Versionen, Konflikterkennung, Papierkorb, Canvas mit Versionen, Ansichten (.base), Tagesnotizen, Vorlagen, Favoriten, Anhänge.

Agenten: Adapter für Claude Code, Codex (mehrere Konten), Antigravity, Ollama, das lokale Myzel-Modell, manuell und eine Attrappe. Router mit Wortlisten und Lastverteilung, Limits mit Freigabezeit, Abläufe „zerlegen“ und „rat“.

Wissenspflege und Notizpflege: Vorschläge, Bezüge, Duplikate zusammenführen, Regeln mit Probelauf, KI-Canvas, jede Ausführung rückgängig zu machen.

MCP-Server mit 57 eigenen Werkzeugen plus Plugin-Werkzeugen, Rechte je Agent, Zugriffsprotokoll, Einrichtung bei Claude Code, Antigravity und Codex.

Kommandozeile mit allen Befehlen aus dem Briefing. Web-Dienst mit Schlüssel, Host- und Herkunftsprüfung und CSP. Oberfläche mit elf Reitern, Netzansicht in WebGL2 mit Canvas-2D-Rückfall, Graph, Canvas-Editor, CodeMirror-Editor.

Sicherung, Vollsicherung mit Vault, Wiederherstellen beim nächsten Start, Export. Import von ChatGPT-, Claude- und Gemini-Exporten sowie PDF, Markdown, Text und Webseiten. Plugins im abgeschotteten Kindprozess. Automatischer Import beim Start der App (Claude-Code-Verläufe, Export-ZIPs von ChatGPT, Claude und Gemini aus ~/.myzel/eingang und ~/Downloads); das ist eine Ergänzung über das Briefing hinaus. Chrome-Erweiterung aus Schritt 23 (Manifest V3, `erweiterung/`): speichert Gespräche aus ChatGPT, Gemini und Claude, sobald eine Antwort fertig ist, und markierten Text über das Kontextmenü; Einrichtung über das App-Menü „Browser-Erweiterung einrichten“. Der Web-Dienst lässt Anfragen mit Herkunft `chrome-extension://` nur unter `/api/erweiterung/` und nur mit Schlüssel zu. Die Seitenselektoren sind nur an nachgestellten Seiten geprüft, nicht an den echten Seiten mit Anmeldung.

Desktop-App mit einer Instanz, PATH aus der Login-Shell, Paketierung mit @electron/packager (asar aus), ad-hoc-Signatur unter macOS, `install.sh`.

Tests: `npm test` mit 127 Tests in 35 Dateien, `npm run test:e2e` mit 4 Browser-Tests (einer davon lädt die Chrome-Erweiterung in Chromium), `npm run test:app` mit einem Electron-Test (unter Linux mit `xvfb-run`). Alle grün zum Zeitpunkt dieses Stands, unter Linux und auf einem Intel-Mac mit macOS 15.8 und Node 24.

## Nicht enthalten

Die Server- und Client-Rolle (Sync zwischen Geräten). `myzel server` meldet das und beendet sich mit Code 2. Die Tabellen der Sync-Schicht werden trotzdem angelegt.


## Nicht auf dem Zielsystem geprüft

Auf einem Intel-Mac (macOS 15.8, Node 24) geprüft: `install.sh --app` mit Icon aus `sips`/`iconutil`, ad-hoc-Signatur (`codesign --verify --deep --strict` ohne Fehler) und Installation per `ditto` nach /Applications. Beim Start über `open` (wie aus dem Finder, ohne Login-PATH) findet die App ein Programm, das nur im PATH der Login-Shell liegt. Ein zweiter Start mit `open -n` öffnet weder einen zweiten Prozess noch ein zweites Fenster. Der MCP-Server über das App-Binary mit `ELECTRON_RUN_AS_NODE=1` läuft und ist bei Claude Desktop eingetragen. Weiter ungeprüft sind das Anmeldeobjekt aus `install.sh --autostart` und die Erkennung echter Agenten-CLIs, weil auf dem Prüf-Mac keine installiert war.

Die Messwerte der Suchqualität aus dem Briefing stammen von den echten Daten des Originals. `scripts/netzsuche-bewertung.mjs` misst dasselbe an einer Kopie der eigenen Datenbank; mit `--beispiel` läuft es auf synthetischen Daten und sagt dann wenig über die echte Qualität.

## Bekannte offene Punkte

Beim Ablauf „rat“ zeigt der Fragen-Reiter nur das Urteil des Richters, nicht die Einzelantworten der Agenten. Die Kommandozeile gibt mit `--json` alles aus.
