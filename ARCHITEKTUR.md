# Architektur

## Grundsätze

Netz zuerst, Visualisierung zuletzt: Das Gedächtnis ist ein Netz aus Einträgen und Verknüpfungen in SQLite. Graph und Netzansicht lesen dieses Netz nur und schreiben nie zurück, auch keine Lagen oder Gruppen.

Nichts wird still überschrieben oder gelöscht. Notizen haben Versionen und eine Revision (`rev`); wer mit einer veralteten Revision speichert, bekommt einen Konflikt (HTTP 409) statt eines Verlusts. Gelöschte Notizen wandern nach `.trash`, ersetzte Fakten werden beendet statt entfernt, Verdichtungen lassen sich zurücknehmen, jede Pflege-Ausführung ist ein Lauf mit Rückgängig.

Migrationen werden nur angehängt (`PRAGMA user_version`, derzeit 6).

## Ordner

```
bin/myzel.js            Einstieg Kommandozeile, ruft src/cli.js
desktop/main.js         Electron-Hauptprozess, icon.png
install.sh              Installation (--app, --mit-clis, --autostart)
plugins/wortzaehler/    Beispiel-Plugin
scripts/                editor-bauen, app-bauen, simulation, netzsuche-bewertung
src/app.js              starteMyzel(): baut das myzel-Objekt
src/cli*.js             Befehle der Kommandozeile
src/desktop.js          Hilfen der App: PATH aus der Login-Shell, Port, Protokoll, Fensterzustand
src/konfiguration.js    Standardwerte, config.json, Mischen (null entfernt)
src/agenten/            Adapter: claude-code, codex, antigravity, ollama, myzel-ki, manuell, attrappe
src/kern/               Orchestrator, Router (Agentenwahl), Abläufe (zerlegen, rat), Limits
src/gedaechtnis/        Netz-Ebene: store, schema, vektoren, vektorindex, hybridsuche, netzmodell,
                        hierarchie, gewichtung, zeit, verdichtung, doppelte, wissensgraph, …
src/wissen/             Vault: notizen, markdown, canvas, basen, organisation, anhaenge,
                        Wissenspflege und Notizpflege (Bezüge, Duplikate, Regeln, KI-Canvas, Läufe)
src/ki/                 Ollama-Client und KI-Verwaltung (lokales Modell, optional)
src/mcp/                MCP-Server, Werkzeuge, Rechte und Protokoll, Einrichtung bei den CLIs
src/import/             Chat-Exporte (ChatGPT, Claude, Gemini) und Dokumente (PDF, MD, TXT, Web)
src/sicherheit/         Verschlüsselung, Sicherung, Vollsicherung, Wiederherstellen beim Start
src/plugins/            Plugin-Verwaltung und Kindprozess
src/web/                HTTP-Server, API-Routen, Oberfläche und importfreie Logikmodule
test/                   node --test; test/e2e: Playwright (Browser und Electron)
```

## Start

`starteMyzel()` in `src/app.js` geht in dieser Reihenfolge vor:

1. Konfiguration laden, `~/.myzel` mit Rechten 0700 anlegen, Schlüssel laden oder erzeugen.
2. Eine vorgemerkte Sicherung einspielen, bevor die Datenbank geöffnet wird. Der alte Stand wandert nach `<home>/.sicherung-<zeit>/`.
3. Datenbank öffnen (WAL, `busy_timeout`, Migrationen, sqlite-vec mit Rückfall), `PRAGMA quick_check`, hängende Aufgaben beenden.
4. Rolle festlegen. Enthalten ist nur „einzeln“; die Sync-Rollen sind nicht nachgebaut.
5. Vault abgleichen, dann Canvasse, Basen, Organisation, Anhänge.
6. Einbetter (lokal oder Ollama, bei Ausfall Trigramm-Vektoren als Ersatz) und Vektorsuche.
7. KI-Verwaltung, Adapter, Wissenspflege, Orchestrator, Notizpflege, Hierarchie, Sicherung, Plugins.

`hintergrundStarten()` setzt die Takte: Vault alle 5 s, Vektoren und Hierarchie alle 60 s, Notizpflege-Vorschläge alle 30 min, Prüfung der Vollsicherung stündlich (fällig nach 24 h, die neuesten 7 bleiben).

## Ein Auftrag

`myzel frage`, der Fragen-Reiter und `POST /api/frage` landen im Orchestrator. Er sucht zuerst Vorwissen (Netzsuche plus Umwege über Verknüpfungen), prüft, ob das Gedächtnis die Frage schon beantwortet, und wählt sonst Agenten über den Router. Der Router ordnet die Aufgabe per Wortlisten einer Kategorie zu (recherche, code, text, analyse, sonst allgemein; privat geht nur an lokale Agenten), schließt gesperrte, fehlerhafte und nicht verfügbare Agenten aus und verteilt gleich gut geeignete nach der Zahl ihrer Aufrufe im Fenster von 5 Stunden. Meldet ein Agent ein Limit, liest `limits.js` die Freigabezeit aus der Meldung und sperrt ihn bis dahin. Die Antwort wird als Ergebnis gespeichert und mit der Aufgabe verknüpft (`beantwortet`).

## Suche

Die Netzsuche verbindet Volltext (FTS5), eine Phrasenliste (nur wenn es höchstens drei Treffer gibt), Vektoren und Nachbarn im Netz per Reciprocal Rank Fusion. Private Einträge kommen nie über das Netz, nur über den Volltext und nur, wenn der Aufrufer Privates sehen darf.

## Gruppen im Netz

`hierarchie.js` leitet Bereiche und Themen ab und speichert sie in `cluster` und `cluster_mitglieder`. Netzansicht (⌘1) und Graph (⌘4) übernehmen diese Gruppen. Fehlt die Hierarchie, gruppiert der Graph im Browser per Louvain, ohne etwas zu speichern.

## Oberfläche

`src/web/oberflaeche.html` ist eine Seite ohne Framework. Der Server setzt beim Ausliefern die importfreien Module ein (Platzhalter wie `/*__GRAPH_LOGIK__*/`): `graph-logik.js`, `palette-logik.js`, `markdown-ansicht.js`, `universum-logik.js`, `universum-gl.js`, `tafel-logik.js` und die drei `oberflaeche-*.js`. Der Editor ist das einzige gebaute Stück (`editor-bundle.js`, CodeMirror 6 per esbuild).

Die Netzansicht zeichnet mit WebGL2 (Instancing, additives Mischen) und fällt auf Canvas-2D zurück, wenn WebGL2 fehlt oder `localStorage['myzel-netz-renderer']` auf `klassisch` steht. Der Zoom hat drei Stufen: weit zeigt Bereiche, mittel Themen, nah einzelne Einträge (höchstens 3000), mit 500 ms Übergang. Lagen entstehen deterministisch aus dem Hash der ID.

## Sicherheit des Web-Dienstes

Der Server lauscht nur auf 127.0.0.1. Jede Anfrage unter `/api/` braucht den Schlüssel aus `~/.myzel/web-schluessel` im Kopf `x-myzel-schluessel` (Vergleich mit `timingSafeEqual`; fehlt er: 401, falsch: 403). Host, Origin und `sec-fetch-site` werden geprüft, CORS-Freigaben gibt es keine, die Seite hat eine CSP. Anhänge laufen über signierte Adressen `/datei/<pfad>?s=<HMAC>`; SVG wird als Text ausgeliefert.

## Desktop-App

`desktop/main.js` erlaubt eine Instanz; eine zweite holt das vorhandene Fenster nach vorn. Die App startet Myzel und den Web-Dienst auf 4747. Läuft dort schon ein Myzel-Dienst (Kopfzeile `x-myzel-dienst`), nutzt sie diesen, sonst weicht sie auf einen der nächsten Ports aus. Beim Start aus dem Finder fehlt der PATH; `loginPfad()` holt ihn aus der Login-Shell. Das Fenster hat `contextIsolation` und `sandbox`, keine Berechtigungen, fremde Links öffnen im Standardbrowser. Fenster zu heißt auf dem Mac nicht beendet. Protokoll in `~/.myzel/app.log`, ab 5 MB rotiert.

## Mehrere Prozesse

App, CLI und MCP-Server laufen nebeneinander auf derselben Datenbank (WAL) und demselben Vault. `test/mehrere-prozesse.test.js` startet acht Prozesse gleichzeitig auf einer frischen Datenbank und prüft, dass Migration und alle Schreibvorgänge ankommen.

## Plugins

Plugins laufen als Kindprozess mit dem Node-Permission-Modell (`--permission --allow-fs-read=<ordner>`), ohne Netz und mit 30 s Zeitlimit. Sie sprechen nur über IPC mit Myzel. Einzelheiten in [docs/plugins.md](docs/plugins.md).
