/* Kochatlas – zusätzliche Suche in TheMealDB (freie Datenbank, englische Texte) */
(function () {
  'use strict';
  var KA = window.KA, D = window.DATEN, I = KA.I, esc = KA.esc, $ = KA.$, $$ = KA.$$, SCH = window.SCHRITTE;
  var API = 'https://www.themealdb.com/api/json/v1/1/';
  var LAND = { American: 'USA', British: 'Großbritannien', Canadian: 'Kanada', Chinese: 'China', Croatian: 'Kroatien', Dutch: 'Niederlande', Egyptian: 'Ägypten', Filipino: 'Philippinen', French: 'Frankreich', Greek: 'Griechenland', Indian: 'Indien', Irish: 'Irland', Italian: 'Italien', Jamaican: 'Jamaika', Japanese: 'Japan', Kenyan: 'Kenia', Malaysian: 'Malaysia', Mexican: 'Mexiko', Moroccan: 'Marokko', Polish: 'Polen', Portuguese: 'Portugal', Russian: 'Russland', Spanish: 'Spanien', Thai: 'Thailand', Tunisian: 'Tunesien', Turkish: 'Türkei', Ukrainian: 'Ukraine', Vietnamese: 'Vietnam' };
  var on = { q: '', L: null, err: '', laedt: false, land: '' }, R = null;
  function api(p) { return fetch(API + p).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function erg() {
    if (on.laedt) return '<div class="lade"><i></i><i></i></div>';
    if (on.err) return KA.leer('info', 'Keine Verbindung', on.err);
    if (!on.L) return '';
    if (!on.L.length) return KA.leer('search', 'Keine Treffer', 'Versuch es mit einem englischen Wort, etwa „chicken“ oder „cake“.');
    return '<div class="raster">' + on.L.map(function (m) { return '<article class="card"><span class="ph" style="--h:20">' + I('c_globe2') + '<img src="' + esc(m.strMealThumb) + '/preview" alt="" loading="lazy" decoding="async"></span><div class="cb"><h3><a href="#welt-' + esc(m.idMeal) + '">' + esc(m.strMeal) + '</a></h3><p class="cm"><span>' + esc(LAND[m.strArea] || m.strArea || LAND[on.land] || '') + '</span></p></div></article>'; }).join('') + '</div>';
  }
  function zeig() { var el = $('#werg'); if (el) el.innerHTML = erg(); }
  function hol(p) { on.laedt = true; on.err = ''; zeig(); api(p).then(function (j) { on.L = Array.isArray(j.meals) ? j.meals : []; }).catch(function () { on.err = 'Die Suche braucht Internet, und themealdb.com muss erreichbar sein.'; }).then(function () { on.laedt = false; zeig(); }); }
  KA.view.welt = function (id) {
    if (id) return einzeln(id);
    return { title: 'Suche in TheMealDB', nav: 'explore', html: '<div class="skopf"><h1 class="seite">Suche in TheMealDB</h1><button class="btn" data-act="weltzufall">' + I('dice') + 'Zufall</button></div><p class="lead">Eine freie Datenbank mit etwa 600 Rezepten, unabhängig von Kochatlas. Die Texte sind auf Englisch.</p><form class="suche" data-form="welt" role="search">' + I('search') + '<input id="wq" type="search" value="' + esc(on.q) + '" placeholder="Englisches Wort, z. B. curry" autocomplete="off" enterkeyhint="search" aria-label="In TheMealDB suchen"></form><div class="chips">' + Object.keys(LAND).map(function (a) { return '<button class="chip' + (on.land === a ? ' on' : '') + '" data-act="weltland" data-v="' + a + '">' + LAND[a] + '</button>'; }).join('') + '</div><div id="werg">' + erg() + '</div>' };
  };
  KA.submit.welt = function () { var i = $('#wq'); on.q = i.value.trim(); on.land = ''; $$('[data-act="weltland"]').forEach(function (b) { b.classList.remove('on'); }); i.blur(); if (on.q) hol('search.php?s=' + encodeURIComponent(on.q)); };
  KA.act.weltland = function (el) { on.land = el.dataset.v; on.q = ''; $('#wq').value = ''; $$('[data-act="weltland"]').forEach(function (b) { b.classList.toggle('on', b === el); }); hol('filter.php?a=' + encodeURIComponent(on.land)); };
  KA.act.weltzufall = function () { api('random.php').then(function (j) { location.hash = '#welt-' + j.meals[0].idMeal; }).catch(function () { KA.toast('Keine Verbindung zu TheMealDB'); }); };
  KA.act.weltsuche = function () { on.q = KA.suchtext().trim(); on.land = ''; location.hash = '#welt'; if (on.q) hol('search.php?s=' + encodeURIComponent(on.q)); };

  function saetze(t) { return KA.saetze(t.replace(/\s+/g, ' '), 180); }
  function rezept(m) {
    var ing = [], i, n; for (i = 1; i <= 20; i++) { n = (m['strIngredient' + i] || '').trim(); if (n) ing.push(((m['strMeasure' + i] || '').trim() + ' ' + n).trim()); }
    var T = (m.strInstructions || '').replace(/\r/g, '').split(/\n+/).map(function (x) { return x.trim().replace(/^(?:step\s*)?\d+[.):]\s+/i, ''); }).filter(function (x) { return x && !/^(?:step\s*)?\d+[.:]?$/i.test(x); });
    if (T.length < 3) T = saetze(m.strInstructions || '');
    var s = T.map(function (x) { return SCH.auto(x, '', 'en'); }), dev = s.some(function (x) { return x[0] === 'bake'; }) ? 'ofen' : 'herd';
    var K = { Dessert: 'dessert', Pasta: 'pasta', Seafood: 'fisch', Vegetarian: 'veggie', Vegan: 'veggie', Breakfast: 'fruehstueck', Starter: 'snacks', Side: 'beilagen' };
    var r = { id: 'web-' + m.idMeal, n: m.strMeal, desc: '', c: K[m.strCategory] || 'fleisch', k: LAND[m.strArea] || m.strArea || '', p: 4, d: 2, v: m.strCategory === 'Vegan' ? 2 : m.strCategory === 'Vegetarian' ? 1 : 0, ing: ing, m: {}, tips: [], src: 'TheMealDB, englischer Originaltext' + (/^https?:/.test(m.strSource || '') ? ', ' + m.strSource : '') };
    r.m[dev] = { t: Math.max(20, Math.round(s.reduce(function (a, x) { return a + SCH.secs(x[2]) / 60; }, 0))), s: s };
    r.im = [m.strMealThumb, 'TheMealDB', '', '', 'm']; r.video = /^https:\/\/(www\.)?youtube\.com\//.test(m.strYoutube || '') ? m.strYoutube : '';
    return r;
  }
  function einzeln(id) {
    if (!R || R.id !== 'web-' + id) {
      api('lookup.php?i=' + encodeURIComponent(id)).then(function (j) { if (!j.meals) throw new Error('fehlt'); R = rezept(j.meals[0]); if (KA.route().join('-') === 'welt-' + id) KA.render('neu'); }).catch(function () { var v = $('#view'); if (KA.route()[0] === 'welt' && v) v.innerHTML = KA.leer('info', 'Rezept nicht geladen', 'Prüf die Internetverbindung.'); });
      return { title: 'Rezept', nav: 'explore', html: '<div class="lade"><span></span><i></i><i></i></div>' };
    }
    var r = R, d = Object.keys(r.m)[0], S = SCH.steps(r, d);
    return {
      title: r.n, nav: 'explore', cls: 'mitbild', html: '<article class="rezept" lang="en"><div class="kopfbild">' + KA.foto(r, 900, true) + '<div class="bildknopf"><button class="rund" data-act="zurueck" aria-label="Zurück">' + I('back') + '</button></div></div><header class="rk"><p class="kicker" lang="de">TheMealDB' + (r.k ? ' · ' + esc(r.k) : '') + '</p><h1>' + esc(r.n) + '</h1><p class="klein" lang="de">Englischer Text aus TheMealDB, ohne Gewähr für die Mengen. Du kannst das Rezept übernehmen und auf Deutsch umschreiben.' + (r.video ? ' <a href="' + esc(r.video) + '" target="_blank" rel="noopener">Video ansehen</a>' : '') + '</p><div class="tun"><button class="btn primary gross" data-act="weltspeichern" lang="de">' + I('plus') + 'In meine Rezepte übernehmen</button></div></header>' +
        '<div class="rsp"><div class="links"><section class="zutaten"><h2 lang="de">Zutaten</h2><ul class="zl">' + r.ing.map(function (x) { return '<li><label><span class="zt">' + esc(x) + '</span></label></li>'; }).join('') + '</ul></section></div><div class="mitte-r"><h2 lang="de">Zubereitung</h2><div id="schritte"><ol class="schritte">' + S.map(function (s, i) { return '<li class="schritt"><span class="nr">' + (i + 1) + '</span><button class="szene" data-act="szene" data-i="' + i + '" aria-label="Zeichnung noch einmal abspielen"></button><p>' + esc(s.t) + '</p>' + KA.werte(s.o, r.n + ', ' + (i + 1)) + '</li>'; }).join('') + '</ol></div></div></div></article>',
      nach: function (v) { KA.szenen($('#schritte', v), S, {}); }
    };
  }
  KA.act.weltspeichern = function () { if (!R) return; var x = JSON.parse(JSON.stringify(R)); delete x.video; KA.uebernehmen(x); };
})();
