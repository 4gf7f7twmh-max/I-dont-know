/* Kochatlas – Mengen: Portionen umrechnen, Einzahl und Mehrzahl, Einkaufsliste zusammenfassen und nach Abteilungen ordnen.
   Reine Funktionen ohne Bezug zur Oberfläche, damit tests/mengen.test.js sie direkt prüfen kann. */
(function () {
  'use strict';
  var FR = { '½': 1 / 2, '¼': 1 / 4, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8 };
  var N = '(?:\\d+\\s?[½¼¾⅓⅔⅛⅜⅝⅞]|\\d+[.,]\\d+|\\d+\\/\\d+|\\d+|[½¼¾⅓⅔⅛⅜⅝⅞])';
  var HEAD = new RegExp('^((?:ca\\.?|etwa|circa|ungefähr|gut|knapp|rund|mindestens|bis zu|je)\\s+)?(' + N + ')(?:(\\s?(?:–|-|bis)\\s?)(' + N + '))?(?=[\\s a-zA-ZäöüÄÖÜ×]|$)', 'i');
  var UNITS = 'kg|g|ml|cl|dl|l|EL|TL|Tassen?';
  var INNER = new RegExp('(\\((?:[^()]*?\\s)?|\\+\\s|\\boder\\s(?:etwa\\s|ca\\.?\\s)?)(' + N + ')(?:(\\s?(?:–|-|bis)\\s?)(' + N + '))?(\\s?)(' + UNITS + ')(?![\\wäöüß])', 'g');
  var WEITERE = new RegExp('((?:\\boder|\\bund|\\bplus|\\+)\\s)(' + N + ')(\\s)(?!(?:EL|TL|Tassen?|Min)(?![\\wäöüß]))((?:[a-zäöüß]+e[rsn]?\\s)?[A-ZÄÖÜ][\\wäöüß]+)', 'g');
  /* „1 Dose (400 g)“ nennt die Größe einer Dose, „4 Koteletts (700 g)“ das Gesamtgewicht */
  var GEBINDE = /^\S*(dosen?|packung(?:en)?|pck\.?|päckchen|glas|gläser|beutel|becher|flaschen?|tüten?|würfel|tafeln?|kugeln?|rollen?|block|blöcke|tuben?|kartons?|kanister|netze?|schalen?|riegel)$/i;

  function num(s) {
    s = String(s).trim();
    if (FR[s] != null) return FR[s];
    var m = s.match(/^(\d+)\s?([½¼¾⅓⅔⅛⅜⅝⅞])$/); if (m) return +m[1] + FR[m[2]];
    m = s.match(/^(\d+)\/(\d+)$/); if (m) return m[1] / m[2];
    if (/^\d{1,3}\.\d{3}$/.test(s)) return +s.replace('.', '');
    return parseFloat(s.replace(',', '.'));
  }
  function dec(n, k) { var f = Math.pow(10, k); return String(Math.round(n * f) / f).replace('.', ','); }
  /* Gramm und Milliliter: ab 1000 in kg und l, unter 1 kg in g */
  function metric(n, u, ref) {
    u = u === 'L' ? 'l' : u; ref = ref == null ? n : ref;
    if ((u === 'g' || u === 'ml') && ref >= 1000) return [dec(n / 1000, 2), u === 'g' ? 'kg' : 'l'];
    if ((u === 'kg' || u === 'l') && ref < 1) { n *= 1000; u = u === 'kg' ? 'g' : 'ml'; }
    else if (u === 'kg' || u === 'l' || u === 'dl') return [dec(n, 2), u];
    return [n >= 100 ? String(Math.round(n / 5) * 5) : n >= 10 ? String(Math.round(n)) : dec(n, 1), u];
  }
  var STUFEN = [[0, ''], [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [1 / 2, '½'], [2 / 3, '⅔'], [3 / 4, '¾'], [1, '1']];
  function frac(n) {
    if (n >= 10) return String(Math.round(n));
    if (n >= 4) { var h = Math.round(n * 2) / 2; return Math.floor(h) + (h % 1 ? '½' : ''); }
    var w = Math.floor(n), r = n - w, best = STUFEN[0];
    STUFEN.forEach(function (s) { if ((w || s[0] >= 1 / 8) && Math.abs(s[0] - r) < Math.abs(best[0] - r) - 1e-9) best = s; });
    if (!w && best[0] === 0) best = STUFEN[1];
    if (best[0] === 1) return String(w + 1);
    return (w || '') + best[1];
  }

  /* ---------- Einzahl und Mehrzahl ---------- */
  var NOMEN = [ // Endung Einzahl, Endung Mehrzahl, Geschlecht
    ['zwiebel', 'zwiebeln', 'f'], ['zehe', 'zehen', 'f'], ['dose', 'dosen', 'f'], ['tasse', 'tassen', 'f'], ['packung', 'packungen', 'f'], ['flasche', 'flaschen', 'f'], ['tüte', 'tüten', 'f'],
    ['scheibe', 'scheiben', 'f'], ['möhre', 'möhren', 'f'], ['karotte', 'karotten', 'f'], ['kartoffel', 'kartoffeln', 'f'], ['tomate', 'tomaten', 'f'], ['gurke', 'gurken', 'f'], ['zitrone', 'zitronen', 'f'],
    ['limette', 'limetten', 'f'], ['orange', 'orangen', 'f'], ['banane', 'bananen', 'f'], ['schote', 'schoten', 'f'], ['stange', 'stangen', 'f'], ['knolle', 'knollen', 'f'], ['aubergine', 'auberginen', 'f'],
    ['schalotte', 'schalotten', 'f'], ['olive', 'oliven', 'f'], ['prise', 'prisen', 'f'], ['messerspitze', 'messerspitzen', 'f'], ['kugel', 'kugeln', 'f'], ['rübe', 'rüben', 'f'], ['traube', 'trauben', 'f'],
    ['feige', 'feigen', 'f'], ['dattel', 'datteln', 'f'], ['pflaume', 'pflaumen', 'f'], ['birne', 'birnen', 'f'], ['beere', 'beeren', 'f'], ['nelke', 'nelken', 'f'], ['wurzel', 'wurzeln', 'f'], ['platte', 'platten', 'f'],
    ['garnele', 'garnelen', 'f'], ['muschel', 'muscheln', 'f'], ['bohne', 'bohnen', 'f'], ['keule', 'keulen', 'f'], ['tafel', 'tafeln', 'f'], ['rolle', 'rollen', 'f'], ['rippe', 'rippen', 'f'], ['tortilla', 'tortillas', 'f'],
    ['avocado', 'avocados', 'f'], ['chili', 'chilis', 'f'], ['chilischote', 'chilischoten', 'f'], ['mango', 'mangos', 'f'], ['brust', 'brüste', 'f'], ['nuss', 'nüsse', 'f'], ['hälfte', 'hälften', 'f'], ['spitze', 'spitzen', 'f'],
    ['blatt', 'blätter', 'n'], ['glas', 'gläser', 'n'], ['filet', 'filets', 'n'], ['steak', 'steaks', 'n'], ['kotelett', 'koteletts', 'n'], ['netz', 'netze', 'n'], ['bein', 'beine', 'n'],
    ['kopf', 'köpfe', 'm'], ['apfel', 'äpfel', 'm'], ['zweig', 'zweige', 'm'], ['stiel', 'stiele', 'm'], ['stängel', 'stängel', 'm'], ['champignon', 'champignons', 'm'], ['pilz', 'pilze', 'm'], ['kern', 'kerne', 'm'], ['pfirsich', 'pfirsiche', 'm'],
    ['kürbis', 'kürbisse', 'm'], ['schenkel', 'schenkel', 'm'], ['fisch', 'fische', 'm'], ['block', 'blöcke', 'm']
  ].sort(function (a, b) { return b[0].length - a[0].length; });
  var EI = /^(ei|hühnerei|wachtelei|entenei|solei)$/i, EIER = /^(eier|hühnereier|wachteleier|enteneier|soleier)$/i;
  function like(w, x) { return w[0] === w[0].toUpperCase() && w[0] !== w[0].toLowerCase() ? x[0].toUpperCase() + x.slice(1) : x; }
  /* Wort in die andere Zahl setzen; null, wenn unbekannt */
  function wort(w, plural) {
    if (plural ? EI.test(w) : EIER.test(w)) return [plural ? w.replace(/ei$/i, function (m) { return m[0] === 'E' ? 'Eier' : 'eier'; }) : w.replace(/eier$/i, function (m) { return m[0] === 'E' ? 'Ei' : 'ei'; }), 'n'];
    var l = w.toLowerCase();
    for (var i = 0; i < NOMEN.length; i++) {
      var a = NOMEN[i][plural ? 0 : 1], b = NOMEN[i][plural ? 1 : 0];
      if (l.length >= a.length && l.slice(-a.length) === a) {
        var stem = w.slice(0, w.length - a.length);
        return [stem ? stem + b : like(w, b), NOMEN[i][2]];
      }
    }
    return null;
  }
  var ADJ = /^(?:\p{Ll}+)(?:e|er|es)$/u, ADJ_NEIN = /^(aber|oder|über|unter|ohne|etwa|je|alle|eine[rs]?|extra)$/;
  function numerus(t, plural) {
    var cut = t.search(/[,(;:]| oder | und /), head = cut < 0 ? t : t.slice(0, cut), tail = cut < 0 ? '' : t.slice(cut), W = head.split(' '), g = null;
    for (var i = 0; i < W.length && i < 6; i++) {
      if (!W[i] || W[i] === 'à' || W[i] === 'mit' || W[i] === 'in' || W[i] === 'aus') break;
      var x = wort(W[i], plural);
      if (!x) continue;
      W[i] = x[0]; g = x[1];
      for (var j = 0; j < i; j++) if (ADJ.test(W[j]) && !ADJ_NEIN.test(W[j])) W[j] = plural ? W[j].replace(/e[rs]$/, 'e') : W[j].replace(/e[rs]?$/, g === 'f' ? 'e' : g === 'n' ? 'es' : 'er');
      break;                                               // „2 Dosen Tomaten“: nur das gezählte Wort ändert sich
    }
    return W.join(' ') + tail;
  }

  /* ---------- Zeile umrechnen: { q: Menge, t: Rest } ---------- */
  function split(line, f) {
    line = String(line); f = f || 1;
    var m = line.match(HEAD);
    if (!m) return { q: '', t: f === 1 ? line : inner(line, f, false) };
    var pre = m[1] || '', rest = line.slice(m[0].length).replace(/^\s+/, '');
    if (Math.abs(f - 1) < 1e-9) return { q: m[0].trim(), t: rest };
    if (/^je\s/i.test(pre)) return { q: m[0].trim(), t: rest };            // „je 2 Scheiben“ gilt pro Portion
    var u = (rest.match(/^(kg|g|ml|cl|dl|l|L)(?=\s|$|[,)(])/) || [])[1], a = num(m[2]) * f, b = m[4] ? num(m[4]) * f : null, q, alt = m[4] ? num(m[4]) : num(m[2]);
    if (u) {
      var hi = b == null ? a : b, x = metric(a, u, hi), y = b == null ? null : metric(b, u, hi);
      q = x[0] + (y && y[0] !== x[0] ? '–' + y[0] : ''); rest = x[1] + rest.slice(u.length);
    } else {
      var c = frac(a), d = b == null ? null : frac(b); q = c + (d && d !== c ? '–' + d : '');
      var neu = b == null ? a : b;
      if ((alt > 1) !== (neu > 1.01) && !/^(EL|TL)\b/.test(rest)) rest = numerus(rest, neu > 1.01);
    }
    var first = (rest.match(/^\S+/) || [''])[0], second = (rest.match(/^\S+\s(\S+)/) || ['', ''])[1];
    return { q: pre + q, t: inner(rest, f, GEBINDE.test(first) || GEBINDE.test(second)) };
  }
  function inner(t, f, gebinde) {
    t = t.replace(WEITERE, function (all, vor, a, sp, w) {                 // „oder 2 Zucchini“, „und 1 Eigelb“
      var A = num(a), n = A * f; return vor + frac(n) + sp + ((A > 1) !== (n > 1.01) ? numerus(w, n > 1.01) : w);
    });
    return t.replace(INNER, function (all, vor, a, sep, b, sp, u) {
      if (vor[0] === '(' && (gebinde || /\b(je|à|jeweils|pro)\s$/i.test(vor))) return all;
      var A = num(a) * f, B = b ? num(b) * f : null;
      if (/^(EL|TL|Tassen?)$/.test(u)) return vor + frac(A) + (b ? '–' + frac(B) : '') + sp + (u[0] === 'T' && u !== 'TL' ? ((B || A) > 1.01 ? 'Tassen' : 'Tasse') : u);
      var hi = B == null ? A : B, x = metric(A, u, hi), y = B == null ? null : metric(B, u, hi);
      return vor + x[0] + (y ? '–' + y[0] : '') + sp + x[1];
    });
  }

  /* ---------- Einkaufsliste ---------- */
  var FARBE = /^(rot|weiß|grün|gelb|braun|schwarz|dunkl|hell|rosa|lila)/i;
  var EINHEIT = /^(kg|g|ml|cl|dl|l|L|EL|TL|Tassen?|Dosen?|Packung(?:en)?|Pck\.?|Päckchen|Bund|Prisen?|Msp\.|Scheiben?|Zehen?|Stück|Stangen?|Zweige?|Gläser|Glas|Becher|Beutel|Würfel|Flaschen?|Handvoll|Spritzer|Schuss|Köpfe|Kopf|Tropfen|Tafeln?|Rollen?|Blatt|Blätter|Knollen?)(?=\s)/;
  var KLASSE = { kg: ['g', 1000], g: ['g', 1], l: ['ml', 1000], L: ['ml', 1000], dl: ['ml', 100], cl: ['ml', 10], ml: ['ml', 1] };
  function posten(text) {
    var s = String(text).trim(), m = s.match(HEAD), q = null, u = '', rest = s;
    if (m) { q = num(m[4] || m[2]); rest = s.slice(m[0].length).trim(); }
    var um = q != null && rest.match(EINHEIT); if (um) { u = um[1]; rest = rest.slice(u.length).trim(); }
    var head = kern(rest) || rest;
    var W = head.split(' '), keep = W.filter(function (w, i) { return /^[A-ZÄÖÜ]/.test(w) || FARBE.test(w) || (i && /-$/.test(W[i - 1])) || /^(mit|von|de|al|in|und|ohne)$/.test(w); });
    if (!keep.length || !keep.some(function (w) { return /^[A-ZÄÖÜ]/.test(w); })) keep = W;
    var name = keep.join(' ');
    var key = keep.map(function (w) { var x = wort(w, false); return (x ? x[0] : w).toLowerCase().replace(/^(rot|weiß|grün|gelb|braun|schwarz|dunkl|hell)e[rsnm]?$/, '$1'); }).join(' ');
    if (KLASSE[u]) { q *= KLASSE[u][1]; u = KLASSE[u][0]; }
    else if (u) { var x = wort(u, false); u = x ? x[0] : u; }
    return { q: q, u: u, name: name, key: key };
  }
  /* der Teil einer Zeile, der die Zutat nennt: bis zum ersten Komma, bei „große, geschälte Garnelen“ bis zum Hauptwort */
  function kern(t) {
    var P = String(t).replace(/\([^)]*\)/g, ' ').split(/(,|;| oder | zum | zur | für | nach )/), out = P[0];
    for (var i = 1; i < P.length && !/(^|[\s-])[A-ZÄÖÜ]/.test(out); i += 2) out += (P[i] === ',' || P[i] === ';' ? ' ' : P[i]) + P[i + 1];
    return out.replace(/\s+/g, ' ').trim();
  }
  /* gleiche Zutaten zusammenfassen: [{ key, label, amount, items: […] }] */
  function gruppen(items) {
    var by = {}, out = [];
    items.forEach(function (it) {
      var p = posten(it.t), g = by[p.key];
      if (!g) { g = by[p.key] = { key: p.key, name: p.name, sum: {}, order: [], items: [], offen: false }; out.push(g); }
      g.items.push(it);
      if (p.q == null) g.offen = true;
      else { if (g.sum[p.u] == null) { g.sum[p.u] = 0; g.order.push(p.u); } g.sum[p.u] += p.q; }
    });
    out.forEach(function (g) {
      if (g.items.length === 1) { var s = split(g.items[0].t, 1); g.amount = s.q; g.label = s.t || g.items[0].t; return; }
      var lone = g.sum[''] || 0;
      g.amount = g.order.map(function (u) {
        var n = g.sum[u];
        if (u === 'g' || u === 'ml') { var x = metric(n, u); return x[0] + ' ' + x[1]; }
        var pl = u && n > 1.01 && wort(u, true); return frac(n) + (u ? ' ' + (pl ? pl[0] : u) : '');
      }).join(' + ');
      g.label = lone > 1.01 ? numerus(g.name, true) : g.name;
    });
    return out;
  }

  /* ---------- Abteilungen im Supermarkt ---------- */
  function platt(t) { return String(t).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/đ/g, 'd').replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  /* Muster in der Reihenfolge der Prüfung; geprüft wird der Text vor dem ersten Komma, ohne Klammern, ohne Umlaute */
  var ABT = [
    ['Tiefkühl', 'tiefkuehl|\\btk\\b|edamame|fruehlingsrollenbl|gyoza|gefroren|speiseeis|vanilleeis|vanille-? ?eis\\b|\\beis\\b|eiswuerfel|crushed ice|kugeln? .*eis\\b|fischstaebchen'],
    ['Obst & Gemüse', '(zitronen?|limetten?|orangen?)-?(saft|schale|abrieb|zeste|scheibe)|(saft|schale|abrieb|zesten).*(zitrone|limette|orange|grapefruit)|(zitrone|limette|orange).*(saft|schale|abrieb)|suppengruen|suppengemuese|\\bbund\\b|\\bzweige?\\b|(frische?[rsn]?|gehackte[rsn]?) (petersilie|basilikum|koriander|minze|thymian|rosmarin|kraeuter|oregano|salbei|chili|dill|schnittlauch|ingwer)|blattpetersilie|koriandergruen|(korianderblae|basilikumblae|minzblae|minzeblae|salbeiblae)tt|butternut'],
    ['Getränke', '^(?!.*(?:essig|vanille|kaffee(?:tasse|loeffel)|senf|aroma)).*(?:mineralwasser|sprudel|tonic|limonade|\\bcola|bier\\b|(?:^|[^a-z]|weiss|rot|rose|port|reis|schaum|koch|apfel|gluehge?)wein\\b|riesling|burgunder|\\bsekt\\b|prosecco|champagner|\\brum\\b|wodka|vodka|\\bgin\\b|whisk|bourbon|likoer|cognac|brandy|weinbrand|sherry|madeira|tequila|\\bsake\\b|calvados|kirschwasser|(apfel|orangen|trauben|ananas|cranberry|tomaten|kirsch|multivitamin)saft\\b|teebeutel|schwarzer tee|gruener tee|\\btee\\b|kaffee(?!sahne)|espresso|amaretto)'],
    ['Vorrat & Backen', 'backpulver|natron\\b|pottasche|hirschhornsalz|weinstein|trockenhefe|kakao(?!butter)|\\bvanille(?:zucker|schoten?|extrakt|pulver|mark|aroma|essenz|stange)?\\b|staerke\\b|gelatine|agar\\b|agar-|tortenguss|sahnesteif|lebensmittelfarbe|aroma\\b|rosenwasser'],
    ['Gewürze & Soßen', '(chili|curry|zwiebel|knoblauch|paprika|ingwer|senf|zimt|kurkuma|kuemmel|bruehe?|suppen|chipotle|koriander|piment|pfeffer|galgant|mango)-?pulver|gewuerz(?!gurke)|wuerz(e|mischung|salz)|salz\\b|\\bpfeffer(koerner|n)?\\b|(cayenne|zitronen)pfeffer|\\bzimt|muskat|kuemmel|kurkuma|curry(?!wurst)|oregano|thymian|rosmarin|majoran|bohnenkraut|lorbeer|nelken?\\b|kardamom|\\banis|sternanis|safran|koriander(samen|saat|koerner)|gemahlener koriander|bockshornklee|asafoetida|senf(?!gurke)|ketchup|mayonnaise|remoulade|(soja|fisch|austern|hoisin|barbecue|bbq|chili|adobo|worcester\\w*|teriyaki|steak|pfeffer)-?ss?o(ss|c)e|(soja|fisch|austern|hoisin|barbecue|bbq|chili|chipotle|adobo|worcester|worcestershire|teriyaki|steak)-?(sosse|sauce)|worcester|tabasco|sriracha|sambal|mirin|chiliflocken|edelsuess|garam|sossenbinder|szechuan|fleur de sel|brueh(e|wuerfel)|bruehe\\b|\\bfond\\b|fond\\b|essig(?!gurke)|balsam|\\bpiment|kraeuter der provence|italienische kraeuter|harissa|wasabi|\\bmiso|sumach|za.?atar|salzflocken|asant\\b|ajvar|tamari|glutamat|kapern|(marinara|pizza|pasta|spaghetti|tomaten|enchilada|karamell|schoko\\w*|vanille|braten|cocktail|knoblauch|salat|taco|erdnuss|austern|pflaumen|ponzu|tartar)-?(sosse|sauce)|dressing\\b|marinade|pesto|berbere|dukkah|ras el hanout|dashi|kombu|gochugaru|pul biber|doubanjiang|chipotle|aji limo'],
    ['Vorrat & Backen', '\\bdosen?\\b|passierte|stueckige|tomatenmark|mehl\\b|zucker(?!schote|mais)|zucker\\b|\\breis\\b|reis\\b|risotto|basmati|nudel|spaghetti|penne|lasagne|makkaroni|tagliatelle|fettuccine|linguine|farfalle|fusilli|rigatoni|spaetzle|gnocchi|pasta\\b|couscous|bulgur|quinoa|\\bhirse|graupen|griess|haferflocken|haferkleie|mueesli|muesli|cornflakes|linsen|\\bdal\\b|kichererbsen|kidneybohnen|(weisse|schwarze|braune|pinto|getrocknete) bohnen|\\boel\\b|oel\\b|kokosmilch|kokoscreme|honig|sirup|melasse|marmelade|konfituere|gelee|erdnussbutter|nutella|schoko|kuvertuere|mandel|nuesse|nuss\\b|nusskern|cashew|pistazie|pinienkern|sesam|tahin|mohn|leinsamen|chiasamen|kuerbiskern|sonnenblumenkern|rosinen|korinthen|cranberr|getrocknet|trocken|semmelbroesel|paniermehl|panko|pflanzenfett|kokosfett|backfett|kokosraspel|oliven?\\b|gewuerzgurke|essiggurke|cornichon|sauerkraut|pudding|keks|loeffelbiskuit|zwieback|marzipan|marshmallow|reispapier|\\bnori|polenta|nori|backtrennspray|cracker|kraecker|kondensmilch|milchpulver|datteln?\\b|hefeflocken|sojaschnetzel|salsa|dinkel|gerste|besan|crouton|baiser|backmischung|weizenkeim|weizenkleie|sultaninen|xylit|erythrit|suessstoff|kokoschips|meringue|oblaten|zitronat|orangeat|suessungsmittel|\\borzo|kritharaki|tonnarelli|amarettini|tamarind|\\binjera|gochujang|jaggery'],
    ['Fisch', 'fisch\\b|fisch(filet|baellchen|fond|abschnitt)|lachs(?!schinken|braten)|forelle|garnele|shrimp|krabbe|scampi|muschel|kabeljau|hering|sardelle|sardine|thunfisch|matjes|makrele|zander|dorsch|scholle|heilbutt|tilapia|hummer|languste|krebs|\\bwels|austern?\\b|rogen\\b|kaviar|wolfsbarsch|dorade|seelachs|anchovi'],
    ['Fleisch & Wurst', '(^|\\s|rind|rinder|schweine?|kalb|kalbs|lamm|hack|gefluegel|haehnchen|huehner|puten|suppen|wild|bauch|brust|brat|poekel|rauch|kaninchen|ziegen|hammel|enten|gaense|schmor|gulasch|mager)fleisch(?!tomate|bruehe)|haehnchen|\\bhuhn|huehner(?!ei)|poularde|\\bputen?|truthahn|\\benten?\\b|enten(brust|brueste|keule)|\\bgans\\b|gaense|\\brind|rinder|rinds|schweine|kalbs|\\blamm|hammel|hirsch|\\breh|wildschwein|kaninchen|hackfleisch|\\bhack\\b|gehacktes|\\bmett\\b|schinken|\\bspeck|speck\\b|bacon|eisbein|kutteln|(suppen|brat|grill)huhn|innereien|zunge\\b|spareribs|short ribs|bisonhack|patt(y|ies)\\b|ziege\\b|pekingente|gefluegelbrust|(brat|leber|blut|mett|fleisch|jagd|tee|bock|knack|koch|raeucher)?wurst\\b|wuerst|salami|chorizo|pancetta|guanciale|pepperoni|steak|kotelett|schnitzel|gulasch|roastbeef|\\bleber\\b|rippchen|kassler|\\bschmalz|schweineschmalz|gaenseschmalz|knochen|nierenfett|speckfett'],
    ['Kühlregal', 'milch(?!pulver|reis)|butterschmalz|butter(?!bohne)|margarine|sahne|rahm\\b|schmand|creme fraiche|\\bcreme\\b|double cream|joghurt|quark|kaese|parmesan|parmigiano|mozzarella|feta|burrata|cotija|kefalotyri|halloumi|kimchi|gouda|emmentaler|cheddar|ricotta|mascarpone|monterey|pepper jack|\\bei\\b|\\beier\\b|(huehner|wachtel)ei(er)?\\b|eigelb|eiweiss|tofu|tempeh|\\bhefe|pizzateig|blaetterteig|filoteig|yufka|muerbeteig|teigboden|skyr|kefir|paneer|kibbeh|halloumi|gorgonzola|gruyere|pecorino|comte\\b|fontina|kaschkawal|kashkaval|provolone|manchego|brie\\b|camembert|raclette|havarti|\\bghee|\\btortellini'],
    ['Brot & Backwaren', 'brot\\b|brot(scheibe|wuerfel)|broetchen|toast|baguette|ciabatta|tortilla|\\bwraps?\\b|weizenwrap|lavash|\\bpita|\\bnaan|bun\\b|buns\\b|croissant|laugen|brioche|knoedelbrot|biskuit|tortenboden'],
    ['Obst & Gemüse', 'apfel|aepfel|birne|banane|zitrone|limette|orange|mandarine|grapefruit|ananas|mango|papaya|kiwi|melone|traube|kirsche|pflaume|zwetschge|pfirsich|aprikose|nektarine|feige|granatapfel|avocado|beere|yuzu|hokkaido|kresse|rhabarber|kokosnuss|zwiebel|schalotte|knoblauch|\\bzehen?\\b|lauch|porree|moehre|karotte|kartoffel|sellerie|pastinake|petersilie|kuerbis|zucchini|aubergine|tomate|paprika|gurke|salat|rucola|spinat|mangold|kohl|brokkoli|kohlrabi|rettich|radieschen|rote bete|wirsing|poree|pak ?choi|kerbel|kaktus|quitte|litschi|maracuja|passionsfrucht|tomatillo|brennnessel|minz|culantro|bouquet garni|fruechte|spargel|fenchel|artischocke|erbse|bohne|zuckerschote|\\bmais|pilz|champignon|pfifferling|shiitake|ingwer|chili|jalape|habanero|peperoni|basilikum|minze|dill|schnittlauch|koriander|kresse|kraeuter|salbei|estragon|zitronengras|sprosse|okra|maniok|yams|taro|ruebe|topinambur|chicoree|radicchio|endivie|galgant|pandan|obst|gemuese'],
    ['Vorrat & Backen', 'fett\\b|oele?\\b|capellini|tapioka|wasserkastanie|gluten\\b|sucralose'],
    ['Getränke', 'saft\\b|marsala|guinness|sauvignon|chablis|sodawasser'],
    ['Fisch', 'oktopus|tintenfisch|schnecken?\\b|\\baal\\b'],
    ['Kühlregal', 'eidotter|eiklar|\\bvolleier|spiegelei|schlagcreme|mozarella|frischhefe'],
    ['Brot & Backwaren', 'semmel|brezel'],
    ['Gewürze & Soßen', 'ss?o(ss|c)en?\\b|sauce|paste\\b|pulver\\b|extrakt|maggi|nuoc mam|xanthan|curcuma|masala|johannisbrotkernmehl|guarkern']
  ].map(function (x) { return [x[0], new RegExp(x[1])]; });
  var FOLGE = ['Obst & Gemüse', 'Brot & Backwaren', 'Fleisch & Wurst', 'Fisch', 'Kühlregal', 'Vorrat & Backen', 'Gewürze & Soßen', 'Getränke', 'Tiefkühl', 'Sonstiges'];
  function abteilung(t) {
    var L = [platt(kern(t)), platt(t)];                    // erst die Zutat selbst, sonst auch Klammern und Alternativen („Kefalotyri oder Parmesan“)
    for (var k = 0; k < 2; k++) for (var i = 0; i < ABT.length; i++) if (ABT[i][1].test(L[k])) return ABT[i][0];
    return 'Sonstiges';
  }
  /* Leitungswasser und reine Hinweise gehören nicht auf die Einkaufsliste */
  function kaufen(line) {
    var s = platt(line).replace(HEAD, '').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    return !!s && !/^(?:(?:ml|l|cl|dl|el|tl|tassen?|liter|schuss|etwas|ca\.|g|spritzer|prise)\s)*(?:(?:kalte|warme|lauwarme|heisse|kochende|eiskalte|handwarme|koch|leitungs|eis|nudel)[sr]?-?\s?)?(?:wasser|kochwasser|eiswasser|leitungswasser|nudelwasser|eiswuerfel)\b/.test(s);
  }

  window.MENGE = { num: num, frac: frac, metric: metric, split: split, numerus: numerus, wort: wort, posten: posten, gruppen: gruppen, abteilung: abteilung, kaufen: kaufen, FOLGE: FOLGE, HEAD: HEAD };
})();
