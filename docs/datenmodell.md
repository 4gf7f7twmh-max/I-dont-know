# Datenmodell

SQLite in `~/.myzel/myzel.db`, WAL, `PRAGMA user_version = 6`. Migrationen werden nur angehängt. Notizen ändert nur die Klasse `Notizen` (`src/wissen/notizen.js`), nie ein direkter Zugriff auf Dateien oder Tabellen, sonst laufen Datei, Links, Versionen und `rev` auseinander.

## Einträge und Netz

`eintraege` (id, art, titel, inhalt, projekt, tags, quelle, vertraulich, status, metadaten, erstellt_am, geaendert_am, rev) ist die zentrale Tabelle. Arten: kontext, ergebnis, recherche, aufgabe, fakt, notiz. Vertraulichkeit: oeffentlich, intern, privat. Private Inhalte sind verschlüsselt (Schlüssel in `~/.myzel`) und stehen nicht im Volltextindex. `metadaten` ist JSON, zum Beispiel für Relevanzstufe, Gültigkeit, Verdichtung oder `import_id`.

`eintraege_fts` ist der FTS5-Index über titel, inhalt und tags.

`verknuepfungen` (von_id, zu_id, beziehung, herkunft, status, grund, staerke, gueltig_ab, gueltig_bis, beendet_am, erstellt_am) sind die Kanten. Beziehungen: beantwortet, basiert_auf, gehoert_zu, widerspricht, ersetzt, verwandt, verlinkt, eingebettet, thematisch, semantisch, projekt, zeitlich. Herkunft: mensch, myzel, ki, automatisch, import, datei. Status: aktiv, vorschlag, abgelehnt. Kanten werden beendet, nicht gelöscht.

`vektoren` (eintrag_id, modell, dimension, vektor, stand) hält die Einbettungen je Modell; mit sqlite-vec kommt ein vec0-Index dazu. Ohne die Erweiterung (`MYZEL_OHNE_SQLITE_VEC=1`) sucht Myzel linear.

`cluster` (id, ebene, eltern, name, oberbegriff, begriffe, farbton, anzahl, reihe) und `cluster_mitglieder` (eintrag, thema, bereich, reihe) speichern die abgeleitete Hierarchie aus Bereichen und Themen. Netz und Graph lesen sie nur.

## Vault

`notizen` (eintrag_id, pfad, pfad_klein, aliase, eigenschaften, hash, version, datei_mtime) verbindet eine Markdown-Datei mit ihrem Eintrag. Jede Datei trägt `myzel-id` im Frontmatter.

`links` (von_id, ziel, ziel_klein, ziel_id, anker, alias, art, property, zeile) sind die Verweise aus dem Text: Wikilinks, Einbettungen, Markdown-Links, Anhänge und Links in Properties. `ziel_id` ist leer, solange das Ziel fehlt (Platzhalter).

`versionen` (id, eintrag_id, version, rev, pfad, text, hash, herkunft, quelle, aenderung_id, geraet, grund, zeit) hält jede gespeicherte Fassung einer Notiz.

`canvas_reihen` und `canvas_versionen` führen dasselbe für `.canvas`-Dateien. Speicherungen kurz hintereinander aus derselben Herkunft fasst Myzel zu einer Version zusammen (`sammeln`).

## Pflege

`vorschlaege` (id, art, daten, quelle, status, erstellt_am) sind Vorschläge der Wissenspflege, die ein Mensch annimmt oder ablehnt.

`notiz_paare` (a_id, b_id, art, aehnlichkeit, modell, grund, status, erstellt_am, entschieden_am) sammelt Bezüge (`bezug`) und mögliche Duplikate (`doppelt`) zwischen Notizen; a_id ist immer die kleinere ID.

`pflege_laeufe` (id, art, beschreibung, herkunft, schritte, status, erstellt_am, rueckgaengig_am) protokolliert jede Ausführung mit allen Schritten, damit sie sich rückgängig machen lässt. Status: ausgefuehrt, rueckgaengig, teilweise.

## Agenten

`agent_nutzung` (agent, aufgabe_id, erfolg, dauer_ms, fehler, zeitpunkt) zählt Aufrufe für die Lastverteilung. `agent_sperren` (agent, bis, grund, gesetzt_am) merkt sich Limits.

`agent_rechte` (agent, rechte, geaendert_am) und `agent_protokoll` (nr, zeit, agent, werkzeug, art, ziel, erlaubt, hinweis, vorher) entstehen zur Laufzeit beim ersten Zugriff des MCP-Servers. Das Protokoll behält höchstens 5000 Zeilen; `vorher` enthält bei Änderungen den alten Stand.

## Sonstiges

`einstellungen` (schluessel, wert) ist ein JSON-Schlüsselspeicher, etwa für Favoriten, Verlauf, Plugin-Zustand und Pflegeregeln.

`aenderungen`, `geraete` und `konflikte` gehören zur Sync-Schicht des Originals. Die Tabellen werden angelegt, damit Datenbanken austauschbar bleiben; die Server-Rolle selbst ist in diesem Nachbau nicht enthalten.

## Dateien neben der Datenbank

```
~/.myzel/config.json        eigene Konfiguration (nur Abweichungen)
~/.myzel/vault/             Markdown-Vault, Papierkorb in .trash
~/.myzel/sicherungen/       VACUUM INTO, die neuesten 20; mit MYZEL_PASSWORT verschlüsselt (MYZELBK1)
~/.myzel/sicherungen/voll/<id>/  Vollsicherungen: myzel.db, vault/, inhalt.json; die neuesten 7
~/.myzel/web-schluessel     Schlüssel der Weboberfläche
~/.myzel/plugins/           installierte Plugins
~/.myzel/app.log            Protokoll der Desktop-App
```
