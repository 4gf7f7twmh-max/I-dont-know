/* Kochatlas – Wochenplan und Resteküche */
(function () {
  'use strict';
  var KA = window.KA, S = KA.S, D = window.DATEN, I = KA.I, esc = KA.esc, $ = KA.$, $$ = KA.$$;

  /* ================= Wochenplan: S.plan = { 'JJJJ-MM-TT': [{ id, p, e }] }, e = schon auf der Einkaufsliste ================= */
  function tage(n) { var L = [], d = new Date(); d.setHours(12, 0, 0, 0); for (var i = 0; i < n; i++) { var x = new Date(d); x.setDate(d.getDate() + i); L.push(x); } return L; }
  function tagName(d, lang) { var h = KA.tag(d), t = tage(2); return h === KA.tag(t[0]) ? 'Heute' : h === KA.tag(t[1]) ? 'Morgen' : d.toLocaleDateString('de-DE', { weekday: lang ? 'long' : 'short' }); }
  function planSichern() {
    var grenze = new Date(); grenze.setDate(grenze.getDate() - 14); var g = KA.tag(grenze);
    Object.keys(S.plan).forEach(function (k) { if (k < g || !S.plan[k].length) delete S.plan[k]; });
    KA.save('plan');
  }
  function einplanen(tag, id, p) { (S.plan[tag] = S.plan[tag] || []).push({ id: id, p: p || 4 }); planSichern(); }

  /* Rezeptseite: Tag aussuchen */
  KA.act.planen = function () {
    var r = KA.aktuell(); if (!r) return;
    KA.sheet('Einplanen für …', '<div class="tagwahl">' + tage(14).map(function (d) {
      var k = KA.tag(d), da = (S.plan[k] || []).map(function (x) { var y = D.kurz(x.id); return y ? y.n : ''; }).filter(Boolean);
      return '<button data-act="plantag" data-k="' + k + '"><b>' + tagName(d, true) + '</b><span>' + d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }) + (da.length ? ' · ' + esc(da.join(', ')) : '') + '</span></button>';
    }).join('') + '</div>');
  };
  KA.act.plantag = function (el) {
    var r = KA.aktuell(); if (!r) return; var z = KA.zustand(r), k = el.dataset.k;
    einplanen(k, r.id, r.pe === 2 ? r.p : Math.round(z.p)); KA.sheetClose(); KA.toast('Eingeplant für ' + $('b', el).textContent.toLowerCase());
  };

  function eintrag(k, x, i) {
    var r = D.kurz(x.id); if (!r) return '';
    return '<li><a class="pz" href="#r-' + esc(r.id) + '">' + KA.foto(r, 64) + '<span><b>' + esc(r.n) + '</b><small>' + [KA.zeitKurz(r.min), x.e ? 'Zutaten auf der Liste' : ''].filter(Boolean).join(' · ') + '</small></span></a>' +
      '<div class="portionen klein-p"><button data-act="planp" data-k="' + k + '" data-i="' + i + '" data-d="-1" aria-label="Eine Portion weniger">' + I('minus') + '</button><b>' + x.p + '</b><button data-act="planp" data-k="' + k + '" data-i="' + i + '" data-d="1" aria-label="Eine Portion mehr">' + I('plus') + '</button></div>' +
      '<button class="icon-btn leise" data-act="planweg" data-k="' + k + '" data-i="' + i + '" aria-label="' + esc(r.n) + ' aus dem Plan nehmen">' + I('close') + '</button></li>';
  }
  function offenePosten() { var h = KA.tag(), L = []; Object.keys(S.plan).sort().forEach(function (k) { if (k >= h) S.plan[k].forEach(function (x) { if (!x.e) L.push(x); }); }); return L; }
  function planHTML() {
    var n = offenePosten().length, leer = tage(7).filter(function (d) { return !(S.plan[KA.tag(d)] || []).length; }).length;
    var mehr = Object.keys(S.plan).filter(function (k) { return k > KA.tag(tage(7)[6]); }).length ? 14 : 7;
    return '<ol class="woche">' + tage(mehr).map(function (d) {
      var k = KA.tag(d), P = S.plan[k] || [];
      return '<li class="wtag"><div class="wt"><h2>' + tagName(d, true) + '</h2><span>' + d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }) + '</span><button class="icon-btn" data-act="plandazu" data-k="' + k + '" aria-label="Gericht für ' + tagName(d, true) + ' hinzufügen">' + I('plus') + '</button></div>' + (P.length ? '<ul class="pl">' + P.map(function (x, i) { return eintrag(k, x, i); }).join('') + '</ul>' : '') + '</li>';
    }).join('') + '</ol><div class="reihe-btn">' + (n ? '<button class="btn primary gross" data-act="planeinkauf">' + I('cart') + 'Zutaten für ' + KA.anzahl(n, 'Gericht', 'Gerichte') + ' einkaufen</button>' : '') + (leer ? '<button class="btn gross" data-act="planvorschlag">' + I('dice') + 'Leere Tage füllen</button>' : '') + (Object.keys(S.plan).length ? '<button class="btn" data-act="planteilen">' + I('share') + 'Plan teilen</button>' : '') + '</div>';
  }
  function planNeu() { var el = $('#planliste'); if (el) el.innerHTML = planHTML(); }
  KA.view.plan = function () {
    if (!D.WEB.ready) { D.whenIndex(function () { if (KA.route()[0] === 'plan') planNeu(); }); D.loadIndex().catch(function () {}); }
    return { title: 'Wochenplan', nav: 'explore', html: '<div class="schmal"><h1 class="seite">Wochenplan</h1><p class="lead">Leg fest, was es wann gibt, und schick alle Zutaten zusammen auf die Einkaufsliste.</p><div id="planliste">' + planHTML() + '</div></div>' };
  };
  KA.act.planp = function (el) { var x = (S.plan[el.dataset.k] || [])[+el.dataset.i]; if (!x) return; x.p = Math.max(1, Math.min(99, x.p + +el.dataset.d)); planSichern(); planNeu(); };
  KA.act.planweg = function (el) { var L = S.plan[el.dataset.k]; if (!L) return; L.splice(+el.dataset.i, 1); planSichern(); planNeu(); };

  /* Gericht für einen Tag suchen */
  var fuerTag = '';
  KA.act.plandazu = function (el) {
    fuerTag = el.dataset.k; var d = new Date(fuerTag + 'T12:00:00');
    KA.sheet(tagName(d, true) + ', ' + d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }), '<div class="suche">' + I('search') + '<input id="planq" type="search" placeholder="Gericht suchen" autocomplete="off" aria-label="Gericht suchen"></div><div id="planerg">' + planListe('') + '</div>');
  };
  function planListe(q) {
    var L, kopf = '';
    if (q.trim()) L = D.finden({ q: q }).slice(0, 14);
    else { var f = S.favs.map(D.kurz).filter(Boolean); kopf = f.length ? 'Aus deinen Favoriten' : 'Vorschläge'; L = f.length ? KA.mische(f, KA.heute()).slice(0, 14) : hauptgerichte().slice(0, 14); }
    if (!L.length) return '<p class="klein">Nichts gefunden.</p>';
    return (kopf ? '<h3 class="uz">' + kopf + '</h3>' : '') + '<ul class="pl">' + L.map(function (r) { return '<li><button class="pz" data-act="planwahl" data-id="' + esc(r.id) + '">' + KA.foto(r, 64) + '<span><b>' + esc(r.n) + '</b><small>' + [KA.zeitKurz(r.min), KA.preis4(r.price) + ' für 4'].join(' · ') + '</small></span></button></li>'; }).join('') + '</ul>';
  }
  KA.input.planq = function (el) { $('#planerg').innerHTML = planListe(el.value); };
  KA.act.planwahl = function (el) { einplanen(fuerTag, el.dataset.id, 4); KA.sheetClose(); planNeu(); };

  /* Hauptgerichte, die zu den Geräten passen und nicht den halben Tag dauern */
  function hauptgerichte() { return KA.mische(D.alle().filter(function (r) { return r.im && r.q >= 8 && /^(pasta|fleisch|fisch|veggie|suppen)$/.test(r.c) && r.min && r.min <= 90 && D.meins(r); }), KA.heute()); }
  KA.act.planvorschlag = function () {
    var L = hauptgerichte(), schon = {}, n = 0, letzte = '';
    Object.keys(S.plan).forEach(function (k) { S.plan[k].forEach(function (x) { schon[x.id] = 1; }); });
    tage(7).forEach(function (d) {
      var k = KA.tag(d); if ((S.plan[k] || []).length) { var v = D.kurz(S.plan[k][0].id); letzte = v ? v.c : ''; return; }
      var r = L.filter(function (x) { return !schon[x.id] && x.c !== letzte; })[0]; if (!r) return;      // nicht zweimal hintereinander dieselbe Kategorie
      schon[r.id] = 1; letzte = r.c; einplanen(k, r.id, 4); n++;
    });
    planNeu(); KA.toast(KA.anzahl(n, 'Tag', 'Tage') + ' gefüllt. Was nicht passt, tippst du weg.');
  };
  KA.act.planeinkauf = function (el) {
    var L = offenePosten(); if (!L.length) return; el.disabled = true;
    Promise.all(L.map(function (x) { return D.laden(x.id).then(function (r) { return r ? KA.einkaufPosten(r, x.p) : []; }, function () { return null; }); })).then(function (A) {
      var P = [], fehlt = 0; A.forEach(function (a, i) { if (!a) { fehlt++; return; } P = P.concat(a); L[i].e = 1; });
      if (P.length) window.SYNC.add(P); planSichern(); planNeu();
      KA.toast(fehlt ? KA.anzahl(fehlt, 'Rezept', 'Rezepte') + ' ohne Internet nicht geladen' : KA.anzahl(P.length, 'Zutat', 'Zutaten') + ' auf der Einkaufsliste');
    });
  };
  KA.act.planteilen = function () {
    var h = KA.tag(); KA.share('Wochenplan', 'Wochenplan\n' + Object.keys(S.plan).filter(function (k) { return k >= h; }).sort().map(function (k) { var d = new Date(k + 'T12:00:00'); return d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'numeric' }) + ': ' + S.plan[k].map(function (x) { var r = D.kurz(x.id); return r ? r.n : ''; }).filter(Boolean).join(', '); }).join('\n'));
  };

  /* ================= Resteküche ================= */
  var OFT = ['Eier', 'Kartoffeln', 'Nudeln', 'Reis', 'Tomaten', 'Hackfleisch', 'Hähnchen', 'Käse', 'Paprika', 'Zucchini', 'Möhren', 'Brot', 'Sahne', 'Quark', 'Spinat', 'Pilze', 'Lauch', 'Brokkoli', 'Thunfisch', 'Kichererbsen', 'Linsen', 'Speck', 'Äpfel', 'Bananen', 'Joghurt', 'Kürbis'];
  var nurVeg = false, resteZahl = 12;
  function vorratHTML() {
    return (S.vorrat.length ? '<div class="chips aktiv">' + S.vorrat.map(function (x, i) { return '<button class="chip on" data-act="vorratweg" data-i="' + i + '" aria-label="' + esc(x) + ' entfernen">' + esc(x) + I('close') + '</button>'; }).join('') + '</div>' : '') +
      '<div class="chips oft">' + OFT.filter(function (x) { return S.vorrat.indexOf(x) < 0; }).map(function (x) { return '<button class="chip" data-act="vorratdazu" data-v="' + x + '">' + I('plus') + x + '</button>'; }).join('') + '</div>';
  }
  function resteHTML() {
    if (!S.vorrat.length) return '<p class="klein">Tipp an, was weg muss. Salz, Öl, Mehl, Zwiebeln und andere Vorräte setzt die App voraus.</p>';
    var L = D.reste(S.vorrat, nurVeg ? { diet: 'veg' } : {}), n = S.vorrat.length;
    if (!L.length) return KA.leer('fridge', 'Dazu fällt der App nichts ein', 'Nimm eine Zutat weg oder schreib sie einfacher, zum Beispiel „Käse“ statt „Bergkäse“.');
    return '<div class="fz"><p class="anz">' + (D.zutatenDa() ? 'Die besten Treffer zuerst' : 'Weitere Rezepte werden geladen …') + '</p><button class="chip' + (nurVeg ? ' on' : '') + '" data-act="resteveg" aria-pressed="' + nurVeg + '">Vegetarisch</button></div><div class="raster">' + L.slice(0, resteZahl).map(function (x) {
      return KA.card(x.r, { ohneMarke: true, vor: '<p class="mk">' + (n > 1 ? x.da + ' von ' + n + ' verwendet, ' : '') + (x.fehlt < 1 ? 'nichts fehlt' : (x.r.web ? 'etwa ' : '') + x.fehlt + (x.fehlt === 1 ? ' fehlt' : ' fehlen')) + '</p>' });
    }).join('') + '</div>' + (L.length > resteZahl ? '<div class="mitte"><button class="btn" data-act="restemehr">Mehr anzeigen</button></div>' : '');
  }
  function resteNeu() { var a = $('#vorrat'), b = $('#resteliste'); if (a) a.innerHTML = vorratHTML(); if (b) b.innerHTML = resteHTML(); }
  KA.view.reste = function () {
    resteZahl = 12;
    if (!D.zutatenDa()) D.loadZutaten().then(function () { if (KA.route()[0] === 'reste') resteNeu(); }).catch(function () {});
    return { title: 'Resteküche', nav: 'explore', html: '<h1 class="seite">Resteküche</h1><p class="lead">Was ist noch da? Die App sucht Rezepte, für die möglichst wenig fehlt.</p><form class="neu" data-form="vorrat"><input class="input" id="vorratneu" placeholder="Zutat eintragen, z. B. Brokkoli" autocomplete="off" enterkeyhint="done" aria-label="Zutat eintragen"><button class="btn primary" aria-label="Hinzufügen">' + I('plus') + '</button></form><div id="vorrat">' + vorratHTML() + '</div><div id="resteliste">' + resteHTML() + '</div>' };
  };
  function dazu(t) { t = t.trim(); if (!t) return; t = t[0].toUpperCase() + t.slice(1, 40); if (S.vorrat.indexOf(t) < 0) S.vorrat.push(t); }
  KA.submit.vorrat = function () { var i = $('#vorratneu'); i.value.split(/[,;]/).forEach(dazu); KA.save('vorrat'); i.value = ''; resteZahl = 12; resteNeu(); };
  KA.act.vorratdazu = function (el) { dazu(el.dataset.v); KA.save('vorrat'); resteZahl = 12; resteNeu(); };
  KA.act.vorratweg = function (el) { S.vorrat.splice(+el.dataset.i, 1); KA.save('vorrat'); resteZahl = 12; resteNeu(); };
  KA.act.resteveg = function () { nurVeg = !nurVeg; resteNeu(); };
  KA.act.restemehr = function () { resteZahl += 24; resteNeu(); };
})();
