# Verlauf

Die Reihenfolge folgt dem Briefing: Netz zuerst, Visualisierung zuletzt. Jeder Schritt endete mit grünen Tests.

1. Gerüst, Konfiguration mit Standardwerten und Mischen, Schema 1 bis 6, Gedächtnis mit Volltext und Verschlüsselung.
2. Vektoren, sqlite-vec-Index, Ollama-Client, Netzmodell, Zeit, Gewichtung, Netzsuche.
3. Notizdienst: Markdown-Parser, Vault-Abgleich, Versionen, Konflikte, Entitätsnotizen.
4. Wissensgraph mit den MCP-Memory-Werkzeugen, Umwege fürs Vorwissen, Duplikate, Verdichtung, Hierarchie.
5. Agenten-Adapter, KI-Verwaltung, Router, Limits, Orchestrator, Abläufe „zerlegen“ und „rat“.
6. Canvas mit Versionen, Ansichten, Organisation, Anhänge, Graph-Daten, Wissenspflege und Notizpflege.
7. Sicherung, Vollsicherung, Export, Import von Chat-Exporten und Dokumenten, Plugins mit Beispiel.
8. `starteMyzel` mit Startreihenfolge, Hintergrundtakten und Neustart.
9. MCP-Server, Rechte und Protokoll, `mcp einrichten`.
10. Kommandozeile.
11. Web-Dienst mit Sicherheitsprüfungen, Hintergrundaufträgen und allen API-Routen.
12. Oberfläche mit Editor-Bündel, Netzansicht und Graph nur lesend, Playwright-Tests.
13. Desktop-App, Paketierung, `install.sh`, App-Test mit Electron.
14. Mehrprozess-Test, Simulation der Agentenwahl, Bewertung der Netzsuche, Dokumentation.

## Entscheidungen beim Nachbau

Der Editor ist das einzige gebaute Stück; alle anderen Oberflächenmodule sind importfrei und werden beim Ausliefern in die Seite eingesetzt. So bleibt die Seite ohne Build-Kette lesbar und die Logik in Node testbar.

Die Netzansicht beschriftet Bereiche und Themen über eine zweite Canvas-2D-Ebene über dem WebGL-Canvas. Gruppen haben eine Mindestgröße in Bildpunkten, damit sie bei jeder Zoomstufe anklickbar bleiben.

Der Web-Dienst schickt die Kopfzeile `x-myzel-dienst`. Daran erkennt die App, ob Port 4747 schon von Myzel belegt ist.

Für Tests lässt sich der Profilordner der App über `MYZEL_APP_DATEN` und der Port über `MYZEL_APP_PORT` setzen; die Einzelinstanz-Sperre hängt am Profilordner.

## Fehler, die Tests gefunden haben

`loginPfad()` schrieb `$PATH` direkt vor die Endmarke; die Shell las das als einen einzigen Variablennamen und lieferte nichts. Behoben mit `${PATH}`, gefunden vom App-Test mit knappem PATH.

Beim Beenden der App blieb `app.quit()` im `will-quit`-Handler wirkungslos; die App hing. Jetzt `app.exit(0)` nach dem Aufräumen.

Der Neustart nach dem Speichern der Konfiguration reichte `konfig: null` weiter, wodurch `config.json` nicht gelesen wurde.

Das Zugriffsprotokoll kürzte nur bei jeder hundertsten Zeile auf 5000; jetzt bei jedem Eintrag über der Grenze.
