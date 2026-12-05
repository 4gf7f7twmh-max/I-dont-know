# Myzel

Myzel ist ein lokales Gedächtnis, das sich mehrere KI-Agenten teilen: Claude Code, Codex CLI, Antigravity (agy), Gemini und Ollama. Was ein Agent speichert, finden die anderen beim nächsten Auftrag als Vorwissen. Dazu kommt ein Obsidian-kompatibler Markdown-Vault mit Graph, Canvas und Ansichten (.base).

Es gibt drei Zugänge zur selben Datenbank: die Desktop-App (Electron), die Kommandozeile `myzel` und einen MCP-Server, über den die Agenten lesen und schreiben. Die Weboberfläche der App läuft auch im Browser, nur auf 127.0.0.1 und mit Schlüssel.

Alles bleibt auf dem Rechner. Die Daten liegen in `~/.myzel` (SQLite mit WAL, dazu der Vault als normale Markdown-Dateien).

## Voraussetzungen

Node 22.13 oder neuer (wegen `node:sqlite`). Für die Agenten die jeweiligen CLIs, angemeldet vom Menschen selbst. Ollama ist optional.

## Installation

```bash
bash install.sh              # Node prüfen, npm install, Tests, npm link, Startkonfiguration
bash install.sh --app        # zusätzlich die App bauen (macOS: nach /Applications)
bash install.sh --mit-clis   # zusätzlich Claude Code und Codex CLI per npm
bash install.sh --autostart  # Myzel beim Anmelden öffnen
```

Danach bei den CLIs anmelden (`claude`, `mkdir -p ~/.myzel/codex/konto1 && CODEX_HOME=~/.myzel/codex/konto1 codex login`, `agy`), mit `myzel agenten` prüfen und mit `myzel mcp einrichten --probelauf` sehen, was eingetragen würde. Ohne `--probelauf` schreibt der Befehl die Einträge; vorher legt er von jeder Datei eine Kopie `<datei>.myzel-sicherung` an.

## Benutzung

```bash
myzel frage "Welche Indizes braucht die Tabelle?"   # wählt einen Agenten, liefert Vorwissen mit
myzel frage "…" --rat                               # mehrere Agenten, ein Richter fasst zusammen
myzel merke "SQLite läuft im WAL-Modus" --art fakt
myzel suche "WAL"                                   # Netzsuche: Volltext, Phrase, Vektor, Graph
myzel notiz neu "Projektideen"
myzel web                                           # Oberfläche auf http://127.0.0.1:4747
myzel sicherung voll                                # Datenbank und Vault sichern
```

`myzel --hilfe` listet alle Befehle. Die App öffnet dieselbe Oberfläche in einem eigenen Fenster; Tastenkürzel ⌘1 bis ⌘9 und ⌘, wechseln die Reiter, ⌘K sucht Notizen, ⌘P öffnet Befehle.

## Agenten anbinden

`myzel mcp einrichten` trägt den Server `myzel-gedaechtnis` in `~/.claude.json`, `~/.gemini/config/mcp_config.json` und in die `config.toml` jedes aktiven Codex-Kontos ein. Von Hand sieht ein Eintrag so aus:

```json
{ "mcpServers": { "myzel": { "command": "node", "args": ["<repo>/bin/myzel.js", "mcp"], "env": { "MYZEL_QUELLE": "gemini" } } } }
```

Ohne eigenes Node startet die App den Server selbst: `command` ist dann `/Applications/Myzel.app/Contents/MacOS/Myzel`, `args` ist `[".../Contents/Resources/app/bin/myzel.js", "mcp"]` und `env` enthält `ELECTRON_RUN_AS_NODE=1`.

Bekannte Agenten dürfen standardmäßig lesen und ergänzen, aber nichts Fremdes ändern, löschen oder Privates sehen. Unbekannte Agenten dürfen nur lesen. Jede Schreibaktion steht im Zugriffsprotokoll (Reiter Erweiterungen oder `myzel protokoll`).

## Chats automatisch einlesen

Die App liest drei Sekunden nach dem Start und danach jede Stunde neue Gespräche ein (`autoimport` in der Konfiguration, abschaltbar mit `"autoimport": { "aktiv": false }`):

- Claude-Code-Verläufe aus `~/.claude/projects`. Je Frage entsteht ein Eintrag mit den Antworttexten, Projekt ist der Ordnername. Werkzeugaufrufe, Systemhinweise und Unteragenten werden nicht übernommen.
- Export-Dateien von ChatGPT, Claude (claude.ai) und Gemini (Google Takeout, Format JSON) in `~/.myzel/eingang` und `~/Downloads`, auch als ZIP. ZIP64-Archive über 4 GB liest Myzel nicht.

Unveränderte Dateien werden übersprungen. Jedes Gespräch trägt eine `import_id`, ein erneuter Import aktualisiert es statt es doppelt anzulegen. Eigene Änderungen am Projekt eines Eintrags bleiben erhalten. Von Hand: `myzel import --auto` (mit `--alle` auch unveränderte Dateien). ChatGPT und Gemini bieten keine Schnittstelle für den Verlauf; den Export fordert der Mensch selbst an (siehe `ANLEITUNG.md`).

## Browser-Erweiterung

`erweiterung/` ist eine Chrome-Erweiterung (Manifest V3). Auf chatgpt.com, gemini.google.com und claude.ai liest sie das Gespräch, sobald sich die Seite vier Sekunden nicht mehr ändert, und schickt es an `POST /api/erweiterung/gespraech` (je Gespräch ein Eintrag, `import_id` = Plattform:ID, Änderungen aktualisieren ihn). Über das Kontextmenü speichert sie markierten Text (`POST /api/erweiterung/markierung`). Einrichten: App-Menü „Browser-Erweiterung einrichten“ kopiert sie nach `~/.myzel/erweiterung` und legt den Schlüssel in die Zwischenablage; in Chrome den Entwicklermodus einschalten und den Ordner als entpackte Erweiterung laden. Die Seitenselektoren hängen am Aufbau fremder Seiten und können brechen.

## Konfiguration

`~/.myzel/config.json` enthält nur Abweichungen vom Standard; `null` entfernt einen Agenten oder eine Rolle. Umgebungsvariablen: `MYZEL_HOME`, `MYZEL_DB`, `MYZEL_VAULT`, `MYZEL_PASSWORT` (verschlüsselte Sicherungen), `MYZEL_OHNE_SQLITE_VEC=1`, für den MCP-Server `MYZEL_AGENT` und `MYZEL_QUELLE`.

Für Tests und Experimente immer ein eigenes `MYZEL_HOME` im Temp-Ordner verwenden, nie den echten Datenordner.

## Entwicklung

```bash
npm test                     # Unit- und Integrationstests (node --test)
npm run test:e2e             # Playwright gegen die Weboberfläche
xvfb-run -a npm run test:app # Electron-App (unter Linux mit xvfb)
npm run editor:bauen         # CodeMirror-Bündel (einziger Build-Schritt)
npm run app:bauen            # App mit @electron/packager nach dist/
npm run simulation           # Verteilung der Aufträge auf die Agenten
node scripts/netzsuche-bewertung.mjs --beispiel --phrase   # MRR@10 und Treffer@5
```

Reines JavaScript (ESM), kein TypeScript, kein UI-Framework. Bezeichner sind deutsch, Umlaute als ae/oe/ue. Abhängigkeiten nur mit MIT- oder Apache-Lizenz. Aufbau und Datenmodell stehen in [ARCHITEKTUR.md](ARCHITEKTUR.md) und [docs/datenmodell.md](docs/datenmodell.md), Plugins in [docs/plugins.md](docs/plugins.md), der Stand in [STATUS.md](STATUS.md).
