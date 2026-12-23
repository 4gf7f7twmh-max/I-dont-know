// Texte fürs Parkett: Gegnernamen, Pöbeleien, Ansagen, Urteile am Rundenende. Ab 18.
// Computergegner: [Name, Statistenart, Nummer]
export const BOTS = [
  ['Kevin Dispo', 'bewerber', 0], ['Uschi Unterkonto', 'gast', 5], ['Detlef Derivat', 'broker', 9], ['Margot Minus', 'rentner', 3], ['Günther Gier', 'metzger', 9], ['Sabine Soll', 'broker', 6],
  ['Rolf Rendite', 'security', 1], ['Tanja Tageskurs', 'pruefer', 10], ['Ingo Insolvenz', 'leiharbeiter', 5], ['Horst Hebel', 'broker', 1], ['Heike Haben', 'metzger', 2], ['Bernd Baisse', 'rentner', 5],
];
// Taste B. Übertragen wird nur die Nummer.
export const POEBELN = [
  'Komm her, du Kleinanleger, ich fick dein Depot!', 'Dein Portfolio stinkt wie deine Fresse!', 'Ich hab schon Praktikanten mit mehr Eiern verheizt, du Lappen!', 'Du bist so pleite, dich pfändet nicht mal der Gerichtsvollzieher, du Wichser!',
  'Arschloch! Und das ist mein offizielles Kursziel!', 'Verkauf dich, du Penner, solange noch ein Idiot bietet!', 'Leck mich an der Rendite, du Drecksau!', 'Du hast den Charme einer Kontopfändung, du Drecksack!',
  'Ich tacker dir die Kündigung an den Arsch, du Vollidiot!', 'Fick dich, plus Mehrwertsteuer!', 'Ich buch dich ab, du Schwund!', 'Bei dir ist sogar die Insolvenz gescheitert, du Versager!',
  'Halt die Fresse und blute ordentlich!', 'Komm, kleiner Sparer, Papa zeigt dir Verlust!', 'Du Restposten! Du verkackter Restposten!', 'Dich hat doch der Kopierer gezeugt, du Hurensohn!',
  'Ich scheiß dir ins Schließfach, du Wicht!', 'Deine Bonität heult, wenn sie dich sieht, du Flachpfeife!', 'Steh gerade, wenn ich dich feuer, du Pisser!', 'Du Wurst! Du abgelaufene Scheißwurst!',
  'Dein Lebenslauf passt auf ein Kaugummipapier, du Opfer!', 'Ich verklag dich, bis du deine Zähne verpfändest, du Sau!', 'So was wie dich haben wir früher in die Buchhaltung gesteckt, du Arschgeige!', 'Mein Dispo hat mehr Rückgrat als du, Schlappschwanz!',
];
// Zufallsereignisse der Übernahme: [Name, Ansage, Dauer in Sekunden]
export const EREIGNIS = [null,
  ['Hausse', 'Einzahlungen zählen doppelt. Beweg deinen Arsch zum Tresor!', 26],
  ['Crash', 'Bargeld verliert drei Prozent pro Sekunde. Einzahlen, ihr Penner!', 20],
  ['Razzia', 'Tresore versiegelt. Fresse halten, Koffer festhalten.', 20],
  ['Wühltisch', 'Sechs Koffer in der Mitte. Benehmt euch wie die Säue.', 6],
  ['Rendital für alle', 'Gier voll, Puls 190, Verstand im Arsch.', 6],
  ['Stoßlüften', 'Alle Fenster raus. Wer rausfliegt, fliegt raus.', 6],
  ['Stellenabbau', 'Zwei Kettensägen in der Mitte. Personalgespräche bitte jetzt.', 6],
];
// Tagesordnung der Hauptversammlung: [Titel, Untertitel, Anzahl, Typen, gleichzeitig]
export const TOPS = [
  ['TOP 1: Begrüßung', 'Die Aktionäre haben Fragen und Fäuste.', 6, ['bewerber', 'broker'], 4],
  ['TOP 2: Bericht des Vorstands', 'Niemand glaubt euch ein Wort, ihr Säcke.', 8, ['broker', 'gast', 'bewerber'], 5],
  ['TOP 3: Fragen der Kleinanleger', 'Sie sind achtzig und sie sind stinksauer.', 9, ['rentner', 'strickerin', 'rentner'], 5],
  ['TOP 4: Saalschutz', 'Der Saalschutz schützt jetzt den Saal. Vor euch.', 8, ['security', 'broker', 'security'], 5],
  ['TOP 5: Aussprache', 'Feedback bitte direkt in die Fresse.', 10, ['blutegel', 'metzger', 'leiharbeiter'], 6],
  ['TOP 6: Altersvorsorge', 'Rollende Reserve. Weg von der Wand, ihr Idioten!', 10, ['rollator', 'strickerin', 'rentner'], 6],
  ['TOP 7: Entlastung des Vorstands', 'Entlastet wird mit Gewalt.', 12, ['pruefer', 'blutegel', 'security', 'metzger'], 6],
  ['TOP 8: Verschiedenes', 'Der Großaktionär möchte persönlich werden.', 6, ['BOSS', 'gast', 'blutegel'], 4],
];
export const BOSS = { name: 'Freiherr von und zu Dividende', sub: '51 Prozent, null Manieren', lines: {
  los: ['Ich hab euch gekauft, ihr Hurensöhne! GEKAUFT!', 'Einundfünfzig Prozent, du Wurm! Du gehörst mir bis zum Arsch!', 'Ich fress dich zum Frühstück und setz dich ab, du Wicht!', 'Kniet nieder, ihr Angestellten!'],
  hit: ['Stimmrecht, du Sau!', 'Mehrheitsbeschluss, Arschloch!', 'Dividende in die Fresse!'], aua: ['Das Hemd kostet mehr als deine Niere, du Bastard!', 'Au! Dafür kauf ich deine Bude und schmeiß dich raus!', 'Ihr Pisser! Ich ruf meinen Notar!'] } };
export const SIEG = ['VORSTAND ENTLASTET', 'Alle Aktionäre sind zufrieden oder tot. Überwiegend tot.'], NIEDERLAGE = ['ABGEWÄHLT', 'Der Vorstand wurde einstimmig in Stücke gerissen.'];
// Titel am Rundenende, erster passender gewinnt. s = { platz, von, kills, tode, konto, bar }
export const TITEL = [
  [(s) => s.platz === 1 && s.kills === 0, 'Keinen angefasst. Typisch Vorstand.'], [(s) => s.platz === 1 && s.tode === 0, 'Unkündbares Arschloch'], [(s) => s.platz === 1, 'Vorstandsvorsitz, diese Drecksau'],
  [(s) => s.meist === 'kills' && s.kills > 2, 'Personalchef des Monats'], [(s) => s.meist === 'tode' && s.tode > 2, 'Wurde am häufigsten gefeuert'], [(s) => s.bar > 60000, 'Starb reich, aber blöd'],
  [(s) => s.konto === 0 && s.kills === 0, 'War das ein Praktikum oder was?'], [(s) => s.konto === 0, 'Pleite wie ein Wahlversprechen'], [(s) => s.platz === s.von, 'Letzter. Holt Kaffee.'], [(s) => s.tode > s.kills * 2, 'Boxsack mit Krawatte'], [(s) => s.kills > s.tode * 2, 'Zu brutal für die Geschäftsführung'], [() => true, 'Mittleres Management'],
  [() => true, 'Fiel nicht weiter auf, der Penner'], [() => true, 'Kann man behalten, muss man nicht'], [() => true, 'Hat immerhin geblutet'], [() => true, 'Arschkriecher ohne Aufstieg'], [() => true, 'War auch dabei, leider'], [() => true, 'Zeugnis: stets bemüht und beschissen'], [() => true, 'Name unbekannt, Leiche bekannt'], [() => true, 'Bitte wer?'],
];
// Dasselbe für die Hauptversammlung
export const SAAL = [
  [(s) => s.meist === 'kills', 'Schlimmstes Schwein im Saal'], [(s) => s.meist === 'tode', 'Lag am meisten im Weg'], [(s) => s.kills === 0, 'Hat nur die Häppchen gefressen'], [(s) => s.tode === 0, 'Kein Kratzer. Verdächtig.'],
  [() => true, 'Schlägt zu wie ein Beamter'], [() => true, 'Hat für die Blutflecken gesorgt'], [() => true, 'War auch dabei, leider'], [() => true, 'Kriegt den Klappstuhl hinten links'], [() => true, 'Stand rum wie ein Aufsichtsrat'], [() => true, 'Kommt auf die Lohnliste, ganz unten'], [() => true, 'Bitte wer?'],
];
export const TOT = ['Neueinstellung in {n}', 'Zeitarbeitsfirma schickt Ersatz in {n}', 'Sarg wird abgerechnet, weiter in {n}', 'Bewerbung läuft, noch {n}', 'Die Rente ist abgelehnt. Zurück in {n}'];
