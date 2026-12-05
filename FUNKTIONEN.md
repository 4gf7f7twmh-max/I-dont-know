# Sediment: Funktionsliste und Vergleich mit mindcorpus

Diese Liste zählt nur Funktionen, die es im Code gibt und die getestet wurden. Varianten derselben Sache (jedes einzelne Thema, jeder Suchoperator) sind einzeln aufgeführt und markiert, damit die Zahl nachvollziehbar bleibt.

Das Ziel „mindestens 1000 neue Funktionen“ ist nicht erreicht. Mit ehrlicher Zählung sind seit dem Auftrag 801 Funktionen dazugekommen (112, 49, 36, 39, 29, 27, 27, 27, 29, 26, 25, 29, 24, 29, 21, 22, 35, 25, 24, 23, 29, 25, 23, 23, 22 und 21 in sechsundzwanzig Erweiterungsrunden), Sediment hat damit insgesamt 875. Auf 1000 käme man nur, wenn man jede Kombination aus Tabellenachsen, Formen und Filtern als eigene Funktion zählt. Das wäre Augenwischerei.

## Vergleich mit mindcorpus

Grundlage ist die Analyse der öffentlichen mindcorpus-Seite aus dem früheren Gesprächsteil. Interne Details von mindcorpus kenne ich nicht.

| Bereich | mindcorpus | Sediment |
|---|---|---|
| Import ChatGPT, Claude, Claude Code, Markdown | ja | ja |
| Import Codex-CLI | nicht bekannt | ja (neu) |
| Import Gemini, Evernote, Day One, Roam, Kindle, OPML, CSV, HTML | nicht bekannt | ja (neu) |
| Aufgabenübersicht aus allen Notizen | nicht bekannt | ja, mit Fälligkeiten (neu) |
| Netz-Ansicht (Graph) | nicht bekannt | ja (neu) |
| Bedienung auf dem Telefon | nicht bekannt | schmales Layout mit ausfahrbaren Flächen (neu) |
| Live-Aufzeichnung laufender KI-Sitzungen | ja („Record Live“) | ja, Claude Code und Codex (neu) |
| Abgleich mit Obsidian-Ordner | ja | ja, in beide Richtungen (neu) |
| 3D-Kern | ja | ja |
| Tabellen mit mehreren Formen | ja | ja, 6 Formen, plus CSV-Export (neu) |
| Lebende Akten | ja | ja, plus Markdown-Export (neu) |
| Schlagwort-Schemata mit Abdeckung | ja | ja (neu) |
| Themen und Paletten | 6 Themen, 7 Paletten | 7 Themen, 7 Paletten (neu) |
| Befehlspalette, Suche mit Strg K | ja | ja, mit Operatoren (neu) |
| Versionen, Original unveränderlich | ja | ja |
| Fingerabdruck / Zeitstempel | ja | SHA-256 lokal, ohne automatische Verankerung |
| Verbindung mit dem Claude-Abo | ja | über MCP für Claude Desktop und Claude Code |
| Private Einträge, die die KI nicht sieht | nicht bekannt | ja (neu) |
| Verschlüsselte Sicherung, App-Sperre | nicht bekannt | ja (neu) |
| Gehostete Synchronisierung zwischen Geräten | ja | nein |
| Semantische Einbettungen durch ein Sprachmodell | vermutlich | nein, TF-IDF und Kosinus |

Wo Sediment schwächer ist: keine Synchronisierung zwischen Geräten, Verknüpfungen nur auf Wortebene, der Fingerabdruck wird nicht automatisch bei OpenTimestamps verankert, und der echte Betrieb mit Claude Desktop ist nur mit einem simulierten MCP-Client getestet.

## Neu in dieser Runde (112)

Suche und Navigation
1. Suchoperator `ordner:`
2. Suchoperator `quelle:`
3. Suchoperator `bereich:`
4. Suchoperator `tag:` und `#wort`
5. Suchoperator `titel:`
6. Suchoperator `vor:` (Jahr, Monat oder Tag)
7. Suchoperator `nach:` / `seit:`
8. Suchoperator `am:`
9. Suchoperator `wörter:` mit `>`, `<`, `>=`, `<=`
10. Operator `ist:chat`
11. Operator `ist:notiz`
12. Operator `ist:datei`
13. Operator `ist:angeheftet`
14. Operator `ist:bearbeitet`
15. Operator `ist:eingang`
16. Operator `ist:verknuepft`
17. Operator `ist:isoliert`
18. Operator `hat:version`
19. Operator `hat:link`
20. Operator `hat:frage`
21. Operator `hat:aufgabe`
22. Operator `hat:verweis`
23. Operator `hat:code`
24. Operator `hat:schlagwort`
25. Verneinung jedes Operators mit Minus
26. Werte mit Leerzeichen in Anführungszeichen
27. Hilfe zu den Operatoren unter dem Filterfeld
28. Gespeicherte Suchen in der Seitenleiste
29. Gespeicherte Suche löschen
30. Befehlspalette mit Strg K oder Cmd K
31. Unscharfe Suche über Befehle, Ansichten, Ordner und gespeicherte Suchen
32. Einträge direkt in der Palette finden, mit Operatoren
33. Präfix `>` nur für Befehle
34. Präfix `?` fragt die KI
35. Palette mit Pfeiltasten und Enter bedienen
36. Direktlink auf einen Eintrag (`#e-<id>`), öffnet ihn beim Laden

Tastenkürzel
37. `g` und Buchstabe springt zu einer der neun Ansichten
38. `n` neue Notiz
39. `/` Filterfeld
40. `d` Tagesnotiz
41. `r` zufälliger Eintrag
42. `j` / `k` und Pfeiltasten: nächster und vorheriger Eintrag in der Liste
43. `p` offenen Eintrag anheften
44. `e` offenen Eintrag bearbeiten
45. `?` Übersicht der Tastenkürzel
46. `Esc` schließt Palette und Hilfe

Einträge
47. Anheften und Lösen
48. Abschnitt „Angeheftet“ in der Seitenleiste
49. Markierung angehefteter Einträge auf Karten
50. Eigene Schlagwörter im Eintrag hinzufügen
51. Eigene Schlagwörter entfernen
52. Eigene Schlagwörter fließen in Ordnerbildung und Suche ein
53. Eintrag als Markdown mit Kopfdaten kopieren
54. Direktlink kopieren

Statistik (neue Ansicht)
55. Kennzahlen: Einträge, Wörter, Wörter je Eintrag, aktive Tage
56. Aktuelle Serie und längste Serie in Tagen
57. Gespräche, Nachrichten, bearbeitete Einträge, Anteil verknüpfter Einträge, Lesezeit
58. Satz mit stärkstem Wochentag und stärkster Uhrzeit
59. Verlaufskurve Einträge pro Monat
60. Balken nach Ordner, Klick filtert
61. Balken nach Quelle, Klick lässt aufleuchten
62. Balken nach Wochentag
63. Häufigste Schlagwörter, Klick filtert
64. Tageszeit-Wärmeband über 24 Stunden
65. Jahreskalender mit zwölf Monaten und Wärmefarbe je Tag
66. Jahreswahl im Kalender
67. Klick auf einen Kalendertag setzt den Zeitraum auf diesen Tag
68. Am stärksten verknüpfte Einträge
69. Längste Einträge

Schreiben
70. Vorlage Besprechung
71. Vorlage Idee
72. Vorlage Lesenotiz
73. Vorlage Entscheidung
74. Vorlage Wochenrückblick
75. Vorlage Tagebuch
76. Tagesnotiz: legt die Notiz des Tages an oder öffnet sie
77. Wörter, Zeichen und Lesezeit beim Schreiben
78. Entwurf wird im Browser gehalten und nach dem Neuladen wiederhergestellt
79. Listen, Aufgaben, Nummerierung und Zitate werden mit Enter fortgesetzt
80. Leere Listenzeile beendet die Liste
81. Tab rückt ein

Rückblick
82. „Heute vor einem Jahr und früher“ im Kern
83. Zufälliger Eintrag

Ordnung
84. Duplikatsuche: wortgleich und ähnlich, mit Schwelle
85. Duplikat ausblenden (Original bleibt)
86. Schlagwort-Schemata anlegen und löschen
87. Abdeckung je Schema in Prozent
88. Einträge ohne Schemawert anzeigen
89. Jedes Schema als Tabellenachse

Exporte
90. Tabelle als CSV
91. Alle sichtbaren Einträge als CSV
92. Kalenderdatei (.ics) mit einem Termin pro Eintrag
93. Kern als PNG
94. Lebende Akte als Markdown

Aussehen
95. Themen Onyx, Graphit, Mitternacht, Elfenbein, Perle (zusätzlich zu Schwarz und Weiß)
96. Paletten Bernstein, Champagner, Mondstein, Bronze, Monochrom (zusätzlich zu Gold und Platin)
97. Schriftgröße 80 bis 130 Prozent
98. Weniger Bewegung, auch automatisch nach Systemeinstellung

Live, Abgleich, Sicherung (mit `npm start`)
99. Live-Aufzeichnung von `~/.claude/projects`
100. Live-Aufzeichnung von `~/.codex/sessions`
101. Wachsende Verläufe werden ergänzt statt doppelt angelegt
102. Vorhandene Verläufe einmal komplett einlesen
103. Import des Codex-CLI-Formats (auch per Datei)
104. Ordnerabgleich: jede Notiz als Markdown mit `sediment_id` in Unterordnern nach Ordnername
105. Änderungen im Ordner werden zu neuen Versionen
106. Neue Markdown-Dateien im Ordner werden übernommen
107. Tägliche Sicherung nach `~/.sediment/backups`, die letzten 14 bleiben
108. Sicherung von Hand auslösen

Für Claude (MCP und KI-Feld) und lokalen Modus
109. Neue Werkzeuge `filtern`, `neue_notiz`, `anheften`, `schlagwort_setzen`
110. Neue Werkzeuge `statistik`, `schema_anlegen`, `duplikate`, `heute_vor`
111. `oeffne_ansicht` kennt die Statistik
112. Lokale Befehle ohne Claude: Statistik, Heute vor einem Jahr, Duplikate, „Notiere: …“, „Hefte das an“, „filter ordner:… hat:…“

## Zweite Erweiterungsrunde (49)

Import
113. Gemini aus Google Takeout („Meine Aktivitäten“), Anfrage und Antwort als Gespräch
114. Evernote (.enex) mit Titel, Datum und Schlagwörtern
115. Day One (JSON) mit Schlagwörtern
116. Roam Research (JSON) mit verschachtelten Blöcken
117. Kindle „My Clippings.txt“, Markierungen nach Buch gebündelt
118. OPML-Gliederungen
119. CSV mit Kopfzeile, Trennzeichen und Spalten werden erkannt
120. HTML-Seiten, ohne Skripte und Stile

Aufgaben
121. Neue Ansicht „Aufgaben“, gruppiert nach Ordner
122. Filter offen, erledigt, alle
123. Abhaken in der Übersicht legt eine neue Version an
124. Offene Fragen aus allen Notizen gesammelt
125. Aufgaben im geöffneten Eintrag abhakbar
126. Werkzeug `aufgaben` für Claude
127. Werkzeug `aufgabe_abhaken` für Claude
128. Lokaler Befehl „Was ist offen“
129. Tastenkürzel `g` `u`

Notizen
130. Sortierung neueste zuerst
131. Sortierung älteste zuerst
132. Sortierung zuletzt bearbeitet
133. Sortierung längste
134. Sortierung kürzeste
135. Sortierung Titel A bis Z
136. Sortierung am stärksten verknüpft
137. Kompaktansicht
138. Mehrfachauswahl mit Strg- oder Umschalt-Klick
139. Alle sichtbaren auswählen
140. Auswahl in einen Ordner legen
141. Schlagwort für die ganze Auswahl
142. Auswahl anheften
143. Auswahl im Kern zeigen
144. Auswahl als Markdown herunterladen
145. Auswahl ausblenden

Eintrag
146. Wörter und Lesezeit im Kopf
147. Gliederung aus den Überschriften
148. Wortweiser Versionsvergleich mit Zählung
149. Unverlinkte Erwähnungen des Titels in anderen Einträgen
150. Erwähnung mit einem Klick verlinken (neue Version)
151. Eintrag als Markdown herunterladen
152. Als neue Notiz kopieren
153. Drucken nur des Eintrags

Schreiben
154. Vorschau
155. Fokusmodus
156. Datum einfügen, auch mit Strg Umschalt D
157. Aufgabe einfügen
158. Vorschläge beim Tippen von `[[`, mit Pfeiltasten und Enter
159. Fett mit Strg B
160. Kursiv mit Strg I

Tabellen
161. Achsen tauschen

## Dritte Erweiterungsrunde (36)

Tabellen
162. Form Ring
163. Form Kacheln
164. Form Netz (Radar)
165. Form Rangliste
166. Kennzahl Wörter
167. Kennzahl Wörter je Eintrag
168. Kennzahl Anteil an der Spalte in Prozent
169. Werkzeug `tabelle` kennt Kennzahlen und neue Formen
170. Lokale Befehle für die neuen Formen („… als Ring“)

Netz (neue Ansicht)
171. Kräftegraph aller sichtbaren Einträge, Farbe nach Ordner
172. Punktgröße nach Zahl der Verbindungen
173. Regler für die Mindestähnlichkeit
174. Nur [[Verweise]] zeigen
175. Titel ein- und ausblenden
176. Überfahren hebt Nachbarn und deren Titel hervor
177. Punkte ziehen
178. Verschieben und Zoomen
179. Klick öffnet den Eintrag
180. Ordner in der Seitenleiste grenzt das Netz ein
181. Was die KI zeigt, leuchtet auch im Netz
182. Neu anordnen
183. Netz als PNG
184. Tastenkürzel `g` `w`
185. `oeffne_ansicht` kennt das Netz

Aufgaben
186. Fälligkeit mit `@2026-12-10`
187. Fälligkeit mit `@10.12.` oder `@10.12.2026`
188. Liste „Fällig und überfällig“ für die nächsten sieben Tage, nach Datum sortiert
189. Kennzeichen „seit 2 Tagen“, „heute“, „morgen“, „in 5 Tagen“
190. Werkzeug `aufgaben` liefert die Fälligkeit mit

Schreiben und Statistik
191. Tagesziel in Wörtern mit Fortschrittsbalken
192. Bearbeitungen von heute zählen mit ihrem Zuwachs
193. Wortwolke der häufigsten Schlagwörter
194. Klick auf ein Wort filtert die Notizen

Schmale Bildschirme
195. Einspaltiges Layout unter 900 Pixel Breite
196. Leiste mit Menü, Suchen und KI/Eintrag
197. Eintragsfeld fährt beim Öffnen eines Eintrags aus

## Vierte Erweiterungsrunde (39)

Fundstücke (neue Ansicht)
198. Ansicht mit drei Reitern
199. Namen mit Anrede oder Titel (Frau, Herr, Dr., Prof.)
200. Ausdrückliche @Erwähnungen
201. Links, nach Website gruppiert
202. Zitate aus `>`-Zeilen und Text in Anführungszeichen
203. Klick zeigt die zugehörigen Einträge
204. Tastenkürzel `g` `f`
205. Werkzeug `fundstuecke`
206. Lokale Befehle „Zeig meine Links“, „Namen“, „Zitate“

Private Einträge
207. Eintrag als privat markieren
208. Private Einträge sind für Claude (API, Desktop, Code) beim Suchen, Lesen und Ändern unsichtbar
209. Kennzeichen „privat“ auf der Karte
210. Operator `ist:privat`

Wiedervorlage
211. Wiedervorlage morgen, in einer Woche, in einem Monat oder an einem Datum
212. Hinweis im Kern auf fällige Wiedervorlagen
213. Operator `ist:wiedervorlage`
214. Werkzeug `wiedervorlage`
215. Lokaler Befehl „Wiedervorlage“

Gestaltung, Sprache
216. Ordnerfarben frei wählen
217. Ordnerfarben zurücksetzen
218. Eintrag vorlesen (Sprachausgabe des Browsers)
219. Diktieren beim Schreiben (Spracherkennung des Browsers, wo verfügbar)
220. Lesbarkeitswert nach Amstad im Eintrag
221. Durchschnittliche Satzlänge

Bearbeiten
222. Ausgewählte Einträge zu einer Notiz zusammenführen (Originale bleiben, ausgeblendet)
223. Änderungsverlauf der Sitzung
224. Sprung zurück vor eine bestimmte Änderung
225. Wiederherstellen per Knopf und Strg Umschalt Z
226. Werkzeug `wiederherstellen`
227. Lokaler Befehl „Wiederherstellen“
228. Notiz aus der Zwischenablage per Knopf
229. Strg V unter „Hinzufügen“ legt eine Notiz an
230. Text in die App ziehen legt eine Notiz an
231. Strg S legt die Notiz beim Schreiben ab

Kern und Zeitachse
232. Zeitraffer: der Kern füllt sich in zeitlicher Reihenfolge, mit Monatsanzeige
233. Klickbare Ordnerlegende im Kern
234. Zeitachse nach Wochen gruppiert
235. Zeitachse nach Monaten gruppiert
236. Ordnerverteilung als Balken je Woche oder Monat

## Fünfte Erweiterungsrunde (29)

Import und Export
237. ZIP-Import, etwa der Export von ChatGPT oder Claude direkt als ZIP (gespeichert und Deflate)
238. ZIP-Export: jeder Eintrag als Markdown-Datei mit Kopfdaten, in Ordnern nach Sediment-Ordner
239. Verschlüsselte Sicherung herunterladen (AES-256-GCM, PBKDF2 mit 250 000 Runden)
240. Verschlüsselte Sicherung einspielen, mit Passwortabfrage

Sperre und Hinweise
241. App-Sperre mit PIN (nur die Oberfläche, die Daten im Browser bleiben unverschlüsselt)
242. Automatische Sperre nach 5, 15 oder 60 Minuten ohne Eingabe
243. Sofort sperren per Knopf oder Strg Umschalt L
244. Sperre gilt auch nach dem Neuladen
245. Benachrichtigung über fällige Aufgaben und Wiedervorlagen, einmal am Tag

Markdown und Bilder
246. Bilder in Einträgen anzeigen (Links und eingebettete Bilder)
247. Bild beim Schreiben mit Strg V einfügen
248. Bild in das Schreibfeld ziehen
249. Bild über einen Knopf wählen, auf höchstens 1200 Pixel verkleinert
250. Nummerierte Listen
251. Zitatblöcke
252. Tabellen
253. Durchgestrichen mit `~~`
254. Markierung mit `==`
255. Trennlinie

Suchen und Lesen
256. Zehn Schnellfilter über der Notizenliste (heute, diese Woche, mit Aufgaben, Gespräche usw.)
257. Tippfehlertolerante Suche („Sauerteik“ findet „Sauerteig“)
258. Zuletzt gesuchte Begriffe in der Befehlspalette
259. Vorschau eines [[Verweises]] beim Überfahren

Akten und Statistik
260. Verlauf der Akte als Monatsbalken
261. Personen in der Akte
262. Quellen im Netz in der Akte
263. Akte drucken
264. Jahre im Vergleich mit Monatsraster
265. Rechtschreibprüfung im Schreibfeld umschaltbar

## Sechste Erweiterungsrunde (27)

Import
266. Google Keep (Takeout-JSON, Checklisten und Labels)
267. WhatsApp-Chatexport (.txt, beide Datumsformate, Medienhinweise fallen weg)
268. Telegram Desktop (result.json, alle Chats)
269. X/Twitter-Archiv (tweets.js, ohne Retweets)
270. Mastodon-Archiv (outbox.json)
271. Chats mit Menschen zeigen „Gegenüber“ statt „KI“

Tafel
272. Tafel-Ansicht: Spalten nach den Werten eines Schlagwort-Schemas, dazu „Ohne Wert“
273. Karten zwischen Spalten ziehen ändert den Wert
274. Neue Karte direkt in einer Spalte
275. Schema „Status“ mit einem Klick anlegen

Lernkarten
276. Zeilen „Frage :: Antwort“ werden zu Lernkarten
277. Wiederholungsplan mit vier Bewertungen (vereinfachtes SM-2), „Nochmal“ kommt in derselben Runde wieder
278. Bedienung mit Leertaste und Tasten 1 bis 4
279. Anzeige fälliger und gelernter Karten, Datum der nächsten Fälligkeit

Schreiben
280. Ähnliche Einträge erscheinen schon beim Tippen, mit Prozentwert
281. Ähnlichen Eintrag als [[Verweis]] einfügen
282. Fokus-Timer 25 Minuten mit Restzeit im Knopf
283. Ton und Systemmitteilung am Ende des Fokus
284. Fokus-Protokoll: Minuten heute und in den letzten 7 Tagen
285. Eigene Vorlagen aus dem aktuellen Text speichern
286. Eigene Vorlage einfügen
287. Eigene Vorlage löschen

Auswertung und Verwaltung
288. Kurzfassung langer Notizen aus den zwei zentralsten Sätzen
289. Stimmungsverlauf aus „Stimmung: 4“ oder „Laune 3/5“ als Linie in der Statistik
290. Schlagwort-Verwaltung mit Anzahl je Schlagwort
291. Schlagwort überall umbenennen
292. Schlagwort aus allen Einträgen entfernen

## Siebte Erweiterungsrunde (27)

Import
293. Browser-Lesezeichen (Netscape-HTML aus Firefox, Chrome, Safari), eine Notiz je Lesezeichenordner
294. Kalenderdateien (.ics), jeder Termin als Notiz zum Termindatum

Kalender
295. Monatsansicht mit der Zahl der Einträge je Tag
296. Monate blättern, Sprung zu heute
297. Tag anklicken zeigt seine Einträge
298. Markierung fälliger Aufgaben und Wiedervorlagen im Kalender
299. Wochenrückblick als Notiz: Einträge, Wörter, Ordner, Themen, Erledigtes, Stimmung

Bearbeiten
300. Gliederung im Eintrag springt zur Überschrift
301. Suchen und Ersetzen über alle Notizen mit Vorschau samt Kontext
302. Optionen Groß/klein, ganzes Wort, regulärer Ausdruck
303. Ersetzen legt neue Versionen an, ein Rückgängig nimmt alles zurück, unveränderte Notizen bleiben unberührt

Lernkarten
304. Lückentext mit {{…}}, jede Lücke eine eigene Karte
305. Prognose der fälligen Karten für die nächsten sieben Tage
306. Lernkarten auf den gewählten Ordner beschränkt

Export
307. Eine HTML-Seite mit Inhaltsverzeichnis, lesbar ohne Sediment, druckbar
308. Einzelner Ordner als ZIP mit Markdown-Dateien

KI-Werkzeuge (jetzt 36)
309. lernkarten
310. tafel_setzen
311. stimmung
312. kurzfassung
313. wochenrueckblick

Lokale Befehle
314. „Was muss ich lernen“
315. „Stimmung“
316. „Kalender“
317. „Tafel“
318. „Wochenrückblick“

Bedienung
319. Tastenkürzel g b, g l, g c für Tafel, Lernkarten und Kalender, dazu Einträge in der Befehlspalette

## Achte Erweiterungsrunde (27)

Import
320. Readwise (CSV), eine Notiz je Buch mit allen Markierungen und eigenen Anmerkungen
321. Anki-Textexport (Tab-getrennt), wird zu einer Notiz mit Lernkarten-Zeilen
322. Notion-Export: Kennungen aus Dateinamen entfernt, Links zwischen Seiten werden [[Verweise]]
323. Obsidian Canvas (.canvas): Textkarten, Dateien, Links und Verbindungen
324. Simplenote (notes.json)
325. Jupyter-Notebooks (.ipynb): Markdown als Text, Code als Codeblock

Gewohnheiten (im Kalender)
326. Gewohnheit anlegen
327. Abhaken im 30-Tage-Raster, auch rückwirkend
328. Aktuelle Serie und Zahl der Tage in den letzten 30
329. Gewohnheit löschen

Einträge
330. Notiz an den Überschriften „##“ in einzelne Notizen aufteilen, das Original wird Inhaltsverzeichnis
331. Markierten Text als eigene Notiz auslagern, an seiner Stelle steht ein [[Verweis]]
332. Lesemodus im Vollbild mit Serifenschrift, Schriftgröße und Lesefortschritt
333. Eintrag oder markierten Text als Bild (PNG) in Schwarz und Gold

Schreiben
334. Variablen in Vorlagen: {datum} {wochentag} {uhrzeit} {kw} {monat} {jahr} {gestern} {morgen}
335. Schreibmaschinenmodus: die aktuelle Zeile bleibt in der Mitte
336. Fokusdauer wählbar (15 bis 90 Minuten)

Lernkarten
337. Lernstatistik: heute und insgesamt, Anteil gewusster Karten
338. Export für Anki (Tab-getrennt mit Schlagwort je Notiz)
339. Fällige Lernkarten in der täglichen Benachrichtigung

Statistik
340. Die längsten Schreibpausen mit Datum
341. Wortschatz: Zahl verschiedener Wörter und neue Wörter je Monat

KI-Werkzeuge (jetzt 39)
342. gewohnheiten
343. gewohnheit_abhaken
344. aufteilen

Lokale Befehle
345. „Gewohnheiten“
346. „Hake Laufen ab“

## Neunte Erweiterungsrunde (29)

Import
347. Pocket-Export (ril_export.html), eine Notiz je Liste mit Schlagwörtern
348. Goodreads-Bibliothek (CSV): je Buch Bewertung, Regal, Lesedatum, Rezension
349. Untertitel und Transkripte (.srt, .vtt) als Fließtext
350. E-Mails (.eml) mit MIME-Teilen, Base64, Quoted-Printable und kodierten Betreffzeilen
351. Kontakte (.vcf), je Kontakt eine Notiz
352. Datum aus Dateinamen wie bei Obsidian- und Logseq-Tagesnotizen (2024-03-15.md, 2024_03_15.md)

Ordnen
353. Archivieren: Eintrag verschwindet aus Kern, Ansichten und Suche, bleibt erhalten
354. Archiv durchsuchen mit ist:archiviert
355. Farbmarkierung in sechs Farben
356. Filter farbe:rot und ist:markiert

Einträge und Markdown
357. Schnellnotiz von überall mit Alt+N
358. Zitat des Tages aus dem eigenen Bestand im Kern
359. Wortzahl je Version als Balken
360. Aufgabenstand auf den Karten (etwa 2/5)
361. Fußnoten [^1] mit Sprung zur Anmerkung
362. Hinweiskästen > [!warning], [!tip], [!note] und weitere
363. Knopf zum Kopieren von Codeblöcken

Tafel, Kalender, Statistik
364. Höchstzahl je Spalte auf der Tafel, Überschreitung rot markiert
365. Wochenansicht im Kalender mit Uhrzeit und Titel je Eintrag
366. Typische Wörter je Jahr
367. Länge der Notizen im Verlauf (Wörter im Schnitt je Monat)

Lernen und Gewohnheiten
368. Umgekehrte Lernkarten mit „:::“ (beide Richtungen)
369. Karten aussetzen und wieder aufnehmen
370. Wochenziel für Gewohnheiten (x-mal pro Woche)

Datenschutz
371. JSON-Export ohne private (und auf Wunsch ohne archivierte) Einträge, ohne Schlüssel und PIN

KI-Werkzeuge (jetzt 41)
372. archivieren
373. markieren

Lokale Befehle
374. „Archiviere das“
375. „Markiere das blau“

## Zehnte Erweiterungsrunde (26)

Import
376. RSS- und Atom-Feeds (.xml, .rss, .atom), je Artikel eine Notiz
377. Joplin (RAW-Export), nur Notizen, mit ursprünglichem Datum
378. TiddlyWiki (JSON), Wiki-Syntax in Markdown übersetzt, Systemtiddler ausgelassen
379. Zotero (CSV): Autoren, Jahr, Zeitschrift, Kurzfassung, Link, Schlagwörter
380. Discord (DiscordChatExporter-JSON) als Gespräch
381. Slack-Export, je Kanal und Tag ein Gespräch, Links lesbar
382. Facebook Messenger und Instagram (message_1.json), Umlaute repariert

Gespräche
383. Suche innerhalb eines Gesprächs mit Markierung und Sprung von Treffer zu Treffer
384. Einzelne Nachricht als eigene Notiz übernehmen
385. Gesprächsstatistik: Nachrichten und Wörter je Seite, Dauer

Einträge
386. Per E-Mail senden
387. Nachbarschaftsnetz: ähnliche, verlinkte und verweisende Einträge als kleines Netz, anklickbar
388. Rückverweise mit der Textstelle, an der verwiesen wird

Schreiben
389. Vorschläge für #Schlagwörter beim Tippen
390. Wortzahl und Zeichenzahl der Auswahl

Mehrfachauswahl
391. Mehrere Einträge auf einmal markieren
392. Mehrere Einträge auf einmal archivieren

Gewohnheiten und Lernen
393. Gewohnheiten nach Wochentag
394. Lernkarten mit eingetippter Antwort, fehlertolerant verglichen (Akzente, kleine Tippfehler)
395. Tageslimit für neue Lernkarten

Suche und Export
396. Verwandte Suchbegriffe unter der Notizsuche, anklickbar
397. OPML-Export nach Ordnern

KI-Werkzeuge (jetzt 43)
398. rueckverweise
399. verwandte_begriffe

Lokale Befehle
400. „Was verweist hierher“
401. „Verwandte Begriffe zu Geige“

## Elfte Erweiterungsrunde (25)

Bestandscheck (unter „Mehr“)
402. Verweise ins Leere: [[Titel]], zu denen es keine Notiz gibt
403. Fehlende Notiz mit einem Klick anlegen
404. Fast leere Notizen, einzeln archivierbar
405. Notizen mit gleichem Titel

Zeitkapseln
406. Text als Zeitkapsel bis zu einem Datum verschließen, bis dahin überall ausgeblendet
407. Übersicht, wie viele Kapseln verschlossen sind und wann die nächste aufgeht
408. Geöffnete Kapsel erscheint als Hinweis im Kern

Notizen
409. Tabellenansicht mit Ordner, Art, Datum, Wörtern, Fassungen und Rückverweisen, nach jeder Spalte sortierbar, Suche wirkt mit
410. Bildergalerie aller eingebetteten Bilder, Klick öffnet die Notiz

Stilprüfung beim Schreiben
411. Füllwörter mit Anzahl
412. Sätze über 30 Wörter
413. Wiederholungen auf engem Raum, Klick springt zur Stelle

Lernen, Kalender, Tafel
414. Lernkarten-Vorschläge aus Zeilen wie „Begriff: Erklärung“ oder „X ist ein …“, mit Übernahme
415. Datumsangaben im Text („am 12.12.“, „am 3. Januar 2027“) als Marken im Kalender
416. Tafelkarten nach Datum oder Titel sortieren
417. Gewohnheiten als CSV herunterladen

Statistik und Akten
418. Am meisten verlinkte Notizen
419. Am häufigsten bearbeitete Notizen
420. Beschreibung je Ordner in den Lebenden Akten

KI-Werkzeuge (jetzt 46)
421. bestandscheck
422. zeitkapsel
423. stilpruefung

Lokale Befehle
424. „Was ist kaputt“
425. „Zeitkapsel bis 2029-05-01: Text“
426. „Prüfe meinen Stil“

## Zwölfte Erweiterungsrunde (29)

Aufgaben
427. Priorität mit `!!!`, `!!` oder `!` in der Aufgabe, eigene Ansicht „Nach Priorität“
428. Wiederkehrende Aufgaben (`@täglich`, `@werktags`, `@wöchentlich`, `@zweiwöchentlich`, `@monatlich`, `@jährlich`): Abhaken legt die nächste mit neuem Datum an, Monatsende und 29. Februar werden abgefangen
429. Alle Häkchen einer Notiz zurücksetzen, etwa für Packlisten
430. Offene Aufgaben mit Datum als Kalenderdatei (.ics)

Schreiben
431. Textbausteine: eigenes Kürzel wie `;gruss` wird beim Tippen ersetzt, dazu `;heute`, `;jetzt`, `;iso`
432. Wortziel je Notiz („Ziel: 800 Wörter“) mit Fortschrittsbalken im Eintrag und beim Schreiben
433. Aus einer Tabellenkalkulation kopierte Zellen werden beim Einfügen zur Markdown-Tabelle

Einträge
434. Tabellen im Eintrag per Klick auf den Spaltenkopf sortieren, Zahlen mit Komma richtig
435. Blättern zum älteren und neueren Eintrag desselben Ordners
436. Als Verweis kopieren (`[[Titel]]`)
437. Später lesen: vormerken, Zeichen auf der Karte

Übersichten
438. Glossar aus „Begriff: Erklärung“ und Lernkarten, alphabetisch mit Sprungleiste
439. Glossar als Markdown herunterladen
440. „Demnächst“ im Kalender: fällige Aufgaben, erwähnte Daten und Wiedervorlagen der nächsten 30 Tage
441. Ordner im Vergleich: Einträge, Wörter, Wörter je Eintrag, letzte Aktivität
442. Fokuszeit der letzten 14 Tage als Balken

Suchoperatoren (Varianten, einzeln gezählt)
443. `ist:später`
444. `hat:bild`
445. `hat:tabelle`
446. `hat:ziel`
447. `re:` mit regulärem Ausdruck

KI-Werkzeuge (jetzt 50)
448. glossar
449. ordnerstatistik
450. spaeter_lesen
451. demnaechst

Lokale Befehle
452. „Glossar“
453. „Später lesen“
454. „Was wollte ich lesen?“
455. „Was steht demnächst an?“

## Dreizehnte Erweiterungsrunde (24)

Verweise
456. Einbetten mit `![[Titel]]`: der andere Eintrag erscheint als Kasten im Text
457. Einbetten eines Abschnitts mit `![[Titel#Überschrift]]`
458. Verweis auf einen Abschnitt `[[Titel#Überschrift]]` öffnet den Eintrag und springt zur Überschrift, fehlende Abschnitte sind markiert; der Bestandscheck zählt sie nicht als Verweis ins Leere

Rechnen und Summen
459. Rechnen beim Tippen: `19,99*3=` ergänzt das Ergebnis, mit Klammern, Potenz und Prozent, ohne `eval`
460. Summe aller Beträge (€, EUR) im Eintrag
461. Summe aller Zeitangaben (1:30 h, 2 h, 45 min) im Eintrag
462. Beträge je Monat in der Statistik

Schreiben
463. Schreibanstoß: 30 eigene Fragen als Einstieg
464. Aufräumen: Leerzeichen am Zeilenende, mehrfache Leerzeilen, fremde Aufzählungszeichen
465. Markierte Zeilen sortieren (Überschrift bleibt oben, Zahlen in natürlicher Reihenfolge)
466. Doppelte Zeilen entfernen
467. Liste umschalten: Zeilen, Aufzählung, nummerierte Liste

Einträge
468. Suche im Eintrag mit Markierung und Sprung von Treffer zu Treffer (bei längeren Notizen)
469. Als Zitat kopieren: markierter Text oder erster Absatz mit Quelle `[[Titel]]` und Datum
470. Eintrag als eigenständige HTML-Datei

Übersichten
471. Geschriebene Wörter der letzten 30 Tage als Balken, Bearbeitungen mit ihrem Zuwachs
472. Zufälliger Eintrag aus einem Ordner (in der Akte)

KI-Werkzeuge (jetzt 54)
473. rechnen
474. summen
475. schreibanstoss
476. abschnitt

Lokale Befehle
477. „Rechne 19,99 * 3“ und „Was ist 2^8?“
478. „Summe“ für den offenen Eintrag
479. „Schreibanstoß“

## Vierzehnte Erweiterungsrunde (29)

Fundstücke
480. E-Mail-Adressen, mit mailto-Link
481. Telefonnummern mit Vorwahl, mit tel-Link; Datumsangaben und kurze Zahlen fallen heraus
482. Orte aus Zeilen wie „Ort:“, „Adresse:“, „Treffpunkt:“
483. Abkürzungen mit Bedeutung aus „ABK (Erklärung)“ und „Erklärung (ABK)“, abgeglichen über die Anfangsbuchstaben

Geburtstage
484. Geburtstage aus „Geburtstag: 12.03.1990“ oder „Name – Geburtstag: 1990-03-12“ als Ring im Kalender, in jedem Jahr und beim Blättern
485. Geburtstage unter „Demnächst“ mit Alter

Schreiben
486. Überschriften nummerieren (1, 1.1, …), ein zweiter Klick entfernt die Nummern
487. Inhaltsverzeichnis aus den Überschriften unter den Titel setzen, ein erneuter Klick ersetzt das alte
488. Typografie: „deutsche Anführungszeichen“, Apostroph, Auslassungspunkte, Bis-Strich zwischen Zahlen; Code bleibt unverändert
489. Ablenkungsfrei schreiben: nur das Schreibfeld, Esc beendet

Einträge
490. Mit einer anderen Notiz vergleichen, wortweise mit Hervorhebung
491. Gliederung als Mindmap

Papierkorb und Speicher
492. Eintrag in den Papierkorb legen, danach überall ausgeblendet, auch für Suche und KI
493. Aus dem Papierkorb wiederherstellen
494. Einzelnen Eintrag endgültig löschen
495. Papierkorb leeren
496. Speicherplatz: Datenmenge, Anteil eingebetteter Bilder, vom Browser belegter und freier Platz

Suchoperatoren (Varianten, einzeln gezählt)
497. `hat:email`
498. `hat:telefon`
499. `hat:ort`
500. `hat:geburtstag`

KI-Werkzeuge (jetzt 59)
501. kontakte
502. geburtstage
503. abkuerzungen
504. notizen_vergleichen
505. papierkorb

Lokale Befehle
506. „Wer hat bald Geburtstag?“
507. „Abkürzungen“
508. „Wirf das weg“

## Fünfzehnte Erweiterungsrunde (21)

Import
509. Word (.docx): Titel, Überschriften, Listen mit Einrückung, Kästchen, fett und kursiv, Zitate, Tabellen, Erstelldatum aus den Dokumenteigenschaften
510. OpenDocument-Text (.odt): Überschriften, Listen, Tabellen, fett und kursiv über die Formatvorlagen, Zitate, Erstelldatum
511. EPUB: ein Eintrag je Buch mit Autor und Kapiteln in Lesereihenfolge
512. Google Tasks (Tasks.json aus Takeout): eine Notiz je Liste, Unteraufgaben eingerückt, erledigt, Fälligkeit, Notizen
513. Todoist (CSV): Einrückung, Priorität als `!!!`/`!!`/`!`, Datum, Beschreibung
514. Trello (Board-JSON): eine Notiz je offener Karte mit Liste, Labels als Schlagwörter, Fälligkeit, Checklisten, Kommentaren
515. Instapaper (CSV) mit Markierung und Ordner
516. Raindrop.io (CSV) mit Auszug, Notiz, Markierungen, Sammlung und Schlagwörtern
517. Letterboxd (CSV): Filme mit Sternen, Datum, Wiederholung, Rezension und Schlagwörtern
518. Kindle-Notizbuch (HTML-Export der Kindle-App): Kapitel, Markierungen mit Fundstelle, eigene Notizen
519. Markdown mit YAML-Frontmatter: Titel, Datum, Schlagwörter und Aliasse werden übernommen statt verworfen

Export
520. Eintrag als Word-Datei (.docx) mit Formatvorlagen für Titel, Überschriften, Listen, Zitat und Code, mit Tabellen
521. Eintrag als Klartext kopieren, ohne Markdown-Zeichen
522. Lernkarten als CSV mit Fälligkeit, Intervall, Wiederholungen und Leichtigkeit
523. Tafel als CSV mit Spalte, Titel, Ordner und Datum

Lesen
524. Abschnitte im Eintrag per Klick auf die Überschrift einklappen
525. Lesefortschritt als Balken oben im Eintrag
526. Bilder per Klick vergrößern, Esc oder Klick schließt
527. Zurück und Vor zwischen geöffneten Einträgen, auch mit Alt+← und Alt+→

Lokale Befehle
528. „Als Word exportieren“
529. „Zurück“

## Sechzehnte Erweiterungsrunde (22)

Kalender und Rückblick
530. Monatsrückblick als Notiz für den angezeigten Monat: Einträge, Wörter, Schreibtage, Ordner, Schlagwörter, Stimmung, erledigte Aufgaben, längste Einträge und ein leerer Abschnitt für eigene Gedanken
531. Jahresrückblick als Notiz mit Einträgen je Monat
532. Neuer Eintrag für einen gewählten Kalendertag, mit diesem Datum angelegt
533. Gewohnheit umbenennen, der Verlauf bleibt
534. Gewohnheit pausieren und fortsetzen, pausierte stehen eingeklappt unter „Pausiert“

Schreiben
535. Schriftart des Schreibfelds: Serif, ohne Serifen oder Schreibmaschine
536. Zeilenbreite des Schreibfelds: schmal, normal, breit

Versionen
537. Version benennen, der Name steht in der Versionsliste
538. Ältere Version als neue Notiz übernehmen

Mehrfachauswahl
539. Ausgewählte Einträge in den Papierkorb
540. Ausgewählte Einträge als ZIP mit Markdown-Dateien
541. Ausgewählte Einträge als eine Word-Datei

Verbindungen und Suche
542. Weg zwischen zwei Einträgen über Verweise und Ähnlichkeit, mit Art jeder Verbindung (Rückblicke werden als Zwischenschritt übersprungen)
543. Vorschläge für Suchoperatoren beim Tippen, übernehmen mit Tab, Enter oder Klick
544. Ordnerreihenfolge in der Seitenleiste: Standard, Name, Größe, zuletzt aktiv

Statistik
545. Raster Wochentag mal Uhrzeit, wann geschrieben wird
546. Lernverlauf der letzten 30 Tage mit Quote gewusst

KI-Werkzeuge (jetzt 61)
547. `rueckblick`: Monats- oder Jahresrückblick anlegen
548. `weg`: Weg zwischen zwei Einträgen

Lokale Befehle
549. „Monatsrückblick“
550. „Jahresrückblick“
551. „Wie hängt X mit Y zusammen?“

## Siebzehnte Erweiterungsrunde (35)

Kalender
552. Gesetzliche Feiertage bundesweit im Monatskalender, mit Namen im Tag und in der Tagesansicht
553. Landesfeiertage für ein gewähltes Bundesland (alle 16, Regeln ab 2023)
554. Kalenderwochen in der Monatsansicht
555. Feiertage unter „Demnächst“
556. Countdowns: Tage bis zu einem Termin oder seit einem Ereignis

Rechnen beim Tippen (nach „=“)
557. Datum plus oder minus Tage, Wochen, Monate, Jahre („heute + 30 Tage =“), Monatsende wird abgefangen
558. Tage zwischen zwei Daten („24.12.2026 - heute =“)
559. Tage bis oder seit einem Datum („bis 24.12. =“)
560. Wochentag und Kalenderwoche eines Datums („3.10.2027 =“)
561. Benannte Tage in der Datumsrechnung: Heiligabend, Weihnachten, Silvester, Neujahr, Ostern
562. Einheiten umrechnen: Länge („5 km in mi =“) (Varianten, einzeln gezählt)
563. Einheiten umrechnen: Masse (Varianten, einzeln gezählt)
564. Einheiten umrechnen: Volumen (Varianten, einzeln gezählt)
565. Einheiten umrechnen: Fläche (Varianten, einzeln gezählt)
566. Einheiten umrechnen: Temperatur (Celsius, Fahrenheit, Kelvin) (Varianten, einzeln gezählt)
567. Einheiten umrechnen: Geschwindigkeit (Varianten, einzeln gezählt)
568. Einheiten umrechnen: Zeit (Varianten, einzeln gezählt)
569. Einheiten umrechnen: Datenmenge, dezimal und binär (Varianten, einzeln gezählt)

Schreiben
570. Pomodoro: 25 Minuten schreiben, 5 Minuten Pause, Restzeit im Knopf, Zähler je Tag
571. Schreibsprint mit frei wählbarer Dauer: geschriebene Wörter, Wörter pro Minute, Hinweis auf den bisher besten Sprint
572. Schreibweise der Markierung umschalten: Wortanfänge groß, GROSS, klein
573. Reihenfolge markierter Zeilen umkehren

Eintrag
574. Häufigste Wörter im Eintrag (ohne Füllwörter)
575. Verteilung der Satzlängen mit Mittelwert
576. Die drei längsten Sätze
577. Lesestelle merken: ein langer Eintrag öffnet dort, wo man aufgehört hat, mit „Zum Anfang“

Aussehen
578. Hoher Kontrast für dunkles und helles Thema

KI-Werkzeuge (jetzt 64)
579. `feiertage`: Feiertage eines Jahres, bundesweit oder je Land
580. `umrechnen`: Einheiten umrechnen
581. `datum`: mit Daten rechnen

Lokale Befehle
582. „Wie viele Tage bis Weihnachten?“ und „Wie viele Tage seit 1.1.2026?“
583. „Rechne 10 km in Meilen“, „5 kg in lb“
584. „Wann ist Ostern 2027?“
585. „Feiertage 2027“ (mit dem eingestellten Bundesland)
586. „Pomodoro starten“

## Achtzehnte Erweiterungsrunde (25)

Zeilen und Text im Schreibfeld
587. Zeilen verschieben mit Alt+↑ und Alt+↓, auch mehrere markierte
588. Zeilen duplizieren mit Alt+Umschalt+↑ und Alt+Umschalt+↓
589. Markierte Zeilen mit Tab gemeinsam einrücken
590. Ausrücken mit Umschalt+Tab
591. Überschrift setzen mit Alt+1 bis Alt+6, Alt+0 entfernt sie
592. Zeile zur Aufgabe machen und abhaken mit Alt+T, auch aus Aufzählung oder nummerierter Liste
593. Zeilen verbinden mit Alt+J, Listenzeichen der angehängten Zeile fallen weg
594. Markierung beim Tippen von Klammer, Anführungszeichen, `*`, `_`, `` ` ``, `~` oder `=` umschließen
595. Link nach außen mit Alt+L, eine markierte Adresse wird zum Linkziel
596. Fußnote einfügen mit der nächsten freien Nummer, Text am Ende
597. Gehe zu Zeile mit Alt+G

Suchen und Ersetzen im Schreibfeld
598. Suchen mit Strg+F: Trefferzahl, vor und zurück mit Enter und Umschalt+Enter, Groß- und Kleinschreibung
599. Ersetzen mit Strg+H, einzeln oder alle

Statuszeile
600. Cursorposition als Zeile und Spalte
601. Wie oft das markierte Wort im Text vorkommt

Tabellen im Schreibfeld
602. Neue Tabelle einfügen
603. Tabelle ausrichten, die Ausrichtung aus der Trennzeile bleibt
604. Zeile darunter einfügen
605. Spalte rechts einfügen
606. Zeile löschen
607. Spalte löschen
608. Nach der Spalte unter dem Cursor sortieren, Zahlen werden erkannt, zweimal kehrt die Reihenfolge um
609. Tab und Umschalt+Tab springen zwischen Zellen, am Ende kommt eine neue Zeile dazu

KI-Werkzeuge (jetzt 65)
610. `tabellen_ausrichten`: alle Tabellen eines Eintrags ausrichten, alte Fassung als Version

Lokale Befehle
611. „Tabellen ausrichten“

## Neunzehnte Erweiterungsrunde (24)

Aufgaben
612. Eisenhower-Matrix: wichtig (Priorität !! oder !!!) und dringend (fällig in drei Tagen oder überfällig) in vier Feldern
613. Aufgabe auf morgen verschieben, das @Datum wird ersetzt oder angehängt
614. Aufgabe um eine Woche verschieben
615. Ansicht „Wartet auf“, nach Person gruppiert (`wartet auf Name` in der Aufgabe)
616. Aufgaben filtern, der Filter bleibt beim Wechsel der Ansicht
617. Abgehakte Aufgaben je Woche über acht Wochen, aus den Versionen gezählt
618. Zahl der überfälligen Aufgaben am Menüpunkt

Zeiterfassung
619. Stoppuhr am Eintrag, ein Start an einem anderen Eintrag stoppt den laufenden
620. Laufende Stoppuhr in der Seitenleiste mit Stopp
621. Zeit nachtragen in Minuten oder als h:mm
622. Sitzungen eines Eintrags ansehen und löschen
623. Zeitbericht der letzten 30 Tage je Ordner
624. Erfasste Zeit je Tag über 14 Tage
625. Alle Zeiten als CSV
626. Suchoperator `hat:zeit`

Rezepte
627. Portionen umrechnen, zählbare Zutaten werden auf halbe Stücke gerundet
628. Einkaufsliste aus ausgewählten Rezepten: gleiche Zutaten addiert, kg und g sowie l und ml zusammengefasst

KI-Werkzeuge (jetzt 68)
629. `zeiterfassung`: starten, stoppen, nachtragen, Bericht
630. `einkaufsliste`
631. `aufgabe_verschieben`

Lokale Befehle
632. „Stoppuhr starten“
633. „Stopp“
634. „Zeitbericht“
635. „Was ist wichtig und dringend?“

## Zwanzigste Erweiterungsrunde (23)

Import (geprüft mit Dateien, die pandoc und LibreOffice erzeugt haben; BibTeX und RIS von Hand nach Formatbeschreibung)
636. Org-mode (.org): Überschriften, fett, kursiv, Code, durchgestrichen, Links, Listen, Zitat, Codeblöcke, Tabellen; Eigenschaften-Schubladen fallen weg
637. Org-Aufgaben: TODO, NEXT und DONE werden zu Aufgaben, `[#A]` zu `!!!`, SCHEDULED und DEADLINE zu `@Datum`, Tags zu Schlagwörtern
638. reStructuredText (.rst): Titel, Abschnitte in der Reihenfolge ihrer Unterstreichung, Links, Literal-Blöcke, Zitate, einfache Tabellen
639. AsciiDoc (.adoc): Titel, Abschnitte, Listen mit Ebenen, Zitat- und Codeblöcke, Tabellen, Querverweise als [[Verweis]]
640. LaTeX (.tex): Abschnitte, Hervorhebungen, `\href`, verschachtelte itemize- und enumerate-Listen, quote, verbatim, tabular und longtable, `\cite` als Zitat
641. Textile (.textile)
642. MediaWiki (.wiki): Überschriften, Hervorhebungen, Links, Wiki-Links als [[Verweis]], Listen, Tabellen, pre und blockquote
643. RTF (.rtf): Formatvorlagen für Titel, Überschriften, Zitat und Code, fett und kursiv, Links, Aufzählungen mit Ebenen, nummerierte Absätze, Tabellen, Code an der Schrift erkannt
644. BibTeX (.bib): eine Quellennotiz je Eintrag mit Autor, Jahr, Zeitschrift, Verlag, Seiten, DOI, Schlagwörtern und Zitierschlüssel
645. RIS (.ris), das Austauschformat von Zotero, Citavi und EndNote

Zitieren
646. Zitate im Text mit `[@schlüssel]`, `[@schlüssel, S. 12]` oder `[@a; @b]` erscheinen als „(Autor Jahr, S. 12)“ mit Link zur Quelle
647. Literaturverzeichnis unter dem Eintrag, Schlüssel ohne Quellennotiz werden genannt
648. Literaturverzeichnis als Text kopieren
649. Zitierte Quellen eines Eintrags als BibTeX
650. Alle Quellen als BibTeX
651. Suchoperator `hat:zitat`
652. Suchoperator `hat:quelle`

Export
653. Eintrag als LaTeX: Abschnitte, Listen, Aufgaben, Zitat, Tabelle, Code, Zitate als `\cite`
654. Eintrag als Org-mode-Datei

KI-Werkzeuge (jetzt 70)
655. `literatur`: Quellen mit Zitierschlüssel suchen
656. `literaturverzeichnis`: Verzeichnis eines Eintrags als Text und BibTeX

Lokale Befehle
657. „Literaturverzeichnis“
658. „Als LaTeX exportieren“

## Einundzwanzigste Erweiterungsrunde (29)

Haushaltsbuch (Buchungen sind Listenzeilen mit Betrag und #Kategorie, etwa „- 12,50 € Bäcker #essen“)
659. Buchungszeilen erkennen, auch „€ 4,20“ und „1.234 €“; Aufgaben, Budgetzeilen und Codeblöcke zählen nicht
660. Einnahmen mit Pluszeichen („+2.400 €“) oder `#einnahme`
661. Datum aus `@2026-12-03` in der Zeile, sonst aus der Fassung des Eintrags, in der die Zeile dazukam
662. Daueraufträge mit „monatlich“, wahlweise begrenzt durch „bis @Datum“, in jedem Monat gebucht
663. Monatsbudgets mit „Budget #essen 300 €“, eine spätere Notiz überschreibt eine frühere
664. Monatsübersicht in der Statistik: Einnahmen, Ausgaben, Saldo
665. Monate blättern, Sprung zurück zum aktuellen Monat
666. Ausgaben im Vergleich zum Vormonat in Prozent
667. Ausgaben je Kategorie mit Balken, Anteil und Budgetmarke
668. Überschrittene Budgets rot markiert und als Hinweis genannt
669. Die fünf größten Ausgaben des Monats mit Link zur Notiz
670. Saldo der letzten zwölf Monate als Balken über und unter der Nulllinie
671. Schnellbuchung mit Eingabefeld, landet mit heutigem Datum in der Notiz „Haushaltsbuch“, die bei Bedarf angelegt wird
672. Alle Buchungen als CSV
673. Buchungen im Eintrag: Anzahl, Einnahmen, Ausgaben, Saldo, Summen je Kategorie
674. Suchoperator `hat:buchung`
675. Suchoperator `kat:name` (Notizen mit Buchungen dieser Kategorie)

Kanban-Board für Aufgaben
676. Ansicht „Board“ mit den Spalten Offen, In Arbeit und Erledigt
677. Karte ziehen und ablegen ändert den Text: Haken für erledigt, Schlagwort `#läuft` für in Arbeit
678. Pfeilknöpfe auf jeder Karte als Alternative zum Ziehen
679. Grenze für gleichzeitig laufende Aufgaben, einstellbar, mit Warnung bei Überschreitung
680. Suchoperator `hat:inarbeit`

KI-Werkzeuge (jetzt 73)
681. `haushalt`: Monatsübersicht für einen Monat
682. `buchen`: Buchung ins Haushaltsbuch
683. `aufgabe_status`: offen, in Arbeit oder erledigt setzen

Lokale Befehle
684. „Wie viel habe ich diesen Monat (für essen) ausgegeben?“, auch für den letzten Monat oder einen Monatsnamen
685. „Budget“
686. „Buche 4 € Eis #freizeit“
687. „Was ist in Arbeit?“

## Zweiundzwanzigste Erweiterungsrunde (25)

Mediathek (Notizen mit #buch, #film, #serie, #podcast oder #hörbuch außerhalb von Listenpunkten; Importe aus Goodreads und Letterboxd erscheinen ohne Zutun)
688. Eigene Ansicht „Mediathek“ mit Karten für Art, Titel, Autor, Erscheinungsjahr aus „(1984)“, Sterne, Status und Datum
689. Bewertung aus „Bewertung: ★★★★½“ oder „Bewertung: 4/5“
690. Status aus „Status:“ oder „Regal:“ (geplant, dabei, fertig, abgebrochen), sonst abgeleitet aus Bewertung, Fertig-Datum oder Fortschritt
691. Fortschritt aus „Seite 120 von 300“ oder „Folge 3/26“ mit Balken
692. Filter nach Art mit Anzahl (Varianten, einzeln gezählt: Bücher, Filme, Serien, Podcasts, Hörbücher)
693. (Variante) Filme
694. (Variante) Serien
695. (Variante) Podcasts
696. (Variante) Hörbücher
697. Filter nach Status
698. Sortierung nach Datum, Bewertung, Titel oder Autor
699. Suche nach Titel oder Autor
700. Neues Medium aus Titel, Autor und Art direkt auf die Liste
701. Zufälliger Vorschlag aus dem Geplanten
702. Leseziel und Filmziel („Leseziel 2026: 20“) mit Balken, Soll bis heute und Vorsprung oder Rückstand
703. Jahresbilanz: Anzahl je Art, Seiten, Durchschnittsbewertung, am besten bewertetes Medium
704. Am häufigsten gelesene Autoren mit Schnitt
705. Mediathek als CSV
706. Im Eintrag: Sterne zum Anklicken, zweiter Klick auf denselben Stern gibt einen halben weniger, × entfernt die Bewertung
707. Im Eintrag: Status setzen; „fertig“ trägt „Gelesen:“, „Gesehen:“ oder „Gehört:“ mit Datum ein, ein anderer Status nimmt es wieder heraus
708. Im Eintrag: Fortschritt eintragen, bei der letzten Seite wird das Medium fertig
709. Lesetempo in Seiten oder Folgen je Tag aus den Fassungen, mit geschätztem Ende
710. Suchoperatoren `medium:buch` (auch film, serie, podcast, hörbuch, alle), `sterne:>=4` und `regal:geplant`

KI-Werkzeuge (jetzt 75) und lokale Befehle
711. `mediathek` und `medium_setzen`
712. „Was lese ich gerade?“, „Was soll ich als Nächstes lesen?“ (oder schauen), „Leseziel“, „Wie viele Bücher habe ich dieses Jahr gelesen?“

## Dreiundzwanzigste Erweiterungsrunde (23)

Kontaktpflege (Notizen mit #kontakt oder #person außerhalb von Listenpunkten; importierte .vcf-Kontakte zählen ohne Zutun)
713. Ansicht „Personen“ mit Karten: Name, Rolle, Organisation, letzter Kontakt, Rhythmus, Telefon und E-Mail
714. Kontaktdaten aus den Zeilen Organisation, Rolle, Telefon, E-Mail, Adresse, Geburtstag, mehrere Nummern durch Komma getrennt
715. Gesprächsprotokoll aus Zeilen wie „- 2026-11-03 Telefonat: Angebot besprochen“ (Telefonat, Treffen, Nachricht, E-Mail, Videoanruf, Brief)
716. Letzter Kontakt aus dem jüngsten Protokolleintrag
717. Rhythmus aus „Kontakt alle 30 Tage“, „alle 2 Wochen“, „Kontakt monatlich“ und Ähnlichem, mit Fälligkeit
718. Liste „Melde dich mal wieder“ mit allen überfälligen Personen
719. „Heute telefoniert“ direkt aus dieser Liste
720. Überfällige Kontakte unter „Demnächst“
721. Suche nach Name, Organisation, Adresse oder E-Mail
722. Sortierung nach letztem Gespräch, Fälligkeit, Name oder nach Organisation gruppiert
723. Neue Person aus Name und Organisation
724. Eingetragene Kontakte je Monat als Balken
725. Alle Personen als vCard 3.0 (gefaltete Zeilen, CRLF, Sonderzeichen maskiert); die Datei lässt sich mit dem eigenen Importer wieder einlesen
726. Im Eintrag: Telefon und E-Mail als anklickbare Links
727. Im Eintrag: Gespräch eintragen mit Art, Text und Datum, unter „## Kontakte“, der Abschnitt wird bei Bedarf angelegt
728. Im Eintrag: Rhythmus wählen oder entfernen, wird als Zeile in die Notiz geschrieben
729. Im Eintrag: Verlauf aus Gesprächen und allen Notizen, die mit [[Name]] auf die Person verweisen
730. Suchoperator `ist:person`
731. Suchoperator `kontakt:fällig`
732. Suchoperator `hat:gespräch`

KI-Werkzeuge (jetzt 77) und lokale Befehle
733. `personen` und `kontakt_eintragen`
734. „Wen sollte ich mal wieder anrufen?“ und „Wann habe ich zuletzt mit Tom gesprochen?“
735. „Telefonat mit Ida: Geburtstag geplant“ trägt das Gespräch ein

## Vierundzwanzigste Erweiterungsrunde (23)

Projekte (Notizen mit #projekt außerhalb von Listenpunkten)
736. Ansicht „Projekte“ mit Karten: Ampel, Fortschrittsbalken, Aufgaben, Frist mit Countdown, nächster Schritt, Meilensteine, Verantwortliche
737. Status aus „Status:“ (geplant, aktiv, pausiert, abgeschlossen, abgebrochen), ohne Zeile aus den Aufgaben abgeleitet
738. Start und Frist aus „Start:“ und „Frist:“ (auch Deadline, Ende), Verantwortliche aus „Verantwortlich:“
739. Fortschritt aus den eigenen Aufgaben und den Aufgaben aller Notizen, die mit [[Projekt]] verweisen
740. Meilensteine aus dem Abschnitt „## Meilensteine“ mit @Datum
741. Ampel mit Begründung: rot bei überschrittener Frist; gelb bei überfälliger Aufgabe oder überfälligem Meilenstein, wenn deutlich mehr Zeit als Arbeit verbraucht ist oder seit drei Wochen nichts geändert wurde
742. Nächster Schritt: die dringendste offene Aufgabe, auch aus verlinkten Notizen
743. Filter nach Status mit Anzahl, „Laufend“ als Vorgabe
744. Sortierung nach Ampel und Frist
745. Zeitleiste im Gantt-Stil: Balken von Start bis Frist mit Fortschritt, Meilensteine als Rauten, Linie für heute, Monatsachse
746. Neues Projekt mit Frist aus der Ansicht
747. Projekte als CSV
748. Im Eintrag: Status setzen; „abgeschlossen“ trägt das Datum ein, ein anderer Status nimmt es wieder heraus
749. Im Eintrag: Frist mit Datumsfeld setzen
750. Im Eintrag: Meilenstein mit oder ohne Datum anlegen, der Abschnitt entsteht bei Bedarf
751. Im Eintrag: Verlauf des erledigten Anteils je Tag mit Änderung
752. Fristen und Meilensteine unter „Demnächst“, überschrittene Fristen als „überschritten“
753. Suchoperator `ist:projekt`
754. Suchoperator `projekt:aktiv` (und jeder andere Status), `projekt:verzug`, `projekt:achtung`

Weiteres
755. vCard-Import übernimmt die Rolle (TITLE)

KI-Werkzeuge (jetzt 79) und lokale Befehle
756. `projekte` und `projekt_aendern`
757. „Wie stehen meine Projekte?“ und „Welche Projekte sind im Verzug?“
758. „Was ist der nächste Schritt in Website neu?“

## Fünfundzwanzigste Erweiterungsrunde (22)

Messreihen (Zeilen „Name: Zahl Einheit“, etwa „Gewicht: 72,4 kg“; eine Reihe braucht Werte an mindestens drei Tagen)
759. Messzeilen erkennen, mit Einheiten wie kg, h, Std., min, km, l, kcal, bpm, mmHg, %, °C, Schritte, Tassen; Seitenzahlen, Fristen, Telefonnummern, Beträge und Codeblöcke zählen nicht
760. „Blutdruck: 120/80“ ergibt zwei Reihen (oben und unten)
761. Datum aus @Datum in der Zeile, sonst aus dem Titel (Tagesnotizen, importierte Obsidian- und Logseq-Tage), sonst der Tag der Fassung
762. Eine einzelne Zeile, die über die Zeit geändert wird, ergibt eine Reihe: jede Fassung mit neuem Wert zählt an ihrem Tag
763. Ziele mit „Ziel Gewicht: 70 kg“
764. Messreihen in der Statistik: Auswahl mit Kurzverlauf und letztem Wert je Reihe
765. Diagramm mit Messpunkten, gleitendem Mittel über sieben Tage, Ziellinie, Monatsachse und runden Teilstrichen
766. Zeitraum 30 Tage, 90 Tage, ein Jahr oder alles
767. Kennzahlen: letzter Wert, Schnitt, Spanne, Änderung im Zeitraum
768. Trend je Woche aus linearer Regression
769. Abstand zum Ziel und geschätztes Datum beim jetzigen Trend, oder der Hinweis, dass der Trend nicht zum Ziel führt
770. Schnitt je Wochentag, höchster und niedrigster markiert
771. Zusammenhang zweier Reihen (Korrelation nach Pearson über gemeinsame Tage) mit Einordnung in Worten
772. Schnelleintrag „Gewicht 72,4“ in die Tagesnotiz von heute, die bei Bedarf entsteht; ein Wert derselben Reihe von heute wird ersetzt, die Einheit kommt aus der Reihe
773. Alle Messwerte als CSV
774. Im Eintrag: Messwerte mit Kurzverlauf und Änderung zum vorigen Wert
775. Klick auf einen Messwert im Eintrag öffnet die Reihe in der Statistik
776. Suchoperator `hat:messwert`
777. Suchoperator `messwert:name`

KI-Werkzeuge (jetzt 81) und lokale Befehle
778. `messreihen` und `messwert_eintragen`
779. „Welche Messreihen gibt es?“ und „Wie hat sich mein Gewicht entwickelt?“
780. „Trage Gewicht 75,4 kg ein“

## Sechsundzwanzigste Erweiterungsrunde (21)

Entscheidungsjournal (Notizen mit #entscheidung oder dem Titel „Entscheidung: …“)
781. Optionen aus „## Optionen“, eingerückte Argumente mit + oder − (auch „pro:“ und „contra:“) und Gewicht 1 bis 5 in Klammern
782. Punkte je Option (Pro minus Contra, gewichtet) und Empfehlung der Abwägung, Gleichstand wird als solcher genannt
783. Bewertungsmatrix: eine Tabelle mit der Spalte „Gewicht“ wird als gewichteter Schnitt je Option gerechnet und hat Vorrang vor Pro und Contra
784. Wahl aus „Gewählt:“, aus dem Abschnitt „## Gewählt“ oder aus „(gewählt)“ hinter einer Option
785. Hinweis, wenn die Wahl von der Abwägung abweicht
786. Sicherheit in Prozent, Prüftermin, Zufriedenheit 1 bis 5 und Abschnitt „## Ergebnis“
787. Zustand offen, entschieden oder geprüft
788. Im Eintrag: Optionen mit Balken um die Nulllinie, Punkte und Zahl der Argumente
789. Im Eintrag: Option wählen und die Wahl zurücknehmen
790. Im Eintrag: Argument mit Art und Gewicht hinzufügen, neue Option ergänzen
791. Im Eintrag: Sicherheit, Prüftermin und Zufriedenheit setzen
792. Ansicht „Entscheidungen“ nach Zustand gruppiert, mit eigener Gruppe für fällige Prüfungen
793. Neue Entscheidung aus Frage und Optionen („Portugal, Schweden oder Zuhause“)
794. Rückschau: mittlere Zufriedenheit, getrennt nach Wahl mit und gegen die Abwägung
795. Kalibrierung: Zufriedenheit je Sicherheitsstufe
796. Prüftermine unter „Demnächst“
797. Vorlage „Entscheidung“ mit Platz für Argumente, Sicherheit, Ergebnis und Schlagwort
798. Suchoperator `ist:entscheidung`
799. Suchoperator `entscheidung:offen` (auch getroffen, geprüft, abweichend)

KI-Werkzeuge (jetzt 83) und lokale Befehle
800. `entscheidungen` und `entscheidung_aendern`
801. „Welche Entscheidungen sind offen?“ und „Was sagt die Abwägung bei Jobangebot?“

## Schon vorher vorhanden (74)

Import: ChatGPT, Claude, Claude Code, Markdown und Text, ganze Ordner, Ziehen und Ablegen, Erkennung doppelter Importe, Einspielen einer Sicherung (8). Speicherung in IndexedDB, Rückgängig über alle Änderungen, unveränderliches Original mit Versionsgeschichte, Wiederherstellen alter Versionen (4). Analyse: Schlagwörter deutsch und englisch, Verwandtschaft per Kosinus, Wiki-Verweise und Rückverweise, automatische Ordnerbildung, Ordnernamen, automatisches Einsortieren, Verknüpfungsschwelle (7). Kern: 3D-Punktwolke, Richtung nach Ordner, Abstand nach Alter, Ring für Gespräche, Drehen, Zoomen, Auto-Drehung, Hover, Klick öffnet, Aufleuchten (10). Ansichten Notizen, Schreiben, Zeitachse mit 52-Wochen-Wärmebild, Tabellen, Lebende Akten, Hinzufügen, Mehr (7). Tabellen: 8 Achsen, 6 Formen, Filter, Klick auf Zelle lässt aufleuchten (16). Akten: Auszug, Begriffe, offene Fragen, Aufgaben, Quellen, Aktualisieren (6). Bereiche anlegen und zuordnen, Ordner umbenennen, zusammenlegen, auflösen, Ausschlussregeln, „nicht meins“ (6). KI: lokaler Befehlsparser mit Zeiträumen, Claude-API mit Werkzeugen, 18 Werkzeuge, MCP-Server, Brücke zum Browser (5). Fingerabdruck, JSON- und Markdown-Export (3). Schwarz-Weiß-Gestaltung mit Gold und Silber, zwei Themen (2).
