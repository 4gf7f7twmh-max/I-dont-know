/* Kochatlas – Bausteine, die mehrere Ansichten brauchen: Karten, Fotos, Preise, Zeiten, Reihen */
(function () {
  'use strict';
  var KA = window.KA, S = KA.S, D = window.DATEN, I = KA.I, esc = KA.esc, CATS = window.CATS, SCH = window.SCHRITTE;

  /* ---------- Preis: geschätzt aus den Zutaten, angezeigt immer für 4 Personen ---------- */
  function rund(v, ganz) { return ganz ? Math.max(1, Math.round(v)) : Math.max(.5, Math.round(v * 2) / 2); }
  var eur = function (v) { return v % 1 ? v.toFixed(2).replace('.', ',') : String(v); };
  function preis4(p) {
    if (!p) return '';
    var ganz = p[1] * 4 >= 8, a = rund(p[0] * 4, ganz), b = rund(p[1] * 4, ganz); if (b <= a) b = a + (ganz ? 1 : .5);
    return eur(a) + '–' + eur(b) + ' €';
  }
  function preis1(p) { if (!p) return ''; var a = Math.max(.1, Math.round(p[0] * 10) / 10), b = Math.max(a + .1, Math.round(p[1] * 10) / 10); return a.toFixed(2).replace('.', ',') + '–' + b.toFixed(2).replace('.', ',') + ' €'; }

  /* ---------- Zeit, Ernährung ---------- */
  function zeitKurz(m) {
    if (!m) return '';
    if (m < 60) return m + ' Min';
    if (m >= 1440) return SCH.fmtTime(Math.round(m / 1440) * 1440);
    var h = Math.floor(m / 60), r = m % 60; return r ? h + ':' + ('0' + r).slice(-2) + ' Std' : h + ' Std';
  }
  var AUFWAND = ['', 'Leicht', 'Mittel', 'Anspruchsvoll'];
  var FLEISCH = /fleisch|hack\b|hackb|speck|schinken|wurst|wurstel|salami|chorizo|pancetta|guanciale|prosciutto|bacon|nduja|hahnchen|huhn|geflugel|pute|ente\b|enten|gans|rind|schwein|kalb|lamm|ochsen|hirsch|reh\b|rehr|wildschwein|kaninchen|steak|kasseler|mett\b|kebab|gyros|knochen/, FISCH = /fisch|lachs|kabeljau|forelle|dorade|garnele|krabbe|scampi|hummer|muschel|calamari|sardelle|sardine|matjes|hering|zander|heilbutt|seezunge|steinbutt|kaviar|saibling|barsch|makrele|dashi|bonito/;
  /* eigene Rezepte kennen nur „mit Fleisch oder Fisch“ (v 0), die Zutaten sagen, was davon stimmt */
  function kost(r) {
    if (r.v === 2) return 'Vegan'; if (r.v === 1) return 'Vegetarisch';
    if (r.web) return r.v === 3 ? 'Mit Fleisch' : r.v === 4 ? 'Mit Fisch' : '';
    var z = r.zf || ''; if (FISCH.test(r.nf || '') && !FLEISCH.test(r.nf || '')) return 'Mit Fisch';
    return FLEISCH.test(z.replace(/tomatenfleisch|fruchtfleisch|fleischtomate\w*|thunfischfilet|lachsfilet|fischfilet|\w*fisch\w*/g, '')) ? 'Mit Fleisch' : FISCH.test(z) || r.c === 'fisch' ? 'Mit Fisch' : 'Mit Fleisch oder Fisch';
  }

  /* ---------- Fotos ---------- */
  var DPR = Math.min(window.devicePixelRatio || 1, 2);
  /* Vorschaubreite von Wikimedia (erlaubt sind 120, 250, 330, 500, 960) für eine Anzeigebreite in CSS-Pixeln. Doppelte Pixeldichte
     reicht dem Auge auch auf dreifachen Bildschirmen: Ein Foto mit 960 Pixeln belegt entpackt 2,8 MB, eins mit 330 nur 0,3 MB. */
  function breite(css) { var w = css * DPR; return w <= 270 ? 250 : w <= 400 ? 330 : w <= 580 ? 500 : 960; }
  function img(im, css, cls, eager) { return '<img' + (cls ? ' class="' + cls + '"' : '') + ' src="' + esc(D.photoUrl(im, breite(css))) + '" alt="" decoding="async"' + (eager ? ' fetchpriority="high"' : ' loading="lazy"') + ' referrerpolicy="no-referrer">'; }
  /* Fläche mit Kategorie-Symbol, darüber das Foto, falls es eins gibt */
  function foto(r, css, eager) {
    var c = CATS[r.c] || CATS.welt;
    return '<span class="ph" style="--h:' + c.h + '">' + I('c_' + c.ic) + (r.im ? img(r.im, css, '', eager) : '') + '</span>';
  }

  /* ---------- Karte ---------- */
  function marke(r) { return r.c === 'sterne' ? 'Sterneküche' : r.c === 'kreation' ? 'Eigene Kreation' : r.own ? 'Selbst angelegt' : r.v === 2 ? 'Vegan' : r.v === 1 ? 'Vegetarisch' : ''; }
  function herz(r) { var on = S.favs.indexOf(r.id) >= 0; return '<button class="herz' + (on ? ' on' : '') + '" data-act="fav" data-id="' + esc(r.id) + '" aria-pressed="' + on + '" aria-label="Favorit: ' + esc(r.n) + '">' + I('heart') + '</button>'; }
  function card(r, o) {
    o = o || {};
    var m = marke(r), meta = [];
    if (r.min) meta.push('<span>' + (r.te ? 'ca. ' : '') + zeitKurz(r.min) + '</span>');
    if (r.price) meta.push('<span>' + preis4(r.price) + ' für 4</span>');
    return '<article class="card">' + foto(r, o.css || 190) + '<div class="cb">' + (o.vor || '') + '<h3><a href="#r-' + esc(r.id) + '">' + esc(r.n) + '</a></h3><p class="cm">' + meta.join('') + '</p>' + (m && !o.ohneMarke ? '<p class="mk' + (/^Veg/.test(m) ? ' gruen' : '') + '">' + m + '</p>' : '') + '</div>' + herz(r) + '</article>';
  }
  /* waagerechte Reihe mit höchstens acht Karten */
  function reihe(L, o) { return '<div class="reihe">' + L.slice(0, 8).map(function (r) { return card(r, o); }).join('') + '</div>'; }
  function kopf(titel, link, act, attr) { return '<div class="sk"><h2>' + titel + '</h2>' + (link ? '<a href="' + link + '"' + (act ? ' data-act="' + act + '"' : '') + (attr || '') + '>Alle</a>' : '') + '</div>'; }
  function leer(icon, titel, text) { return '<div class="leer">' + I(icon) + '<h2>' + titel + '</h2><p>' + text + '</p></div>'; }

  /* ---------- Zeichnungen: nur sichtbare einhängen, auf dem Handy nach zehn Sekunden anhalten ---------- */
  var sio = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) spiel(e.target); else { clearTimeout(e.target._t); e.target.innerHTML = ''; } });
  }, { rootMargin: '120px 0px' }) : null;
  function spiel(el) {
    var s = el._sz; if (!s) return;
    if (!el.firstChild) el.innerHTML = window.ANIM.scene(s.a, s.o, s.ctx);
    var svg = el.firstChild; svg.classList.add('play');
    clearTimeout(el._t); if (KA.touch) el._t = setTimeout(function () { svg.classList.remove('play'); }, 10000);
  }
  function szenen(root, steps, ctx) {
    if (sio) sio.disconnect();
    KA.$$('.szene', root).forEach(function (el) { var s = steps[+el.dataset.i]; el._sz = { a: s.a, o: s.o, ctx: ctx }; if (sio) sio.observe(el); else spiel(el); });
  }
  KA.act.szene = function (el) { spiel(el); };

  /* Fotos, die nicht laden: zweimal neu versuchen, denn Wikimedia lehnt bei vielen Anfragen auf einmal kurz ab. Danach den Blick auf das Symbol freigeben. */
  document.addEventListener('error', function (e) {
    var b = e.target; if (!b || b.tagName !== 'IMG' || !b.closest('.ph')) return;
    var u = b.getAttribute('src') || '', n = b._n = (b._n || 0) + 1;
    if (n > 2 || u.indexOf('https:') || navigator.onLine === false) { b.remove(); return; }
    b.style.visibility = 'hidden'; setTimeout(function () { if (b.isConnected) b.src = u; }, n * 1500 + Math.random() * 1500);
  }, true);
  document.addEventListener('load', function (e) { if (e.target._n) e.target.style.visibility = ''; }, true);

  KA.preis4 = preis4; KA.preis1 = preis1; KA.zeitKurz = zeitKurz; KA.AUFWAND = AUFWAND; KA.kost = kost; KA.breite = breite; KA.img = img; KA.foto = foto; KA.card = card; KA.reihe = reihe; KA.kopf = kopf; KA.leer = leer; KA.herz = herz;
  KA.szenen = szenen; KA.spiel = spiel; KA.marke = marke;
})();
