/* Kochatlas – Meine Rezepte, Einstellungen, Sicherung, Rezept-Editor */
(function () {
  'use strict';
  var KA = window.KA, S = KA.S, D = window.DATEN, I = KA.I, esc = KA.esc, $ = KA.$, $$ = KA.$$, CATS = window.CATS, DEV = window.DEVICES, SCH = window.SCHRITTE;

  /* ================= Eigene Fotos: liegen als Bilddatei in der Datenbank des Browsers (IndexedDB), nicht im knappen localStorage ================= */
  var db = null; KA.fotos = {};
  function oeffnen() {
    if (db) return db;
    db = new Promise(function (ok, nein) {
      if (!window.indexedDB) return nein(new Error('keine Datenbank'));
      var q = indexedDB.open('kochatlas', 1);
      q.onupgradeneeded = function () { q.result.createObjectStore('fotos'); };
      q.onsuccess = function () { ok(q.result); }; q.onerror = q.onblocked = function () { nein(q.error || new Error('Datenbank gesperrt')); };
    });
    return db;
  }
  function tun(art, f) { return oeffnen().then(function (d) { return new Promise(function (ok, nein) { var t = d.transaction('fotos', art), r = f(t.objectStore('fotos')); t.oncomplete = function () { ok(r && r.result); }; t.onerror = t.onabort = function () { nein(t.error || new Error('Speicher voll')); }; }); }); }
  function blobAus(dataUrl) { var m = dataUrl.match(/^data:([^;,]+);base64,(.*)$/), b = atob(m[2]), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new Blob([a], { type: m[1] }); }
  function alsText(blob) { return new Promise(function (ok, nein) { var f = new FileReader(); f.onload = function () { ok(f.result); }; f.onerror = nein; f.readAsDataURL(blob); }); }
  function fotoSichern(id, dataUrl) { var b = blobAus(dataUrl); return tun('readwrite', function (s) { return s.put(b, id); }).then(function () { if (KA.fotos[id]) URL.revokeObjectURL(KA.fotos[id]); KA.fotos[id] = URL.createObjectURL(b); return 'idb:' + id; }); }
  function fotoWeg(id) { if (KA.fotos[id]) { URL.revokeObjectURL(KA.fotos[id]); delete KA.fotos[id]; } tun('readwrite', function (s) { return s.delete(id); }).catch(function () {}); }
  /* beim Start: Adressen der gespeicherten Fotos holen, alte Fotos aus dem localStorage umziehen */
  KA.fotosLaden = function () {   /* höchstens eine Sekunde warten: Safari öffnet die Datenbank manchmal gar nicht */
    return Promise.race([fotosHolen(), new Promise(function (ok) { setTimeout(ok, 1000); })]);
  };
  function fotosHolen() {
    if (!S.own.some(function (r) { return r.im && r.im[4] === 'u'; })) return Promise.resolve();
    var alt = S.own.filter(function (r) { return r.im && /^data:/.test(r.im[0]); });
    return Promise.all(alt.map(function (r) { return fotoSichern(r.id, r.im[0]).then(function (k) { r.im[0] = k; }); })).then(function () { if (alt.length) speichern(); return tun('readonly', function (s) { s.openCursor().onsuccess = function (e) { var c = e.target.result; if (!c) return; if (!KA.fotos[c.key]) KA.fotos[c.key] = URL.createObjectURL(c.value); c.continue(); }; return null; }); }).then(function () { D.reset(); });
  }
  /* eigene Rezepte ohne berechnete Felder sichern */
  function speichern() { var L = S.own.map(function (r) { var x = Object.assign({}, r); ['_n', 'devs', 'min', 'nf', 'kf', 'zf', 'sf', 'q'].forEach(function (k) { delete x[k]; }); return x; }); return KA.store.set('own', L); }
  KA.eigeneSichern = speichern;
  KA.eigenes = function (r) {
    var i = S.own.findIndex(function (x) { return x.id === r.id; }), alt = i >= 0 ? S.own[i] : null; delete r._n;
    if (i >= 0) S.own[i] = r; else S.own.push(r);
    if (!speichern()) { if (alt) S.own[i] = alt; else S.own.pop(); return false; }
    D.reset(); KA.vergiss(r.id); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    return true;
  };
  var neueId = function () { return 'own-' + Date.now().toString(36) + Math.floor(Math.random() * 36).toString(36); };

  /* ================= Meine Rezepte und Einstellungen ================= */
  function geraete() { return '<div class="geraete">' + Object.keys(DEV).filter(function (d) { return d !== 'kalt'; }).map(function (d) { var on = S.devices.indexOf(d) >= 0; return '<button class="gt' + (on ? ' on' : '') + '" data-act="meingeraet" data-dev="' + d + '" aria-pressed="' + on + '">' + I('d_' + d) + '<span>' + DEV[d].n + '</span></button>'; }).join('') + '</div>'; }
  KA.act.meingeraet = function (el) { var d = el.dataset.dev, i = S.devices.indexOf(d); if (i >= 0) S.devices.splice(i, 1); else S.devices.push(d); KA.save('devices'); el.classList.toggle('on', i < 0); el.setAttribute('aria-pressed', i < 0); };
  KA.view.meine = function () {
    var own = D.own().filter(function (r) { return r.own; });
    var html = '<div class="skopf"><h1 class="seite">Meine Rezepte</h1><a class="btn primary" href="#neu">' + I('plus') + 'Neu</a></div>' +
      (own.length ? '<div class="raster">' + own.map(function (r) { return KA.card(r); }).join('') + '</div>' : KA.leer('book', 'Noch keine eigenen Rezepte', 'Schreib eins auf oder füg den Text eines Rezepts ein. Technik, Temperatur und Timer liest die App aus dem Text.')) +
      '<section class="sec"><h2>Meine Geräte</h2><p class="klein">Danach richten sich Vorschläge und der Filter in Entdecken.</p>' + geraete() + '</section>' +
      '<section class="sec"><h2>Darstellung</h2><div class="chips">' + [['auto', 'Wie das Handy'], ['light', 'Hell'], ['dark', 'Dunkel']].map(function (t) { return '<button class="chip' + (S.theme === t[0] ? ' on' : '') + '" data-act="farbe" data-v="' + t[0] + '" aria-pressed="' + (S.theme === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div></section>' +
      '<section class="sec"><h2>Ohne Internet kochen</h2><p>Deine eigenen und die ' + window.RECIPES.length + ' Kochatlas-Rezepte gehen immer. ' + (S.offline ? 'Die Texte der übrigen Rezepte hält die App ebenfalls bereit.' : 'Die Texte der übrigen Rezepte (2,5 MB) kannst du dazu laden.') + ' Fotos brauchen weiter Internet.</p>' + (S.offline ? '' : '<p class="reihe-btn"><button class="btn" data-act="offline">' + I('download') + 'Alle Rezepttexte laden</button></p>') + '</section>' +
      '<section class="sec"><h2>Sichern und umziehen</h2><p>Die Datei enthält eigene Rezepte mit Fotos, Favoriten, Notizen, Wochenplan und Einstellungen. Alles davon liegt nur auf diesem Gerät.</p><div class="reihe-btn"><button class="btn" data-act="sichern">' + I('download') + 'Sicherung speichern</button><label class="btn">' + I('upload') + 'Sicherung einlesen<input type="file" accept="application/json,.json" data-change="einlesen" class="vh"></label></div></section>' +
      '<section class="sec"><h2>Quellen</h2><p class="klein">' + (D.WEB.ready ? KA.zahl(window.KA_WEB_INDEX.length) + ' Rezepte' : 'Die Internet-Rezepte') + ' stammen aus dem deutschen Wikibooks-Kochbuch und dem englischen Wikibooks Cookbook (Lizenz CC BY-SA 4.0). Jede Rezeptseite verlinkt das Original. Fotos kommen meist von Wikimedia Commons, Urheber und Lizenz stehen beim Rezept. Schriften: Manrope und Big Shoulders Display (SIL Open Font License).</p></section>';
    return { title: 'Meine Rezepte', nav: 'mine', html: html };
  };
  KA.act.farbe = function (el) { S.theme = el.dataset.v || (document.documentElement.classList.contains('dunkel') ? 'light' : 'dark'); KA.save('theme'); KA.farben(); if (KA.route()[0] === 'meine') KA.render('bleib'); };
  /* Welche Dateien der Internet-Rezepte fehlen noch im Speicher des Service Workers? */
  function fehlend() {
    var V = window.KA_V || {}, L = Object.keys(V).map(function (f) { return f + '?v=' + V[f]; });
    return Promise.all(L.map(function (u) { return caches.match(u).then(function (r) { return r ? '' : u; }); })).then(function (x) { return x.filter(Boolean); });
  }
  function holen(melden) {
    return fehlend().then(function (L) {
      var i = 0;
      return (function weiter() {
        if (melden) melden(i / L.length);
        return i >= L.length ? null : fetch(L[i]).then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(function () { i++; return weiter(); });
      })();
    });
  }
  var geht = function () { return 'serviceWorker' in navigator && navigator.serviceWorker.controller && window.caches; };
  KA.act.offline = function (el) {
    if (!geht()) { KA.toast('Das geht erst, wenn die Seite einmal neu geladen wurde'); return; }
    el.disabled = true;
    holen(function (a) { el.textContent = 'Lade ' + Math.round(a * 100 || 0) + ' %'; }).then(function () {
      S.offline = true; KA.save('offline'); el.innerHTML = I('check') + 'Alle Rezepttexte sind auf dem Gerät';
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    }).catch(function () { el.disabled = false; el.innerHTML = I('download') + 'Noch einmal versuchen'; KA.toast('Verbindung unterbrochen'); });
  };
  /* Wer einmal alles geladen hat, bekommt nach einer neuen Fassung die geänderten Texte von selbst */
  KA.offlineHalten = function () { if (S.offline && geht()) holen().catch(function () { /* beim nächsten Start */ }); };

  /* ---------- Sicherung ---------- */
  KA.act.sichern = function () {
    Promise.all(S.own.map(function (r) {
      var x = JSON.parse(JSON.stringify(r)); ['_n', 'devs', 'min', 'nf', 'kf', 'zf', 'sf', 'q'].forEach(function (k) { delete x[k]; });
      if (!x.im || !/^idb:/.test(x.im[0])) return x;
      return tun('readonly', function (s) { return s.get(r.id); }).then(function (b) { return b ? alsText(b) : ''; }).then(function (t) { if (t) x.im[0] = t; else delete x.im; return x; }, function () { delete x.im; return x; });
    })).then(function (L) {
      var o = { app: 'kochatlas', v: 2, vom: KA.tag(), recipes: L, favs: S.favs, notes: S.notes, gekocht: S.gekocht || {}, plan: S.plan, devices: S.devices, vorrat: S.vorrat };
      var blob = new Blob([JSON.stringify(o)], { type: 'application/json' }), name = 'kochatlas-' + KA.tag() + '.json', f = null;
      try { f = new File([blob], name, { type: 'application/json' }); } catch (e) {}
      if (KA.touch && f && navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f] }).catch(function () {}); return; }
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    });
  };
  function istRezept(r) { return r && typeof r.n === 'string' && r.n.trim() && r.m && typeof r.m === 'object' && Array.isArray(r.ing); }
  /* fremde Rezepte (Link, Datei) auf die bekannten Felder beschränken */
  function saeubern(r) {
    var text = function (s, n) { return String(s == null ? '' : s).slice(0, n); }, num = function (v, a, b, d) { v = +v; return v >= a && v <= b ? v : d; };
    var opt = function (o) { var x = {}; o = o || {}; ['t', 'sec', 'c', 's', 'k', 'w'].forEach(function (k) { if (typeof o[k] === 'number' && isFinite(o[k])) x[k] = o[k]; }); if (o.c === 'Varoma') x.c = 'Varoma'; if (/^(teig|sanft)$/.test(o.s)) x.s = o.s; if (SCH.MODES[o.mo]) x.mo = o.mo; if (SCH.HEATS[o.h]) x.h = o.h; if (o.l) x.l = true; if (o.lvl) x.lvl = text(o.lvl, 20); if (o.p) x.p = text(o.p, 40); if (Array.isArray(o.tt)) x.tt = o.tt.filter(function (n) { return typeof n === 'number' && n > 0; }).slice(0, 4); return x; };
    var schritte = function (L) { return (Array.isArray(L) ? L : []).filter(Array.isArray).slice(0, 60).map(function (s) { return [window.ACTIONS[s[0]] ? s[0] : 'prep', text(s[1], 1500), opt(s[2])]; }); };
    var o = { n: text(r.n, 120).trim(), desc: text(r.desc, 600), c: CATS[r.c] ? r.c : 'veggie', k: text(r.k, 60), p: num(r.p, 1, 99, 4), d: num(r.d, 1, 3, 1), v: num(r.v, 0, 2, 0), ing: r.ing.slice(0, 80).map(function (x) { return text(x, 220); }).filter(Boolean), prep: schritte(r.prep), post: schritte(r.post), tips: (Array.isArray(r.tips) ? r.tips : []).slice(0, 12).map(function (x) { return text(x, 600); }), m: {} };
    Object.keys(r.m).forEach(function (d) { if (DEV[d]) o.m[d] = { t: num(r.m[d].t, 1, 20000, 30), s: schritte(r.m[d].s) }; });
    if (r.src) o.src = text(r.src, 200);
    if (Array.isArray(r.im) && r.im.length === 5 && (/^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(r.im[0]) || /^[\w./%:,()~@!$&'*+;=-]+$/.test(r.im[0])) && !/^(idb|blob|javascript):/i.test(r.im[0])) o.im = r.im.map(function (x) { return String(x || ''); });
    return Object.keys(o.m).length ? o : null;
  }
  KA.saeubern = function (r) { return istRezept(r) ? saeubern(r) : null; };
  KA.change.einlesen = function (el) {
    var f = el.files[0]; if (!f) return;
    f.text().then(function (t) {
      var j = JSON.parse(t), L = Array.isArray(j) ? j : j.recipes || [], n = 0, jobs = [];
      if (!Array.isArray(L)) throw new Error('Format');
      L.forEach(function (r) {
        var x = KA.saeubern(r); if (!x) return; x.id = /^own-[a-z0-9]+$/.test(r.id) ? r.id : neueId() + n; x.own = true; n++;
        var fertig = function () { KA.eigenes(x); };
        jobs.push(x.im && /^data:/.test(x.im[0]) ? fotoSichern(x.id, x.im[0]).then(function (k) { x.im = [k, '', '', '', 'u']; }, function () {}).then(fertig) : Promise.resolve().then(fertig));
      });
      if (!Array.isArray(j)) {
        if (Array.isArray(j.favs)) { S.favs = S.favs.concat(j.favs.filter(function (x) { return typeof x === 'string' && S.favs.indexOf(x) < 0; })); KA.save('favs'); }
        [['notes', 'string'], ['gekocht', 'object'], ['plan', 'object']].forEach(function (k) { if (j[k[0]] && typeof j[k[0]] === 'object') { S[k[0]] = S[k[0]] || {}; Object.keys(j[k[0]]).forEach(function (id) { if (typeof j[k[0]][id] === k[1] && !S[k[0]][id]) S[k[0]][id] = j[k[0]][id]; }); KA.save(k[0]); } });
        if (Array.isArray(j.devices)) { S.devices = j.devices.filter(function (d) { return DEV[d]; }); KA.save('devices'); }
      }
      return Promise.all(jobs).then(function () { KA.render(); KA.toast(KA.anzahl(n, 'Rezept', 'Rezepte') + ' und die übrigen Daten übernommen'); });
    }).catch(function () { KA.toast('Die Datei passt nicht zu Kochatlas'); });
  };

  /* ================= Rezept aus Text ================= */
  var ZEILE = /^(?:[-•*·–]\s*)?(?:(?:ca\.|etwa)\s*)?(?:\d|[½¼¾⅓⅔⅛]|(?:eine?|etwas|je|halbe[rs]?|prise|bund|salz|pfeffer|öl|butter|zucker|mehl|eier)\b)/i;
  /* Name, Portionen, Zeit, Zutaten und Schritte aus eingefügtem Text lesen */
  KA.textRezept = function (t) {
    var L = String(t).replace(/\r/g, '').split('\n').map(function (x) { return x.replace(/\s+/g, ' ').trim(); }), o = { n: '', p: 0, t: 0, ing: [], s: [], desc: '' }, wo = '', m;
    L.forEach(function (x) {
      if (!x) return;
      if ((m = x.match(/(?:für|ergibt|reicht für)?\s*(?:ca\.\s*)?(\d{1,2})(?:\s*(?:-|–|bis)\s*\d+)?\s*(?:personen|portionen|pers\.|port\.)/i)) && x.length < 70) { o.p = o.p || +m[1]; if (!/zutat/i.test(x)) return; }
      if (/^(?:gesamt|koch|back|arbeits|zubereitungs)?zeit\b/i.test(x) || /^dauer\b/i.test(x)) { var d = SCH.dauern(SCH.fold(x)); if (d.length) { o.t = Math.max(o.t, Math.round(d.reduce(function (s, y) { return s + y.sec; }, 0) / 60)); return; } }
      if (/^(?:die\s)?zutaten\b/i.test(x)) { wo = 'z'; m = x.match(/^zutaten[^:]{0,40}:\s*(.+,.+)$/i); if (m) o.ing = o.ing.concat(m[1].split(/,\s*(?=\d|[½¼¾]|\D)/)); return; }
      if (/^(?:zubereitung|anleitung|so geht|schritte|arbeitsschritte|die zubereitung|und so)/i.test(x)) { wo = 's'; m = x.match(/^[^:]{3,20}:\s*(.{20,})$/); if (m) o.s.push(m[1]); return; }
      if (/^(?:tipps?|notiz|hinweis|nährwerte|kalorien|kategorie|schlagwörter|bewertung|drucken|teilen|speichern)\b/i.test(x)) { wo = /^(tipps?|hinweis)/i.test(x) ? 'x' : ''; if (wo === 'x' && x.length > 12) (o.tips = o.tips || []).push(x.replace(/^[^:]{3,8}:\s*/, '')); return; }
      if (!o.n) { o.n = x.replace(/^rezept:?\s*/i, '').slice(0, 120); return; }
      if (wo === 'x') { (o.tips = o.tips || []).push(x); return; }
      if (wo === 'z' || (!wo && ZEILE.test(x) && x.length < 70 && !/^\d+[.)]\s/.test(x))) { if (!wo) wo = ''; if (/:$/.test(x) || (/^(?:für|zum|zur) (?:de|di|da|be|ga)/i.test(x) && !/\d/.test(x))) o.ing.push('#' + x.replace(/:$/, '')); else o.ing.push(x.replace(/^[-•*·–]\s*/, '')); return; }
      if (wo === 's' || o.ing.length) { x = x.replace(/^(?:schritt\s*)?\d{1,2}\s*[.):]\s*/i, '').replace(/^[-•*]\s*/, ''); if (x) o.s.push(x); return; }
      o.desc = (o.desc ? o.desc + ' ' : '') + x;
    });
    if (o.s.length === 1 && o.s[0].length > 220) o.s = saetze(o.s[0], 200);
    else o.s = [].concat.apply([], o.s.map(function (x) { return x.length > 420 ? saetze(x, 260) : [x]; }));
    o.desc = o.desc.slice(0, 400);
    return o;
  };
  /* langen Text in Schritte aus ganzen Sätzen teilen */
  function saetze(t, max) { var S = t.match(/[^.!?]+(?:[.!?](?!\s+[A-ZÄÖÜ„]|$)[^.!?]*)*[.!?]*\s*/g) || [t], out = [], c = ''; S.forEach(function (x) { if (c && (c + x).length > max) { out.push(c.trim()); c = ''; } c += x; }); if (c.trim()) out.push(c.trim()); return out; }
  KA.saetze = saetze;

  /* ================= Editor ================= */
  var bild = null;       // Foto im Editor: [Adresse, …] wie in den Rezeptdaten
  function bildHTML() { return bild ? '<img src="' + esc(D.photoUrl(bild, 500)) + '" alt="Foto des Rezepts"><button type="button" class="btn sm" data-act="bildweg">' + I('trash') + 'Foto entfernen</button>' : ''; }
  function kleiner(file, cb) {
    var url = URL.createObjectURL(file), im = new Image();
    im.onload = function () { var s = Math.min(1, 1200 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); cb(c.toDataURL('image/jpeg', .8)); c.width = c.height = 0; };
    im.onerror = function () { URL.revokeObjectURL(url); KA.toast('Das Bild konnte nicht gelesen werden'); };
    im.src = url;
  }
  KA.change.foto = function (el) { var f = el.files[0]; if (!f) return; kleiner(f, function (d) { bild = [d, '', '', '', 'u']; $('#e_bild').innerHTML = bildHTML(); el.value = ''; }); };
  KA.act.bildweg = function () { bild = null; $('#e_bild').innerHTML = ''; };
  /* Schritt als Editorzeile: Technik nur dann in Klammern, wenn die App sie nicht selbst erkennt */
  function alsZeile(d) { return function (s) { var a = SCH.auto(s[1], d, 'de')[0]; return (a === s[0] ? '' : '[' + (window.ACTIONS[s[0]] || s[0]) + '] ') + s[1]; }; }
  function feld(id, label, inner, hilfe) { return '<div class="feld"><label class="lb" for="' + id + '">' + label + '</label>' + inner + (hilfe ? '<p class="klein">' + hilfe + '</p>' : '') + '</div>'; }
  function wahl(id, L, v) { return '<select class="input" id="' + id + '">' + L.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (String(x[0]) === String(v) ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select>'; }
  function bereich(d, m) { return '<fieldset class="gfeld" data-dev="' + d + '"><legend>' + I('d_' + d) + DEV[d].n + '</legend><textarea class="input e_s" rows="6" aria-label="Schritte für ' + DEV[d].n + '" placeholder="Ein Schritt pro Zeile">' + esc(m ? m.s.map(alsZeile(d)).join('\n') : '') + '</textarea><label class="zeitf">Gesamtzeit <input class="input e_t" type="number" inputmode="numeric" min="1" value="' + (m && m.t ? m.t : '') + '"> Minuten</label></fieldset>'; }
  var entwurf = null;    // aus Text, Link oder Kopie übernommenes Rezept für das nächste Öffnen von #neu
  function editor(r, id) {
    bild = r.im || null;
    var G = Object.keys(DEV), da = Object.keys(r.m || {});
    return '<form class="schmal editor" data-form="editor" data-id="' + esc(id || '') + '"><h1 class="seite">' + (id ? 'Rezept bearbeiten' : 'Neues Rezept') + '</h1>' +
      (id ? '' : '<button type="button" class="btn voll" data-act="austext">' + I('list') + 'Aus Text einfügen</button>') +
      feld('e_n', 'Name', '<input class="input" id="e_n" required maxlength="120" value="' + esc(r.n) + '">') +
      '<div class="feld"><span class="lb">Foto</span><div id="e_bild" class="ebild">' + bildHTML() + '</div><label class="btn">' + I('camera') + 'Foto auswählen<input type="file" accept="image/*" data-change="foto" class="vh"></label></div>' +
      feld('e_d', 'Kurz beschrieben', '<textarea class="input" id="e_d" rows="2" maxlength="600">' + esc(r.desc || '') + '</textarea>') +
      '<div class="zwei">' + feld('e_c', 'Kategorie', wahl('e_c', Object.keys(CATS).filter(function (c) { return c !== 'welt' && c !== 'kreation'; }).concat('kreation').map(function (c) { return [c, CATS[c].n]; }), r.c)) + feld('e_k', 'Land', '<input class="input" id="e_k" maxlength="60" value="' + esc(r.k || '') + '" placeholder="z. B. Italien">') + '</div>' +
      '<div class="zwei">' + feld('e_p', 'Portionen', '<input class="input" id="e_p" type="number" inputmode="numeric" min="1" max="99" value="' + (r.p || 4) + '">') + feld('e_a', 'Aufwand', wahl('e_a', [[1, 'Leicht'], [2, 'Mittel'], [3, 'Anspruchsvoll']], r.d || 1)) + '</div>' +
      feld('e_v', 'Ernährung', wahl('e_v', [[0, 'Mit Fleisch oder Fisch'], [1, 'Vegetarisch'], [2, 'Vegan']], r.v || 0)) +
      feld('e_z', 'Zutaten', '<textarea class="input" id="e_z" rows="9" required placeholder="400 g Spaghetti&#10;2 Knoblauchzehen&#10;#Für die Soße&#10;200 ml Sahne">' + esc((r.ing || []).join('\n')) + '</textarea>', 'Eine Zutat pro Zeile, die Menge vorne. Eine Zwischenüberschrift beginnt mit #.') +
      '<div class="feld"><span class="lb">Womit wird gekocht?</span><div class="chips" id="e_g">' + G.map(function (d) { var on = da.indexOf(d) >= 0; return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-act="egeraet" data-dev="' + d + '" aria-pressed="' + on + '">' + I('d_' + d) + DEV[d].n + '</button>'; }).join('') + '</div></div>' +
      '<div id="e_m">' + da.map(function (d) { return bereich(d, r.m[d]); }).join('') + '</div><p class="klein">Ein Schritt pro Zeile. Aus „25 Min“, „180 °C Umluft“, „Stufe 4“ oder „mittlere Hitze“ macht die App Timer und Einstellungen.</p>' +
      '<details class="feld"' + ((r.prep || []).length || (r.post || []).length || (r.tips || []).length ? ' open' : '') + '><summary>Vorbereitung, Fertigstellen und Tipps</summary>' + feld('e_vor', 'Vorbereitung, für alle Geräte gleich', '<textarea class="input" id="e_vor" rows="3">' + esc((r.prep || []).map(alsZeile('')).join('\n')) + '</textarea>') + feld('e_nach', 'Fertigstellen, für alle Geräte gleich', '<textarea class="input" id="e_nach" rows="3">' + esc((r.post || []).map(alsZeile('')).join('\n')) + '</textarea>') + feld('e_x', 'Tipps', '<textarea class="input" id="e_x" rows="3">' + esc((r.tips || []).join('\n')) + '</textarea>') + '</details>' +
      '<div class="reihe-btn efuss"><button class="btn primary gross" type="submit">' + I('check') + 'Speichern</button><a class="btn gross" href="' + (id ? '#r-' + esc(id) : '#meine') + '">Abbrechen</a>' + (id ? '<button type="button" class="btn leise" data-act="loeschen" data-id="' + esc(id) + '">Rezept löschen</button>' : '') + '</div></form>';
  }
  KA.view.neu = function () {
    var alt = entwurf ? null : KA.store.get('entwurf', null), r = entwurf || alt || { n: '', m: { herd: null }, c: 'fleisch', p: 4 }, html = editor(r, ''); entwurf = null;
    if (alt) html = html.replace('</h1>', '</h1><div class="notiz"><p>Dein angefangenes Rezept ist noch da.</p><button type="button" class="btn sm" data-act="entwurfweg">Verwerfen und neu anfangen</button></div>');
    return { title: 'Neues Rezept', nav: 'mine', html: html };
  };
  /* Angefangenes bleibt liegen, falls das Handy die Seite im Hintergrund schließt */
  var eT = null;
  document.addEventListener('input', function (e) {
    var f = e.target.closest && e.target.closest('[data-form="editor"]'); if (!f || f.dataset.id) return;
    clearTimeout(eT); eT = setTimeout(function () { if (!document.contains(f)) return; var r = lesen(f); if (r.n || r.ing.length || Object.keys(r.m).length) KA.store.set('entwurf', r); }, 600);
  });
  KA.act.entwurfweg = function (el) { if (!KA.confirm2(el, 'Wirklich verwerfen? Nochmal tippen')) return; KA.store.set('entwurf', null); KA.render(); };
  KA.view.bearbeiten = function (id) { var r = S.own.filter(function (x) { return x.id === id; })[0]; return { title: 'Rezept bearbeiten', nav: 'mine', html: r ? editor(r, id) : KA.leer('info', 'Rezept nicht gefunden', 'Es liegt nicht auf diesem Gerät.') }; };
  KA.act.egeraet = function (el) {
    var d = el.dataset.dev, on = !el.classList.contains('on'), f = $('#e_m [data-dev="' + d + '"]');
    if (!on && f && $('.e_s', f).value.trim() && !KA.confirm2(el, 'Schritte verwerfen?')) return;
    el.classList.toggle('on', on); el.setAttribute('aria-pressed', on); if (!on) el.innerHTML = I('d_' + d) + DEV[d].n, el.classList.remove('danger');
    if (on && !f) { var x = document.createElement('div'); x.innerHTML = bereich(d, null); $('#e_m').appendChild(x.firstChild); } else if (f) f.remove();
  };
  /* Eingaben des Editors als Rezept */
  function lesen(f) {
    var zeilen = function (id) { return $(id).value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }, id = f.dataset.id || neueId(), alt = S.own.filter(function (x) { return x.id === id; })[0];
    var r = { id: id, own: true, n: $('#e_n').value.trim(), desc: $('#e_d').value.trim(), c: $('#e_c').value, k: $('#e_k').value.trim(), p: Math.max(1, Math.min(99, +$('#e_p').value || 4)), d: +$('#e_a').value, v: +$('#e_v').value, ing: zeilen('#e_z'), prep: zeilen('#e_vor').map(function (l) { return SCH.auto(l, '', 'de'); }), post: zeilen('#e_nach').map(function (l) { return SCH.auto(l, '', 'de'); }), tips: zeilen('#e_x'), m: {} };
    if (alt && alt.src) r.src = alt.src; if (alt && alt.plate) r.plate = alt.plate;
    $$('#e_m .gfeld').forEach(function (g) {
      var d = g.dataset.dev, s = $('.e_s', g).value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean).map(function (l) { return SCH.auto(l, d, 'de'); }); if (!s.length) return;
      var t = +$('.e_t', g).value || Math.round(s.concat(r.prep, r.post).reduce(function (a, x) { return a + SCH.secs(x[2]) / 60; }, 0)) + 10; r.m[d] = { t: t, s: s };
    });
    return r;
  }
  KA.submit.editor = function (f) {
    var r = lesen(f), id = r.id, alt = S.own.filter(function (x) { return x.id === id; })[0];
    if (!Object.keys(r.m).length) { KA.toast('Es fehlt noch mindestens ein Schritt'); var e = $('.e_s'); if (e) e.focus(); return; }
    var jobs = [D.script('js/prices.js').then(function () { r.price = window.PRICE.estimate(r.ing, r.p); }, function () {})];
    if (bild && /^data:/.test(bild[0])) jobs.push(fotoSichern(id, bild[0]).then(function (k) { r.im = [k, '', '', '', 'u']; }, function () { r.im = bild; })); else if (bild) r.im = bild; else if (alt && alt.im && alt.im[4] === 'u') fotoWeg(id);
    Promise.all(jobs).then(function () {
      if (!KA.eigenes(r)) { KA.toast('Speichern nicht möglich. Der Speicher ist voll oder das Fenster privat.', 5000); return; }
      clearTimeout(eT); if (!f.dataset.id) KA.store.set('entwurf', null);
      KA.toast('Gespeichert'); location.replace('#r-' + id);
    });
  };
  KA.act.loeschen = function (el) { if (!KA.confirm2(el, 'Wirklich löschen? Nochmal tippen')) return; var id = el.dataset.id; S.own = S.own.filter(function (x) { return x.id !== id; }); speichern(); fotoWeg(id); D.reset(); KA.toast('Rezept gelöscht'); location.replace('#meine'); };
  KA.act.austext = function () { KA.sheet('Rezept aus Text', '<p>Kopier den Text eines Rezepts, etwa aus einer Nachricht oder von einer Webseite, und füg ihn hier ein.</p><textarea class="input" id="rtext" rows="10" placeholder="Name&#10;Zutaten&#10;400 g …&#10;Zubereitung&#10;…"></textarea><div class="reihe-btn"><button class="btn primary gross" data-act="textlesen">Übernehmen</button></div>'); $('#rtext').focus(); };
  KA.act.textlesen = function () {
    var o = KA.textRezept($('#rtext').value); if (!o.ing.length && !o.s.length) { KA.toast('Darin sind keine Zutaten oder Schritte zu erkennen'); return; }
    var alle = o.s.join(' ').toLowerCase(), d = /thermomix|mixtopf|varoma/.test(alle) ? 'tm' : /airfryer|heißluftfritteuse/.test(alle) ? 'airfryer' : /backofen|\bofen\b|backen|umluft/.test(alle) ? 'ofen' : /grillen|grillrost/.test(alle) ? 'grill' : /kochen|braten|köcheln|erhitzen|pfanne|topf/.test(alle) ? 'herd' : 'kalt', m = {};
    m[d] = { t: o.t || 0, s: o.s.map(function (x) { return SCH.auto(x, d, 'de'); }) };
    var c = /kuchen|torte|muffin|plätzchen|kekse|brownie/i.test(o.n) ? 'kuchen' : /suppe|eintopf/i.test(o.n) ? 'suppen' : /salat/i.test(o.n) ? 'salate' : /nudel|pasta|spaghetti|lasagne/i.test(o.n) ? 'pasta' : /brot|brötchen/i.test(o.n) ? 'brot' : 'fleisch';
    entwurf = { n: o.n, desc: o.desc, c: c, p: o.p || 4, d: 1, v: 0, ing: o.ing, m: m, tips: o.tips || [] };
    KA.sheetClose(); KA.render();
  };
  /* Internet- oder Kochatlas-Rezept als eigenes übernehmen und anpassen */
  KA.act.kopieren = function () { var r = KA.aktuell(); if (!r) return; var x = JSON.parse(JSON.stringify(KA.ohneFoto(r))); if (r.v > 2) x.v = 0; x.src = r.srcUrl ? 'nach „' + r.n + '“, ' + r.srcUrl + ' (CC BY-SA 4.0)' : r.src || 'nach „' + r.n + '“ aus Kochatlas'; entwurf = x; location.hash = '#neu'; };

  /* ---------- eigenes Rezept aus einem Link ---------- */
  var erhalten = null;
  KA.view.geteilt = function (code) {
    KA.auspacken(code).then(function (o) {
      erhalten = KA.saeubern(o); if (!erhalten) throw new Error('Der Link enthält kein Rezept.');
      if (KA.route()[0] !== 'geteilt') return; var r = erhalten;
      $('#view').innerHTML = '<div class="schmal"><p class="kicker">Rezept erhalten</p><h1 class="seite">' + esc(r.n) + '</h1>' + (r.desc ? '<p class="lead">' + esc(r.desc) + '</p>' : '') + '<p>' + KA.anzahl(r.ing.filter(function (x) { return x[0] !== '#'; }).length, 'Zutat', 'Zutaten') + ', für ' + KA.anzahl(r.p, 'Portion', 'Portionen') + ', ' + Object.keys(r.m).map(function (d) { return DEV[d].n; }).join(', ') + '</p><div class="reihe-btn"><button class="btn primary gross" data-act="uebernehmen">' + I('plus') + 'In meine Rezepte übernehmen</button></div></div>';
    }).catch(function (e) { $('#view').innerHTML = KA.leer('info', 'Link nicht lesbar', esc(e.message || 'Bitte noch einmal schicken lassen.')); });
    return { title: 'Rezept erhalten', nav: 'mine', html: '<div class="lade"><i></i><i></i><i></i></div>' };
  };
  KA.uebernehmen = function (r) { r.id = neueId(); r.own = true; return D.script('js/prices.js').then(function () { r.price = window.PRICE.estimate(r.ing, r.p); }, function () {}).then(function () { if (KA.eigenes(r)) { KA.toast('Liegt jetzt in „Meine Rezepte“'); location.replace('#r-' + r.id); } else KA.toast('Speichern nicht möglich'); }); };
  KA.act.uebernehmen = function () { if (erhalten) { var r = erhalten; erhalten = null; KA.uebernehmen(r); } };
})();
