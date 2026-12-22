/* Kochatlas – Rezeptseite, Anrichte-Plan, Anrichte-Schule und Favoriten */
(function () {
  'use strict';
  var KA = window.KA, S = KA.S, D = window.DATEN, I = KA.I, esc = KA.esc, $ = KA.$, $$ = KA.$$, CATS = window.CATS, DEV = window.DEVICES, SCH = window.SCHRITTE, M = window.MENGE, PLATE = window.PLATE;

  /* Zustand je Rezept, solange die App offen ist: Portionen, abgehakte Zutaten, Gerät, Stand des Anrichte-Plans */
  var ZU = {}, hier = null;
  function geraet(r) { var z = ZU[r.id]; if (z && z.dev && r.m[z.dev]) return z.dev; for (var i = 0; i < S.devices.length; i++) if (r.m[S.devices[i]]) return S.devices[i]; return r.devs[0]; }
  function zustand(r) { var z = ZU[r.id] = ZU[r.id] || { p: r.p, weg: {}, pi: -1, pa: -1 }; z.dev = geraet(r); return z; }
  KA.zustand = zustand;
  KA.aktuell = function () { return hier; };
  KA.vergiss = function (id) { delete ZU[id]; if (hier && hier.id === id) hier = null; };

  /* ---------- Portionen ---------- */
  function faktor(r, z) { return z.p / (r.p || 4); }
  /* Ohne Angabe in der Quelle (pe 2) wird vervielfacht statt in Portionen gerechnet */
  function portionText(r, z) {
    if (r.pe === 2) { var f = faktor(r, z); return f === 1 ? 'Ganzes Rezept' : '×' + M.frac(f); }
    var t = r.pu && z.p === r.p ? r.pu : z.p === 1 ? 'Portion' : /^Portionen/.test(r.pu || 'Portionen') ? 'Portionen' : r.pu;
    return (r.pe ? 'ca. ' : '') + M.frac(z.p) + ' ' + t;
  }
  function stueck(r, z) { return r.y ? '<p class="klein">Ergibt etwa ' + Math.max(1, Math.round(r.y * faktor(r, z))) + ' Stück</p>' : ''; }
  KA.act.por = function (el) {
    var r = hier; if (!r) return; var z = zustand(r), d = +el.dataset.d;
    if (r.pe === 2) { var L = [.5, 1, 1.5, 2, 3, 4], f = faktor(r, z), i = L.indexOf(f); if (i < 0) i = 1; z.p = r.p * L[Math.max(0, Math.min(L.length - 1, i + d))]; }
    else z.p = Math.max(1, Math.min(99, Math.round(z.p) + d));
    $('#zutaten').outerHTML = zutaten(r, z);
  };

  /* ---------- Zutaten ---------- */
  function zutaten(r, z) {
    var f = faktor(r, z);
    return '<section id="zutaten" class="zutaten"><h2>Zutaten</h2><div class="portionen"><button data-act="por" data-d="-1" aria-label="Weniger">' + I('minus') + '</button><b aria-live="polite">' + esc(portionText(r, z)) + '</b><button data-act="por" data-d="1" aria-label="Mehr">' + I('plus') + '</button></div>' + stueck(r, z) +
      '<ul class="zl">' + r.ing.map(function (l, i) {
        if (l[0] === '#') return '<li class="gr">' + esc(l.slice(1)) + '</li>';
        var x = M.split(l, f);
        return '<li><label><input type="checkbox" data-change="hab" data-i="' + i + '"' + (z.weg[i] ? ' checked' : '') + '><span class="kr">' + I('check') + '</span><span class="zt">' + (x.q ? '<b>' + esc(x.q) + '</b> ' : '') + esc(x.t) + '</span></label></li>';
      }).join('') + '</ul><button class="btn voll" data-act="einkaufen">' + I('cart') + 'Auf die Einkaufsliste</button><p class="klein">Hake ab, was du schon hast. Das kommt nicht auf die Liste.</p></section>';
  }
  KA.change.hab = function (el) { if (hier) zustand(hier).weg[el.dataset.i] = el.checked; };
  /* Zutaten eines Rezepts als Einkaufsposten, ohne Abgehaktes und ohne Leitungswasser */
  KA.einkaufPosten = function (r, p, weg) {
    var f = p / (r.p || 4);
    return r.ing.filter(function (l, i) { return l[0] !== '#' && !(weg && weg[i]) && M.kaufen(l); }).map(function (l) { var x = M.split(l, f); return { t: ((x.q ? x.q + ' ' : '') + x.t).slice(0, 200), from: r.n }; });
  };
  KA.act.einkaufen = function () {
    var r = hier; if (!r) return; var z = zustand(r), L = KA.einkaufPosten(r, z.p, z.weg);
    if (!L.length) { KA.toast('Alles abgehakt, nichts zu kaufen'); return; }
    window.SYNC.add(L); KA.toast(KA.anzahl(L.length, 'Zutat', 'Zutaten') + ' auf der Einkaufsliste');
  };

  /* ---------- Schritte ---------- */
  function werte(o) {
    var p = [], a = function (ic, t) { p.push('<span class="wert">' + I(ic) + t + '</span>'); };
    if (o.c != null) a('thermo', o.c === 'Varoma' ? 'Varoma' : o.c + ' °C');
    if (o.mo && SCH.MODES[o.mo]) a('fan', SCH.MODES[o.mo]);
    if (o.h && SCH.HEATS[o.h]) a('flame', SCH.HEATS[o.h]);
    if (o.s != null) a('gauge', o.s === 'teig' ? 'Teigstufe' : o.s === 'sanft' ? 'Sanftrührstufe' : 'Stufe ' + String(o.s).replace('.', ','));
    if (o.l) a('rotate', 'Linkslauf');
    if (o.k) a('thermo', 'Kern ' + o.k + ' °C');
    if (o.lvl) a('gauge', 'Stufe ' + esc(o.lvl));
    if (o.p) a('gauge', esc(o.p));
    if (o.w) a('bars', o.w + ' Watt');
    return p.join('');
  }
  function zeiten(o) { return o.tt || (SCH.secs(o) ? [SCH.secs(o)] : []); }
  KA.werte = function (o, label) {
    var w = werte(o) + zeiten(o).map(function (s) { return '<button class="wert uhr" data-act="timer" data-sec="' + s + '" data-label="' + esc(label) + '">' + I('timer') + SCH.fmtDur(s) + '</button>'; }).join('');
    return w ? '<div class="werte">' + w + '</div>' : '';
  };
  /* Name eines Timers: Nummer und Anfang des Schritts, damit bei mehreren Töpfen klar ist, welcher gemeint ist */
  KA.uhrName = function (s, i) { return 'Schritt ' + (i + 1) + ': ' + s.t.replace(/[.;:(].*$/, '').split(' ').slice(0, 7).join(' '); };
  function schritte(r, z) {
    var L = SCH.steps(r, z.dev), ph = '', m = r.m[z.dev];
    return (m.note ? '<p class="notiz">' + esc(m.note) + '</p>' : '') + '<ol class="schritte">' + L.map(function (s, i) {
      var h = s.ph && s.ph !== ph && L.some(function (x) { return x.ph !== s.ph; }) ? '<li class="ph-h"><h3>' + esc(s.ph) + '</h3></li>' : ''; ph = s.ph;
      return h + '<li class="schritt"><span class="nr">' + (i + 1) + '</span><button class="szene" data-act="szene" data-i="' + i + '" aria-label="Zeichnung ' + esc(window.ACTIONS[window.ANIM.norm(s.a)] || '') + ' noch einmal abspielen"></button><p>' + esc(s.t) + '</p>' + KA.werte(s.o, KA.uhrName(s, i)) + '</li>';
    }).join('') + '</ol>';
  }
  KA.act.geraet = function (el) {
    var r = hier; if (!r) return; var z = zustand(r); z.dev = el.dataset.dev;
    $$('.gt').forEach(function (b) { var on = b === el; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    $('#schritte').innerHTML = schritte(r, z); KA.szenen($('#schritte'), SCH.steps(r, z.dev), { item: SCH.item(r) });
    var t = $('#fakt-zeit'); if (t) t.textContent = zeitText(r, z);
  };
  function zeitText(r, z) { var t = r.m[z.dev].t || r.min; return t ? (r.te ? 'ca. ' : '') + SCH.fmtTime(t) : ''; }

  /* ---------- Anrichte-Plan ---------- */
  function teller(r, z) {
    var E = r.plate.els, i = z.pi;
    return '<div class="teller">' + PLATE.svg(r.plate, i, z.pa, i < E.length - 1 || i < 0) + '</div><div class="tellertext"><p>' + (i < 0 ? 'Leerer, vorgewärmter Teller. Die Zahlen am Rand sind Uhrzeiten: 12 Uhr ist oben, also gegenüber von dir.' : '<b>' + (i + 1) + ' von ' + E.length + ': ' + esc(E[i].t) + '</b><br>' + esc(E[i].how)) + '</p>' +
      '<div class="reihe-btn"><button class="btn" data-act="teller" data-i="' + (i - 1) + '"' + (i < 0 ? ' disabled' : '') + '>' + I('back') + 'Zurück</button>' + (i < E.length - 1 ? '<button class="btn primary" data-act="teller" data-i="' + (i + 1) + '" data-an="1">' + (i < 0 ? 'Anfangen' : 'Weiter') + I('next') + '</button>' : '<button class="btn" data-act="teller" data-i="-1">' + I('rotate') + 'Von vorn</button>') + '</div></div>';
  }
  KA.act.teller = function (el) {
    var r = hier; if (!r || !r.plate) return; var z = zustand(r); z.pi = Math.max(-1, Math.min(r.plate.els.length - 1, +el.dataset.i)); z.pa = el.dataset.an ? z.pi : -1;
    $('#teller').innerHTML = teller(r, z);
  };

  /* ---------- Seite ---------- */
  function details(r) {
    var z = [], q = function (t) { z.push('<p>' + t + '</p>'); };
    if (r.im) q(D.photoCredit(r.im));
    if (r.web) q('Rezept: <a href="' + esc(r.srcUrl) + '" target="_blank" rel="noopener">' + esc(r.on || r.n) + '</a> aus dem ' + (r.lang === 'de' ? 'deutschen Wikibooks-Kochbuch' : 'englischen Wikibooks Cookbook') + ', Lizenz CC BY-SA 4.0.');
    else if (r.src) q('Quelle: ' + esc(r.src));
    if (r.lang === 'en' && r.web) q('Mit einem Übersetzungsprogramm ins Deutsche übertragen, US-Maße umgerechnet (1 Tasse sind etwa 240 ml). Wenn dir eine Stelle seltsam vorkommt, hilft das verlinkte Original.');
    if (r.te || r.pe) q((r.te && r.pe ? 'Zeit und Portionen stehen' : r.te ? 'Die Zeit steht' : 'Die Portionszahl steht') + ' nicht in der Quelle und ' + (r.te && r.pe ? 'sind' : 'ist') + ' aus Schritten und Zutaten geschätzt.');
    if (r.web) q('Zeichnungen, Temperaturen und Timer liest die App aus dem Text ab.');
    if (r.price) q('Der Preis ist aus den Zutaten geschätzt, vom Discounter bis zur Markenware. Gewürze und Vorräte zählen anteilig.');
    return z.join('');
  }
  function seite(r) {
    var z = zustand(r), k = kosten(r), fav = S.favs.indexOf(r.id) >= 0, gek = (S.gekocht || {})[r.id];
    var kn = '<button class="rund" data-act="zurueck" aria-label="Zurück">' + I('back') + '</button><span class="rechts"><button class="rund" data-act="teilen" aria-label="Teilen">' + I('share') + '</button><button class="rund herzr' + (fav ? ' on' : '') + '" data-act="fav" data-id="' + esc(r.id) + '" aria-pressed="' + fav + '" aria-label="Favorit">' + I('heart') + '</button></span>';
    var info = [CATS[r.c] ? CATS[r.c].n : '', r.k].filter(Boolean).map(esc).join(' · ');
    var fakten = [zeitText(r, z) ? ['clock', '<span id="fakt-zeit">' + zeitText(r, z) + '</span>'] : 0, r.web ? 0 : ['bars', KA.AUFWAND[r.d]], KA.kost(r) ? [/^Veg/.test(KA.kost(r)) ? 'c_leaf' : /Fisch$/.test(KA.kost(r)) ? 'c_fish' : 'c_meat', KA.kost(r)] : 0].filter(Boolean);
    return '<article class="rezept' + (r.im ? '' : ' ohnefoto') + '"><div class="kopfbild">' + KA.foto(r, 900, true) + '<div class="bildknopf">' + kn + '</div>' + (r.im && /^[awcod]$/.test(r.im[4] || '') ? '<span class="bildtext">' + D.photoLabel(r.im) + '</span>' : '') + '</div>' +
      '<header class="rk"><p class="kicker">' + info + '</p><h1>' + esc(r.n) + '</h1>' + (r.desc ? '<p class="lead' + (r.desc.length > 240 ? ' kurz' : '') + '">' + esc(r.desc) + '</p>' + (r.desc.length > 240 ? '<button class="link mehr" data-act="mehrtext">Mehr lesen</button>' : '') : '') +
      '<ul class="fakten">' + fakten.map(function (f) { return '<li>' + I(f[0]) + f[1] + '</li>'; }).join('') + '</ul>' + k +
      '<div class="tun"><button class="btn primary gross" data-act="kochen">' + I('play') + 'Kochmodus</button><button class="btn gross" data-act="planen">' + I('calendar') + 'Einplanen</button></div>' +
      (gek && gek.length ? '<p class="klein gek">' + I('check') + 'Zuletzt gekocht am ' + new Date(gek[gek.length - 1]).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }) + (gek.length > 1 ? ', insgesamt ' + gek.length + '-mal' : '') + '</p>' : '') + '</header>' +
      '<div class="rsp"><div class="links">' + zutaten(r, z) + '</div><div class="mitte-r"><section><h2>Zubereitung</h2>' +
      (r.devs.length > 1 ? '<div class="gts" role="group" aria-label="Gerät wählen">' + r.devs.map(function (d) { var on = d === z.dev; return '<button class="gt' + (on ? ' on' : '') + '" data-act="geraet" data-dev="' + d + '" aria-pressed="' + on + '">' + I('d_' + d) + '<span>' + DEV[d].n + '<small>' + KA.zeitKurz(r.m[d].t) + '</small></span></button>'; }).join('') + '</div>' : '') +
      '<div id="schritte">' + schritte(r, z) + '</div></section>' +
      (r.plate ? '<section class="sec" id="anrichteplan"><h2>So wird angerichtet</h2><div id="teller">' + teller(r, z) + '</div></section>' : '') +
      (r.tips && r.tips.length ? '<section class="sec tipps"><h2>Tipps</h2><ul>' + r.tips.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></section>' : '') +
      (r.c === 'kreation' ? '<p class="notiz">Diese Kombination ist ausgedacht. Die einzelnen Techniken sind erprobt, das ganze Rezept wurde nicht in einer Testküche nachgekocht.</p>' : '') +
      '<section class="sec"><h2><label for="note">Meine Notizen</label></h2><textarea class="input" id="note" data-id="' + esc(r.id) + '" rows="3" placeholder="z. B. beim nächsten Mal weniger Salz">' + esc(S.notes[r.id] || '') + '</textarea></section></div></div>' +
      '<section class="sec" id="aehnlich"><h2>Ähnliche Rezepte</h2><div class="fuell"></div></section>' +
      '<details class="ueber"><summary>Über dieses Rezept</summary>' + details(r) + '<p class="reihe-btn">' + (r.own ? '<a class="btn sm" href="#bearbeiten-' + esc(r.id) + '">' + I('edit') + 'Bearbeiten</a>' : '<button class="btn sm" data-act="kopieren">' + I('edit') + 'Als eigenes Rezept anpassen</button>') + '</p></details></article>';
  }
  function kosten(r) { return r.price ? '<p class="preis"><b>' + KA.preis4(r.price) + '</b> für 4 Personen <span>' + KA.preis1(r.price) + ' pro Portion</span></p>' : ''; }
  function gemerkt(id) { S.recent = [id].concat(S.recent.filter(function (x) { return x !== id; })).slice(0, 16); KA.save('recent'); }

  KA.view.rezept = function (id) {
    var r = D.byId(id);
    if (!r) {
      hier = null;
      D.laden(id).then(function (x) { var p = KA.route(); if (p[1] !== id) return; if (x) KA.render('neu'); else fehlt('Rezept nicht gefunden', 'Der Link passt zu keinem Rezept in der App.'); }, function () { fehlt('Rezept nicht geladen', 'Prüf die Internetverbindung und versuch es noch einmal.', true); });
      return { title: 'Rezept', nav: 'explore', html: '<div class="lade"><span></span><i></i><i></i><i></i></div>' };
    }
    hier = r;
    return {
      title: r.n, nav: 'explore', cls: 'mitbild', html: seite(r), nach: function (v) {
        gemerkt(id);
        KA.szenen($('#schritte', v), SCH.steps(r, zustand(r).dev), { item: SCH.item(r) });
        KA.lazy($('#aehnlich .fuell', v), function () { return KA.reihe(D.aehnlich(r, 8)); }, { h: 232, k: 'a-' + id });
      }
    };
  };
  function fehlt(t, x, nochmal) { var v = $('#view'); if (v) v.innerHTML = KA.leer('info', t, x) + '<div class="mitte">' + (nochmal ? '<button class="btn primary" data-act="neuladen">Noch einmal versuchen</button>' : '') + '<a class="btn" href="#start">Zur Startseite</a></div>'; }
  KA.act.mehrtext = function (el) { el.previousElementSibling.classList.remove('kurz'); el.remove(); };
  KA.act.neuladen = function () { KA.render(); };
  KA.input.note = function (el) { if (el.value.trim()) S.notes[el.dataset.id] = el.value; else delete S.notes[el.dataset.id]; if (!KA.save('notes')) KA.toast('Notiz konnte nicht gespeichert werden (Speicher voll)'); };

  /* ---------- Teilen ---------- */
  KA.link = function (r) { return /^https?:$/.test(location.protocol) ? location.origin + location.pathname.replace(/[^/]*$/, '') + 'r/' + encodeURIComponent(r.id) + '.html' : location.href; };
  KA.rezeptText = function (r) {
    var z = zustand(r), f = faktor(r, z);
    return r.n + '\n\nZutaten (' + portionText(r, z) + '):\n' + r.ing.map(function (l) { if (l[0] === '#') return '\n' + l.slice(1) + ':'; var x = M.split(l, f); return '- ' + (x.q ? x.q + ' ' : '') + x.t; }).join('\n') + '\n\nZubereitung (' + DEV[z.dev].n + '):\n' + SCH.steps(r, z.dev).map(function (s, i) { return (i + 1) + '. ' + s.t; }).join('\n');
  };
  KA.act.teilen = function () {
    var r = hier; if (!r) return;
    KA.sheet('Rezept teilen', '<div class="wahlen"><button class="btn gross" data-act="teilelink">' + I('share') + (r.own ? 'Als Link mit dem ganzen Rezept' : 'Link senden') + '</button><button class="btn gross" data-act="teiletext">' + I('list') + 'Zutaten und Schritte als Text</button><button class="btn gross" data-act="drucken">' + I('print') + 'Drucken oder als PDF sichern</button></div>');
  };
  KA.act.teilelink = function () { var r = hier; if (!r) return; if (r.own) { KA.packen(ohneFoto(r)).then(function (c) { KA.sheetClose(); KA.share(r.n, '', location.origin + location.pathname + '#rezept-' + c); }); return; } KA.sheetClose(); KA.share(r.n, '', KA.link(r)); };
  KA.act.teiletext = function () { var r = hier; KA.sheetClose(); if (r) KA.share(r.n, KA.rezeptText(r)); };
  KA.act.drucken = function () { KA.sheetClose(); setTimeout(function () { window.print(); }, 60); };
  function ohneFoto(r) { var x = {}; ['n', 'desc', 'c', 'k', 'p', 'd', 'v', 'ing', 'prep', 'post', 'm', 'tips', 'src'].forEach(function (k) { if (r[k] != null) x[k] = r[k]; }); if (r.im && r.im[4] !== 'u') x.im = r.im; return x; }
  KA.ohneFoto = ohneFoto;

  /* ---------- Favoriten ---------- */
  KA.act.fav = function (el) {
    var id = el.dataset.id, i = S.favs.indexOf(id);
    if (i >= 0) S.favs.splice(i, 1); else S.favs.unshift(id);
    KA.save('favs'); $$('[data-act="fav"]').forEach(function (b) { if (b.dataset.id === id) { b.classList.toggle('on', i < 0); b.setAttribute('aria-pressed', i < 0); } });
    KA.toast(i < 0 ? 'Zu den Favoriten gelegt' : 'Aus den Favoriten entfernt'); KA.navState();
    if (KA.route()[0] === 'favoriten') KA.render('bleib');
  };
  KA.view.favoriten = function () {
    var fehlen = !D.WEB.ready && S.favs.some(function (id) { return id.indexOf('wb-') === 0; });
    if (fehlen) { D.whenIndex(function () { if (KA.route()[0] === 'favoriten') KA.render('bleib'); }); D.loadIndex().catch(function () {}); }
    var L = S.favs.map(D.kurz).filter(Boolean);
    return { title: 'Favoriten', nav: 'favs', html: '<h1 class="seite">Favoriten</h1>' + (L.length ? '<div class="raster">' + L.map(function (r) { return KA.card(r); }).join('') + '</div>' : fehlen ? '' : KA.leer('heart', 'Noch keine Favoriten', 'Tipp bei einem Rezept auf das Herz, dann liegt es hier.')) };
  };

  /* ---------- Anrichte-Schule ---------- */
  var SCHOOL = [
    { t: 'Die Uhr als Bauplan', n: 'Köche denken den Teller als Zifferblatt, 6 Uhr zeigt zu dir. Klassisch: Hauptzutat auf 6 Uhr, Stärke auf 10 Uhr, Gemüse auf 2 Uhr. So isst man vom Wichtigsten zuerst.',
      plan: { shape: 'round', els: [{ e: 'slices', x: 150, y: 200, n: 2, r: 22, col: '#5c2418', inner: '#cf5f55', t: '6 Uhr' }, { e: 'disc', x: 98, y: 116, r: 22, col: '#f2d48c', sear: '#c88832', t: '10 Uhr' }, { e: 'spheres', x: 202, y: 116, n: 6, r: 6, spread: 18, col: '#6aa84f', t: '2 Uhr' }] } },
    { t: 'Swoosh mit dem Löffel', n: 'Einen Klecks Püree setzen, den Löffelrücken mittig hineindrücken und in einem Zug durchziehen. Das Püree muss weich, aber nicht flüssig sein. Nicht nachbessern, ein zweiter Versuch auf einem frischen Teller sieht besser aus.',
      plan: { shape: 'round', els: [{ e: 'swoosh', x: 150, y: 156, len: 160, a: -12, w: 30, col: '#efe4c8' }] } },
    { t: 'Quenelle (Nocke) formen', n: 'Zwei-Löffel-Methode: Masse zwischen zwei Esslöffeln drei- bis viermal hin und her schaben, bis drei glatte Seiten entstehen. Ein-Löffel-Methode für Eis: Löffel in heißes Wasser tauchen und in einem Zug über die Oberfläche ziehen, bis sich die Nocke einrollt.',
      plan: { shape: 'round', els: [{ e: 'crumble', x: 150, y: 160, len: 90, n: 30, col: '#6b4430' }, { e: 'quenelle', x: 150, y: 150, size: 30, a: -25, col: '#fbf2da' }] } },
    { t: 'Punkte und Tropfen', n: 'Mit einer Spritzflasche oder einem Spritzbeutel. Senkrecht halten, drücken, kurz stoppen und abheben. Eine Reihe kleiner werdender Punkte im Bogen gibt Bewegung. Gele müssen glatt und frei von Luftblasen sein.',
      plan: { shape: 'round', els: [{ e: 'dots', x: 150, y: 150, n: 6, len: 150, size: 9, col: '#d3204d', curve: 18 }] } },
    { t: 'Ringform (Timbale)', n: 'Servierring auf den Teller stellen, füllen, mit dem Löffelrücken andrücken, glatt streichen und senkrecht nach oben abziehen. Ideal für Tatar, Risotto, Brunoise, Couscous.',
      plan: { shape: 'round', els: [{ e: 'ring', x: 150, y: 150, r: 42, col: '#a8323a', top: '#f3e0c0' }, { e: 'herbs', x: 150, y: 146, r: 20, n: 4 }] } },
    { t: 'Fächern', n: 'Fleisch oder Fisch quer zur Faser schneiden und die Scheiben leicht überlappend auslegen, Schnittfläche nach oben. So sieht man die Garstufe.',
      plan: { shape: 'round', els: [{ e: 'slices', x: 150, y: 150, n: 4, r: 22, a: -10, col: '#5a2016', inner: '#c45a50' }] } },
    { t: 'Höhe aufbauen', n: 'Komponenten übereinander statt nebeneinander: Basis, Hauptzutat, oben ein knuspriges Element (Chip, Tuile, Kräuter). Ein hoher Teller wirkt spannender als ein flacher.',
      plan: { shape: 'round', els: [{ e: 'pool', x: 150, y: 152, r: 40, col: '#eee3c9' }, { e: 'stack', x: 150, y: 150, r: 28 }, { e: 'shard', x: 160, y: 132, size: 44, a: 25, col: '#d7a457' }] } },
    { t: 'Ungerade Zahlen', n: 'Drei oder fünf Stück wirken ruhiger und natürlicher als zwei oder vier. Das gilt für Muscheln, Gnocchi, Tupfen und Garnituren.',
      plan: { shape: 'round', els: [{ e: 'disc', x: 112, y: 150, r: 18, col: '#f4ead6', sear: '#c98a3c', rep: 3, dx: 38, dy: -6 }] } },
    { t: 'Crumble und Sand als Linie', n: 'Streusel, Nüsse oder Kapernsand als Linie oder Halbmond streuen. Sie geben Knusper und eine Fläche, auf der Nocken nicht verrutschen.',
      plan: { shape: 'slate', els: [{ e: 'crumble', x: 150, y: 150, len: 210, n: 70, wide: 16, a: -8, col: '#5a3424' }] } },
    { t: 'Kräuter und Blüten', n: 'Mit der Pinzette setzen, nicht streuen. Nur was zum Gericht passt und essbar ist. Drei Blätter wirken edler als eine Handvoll.',
      plan: { shape: 'round', els: [{ e: 'block', x: 150, y: 150, w: 80, h: 34, rx: 10, col: '#f58f5c' }, { e: 'herbs', x: 150, y: 140, r: 26, n: 3 }, { e: 'flowers', x: 150, y: 150, n: 3, r: 34 }] } },
    { t: 'Soße richtig setzen', n: 'Soße neben oder unter die Hauptzutat, nie über eine knusprige Kruste oder Haut. Suppen und Sud im tiefen Teller am Tisch angießen.',
      plan: { shape: 'deep', els: [{ e: 'disc', x: 150, y: 150, r: 28, col: '#fbf8f1' }, { e: 'bowlfill', x: 150, y: 152, r: 80, col: 'rgba(238,170,90,.45)' }] } },
    { t: 'Freiraum und sauberer Rand', n: 'Maximal zwei Drittel des Tellers belegen, der Rand bleibt frei. Zum Schluss den Rand mit einem feuchten Tuch abwischen. Warme Gerichte auf vorgewärmten Tellern (60 °C), kalte auf gekühlten.',
      plan: { shape: 'round', els: [{ e: 'pool', x: 130, y: 160, r: 24, col: '#6e1f55' }, { e: 'slices', x: 160, y: 150, n: 3, r: 18, col: '#5a2016', inner: '#c45a50' }, { e: 'dots', x: 180, y: 110, n: 3, len: 40, size: 5, col: '#efe5cf' }] } }
  ];
  KA.view.anrichten = function () {
    return {
      title: 'Anrichte-Schule', nav: 'explore', html: '<h1 class="seite">Anrichte-Schule</h1><p class="lead">Mit diesen Techniken entstehen Teller im Restaurant. Tipp auf einen Teller, um ihn noch einmal entstehen zu sehen. Jedes Rezept der Sterneküche hat dazu einen eigenen Anrichte-Plan.</p><div class="schule">' +
        SCHOOL.map(function (s, i) { return '<section><button class="teller" data-act="schule" data-i="' + i + '" aria-label="' + esc(s.t) + ' abspielen">' + PLATE.svg(s.plan, s.plan.els.length - 1, -1, false) + '</button><h2>' + esc(s.t) + '</h2><p>' + esc(s.n) + '</p></section>'; }).join('') + '</div><section class="sec">' + KA.kopf('Zum Üben', '#entdecken', 'kategorie', ' data-c="sterne"') + '<div class="fuell"></div></section>',
      nach: function (v) { KA.lazy($('.sec .fuell', v), function () { return KA.reihe(KA.mische(D.own().filter(function (r) { return r.plate; }), KA.heute())); }, { h: 232 }); }
    };
  };
  KA.act.schule = function (el) {
    var s = SCHOOL[+el.dataset.i], k = 0, n = s.plan.els.length;
    var los = function () { el.innerHTML = PLATE.svg(s.plan, k, k, false); if (++k < n) setTimeout(los, 700); };
    el.innerHTML = PLATE.svg(s.plan, -1, -1, false); setTimeout(los, 250);
  };
})();
