# Plugins

Ein Plugin bringt zusätzliche Werkzeuge mit. Der MCP-Server bietet sie den Agenten als `plugin_<name>_<werkzeug>` an, die Kommandozeile über `myzel plugins aufrufen`, die Weboberfläche im Reiter Erweiterungen.

## Aufbau

Ein Plugin ist ein Ordner mit `plugin.json` und einer ESM-Datei (Standard `index.mjs`):

```json
{
  "name": "wortzaehler",
  "version": "1.0.0",
  "beschreibung": "Zählt Wörter, Zeichen und Lesezeit eines Textes oder einer Notiz.",
  "einstieg": "index.mjs",
  "rechte": { "schreiben": false },
  "werkzeuge": [
    {
      "name": "woerter_zaehlen",
      "titel": "Wörter zählen",
      "beschreibung": "Zählt Wörter, Zeichen und geschätzte Lesezeit.",
      "art": "lesen",
      "eingabe": {
        "text": { "typ": "string", "beschreibung": "Text, der gezählt wird" },
        "notiz": { "typ": "string", "beschreibung": "Titel, Pfad oder ID einer Notiz" }
      }
    }
  ]
}
```

Der Name besteht aus Kleinbuchstaben, Ziffern und Bindestrich (höchstens 41 Zeichen), Werkzeugnamen aus Kleinbuchstaben, Ziffern und Unterstrich. `einstieg` muss im Plugin-Ordner liegen.

Für `eingabe.typ` gibt es `string`, `number`, `boolean` und `array`; alle Felder sind optional.

Die Einstiegsdatei exportiert `werkzeuge`, ein Objekt mit einer asynchronen Funktion je Werkzeug. Sie bekommt die Argumente und die `api`:

```js
export const werkzeuge = {
  async woerter_zaehlen({ text, notiz }, api) {
    const n = notiz ? await api.notizLesen(notiz) : null;
    const t = n ? n.text : text;
    return { woerter: String(t).split(/\s+/).filter(Boolean).length };
  },
};
```

## Was die api kann

`api.suchen(frage, { limit })` liefert Volltext-Treffer (id, titel, art, snippet; höchstens 50). `api.holen(id)` liefert einen Eintrag, `api.notizLesen(ref)` eine Notiz mit Text, `api.notizen(opts)` die Liste der Notizen. Private Einträge sind in allen vier Fällen unsichtbar.

`api.speichern(eintrag)` legt einen Eintrag an, aber nur wenn `rechte.schreiben` im Manifest `true` ist. Myzel setzt dabei `quelle` auf `plugin:<name>` und macht aus `privat` den Wert `intern`.

## Abschottung

Jedes Plugin läuft in einem eigenen Kindprozess mit `node --permission --allow-fs-read=<plugin-ordner>`. Es kann also nur seinen eigenen Ordner lesen, nichts schreiben und keine Prozesse starten. Die Module `net`, `http`, `https`, `http2`, `tls`, `dgram`, `dns`, `child_process`, `worker_threads`, `cluster` und `inspector` sind per `module.registerHooks` gesperrt, `fetch` ist ersetzt und wirft einen Fehler. Mit Myzel spricht das Plugin nur über IPC. Ein Aufruf darf 30 Sekunden dauern, danach wird der Prozess beendet.

## Verwaltung

```bash
myzel plugins                                   # Liste
myzel plugins installieren <ordner>             # kopiert nach ~/.myzel/plugins/<name>
myzel plugins an <name> | aus <name>
myzel plugins aufrufen wortzaehler woerter_zaehlen '{"text":"eins zwei drei"}'
myzel plugins entfernen <name>                  # verschiebt nach ~/.myzel/plugins/.entfernt
```

Wird ein Plugin erneut installiert, wandert die alte Fassung ebenfalls nach `.entfernt`. Das Beispiel liegt in `plugins/wortzaehler/`.
