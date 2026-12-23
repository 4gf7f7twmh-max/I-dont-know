# KURSSTURZ

Eine Karriere in 5,9 Sekunden. 3D-Actionspiel für den Browser, ab 18, auf Deutsch.

<img src="bilder/titel.jpg" alt="Titelseite im Videotext, daneben fällt Rico Raffke im goldenen Anzug schreiend an der Fassade vorbei">

31. Dezember 1999, 23:59 Uhr und 55 Sekunden: Rico Raffke (oder Rica, das entscheidest du) fliegt aus dem 44. Stock der Firma Aas & Geier in Bad Rendite. Jemand hat gestoßen. Während du fällst und unterwegs Brieftaschen mitnimmst, spielst du nach, wie es so weit kommen konnte: vom Heizungskeller, in dem man sich den ersten Job mit den Fäusten holt, über Bratwurstaktien, Geldwäsche im Schlachthof und Praktikanten-Curling bis zur Silvesterfeier ganz oben. Du haust Rentner am Telefon übers Ohr, treibst Kurse hoch und kündigst Leuten fristlos, also mit dem Tacker oder der Kettensäge. Sieben Kapitel und ein Aufschlag, der je nach deinen Entscheidungen auf sechs Arten ausgeht.

Das Spiel ist brutal und beleidigend, und zwar mit Absicht: abgetrennte Gliedmaßen, viel Blut, viel Geschimpfe. In den Einstellungen gibt es weniger Blut („Kindergeburtstag“) und eine höfliche Ausdrucksweise („Kundenservice“). Alle Personen, Firmen und Maschen sind erfunden. Handlung, Figuren, Grafik, Musik und Geräusche sind für dieses Spiel gemacht, es ist kein Spiel zu einem Film. Alle Stimmen sind vom Computer erzeugt, keine echte Person hat die Sätze gesprochen.

<p>
<img src="bilder/fernsehen.jpg" width="49%" alt="Kapitel 2: Moderator Bernd Brüller verkauft in seiner Sendung Wurst aus dem Internet">
<img src="bilder/baer.jpg" width="49%" alt="Kapitel 4: Kampf mit der Kettensäge gegen den Bären zwischen Aktienkursen">
<img src="bilder/oma.jpg" width="49%" alt="Kapitel 5: Oma Erna greift mit Panzerscooter und Maschinengewehr das Großraumbüro an">
<img src="bilder/parkett.jpg" width="49%" alt="Mehrspieler: Feindliche Übernahme auf dem Börsenparkett">
</p>

## Starten

Ohne Installation läuft das Spiel unter https://4gf7f7twmh-max.github.io/kurssturz/.

Auf dem eigenen Rechner brauchst du Node.js ab Version 18, sonst nichts. Es gibt nichts zu installieren und nichts zu bauen.

1. `npm start`
2. `http://localhost:8080` im Browser öffnen

Ein anderer Port geht mit `PORT=8090 npm start`. Die `index.html` direkt per Doppelklick zu öffnen klappt nicht, weil Browser Module nur von einem Server laden.

Gemacht ist das Spiel für aktuelle Browser mit WebGL 2 auf einem Laptop mit Tastatur und Maus. Die Grafik stellt sich selbst ein. Wenn es ruckelt, stell sie unter „Einstellungen“ auf Niedrig. Auf dem Handy lässt es sich nicht steuern, dort zeigt es einen Hinweis und verschickt die Adresse an den Laptop.

## Steuerung

| Taste | Wirkung |
| --- | --- |
| W A S D | Laufen, im Sturz steuern |
| Maus | Umsehen |
| Linke Maustaste | Zuschlagen, schießen |
| Rechte Maustaste | Schwerer Schlag, zielen |
| Leertaste | Ausweichrolle |
| Umschalt | Rennen, Sturzflug |
| E | Benutzen, aufheben, werfen |
| F | Fristlose Kündigung, wenn der Gegner taumelt |
| Q | Gierrausch, wenn der Balken voll ist |
| V | Tritt mit Schusswaffe |
| 1 bis 8, Mausrad | Waffe wechseln |
| X | Gelaber überspringen |
| B, T | Mehrspieler: pöbeln, Rangliste |
| Esc, P | Pause |

Ohne Maus drehen die Pfeiltasten die Kamera, J schlägt, K zielt. Ein Gamepad geht auch.

## Mehrspieler

Im Menü „Börsenparkett“ gibt es zwei Spielarten für bis zu acht Leute. In der Feindlichen Übernahme klaut jeder jedem das Geld und schleppt es zum Tresor, vier Minuten lang, mit Ereignissen wie Crash, Razzia und Kettensägen in der Saalmitte. In der Hauptversammlung kämpfen alle zusammen gegen acht Wellen wütender Aktionäre. Freie Plätze füllen Computergegner, wenn du willst.

Mit `npm start` spielen alle im selben Netz mit: Der Server zeigt beim Start die Adresse, die die anderen in ihren Browser tippen. Wer denselben Raumnamen einträgt, landet auf demselben Parkett. Der Server prüft nicht, ob jemand schummelt, also spiel mit Leuten, denen du halbwegs traust. Als Artefakt auf claude.ai läuft der Mehrspieler über die Seite selbst, dort braucht es keinen eigenen Server. Mitspielen können dann alle, die bei Claude angemeldet sind und denen die Seite freigegeben ist. Wer nur einen öffentlichen Link hat, spielt gegen Computergegner. Das gilt auch für GitHub Pages: Dort liegen nur Dateien, es läuft kein Server. Mitmachen können da nur weitere Tabs im selben Browser.

## Aufbau

Reine ES-Module ohne Bauschritt. Texturen, Modelle, Bewegungen und Geräusche werden beim Start berechnet. Musik (`musik`, zwölf Stücke mit je einer Grund- und einer Kampfspur) und Stimmen (`stimmen`, je Kapitel eine Datei mit Verzeichnis) sind vorab gerechnet und liegen als MP3 bei. In `bilder` liegen die Aufnahmen für diese Seite. In jeder Datei steht oben, was sie macht.

- `src/core`: Renderer mit eigener Nachbearbeitung, Eingabe, Ton, Musik, Spielstand
- `src/gfx`: Figuren, Tiere, Bewegung, Licht, Oberflächen, Stadt
- `src/game`: Spielkern, Kampf, Gegner, Waffen, Kamera
- `src/levels`: die Schauplätze
- `src/story`: Drehbücher der Kapitel, Telefonate, Ablauf
- `src/mp`: Mehrspieler
- `src/ui`: Menü im Videotext, Anzeigen, Zeitung, Minispiele
- `server`: Spielserver ohne Abhängigkeiten
- `tools`: Testwerkzeug, dazu die Tonwerkstatt

Musik neu rechnen: `node tools/musik.mjs musik` (braucht ffmpeg), die Noten stehen in `tools/stuecke.mjs`. Stimmen neu aufnehmen: `tools/texte.mjs` sammelt alle Sätze aus den Drehbüchern, `tools/stimmen.py` spricht sie ein und packt sie. Die Besetzung steht oben in `tools/stimmen.py`. Ändert sich ein Satz im Drehbuch, fehlt seine Aufnahme, dann hört man an dieser Stelle Kauderwelsch.

## Prüfen

`npm test` prüft die Syntax aller Dateien, lässt jedes Kapitel automatisch bis zum Ende laufen und schickt zwei Mitspieler aufs Parkett, einmal über den eigenen Server und einmal über einen nachgebauten Plattformraum. Dafür braucht es Playwright mit Chromium, das Spiel selbst kommt ohne aus. Auf vier Kernen dauert es anderthalb Minuten.

## Fremde Teile

`vendor` enthält three.js (MIT-Lizenz), `fonts` die Schrift Sofia Sans (SIL Open Font License). Beide Lizenztexte liegen daneben. Die Videotext-Schrift ist selbst gezeichnet (`tools/makefont.py`).

Die Stimmen in `stimmen` hat das Sprachmodell [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) von Supertone erzeugt (OpenRAIL-M-Lizenz). Das Modell selbst liegt nicht bei. Wer die Aufnahmen weiterverwendet, muss dazusagen, dass sie vom Computer stammen.
