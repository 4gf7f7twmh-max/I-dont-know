# Stand

Stand 5. Dezember 2026, Version 0.11.0. Nachgebaut nach dem Briefing vom selben Tag, Schritte 1 bis 22 aus dessen Abschnitt 19.

## Enthalten und getestet

Gedächtnis mit Schema 6, FTS5, Verschlüsselung privater Inhalte, Vektoren mit sqlite-vec und Rückfall, Netzsuche (Volltext, Phrase, Vektor, Netz), Zeit und Gültigkeit, Gewichtung, Verdichtung, Duplikate, Hierarchie aus Bereichen und Themen.

Vault: Markdown mit Frontmatter, Wikilinks, Einbettungen, Callouts, Versionen, Konflikterkennung, Papierkorb, Canvas mit Versionen, Ansichten (.base), Tagesnotizen, Vorlagen, Favoriten, Anhänge.

Agenten: Adapter für Claude Code, Codex (mehrere Konten), Antigravity, Ollama, das lokale Myzel-Modell, manuell und eine Attrappe. Router mit Wortlisten und Lastverteilung, Limits mit Freigabezeit, Abläufe „zerlegen“ und „rat“.

Wissenspflege und Notizpflege: Vorschläge, Bezüge, Duplikate zusammenführen, Regeln mit Probelauf, KI-Canvas, jede Ausführung rückgängig zu machen.

MCP-Server mit 57 eigenen Werkzeugen plus Plugin-Werkzeugen, Rechte je Agent, Zugriffsprotokoll, Einrichtung bei Claude Code, Antigravity und Codex.

Kommandozeile mit allen Befehlen aus dem Briefing. Web-Dienst mit Schlüssel, Host- und Herkunftsprüfung und CSP. Oberfläche mit elf Reitern, Netzansicht in WebGL2 mit Canvas-2D-Rückfall, Graph, Canvas-Editor, CodeMirror-Editor.

Sicherung, Vollsicherung mit Vault, Wiederherstellen beim nächsten Start, Export. Import von ChatGPT-, Claude- und Gemini-Exporten sowie PDF, Markdown, Text und Webseiten. Plugins im abgeschotteten Kindprozess.

Desktop-App mit einer Instanz, PATH aus der Login-Shell, Paketierung mit @electron/packager (asar aus), ad-hoc-Signatur unter macOS, `install.sh`.

Tests: `npm test` mit 120 Tests in 33 Dateien, `npm run test:e2e` mit 3 Browser-Tests, `npm run test:app` mit einem Electron-Test (unter Linux mit `xvfb-run`). Alle grün zum Zeitpunkt dieses Stands.

## Nicht enthalten

Die Server- und Client-Rolle (Sync zwischen Geräten). `myzel server` meldet das und beendet sich mit Code 2. Die Tabellen der Sync-Schicht werden trotzdem angelegt.

Die Chrome-Erweiterung. Der Menüpunkt in der App weist darauf hin; Chats kommen über den Import von Export-Dateien.

## Nicht auf dem Zielsystem geprüft

Die App wurde unter Linux gebaut und getestet. Auf macOS ungeprüft sind: Start aus dem Finder mit echter Login-Shell, `iconutil`/`sips` für das Icon, `codesign`, die Installation per `ditto` und das Anmeldeobjekt aus `install.sh --autostart`. Ebenso ungeprüft ist der Aufruf des MCP-Servers über die App mit `ELECTRON_RUN_AS_NODE=1` auf dem Mac; unter Linux läuft die CLI im Paket so.

Die Messwerte der Suchqualität aus dem Briefing stammen von den echten Daten des Originals. `scripts/netzsuche-bewertung.mjs` misst dasselbe an einer Kopie der eigenen Datenbank; mit `--beispiel` läuft es auf synthetischen Daten und sagt dann wenig über die echte Qualität.

## Bekannte offene Punkte

Beim Ablauf „rat“ zeigt der Fragen-Reiter nur das Urteil des Richters, nicht die Einzelantworten der Agenten. Die Kommandozeile gibt mit `--json` alles aus.
