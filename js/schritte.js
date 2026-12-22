/* Kochatlas – Schritte: Technik, Temperatur, Ofenart, Hitze und Zeiten aus dem Text eines Arbeitsschritts erkennen.
   Für Rezepte aus dem Editor und aus Wikibooks. Ein Schritt ist [technik, text, optionen], Optionen siehe README.
   Reine Funktionen, geprüft in tests/schritte.test.js. */
(function () {
  'use strict';
  var ACTIONS = window.ACTIONS;
  function fold(s) { return String(s || '').toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }

  /* Techniken mit ihren Wörtern (klein, ohne Umlaute). g: Gewicht, wenn mehrere Techniken im Text stehen */
  var T = [
    ['airfry', 9, /airfryer|heissluftfritteuse|frittierkorb/],
    ['sousvide', 9, /sous.?vide|vakuumbeutel|vakuumier/],
    ['micro', 9, /mikrowell/],
    ['pressure', 9, /schnellkochtopf|dampfdrucktopf|druckkoch|hochdruck|druck ablassen|instant pot/],
    ['slow', 9, /slow ?cooker|schongarer|crock ?pot/],
    ['torch', 8, /abflamm|flambier|bunsenbrenner|gasbrenner/],
    ['deepfry', 7, /frittier|ausback|schwimmend|im heissen (ol|fett)|in (viel|reichlich) (ol|fett)/],
    ['grill', 6, /(?:^|[^n]|\bden )\bgrill(?!pfanne|funktion)(?:en|t|rost|s)?\b|gegrillt\b|holzkohle/],
    ['bake', 7, /\bback(?:e|en|t|zeit)\b|gebacken\b|backofen|\bofen\b|uberbacken\b|gratinier|vorgeheizt|vorheiz|\brohre\b/],
    ['steam', 6, /dampfeinsatz|dampfkorb|dampfgar|\bdampfen\b|gedampft\b|uber dampf/],
    ['simmer', 6, /kochel|schmor|einkoch|einreduzier|reduzieren lassen|ziehen lassen(?=.{0,40}(?:hitze|topf|herd))|sieden|simmer|garziehen/],
    ['fry', 6, /\b(?:an|durch|aus|scharf |gold)?brat(?:e|en|et|t)?\b|gebraten\b|anrost|\brosten\b|gerostet\b|anschwitz|dunsten\b|andunst|gedunstet\b|glasig|karamellisieren|\bbraunen\b|gebraunt\b|auslassen|sautieren|sautiert\b/],
    ['boil', 5, /\bkoch(?:e|en|t|end)\b|aufkoch|gekocht\b|zum kochen|blanchier|\bgaren\b|al dente|bissfest|weichkoch/],
    ['flip', 5, /\bwenden\b|umdrehen|schwenken|pfannenruhr|\bwok\b/],
    ['knead', 6, /\bknet|durchknet|verknet|geknetet\b/],
    ['roll', 5, /ausroll|auswell|auswalz|nudelholz|dunn rollen/],
    ['pipe', 5, /spritzbeutel|spritztulle|spritzflasche|aufspritz|dressier/],
    ['strain', 4, /passier|durch ein(?:en)? (?:feines |feinen |grobes )?(?:sieb|durchschlag|tuch)|abseih|abgiess|abtropf/],
    ['grate', 4, /\breib(?:e|en|t)\b|gerieben\b|raspeln\b|geraspelt\b|abreib/],
    ['mash', 4, /stampf|zerdruck|zerquetsch|gequetscht\b/],
    ['blend', 5, /purier|stabmixer|standmixer|puerier|mixstab|kuchenmaschine.{0,30}(?:fein|glatt)|im mixer|\bmixer\b/],
    ['fold', 4, /unterheb|unterziehen|vorsichtig unter/],
    ['mix', 4, /handmixer|handruhrgerat|ruhrgerat|steif schlag|steifschlag|schaumig|aufschlag|cremig (?:ruhren|schlagen)/],
    ['whisk', 3, /verquirl|schneebesen|verschlagen|glatt ruhren|glattruhren|aufschlagen/],
    ['shape', 4, /\bformen\b(?! (?:geben|fullen|fetten|legen|verteilen|streichen))|\bformt\b|geformt\b|zu (?:\w+ ){0,3}(?:kugeln|knodeln|klossen|rollen|bratlingen|ballchen|frikadellen|fladen|wurstchen|kranzen|zopfen)\b|einrollen|aufrollen|zusammenrollen|\bfalten\b|ausstech|ausgestochen\b|einschlagen/],
    ['chop', 3, /schneiden\b|schneidet\b|geschnitten\b|\bwurfeln\b|gewurfelt\b|\bhacken\b|gehackt\b|hobeln\b|gehobelt\b|halbieren|halbiert\b|vierteln\b|geviertelt\b|achteln\b|zerkleinern|zerteilen|entkernen|\bschalen\b(?! (?:geben|fullen|verteilen|servieren|anrichten|legen))|geschalt\b|pellen\b|putzen\b|filetier/],
    ['chill', 4, /kuhlschrank|kalt ?stell|gefrier|einfrier|tiefkuhl|uber nacht kuhl|kuhl stellen/],
    ['cool', 3, /abkuhl|auskuhl|erkalten|abgekuhlt/],
    ['rest', 4, /ruhen|gehen lassen|quellen|marinier|einweich|einleg|ziehen lassen|aufgehen|stehen lassen|durchziehen/],
    ['layer', 3, /schicht/],
    ['spread', 3, /bestreich|verstreich|bepinsel|aufstreich|einstreich|einfett|\bfetten\b|bestrichen/],
    ['season', 2, /wurz|abschmeck|salzen|pfeffern|bestreu|bestaub|einreiben/],
    ['pour', 2, /giess|ablosch|auffull|ubergossen/],
    ['stir', 2, /ruhren|ruhrt\b|geruhrt\b|schmelz|zerlassen\b|vermeng|vermisch|\bmischen\b|gemischt\b|erhitz|erwarm|auflosen/],
    ['serve', 1, /servier|anricht|garnier|auf (?:den |die )?teller/],
    ['stir', .5, /\b(?:hin)?zugeben|dazugeben|hinzufugen|zufugen|beigeben|zusetzen/],
    ['layer', .4, /\bbelegen|verteilen|\blegen\b|darauflegen/]
  ];
  var HITZE = /^(?:bake|grill|fry|simmer|boil|steam|deepfry|flip)$/;
  /* englische Texte (Online-Suche in TheMealDB) */
  var T_EN = [
    ['airfry', /air ?fryer/], ['sousvide', /sous.?vide/], ['micro', /microwave/], ['pressure', /pressure cooker|instant pot/], ['slow', /slow cooker|crock ?pot/],
    ['bake', /oven|\bbake|baking (?!powder|soda)|roast|broil|gratin/], ['grill', /grill|barbecue|bbq/], ['deepfry', /deep[- ]fry|deep fat/],
    ['knead', /knead/], ['roll', /roll out|rolling pin/], ['grate', /\bgrate/], ['strain', /strain|sieve|sift/], ['pipe', /piping bag/],
    ['simmer', /simmer|reduce|braise|stew/], ['flip', /flip|toss|turn over|stir[- ]fry|\bwok/], ['fry', /\bfry|brown|saut[eé]|\bsear/], ['boil', /\bboil|blanch|poach/], ['steam', /steam/],
    ['chop', /chop|\bdice|\bslice|mince|\bcut |\bpeel|halve|quarter/], ['shape', /\bshape|form into|\bstuff/], ['blend', /blend|pur[eé]e|food processor/], ['mash', /mash/], ['fold', /fold in/],
    ['mix', /\bbeat|electric mixer|\bwhip/], ['whisk', /whisk/], ['chill', /fridge|refrigerat|\bchill|freeze/], ['cool', /\bcool/], ['rest', /\brest\b|marinate|\brise|\bprove|\bproof|\bsoak|leave to/],
    ['layer', /layer/], ['spread', /spread|brush/], ['stir', /\bstir|melt|\bmix|combine/], ['pour', /pour|add the (?:stock|water)|deglaze/], ['season', /season|salt and pepper|sprinkle/], ['serve', /serve|garnish/]
  ];
  var JE_GERAET = {
    airfryer: ['airfry', ['bake', 'fry', 'boil', 'deepfry', 'grill', 'flip']], mikro: ['micro', ['boil', 'stir', 'simmer', 'bake', 'steam']], slow: ['slow', ['boil', 'simmer', 'stir']],
    dkt: ['pressure', ['boil', 'simmer', 'steam']], sousvide: ['sousvide', ['boil', 'simmer']]
  };

  /* Zahlen vor einer Zeiteinheit: 10, 1,5, 1 1/2, 1½, ¾, „zehn“, „eineinhalb“ */
  var WERT = { 'eine halbe': .5, 'einer halben': .5, 'einen halben': .5, 'eine viertel': .25, dreiviertel: .75, 'eine dreiviertel': .75, eineinhalb: 1.5, anderthalb: 1.5, zweieinhalb: 2.5, dreieinhalb: 3.5,
    ein: 1, eine: 1, einer: 1, einen: 1, zwei: 2, drei: 3, vier: 4, funf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, zwolf: 12, funfzehn: 15, zwanzig: 20, dreissig: 30, vierzig: 40, 'funfundvierzig': 45, funfzig: 50, sechzig: 60, neunzig: 90,
    half: .5, 'half an': .5, 'an': 1 };
  var WORTE = Object.keys(WERT).sort(function (x, y) { return y.length - x.length; }).join('|');
  var ZAHL = '(\\d+\\s?[½¼¾⅓⅔]|\\d+\\s\\d/\\d|\\d/\\d|\\d+(?:[.,]\\d+)?|[½¼¾⅓⅔]|(?:' + WORTE + ')(?=\\s))';
  function wert(s) {
    s = s.trim(); if (WERT[s] != null) return WERT[s];
    var m = s.match(/^(\d+)\s(\d\/\d)$/); if (m) return +m[1] + window.MENGE.num(m[2]);
    return window.MENGE.num(s);
  }
  var DAUER = new RegExp('(?:^|[^\\d.,/a-z])' + ZAHL + '(?:\\s*(?:-|–|bis|oder|to)\\s*(?:zu\\s)?' + ZAHL + ')?\\s*(?:weitere[nr]?\\s|gute[nr]?\\s|volle\\s|knappe\\s)?(dreiviertelstunden?|viertelstunden?|sek(?:unden?|\\.)?|sec(?:onds?)?|min(?:uten?|utes?|s|\\.)?|std\\.?|stunden?|hours?|hrs?)(?![a-z])', 'g');
  /* keine Garzeiten: Haltbarkeit, Vorlauf, Wiederholungen */
  var KEINE_ZEIT = /(?:haltbar|halt sich|haelt|aufbewahr|alle|jede|innerhalb|nach etwa|vorher|zuvor|keeps?|every|nach den ersten)\s*(?:von|ca\.?|etwa|zu|bis)?\s*$/;
  function dauern(t) {
    var out = [], m; DAUER.lastIndex = 0;
    while ((m = DAUER.exec(t))) {
      var at = m.index + m[0].indexOf(m[1]), v = wert(m[1]), u = m[3][0] === 'd' ? 'drei' : m[3][0] === 'v' ? 'viertel' : m[3][0] === 's' && m[3].slice(0, 2) !== 'st' ? 'sek' : m[3][0] === 'm' ? 'min' : 'std';
      if (KEINE_ZEIT.test(t.slice(Math.max(0, at - 26), at)) || /^\s*(?:vor(?:her|dem)|haltbar|alt\b)/.test(t.slice(m.index + m[0].length))) continue;
      var sec = Math.round(v * { sek: 1, min: 60, viertel: 900, drei: 2700, std: 3600 }[u]);
      if (sec >= 5 && sec <= 86400) out.push({ sec: sec, at: at });
    }
    return out;
  }
  function temperaturen(t) {
    var out = [], m, rx = /(\d{2,3})(?:\s*(?:-|–|bis)\s*(\d{2,3}))?\s*(?:°\s*c?\b|°|grad\b(?!\s*f))/g;
    while ((m = rx.exec(t))) out.push({ c: +m[1], a: m.index, b: m.index + m[0].length });
    out.forEach(function (x, i) {
      var nach = t.slice(x.b, Math.min(x.b + 30, out[i + 1] ? out[i + 1].a : 1e9)), vor = t.slice(Math.max(i ? out[i - 1].b : 0, x.a - 24), x.a);
      if (out[i + 1]) nach = nach.replace(/(?:umluft|heissluft|ober[- /u.und]*unterhitze)[:\s(]*(?:bei|auf|ca\.?|etwa|nur)?\s*$/, '');   // „200 °C (Umluft 180 °C)“: gehört zur zweiten Zahl
      nach = nach.split(/[.;)]/)[0];
      var art = function (s) { return /umluft|heissluft/.test(s) && !/ober/.test(s) ? 'U' : /ober|unterhitze/.test(s) ? (/umluft/.test(s) ? null : 'OU') : /grill(?:funktion|stufe)/.test(s) ? 'G' : null; };
      x.kern = /kern/.test(nach.slice(0, 22)) || /kern(?:temperatur|temp)?[^,.;]{0,16}$/.test(vor);
      x.mo = art(nach) || art(vor.split(/[.;,]/).pop());
    });
    if (out.length > 1 && !out[0].mo && !out[0].kern && out[1].mo === 'U' && out[1].c < out[0].c) out[0].mo = 'OU';
    return out;
  }

  var REV = {}; Object.keys(ACTIONS).forEach(function (k) { REV[fold(ACTIONS[k])] = k; REV[k] = k; });

  function technik(t, dev, sec) {
    var best = null, wo = 1e9;
    t = t.replace(/\b(?:de[nrms]|einen?|vom|zum|schweine|rinder|sauer|gans|hack)\s?braten\b/g, 'fleisch');     // „den Braten schneiden“
    T.forEach(function (r) {
      var m = t.match(r[2]); if (!m) return;
      var g = r[1] + (sec && HITZE.test(r[0]) ? 3 : 0);                     // mit Zeitangabe zählt das Garen, nicht das Schneiden davor
      if (r[0] === 'bake' && !sec && /vorheiz|vorgeheizt/.test(t) && !/backen|gebacken/.test(t)) g = 5;
      if (!best || g > best[1] || (g === best[1] && m.index < wo)) { best = [r[0], g]; wo = m.index; }
    });
    if (best && best[0] === 'bake' && /pfanne|crepe|pfannkuchen|puffer|plinse|eierkuchen|palatschinken/.test(t) && !/ofen|blech|°|grad\b/.test(t)) return 'fry';
    return best ? best[0] : null;
  }
  /* Teil des Textes, in dem die längste Zeit steht: „5 Minuten anbraten, dann 20 Minuten köcheln“ ist Köcheln */
  function satzteil(t, D) {
    var d = D.reduce(function (x, y) { return y.sec > x.sec ? y : x; }), a = 0, b = t.length, rx = /[.;,](?=\s)|\s(?:und|dann|danach|anschliessend|bis|oder)\s/g, m;
    while ((m = rx.exec(t))) { if (m.index < d.at) a = m.index + m[0].length; else if (!/^\s*(?:bis|oder)\s*$/.test(m[0]) && m.index > d.at + 6) { b = m.index; break; } }
    return t.slice(a, b);
  }
  function auto(text, dev, lang) {
    var raw = String(text).trim(), forced = null, mm = raw.match(/^\[([^\]]+)\]\s*/), o = {}, a, m;
    if (mm) { forced = REV[fold(mm[1]).trim()] || null; raw = raw.slice(mm[0].length); }
    var t = fold(raw);
    if (lang === 'en') {
      a = forced; if (!a) for (var i = 0; i < T_EN.length; i++) if (T_EN[i][1].test(t)) { a = T_EN[i][0]; break; }
      var de = dauern(t); if (de.length) zeit(o, de);
      if ((m = t.match(/(\d{2,3})\s*°?\s*c\b/))) o.c = +m[1];
      else if ((m = t.match(/(\d{3})\s*°?\s*f\b/))) o.c = Math.round((m[1] - 32) * 5 / 9 / 5) * 5;
      if (/high heat/.test(t) && !/medium/.test(t)) o.h = 'hoch'; else if (/medium(?:[- ]high)? heat/.test(t)) o.h = 'mittel'; else if (/low heat/.test(t)) o.h = 'niedrig';
      if (/\bfan\b/.test(t) && a === 'bake') o.mo = 'U';
      return [a || 'prep', raw, o];
    }
    var D = dauern(t); if (D.length) zeit(o, D);
    var tmText = /thermomix|mixtopf|varoma|linkslauf|teigstufe|sanftruhr/.test(t), tm = dev === 'tm' || tmText;
    a = forced || (tm && tmText ? 'tm' : D.length && technik(satzteil(t, D), dev, 1) || technik(t, dev, D.length)) || 'prep';
    if (!forced) {
      if (dev === 'tm' && (o.t || o.sec) && /^(?:boil|stir|simmer|fry|blend|chop|mix|whisk|knead|steam|prep|grate|mash)$/.test(a)) a = 'tm';
      var j = JE_GERAET[dev]; if (j && j[1].indexOf(a) >= 0) a = j[0];
    }
    var C = temperaturen(t), ofen = C.filter(function (x) { return !x.kern && x.c >= 30 && x.c <= 300; }), kern = C.filter(function (x) { return x.kern && x.c >= 40 && x.c <= 100; })[0];
    if (ofen.length) { o.c = ofen[0].c; if (ofen[0].mo) o.mo = ofen[0].mo; }
    else if (/umluft/.test(t) && !/ober/.test(t) && a === 'bake') o.mo = 'U';
    if (!o.mo && /backofengrill|grillfunktion|unter dem grill|grillstufe/.test(t)) o.mo = 'G';
    if (kern) o.k = kern.c;
    if (/varoma/.test(t)) o.c = 'Varoma';
    if (tm) {
      if ((m = t.match(/(?:stufe|st\.)\s*(\d+(?:[.,]\d+)?)/))) o.s = parseFloat(m[1].replace(',', '.'));
      if (/teigstufe/.test(t)) o.s = 'teig';
      if (/sanftruhr/.test(t)) o.s = 'sanft';
      if (/linkslauf/.test(t)) o.l = true;
    }
    if (/(?:hoch|hoh|stark|groß|gross)\w* (?:hitze|flamme|stufe)|hochster stufe|sehr heiss/.test(t)) o.h = 'hoch';
    if (/mittler\w* (?:bis (?:hoher|starker) )?(?:hitze|flamme|stufe)|mittelhitze/.test(t)) o.h = 'mittel';
    if (/(?:niedrig|schwach|klein|gering|milde|sanft)\w* (?:hitze|flamme|stufe)/.test(t) && !/mittler/.test(t)) o.h = 'niedrig';
    if (o.h && /^(?:bake|airfry|micro)$/.test(a)) delete o.h;
    if ((m = t.match(/(\d{3,4})\s*(?:w|watt)\b/))) o.w = +m[1];
    return [a, raw, o];
  }
  /* längste Dauer zuerst als Hauptzeit, weitere als eigene Timer in Textreihenfolge */
  function zeit(o, D) {
    if (D.length === 1) { if (D[0].sec < 60) o.sec = D[0].sec; else o.t = Math.round(D[0].sec / 6) / 10; return; }
    var u = []; D.forEach(function (d) { if (u.indexOf(d.sec) < 0) u.push(d.sec); });
    var max = Math.max.apply(null, u);
    if (max < 60) o.sec = max; else o.t = Math.round(max / 6) / 10;
    if (u.length > 1) o.tt = u.slice(0, 4);
  }

  /* ---------- Anzeige ---------- */
  var MODES = { OU: 'Ober-/Unterhitze', U: 'Umluft', G: 'Grill', UG: 'Umluft + Grill', O: 'Oberhitze' };
  var HEATS = { max: 'Höchste Stufe (9 von 9)', hoch: 'Hohe Hitze (7–8 von 9)', mittel: 'Mittlere Hitze (5–6 von 9)', niedrig: 'Niedrige Hitze (2–3 von 9)' };
  function secs(o) { return o.sec != null ? o.sec : (o.t != null ? Math.round(o.t * 60) : 0); }
  function fmtTime(m) {
    m = Math.round(m); if (!m) return '–';
    if (m < 60) return m + ' Min';
    var h = Math.floor(m / 60), r = m % 60;
    if (h >= 24 && !r && h % 24 === 0) return h / 24 + (h === 24 ? ' Tag' : ' Tage');
    return h + ' Std' + (r ? ' ' + r + ' Min' : '');
  }
  function fmtDur(sec) { if (sec < 60) return sec + ' Sek'; if (sec % 60 && sec < 600) return Math.floor(sec / 60) + ':' + ('0' + sec % 60).slice(-2) + ' Min'; return fmtTime(sec / 60); }

  /* Schritte eines Rezepts für ein Gerät: Vorbereitung, Garen, Fertigstellen */
  function steps(r, dev) {
    var out = [], m = r.m[dev] || { s: [] }, D = window.DEVICES;
    var add = function (list, ph) { (list || []).forEach(function (s) { out.push({ a: s[0], t: s[1], o: s[2] || {}, ph: s[3] != null ? s[3] : ph }); }); };
    add(r.prep, 'Vorbereitung'); add(m.s, D[dev] ? D[dev].n : ''); add(r.post, 'Fertigstellen');
    return out;
  }
  /* Was im Ofen steht, für die Zeichnung */
  function item(r) { return ({ kuchen: 'cake', brot: 'loaf', fleisch: 'roast', sterne: 'roast', veggie: 'tray', beilagen: 'tray', pasta: 'dish', snacks: 'tray', dessert: 'cake', fisch: 'tray' })[r.c] || 'dish'; }

  /* ---------- Zutaten, die ein Schritt nennt ---------- */
  function stamm(w) { return w.length > 5 ? w.replace(/(?:chen|en|er|es|n|e|s)$/, '') : w.length > 3 ? w.replace(/(?:n|e|s)$/, '') : w; }
  function worte(t) { return fold(t).split(/[^a-z0-9]+/).filter(function (w) { return w.length > 1; }).map(stamm); }
  var ALLES = /^(?:zutat|rest|teig|mass|mischung)$/;
  var TEIL = /(?:zehen?|blatt(?:er)?|zweige?|stangen?|schoten?|knollen?|schenkel|keulen?|brust(?:filets?)?|bruste|filets?|steaks?|wurfel|scheiben?|spitzen|kugeln?|korner|saft|schale|abrieb)$/;   // „Knoblauchzehen“ heißt im Text oft nur Knoblauch
  function nennt(name, W) {
    var N = String(name).split(/[\s-]+/).filter(function (w) { return /^[A-ZÄÖÜ]/.test(w) && w.length > 1; }).map(function (w) { return [stamm(fold(w)), stamm(fold(w).replace(TEIL, ''))]; });
    return N.some(function (x) {
      var n = x[0];
      return !ALLES.test(n) && W.some(function (w) {
        if (w === n || w === x[1] && w.length > 3) return true;
        if (n === 'ei') return w === 'eier' || w === 'eig' || w === 'eigelb' || w === 'eiweiss';
        if (/ol$/.test(n) && n.length > 3 && w === 'ol') return true;
        if (w.length < 4 || n.length < 4) return false;
        return n.slice(-w.length) === w || w.indexOf(n) === 0 || w.slice(-n.length) === n && n.length > 4;
      });
    });
  }
  function zutatenIn(text, ing) {
    var W = worte(text);
    return ing.filter(function (l) { return l[0] !== '#' && nennt(window.MENGE.posten(l).name, W); });
  }

  window.SCHRITTE = { auto: auto, steps: steps, item: item, MODES: MODES, HEATS: HEATS, secs: secs, fmtTime: fmtTime, fmtDur: fmtDur, zutatenIn: zutatenIn, fold: fold, dauern: dauern };
  window.KA_autoStep = auto;
})();
