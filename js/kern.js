/* Kochatlas – Kern: Helfer, Speicher, Zustand und kleine Bausteine der Oberfläche.
   Die Module hängen ihre Ansichten an KA.view und ihre Aktionen an KA.act (data-act="…" im HTML). */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var I = window.icon;

  /* ---------- Speicher ---------- */
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('ka_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('ka_' + k, JSON.stringify(v)); return true; } catch (e) { return false; /* privat, blockiert oder voll */ } }
  };
  var S = {
    favs: store.get('favs', []),
    devices: store.get('devices', ['herd', 'ofen', 'airfryer', 'tm']),
    own: store.get('own', []),
    notes: store.get('notes', {}),
    theme: store.get('theme', 'auto'),
    onlyMine: store.get('onlyMine', true),
    recent: store.get('recent', []),      // zuletzt angesehene Rezepte
    plan: store.get('plan', {}),          // Wochenplan { 'JJJJ-MM-TT': [{ id, p }] }
    vorrat: store.get('vorrat', []),      // Zutaten der Resteküche
    kochen: store.get('kochen', null),    // unterbrochener Kochmodus { id, dev, i, p, ts }
    hinweise: store.get('hinweise', {}),  // weggetippte Hinweise
    offline: store.get('offline', false)  // alle Rezepttexte auf dem Gerät halten
  };
  var save = function (k) { return store.set(k, S[k]); };

  /* ---------- Hilfen ---------- */
  function hash(s) { var h = 0; s = String(s || ''); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  /* gleichmäßige Pseudozufallszahl 0–1 aus Text und Startwert, damit Vorschläge einen Tag lang gleich bleiben */
  function rnd(s, seed) { var h = 2166136261 ^ seed; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; }
  function mische(arr, seed) { return arr.map(function (x) { return [rnd(x.id || x, seed), x]; }).sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; }); }
  function tag(d) { d = d || new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function heute() { var d = new Date(); return d.getFullYear() * 1000 + d.getMonth() * 40 + d.getDate(); }
  var zahl = function (n) { return n.toLocaleString('de-DE'); };
  /* „12 Rezepte“, „1 Rezept“ */
  var anzahl = function (n, ein, mehr) { return zahl(n) + ' ' + (n === 1 ? ein : mehr); };

  /* ---------- Meldungen, Teilen, Rückfragen ---------- */
  function toast(msg, ms) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, ms || 2600);
  }
  /* zweiter Tipp bestätigt; nach 3,5 Sekunden steht der Knopf wieder wie vorher */
  function confirm2(el, label) {
    if (el.dataset.armed) { delete el.dataset.armed; return true; }
    var old = el.innerHTML, war = el.classList.contains('danger');
    el.dataset.armed = '1'; el.innerHTML = label; el.classList.add('danger');
    setTimeout(function () { if (el.dataset.armed) { delete el.dataset.armed; el.innerHTML = old; if (!war) el.classList.remove('danger'); } }, 3500);
    return false;
  }
  function copy(txt, msg) {
    var fertig = function () { toast(msg || 'In die Zwischenablage kopiert'); };
    try { navigator.clipboard.writeText(txt).then(fertig, function () { showCopy(txt); }); } catch (e) { showCopy(txt); }
  }
  function share(title, text, url) {
    var data = { title: title }; if (text) data.text = text; if (url) data.url = url;
    var alt = function () { copy([text, url].filter(Boolean).join('\n'), 'Kopiert. Jetzt im Messenger einfügen.'); };
    if (navigator.share) navigator.share(data).catch(function (e) { if (!e || e.name !== 'AbortError') alt(); }); else alt();
  }
  function showCopy(txt) {
    sheet('Zum Kopieren markieren', '<textarea class="input" id="copytxt" rows="9" readonly></textarea>');
    var ta = $('#copytxt'); ta.value = txt; ta.focus(); ta.select();
  }

  /* ---------- Blatt von unten (Auswahl, kurze Formulare) ---------- */
  var sheetZu = null;
  /* fuss: Knöpfe, die beim Scrollen unten stehen bleiben */
  function sheet(title, html, onClose, fuss) {
    var el = $('#sheet'); sheetZu = onClose || null;
    el.innerHTML = '<div class="sheet-bg" data-act="sheetzu"></div><div class="sheet-in" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="sheet-h"><h2>' + esc(title) + '</h2><button class="icon-btn" data-act="sheetzu" aria-label="Schließen">' + I('close') + '</button></div><div class="sheet-b">' + html + '</div>' + (fuss ? '<div class="blattfuss">' + fuss + '</div>' : '') + '</div>';
    el.hidden = false; document.documentElement.classList.add('fest');
  }
  function sheetClose() {
    var el = $('#sheet'); if (!el || el.hidden) return false;
    el.hidden = true; el.innerHTML = ''; if (!$('#cook') || $('#cook').hidden) document.documentElement.classList.remove('fest');
    var f = sheetZu; sheetZu = null; if (f) f(); return true;
  }

  /* ---------- Inhalte erst zeichnen, wenn sie in die Nähe des Bildschirms kommen, und danach wieder freigeben ----------
     Fotos und Zeichnungen brauchen auf dem iPhone viel Grafikspeicher. Was mehr als etwa anderthalb Bildschirme entfernt
     ist, wird deshalb geleert; die Höhe bleibt stehen, damit nichts springt. */
  var fuell = 'WeakMap' in window ? new WeakMap() : null, io = null, hoehe = {};
  if ('IntersectionObserver' in window && fuell) {
    io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var el = e.target, f = fuell.get(el); if (!f) return;
        if (e.isIntersecting) { if (!f.voll) { f.voll = true; el.innerHTML = f.html(); el.style.minHeight = ''; if (f.nach) f.nach(el); } }
        else if (f.voll && !f.fest) { var h = Math.round(el.getBoundingClientRect().height); el.style.minHeight = h + 'px'; if (f.k) hoehe[f.k] = h; f.voll = false; el.innerHTML = ''; }
      });
    }, { rootMargin: '900px 0px 900px 0px' });
    window.addEventListener('resize', function () { if (hoehe.b !== window.innerWidth) hoehe = { b: window.innerWidth }; });
  }
  /* el: Behälter, html: liefert den Inhalt, o: { h: geschätzte Höhe, k: Name, unter dem die gemessene Höhe gemerkt wird, fest: nie wieder leeren, nach: Rückruf } */
  function lazy(el, html, o) {
    o = o || {};
    if (!io) { el.innerHTML = html(); if (o.nach) o.nach(el); if (fuell) fuell.set(el, { html: html, voll: true, nach: o.nach }); return; }
    var h = (o.k && hoehe[o.k]) || o.h; if (h) el.style.minHeight = h + 'px';
    fuell.set(el, { html: html, voll: false, fest: o.fest, nach: o.nach, k: o.k }); io.observe(el);
  }
  /* Inhalt neu holen, weil inzwischen mehr Daten da sind. Was gerade auf dem Bildschirm steht, bleibt unverändert, sonst springt es unter dem Finger weg. */
  function lazyNeu(el) {
    var f = fuell && fuell.get(el); if (!f || !f.voll) return;
    var b = el.getBoundingClientRect(); if (el.firstChild && b.bottom > 0 && b.top < window.innerHeight) return;
    el.innerHTML = f.html(); if (f.nach) f.nach(el);
  }
  /* Höhen der gerade sichtbaren Blöcke merken, bevor eine Ansicht verschwindet: Zurück landet dann an derselben Stelle */
  function hoehenMerken(root) { if (fuell) $$('.fuell, .raster', root).forEach(function (el) { var f = fuell.get(el); if (f && f.k && f.voll) hoehe[f.k] = Math.round(el.getBoundingClientRect().height); }); }
  function lazyAus() { if (io) io.disconnect(); }

  window.KA = {
    $: $, $$: $$, esc: esc, I: I, store: store, S: S, save: save, hash: hash, rnd: rnd, mische: mische, tag: tag, heute: heute, zahl: zahl, anzahl: anzahl,
    toast: toast, confirm2: confirm2, copy: copy, share: share, sheet: sheet, sheetClose: sheetClose, lazy: lazy, lazyNeu: lazyNeu, lazyAus: lazyAus, hoehenMerken: hoehenMerken,
    view: {}, act: { sheetzu: sheetClose }, change: {}, submit: {}, input: {},
    touch: !!(window.matchMedia && matchMedia('(hover: none), (pointer: coarse)').matches),
    ruhig: !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)
  };
})();
