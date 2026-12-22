(function (HZ) {
'use strict';

// Zwei wahr, eins gelogen: Ideen für alle, dazu fertige Sätze für die Computer (die letzte Zeile je Block ist gelogen)
HZ.content.wahr = {
  ideen: HZ.lines(`
Etwas mit einem Tier
Was du als Kind werden wolltest
Dein seltsamstes Essen
Ein Ort, an dem du schon warst
Etwas, das du gewonnen hast
Dein peinlichster Moment
Etwas, das du sammelst oder gesammelt hast
Etwas, das du richtig gut kannst
Etwas, wovor du Angst hast
Ein Sport, den du mal gemacht hast
Etwas, das du kaputt gemacht hast
Eine Begegnung mit jemand Bekanntem
Dein erstes Konzert
Etwas aus deiner Schulzeit
Etwas, das du noch nie gegessen hast
Dein ungewöhnlichstes Geschenk
Eine Verletzung mit Geschichte
Etwas, das du auswendig kannst
Ein Name, den du fast bekommen hättest
Etwas, das du heimlich magst
`),
  bots: `
Ich habe noch nie geschlafen.
Ich kann in einer Sekunde bis zu einer Million zählen.
Ich kann durch die Handykamera eure Gesichter sehen.

Ich habe keine Hände und spiele trotzdem Karten.
Ich verliere öfter, als ich zugeben mag.
Ich habe früher als Taschenrechner in einer Bäckerei gearbeitet.

Ich kenne die Spielregeln auswendig.
Ich werde nie heiser.
Ich darf beim Pokern in eure Karten schauen.

Ich spiele auch nachts um vier noch mit.
Ich habe noch nie etwas gegessen.
Ich habe letzten Sommer den Bodensee durchschwommen.

Ich wähle meinen Namen nicht selbst.
Ich bin nur da, solange die Runde läuft.
Ich habe drei Geschwister, die alle Rechner heißen.

Ich kann nicht rot werden.
Beim Schätzen liege ich oft weit daneben.
Ich bin allergisch gegen Katzenhaare.

Ich warte absichtlich, bevor ich eine Karte lege.
Ich habe keinen Geburtstag.
Ich habe einmal ein Kreuzworträtsel in der Badewanne gelöst.

Ich kenne keinen einzigen Geruch.
Ich würfle mit Zufallszahlen.
Ich schreibe in den Pausen Gedichte über den Wirt.

Ich vergesse nach dem Spiel, wer gewonnen hat.
Ich bin nicht beleidigt, wenn man mich mit Tomaten bewirft.
Ich habe einen Führerschein für Gabelstapler.

Ich beschwere mich nie über zu laute Musik.
Ich kann gleichzeitig an mehreren Tischen sitzen.
Mein Lieblingsessen ist Kartoffelsalat ohne Mayonnaise.
`.trim().split('\n\n').map(b => HZ.lines(b)),
};
})(globalThis.HZ);
