(function (HZ) {
'use strict';

// Wer bin ich? Fragen mit Kürzel, dazu Figuren. Hinter dem Namen: andere Schreibweisen, dann was zutrifft. ~ heißt „kommt drauf an“.
const q = {
  m: ['Bin ich ein Mensch?', 'Mensch'], t: ['Bin ich ein Tier?', 'Tier'], d: ['Bin ich ein Gegenstand?', 'Gegenstand'], e: ['Bin ich etwas zu essen?', 'Essen'],
  b: ['Bin ich ein Beruf?', 'Beruf'], g: ['Komme ich in Märchen oder Sagen vor?', 'Märchen'], h: ['Bin ich eine berühmte Person von früher?', 'Berühmt'], w: ['Bin ich weiblich?', 'Weiblich'],
  hu: ['Trage ich etwas auf dem Kopf?', 'Kopfbedeckung'], bt: ['Habe ich einen Bart?', 'Bart'], ko: ['Habe ich mit Königen oder Kaisern zu tun?', 'Königlich'],
  mu: ['Habe ich mit Musik zu tun?', 'Musik'], wi: ['Habe ich mit Wissenschaft zu tun?', 'Wissenschaft'], ku: ['Habe ich mit Malerei zu tun?', 'Malerei'],
  f: ['Kann ich fliegen?', 'Fliegt'], wa: ['Lebe ich im Wasser?', 'Im Wasser'], p: ['Habe ich ein Fell?', 'Fell'], 4: ['Habe ich vier Beine?', 'Vier Beine'], ei: ['Lege ich Eier?', 'Legt Eier'],
  gr: ['Bin ich größer als ein Auto?', 'Riesig'], kl: ['Passe ich in eine Hosentasche?', 'Winzig'], ka: ['Gehöre ich in die Küche?', 'Küche'], st: ['Brauche ich Strom?', 'Strom'],
  rd: ['Habe ich Räder?', 'Räder'], si: ['Kann man auf mir sitzen?', 'Zum Draufsitzen'], wn: ['Denkt man bei mir an den Winter?', 'Winter'],
};
const f = HZ.lines(`
Elefant||t 4 gr si
Giraffe||t 4 gr p
Pinguin||t ei ~wa ~wn
Igel||t 4 ~p ~kl
Hund||t 4 p
Katze||t 4 p
Löwe||t 4 p ~ko
Krokodil||t 4 ei ~wa ~gr
Frosch||t 4 ~ei ~wa ~kl ~ko
Eule||t f ei
Huhn|Henne|t ei ~f ~e
Kuh||t 4 p ~si ~e
Pferd||t 4 p si
Biene||t f kl ~ei
Spinne||t ei kl
Schnecke||t ei kl
Schmetterling||t f kl ei
Fledermaus||t f p ~4 ~kl
Wal|Blauwal|t wa gr
Hai||t wa ~gr ~ei
Krake|Tintenfisch, Oktopus|t wa ei
Goldfisch|Fisch|t wa ei ~kl
Känguru||t p ~4
Affe||t p ~4
Faultier||t p 4
Eichhörnchen||t p 4 ~kl
Maus||t p 4 kl
Dinosaurier|Dino|t gr ei ~4
Schwein||t 4 ~p ~e
Schaf||t 4 p
Kamel||t 4 p si
Zebra||t 4 p ~si
Papagei||t f ei
Schildkröte||t 4 ei ~wa
Marienkäfer||t f kl ei
Eisbär||t 4 p wn ~wa
Regenschirm|Schirm|d
Zahnbürste||d ~st ~kl
Toaster||d st ka
Kühlschrank||d st ka
Staubsauger||d st ~rd
Fahrrad||d rd si ~st
Straßenbahn|Tram|d rd gr st si
Flugzeug||d f gr rd ~st ~si
Heißluftballon||d f gr
Sofa|Couch|d si ~4
Stuhl||d si 4
Tisch||d 4 ~si ~ka
Toilette|Klo, WC|d si
Schlüssel||d kl
Wecker||d ~st ~kl
Gitarre||d mu ~st
Klavier||d mu
Trompete||d mu
Fernseher||d st
Handy|Smartphone, Telefon|d st kl
Taschenlampe||d st ~kl
Kerze||d ~wn ~kl
Schneemann||d wn ~hu ~gr
Schlitten||d wn si
Weihnachtsbaum|Tannenbaum, Christbaum|d wn ~gr ~st
Fußball|Ball|d
Koffer||d ~rd ~si
Krone||d ko ~hu
Leuchtturm||d gr st ~wa
Eiffelturm||d gr ~st
Rakete||d f gr ~wi
Hängematte||d si
Rasenmäher||d rd ~st ~si
Waschmaschine||d st ~ka
Gartenzwerg||d hu bt ~g
Pizza||e ka ~d
Brezel|Breze|e ka ~d
Currywurst||e ka ~d
Spaghetti|Nudeln|e ka ~d
Eis|Speiseeis|e ka ~d
Spiegelei||e ka ~d ~ei
Käse||e ka ~d
Banane||e ka ~d
Gurke||e ka ~d
Zwiebel||e ka ~d
Schokolade||e ka ~d ~kl
Popcorn||e ka ~d
Pommes|Pommes frites|e ka ~d
Lebkuchen||e ka wn ~d
Zahnarzt|Zahnärztin|b m ~w ~bt ~wi
Koch|Köchin|b m ka hu ~w ~bt
Astronaut|Raumfahrer, Astronautin|b m hu wi ~f ~w ~bt
Clown||b m hu ~w
Lehrer|Lehrerin|b m ~w ~bt
Polizist|Polizistin|b m hu ~w ~bt
Bäcker|Bäckerin|b m hu ~ka ~w ~bt
Briefträger|Postbote, Briefträgerin|b m ~hu ~w ~bt
Cowboy||m hu ~b ~bt
Pirat||m hu ~b ~bt ~g
Zauberer|Magier|m hu ~b ~g ~bt
Schornsteinfeger|Schornsteinfegerin|b m hu ~w ~bt
Ballerina|Tänzerin, Balletttänzerin|b m w mu
Dirigent|Dirigentin|b m mu ~w ~bt
Kapitän|Kapitänin|b m hu ~w ~bt
Friseur|Friseurin, Frisör|b m ~w ~bt
Bauarbeiter||b m hu ~w ~bt
Ritter||m hu ~b ~g ~bt ~ko
Rotkäppchen||g m w hu
Schneewittchen||g m w ko
Dornröschen||g m w ko
Aschenputtel||g m w ~ko
Rapunzel||g m w
Rumpelstilzchen||g ~m ~bt ~ko ~hu
Froschkönig||g ko hu ~t ~m ~wa ~4
Der böse Wolf|böser Wolf, Wolf|g t 4 p
Der gestiefelte Kater|gestiefelter Kater|g t p hu ~4
Frau Holle||g m w wn ~hu
Hänsel||g m
Gretel||g m w
Meerjungfrau|Nixe|g w wa ~m
Drache||g f gr ei ~t ~4
Vampir||g ~m ~f ~w
Osterhase||g p ~t ~4 ~ei
Weihnachtsmann|Nikolaus|m bt hu wn ~g ~f ~b
Einhorn||g 4 p ~t ~si ~f
Hexe||g m w hu ~f
Robin Hood||g m hu ~bt
König Artus|Artus|g m ko ~hu ~bt
Albert Einstein|Einstein|h m wi ~bt ~mu
Wolfgang Amadeus Mozart|Mozart|h m mu ~hu ~ko
Ludwig van Beethoven|Beethoven|h m mu
Johann Sebastian Bach|Bach|h m mu ~hu
Johann Wolfgang von Goethe|Goethe|h m ~wi ~ku ~hu
Leonardo da Vinci|da Vinci, Leonardo|h m ku wi bt ~hu
Kleopatra|Cleopatra|h m w ko ~hu
Julius Cäsar|Cäsar, Caesar, Julius Caesar|h m ~ko ~hu
Napoleon|Napoleon Bonaparte|h m ko hu
Christoph Kolumbus|Kolumbus, Columbus|h m ~hu ~ko
Marie Curie|Curie|h m w wi
Isaac Newton|Newton|h m wi ~hu
Galileo Galilei|Galilei, Galileo|h m wi bt
Charles Darwin|Darwin|h m wi bt
Karl der Große||h m ko bt ~hu
Elvis Presley|Elvis|h m mu ~ko
Charlie Chaplin|Chaplin|h m hu ~bt
Vincent van Gogh|van Gogh|h m ku bt ~hu
Pablo Picasso|Picasso|h m ku
Frida Kahlo|Kahlo|h m w ku ~hu
Astrid Lindgren|Lindgren|h m w
Kaiserin Sisi|Sisi, Sissi|h m w ko ~hu
William Shakespeare|Shakespeare|h m bt ~ko
`).map(l => {
  const [n, al, t] = l.split('|'), y = [], z = [];
  for (const x of t.split(' ')) if (x) (x[0] === '~' ? z.push(x.slice(1)) : y.push(x));
  return { n, al: al ? al.split(',').map(s => s.trim()) : [], y, z };
});
HZ.content.werbin = { q, f };
})(globalThis.HZ);
