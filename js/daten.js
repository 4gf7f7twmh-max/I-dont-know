/* Kochatlas – Daten: eigene Rezepte (data/01–16), Internet-Rezepte (data/web, nachgeladen), Fotos, Suche und Vorschläge.
   Eigene Rezepte sind sofort da. Der Index der Internet-Rezepte kommt nach der ersten Ansicht, die Rezepttexte in
   Paketen zu 250 Stück und das Zutatenverzeichnis (data/web/suche.js) erst, wenn jemand sucht. */
(function () {
  'use strict';
  var KA = window.KA, S = KA.S, CATS = window.CATS, DEV = window.DEVICES, SCH = window.SCHRITTE, fold = SCH.fold;
  var worte = function (s) { return ' ' + fold(s).replace(/[^a-z0-9]+/g, ' ').trim() + ' '; };

  /* ---------- eigene Rezepte ---------- */
  function norm(r) {
    if (r._n) return r;
    r.m = r.m || {}; r.devs = Object.keys(r.m); r.v = r.v || 0; r.d = r.d || 1; r.p = r.p || 4;
    if (!r.im && window.KA_IMG && window.KA_IMG[r.id]) r.im = window.KA_IMG[r.id];
    if (r.price === undefined) r.price = (window.KA_PREIS || {})[r.id] || (window.PRICE ? window.PRICE.estimate(r.ing, r.p) : null);
    r.min = r.devs.reduce(function (t, k) { return Math.min(t, r.m[k].t || 1e9); }, 1e9); if (r.min >= 1e9) r.min = 0;
    r.nf = worte(r.n); r.kf = worte([(CATS[r.c] || {}).n, r.k, r.on || ''].join(' ')); r.zf = worte((r.ing || []).join(' ')); r.q = r.own ? 12 : 10;
    r._n = true;
    return r;
  }
  var _own = null, _lite = null, _by = null;
  /* ältere Fassungen haben berechnete Felder mitgespeichert */
  S.own.forEach(function (r) { ['_n', '_search', '_name', 'devs', 'minTime', 'min', 'nf', 'kf', 'zf', 'sf', 'q'].forEach(function (k) { delete r[k]; }); });
  function own() { if (!_own) { _own = window.RECIPES.concat(S.own).map(norm); _by = {}; _own.forEach(function (r) { _by[r.id] = r; }); } return _own; }
  function reset() { _own = null; _lite = null; }

  /* ---------- Skripte nachladen ---------- */
  var geladen = {};
  function script(src) {
    if (!geladen[src]) geladen[src] = new Promise(function (ok, fehler) {
      var s = document.createElement('script'); s.src = src + ((window.KA_V || {})[src] ? '?v=' + window.KA_V[src] : ''); s.onload = ok;
      s.onerror = function () { delete geladen[src]; s.remove(); fehler(new Error('Nicht geladen: ' + src)); };
      document.head.appendChild(s);
    });
    return geladen[src];
  }

  /* ---------- Index der Internet-Rezepte ---------- */
  var DVMAP = { a: 'airfryer', d: 'dkt', s: 'slow', m: 'mikro', g: 'grill', o: 'ofen', h: 'herd', k: 'kalt' };
  var WEB = { raw: {}, rec: {}, idx: {}, ready: false };
  var warten = [];
  function loadIndex() {
    return script('data/web/index.js').then(function () {
      if (!WEB.ready) { (window.KA_WEB_INDEX || []).forEach(function (e) { WEB.idx[e[0]] = e; }); WEB.ready = true; _lite = null; warten.splice(0).forEach(function (f) { f(); }); }
    });
  }
  /* Rückruf, sobald der Index da ist; true, wenn er schon da ist */
  function whenIndex(f) { if (WEB.ready) return true; warten.push(f); return false; }
  window.KA_WEB_CHUNK = function (n, arr) { arr.forEach(function (x) { WEB.raw[x.i] = x; }); };
  function loadChunk(n) { return script('data/web/chunk-' + ('0' + n).slice(-2) + '.js'); }
  function webDevs(code) {
    var l = 'adsmgohk'.split('').filter(function (k) { return code.indexOf(k) >= 0; }).map(function (k) { return DVMAP[k]; });
    return l.length ? l : ['herd'];
  }
  /* gekürzte Bildpfade aus tools/compact_index.js wieder zusammensetzen */
  function enc(f) { return encodeURIComponent(String(f).replace(/ /g, '_')).replace(/[!'()*]/g, function (c) { return '%' + c.charCodeAt(0).toString(16).toUpperCase(); }); }
  function imgPath(im) {
    var p = im[0];
    if (/^[0-9a-f]\/[0-9a-f]{2}$/.test(p)) return p + '/' + enc(im[1]) + '/960px-' + enc(im[1]);
    if (/^O:[0-9a-f]\/[0-9a-f]{2}$/.test(p)) return 'https://upload.wikimedia.org/wikipedia/commons/' + p.slice(2) + '/' + enc(im[1]);
    return p;
  }
  /* Kurzform eines Internet-Rezepts für Karten, Filter und Suche */
  function lite(e, i) {
    var d = webDevs(e[9] || 'h');
    return { id: e[0], n: e[1], c: e[2], k: e[3], v: e[4], min: Math.abs(e[5]), te: e[5] < 0, lang: e[6], chunk: e[7], im: e[10] ? [imgPath(e[10]), '', '', e[10][1], e[10][2] || ''] : null,
      price: e[12] || null, web: true, nr: i, devs: [d[0]], needs: d.slice(1), q: e[13] || 0, nf: worte(e[1]), kf: worte(((CATS[e[2]] || {}).n || '') + ' ' + e[3] + ' ' + (e[11] || '')) };
  }
  function alle() { if (!_lite) _lite = own().concat((window.KA_WEB_INDEX || []).map(lite)); return _lite; }
  function kurz(id) { own(); if (_by[id]) return _by[id]; var e = WEB.idx[id]; return e ? lite(e, -1) : null; }

  /* ---------- vollständiges Internet-Rezept ---------- */
  function webRecipe(id) {
    if (WEB.rec[id]) return WEB.rec[id];
    var x = WEB.raw[id], e = WEB.idx[id]; if (!x || !e) return null;
    var devs = webDevs(e[9] || 'h'), ph = '', steps = [];
    x.s.forEach(function (t) {
      if (t[0] === '#') { ph = t.slice(1); return; }
      var s = SCH.auto(t, devs[0], x.l === 'de' || x.mt ? 'de' : 'en'); s.push(ph); steps.push(s);
    });
    var r = { id: id, n: x.n, on: x.on || '', c: x.c, k: x.k || '', p: x.p || 4, pe: x.pe || 0, y: x.y || 0, d: x.d || 2, v: x.v || 0, desc: x.desc || '', ing: x.g, tips: x.x || [], mt: x.mt, lang: x.l, web: true,
      price: e[12] || null, im: x.im || null, srcUrl: x.u, needs: devs.slice(1), te: x.te, min: x.t || 0, devs: [devs[0]], m: {}, q: e[13] || 0, nf: worte(x.n), kf: worte((CATS[x.c] || {}).n + ' ' + (x.k || '')), zf: worte(x.g.join(' ')), _n: true };
    r.m[devs[0]] = { t: x.t || 0, s: steps };
    WEB.rec[id] = r;
    return r;
  }
  function byId(id) { own(); return _by[id] || (id.indexOf('wb-') === 0 ? webRecipe(id) : null); }
  /* Rezept samt Text laden; null, wenn es die ID nicht gibt */
  function laden(id) {
    var r = byId(id); if (r || id.indexOf('wb-') !== 0) return Promise.resolve(r);
    return loadIndex().then(function () { return WEB.idx[id] ? loadChunk(WEB.idx[id][7]).then(function () {
      var x = webRecipe(id); if (!x && KA.veraltet) KA.veraltet();                 // Verzeichnis und Paket aus verschiedenen Fassungen
      return x;
    }) : null; });
  }

  /* ---------- Fotos: [Vorschaupfad, Fotograf, Lizenz, Datei, Quelle] ----------
     Quelle: r Foto aus dem Rezept, w/c/d Beispielfoto (Wikimedia), a ähnliches Gericht, o Openverse, m TheMealDB, u eigenes Foto */
  var THUMB = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/';
  function photoUrl(im, w) {
    if (!im || !im[0]) return '';
    if (/^idb:/.test(im[0])) return (KA.fotos || {})[im[0].slice(4)] || '';        // eigenes Foto aus js/meine.js
    if (/^(?:data|blob):/.test(im[0])) return im[0];
    if (im[4] === 'o') return /staticflickr\.com/.test(im[0]) && w <= 640 ? im[0].replace(/_[bc]\.jpg$/, w <= 330 ? '_n.jpg' : '_z.jpg') : im[0];
    if (im[4] === 'm') return im[0] + (w <= 330 && !/\/preview$/.test(im[0]) ? '/preview' : '');
    if (/^https?:/.test(im[0]) && im[0].indexOf('/thumb/') < 0 && im[3]) return 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(String(im[3]).replace(/ /g, '_')) + '?width=' + (w || 960);
    var u = /^https?:/.test(im[0]) ? im[0] : THUMB + im[0];
    return w && w !== 960 ? u.replace(/\/960px-/, '/' + w + 'px-') : u;
  }
  function photoLabel(im) { return im[4] === 'u' ? 'Eigenes Foto' : im[4] === 'm' ? 'Foto von TheMealDB' : im[4] === 'a' ? 'Ähnliches Gericht' : /^[wcod]$/.test(im[4] || '') ? 'Beispielfoto' : 'Foto aus dem Rezept'; }
  function photoCredit(im) {
    if (!im) return '';
    var esc = KA.esc;
    if (im[4] === 'u') return 'Eigenes Foto, nur auf diesem Gerät gespeichert.';
    if (im[4] === 'm') return 'Foto: TheMealDB (themealdb.com)';
    var lead = im[4] === 'a' ? 'Das Bild zeigt ein ähnliches Gericht. ' : /^[wcod]$/.test(im[4] || '') ? 'Beispielfoto des Gerichts, nicht genau diese Zubereitung. ' : '';
    if (im[4] === 'o') return lead + 'Foto: ' + esc(im[1] || 'unbekannt') + ', ' + esc(im[2]) + ', <a href="' + esc(im[3]) + '" target="_blank" rel="noopener">Quelle</a> (gefunden über Openverse)';
    return lead + 'Foto: ' + esc(im[1]) + ', <a href="https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(String(im[3]).replace(/ /g, '_')) + '" target="_blank" rel="noopener">' + esc(im[2]) + '</a>, Wikimedia Commons';
  }

  /* ---------- Länder ---------- */
  var TEILE = { England: 'Großbritannien', Schottland: 'Großbritannien', Wales: 'Großbritannien', Berlin: 'Deutschland', Bayern: 'Deutschland', Allgäu: 'Deutschland', Schwarzwald: 'Deutschland', Elsass: 'Frankreich', Wien: 'Österreich', Hawaii: 'USA', Taiwan: 'China', Südostasien: 'Asien', Levante: 'Nahost', 'Asiatisch inspiriert': 'Asien' };
  var KEIN_LAND = /^(International|Fusion|Modern europäisch|Wildküche)?$/;
  /* „Fusion Türkei, Deutschland & Italien“ → [Türkei, Deutschland, Italien] */
  function laender(k) {
    if (!k) return [];
    return String(k).replace(/^Fusion\s*/, '').replace(/\s*\([^)]*\)/g, '').split(/\s*(?:,|&| und )\s*/).map(function (x) { return TEILE[x] || x; }).filter(function (x, i, a) { return !KEIN_LAND.test(x) && a.indexOf(x) === i; });
  }
  function landListe() {
    var n = {}; alle().forEach(function (r) { laender(r.k).forEach(function (k) { n[k] = (n[k] || 0) + 1; }); });
    return Object.keys(n).map(function (k) { return [k, n[k]]; }).sort(function (a, b) { return b[1] - a[1] || a[0].localeCompare(b[0], 'de'); });
  }

  /* ---------- Suche ---------- */
  /* Wörter mit gleicher Bedeutung, auch österreichische, schweizerische und englische (die englischen Originalnamen werden mitgesucht) */
  var GLEICH = ['hahnchen huhn huhner hendl poulet chicken', 'geflugel hahnchen huhn pute ente gans', 'mohre karotte ruebli rubli carrot', 'frikadelle bulette fleischpflanzerl fleischkuchle hacksteak', 'brotchen semmel weckle schrippe bun', 'pfannkuchen eierkuchen palatschinken crepe pancake',
    'kartoffelpuffer reibekuchen reiberdatschi latke', 'platzchen keks cookie', 'keks platzchen cookie', 'hackfleisch gehacktes faschiertes rinderhack', 'sahne rahm obers', 'quark topfen', 'tomate paradeiser', 'aubergine melanzani', 'blumenkohl karfiol', 'champignon pilz schwammerl', 'pilz champignon schwammerl pfifferling steinpilz mushroom',
    'garnele shrimp krabbe scampi gamba', 'krabbe garnele shrimp crab', 'feldsalat vogerlsalat rapunzel', 'rotkohl blaukraut rotkraut', 'sauerkraut kraut', 'klosse knodel', 'knodel klosse', 'aprikose marille', 'pflaume zwetschge zwetschke', 'zwetschge pflaume zwetschke', 'johannisbeere ribisel', 'lauch porree', 'nudel pasta spaghetti penne tagliatelle noodle', 'pasta nudel spaghetti penne tagliatelle lasagne',
    'eintopf stew', 'auflauf gratin casserole', 'gratin auflauf', 'rindfleisch rind beef', 'rind rindfleisch beef', 'schweinefleisch schwein pork', 'schwein schweinefleisch pork', 'lamm lammfleisch hammel', 'sosse sauce dip', 'sauce sosse dip', 'nachtisch dessert', 'nachspeise dessert', 'nachtisch dessert', 'getrank drink getranke', 'suppe soup eintopf',
    'eis eiscreme vanilleeis speiseeis sorbet parfait semifreddo gelato', 'torte kuchen', 'kuchen torte', 'waffel waffeln', 'schnitzel cotoletta', 'burger hamburger cheeseburger', 'pommes fritten', 'kartoffelbrei kartoffelpuree stampfkartoffel', 'kartoffelpuree kartoffelbrei', 'mais maiskolben corn', 'grillen gegrillt bbq grill', 'brot bread fladenbrot', 'toast sandwich', 'smoothie shake', 'chili chilli', 'curry currys', 'marmelade konfiture', 'konfiture marmelade', 'joghurt jogurt', 'jogurt joghurt', 'weihnachten platzchen lebkuchen stollen weihnacht christmas vanillekipferl', 'ostern osterlamm osterzopf ostern easter', 'fingerfood happchen snack', 'meeresfruchte garnele muschel tintenfisch hummer', 'linse linsen dal lentil', 'kichererbse kichererbsen hummus falafel', 'kohl kraut wirsing weisskohl', 'blatterteig strudel', 'pizza calzone flammkuchen'];
  /* regionale Namen für dasselbe: gelten in beide Richtungen */
  var REGION = ['mohre karotte', 'frikadelle bulette', 'brotchen semmel', 'kartoffel erdapfel', 'tomate paradeiser', 'quark topfen', 'sahne rahm', 'sahne obers', 'lauch porree', 'garnele shrimp', 'hahnchen poulet', 'hahnchen huhn', 'hahnchen hendl', 'aprikose marille', 'blumenkohl karfiol', 'pfannkuchen palatschinken', 'pfannkuchen pancake', 'rotkohl blaukraut', 'hackfleisch faschiertes', 'hackfleisch gehacktes', 'hackfleisch hack', 'feldsalat vogerlsalat', 'pilz schwammerl', 'platzchen keks', 'kekse platzchen', 'meerrettich kren', 'bohne fisole', 'pfifferling eierschwammerl', 'mais kukuruz', 'grapefruit pampelmuse', 'granola knuspermusli', 'spiess schaschlik', 'schmand sauerrahm', 'rucola rauke', 'aubergine melanzane'];
  var SYN = {}, syn = function (a, L) { SYN[a] = (SYN[a] || []).concat(L.filter(function (x) { return x !== a && (SYN[a] || []).indexOf(x) < 0; })); };
  GLEICH.forEach(function (z) { var w = z.split(' '); syn(w[0], w.slice(1)); });
  REGION.forEach(function (z) { var w = z.split(' '); syn(w[0], [w[1]]); syn(w[1], [w[0]]); });
  /* Geräte im Suchtext wirken wie der Filter */
  var GERAET = [[/^(thermomix|tm5|tm6|tm7)$/, 'tm'], [/^(airfryer|heissluftfritteuse|heissluftfriteuse|fritteuse)$/, 'airfryer'], [/^(mikrowelle)$/, 'mikro'], [/^(dampfkochtopf|schnellkochtopf|schnelltopf|druckkochtopf)$/, 'dkt'], [/^(slowcooker|crockpot|schongarer)$/, 'slow'], [/^(backofen|ofen)$/, 'ofen'], [/^(sousvide)$/, 'sousvide']];
  /* Wörter, die nur zufällig enthalten, was gesucht wird: „Lauch“ steckt in „Knoblauch“ */
  var NICHT = { milch: /(?:kokos|kokosnuss|mandel|hafer|soja|reis|nuss)milch\w*/g, butter: /(?:erdnuss|mandel|kakao|nuss|cashew)butter\w*|butternu\w*|butternut\w*/g, lauch: /(?:knob|schnitt)lauch\w*/g, wein: /schwein\w*|weinstein\w*/g, erbs: /kichererbs\w*/g, erbse: /kichererbs\w*/g, reis: /\w*preis\w*|kreis\w*|speisereise/g, ente: /\w*(?:stud|mom|dokum|friis|friesen)ent\w*|ostfriesentee|patente/g, enten: /studenten\w*/g, banan: /kochbanan\w*/g, banane: /kochbanan\w*/g, nuss: /muskatnuss\w*/g, mais: /mais(?:mehl|starke|ol|keimol|sirup)\w*/g, apfel: /granatapfel\w*|erdapfel\w*/g, tomat: /tomatenmark\w*|tomatenketchup\w*/g, tomate: /tomatenmark\w*|tomatenketchup\w*/g, paprika: /paprikapulver\w*/g, rind: /rinderbruhe\w*|rinderfond\w*|rinde\b|tamarind\w*/g, huhn: /huhnerbruhe\w*|huhnerfond\w*/g, hahnch: /hahnchenbruhe\w*/g, hahnchen: /hahnchenbruhe\w*/g, butter: /erdnussbutter\w*|mandelbutter\w*|buttermilch\w*/g, milch: /kokosmilch\w*|buttermilch\w*|mandelmilch\w*/g, kohl: /kohlrabi\w*|kohlensaure\w*/g, gans: /organs\w*/g, rum: /rumpsteak\w*|rumple\w*/g, eier: /eierlikor\w*|meier\w*/g, brot: /brotkrumel\w*|brotgewurz\w*/g, zwiebel: /zwiebelpulver\w*|fruhlingszwiebel\w*/g, birn: /birnbaum\w*/g, lamm: /flamm\w*/g, pute: /computer/g, hack: /schacker/g };
  function rein(s, g) { var n = NICHT[g]; return n ? s.replace(n, ' ') : s; }
  /* „ohne Ei“ schließt auch Eigelb aus, „ohne Schweinefleisch“ auch Speck */
  var AUS = {}; [['ei eier', 'ei eier eigelb eiweiss'], ['milchprodukte laktose', 'milch buttermilch sahne schlagsahne butter kase frischkase quark joghurt schmand creme parmesan mozzarella mascarpone ricotta feta cheddar gouda'], ['nuss nusse', 'nuss haselnuss walnuss erdnuss pekannuss mandel cashew pistazie'],
    ['alkohol', 'wein rotwein weisswein bier rum likor cognac weinbrand brandy sherry wodka whisky bourbon sekt champagner kirschwasser amaretto marsala madeira portwein tequila gin'], ['schwein schweinefleisch', 'schwein speck schinken bacon pancetta guanciale kassler salami chorizo bratwurst mett'], ['zwiebel zwiebeln', 'zwiebel schalotte'],
    ['fisch', 'fisch lachs thunfisch sardelle kabeljau forelle hering makrele seelachs garnele']].forEach(function (z) { z[0].split(' ').forEach(function (w) { AUS[w] = z[1].split(' '); }); });
  var ADJ = { italienisch: 'italien', turkisch: 'turkei', griechisch: 'griechenland', spanisch: 'spanien', franzosisch: 'frankreich', indisch: 'indien', chinesisch: 'china', japanisch: 'japan', thailandisch: 'thailand', thai: 'thailand', mexikanisch: 'mexiko', amerikanisch: 'usa', osterreichisch: 'osterreich', schweizerisch: 'schweiz', schweizer: 'schweiz', schwedisch: 'schweden', polnisch: 'polen', russisch: 'russland', ungarisch: 'ungarn', koreanisch: 'korea', vietnamesisch: 'vietnam', libanesisch: 'libanon', marokkanisch: 'marokko', deutsch: 'deutschland', englisch: 'grossbritannien', britisch: 'grossbritannien', irisch: 'irland', afrikanisch: 'afrika', nigerianisch: 'nigeria', athiopisch: 'athiopien', agyptisch: 'agypten', portugiesisch: 'portugal', brasilianisch: 'brasilien', argentinisch: 'argentinien', peruanisch: 'peru', indonesisch: 'indonesien', asiatisch: 'asien', orientalisch: 'nahost', karibisch: 'karibik', persisch: 'iran', ukrainisch: 'ukraine', bayerisch: 'bayern', kanadisch: 'kanada', danisch: 'danemark', tschechisch: 'tschechien' };
  var FUELL = /^(mit|und|fur|was|aus|im|in|der|die|das|den|dem|ein|eine|einen|rezepte?|gerichte?|kochen|backen|machen|von|zum|zur|am|auf|etwas|mal|oder|leckere?s?|einfache?s?)$/;
  function grund(w) { if (w.length < 5) return w; var g = w.replace(/(?:en|n|er|e|s)$/, ''); return g.length < 4 ? w : g; }
  function adj(w) { return ADJ[w] || ADJ[w.replace(/(?:e[rsn]?)$/, '')] || null; }
  /* „schnelle indische Suppe ohne Sahne“ → Suchwörter, Ausschlüsse und Filter */
  function zerlegen(q) {
    var o = { w: [], ohne: [], roh: fold(q).replace(/[^a-z0-9]+/g, ' ').trim() }, nein = false;
    o.roh.split(' ').forEach(function (w) {
      if (!w) return;
      if (w === 'ohne' || w === 'kein' || w === 'keine') { nein = true; return; }
      if (w === 'mit') { nein = false; return; }
      if (FUELL.test(w)) return;
      if (nein) { if (/^(fleisch|fleische)$/.test(w)) o.veg = 1; else if (w.length > 1) o.ohne = o.ohne.concat(AUS[w] || w); return; }
      if (/^vegan/.test(w)) { o.vegan = 1; return; }
      if (/^(vegetarisch|veggie)/.test(w)) { o.veg = 1; return; }
      if (/^(schnell|schnelle[srn]?|blitz)$/.test(w)) { o.schnell = 1; return; }
      if (/^(gunstig|gunstige[srn]?|billig|billige[srn]?|preiswert)/.test(w)) { o.guenstig = 1; return; }
      var g = GERAET.filter(function (x) { return x[0].test(w); })[0]; if (g) { o.dev = g[1]; return; }
      var a = adj(w); o.w.push(a ? [w, a] : [w].concat(SYN[w] || SYN[grund(w)] || SYN[w.replace(/n$/, '')] || []));
    });
    return o;
  }
  function wortIn(s, w) {                       // Güte eines Treffers im Text: ganzes Wort, Wortanfang oder -ende, mittendrin
    var g = grund(w); s = rein(s, g);
    if (s.indexOf(' ' + w + ' ') >= 0) return 6;
    if (w.length <= 3) return s.indexOf(' ' + w) >= 0 && w.length === 3 ? 3 : 0;
    if (s.indexOf(' ' + g) >= 0) return 5;
    var i = s.indexOf(g); if (i < 0) return 0;
    var r = s.slice(i + g.length, i + g.length + 3);
    return /^(?:n|e|en|er|s)? /.test(r) ? 5 : g.length > 3 ? 3 : 0;
  }
  /* Zutatenverzeichnis der Internet-Rezepte: Wörter und je Rezept die Nummern seiner Zutaten */
  var Z = null;
  function loadZutaten() {
    return Promise.all([loadIndex(), script('data/web/suche.js')]).then(function () {
      if (Z) return;
      var D = window.KA_SUCHE, W = D.w.split(' '), k = [], a = [];
      D.r.split(' ').forEach(function (s) {
        var t = s.split('!'), num = function (x) { return x ? x.split('.').map(function (y) { return parseInt(y, 36); }) : []; };
        k.push(num(t[0])); a.push(num(t[1]));
      });
      Z = { w: W, k: k, a: a }; window.KA_SUCHE = null;
    });
  }
  /* Nummern aller Zutatenwörter, die zu einem Suchwort passen */
  function zutatNr(w) {
    var m = {}, g = grund(w);
    Z.w.forEach(function (x, i) { if (x === w || x === g || (w.length > 3 && x.indexOf(g) >= 0 && rein(x, g).indexOf(g) >= 0)) m[i] = 1; });
    return m;
  }
  function hatNr(r, m) { return r.nr >= 0 && (Z.k[r.nr] || []).some(function (n) { return m[n]; }) || r.nr >= 0 && (Z.a[r.nr] || []).some(function (n) { return m[n]; }); }

  function meins(r) { return r.devs.some(function (d) { return d === 'kalt' || S.devices.indexOf(d) >= 0; }); }
  var mitte = function (p) { return (p[0] + p[1]) * 2; };          // mittlerer Preis für 4 Personen
  function passt(r, f) {
    if (f.cat && r.c !== f.cat) return false;
    if (f.dev && r.devs.indexOf(f.dev) < 0 && (r.needs || []).indexOf(f.dev) < 0) return false;
    if (f.diet === 'veg' && !(r.v === 1 || r.v === 2)) return false;
    if (f.diet === 'vegan' && r.v !== 2) return false;
    if (f.time && (!r.min || r.min > f.time)) return false;
    if (f.price && (!r.price || mitte(r.price) > f.price)) return false;
    if (f.land && laender(r.k).indexOf(f.land) < 0) return false;
    if (f.src === 'atlas' && r.web) return false;
    if (f.src === 'web' && !r.web) return false;
    if (f.foto && !r.im) return false;
    if (S.onlyMine && !f.dev && !f.alle && !meins(r)) return false;
    return true;
  }
  /* sortierte Trefferliste zu Filter und Suchtext */
  function finden(f) {
    var q = zerlegen(f.q), F = Object.assign({}, f), seed = KA.heute(), alt = [], nein = [];
    if (q.veg && !F.diet) F.diet = 'veg'; if (q.vegan) F.diet = 'vegan'; if (q.schnell && !F.time) F.time = 30; if (q.guenstig && !F.price) F.price = 8; if (q.dev && !F.dev) F.dev = q.dev;
    if (Z) { alt = q.w.map(function (g) { return g.map(zutatNr); }); nein = q.ohne.map(zutatNr); }
    var out = [];
    alle().forEach(function (r) {
      if (!passt(r, F)) return;
      var p = 0, i, j, b, x, y;
      for (i = 0; i < q.ohne.length; i++) { if (r.zf ? wortIn(r.zf, q.ohne[i]) : (Z && hatNr(r, nein[i])) || wortIn(r.nf, q.ohne[i])) return; }
      for (i = 0; i < q.w.length; i++) {
        b = 0;
        for (j = 0; j < q.w[i].length; j++) {
          x = wortIn(r.nf, q.w[i][j]) * 2; y = wortIn(r.kf, q.w[i][j]); if (!x) x = y; else if (y > 4) x += 1.5;
          if (!x) x = r.zf ? wortIn(r.zf, q.w[i][j]) * .4 : Z && hatNr(r, alt[i][j]) ? 2 : 0;
          if (j) x *= .8;
          if (x > b) b = x;
        }
        if (!b) return;
        p += b;
      }
      if (q.w.length > 1 && r.nf.indexOf(' ' + q.roh) >= 0) p += 6;
      out.push([p, r]);
    });
    var emp = function (r) { return r.q + (r.im ? 2.5 : 0) + (r.web && r.lang === 'de' ? .5 : 0) + KA.rnd(r.id, seed) * 7; };
    var name = function (a, b) { return a[1].n.localeCompare(b[1].n, 'de'); };
    if (f.sort === 'name') out.sort(name);
    else if (f.sort === 'time') out.sort(function (a, b) { return (a[1].min || 9999) - (b[1].min || 9999) || b[1].q - a[1].q; });
    else if (f.sort === 'price') out.sort(function (a, b) { return (a[1].price ? mitte(a[1].price) : 999) - (b[1].price ? mitte(b[1].price) : 999) || b[1].q - a[1].q; });
    else { out.forEach(function (x) { x[2] = q.w.length ? x[0] + (x[1].q + (x[1].im ? 2 : 0)) * .3 : emp(x[1]); }); out.sort(function (a, b) { return b[2] - a[2]; }); }
    return out.map(function (x) { return x[1]; });
  }
  /* nächstliegendes Wort aus Rezeptnamen, wenn nichts gefunden wurde */
  function meintest(q) {
    var w = zerlegen(q), falsch = null, best = null; if (!w.w.length) return null;
    var W = {}; alle().forEach(function (r) { r.nf.split(' ').forEach(function (x) { if (x.length > 3) W[x] = (W[x] || 0) + 1; }); });
    if (Z) Z.w.forEach(function (x) { if (x.length > 3) W[x] = (W[x] || 0) + 1; });
    var L = Object.keys(W);
    falsch = w.w.map(function (g) { return g[0]; }).filter(function (x) { return x.length > 3 && (W[x] || 0) < 3 && !L.some(function (y) { return y !== x && y.indexOf(grund(x)) >= 0; }); })[0];
    if (!falsch) return null;
    var max = falsch.length > 7 ? 3 : falsch.length > 4 ? 2 : 1;
    L.forEach(function (x) { if (x === falsch || W[x] < 5 * (W[falsch] || 0) || Math.abs(x.length - falsch.length) > max) return; var d = abstand(falsch, x, max); if (d <= max && (!best || d < best[1] || (d === best[1] && W[x] > W[best[0]]))) best = [x, d]; });
    if (!best) return null;
    var schoen = best[0]; alle().some(function (r) { if (r.nf.indexOf(' ' + best[0] + ' ') < 0) return false; r.n.split(/[^A-Za-zÀ-ÿß]+/).some(function (x) { if (fold(x) === best[0]) { schoen = x; return true; } return false; }); return true; });
    return { statt: falsch, wort: schoen };
  }
  function abstand(a, b, max) {
    var v = [], i, j, w, m; for (j = 0; j <= b.length; j++) v[j] = j;
    for (i = 1; i <= a.length; i++) { w = [i]; m = i; for (j = 1; j <= b.length; j++) { w[j] = Math.min(v[j] + 1, w[j - 1] + 1, v[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (w[j] < m) m = w[j]; } if (m > max) return m; v = w; }
    return v[b.length];
  }

  /* ---------- Vorschläge ---------- */
  /* [Monat, was typisch ist, was auch passt]; „_“ heißt: nur am Wortanfang („_lauch“ soll nicht „Knoblauch“ treffen) */
  var SAISON = [
    ['Januar', 'grunkohl wirsing rosenkohl linsensuppe erbsensuppe gulasch rouladen kohlroulade kartoffelsuppe', 'eintopf linsen auflauf orange maronen'], ['Februar', 'krapfen berliner donut wirsing rosenkohl sauerkraut kartoffelsuppe', 'eintopf auflauf pastinake _lauch gulasch'], ['März', 'barlauch osterzopf hefezopf spinat radieschen', '_lauch _lamm krauter quiche'],
    ['April', 'spargel barlauch osterzopf hefezopf rhabarber karottenkuchen mohrenkuchen', '_lamm spinat krauter radieschen'], ['Mai', 'spargel rhabarber erdbeer holunder matjes', 'krauter spinat _lamm'], ['Juni', 'erdbeer spargel kirsch johannisbeer holunder', 'gegrillt vom_grill sorbet limonade'],
    ['Juli', 'himbeer johannisbeer gazpacho limonade eiscreme sorbet blaubeer heidelbeer eistee', 'zucchini tomatensalat gegrillt vom_grill'], ['August', 'zwetschge pflaume brombeer pfirsich gazpacho ratatouille maiskolben', 'zucchini aubergine gegrillt vom_grill tomatensalat'], ['September', 'kurbis zwetschge pflaume pfifferling zwiebelkuchen', 'apfel birne _pilz'],
    ['Oktober', 'kurbis pfifferling pilzrisotto maronen kohlroulade apfelstrudel apfelkuchen', 'apfel birne walnuss _pilz gulasch'], ['November', '_gans _ganse kurbis rotkohl grunkohl lebkuchen', 'apfel eintopf _ente rosenkohl gulasch'], ['Dezember', 'platzchen lebkuchen stollen gluhwein vanillekipferl bratapfel spekulatius makronen marzipan zimtstern christmas weihnacht _gans _ganse rotkohl', 'zimt knodel klosse _ente punsch ente_ rouladen']];
  function saison(monat) {
    var s = SAISON[monat == null ? new Date().getMonth() : monat], teile = s.slice(1).map(function (x) { return x.split(' ').map(function (w) { return w.replace(/_/g, ' '); }); });
    var hat = function (r, W) { return W.some(function (w) { return r.nf.indexOf(w) >= 0; }); };
    return { name: s[0], passt: function (r) { return /ernte|gurken|frei /.test(r.nf) ? 0 : hat(r, teile[0]) ? 2 : hat(r, teile[1]) ? 1 : 0; } };
  }
  /* Rezept des Tages: eigenes Rezept mit passendem Foto, Saison bevorzugt, jeden Tag ein anderes */
  function tagesrezept() {
    var A = own().filter(function (r) { return !r.own && r.im && r.im[4] !== 'a' && !/^(saucen|getraenke|beilagen)$/.test(r.c); }), sa = saison(), seed = KA.heute(), s = A.filter(function (r) { return sa.passt(r) > 1; });
    var pool = s.length > 3 && KA.rnd('saison', seed) < .5 ? s : A;
    return KA.mische(pool, seed)[0];
  }
  /* Wortstämme, an denen verwandte Gerichte zu erkennen sind („Entenbrust“ und „Ente süßsauer“). Kurze müssen am Wortanfang oder -ende stehen. */
  var STAMM = ('ente enten gans pute hahnchen huhn huhner rind kalb schwein lamm hirsch hack speck schinken wurst schnitzel braten steak gulasch rouladen burger frikadelle bulette kotelett spareribs lachs forelle zander barsch kabeljau dorsch thunfisch hering matjes garnele shrimp muschel calamari tintenfisch hummer fisch ' +
    'kartoffel pommes gnocchi knodel klosse spatzle nudel spaghetti pasta penne tagliatelle lasagne ravioli tortellini ramen reis risotto paella polenta couscous bulgur quinoa kurbis spinat tomate paprika zucchini aubergine pilz champignon spargel brokkoli blumenkohl rosenkohl grunkohl rotkohl sauerkraut wirsing kohl lauch zwiebel mohre karotte sellerie pastinake rote mais avocado gurke linse bohne erbse kichererbse tofu falafel hummus ' +
    'kase feta mozzarella camembert ricotta quark joghurt eier omelett ruhrei pfannkuchen crepe waffel muesli musli porridge toast sandwich brot brotchen baguette focaccia fladenbrot pizza flammkuchen quiche tarte strudel auflauf gratin eintopf suppe bruhe chili curry salat pesto sosse sauce dip chutney ketchup mayonnaise relish salsa ' +
    'apfel birne kirsch erdbeer himbeer blaubeer heidelbeer brombeer johannisbeer pflaume zwetschge aprikose pfirsich mango banane ananas orange zitrone limette rhabarber kokos schoko kakao nougat karamell vanille zimt mandel nuss walnuss haselnuss erdnuss marzipan mohn kaffee matcha kuchen torte muffin cupcake brownie cookie platzchen keks lebkuchen stollen krapfen donut hefe biskuit kasekuchen tiramisu mousse pudding creme eis sorbet parfait souffle panna pralin fudge ' +
    'taco burrito enchilada quesadilla empanada samosa sushi dumpling gyoza bao kimchi satay teriyaki dal naan tikka masala moussaka gyros doner kebab borschtsch pierogi goulash bolognese carbonara limonade smoothie punsch gluhwein tee cocktail').split(' ');
  var ANDERS = [[/pancake/g, 'pfannkuchen'], [/chicken|huhner|huhn/g, 'hahnchen'], [/beef/g, 'rind'], [/pork/g, 'schwein'], [/sauce/g, 'sosse'], [/cookie|platzchen/g, 'keks'], [/shrimp/g, 'garnele'], [/karotte/g, 'mohre'], [/spaghetti|penne|tagliatelle/g, 'nudel pasta $&']];
  function sf(r) { if (!r.sf) { r.sf = r.nf; ANDERS.forEach(function (a) { r.sf = r.sf.replace(a[0], a[1]); }); } return r.sf; }
  function staemme(r) { return STAMM.filter(function (w) { return stammIn(sf(r), w); }); }
  function stammIn(nf, w) { var i = nf.indexOf(w); if (i < 0) return false; if (w.length > 5) return true; return nf.indexOf(' ' + w) >= 0 || nf.indexOf(w + ' ') >= 0 || (w.length === 5 && nf.indexOf(w + 'n ') >= 0); }
  function aehnlich(r, n) {
    var W = staemme(r), L = laender(r.k), out = [], erst = {}, art = /^(kreation|sterne)$/.test(r.c) ? .5 : 2;
    W.forEach(function (w) { erst[w] = sf(r).indexOf(w); });
    alle().forEach(function (x) {
      if (x.id === r.id) return;
      var p = 0; W.forEach(function (w) { if (stammIn(sf(x), w)) p += erst[w] < 14 ? 4 : 2; });       // was vorn im Namen steht, zählt mehr
      if (!p && x.c !== r.c) return;
      if (x.c === r.c) p += art; if (L.length && laender(x.k).some(function (k) { return L.indexOf(k) >= 0; })) p += 1.5;
      if (r.v === 2 && x.v !== 2) p -= 1.5; else if (r.v === 1 && x.v !== 1 && x.v !== 2) p -= 1.5;
      if (!meins(x)) p -= 2;
      out.push([p + (x.im ? 1 : 0) + x.q * .12 + KA.rnd(x.id + r.id, 1) * .6, x]);
    });
    return out.sort(function (a, b) { return b[0] - a[0]; }).slice(0, n).map(function (x) { return x[1]; });
  }

  /* ---------- Resteküche ---------- */
  var VORRAT = /^(salz|meersalz|pfeffer|pfefferkorn|zucker|wasser|ol|olivenol|sonnenblumenol|pflanzenol|rapsol|bratol|mehl|weizenmehl|essig|butter|knoblauch|knoblauchzehe|zwiebel|eiswurfel|brühe|bruhe|gemusebruhe|huhnerbruhe|paprikapulver|speisestarke|backpulver|vanillezucker|natron|senf)$/;
  function kopf(line) { var W = fold(window.MENGE.posten(line).name).split(/[^a-z0-9]+/).filter(Boolean); return W[W.length - 1] || ''; }
  /* Rezepte, die zu vorhandenen Zutaten passen: [{ r, da: Anzahl, fehlt: Anzahl }] */
  function reste(liste, f) {
    var W = liste.map(function (x) { var w = fold(x).trim(); return [w].concat(SYN[w] || SYN[grund(w)] || []); }), nr = Z ? W.map(function (g) { return g.reduce(function (m, w) { return Object.assign(m, zutatNr(w)); }, {}); }) : null, out = [];
    var hat = function (z, g) { return g.some(function (w) { return wortIn(' ' + z + ' ', w); }); };
    alle().forEach(function (r) {
      if (!passt(r, f || {})) return;
      var da = {}, fehlt = 0, n = 0;
      if (r.zf) (r.ing || []).forEach(function (l) { if (l[0] === '#') return; var k = kopf(l), ok = false; n++; W.forEach(function (g, i) { if (hat(fold(l).replace(/[^a-z0-9]+/g, ' '), g)) { da[i] = 1; ok = true; } }); if (!ok && !VORRAT.test(k)) fehlt++; });
      else if (nr && r.nr >= 0) { var K = Z.k[r.nr] || []; n = K.length; K.forEach(function (x) { var ok = false; nr.forEach(function (m, i) { if (m[x]) { da[i] = 1; ok = true; } }); if (!ok && !VORRAT.test(Z.w[x])) fehlt++; }); (Z.a[r.nr] || []).forEach(function (x) { nr.forEach(function (m, i) { if (m[x]) da[i] = 1; }); }); }
      var h = Object.keys(da).length; if (!h || n < 2) return;
      out.push({ r: r, da: h, fehlt: fehlt, p: h * 4.5 - fehlt * 1.1 + r.q * .12 + (r.im ? .8 : 0) - (/^(saucen|getraenke)$/.test(r.c) ? 2 : 0) });
    });
    return out.sort(function (a, b) { return b.p - a.p; });
  }

  window.DATEN = { own: own, reset: reset, alle: alle, kurz: kurz, byId: byId, laden: laden, loadIndex: loadIndex, whenIndex: whenIndex, loadChunk: loadChunk, loadZutaten: loadZutaten, script: script, WEB: WEB, zutatenDa: function () { return !!Z; },
    photoUrl: photoUrl, photoLabel: photoLabel, photoCredit: photoCredit, laender: laender, landListe: landListe, finden: finden, zerlegen: zerlegen, meintest: meintest, meins: meins, passt: passt, mitte: mitte,
    saison: saison, tagesrezept: tagesrezept, aehnlich: aehnlich, reste: reste, fold: fold, norm: norm };
})();
