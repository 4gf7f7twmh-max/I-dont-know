/* Bedientest: öffnet die App im Handyformat und klickt sie durch wie ein Mensch. Braucht Playwright mit Chromium.
   Aufruf: node tests/app.test.js [name …]      ohne Namen laufen alle Abläufe, vier gleichzeitig
   KA_URL=https://… prüft eine veröffentlichte Fassung, KA_BILDER=ordner speichert von jedem Ablauf ein Endbild */
const path = require('path');
let pw; try { pw = require('playwright'); } catch (e) { console.log('Bedientest übersprungen: Playwright ist nicht installiert.'); process.exit(0); }
const BASIS = process.env.KA_URL || 'file://' + path.join(__dirname, '..', 'index.html');
const NUR = process.argv.slice(2);

const ok = (x, was) => { if (!x) throw new Error(was); };
const gleich = (a, b, was) => { if (a !== b) throw new Error(was + ': erwartet ' + JSON.stringify(b) + ', bekommen ' + JSON.stringify(a)); };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FAAhKDveksOjmAAAAAElFTkSuQmCC', 'base64');

/* Helfer je Seite */
function hilfen(p) {
  const h = {
    p,
    auf: async hash => { await p.goto(BASIS + hash); await p.waitForFunction(() => window.KA_BEREIT); },
    zu: async hash => { await p.evaluate(x => { location.hash = x; }, hash); await p.waitForTimeout(80); },
    index: () => p.waitForFunction(() => window.DATEN.WEB.ready, null, { timeout: 15000 }),
    text: s => p.locator(s).first().innerText(),
    zahl: s => p.locator(s).count(),
    tipp: s => p.locator(s).first().click(),
    ruhe: ms => p.waitForTimeout(ms || 120),
    hash: () => p.evaluate(() => location.hash),
    toast: async t => p.waitForFunction(x => { const e = document.querySelector('#toast'); return e.classList.contains('show') && e.textContent.includes(x); }, t, { timeout: 5000 }),
    da: s => p.waitForSelector(s, { timeout: 8000 })
  };
  return h;
}

const ABLAUF = {
  async start({ auf, index, zahl, text, da, p }) {
    await auf('#start'); await da('.reihe .card'); await index();
    ok(/Was kochen wir heute/i.test(await text('h1')), 'Überschrift der Startseite fehlt');
    ok(await p.locator('.tag b').first().innerText(), 'Rezept des Tages fehlt');
    await p.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } });
    ok(await zahl('.werk a') === 4, 'Werkzeuge fehlen');
    ok(await zahl('[data-k="welt"] .chip') > 20, 'Länder fehlen');
    /* Was weit weg ist, wird geleert: am Seitenende dürfen oben keine Karten mehr stehen */
    gleich(await zahl('[data-k="schnell"] .card'), 0, 'Obere Reihe wurde nicht freigegeben');
  },

  async suchen({ auf, index, text, da, p, tipp, ruhe, hash, zahl }) {
    await auf('#start'); await index();
    await p.fill('#homeq', 'Lasagne'); await p.press('#homeq', 'Enter'); await da('#erg .card');
    gleich(await hash(), '#entdecken', 'Suche öffnet Entdecken');
    ok(/Lasagne/i.test(await text('#erg .card h3')), 'Erster Treffer ist keine Lasagne');
    const vorher = await text('.anz');
    await tipp('[data-act="filter"]'); await tipp('#sheet [data-f="diet"][data-v="veg"]'); await ruhe();
    ok(await text('.anz') !== vorher, 'Filter ändert nichts');
    ok(/zeigen/.test(await text('#blattn')), 'Trefferzahl im Filterblatt fehlt');
    await tipp('#blattn'); ok(await p.locator('#sheet').isHidden(), 'Filterblatt bleibt offen');
    await tipp('[data-act="filterweg"][data-v="diet"]'); await ruhe(); gleich(await text('.anz'), vorher, 'Filter entfernt');
    await p.fill('#q', 'Zuchini'); await da('[data-act="meint"]'); await tipp('[data-act="meint"]'); await da('#erg .card'); ok(/Zucchini/i.test(await text('#erg .card h3')), 'Tippfehler nicht verbessert');
    await p.fill('#q', 'xqzvw'); await da('.leer'); ok(await zahl('[data-act="weltsuche"]') === 1, 'Ausweg bei null Treffern fehlt');
  },

  async zurueck({ auf, index, p, da, ruhe, hash }) {
    await auf('#entdecken'); await index(); await da('#erg .card');
    for (let i = 0; i < 9; i++) { await p.mouse.wheel(0, 900); await ruhe(90); }
    const y = await p.evaluate(() => scrollY); ok(y > 4000, 'Liste scrollt nicht (' + y + ')');
    const ziel = await p.evaluate(() => { const a = [...document.querySelectorAll('#erg .card h3 a')].find(x => { const b = x.getBoundingClientRect(); return b.top > 200 && b.top < 600; }); a.click(); return a.getAttribute('href'); });
    await da('.rezept'); gleich(await hash(), ziel, 'Karte öffnet Rezept'); gleich(await p.evaluate(() => scrollY), 0, 'Rezept beginnt oben');
    await p.goBack(); await da('#erg .card'); await ruhe(400);
    const y2 = await p.evaluate(() => scrollY); ok(Math.abs(y2 - y) < 60, 'Zurück landet bei ' + y2 + ' statt ' + y);
    ok(await p.locator('a[href="' + ziel + '"]').count() > 0, 'Karte nach Zurück nicht mehr da');
  },

  async rezept({ auf, text, tipp, zahl, ruhe, p, da, toast }) {
    await auf('#r-schnitzel'); await da('.schritt');
    const m1 = await text('.zl .zt'); await tipp('[data-act="por"][data-d="1"]'); const m2 = await text('.zl .zt'); ok(m1 !== m2, 'Portionen ändern die Mengen nicht');
    ok(/für 4 Personen/.test(await text('.preis')), 'Preis für 4 Personen fehlt'); ok(/pro Portion/.test(await text('.preis')), 'Preis pro Portion fehlt');
    const vor = await text('#schritte'); await p.locator('.gt').nth(1).click(); ok(await text('#schritte') !== vor, 'Gerätewechsel ändert die Schritte nicht');
    await tipp('.bildknopf [data-act="fav"]'); await toast('Favoriten'); gleich(await p.locator('.nav [data-nav="favs"] .zahl').innerText(), '1', 'Zähler der Favoriten');
    await p.fill('#note', 'Weniger Salz'); await ruhe(); await p.reload(); await da('#note'); gleich(await p.inputValue('#note'), 'Weniger Salz', 'Notiz nach Neuladen');
    await p.locator('#aehnlich').scrollIntoViewIfNeeded(); await da('#aehnlich .card'); ok(await zahl('#aehnlich .card') >= 4, 'Ähnliche Rezepte fehlen');
    await tipp('[data-act="teilen"]'); gleich(await zahl('#sheet .wahlen .btn'), 3, 'Auswahl beim Teilen'); await p.keyboard.press('Escape'); ok(await p.locator('#sheet').isHidden(), 'Escape schließt das Blatt nicht');
  },

  async internet({ auf, da, text, p, zahl }) {
    await auf('#r-wb-en-2209'); await da('.schritt');
    ok(/Wikibooks/.test(await p.locator('.ueber').textContent()), 'Quelle fehlt'); ok(await zahl('.zl li') > 2, 'Zutaten fehlen');
    await auf('#r-gibt-es-nicht'); await da('.leer'); ok(/nicht gefunden/i.test(await text('.leer h2')), 'Hinweis bei unbekanntem Rezept fehlt');
    await auf('#kochen-wb-en-2209'); await da('#cook .ct'); await p.locator('[data-act="cookzu"]').click(); await da('.rezept'); ok(await p.locator('#cook').isHidden(), 'Kochmodus bleibt offen');
  },

  async kochen({ auf, tipp, da, p, text, toast, hash, zahl, ruhe }) {
    await auf('#start'); await p.evaluate(() => { location.hash = '#r-carbonara'; }); await da('.tun'); await tipp('[data-act="kochen"]'); await da('#cook .ct');
    gleich(await hash(), '#kochen-carbonara', 'Adresse des Kochmodus');
    const n = +(await text('.ckt span')).match(/von (\d+)/)[1]; let uhr = false;
    for (let i = 1; i < n; i++) {
      if (!uhr && await zahl('#cook [data-act="timer"]')) { await tipp('#cook [data-act="timer"]'); uhr = true; await da('.uhr-k'); }
      await tipp('#cook [data-act="cookgeh"][data-d="1"]');
    }
    ok(uhr, 'Kein Timer im Rezept gefunden'); const t1 = await text('.uhr-k b'); await tipp('[data-act="timerplus"]'); ok(await text('.uhr-k b') !== t1, '+1 ändert den Timer nicht');
    await p.reload(); await da('#cook .ct'); ok(new RegExp('Schritt ' + n + ' von').test(await text('.ckt span')), 'Schritt nach Neuladen verloren'); ok(await zahl('.uhr-k') === 1, 'Timer nach Neuladen verloren');
    await tipp('[data-act="timerweg"]'); gleich(await zahl('.uhr-k'), 0, 'Timer beenden');
    await tipp('[data-act="cookfertig"]'); await da('.gek'); await toast('Guten Appetit'); ok(await p.locator('#cook').isHidden(), 'Kochmodus bleibt offen'); gleich(await hash(), '#r-carbonara', 'Nach dem Kochen zurück beim Rezept');
    await ruhe(100); ok(!await p.evaluate(() => JSON.parse(localStorage.getItem('ka_kochen'))), 'Beendetes Kochen bleibt als unterbrochen gemerkt');
  },

  async anrichten({ auf, da, tipp, text, zahl, p }) {
    await auf('#r-st-entenbrust'); await da('#teller svg'); ok(/Leerer/.test(await text('.tellertext')), 'Teller beginnt nicht leer');
    const n = await p.evaluate(() => RECIPES.find(r => r.id === 'st-entenbrust').plate.els.length);
    for (let i = 0; i < n; i++) await tipp('[data-act="teller"].primary');
    ok(new RegExp(n + ' von ' + n).test(await text('.tellertext')), 'Letzter Schritt des Anrichtens'); await tipp('[data-act="teller"][data-i="-1"]'); ok(/Leerer/.test(await text('.tellertext')), 'Von vorn');
    await auf('#anrichten'); gleich(await zahl('.schule section'), 12, 'Techniken der Anrichte-Schule');
  },

  async einkauf({ auf, p, tipp, toast, zahl, text, da, zu, ruhe }) {
    await auf('#r-carbonara'); await da('.zl'); const alle = await zahl('.zl input'); await p.locator('.zl label').first().click();
    await tipp('[data-act="einkaufen"]'); await toast('Einkaufsliste'); await zu('#einkauf'); await da('.el li');
    const n = await zahl('#eliste .el li'); ok(n >= alle - 3 && n < alle + 1, 'Anzahl auf der Liste (' + n + ' von ' + alle + ')');
    await p.fill('#neuposten', 'Milch, 6 Eier, 2,5 kg Mehl'); await p.press('#neuposten', 'Enter'); await ruhe(200);
    ok(/Kühlregal/.test(await text('#eliste')), 'Abteilungen fehlen'); ok(/2,5 kg/.test(await text('#eliste')), 'Komma in der Menge wurde als Trennzeichen gelesen');
    const offen = +(await text('.nav [data-nav="shop"] .zahl')); await tipp('[data-act="abhaken"]'); await ruhe(200); ok(+(await text('.nav [data-nav="shop"] .zahl')) < offen, 'Abhaken ändert den Zähler nicht'); ok(/Erledigt \(/.test(await text('#eliste')), 'Erledigte fehlen');
    await tipp('[data-act="alleweg"]'); await tipp('[data-act="alleweg"]'); await da('.leer'); gleich(await zahl('#eliste .el li'), 0, 'Liste leeren');
  },

  async teilen({ auf, p, da, tipp, text, zahl }) {
    await auf('#start');
    const liste = await p.evaluate(() => KA.packen([['400 g Spaghetti', 'Carbonara'], ['Milch']]));
    await auf('#liste-' + liste); await da('[data-act="listedazu"]'); ok(/2 Einträge/.test(await text('.lead')), 'Geteilte Liste'); await tipp('[data-act="listedazu"]'); await da('#eliste .el li'); gleich(await zahl('#eliste .el li'), 2, 'Übernommene Einträge');
    const rezept = await p.evaluate(() => KA.packen(KA.ohneFoto(RECIPES.find(r => r.id === 'carbonara'))));
    await auf('#rezept-' + rezept); await da('[data-act="uebernehmen"]'); await tipp('[data-act="uebernehmen"]'); await da('.rezept'); ok(/^#r-own-/.test(await p.evaluate(() => location.hash)), 'Geteiltes Rezept nicht übernommen');
    await auf('#rezept-zKaputt'); await da('.leer'); ok(/nicht lesbar/i.test(await text('.leer h2')), 'Hinweis bei kaputtem Link fehlt');
  },

  async plan({ auf, da, tipp, toast, zu, zahl, text, p, index, ruhe }) {
    await auf('#r-carbonara'); await da('.tun'); await tipp('[data-act="planen"]'); gleich(await zahl('.tagwahl button'), 14, 'Tage zur Auswahl'); await p.locator('.tagwahl button').nth(1).click(); await toast('morgen');
    await index(); await zu('#plan'); await da('.pl'); gleich(await zahl('.pl li'), 1, 'Eingeplantes Gericht');
    await tipp('[data-act="planvorschlag"]'); await ruhe(200); gleich(await zahl('.woche .pl li'), 7, 'Leere Tage füllen');
    await tipp('[data-act="planweg"]'); await ruhe(); gleich(await zahl('.woche .pl li'), 6, 'Gericht entfernen');
    await tipp('[data-act="plandazu"]'); await p.fill('#planq', 'Tiramisu'); await da('#planerg [data-act="planwahl"]'); await tipp('#planerg [data-act="planwahl"]'); await ruhe(); gleich(await zahl('.woche .pl li'), 7, 'Gericht für einen Tag gesucht');
    await tipp('[data-act="planeinkauf"]'); await toast('Einkaufsliste'); await zu('#einkauf'); await da('.el li'); ok(await zahl('#eliste .el li') > 20, 'Zutaten der Woche fehlen');
    await zu('#start'); await ruhe(200); ok(/Heute geplant/.test(await text('#view')), 'Geplantes fehlt auf der Startseite');
  },

  async reste({ auf, da, tipp, p, zahl, ruhe, text }) {
    await auf('#reste'); await tipp('[data-act="vorratdazu"][data-v="Eier"]'); await tipp('[data-act="vorratdazu"][data-v="Spinat"]'); await p.waitForFunction(() => window.DATEN.zutatenDa(), null, { timeout: 15000 }); await da('#resteliste .card'); await ruhe(200);
    ok(/2 von 2 verwendet/.test(await text('#resteliste .card')), 'Bester Treffer nutzt nicht beide Zutaten: ' + await text('#resteliste .card'));
    await tipp('[data-act="resteveg"]'); await ruhe(); ok(await zahl('#resteliste .card') > 3, 'Vegetarische Resteküche ist leer');
    await p.fill('#vorratneu', 'brokkoli'); await p.press('#vorratneu', 'Enter'); await ruhe(); gleich(await zahl('#vorrat .aktiv .chip'), 3, 'Eigene Zutat');
  },

  async editor({ auf, da, tipp, p, toast, text, zahl, zu, index, ruhe }) {
    await auf('#neu'); await tipp('[data-act="austext"]');
    await p.fill('#rtext', 'Omas Kartoffelsuppe\nFür 4 Personen\nZutaten:\n800 g Kartoffeln\n1 Zwiebel\n1 l Brühe\n200 ml Sahne\nZubereitung:\n1. Zwiebel würfeln und in Öl bei mittlerer Hitze 5 Minuten glasig dünsten.\n2. Kartoffeln und Brühe zugeben, 20 Minuten köcheln lassen.\n3. Pürieren und die Sahne einrühren.');
    await tipp('[data-act="textlesen"]'); await ruhe(200); gleich(await p.inputValue('#e_n'), 'Omas Kartoffelsuppe', 'Name aus dem Text'); gleich((await p.inputValue('#e_z')).split('\n').length, 4, 'Zutaten aus dem Text'); gleich(await p.inputValue('#e_c'), 'suppen', 'Kategorie aus dem Text');
    await p.setInputFiles('[data-change="foto"]', { name: 'suppe.png', mimeType: 'image/png', buffer: PNG }); await da('#e_bild img');
    await p.fill('#e_k', 'Deutschland'); await ruhe(800); ok(await p.evaluate(() => JSON.parse(localStorage.getItem('ka_entwurf')).n) === 'Omas Kartoffelsuppe', 'Entwurf wird nicht gemerkt');
    await tipp('[data-form="editor"] [type="submit"]'); await da('.rezept'); ok(/Omas Kartoffelsuppe/i.test(await text('h1')), 'Gespeichertes Rezept'); gleich(await zahl('.schritt'), 3, 'Schritte'); ok(await zahl('.uhr') >= 2, 'Timer aus dem Text'); ok(/€/.test(await text('.preis')), 'Preis für eigenes Rezept');
    await p.reload(); await da('.rezept'); ok(/^blob:/.test(await p.locator('.kopfbild img').getAttribute('src')), 'Eigenes Foto nach Neuladen fehlt');
    await zu('#entdecken'); await index(); await p.fill('#q', 'Omas Kartoffelsuppe'); await ruhe(500); ok(/Omas/i.test(await text('#erg .card h3')), 'Eigenes Rezept in der Suche');
    await zu('#meine'); await da('.card'); gleich(await zahl('.raster .card'), 1, 'Eigenes Rezept unter Meine');
    await p.locator('.raster .card h3 a').click(); await da('.ueber'); await p.locator('.ueber summary').click(); await p.locator('.ueber a[href^="#bearbeiten"]').click(); await da('#e_n'); await p.fill('#e_n', 'Omas beste Kartoffelsuppe'); await tipp('[data-form="editor"] [type="submit"]'); await da('.rezept'); ok(/beste/i.test(await text('h1')), 'Änderung gespeichert');
    await p.locator('.ueber summary').click(); await p.locator('.ueber a[href^="#bearbeiten"]').click(); await da('[data-act="loeschen"]'); await tipp('[data-act="loeschen"]'); await tipp('[data-act="loeschen"]'); await da('.leer'); gleich(await p.evaluate(() => JSON.parse(localStorage.getItem('ka_own')).length), 0, 'Rezept gelöscht');
  },

  async sicherung({ auf, p, da, tipp, zu, toast, zahl }) {
    await auf('#r-carbonara'); await da('.bildknopf'); await tipp('.bildknopf [data-act="fav"]'); await p.locator('.ueber summary').click(); await tipp('[data-act="kopieren"]'); await da('#e_n'); await p.fill('#e_n', 'Meine Carbonara'); await tipp('[data-form="editor"] [type="submit"]'); await da('.rezept');
    await zu('#meine'); await da('[data-act="sichern"]'); await p.evaluate(() => { KA.touch = false; });
    const [dl] = await Promise.all([p.waitForEvent('download'), tipp('[data-act="sichern"]')]); const datei = await dl.path(); const inhalt = require('fs').readFileSync(datei);
    await p.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await auf('#start'); await p.reload(); await zu('#meine'); await da('.leer');
    await p.setInputFiles('[data-change="einlesen"]', { name: 'sicherung.json', mimeType: 'application/json', buffer: inhalt }); await da('.raster .card'); await toast('übernommen');
    gleich(await p.evaluate(() => JSON.parse(localStorage.getItem('ka_favs')).join()), 'carbonara', 'Favoriten aus der Sicherung');
    await p.setInputFiles('[data-change="einlesen"]', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{kaputt') }); await toast('passt nicht');
  },

  async farben({ auf, tipp, p, zu, da }) {
    await auf('#start'); ok(!await p.evaluate(() => document.documentElement.classList.contains('dunkel')), 'Startet nicht hell'); await tipp('#farbe'); ok(await p.evaluate(() => document.documentElement.classList.contains('dunkel')), 'Dunkel schaltet nicht um');
    await p.reload(); ok(await p.evaluate(() => document.documentElement.classList.contains('dunkel')), 'Dunkel nach Neuladen verloren');
    await zu('#meine'); await da('[data-act="farbe"][data-v="auto"]'); await tipp('[data-act="farbe"][data-v="auto"]'); ok(!await p.evaluate(() => document.documentElement.classList.contains('dunkel')), 'Wie das Handy');
    await tipp('[data-act="meingeraet"][data-dev="tm"]'); ok(!(await p.evaluate(() => JSON.parse(localStorage.getItem('ka_devices')))).includes('tm'), 'Gerät abwählen');
  },

  /* Kein Text darf aus dem Bildschirm laufen, auch nicht auf einem kleinen iPhone */
  async breite({ auf, p, ruhe, zu, index }) {
    await p.setViewportSize({ width: 320, height: 568 }); await auf('#start'); await index();
    for (const h of ['#start', '#entdecken', '#r-carbonara', '#r-st-entenbrust', '#favoriten', '#einkauf', '#familie', '#meine', '#neu', '#anrichten', '#welt', '#plan', '#reste', '#kochen-carbonara']) {
      await zu(h); await ruhe(250);
      const zuBreit = await p.evaluate(() => { const b = document.documentElement.clientWidth, d = document.documentElement.scrollWidth; if (d <= b + 1) return ''; const e = [...document.querySelectorAll('#view *')].find(x => x.getBoundingClientRect().right > b + 1 && !x.closest('.reihe, .kats, .gts, .chips')); return d + ' statt ' + b + ' bei ' + (e ? e.tagName + '.' + e.className : '?'); });
      ok(!zuBreit, h + ' ist zu breit: ' + zuBreit);
    }
  }
};

(async () => {
  const b = await pw.chromium.launch({ args: ['--allow-file-access-from-files'] });
  const namen = Object.keys(ABLAUF).filter(n => !NUR.length || NUR.includes(n)); let fehler = 0; const start = Date.now();
  async function lauf(n) {
    const ctx = await b.newContext({ ...pw.devices['iPhone 13'], deviceScaleFactor: 1, colorScheme: 'light', locale: 'de-DE', acceptDownloads: true, serviceWorkers: 'block' });
    /* Fotos und fremde Dienste nicht laden: der Test soll überall gleich laufen */
    await ctx.route(/^https?:\/\//, r => BASIS.startsWith('http') && r.request().url().startsWith(new URL(BASIS).origin) ? r.continue() : r.request().resourceType() === 'image' ? r.fulfill({ contentType: 'image/png', body: PNG }) : r.abort());
    const p = await ctx.newPage(), js = []; p.setDefaultTimeout(8000); p.on('pageerror', e => js.push(e.message));
    const t = Date.now(); let f = '';
    try { await ABLAUF[n](hilfen(p)); if (js.length) f = 'JavaScript-Fehler: ' + js[0]; } catch (e) { f = e.message.split('\n').slice(0, 3).join(' ') + (js.length ? ' · JavaScript: ' + js[0] : ''); }
    if (process.env.KA_BILDER) await p.screenshot({ path: path.join(process.env.KA_BILDER, n + '.png') }).catch(() => {});
    if (f) fehler++; console.log((f ? 'FEHLER ' : 'ok     ') + n.padEnd(10) + ' ' + ((Date.now() - t) / 1000).toFixed(1) + ' s' + (f ? '  ' + f : '')); await ctx.close();
  }
  const rest = namen.slice(); await Promise.all([0, 1, 2, 3].map(async () => { while (rest.length) await lauf(rest.shift()); }));
  await b.close(); console.log(fehler ? fehler + ' von ' + namen.length + ' Abläufen mit Fehler' : 'Alle ' + namen.length + ' Abläufe in Ordnung (' + Math.round((Date.now() - start) / 1000) + ' s)'); process.exit(fehler ? 1 : 0);
})();
