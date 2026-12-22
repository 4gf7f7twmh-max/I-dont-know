/* Kochatlas – Einkaufsliste und Familie. Gespeichert und abgeglichen wird in js/sync.js. */
(function () {
  'use strict';
  var KA = window.KA, S = KA.S, I = KA.I, esc = KA.esc, $ = KA.$, $$ = KA.$$, M = window.MENGE, SY = window.SYNC;
  var posten = function () { return SY.state().items; };
  KA.offen = function () { return posten().filter(function (x) { return !x.done; }).length; };

  /* ================= Einkaufsliste ================= */
  var STATUS = { off: '', connecting: 'Verbinde …', live: 'Verbunden', offline: 'Offline, wird nachgesendet', error: 'Fehler' };
  function pille() { var st = SY.state(); return st.family ? '<a class="pille ' + st.status + '" href="#familie">' + esc(st.family.name) + (STATUS[st.status] ? ' · ' + STATUS[st.status] : '') + '</a>' : ''; }
  function zeile(g) {
    var st = SY.state(), ids = g.items.map(function (x) { return x.id; }).join(','), von = [], wer = [], wartet = false;
    g.items.forEach(function (x) { if (x.from && von.indexOf(x.from) < 0) von.push(x.from); if (st.family && x.by && x.by !== st.me.name && wer.indexOf(x.by) < 0) wer.push(x.by); if (x.pending) wartet = true; });
    var info = [von.join(', '), wer.length ? 'von ' + wer.join(' und ') : '', wartet ? 'wird gesendet' : ''].filter(Boolean).join(' · ');
    var done = g.items[0].done;
    return '<li class="' + (done ? 'weg' : '') + '"><button class="ep" data-act="abhaken" data-ids="' + esc(ids) + '" aria-pressed="' + done + '"><span class="kr">' + I('check') + '</span><span class="zt"><span>' + (g.amount ? '<b>' + esc(g.amount) + '</b> ' : '') + esc(g.label) + '</span>' + (info ? '<small>' + esc(info) + '</small>' : '') + '</span></button><button class="icon-btn leise" data-act="postenweg" data-ids="' + esc(ids) + '" aria-label="' + esc(g.label) + ' entfernen">' + I('close') + '</button></li>';
  }
  function liste() {
    var A = posten().slice().sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); }), offen = A.filter(function (x) { return !x.done; }), weg = A.filter(function (x) { return x.done; });
    if (!A.length) return KA.leer('cart', 'Die Liste ist leer', 'Trag oben etwas ein oder tipp bei einem Rezept auf „Auf die Einkaufsliste“.');
    var by = {}; M.gruppen(offen).forEach(function (g) { var a = M.abteilung(g.items[0].t); (by[a] = by[a] || []).push(g); });
    return M.FOLGE.filter(function (a) { return by[a]; }).map(function (a) { return '<section class="abt"><h2>' + a + '</h2><ul class="el">' + by[a].map(zeile).join('') + '</ul></section>'; }).join('') +
      (offen.length ? '' : '<p class="lead">Alles erledigt.</p>') +
      (weg.length ? '<details class="erl"' + (S.erlOffen ? ' open' : '') + '><summary>Erledigt (' + weg.length + ')</summary><ul class="el">' + M.gruppen(weg).map(zeile).join('') + '</ul><button class="btn sm" data-act="erledigteweg">Erledigte entfernen</button></details>' : '');
  }
  function kopf() {
    var st = SY.state(), n = KA.offen();
    return '<div class="ekopf"><div><h1 class="seite">Einkaufsliste</h1><p class="klein">' + (n ? KA.anzahl(n, 'Sache fehlt noch', 'Sachen fehlen noch') : '&nbsp;') + '</p></div>' + pille() + '</div>' + (st.error ? '<p class="notiz">' + esc(st.error) + '</p>' : '');
  }
  function fuss() { return posten().length ? '<div class="reihe-btn"><button class="btn" data-act="listeteilen">' + I('share') + 'Liste teilen</button><button class="btn leise" data-act="alleweg">Alles löschen</button></div>' : ''; }
  KA.view.einkauf = function () {
    return {
      title: 'Einkaufsliste', nav: 'shop', html: '<div class="schmal"><div id="ekopf">' + kopf() + '</div><form class="neu" data-form="posten"><input class="input" id="neuposten" placeholder="Was fehlt? z. B. Milch, 6 Eier" autocomplete="off" enterkeyhint="done" aria-label="Neuer Eintrag"><button class="btn primary" aria-label="Hinzufügen">' + I('plus') + '</button></form><div id="eliste">' + liste() + '</div><div id="efuss">' + fuss() + '</div>' +
        (SY.state().family ? '' : '<p class="klein mitte">Mit der <a href="#familie">Familie</a> teilen, damit alle dieselbe Liste sehen.</p>') + '</div>',
      nach: function (v) { v.addEventListener('toggle', function (e) { if (e.target.classList.contains('erl')) S.erlOffen = e.target.open; }, true); }
    };
  };
  function frisch() { var a = $('#ekopf'), b = $('#eliste'), c = $('#efuss'); if (a) a.innerHTML = kopf(); if (b) b.innerHTML = liste(); if (c) c.innerHTML = fuss(); }
  function mitIds(el, f) { var ids = el.dataset.ids.split(','); posten().filter(function (x) { return ids.indexOf(x.id) >= 0; }).forEach(f); }
  KA.act.abhaken = function (el) { mitIds(el, function (x) { SY.toggle(x); }); };
  KA.act.postenweg = function (el) { mitIds(el, function (x) { SY.remove(x); }); };
  KA.act.erledigteweg = function () { SY.clear(false); };
  KA.act.alleweg = function (el) { if (KA.confirm2(el, SY.state().family ? 'Für alle löschen? Nochmal tippen' : 'Wirklich? Nochmal tippen')) SY.clear(true); };
  KA.submit.posten = function () {
    var i = $('#neuposten'), v = i.value.trim(); if (!v) return;
    SY.add(v.split(/\s*[;\n]\s*|,\s+/).filter(Boolean).map(function (t) { return { t: t }; })); i.value = ''; i.focus();
  };

  /* ---------- Liste ohne Server teilen: Text oder Link, der die Einträge enthält ---------- */
  function b64(u8) { var s = ''; for (var i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function u8(s) { var b = atob(s.replace(/-/g, '+').replace(/_/g, '/')), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function strom(bytes, T) { return new Response(new Blob([bytes]).stream().pipeThrough(new T('deflate-raw'))).arrayBuffer().then(function (x) { return new Uint8Array(x); }); }
  /* Daten für einen Link packen: „z…“ komprimiert, „t…“ unkomprimiert für ältere iPhones */
  KA.packen = function (o) { var b = new TextEncoder().encode(JSON.stringify(o)); if (!window.CompressionStream) return Promise.resolve('t' + b64(b)); return Promise.resolve().then(function () { return strom(b, CompressionStream); }).then(function (z) { return 'z' + b64(z); }, function () { return 't' + b64(b); }); };
  KA.auspacken = function (s) {
    return Promise.resolve().then(function () { var b = u8(s.slice(1)); if (s[0] === 't') return b; if (!window.DecompressionStream) throw new Error('Dieses Gerät ist zu alt für den Link. Bitte als Text schicken lassen.'); return strom(b, DecompressionStream); }).then(function (b) { return JSON.parse(new TextDecoder().decode(b)); });
  };
  KA.act.listeteilen = function () { KA.sheet('Einkaufsliste teilen', '<div class="wahlen"><button class="btn gross" data-act="listetext">' + I('list') + 'Als Text, nach Abteilungen sortiert</button><button class="btn gross" data-act="listelink">' + I('share') + 'Als Link zum Übernehmen in Kochatlas</button></div><p class="klein">Der Link enthält die Einträge selbst. Wer ihn öffnet, bekommt eine Kopie, spätere Änderungen wandern nicht mit.</p>'); };
  KA.act.listetext = function () {
    var by = {}; M.gruppen(posten().filter(function (x) { return !x.done; })).forEach(function (g) { var a = M.abteilung(g.items[0].t); (by[a] = by[a] || []).push('- ' + (g.amount ? g.amount + ' ' : '') + g.label); });
    KA.sheetClose(); KA.share('Einkaufsliste', 'Einkaufsliste\n' + M.FOLGE.filter(function (a) { return by[a]; }).map(function (a) { return '\n' + a + '\n' + by[a].join('\n'); }).join('\n'));
  };
  KA.act.listelink = function () { KA.packen(posten().filter(function (x) { return !x.done; }).map(function (x) { return x.from ? [x.t, x.from] : [x.t]; })).then(function (c) { KA.sheetClose(); KA.share('Einkaufsliste', '', location.origin + location.pathname + '#liste-' + c); }); };
  var geschickt = null;
  KA.view.liste = function (code) {
    KA.auspacken(code).then(function (L) {
      if (!Array.isArray(L)) throw new Error('Der Link ist beschädigt.');
      geschickt = L.filter(function (x) { return Array.isArray(x) && x[0]; }).slice(0, 300).map(function (x) { return { id: '', t: String(x[0]).slice(0, 200), from: String(x[1] || '').slice(0, 120) }; });
      var v = $('#view'); if (KA.route()[0] !== 'liste') return;
      v.innerHTML = '<div class="schmal"><h1 class="seite">Einkaufsliste erhalten</h1><p class="lead">' + KA.anzahl(geschickt.length, 'Eintrag', 'Einträge') + '. Du kannst sie in deine Liste übernehmen.</p><ul class="el">' + M.gruppen(geschickt).map(function (g) { return '<li><span class="ep"><span class="zt"><span>' + (g.amount ? '<b>' + esc(g.amount) + '</b> ' : '') + esc(g.label) + '</span></span></span></li>'; }).join('') + '</ul><div class="reihe-btn"><button class="btn primary gross" data-act="listedazu">' + I('plus') + 'In meine Liste übernehmen</button><a class="btn gross" href="#einkauf">Abbrechen</a></div></div>';
    }).catch(function (e) { $('#view').innerHTML = KA.leer('info', 'Link nicht lesbar', esc(e.message || 'Der Link ist unvollständig. Bitte noch einmal schicken lassen.')); });
    return { title: 'Einkaufsliste erhalten', nav: 'shop', html: '<div class="lade"><i></i><i></i><i></i></div>' };
  };
  KA.act.listedazu = function () { if (!geschickt) return; SY.add(geschickt.map(function (x) { return { t: x.t, from: x.from }; })); KA.toast(KA.anzahl(geschickt.length, 'Eintrag', 'Einträge') + ' übernommen'); geschickt = null; location.replace('#einkauf'); };

  /* ================= Familie ================= */
  var fam = { code: '', err: '', busy: false };
  function vFamilie() {
    var st = SY.state(), can = SY.canShare();
    if (st.family) {
      return '<div class="schmal"><h1 class="seite">' + esc(st.family.name) + '</h1>' + pille() +
        '<section class="sec"><h2>Mitglieder einladen</h2><p>Den QR-Code mit dem anderen Handy scannen oder den Link schicken. Danach sehen alle dieselbe Einkaufsliste.</p><div class="qr" id="qr"></div><p class="famcode" aria-label="Familiencode">' + esc(SY.fmtCode(st.family.id)) + '</p><div class="reihe-btn"><button class="btn primary" data-act="einladen">' + I('share') + 'Einladung senden</button><button class="btn" data-act="linkkopieren">Link kopieren</button></div><p class="klein">Der Code ist der Schlüssel zu eurer Liste. Gebt ihn nur Leuten, die mitschreiben sollen.</p></section>' +
        '<section class="sec"><h2>Dabei sind</h2><ul class="leute">' + st.members.map(function (m) { return '<li><span style="--h:' + KA.hash(m.id) % 360 + '">' + esc((m.name || '?').slice(0, 1).toUpperCase()) + '</span>' + esc(m.name) + (m.id === st.me.id ? ' (du)' : '') + '</li>'; }).join('') + '</ul></section>' +
        '<form class="sec" data-form="meinname"><label class="lb" for="meinname">Dein Name in der Liste</label><div class="neu"><input class="input" id="meinname" value="' + esc(st.me.name) + '" maxlength="40"><button class="btn">Speichern</button></div></form>' +
        '<form class="sec" data-form="famname"><label class="lb" for="famname">Name der Familie</label><div class="neu"><input class="input" id="famname" value="' + esc(st.family.name) + '" maxlength="60"><button class="btn">Speichern</button></div></form>' +
        '<div class="sec"><button class="btn leise" data-act="verlassen">Familie verlassen</button></div></div>';
    }
    var aus = can && !fam.busy ? '' : ' disabled';
    return '<div class="schmal"><h1 class="seite">Gemeinsam einkaufen</h1>' +
      (can ? '<p class="lead">Eine Familie teilt sich eine Einkaufsliste. Was jemand einträgt oder abhakt, sehen alle anderen sofort. Dafür braucht es kein Konto, nur einen Code.</p>' : st.checked ?
        '<p class="lead">Eine Liste, die sich auf allen Handys von selbst abgleicht, braucht einen kleinen Speicher im Netz. Der ist für diese App noch nicht eingerichtet. Es geht kostenlos mit Google Firebase, die Schritte stehen in der <a href="https://github.com/4gf7f7twmh-max/I-dont-know#familien-synchronisierung-einrichten" target="_blank" rel="noopener">Anleitung</a>.</p><div class="notiz"><p><b>So geht es heute schon:</b> Auf der Einkaufsliste „Liste teilen“ antippen und den Link in eure Familiengruppe schicken. Wer ihn öffnet, übernimmt alle Einträge mit einem Tipp.</p></div><div class="reihe-btn"><a class="btn primary" href="#einkauf">' + I('cart') + 'Zur Einkaufsliste</a></div>' : '<p class="lead">Prüfe, ob ein gemeinsamer Speicher eingerichtet ist …</p>') +
      (fam.err ? '<p class="notiz fehler">' + esc(fam.err) + '</p>' : '') +
      (can ? '<form class="sec" data-form="gruenden"><h2>Neue Familie</h2><label class="lb" for="fc_name">Name der Familie</label><input class="input" id="fc_name" maxlength="60" placeholder="z. B. Familie Muster"><label class="lb" for="fc_me">Dein Name</label><input class="input" id="fc_me" value="' + esc(st.me.name) + '" maxlength="40" required autocomplete="given-name"><button class="btn primary gross voll"' + aus + '>Familie gründen</button></form>' +
        '<form class="sec" data-form="beitreten"><h2>Mit Code beitreten</h2><label class="lb" for="fj_code">Familiencode</label><input class="input" id="fj_code" value="' + esc(fam.code) + '" placeholder="ABCD-EFGH-IJKL-MNOP" autocapitalize="characters" autocomplete="off" required><label class="lb" for="fj_me">Dein Name</label><input class="input" id="fj_me" value="' + esc(st.me.name) + '" maxlength="40" required autocomplete="given-name"><button class="btn primary gross voll"' + aus + '>Beitreten</button></form>' : '') + '</div>';
  }
  KA.view.familie = function () { return { title: 'Familie', nav: 'shop', html: vFamilie(), nach: qr }; };
  KA.view.beitreten = function (code) {
    fam.code = SY.fmtCode(SY.normCode(code)); var f = SY.state().family;
    if (f && f.id === SY.normCode(code)) { location.replace('#familie'); return null; }
    return { title: 'Familie beitreten', nav: 'shop', html: vFamilie() };
  };
  function qr() {
    var el = $('#qr'), link = SY.inviteLink(); if (!el || !link) return;
    window.DATEN.script('https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js').then(function () { el.innerHTML = ''; new window.QRCode(el, { text: link, width: 196, height: 196, colorDark: '#0b0c0f', colorLight: '#ffffff', correctLevel: window.QRCode.CorrectLevel.M }); }).catch(function () { el.innerHTML = '<p class="klein">Der QR-Code braucht eine Internetverbindung. Der Code darunter geht immer.</p>'; });
  }
  KA.act.einladen = function () { var st = SY.state(); KA.share('Kochatlas: ' + st.family.name, 'Komm in unsere Kochatlas-Familie „' + st.family.name + '“, dann haben wir eine gemeinsame Einkaufsliste. Code: ' + SY.fmtCode(st.family.id), SY.inviteLink()); };
  KA.act.linkkopieren = function () { KA.copy(SY.inviteLink(), 'Link kopiert'); };
  KA.act.verlassen = function (el) { if (!KA.confirm2(el, 'Wirklich verlassen? Nochmal tippen')) return; SY.leave(); KA.toast('Familie verlassen. Die Liste liegt jetzt nur auf diesem Gerät.'); KA.render('bleib'); };
  KA.submit.meinname = function () { SY.setMyName($('#meinname').value); KA.toast('Name gespeichert'); };
  KA.submit.famname = function () { SY.rename($('#famname').value); KA.toast('Name gespeichert'); };
  function los(job, gut) {
    fam.busy = true; fam.err = '';
    job.then(function (f) { fam.busy = false; fam.code = ''; KA.toast(gut(f)); if (KA.route()[0] === 'familie') KA.render(); else location.replace('#familie'); }).catch(function (e) { fam.busy = false; fam.err = e.message || 'Das hat nicht geklappt.'; KA.render('bleib'); });
  }
  KA.submit.gruenden = function () { los(SY.create($('#fc_name').value, $('#fc_me').value.trim()), function (f) { return 'Familie „' + f.name + '“ gegründet'; }); };
  KA.submit.beitreten = function () { los(SY.join($('#fj_code').value, $('#fj_me').value.trim()), function (f) { return 'Willkommen bei „' + f.name + '“'; }); };

  /* ---------- Änderungen vom Abgleich anzeigen ---------- */
  var sig = '';
  SY.on(function (st) {
    KA.navState();
    var s = JSON.stringify([st.checked, st.backends.server, st.status, st.items.map(function (x) { return [x.id, x.done, x.pending]; }), st.members.length, st.family && st.family.name, st.error]), p = KA.route()[0];
    if (s === sig) return; sig = s;
    if (p === 'einkauf') frisch();
    else if ((p === 'familie' || p === 'beitreten') && !(document.activeElement && document.activeElement.tagName === 'INPUT')) KA.render('bleib');
  });
})();
