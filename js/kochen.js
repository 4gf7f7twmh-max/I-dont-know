/* Kochatlas – Kochmodus und Timer */
(function () {
  'use strict';
  var KA = window.KA, S = KA.S, D = window.DATEN, I = KA.I, esc = KA.esc, $ = KA.$, SCH = window.SCHRITTE, M = window.MENGE, DEV = window.DEVICES;

  /* ================= Kochmodus: eigene Adresse #kochen-ID, damit „Zurück“ ihn schließt und ein Neuladen ihn fortsetzt ================= */
  var K = null, wake = null, direkt = false;
  function wach() { try { if (navigator.wakeLock && !wake) navigator.wakeLock.request('screen').then(function (w) { wake = w; w.addEventListener('release', function () { wake = null; }); }).catch(function () {}); } catch (e) {} }
  function schlaf() { if (wake) { try { wake.release(); } catch (e) {} wake = null; } }
  KA.act.kochen = function () { var r = KA.aktuell(); if (r) location.hash = '#kochen-' + r.id; };
  /* Overlay über der Rezeptseite öffnen */
  KA.kochenAuf = function (id, vonRezept) {
    direkt = !vonRezept;
    D.laden(id).then(function (r) {
      if (KA.route()[0] !== 'kochen' || KA.route()[1] !== id) return;
      if (!r) { location.replace('#r-' + id); return; }
      var z = KA.zustand(r), alt = S.kochen && S.kochen.id === id && Date.now() - S.kochen.ts < 12 * 3600e3 ? S.kochen : null;
      if (alt && r.m[alt.dev]) { z.dev = alt.dev; z.p = alt.p; }
      K = { r: r, z: z, steps: SCH.steps(r, z.dev), i: 0, zut: false };
      if (alt && alt.i < K.steps.length) K.i = alt.i;
      $('#cook').hidden = false; document.documentElement.classList.add('fest'); wach(); zeichne();
      if (alt && alt.i > 0) KA.toast('Weiter bei Schritt ' + (alt.i + 1));
    }).catch(function () { KA.toast('Rezept konnte nicht geladen werden'); location.replace('#r-' + id); });
  };
  KA.kochenZu = function () {
    if (!K) return; K = null; still(); schlaf();
    var c = $('#cook'); c.hidden = true; c.innerHTML = ''; document.documentElement.classList.remove('fest');
  };
  function ende() { var id = K.r.id; if (direkt) location.replace('#r-' + id); else history.back(); }
  KA.act.cookzu = function () { if (K) ende(); };
  function sichern() { S.kochen = { id: K.r.id, dev: K.z.dev, i: K.i, p: K.z.p, ts: Date.now() }; KA.save('kochen'); }

  function zeichne() {
    var s = K.steps[K.i], n = K.steps.length, r = K.r, f = K.z.p / (r.p || 4), letzter = K.i === n - 1;
    var Z = K.zut ? r.ing : SCH.zutatenIn(s.t, r.ing);
    var zeile = function (l) { if (l[0] === '#') return '<li class="gr">' + esc(l.slice(1)) + '</li>'; var x = M.split(l, f); return '<li>' + (x.q ? '<b>' + esc(x.q) + '</b> ' : '') + esc(x.t) + '</li>'; };
    $('#cook').innerHTML = '<div class="ck"><button class="icon-btn" data-act="cookzu" aria-label="Kochmodus schließen">' + I('close') + '</button><div class="ckt"><b>' + esc(r.n) + '</b><span>Schritt ' + (K.i + 1) + ' von ' + n + (s.ph ? ' · ' + esc(s.ph) : '') + '</span></div>' +
      ('speechSynthesis' in window ? '<button class="icon-btn' + (vor ? ' on' : '') + '" data-act="vorlesen" aria-pressed="' + vor + '" aria-label="Schritte vorlesen">' + I('speaker') + '</button>' : '') + '<button class="icon-btn' + (K.zut ? ' on' : '') + '" data-act="cookzutaten" aria-pressed="' + K.zut + '" aria-label="Alle Zutaten zeigen">' + I('list') + '</button></div>' +
      '<div class="cp" role="progressbar" aria-valuemin="1" aria-valuemax="' + n + '" aria-valuenow="' + (K.i + 1) + '"><i style="width:' + ((K.i + 1) / n * 100) + '%"></i></div>' +
      '<div class="cb-body">' + (K.zut ? '<ul class="cz alle">' + Z.map(zeile).join('') + '</ul>' :
        (letzter && r.im ? '<div class="cs foto">' + KA.foto(r, 700) + '</div>' : '<button class="cs szene" data-act="szene" aria-label="Zeichnung noch einmal abspielen"></button>') +
        '<p class="ct" aria-live="polite">' + esc(s.t) + '</p>' + KA.werte(s.o, KA.uhrName(s, K.i)) + (Z.length ? '<ul class="cz">' + Z.map(zeile).join('') + '</ul>' : '')) + '</div>' +
      '<div class="cn"><button class="btn gross" data-act="cookgeh" data-d="-1"' + (K.i ? '' : ' disabled') + '>' + I('back') + 'Zurück</button>' +
      (letzter ? '<button class="btn primary gross" data-act="cookfertig">' + (r.plate ? I('plate') + 'Jetzt anrichten' : I('check') + 'Fertig gekocht') + '</button>' : '<button class="btn primary gross" data-act="cookgeh" data-d="1">Weiter' + I('next') + '</button>') + '</div>';
    var sz = $('#cook .szene'); if (sz) { sz._sz = { a: s.a, o: s.o, ctx: { item: SCH.item(r) } }; KA.spiel(sz); }
    sichern(); if (vor) lies(s.t);
  }
  function geh(d) { if (!K) return; var n = K.i + d; if (n < 0 || n >= K.steps.length) return; K.i = n; K.zut = false; zeichne(); }
  KA.act.cookgeh = function (el) { geh(+el.dataset.d); };
  KA.act.cookzutaten = function () { K.zut = !K.zut; zeichne(); };
  KA.act.cookfertig = function () {
    var r = K.r, G = S.gekocht = S.gekocht || KA.store.get('gekocht', {}), L = G[r.id] = G[r.id] || [];
    if (!L.length || Date.now() - L[L.length - 1] > 6 * 3600e3) L.push(Date.now()); KA.save('gekocht');
    S.kochen = null; KA.store.set('kochen', null); var teller = !!r.plate; K.fertig = true;
    KA.nachRoute = teller ? function () { KA.render('bleib'); var a = $('#anrichteplan'); if (a) a.scrollIntoView(); } : function () { KA.render('bleib'); KA.toast('Guten Appetit!'); };
    ende(); setTimeout(function () { S.kochen = null; KA.store.set('kochen', null); }, 0);
  };
  S.gekocht = KA.store.get('gekocht', {});

  /* ---------- Vorlesen ---------- */
  var vor = false;
  function still() { try { speechSynthesis.cancel(); } catch (e) {} }
  function lies(t) {
    try { still(); var u = new SpeechSynthesisUtterance(t.replace(/(\d)\s?°C/g, '$1 Grad').replace(/(\d)\s?[–-]\s?(?=\d)/g, '$1 bis ').replace(/½/g, 'einhalb').replace(/\bEL\b/g, 'Esslöffel').replace(/\bTL\b/g, 'Teelöffel').replace(/(\d) ml\b/g, '$1 Milliliter').replace(/(\d) g\b/g, '$1 Gramm').replace(/(\d) cm\b/g, '$1 Zentimeter')); u.lang = 'de-DE'; u.rate = .96; speechSynthesis.speak(u); } catch (e) {}
  }
  KA.act.vorlesen = function (el) { vor = !vor; el.classList.toggle('on', vor); el.setAttribute('aria-pressed', vor); if (vor) lies(K.steps[K.i].t); else still(); };

  document.addEventListener('keydown', function (e) {
    if (!K || !$('#sheet').hidden) return;
    if (e.key === 'ArrowRight' || (e.key === ' ' && e.target.tagName !== 'BUTTON')) { e.preventDefault(); geh(1); }
    if (e.key === 'ArrowLeft') geh(-1);
    if (e.key === 'Escape') ende();
  });
  var tx = null, ty = 0;
  document.addEventListener('touchstart', function (e) { tx = K && e.touches.length === 1 ? e.touches[0].clientX : null; ty = e.touches[0].clientY; }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (!K || tx == null) return; var dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty, vonRand = tx < 28; tx = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy) && !vonRand) geh(dx < 0 ? 1 : -1);        // vom linken Rand aus wischt das iPhone selbst zurück
  }, { passive: true });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { if (K) wach(); if (timers.length) ticke(); } });

  /* ================= Timer: jede Uhr ist ein eigenes Element, nur die Ziffern ändern sich. Stand bleibt beim Neuladen erhalten ================= */
  var timers = KA.store.get('timer', []), takt = null, actx = null, alarm = null;
  timers = timers.filter(function (t) { return Date.now() - t.end < 3600e3; });
  function merken() { KA.store.set('timer', timers); }
  function piep() {
    try {
      if (!actx) return;
      [0, .25, .5].forEach(function (off) {
        var o = actx.createOscillator(), g = actx.createGain(), t0 = actx.currentTime + off;
        o.type = 'sine'; o.frequency.value = 880; o.connect(g); g.connect(actx.destination);
        g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(.4, t0 + .02); g.gain.exponentialRampToValueAtTime(.0001, t0 + .2);
        o.start(t0); o.stop(t0 + .22);
      });
    } catch (e) {}
  }
  function ton() { try { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (e) {} }
  KA.act.timer = function (el) {
    ton(); var sec = +el.dataset.sec;
    timers.push({ id: 't' + Date.now().toString(36) + Math.floor(Math.random() * 1e3), label: el.dataset.label, end: Date.now() + sec * 1000, sec: sec });
    merken(); los();
    if (S.hinweise.timer) KA.toast('Timer läuft: ' + SCH.fmtDur(sec)); else { S.hinweise.timer = 1; KA.save('hinweise'); KA.toast('Timer läuft. Lass die App offen: Ist der Bildschirm gesperrt, kann sie nicht klingeln.', 6500); }
  };
  KA.act.timerweg = function (el) { timers = timers.filter(function (t) { return t.id !== el.dataset.id; }); merken(); los(); };
  KA.act.timerplus = function (el) { timers.forEach(function (t) { if (t.id === el.dataset.id) { t.end = Math.max(t.end, Date.now()) + 60e3; t.aus = false; } }); merken(); los(); };
  function rest(ms) { var s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return (h ? h + ':' + ('0' + m).slice(-2) : m) + ':' + ('0' + s % 60).slice(-2); }
  /* Leiste neu aufbauen: nur wenn Uhren dazukommen, enden oder verschwinden */
  function los() {
    var box = $('#timers'); if (!box) return;
    box.innerHTML = timers.map(function (t) { return '<div class="uhr-k" id="' + t.id + '"><div><span>' + esc(t.label) + '</span><b></b></div><button data-act="timerplus" data-id="' + t.id + '" aria-label="Eine Minute mehr">+1</button><button data-act="timerweg" data-id="' + t.id + '" aria-label="Timer beenden">' + I('close') + '</button></div>'; }).join('');
    document.documentElement.classList.toggle('mit-uhr', timers.length > 0); document.documentElement.style.setProperty('--uhren', Math.min(3, timers.length));
    if (timers.length && !takt) takt = setInterval(ticke, 500);
    if (!timers.length && takt) { clearInterval(takt); takt = null; }
    ticke();
  }
  function ticke() {
    var jetzt = Date.now(), klingelt = false;
    timers.forEach(function (t) {
      var el = document.getElementById(t.id); if (!el) return;
      var links = t.end - jetzt, aus = links <= 0;
      if (aus) klingelt = klingelt || links > -180e3;                       // nach drei Minuten verstummt die Uhr
      $('b', el).textContent = aus ? 'Fertig' + (links < -60e3 ? ' seit ' + Math.floor(-links / 60e3) + ' Min' : '') : rest(links);
      if (aus !== el.classList.contains('aus')) { el.classList.toggle('aus', aus); if (aus) { try { if (navigator.vibrate) navigator.vibrate([300, 150, 300]); } catch (e) {} } }
    });
    if (klingelt && !alarm) { piep(); alarm = setInterval(piep, 1400); }
    if (!klingelt && alarm) { clearInterval(alarm); alarm = null; }
  }
  KA.timerStart = los;
})();
