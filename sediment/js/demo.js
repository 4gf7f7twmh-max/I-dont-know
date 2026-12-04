/* Beispieldaten: ein erfundener Datenbestand über zehn Monate, damit man alles ausprobieren kann. */
(() => {
  'use strict';
  const TOPICS = [
    { key: 'masterarbeit', active: [300, 20], n: 34, titles: ['Gliederung Masterarbeit', 'Kapitel 3: Methodik', 'Messkampagne Wattenmeer', 'Sedimentproben auswerten', 'Literatur Sedimenttransport', 'Treffen mit Prof. Lindner', 'Korngrößenanalyse', 'Strömungsmodell kalibrieren', 'Abbildungen Kapitel 4', 'Zeitplan Abgabe'],
      s: ['Die Korngrößenverteilung der Proben vom Ostpriel ist deutlich feiner als erwartet, das muss in die Masterarbeit.', 'Das Strömungsmodell unterschätzt die Schubspannung bei Springtide um etwa 15 Prozent.', 'Prof. Lindner möchte, dass die Methodik vor dem Ergebnisteil steht.', 'Für den Sedimenttransport nehme ich die Formel nach van Rijn, die passt zum Wattenmeer.', 'Die Messkampagne im März hat 240 Proben für die Masterarbeit geliefert.', 'Kapitel 3 braucht noch einen Abschnitt zur Fehlerabschätzung.', 'Die Abbildungen sollten alle dieselbe Farbskala für die Schubspannung haben.', 'Literatur: Dyer 1986 und Winterwerp 2004 zum Thema Schlickflocken.', 'Abgabe der Masterarbeit ist am 30. September.', 'Die Sedimentfalle am Messpunkt 4 war nach dem Sturm voller Schlick.'],
      q: ['Reicht die Auflösung des Modells für die Priele?', 'Soll ich die Wintermessung noch mit aufnehmen?'], todo: ['- [ ] Fehlerbalken in Abbildung 4.2 ergänzen', 'TODO: Danksagung schreiben'] },
    { key: 'sensorboje', active: [260, 90], n: 22, titles: ['Sensorboje Hafen', 'LoRa-Reichweite testen', 'Wassertemperatur loggen', 'Gehäuse abdichten', 'Solarpanel für die Boje', 'Firmware Tide-Logger', 'Messwerte Hafenbecken'],
      s: ['Die Boje sendet alle zehn Minuten Wassertemperatur und Pegel über LoRa.', 'Mit der Antenne auf dem Dach kommt das Signal bis zur Mole an, etwa 1,8 Kilometer.', 'Das Gehäuse war nach einer Woche innen feucht, die Kabeldurchführung ist undicht.', 'Der Tide-Logger nutzt einen Drucksensor MS5837 und einen ESP32.', 'Ein 6-Watt-Solarpanel reicht im Sommer, im Winter nicht.', 'Die Firmware geht zwischen den Messungen in Deep Sleep, Verbrauch jetzt 0,2 Milliampere.', 'Die Wassertemperatur im Hafenbecken lag im Juli bei 19 Grad.'],
      q: ['Lohnt sich ein größerer Akku für den Winter?'], todo: ['offen: Silikon für die Kabeldurchführung kaufen'] },
    { key: 'geige', active: [300, 0], n: 26, titles: ['Geige üben', 'Bach Partita Nr. 2', 'Tonleitern in der dritten Lage', 'Unterricht bei Frau Okafor', 'Vibrato', 'Bogenhaltung', 'Orchesterprobe'],
      s: ['Heute 40 Minuten geübt, davon 15 Minuten Tonleitern in der dritten Lage.', 'Die Allemande der Partita klappt jetzt in langsamem Tempo ohne Fehler.', 'Frau Okafor sagt, mein Bogen rutscht beim Saitenwechsel zum Griffbrett.', 'Vibrato aus dem Handgelenk statt aus dem Arm fühlt sich lockerer an.', 'Bei der Orchesterprobe war die zweite Geige im dritten Satz zu laut.', 'Metronom auf 72, dann jede Woche um 4 Schläge schneller.', 'Neue Saiten aufgezogen, die E-Saite pfeift weniger.'],
      q: ['Wie übe ich den Lagenwechsel ohne Rutschgeräusch?'], todo: ['- [ ] Kolophonium nachkaufen'] },
    { key: 'sauerteig', active: [240, 30], n: 18, titles: ['Sauerteig füttern', 'Roggenbrot 80/20', 'Anstellgut aus dem Kühlschrank', 'Backplan Wochenende', 'Brot zu flach'],
      s: ['Das Anstellgut hat sich in sechs Stunden verdoppelt, bei 26 Grad.', 'Roggenbrot mit 80 Prozent Roggen und 20 Prozent Weizen, Hydration 78 Prozent.', 'Das Brot ist wieder flach geworden, vermutlich zu lange Stückgare.', 'Im Gusseisentopf bei 250 Grad anbacken, dann auf 210 Grad runter.', 'Nach dem Kühlschrank braucht der Sauerteig zwei Fütterungen, bis er wieder aktiv ist.', 'Mit etwas Brühstück bleibt die Krume länger saftig.'],
      q: ['Liegt das flache Brot am Mehl oder an der Gare?'], todo: [] },
    { key: 'laufen', active: [280, 5], n: 24, titles: ['Laufen: Intervalle', 'Langer Lauf Sonntag', 'Trainingsplan Halbmarathon', 'Knie zwickt', 'Halbmarathon Ergebnis', 'Laufschuhe'],
      s: ['Intervalle: 6 mal 800 Meter in 3:50, Pause 2 Minuten Traben.', 'Langer Lauf am Sonntag, 18 Kilometer, Puls die meiste Zeit unter 150.', 'Der Trainingsplan für den Halbmarathon hat vier Einheiten pro Woche.', 'Das linke Knie zwickt nach Läufen über 15 Kilometer.', 'Halbmarathon in 1:48:20, die letzten 5 Kilometer waren zäh.', 'Neue Laufschuhe mit mehr Dämpfung, die alten hatten 900 Kilometer.'],
      q: ['Sollte ich wegen des Knies zum Physiotherapeuten?'], todo: ['- [ ] Dehnübungen nach dem langen Lauf'] },
    { key: 'lesekreis', active: [300, 10], n: 16, titles: ['Lesekreis: Der Schwarm', 'Lesekreis Termin', 'Notizen zu Middlemarch', 'Buchvorschläge Herbst'],
      s: ['Im Lesekreis waren sich alle einig, dass die Mitte vom Schwarm zu lang ist.', 'Nächster Termin für den Lesekreis ist bei Jonas, wir lesen Middlemarch.', 'Dorothea in Middlemarch heiratet aus Idealismus und wird enttäuscht.', 'Vorschläge für den Herbst: Kairos, Die Wand, Stoner.', 'Meeresbiologie im Schwarm war spannender als die Thriller-Handlung.'],
      q: ['Wer bringt beim nächsten Lesekreis den Wein mit?'], todo: [] },
    { key: 'lagerverwaltung', active: [200, 0], n: 28, titles: ['Projekt Lagerverwaltung', 'Barcode-Scanner Vergleich', 'Datenbankschema Lagerplätze', 'Inventur-Funktion', 'Besprechung mit Jana und Tim', 'Prototyp Stand', 'Deployment Lagerverwaltung'],
      s: ['Bestand wird als Buchungen gespeichert, nicht als Zahl, damit die Inventur nachvollziehbar bleibt.', 'Der Honeywell-Scanner liest auch zerkratzte Barcodes, der Zebra nicht.', 'Tabellen: lagerort, regal, fach, artikel, buchung.', 'Jana will, dass Lagerplätze umbenannt werden können, ohne die Historie zu verlieren.', 'Der Prototyp läuft im Lager, die Scanner buchen direkt in die Datenbank.', 'Für die Inventur brauchen wir eine Liste der Fächer, die seit 90 Tagen nicht gezählt wurden.', 'Deployment auf dem Server im Büro, Backups jede Nacht.'],
      q: ['Wie gehen wir mit Artikeln ohne Barcode um?'], todo: ['- [ ] Etiketten für Regal C drucken', 'offen: Rechtekonzept mit Tim klären'] },
    { key: 'balkongarten', active: [230, 60], n: 18, titles: ['Balkongarten', 'Tomaten vorziehen', 'Wurmkiste', 'Kompost und Kaffeesatz', 'Ernte Juli'],
      s: ['Tomaten auf der Fensterbank vorgezogen, Sorten Ochsenherz und Cherry.', 'Die Wurmkiste riecht nicht, solange keine Zitrusschalen hineinkommen.', 'Kaffeesatz als Dünger für die Tomaten, aber nicht zu viel.', 'Im Juli fast jeden Tag eine Handvoll Cherrytomaten geerntet.', 'Das Basilikum braucht mehr Sonne als die Südseite am Nachmittag hergibt.'],
      q: [], todo: [] },
  ];

  const CHATS = [
    { key: 'masterarbeit', src: 'claude', title: 'Formel van Rijn erklären', msgs: [['du', 'Kannst du mir die Sedimenttransport-Formel nach van Rijn für das Wattenmeer erklären?'], ['ki', 'Van Rijn trennt Geschiebe und Suspensionsfracht. Für das Watt ist vor allem die Suspensionsfracht wichtig, weil feines Sediment lange in der Wassersäule bleibt. Die kritische Schubspannung hängt von der Korngröße ab.'], ['du', 'Und wie gehe ich mit Schlickflocken um?'], ['ki', 'Schlickflocken haben eine andere Sinkgeschwindigkeit als Einzelkörner. Winterwerp 2004 beschreibt ein Flockungsmodell, das du mit deinen Korngrößendaten kalibrieren kannst.']] },
    { key: 'masterarbeit', src: 'chatgpt', title: 'Gliederung Kapitel 4', msgs: [['du', 'Hilf mir, Kapitel 4 meiner Masterarbeit zu gliedern: Ergebnisse der Messkampagne und Modellvergleich.'], ['ki', 'Vorschlag: 4.1 Messkampagne und Datenlage, 4.2 Korngrößenverteilung, 4.3 Strömung und Schubspannung, 4.4 Vergleich Modell und Messung, 4.5 Unsicherheiten.']] },
    { key: 'sensorboje', src: 'claude-code', title: 'tide-logger: Deep Sleep im ESP32', msgs: [['du', 'Der ESP32 im Tide-Logger braucht zu viel Strom. Bau Deep Sleep zwischen den Messungen ein.'], ['ki', 'Ich habe esp_deep_sleep_start nach jeder Messung eingebaut und den Timer auf zehn Minuten gesetzt. Der Drucksensor wird vorher abgeschaltet.'], ['du', 'Läuft. Verbrauch jetzt 0,2 Milliampere im Schlaf.']] },
    { key: 'sensorboje', src: 'chatgpt', title: 'LoRa Antenne', msgs: [['du', 'Welche Antenne brauche ich für LoRa 868 MHz, damit die Boje 2 Kilometer schafft?'], ['ki', 'Eine Lambda-Viertel-Antenne mit Groundplane, möglichst hoch montiert. Sichtverbindung über Wasser hilft sehr.']] },
    { key: 'lagerverwaltung', src: 'claude-code', title: 'lagerverwaltung: Inventur-Endpunkt', msgs: [['du', 'Füge einen Endpunkt hinzu, der alle Fächer liefert, die seit 90 Tagen nicht gezählt wurden.'], ['ki', 'Neuer Endpunkt GET /inventur/faellig, er gruppiert die Buchungen nach Fach und filtert auf die letzte Zählbuchung älter als 90 Tage. Tests sind ergänzt.']] },
    { key: 'lagerverwaltung', src: 'claude', title: 'Rechtekonzept Lagerverwaltung', msgs: [['du', 'Wie baue ich ein einfaches Rechtekonzept für die Lagerverwaltung: Lagerist, Leitung, Admin?'], ['ki', 'Drei Rollen reichen: Lagerist bucht, Leitung sieht Auswertungen und korrigiert, Admin verwaltet Lagerplätze und Nutzer. Speichere Rollen pro Nutzer und prüfe sie im Backend bei jeder Buchung.']] },
    { key: 'laufen', src: 'chatgpt', title: 'Knieschmerzen beim Laufen', msgs: [['du', 'Mein linkes Knie zwickt nach langen Läufen. Was kann das sein?'], ['ki', 'Häufig ist es das Läuferknie, eine Reizung des Tractus iliotibialis. Umfang reduzieren, Hüfte kräftigen, und bei anhaltenden Schmerzen ärztlich abklären lassen.']] },
    { key: 'sauerteig', src: 'claude', title: 'Warum wird mein Brot flach?', msgs: [['du', 'Mein Roggenbrot läuft im Ofen breit. Woran liegt das?'], ['ki', 'Meist ist die Stückgare zu lang oder der Teig zu weich. Roggen hat kaum Klebergerüst, deshalb hilft ein Gärkörbchen und eine kürzere Gare bei Raumtemperatur.']] },
    { key: 'geige', src: 'chatgpt', title: 'Lagenwechsel üben', msgs: [['du', 'Wie übe ich den Lagenwechsel auf der Geige ohne Rutschgeräusch?'], ['ki', 'Übe den Wechsel zuerst langsam mit hörbarem Gleiten auf einem Zwischenton, dann verkürze das Gleiten schrittweise. Der Daumen geht mit.']] },
  ];

  function rng(seed) { let a = seed; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  S.loadDemo = () => {
    const r = rng(42), now = Date.now(), day = 864e5;
    const entries = [];
    const pick = (a) => a[Math.floor(r() * a.length)];
    for (const t of TOPICS) {
      const [startAgo, endAgo] = t.active;
      for (let i = 0; i < t.n; i++) {
        const ago = endAgo + (startAgo - endAgo) * r();
        const title = i < t.titles.length ? t.titles[i] : pick(t.titles) + pick([' – Nachtrag', ' – Stand', ' – Gedanken', ' – Fragen', ' – Notizen']);
        const ss = [...t.s].sort(() => r() - 0.5).slice(0, 2 + Math.floor(r() * 3));
        if (t.q.length && r() < 0.25) ss.push(pick(t.q));
        if (t.todo.length && r() < 0.2) ss.push('\n' + pick(t.todo));
        const tag = r() < 0.4 ? ` #${t.key}` : '';
        entries.push(S.makeEntry({ text: `${title}\n${ss.join(' ')}${tag}`, created: now - ago * day - r() * day * 0.6, source: r() < 0.12 ? 'datei' : 'notiz' }));
      }
    }
    CHATS.forEach((c, i) => {
      const t = TOPICS.find(x => x.key === c.key);
      const created = now - (t.active[1] + (t.active[0] - t.active[1]) * r()) * day;
      const messages = c.msgs.map(([role, text], k) => ({ role, text, at: created + k * 90000 }));
      entries.push(S.makeEntry({ text: messages.map(m => `${m.role === 'du' ? 'Du' : 'KI'}: ${m.text}`).join('\n\n'), created, source: c.src, messages, thread: 'demo:' + i, title: c.title }));
    });
    // Querverweise
    const find = (title) => entries.find(e => e.original.startsWith(title));
    const a = find('Kapitel 3: Methodik'); if (a) a.original += '\nSiehe [[Strömungsmodell kalibrieren]] und [[Korngrößenanalyse]].';
    const b = find('Inventur-Funktion'); if (b) b.original += '\nBaut auf [[Datenbankschema Lagerplätze]] auf.';
    S.mutate('Beispieldaten', d => { d.entries.push(...entries); });
  };
})();
