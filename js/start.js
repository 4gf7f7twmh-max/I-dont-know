/* Kochatlas – Startseite und Entdecken */
(function () {
  'use strict';
  var KA = window.KA, S = KA.S, D = window.DATEN, I = KA.I, esc = KA.esc, $ = KA.$, $$ = KA.$$, CATS = window.CATS, DEV = window.DEVICES;

  /* ================= Start ================= */
  var suchfeld = function (id, wert) {
    return '<form class="suche" data-form="suche" role="search">' + I('search') + '<input id="' + id + '" type="search" value="' + esc(wert || '') + '" placeholder="Gericht, Zutat oder Land" autocomplete="off" autocorrect="off" enterkeyhint="search" aria-label="Rezepte suchen"></form>';
  };
  /* Schnellwahl: [Beschriftung, Symbol, Filter] */
  var WAHL = [['30 Min', 'clock', { time: 30 }], ['Günstig', 'euro', { price: 8 }], ['Vegetarisch', 'c_leaf', { diet: 'veg' }], ['Airfryer', 'd_airfryer', { dev: 'airfryer' }], ['Backen', 'c_cake', { cat: 'kuchen' }]];
  KA.act.wahl = function (el) { neuerFilter(WAHL[+el.dataset.i][2]); };

  function reihenStart() {
    var seed = KA.heute(), sa = D.saison(), haupt = function (r) { return !/^(saucen|getraenke)$/.test(r.c); };
    var eigen = function (f) { return KA.mische(D.own().filter(function (r) { return r.im && f(r); }), seed); };
    return [
      { k: 'schnell', t: 'In 30 Minuten fertig', f: { time: 30 }, l: function () { return eigen(function (r) { return r.min && r.min <= 30 && haupt(r) && D.meins(r); }); } },
      { k: 'saison', t: 'Passt zum ' + sa.name, q: 1, l: function () { return KA.mische(D.alle().filter(function (r) { return r.im && sa.passt(r) && r.q >= 6 && D.meins(r); }), seed).sort(function (a, b) { return sa.passt(b) - sa.passt(a) || (b.q > 9) - (a.q > 9); }); } },
      { k: 'kategorien' },
      { k: 'guenstig', t: 'Für vier unter 8 €', f: { price: 8 }, l: function () { return KA.mische(D.alle().filter(function (r) { return r.im && r.price && D.mitte(r.price) <= 8 && r.q >= 8 && /^(pasta|suppen|fleisch|veggie|fisch)$/.test(r.c) && D.meins(r); }), seed); } },
      { k: 'sterne', t: 'Sterneküche mit Anrichte-Plan', f: { cat: 'sterne' }, l: function () { return eigen(function (r) { return r.c === 'sterne'; }); } },
      { k: 'kreation', t: 'Eigene Kreationen', f: { cat: 'kreation' }, l: function () { return eigen(function (r) { return r.c === 'kreation'; }); } },
      { k: 'welt' }, { k: 'werkzeug' }
    ];
  }
  /* typisches Gericht je Kategorie als rundes Bild */
  var CAT_FOTO = { fruehstueck: 'pancakes', suppen: 'ramen', pasta: 'carbonara', fleisch: 'schnitzel', fisch: 'sushi-maki', veggie: 'bibimbap', beilagen: 'pommes', salate: 'caesar-salad', snacks: 'bruschetta', kuchen: 'schwarzwaelder', brot: 'croissants', dessert: 'tiramisu', kreation: 'k-butter-chicken-pizza', sterne: 'st-entenbrust', saucen: 'st-hollandaise' };
  function kategorien() {
    var A = D.own();
    return '<div class="kats">' + Object.keys(CATS).filter(function (c) { return c !== 'welt'; }).map(function (c) {
      var r = D.byId(CAT_FOTO[c] || '') || A.filter(function (x) { return x.c === c && x.im; })[0] || { c: c };
      return '<a class="kat" href="#entdecken" data-act="kategorie" data-c="' + c + '">' + KA.foto({ c: c, im: r.im || (c === 'getraenke' ? ['6/6a/Orangeade.jpg/960px-Orangeade.jpg', '', '', 'Orangeade.jpg', 'w'] : null) }, 80) + '<span>' + CATS[c].n.replace(/ & .*/, '') + '</span></a>';
    }).join('') + '</div>';
  }
  function welt() {
    var L = D.landListe().slice(0, 28);
    return '<div class="chips">' + L.map(function (x) { return '<a class="chip" href="#entdecken" data-act="land" data-v="' + esc(x[0]) + '">' + esc(x[0]) + '<small>' + x[1] + '</small></a>'; }).join('') + '</div>';
  }
  function werkzeug() {
    var f = window.SYNC.state().family;
    return '<div class="werk">' + [['#reste', 'fridge', 'Resteküche', 'Was geht mit dem, was da ist?'], ['#plan', 'calendar', 'Wochenplan', 'Essen planen, alles auf einmal einkaufen'], ['#anrichten', 'plate', 'Anrichte-Schule', 'Zwölf Techniken für schöne Teller'], ['#familie', 'users2', f ? 'Familie ' + esc(f.name.replace(/^Familie /, '')) : 'Familie', f ? 'Gemeinsame Einkaufsliste' : 'Einkaufsliste gemeinsam führen']]
      .map(function (w) { return '<a href="' + w[0] + '">' + I(w[1]) + '<span><b>' + w[2] + '</b><small>' + w[3] + '</small></span></a>'; }).join('') + '</div>';
  }
  function weiter() {
    var k = S.kochen; if (!k || Date.now() - k.ts > 12 * 3600e3) return '';
    var r = D.kurz(k.id); if (!r) return '';
    return '<a class="weiter" href="#kochen-' + esc(k.id) + '">' + KA.foto(r, 64) + '<span><small>Weiterkochen bei Schritt ' + (k.i + 1) + '</small><b>' + esc(r.n) + '</b></span>' + I('next') + '</a>';
  }
  function geplant() {
    var P = (S.plan[KA.tag()] || []).map(function (x) { return D.kurz(x.id); }).filter(Boolean); if (!P.length) return '';
    return P.map(function (r) { return '<a class="weiter" href="#r-' + esc(r.id) + '">' + KA.foto(r, 64) + '<span><small>Heute geplant</small><b>' + esc(r.n) + '</b></span>' + I('next') + '</a>'; }).join('');
  }
  /* Hinweis zum Home-Bildschirm: nur auf iPhone und iPad im Browser, bis er weggetippt wird */
  function homeHinweis() {
    var ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!ios || navigator.standalone || S.hinweise.home || S.recent.length < 3) return '';
    return '<aside class="hinweis" data-h="home"><p><b>Kochatlas wie eine App nutzen:</b> in Safari unten auf Teilen tippen, dann „Zum Home-Bildschirm“.</p><button class="icon-btn" data-act="hinweisweg" aria-label="Hinweis ausblenden">' + I('close') + '</button></aside>';
  }
  KA.act.hinweisweg = function (el) { var h = el.closest('.hinweis'); S.hinweise[h.dataset.h] = 1; KA.save('hinweise'); h.remove(); };

  KA.view.start = function () {
    var d = new Date(), h = d.getHours(), T = D.tagesrezept(), letzte = S.recent.map(D.kurz).filter(Boolean).slice(0, 8);
    var gruss = h < 5 ? 'Gute Nacht' : h < 11 ? 'Guten Morgen' : h < 18 ? 'Guten Tag' : 'Guten Abend';
    var html = '<header class="hallo"><p class="kicker">' + gruss + ', heute ist ' + d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }) + '</p><h1>Was kochen wir heute?</h1>' + suchfeld('homeq') +
      '<div class="chips">' + WAHL.map(function (w, i) { return '<button class="chip" data-act="wahl" data-i="' + i + '">' + I(w[1]) + w[0] + '</button>'; }).join('') + '<button class="chip" data-act="zufall">' + I('dice') + 'Zufall</button></div></header>' +
      weiter() + geplant() +
      '<a class="tag" href="#r-' + esc(T.id) + '">' + KA.foto(T, 700, true) + '<span class="tt"><small>Rezept des Tages</small><b>' + esc(T.n) + '</b><span>' + [KA.zeitKurz(T.min), KA.preis4(T.price) + ' für 4', T.k].filter(Boolean).join(' · ') + '</span></span></a>' + homeHinweis() +
      reihenStart().map(function (r) {
        var t = r.k === 'kategorien' ? 'Kategorien' : r.k === 'welt' ? 'Küchen der Welt' : r.k === 'werkzeug' ? 'Werkzeuge' : r.t;
        return '<section class="sec" data-k="' + r.k + '">' + KA.kopf(t, r.f || r.q || r.k === 'kategorien' ? '#entdecken' : '', 'reihe', ' data-k="' + r.k + '"') + '<div class="fuell"></div></section>';
      }).join('') +
      (letzte.length ? '<section class="sec" data-k="letzte">' + KA.kopf('Zuletzt angesehen') + '<div class="fuell"></div></section>' : '');
    return {
      html: html, nav: 'home', nach: function (v) {
        var R = {}; reihenStart().forEach(function (r) { R[r.k] = r; });
        $$('.sec', v).forEach(function (el) {
          var k = el.dataset.k, f = $('.fuell', el);
          var inhalt = k === 'kategorien' ? kategorien : k === 'welt' ? welt : k === 'werkzeug' ? werkzeug : k === 'letzte' ? function () { return KA.reihe(letzte); } : function () { return KA.reihe(R[k].l()); };
          KA.lazy(f, inhalt, { k: 's-' + k, h: { kategorien: 460, welt: 300, werkzeug: 300 }[k] || 232 });
        });
        /* diese Reihen schöpfen auch aus den Internet-Rezepten, deren Verzeichnis erst nach der Seite kommt */
        D.whenIndex(function () { $$('.sec', v).forEach(function (el) { if (/^(saison|guenstig|welt)$/.test(el.dataset.k)) KA.lazyNeu($('.fuell', el)); }); });
      }
    };
  };
  KA.act.reihe = function (el) {
    var r = reihenStart().filter(function (x) { return x.k === el.dataset.k; })[0]; if (!r) return;
    if (r.k === 'saison') { F = leerF(); F.saison = 1; zuListe(); } else neuerFilter(r.f || {});
  };
  KA.act.kategorie = function (el) { neuerFilter({ cat: el.dataset.c }); };
  KA.act.land = function (el) { neuerFilter({ land: el.dataset.v }); };
  KA.act.zufall = function () {
    var L = D.alle().filter(function (r) { return r.im && r.q >= 8 && D.meins(r) && !/^(saucen|getraenke)$/.test(r.c); });
    location.hash = '#r-' + L[Math.floor(Math.random() * L.length)].id;
  };

  /* ================= Entdecken ================= */
  var leerF = function () { return { q: '', cat: '', dev: '', diet: '', time: 0, price: 0, land: '', src: '', sort: 'empf', saison: 0 }; };
  var F = leerF(), limit = 24, liste = [], waechter = null;
  try { F = Object.assign(leerF(), JSON.parse(sessionStorage.getItem('ka_filter') || '{}')); } catch (e) {}
  function merke() { try { sessionStorage.setItem('ka_filter', JSON.stringify(F)); } catch (e) {} }
  function zuListe() { limit = 2 * block(); merke(); if (KA.route()[0] === 'entdecken') KA.render(); else location.hash = '#entdecken'; }
  function neuerFilter(f) { F = Object.assign(leerF(), f); zuListe(); }
  KA.filter = neuerFilter;

  var ZEITEN = [[15, 'bis 15 Min'], [30, 'bis 30 Min'], [60, 'bis 1 Std'], [120, 'bis 2 Std']], PREISE = [[5, 'bis 5 €'], [8, 'bis 8 €'], [12, 'bis 12 €'], [20, 'bis 20 €']];
  var KOST = [['veg', 'Vegetarisch'], ['vegan', 'Vegan']], QUELLE = [['atlas', 'Kochatlas-Rezepte'], ['web', 'Aus dem Internet']], SORT = [['empf', 'Empfohlen'], ['time', 'Schnellste zuerst'], ['price', 'Günstigste zuerst'], ['name', 'Name A–Z']];
  var find = function (L, v) { return (L.filter(function (x) { return String(x[0]) === String(v); })[0] || [])[1]; };
  /* gesetzte Filter als [Feld, Beschriftung] */
  function aktiv() {
    var a = [];
    if (F.saison) a.push(['saison', 'Passt zum ' + D.saison().name]);
    if (F.cat) a.push(['cat', CATS[F.cat].n]); if (F.dev) a.push(['dev', DEV[F.dev].n]); if (F.diet) a.push(['diet', find(KOST, F.diet)]);
    if (F.time) a.push(['time', find(ZEITEN, F.time) || 'bis ' + F.time + ' Min']); if (F.price) a.push(['price', (find(PREISE, F.price) || 'bis ' + F.price + ' €') + ' für 4']);
    if (F.land) a.push(['land', F.land]); if (F.src) a.push(['src', find(QUELLE, F.src)]);
    if (S.onlyMine && !F.dev) a.push(['meine', 'Für meine Geräte']);
    return a;
  }
  function kopfzeile() {
    var a = aktiv();
    return '<div class="fz"><button class="btn sm" data-act="filter">' + I('filter') + 'Filter' + (a.length ? '<span class="zahl">' + a.length + '</span>' : '') + '</button><label class="sel">' + I('sort') + '<select data-change="sort" aria-label="Sortierung">' + SORT.map(function (s) { return '<option value="' + s[0] + '"' + (F.sort === s[0] ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select></label></div>' +
      (a.length ? '<div class="chips aktiv">' + a.map(function (x) { return '<button class="chip on" data-act="filterweg" data-v="' + x[0] + '" aria-label="Filter entfernen: ' + esc(x[1]) + '">' + esc(x[1]) + I('close') + '</button>'; }).join('') + (a.length > 1 ? '<button class="chip leise" data-act="filterleer">Alle entfernen</button>' : '') + '</div>' : '');
  }
  KA.view.entdecken = function () {
    return {
      title: 'Entdecken', nav: 'explore', html: '<div class="exk"><h1 class="vh">Entdecken</h1>' + suchfeld('q', F.q) + '<div id="fk">' + kopfzeile() + '</div></div><div id="erg" aria-live="polite"></div>',
      nach: function () {
        limit = KA.zurueck && KA.zurueck.l ? KA.zurueck.l : 2 * block();
        ergebnis(); if (F.q) zutatenLaden();
      }
    };
  };
  KA.stand = function () { return { l: limit }; };
  function trefferListe() {
    var L = D.finden(F); if (F.saison) { var sa = D.saison(); L = L.filter(sa.passt); } return L;
  }
  function ergebnis() {
    var el = $('#erg'); if (!el) return;
    if (!D.WEB.ready) { D.whenIndex(ergebnis); D.loadIndex().catch(function () {}); }
    liste = trefferListe(); if (waechter) waechter.disconnect();
    if (!liste.length) { el.innerHTML = keine(); return; }
    var m = F.q.trim() && D.WEB.ready && liste.length < 6 ? D.meintest(F.q) : null;
    el.innerHTML = '<p class="anz">' + KA.anzahl(liste.length, 'Rezept', 'Rezepte') + (D.WEB.ready ? '' : ', weitere werden geladen …') + (m ? '. Meintest du <button class="link" data-act="meint" data-w="' + esc(m.wort) + '" data-s="' + esc(m.statt) + '">' + esc(m.wort) + '</button>?' : '') + '</p><div class="bloecke"></div><div class="ende"></div>';
    bloecke(0, Math.min(liste.length, limit));
    waechter = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) { if (es[0].isIntersecting) mehr(); }, { rootMargin: '1400px 0px' }) : null;
    if (waechter) waechter.observe($('.ende', el)); else { $('.ende', el).innerHTML = '<button class="btn" data-act="mehr">Mehr anzeigen</button>'; }
    KA.hin();
  }
  /* Karten in Blöcken, deren Größe zur Spaltenzahl passt (2, 3, 4 oder 5, siehe .raster). Blöcke weit außerhalb des Bildschirms werden geleert (KA.lazy), so bleibt der Speicher klein */
  function block() { return window.innerWidth >= 1080 ? 15 : 12; }
  function bloecke(von, bis) {
    var w = $('#erg .bloecke'), BLOCK = block(); if (!w) return;
    for (var i = von; i < bis; i += BLOCK) (function (i) {
      var b = document.createElement('div'), n = Math.min(BLOCK, bis - i); b.className = 'raster'; w.appendChild(b);
      KA.lazy(b, function () { return liste.slice(i, i + n).map(function (r) { return KA.card(r); }).join(''); }, { k: 'e-' + n, h: 900 * n / 12 });
    })(i);
  }
  function mehr() { if (limit >= liste.length) return; var a = limit; limit = Math.min(liste.length, limit + 2 * block()); bloecke(a, limit); KA.merken(); }
  KA.act.mehr = mehr;
  function keine() {
    var q = F.q.trim(), a = aktiv(), m = q && D.WEB.ready ? D.meintest(q) : null, ohne = a.length && D.finden({ q: q, alle: true }).length, z = D.zerlegen(q), eng = (z.vegan || z.veg || z.schnell || z.guenstig || z.dev) && z.w.length;
    return KA.leer('search', 'Nichts gefunden', m ? 'Meintest du <button class="link" data-act="meint" data-w="' + esc(m.wort) + '" data-s="' + esc(m.statt) + '">' + esc(m.wort) + '</button>?' : ohne ? 'Mit diesen Filtern gibt es kein Rezept, ohne sie ' + (ohne === 1 ? 'eins' : KA.zahl(ohne)) + '.' : 'Versuch es mit einem anderen Wort oder einer einzelnen Zutat.') +
      '<div class="mitte">' + (eng ? '<button class="btn" data-act="nurwort" data-w="' + esc(z.w.map(function (g) { return g[0]; }).join(' ')) + '">Nur nach „' + esc(z.w.map(function (g) { return g[0]; }).join(' ')) + '“ suchen</button>' : '') + (ohne ? '<button class="btn" data-act="filterleer">Filter entfernen</button>' : '') + (q ? '<a class="btn" href="#welt" data-act="weltsuche">' + I('globe') + 'In TheMealDB suchen (englisch)</a>' : '') + '</div>';
  }
  KA.act.nurwort = function (el) { F.q = el.dataset.w; merke(); KA.render(); };
  KA.act.meint = function (el) { var w = D.fold(F.q).split(/\s+/), s = el.dataset.s; F.q = w.map(function (x) { return x === s ? el.dataset.w : x; }).join(' '); merke(); KA.render(); };
  function auffrischen() { limit = 2 * block(); merke(); var k = $('#fk'); if (k) k.innerHTML = kopfzeile(); ergebnis(); if (!$('#sheet').hidden) blattZahl(); }
  KA.act.filterweg = function (el) { var v = el.dataset.v; if (v === 'meine') { S.onlyMine = false; KA.save('onlyMine'); } else F[v] = leerF()[v]; auffrischen(); };
  KA.act.filterleer = function () { var q = F.q, s = F.sort; F = leerF(); F.q = q; F.sort = s; S.onlyMine = false; KA.save('onlyMine'); auffrischen(); };

  /* Filterblatt */
  function gruppe(titel, feld, L) {
    return '<fieldset><legend>' + titel + '</legend><div class="chips">' + L.map(function (x) { var on = String(F[feld]) === String(x[0]); return '<button type="button" class="chip' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-act="setz" data-f="' + feld + '" data-v="' + esc(x[0]) + '">' + (x[2] ? I(x[2]) : '') + esc(x[1]) + '</button>'; }).join('') + '</div></fieldset>';
  }
  function blatt() {
    return '<label class="schalter"><input type="checkbox" data-change="nurmeine"' + (S.onlyMine ? ' checked' : '') + '><span>Nur Rezepte für meine Geräte<small>' + S.devices.map(function (d) { return DEV[d] ? DEV[d].n : ''; }).filter(Boolean).join(', ') + ' (änderbar unter „Meine“)</small></span></label>' +
      gruppe('Zeit', 'time', ZEITEN) + gruppe('Preis für 4 Personen', 'price', PREISE) + gruppe('Ernährung', 'diet', KOST) +
      gruppe('Kategorie', 'cat', Object.keys(CATS).filter(function (c) { return c !== 'welt'; }).map(function (c) { return [c, CATS[c].n]; })) +
      gruppe('Gerät', 'dev', Object.keys(DEV).map(function (d) { return [d, DEV[d].n, 'd_' + d]; })) + gruppe('Quelle', 'src', QUELLE) +
      '<fieldset><legend>Land</legend><select class="input" data-change="land" aria-label="Land"><option value="">Alle Länder</option>' + D.landListe().sort(function (a, b) { return a[0].localeCompare(b[0], 'de'); }).map(function (x) { return '<option value="' + esc(x[0]) + '"' + (F.land === x[0] ? ' selected' : '') + '>' + esc(x[0]) + ' (' + x[1] + ')</option>'; }).join('') + '</select></fieldset>';
  }
  function blattZahl() { var b = $('#blattn'); if (b) b.textContent = KA.anzahl(liste.length, 'Rezept', 'Rezepte') + ' zeigen'; $$('#sheet [data-act="setz"]').forEach(function (c) { var on = String(F[c.dataset.f]) === c.dataset.v; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); }); var m = $('#sheet [data-change="nurmeine"]'); if (m) m.checked = S.onlyMine; var l = $('#sheet [data-change="land"]'); if (l) l.value = F.land; }
  KA.act.filter = function () { KA.sheet('Filter', blatt(), null, '<button class="btn" data-act="filterleer">Zurücksetzen</button><button class="btn primary" data-act="sheetzu" id="blattn"></button>'); blattZahl(); };
  KA.act.setz = function (el) { var f = el.dataset.f, v = el.dataset.v; if (f === 'time' || f === 'price') v = +v; F[f] = String(F[f]) === String(v) ? leerF()[f] : v; auffrischen(); };
  KA.change.land = function (el) { F.land = el.value; auffrischen(); };
  KA.change.nurmeine = function (el) { S.onlyMine = el.checked; KA.save('onlyMine'); auffrischen(); };
  KA.change.sort = function (el) { F.sort = el.value; limit = 2 * block(); merke(); ergebnis(); };

  function zutatenLaden() { if (D.zutatenDa()) return; D.loadZutaten().then(function () { if (KA.route()[0] === 'entdecken' && F.q) ergebnis(); }).catch(function () {}); }
  var qT = null;
  KA.input.q = function (el) { F.q = el.value; limit = 2 * block(); clearTimeout(qT); zutatenLaden(); qT = setTimeout(function () { merke(); ergebnis(); }, 180); };
  KA.submit.suche = function (f) { var i = $('input', f), q = i.value.trim(); i.blur(); if (i.id === 'homeq') { if (q) neuerFilter({ q: q }); else location.hash = '#entdecken'; } else { F.q = q; merke(); ergebnis(); } };
  document.addEventListener('focusin', function (e) { if (e.target.id === 'homeq' || e.target.id === 'q') D.loadZutaten().catch(function () {}); });
  KA.suchtext = function () { return F.q; };
})();
