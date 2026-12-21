(function (HZ) {
'use strict';

// Fragen und Aufgaben für Wahrheit oder Pflicht. {x} wird durch jemanden aus der Runde ersetzt,
// eine Zahl hinter dem senkrechten Strich startet eine Stoppuhr in Sekunden.
const L = HZ.lines = (s) => s.split('\n').map(x => x.trim()).filter(Boolean);
HZ.content = HZ.content || {};

HZ.content.wop = {
  w: [L(`
Welches Lied singst du heimlich unter der Dusche?
Was war dein peinlichster Moment in der Schule?
Wovor hast du Angst, obwohl es albern ist?
Welche Ausrede benutzt du am häufigsten?
Was hast du zuletzt im Internet gesucht?
Welches Essen magst du, das alle anderen eklig finden?
Was ist das Kindischste, das du noch immer machst?
Welchen Spitznamen hattest du früher, den hier keiner kennt?
Was würdest du als Erstes tun, wenn du einen Tag unsichtbar wärst?
Welche Serie schaust du, ohne es zuzugeben?
Was war das schlechteste Geschenk, das du je bekommen hast?
Was kannst du richtig gut, was hier niemand weiß?
Wann bist du zuletzt vor Leuten hingefallen?
Welcher Geruch erinnert dich sofort an früher?
Was hast du als Kind kaputt gemacht und nie gestanden?
Mit wem in der Runde würdest du gern einen Tag tauschen?
Worüber hast du zuletzt laut gelacht, als du allein warst?
Was ist das Älteste in deinem Kühlschrank?
Welche App frisst auf deinem Handy die meiste Zeit?
Wie viele ungelesene Nachrichten hast du gerade?
Was wolltest du als Kind werden?
Welche Regel brichst du regelmäßig?
Was isst du, wenn keiner zuguckt?
Wen aus der Runde würdest du nachts um drei anrufen?
Welches Kleidungsstück hast du gekauft und nie getragen?
Was war deine schlimmste Frisur?
Welches Wort schreibst du immer falsch?
Was war dein teuerster Fehlkauf?
Was hast du von deinen Eltern übernommen, obwohl du das nie wolltest?
Welchen Film kannst du mitsprechen?
Wann hast du zuletzt so getan, als hättest du etwas verstanden?
Was ist das Netteste, das je ein Fremder für dich getan hat?
Was in deiner Wohnung gehört eigentlich jemand anderem?
Du hast tausend Euro und musst sie bis morgen ausgeben. Wofür?
Welches Kompliment hast du nie vergessen?
Wobei schummelst du?
Was liegt gerade unter deinem Bett?
Welche Schulnote hast du mal verheimlicht?
Welcher Gegenstand hätte die peinlichste Geschichte über dich zu erzählen?
Was war dein erstes Handy, und was hast du damit gemacht?
Worüber kannst du eine Stunde lang reden, ohne Luft zu holen?
Welches Tier passt am besten zu {x}, und warum?`), L(`
Wem in der Runde würdest du dein entsperrtes Handy nicht geben?
Was war deine dreisteste Lüge, die keiner gemerkt hat?
Über wen hier hast du zuletzt gelästert, und worum ging es?
Welche Nachricht hast du mal an die falsche Person geschickt?
Was war dein schlimmstes Date?
In wen warst du als Erstes verliebt?
Mit welchem Promi würdest du sofort essen gehen?
Wann hast du jemandem einfach nicht mehr geantwortet, und warum?
Wann hast du dich krankgemeldet, obwohl du gesund warst?
Was denkst du wirklich über den Musikgeschmack von {x}?
Was haben deine Eltern bis heute nicht erfahren?
Wen hier nimmst du mit auf eine einsame Insel, und wen auf keinen Fall?
Welches fremde Geheimnis ist dir mal rausgerutscht?
Wofür hast du dich zuletzt geschämt?
Welche Angewohnheit von dir nervt andere am meisten?
Welchen Beitrag im Netz hast du gelöscht, weil er dir peinlich war?
Wessen Profil schaust du dir öfter an, als du zugibst?
Wem hier schuldest du noch etwas?
Was ist das Peinlichste auf deinem Handy?
Welche Sache in deinem Zimmer dürfte {x} nicht finden?
Wann hast du zuletzt so getan, als würdest du jemanden nicht sehen?
Was hast du mal geklaut, und wenn es nur ein Kuli war?
Welche Meinung traust du dich sonst nicht zu sagen?
Wie viele Tage hast du mal nicht geduscht?
Wer aus der Runde wäre in einer WG am schlimmsten?
Wessen Namen hast du vergessen und so getan, als wüsstest du ihn?
Welches Versprechen hast du gebrochen?
Wen hast du zuletzt beneidet, und worum?
Was ist das Unvernünftigste, wofür du je Geld ausgegeben hast?
Wen in der Runde hast du am Anfang völlig falsch eingeschätzt?
Welcher Streit war komplett deine Schuld?
Was hast du zuletzt gegessen, das jemand anderem gehörte?
Welches Gerücht über dich stimmt?
Worauf bist du stolz, obwohl du es nicht sein solltest?
Welche Frage möchtest du heute auf keinen Fall gestellt bekommen?
Was war die schlechteste Ausrede, die du je geglaubt hast?
Bei wem hier würdest du dir niemals Geld leihen?
Was hast du über {x} mal gedacht und nie gesagt?
Wie hieß dein peinlichster Schwarm?
Was machst du, sobald alle aus dem Haus sind?`), L(`
Warst du schon mal in jemanden aus dieser Runde verknallt?
Wem müsstest du dich eigentlich noch entschuldigen?
Welche Entscheidung bereust du bis heute?
Was war die verrückteste Nacht deines Lebens?
Wann bist du zuletzt ganz knapp an richtig Ärger vorbeigekommen?
Einer muss die Runde verlassen. Wen schickst du weg?
Welche Lüge erzählst du gerade jemandem?
Was ist das Verrückteste, das du je für jemanden getan hast, den du mochtest?
Was hat dich zuletzt richtig eifersüchtig gemacht?
Welche Wahrheit über dich würde die Runde am meisten überraschen?
Was war der peinlichste Korb, den du je bekommen hast?
Wem hast du mal einen Korb gegeben, und mit welchen Worten?
Was hast du gemacht, als du dachtest, du wärst allein, und warst es nicht?
Welche deiner Geschichten ist ordentlich ausgeschmückt?
Was wirst du an {x} nie verstehen?
Was war das Verbotenste, das du als Kind gemacht hast?
Mit wem hier würdest du nicht zwei Wochen verreisen wollen?
Welches Vorurteil hattest du gegenüber {x}?
Was würdest du tun, wenn morgen niemand mehr etwas davon wüsste?
Welche Nachricht hast du getippt und zum Glück nie abgeschickt?
Wie viel Geld hast du mal richtig sinnlos verloren?
Was hast du zuletzt vor jemandem in dieser Runde verheimlicht?
Wem hier vertraust du am meisten, und warum?
Wann hast du dich zuletzt so richtig blamiert?
Was ist das Gemeinste, das du je zu jemandem gesagt hast?
Wen hier würdest du bitten, dein Alibi zu sein?
Welche Freundschaft hast du verloren, und lag es an dir?
Welches Geheimnis würdest du für zehntausend Euro erzählen?
Wer aus der Runde lügt am schlechtesten?
Was ist dir an dir selbst peinlich, obwohl es den anderen vermutlich egal ist?
Wann hast du das letzte Mal jemanden ausgenutzt?
Was denkst du, erzählen die anderen über dich, wenn du nicht da bist?`)],
  p: [L(`
Rede nur noch im Flüsterton, bis du wieder dran bist.
Spiel einen Kellner, dem alles herunterfällt.|30
Balanciere einen Schuh auf dem Kopf, bis alle klatschen.
Sag das Alphabet rückwärts auf. Drei Fehler sind erlaubt.
Erklär {x} einen Toaster, ohne „Brot“, „heiß“ oder „Strom“ zu sagen.|30
Steh mit geschlossenen Augen auf einem Bein.|30
Sing den Refrain eines Lieds, das die anderen aussuchen.
Mach {x} ein Kompliment, das garantiert noch nie jemand gemacht hat.
Stell mit deinem Körper den Buchstaben dar, mit dem {x} anfängt.
Halte die Dankesrede zum Titel „Beste Kartoffel des Jahres“.|30
Kommentiere alles, was in der Runde passiert, wie ein Fußballspiel.|45
Führ ein ernstes Telefonat mit deinem Schuh.|30
Tanz ohne Musik.|20
Sprich wie ein Pirat, bis du wieder dran bist.
Mach zehn Kniebeugen und zähl dabei auf Englisch rückwärts.
Zeichne mit geschlossenen Augen ein Schwein und zeig es allen.
Erfinde einen Werbespruch für das, was gerade vor dir liegt.
Geh einmal wie auf dem Laufsteg durch den Raum.
Schau {x} in die Augen, ohne zu lachen.|20
Mach drei Tiere nach. Die anderen raten.
Erzähl einen Witz. Lacht keiner, kommt noch einer.
Iss oder trink etwas, ohne die Hände zu benutzen.
Sag fünfmal schnell: Blaukraut bleibt Blaukraut und Brautkleid bleibt Brautkleid.
Sag drei Sätze, in denen jeder Vokal ein U ist.
Spiel Luftgitarre, als wäre das Stadion voll.|30
Verkauf {x} wie ein Gerät im Teleshopping.|30
Mach das seltsamste Geräusch, das du kannst.
Halte eine Grimasse, ohne zu lachen.|40
Reim auf jeden Namen in der Runde einen Satz.
Bau aus dem, was herumliegt, einen möglichst hohen Turm.|60
Erzähl deinen Tag als Horrorfilm.|30
Trommel den Rhythmus eines bekannten Lieds. Die anderen raten.
Lauf rückwärts zur Tür und wieder zurück.
Gib {x} einen neuen Spitznamen. Er gilt bis zum Ende des Spiels.
Sprich von dir nur noch in der dritten Person, bis du wieder dran bist.
Halte dein Handy mit ausgestrecktem Arm ganz still.|40
Nenn fünf Käsesorten.|15
Mach alles nach, was {x} tut.|30
Sprich eine Minute lang, ohne „und“ oder „äh“ zu sagen.|60
Führ ein Interview mit {x}. Du bist beide Personen.|45
Leg einen Auftritt als schlecht gelauntes Navigationsgerät hin.|30
Pfeif ein Kinderlied, bis es jemand erkennt.`), L(`
Lies deine zuletzt verschickte Nachricht laut vor.
Zeig der Runde das neueste Foto auf deinem Handy.
Schick jemandem, der nicht hier ist, nur das Wort „Kartoffelsalat“. Erklärt wird heute nichts mehr.
Ruf jemanden an und sing ein Geburtstagslied, egal wann der Geburtstag ist.
{x} schreibt dir einen neuen Status. Er bleibt zehn Minuten stehen.
Zieh deine Socken über die Hände, bis du wieder dran bist.
Lass dir von {x} etwas auf den Handrücken malen.
Mach zehn Liegestütze. Wer nicht will, singt stattdessen ein Weihnachtslied.
Geh ans Fenster und wünsch der Straße laut eine gute Nacht.
Mach jemanden aus der Runde nach, bis alle wissen, wer es ist.
Mach dem Lieblingsessen von {x} eine Liebeserklärung.|30
Zeig, welche drei Apps du zuletzt offen hattest.
Die Runde diktiert dir eine Nachricht. Du suchst aus, wer sie bekommt.
Sprich einen Dialekt, den {x} aussucht, bis du wieder dran bist.
Zieh Jacke oder Pulli falsch herum an und lass das bis zum Ende so.
Augen zu: Rate, wer dir gerade die Hand gibt.
Halte eine Abschiedsrede, als würdest du morgen für immer auswandern.|45
Lies deine letzte Suchanfrage vor.
{x} macht dir eine Frisur. Sie bleibt bis zum Ende des Spiels.
Erfinde mit {x} einen geheimen Handschlag und führt ihn vor.|60
Rappe über {x}.|30
Antworte auf alles mit „Jawoll, Chef“, bis du wieder dran bist.
Frag jemanden außerhalb der Runde per Nachricht um Rat zu einem erfundenen Problem mit einem Lama.
Beweg dich nur noch in Zeitlupe, bis du wieder dran bist.
Sag das Wetter an, als ginge morgen die Welt unter.|30
Spiel mit {x} eine Seifenoper. Thema: die verschwundene Wurst.|45
{x} nennt drei Zutaten. Du erfindest daraus ein Menü mit französischen Namen.
Benutz bis zum Ende des Spiels nur noch deine schwächere Hand.
Lies die Zutatenliste von irgendetwas in der Nähe vor wie ein Liebesgedicht.|30
Mach mit jedem hier ein Selfie, immer mit derselben Grimasse.
Gib {x} dein gesperrtes Handy und frag eine Runde lang nicht danach.
Beweise, dass Enten heimlich die Welt regieren.|30
Sag jedem hier eine Sache, die du an der Person gut findest.
Lass dich von {x} schminken oder bemalen. Zwei Striche reichen.
Führ einen Tanz auf, den {x} dir gerade ansagt.|30
Bring die Runde zum Lachen, ohne ein Wort zu sagen.|45`), L(`
Gib {x} dein entsperrtes Handy. Gucken ja, schreiben und löschen nein.|30
Die Runde sucht jemanden aus deinen Kontakten aus. Ruf an und sag, dass du die Person gernhast.
Die Runde sucht dir ein neues Profilbild aus. Es bleibt einen Tag.
Tanz vor der Haustür den Ententanz.|30
{x} diktiert dir eine Nachricht. Du schickst sie an jemanden deiner Wahl.
Iss einen Löffel von etwas, das die Runde aus der Küche zusammenstellt. Alles muss essbar sein, Allergien zählen als Ausrede.
Trag bis zum Ende des Spiels ein Kleidungsstück als Hut.
Die Runde interviewt dich. Jede Antwort muss gelogen sein.|60
Halte eine flammende Rede für das Verbot von Löffeln.|60
Zeig das älteste Foto auf deinem Handy und erzähl die Geschichte dazu.
Geh raus, klopf an und stell dich allen vor, als würdet ihr euch nicht kennen.
Spiel mit {x} eine Trennung. Grund ist der Abwasch.|60
Schreib jemandem, von dem du lange nichts gehört hast, ein ehrliches „Wie geht es dir?“
Mach {x} einen dramatischen Heiratsantrag mit einem Flaschendeckel als Ring.|45
{x} beantwortet deine nächsten drei Fragen für dich. Du darfst nur nicken.
Mach zwanzig Hampelmänner und erzähl dabei von deinem letzten Urlaub.
Zeig der Runde, was du dir zuletzt im Internet bestellt hast.
Tritt als Zauberer auf. Ein Trick reicht, egal wie schlecht.|60
Lauf einmal durch die Wohnung und jubel, als hättest du die WM gewonnen.
Sprich jeden mit „Eure Hoheit“ an, bis zum Ende des Spiels.
Tausch mit {x} Jacke, Mütze, Schal oder Socken.
Erzähl die peinlichste Geschichte über dich, aber in der dritten Person.
Die Runde darf dir eine Frage stellen. Du musst ehrlich antworten.
Sing alles, was du sagst, bis du wieder dran bist.
Lies eine alte Nachricht vor, die mindestens ein Jahr alt ist.
Lass {x} zehn Sekunden lang ein Video von dir drehen. Regie führt {x}.|10
Mach eine Minute Gymnastik vor, alle anderen machen mit.|60
Ruf laut deinen Lieblingspromi, als stünde er gerade in der Tür.`)],
  // So antworten und handeln Computergegner
  sag: L(`
Ja. Zweimal. An einem Dienstag.
Dazu nur so viel: Mallorca, 2009.
Das weiß bisher nur mein Friseur.
Ich war jung und brauchte das Geld.
Frag nicht. Es gibt Fotos.
Mein Anwalt rät mir zu schweigen, also: ja.
Hab ich meiner Oma versprochen, nie zu erzählen. Es war ein Goldfisch.
Ich sag mal so: Der Zaun steht nicht mehr.
Das war gestern. Und vorgestern.
Ich nenne keine Namen. Es war {x}.
In meiner Schublade liegt der Beweis.
Seitdem darf ich da nicht mehr rein.
Nur im Urlaub und nur mit Mütze.
Meine Mutter glaubt bis heute an einen Marder.
Ich hatte die ganze Zeit eine Banane in der Hand.`),
  tut: L(`
macht es. Die Nachbarn klopfen.
steht auf, macht es und setzt sich, als wäre nichts gewesen.
gibt alles und reißt dabei fast die Lampe herunter.
macht es zweimal, weil es so schön war.
macht es rückwärts. Keiner hat danach gefragt.
zögert kurz, holt Luft und liefert ab.
macht es und verbeugt sich danach viel zu lange.
macht es so leise, dass es kaum einer merkt. Zählt aber.
macht es. Irgendwo bellt ein Hund.
macht es mit einem Gesichtsausdruck, den man nicht vergisst.`),
};
})(globalThis.HZ);
