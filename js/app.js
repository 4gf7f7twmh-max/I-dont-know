/* Kochatlas – Rahmen: Adressen (#…), Seitenwechsel, Navigation, Ereignisse, Farben, Aktualisierung */
(function () {
  'use strict';
  var KA = window.KA, S = KA.S, D = window.DATEN, I = KA.I, $ = KA.$, $$ = KA.$$, root = document.documentElement;

  /* ================= Adressen ================= */
  var KURZ = { r: 'rezept', join: 'beitreten', rezept: 'geteilt' };
  var MIT_ARG = /^(rezept|bearbeiten|beitreten|geteilt|liste)$/;
  /* „#r-carbonara“ → ['rezept', 'carbonara'] */
  KA.route = function () {
    var h = location.hash.replace(/^#\/?/, '');
    try { h = decodeURIComponent(h); } catch (e) { /* kaputte Zeichenfolge: roh weiterverwenden */ }
    var m = h.match(/^(r|bearbeiten|welt|kochen|join|liste|rezept)[-\/](.+)$/);
    if (m) return [KURZ[m[1]] || m[1], m[2]];
    return [/^[a-z]+$/.test(h) && KA.view[h] && !MIT_ARG.test(h) ? h : 'start'];
  };

  /* Stelle auf der Seite je Eintrag im Verlauf, damit „Zurück“ dort landet, wo man war */
  var POS = [], key = '', jetzt = null, tiefe = 0;
  try { POS = JSON.parse(sessionStorage.getItem('ka_pos') || '[]'); if (!Array.isArray(POS)) POS = []; } catch (e) { POS = []; }
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  function stelle(k) { for (var i = 0; i < POS.length; i++) if (POS[i].k === k) return POS[i]; return null; }
  function schluessel() {
    var s = history.state;
    if (s && s.k) { tiefe = s.i || 0; return s.k; }
    var k = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    if (key) tiefe++;
    try { history.replaceState({ k: k, i: tiefe }, ''); } catch (e) { /* zu viele Wechsel in kurzer Zeit */ }
    return k;
  }
  KA.merken = function () {
    if (!key || !jetzt) return;
    POS = POS.filter(function (x) { return x.k !== key; });
    POS.push({ k: key, y: Math.round(window.scrollY), l: jetzt.name === 'entdecken' ? KA.stand().l : 0 });
    POS = POS.slice(-60);
    try { sessionStorage.setItem('ka_pos', JSON.stringify(POS)); } catch (e) { /* privat */ }
  };
  /* gemerkte Stelle ansteuern; nachgeladene Listen rufen das noch einmal auf */
  KA.hin = function () {
    var z = KA.zurueck; if (!z) return;
    window.scrollTo(0, z.y); if (Math.abs(window.scrollY - z.y) < 3) KA.zurueck = null;
  };
  ['touchstart', 'wheel', 'keydown'].forEach(function (t) { window.addEventListener(t, function () { KA.zurueck = null; }, { passive: true }); });

  /* ================= Seiten zeichnen ================= */
  /* art: 'bleib' Stelle halten, 'neu' Inhalt ist jetzt geladen, sonst neue Seite */
  KA.render = function (art) {
    var p = KA.route(), name = p[0] === 'kochen' ? 'rezept' : p[0], y = window.scrollY, v = $('#view');
    KA.lazyAus();
    var a = KA.view[name](p[1]), ziel = !!KA.zurueck; if (!a) return;
    jetzt = { name: name, arg: p[1], tag: KA.heute(), nav: a.nav };
    v.innerHTML = a.html; document.body.className = a.cls || '';
    document.title = a.title ? a.title + ' · Kochatlas' : 'Kochatlas';
    if (a.nach) a.nach(v);
    KA.navState();
    if (art === 'bleib') window.scrollTo(0, y); else if (ziel) KA.hin(); else if (art !== 'neu') window.scrollTo(0, 0);
  };
  function wechsel() {
    var p = KA.route(), koch = p[0] === 'kochen', name = koch ? 'rezept' : p[0], unten = jetzt && jetzt.name === name && jetzt.arg === p[1], offen = !$('#cook').hidden;
    KA.sheetClose();
    if (jetzt && !unten) { KA.merken(); KA.hoehenMerken($('#view')); }
    key = schluessel();
    if (koch) { if (!unten) { KA.zurueck = null; KA.render(); } KA.kochenAuf(p[1], unten); return; }
    if (offen) KA.kochenZu();
    if (!(offen && unten)) {
      var war = !!jetzt, z = stelle(key); KA.zurueck = z && z.y ? z : null;
      KA.render(); if (war) $('#view').focus({ preventScroll: true });
    }
    var f = KA.nachRoute; KA.nachRoute = null; if (f) f();
  }
  window.addEventListener('hashchange', wechsel);
  window.addEventListener('pagehide', KA.merken);
  KA.act.zurueck = function () { if (tiefe > 0) history.back(); else location.replace('#start'); };

  /* ================= Navigation, Farben ================= */
  KA.navState = function () {
    var n = jetzt ? jetzt.nav : 'home', z = { shop: KA.offen(), favs: S.favs.length };
    $$('.nav a').forEach(function (a) {
      var k = a.dataset.nav, c = $('.zahl', a), an = k === n; a.classList.toggle('on', an);
      if (an) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      if (c) { c.textContent = z[k] > 99 ? '99+' : z[k]; c.hidden = !z[k]; }
    });
  };
  var mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : { matches: false };
  KA.farben = function () {
    var d = S.theme === 'dark' || (S.theme !== 'light' && mq.matches); root.classList.toggle('dunkel', d);
    var m = $('meta[name="theme-color"]'); if (m) m.content = d ? '#0b0c0f' : '#f4f5f7';
    var b = $('#farbe'); if (b) { b.innerHTML = I(d ? 'sun' : 'moon'); b.setAttribute('aria-label', d ? 'Helle Darstellung' : 'Dunkle Darstellung'); }
  };
  if (mq.addEventListener) mq.addEventListener('change', KA.farben); else if (mq.addListener) mq.addListener(KA.farben);

  /* ================= Ereignisse ================= */
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target : e.target.parentNode, el = t && t.closest('[data-act]'), neu = e.metaKey || e.ctrlKey || e.shiftKey;
    if (el) {
      var f = KA.act[el.dataset.act]; if (!f || el.disabled) return;
      if (el.tagName === 'A') { if (neu) return; e.preventDefault(); }
      f(el, e); return;
    }
    var a = t && t.closest('a[href^="#"]'), h = a && a.getAttribute('href');
    if (a && !neu && (h === location.hash || (h === '#start' && KA.route()[0] === 'start'))) { e.preventDefault(); window.scrollTo({ top: 0, behavior: KA.ruhig ? 'auto' : 'smooth' }); }
  });
  document.addEventListener('input', function (e) { var f = KA.input[e.target.id]; if (f) f(e.target, e); });
  document.addEventListener('change', function (e) { var f = e.target.dataset && KA.change[e.target.dataset.change]; if (f) f(e.target, e); });
  document.addEventListener('submit', function (e) { var f = KA.submit[e.target.dataset.form]; e.preventDefault(); if (f) f(e.target, e); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && KA.sheetClose()) return;
    if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && $('#cook').hidden) {
      var i = $('#q') || $('#homeq'); e.preventDefault();
      if (i) i.focus(); else { KA.nachRoute = function () { var q = $('#q'); if (q) q.focus(); }; location.hash = '#entdecken'; }
    }
  });

  /* ================= Neue Fassung der App =================
     Der Service Worker holt index.html immer frisch. Läuft die App tagelang im Hintergrund weiter, fragt sie beim Aufwecken nach. */
  var geprueft = Date.now();
  function pruefen() {
    if (!/^https?:$/.test(location.protocol) || Date.now() - geprueft < 20 * 60e3) return;
    geprueft = Date.now();
    fetch('index.html', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
      var m = t.match(/KA_FASSUNG\s*=\s*'([^']+)'/); if (m && window.KA_FASSUNG && m[1] !== window.KA_FASSUNG) KA.veraltet();
    }).catch(function () { /* offline */ });
  }
  KA.veraltet = function () { var b = $('#neufassung'); if (!b) return; b.innerHTML = '<span>Es gibt eine neue Fassung von Kochatlas.</span><button class="btn sm primary" data-act="aktualisieren">Laden</button>'; b.hidden = false; };
  KA.act.aktualisieren = function () { KA.merken(); location.reload(); };
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { KA.merken(); return; }
    pruefen(); if (jetzt && jetzt.name === 'start' && jetzt.tag !== KA.heute()) KA.render();
  });
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(function () { /* ohne Offline-Speicher weiter */ }); });

  /* selbst angelegte Rezepte aus älteren Fassungen haben noch keinen Preis */
  function preise() {
    var ohne = S.own.filter(function (r) { return !r.price && r.ing && r.ing.length; }); if (!ohne.length) return;
    D.script('js/prices.js').then(function () { ohne.forEach(function (r) { r.price = window.PRICE.estimate(r.ing, r.p || 4) || undefined; }); KA.eigeneSichern(); }).catch(function () { /* offline: beim nächsten Start */ });
  }

  /* ================= Los ================= */
  KA.farben();
  window.SYNC.init();
  KA.fotosLaden().catch(function () { /* Datenbank gesperrt: eigene Fotos fehlen dann */ }).then(function () {
    window.KA_BEREIT = true; wechsel(); KA.timerStart();
    /* Verzeichnis der Internet-Rezepte erst holen, wenn die erste Seite steht */
    setTimeout(function () { D.loadIndex().catch(function () { /* offline */ }).then(preise); }, KA.route()[0] === 'entdecken' ? 0 : 700);
    setTimeout(KA.offlineHalten, 9000);
  });
})();
