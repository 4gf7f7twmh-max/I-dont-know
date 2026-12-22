/* Offline-Speicher: Installation, Start ohne Netz, Update, abgebrochener oder falscher Download. Netz und Speicher sind nachgebaut. */
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto'), { root, gleich, ja, keine, ende } = require('./lader.js');
const ORT = 'https://app.test/I-dont-know/', sha = t => crypto.createHash('sha1').update(t).digest('hex').slice(0, 8);

/* eine Fassung der App: Dateien mit Stand, Startseite, sw.js mit passenden Listen */
function fassung(name, dateien, nach) {
  const V = f => f + '?v=' + sha(dateien[f]), kern = Object.keys(dateien).filter(f => !nach.includes(f));
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8').replace(/\/\* >>> .*? <<< \*\//s, 'const FASSUNG = ' + JSON.stringify(name) + ', KERN = ' + JSON.stringify(kern.map(V).concat('config.js')) + ', NACH = ' + JSON.stringify(nach.map(V)) + ';');
  return { name, sw, V, kern, seiten: Object.assign({ './': "<script>window.KA_FASSUNG = '" + name + "'</script>", 'config.js': 'cfg' }, dateien) };
}
const speicher = new Map();                                    // CacheStorage: Name → Map(Adresse → Antwort)
const netz = { an: true, warten: 0, seiten: {}, kaputt: null, n: 0 };
async function holen(req) {
  const u = new URL(typeof req === 'string' ? req : req.url, ORT); netz.n++;
  if (netz.warten) await new Promise(ok => setTimeout(ok, netz.warten).unref());
  const p = u.pathname.slice('/I-dont-know/'.length) || './'; if (!netz.an || netz.kaputt === p) throw new TypeError('offline');
  return netz.seiten[p] == null ? new Response('', { status: 404 }) : new Response(netz.seiten[p], { status: 200 });
}
const cache = m => ({ async match(r) { const x = m.get(new URL(typeof r === 'string' ? r : r.url, ORT).href); return x && x.clone(); }, async put(r, x) { m.set(new URL(typeof r === 'string' ? r : r.url, ORT).href, new Response(await x.arrayBuffer(), { status: x.status })); },
  async keys() { return [...m.keys()].map(url => ({ url })); }, async delete(r) { return m.delete(r.url); } });
const caches = { async open(n) { if (!speicher.has(n)) speicher.set(n, new Map()); return cache(speicher.get(n)); }, async keys() { return [...speicher.keys()]; }, async delete(n) { return speicher.delete(n); } };
function arbeiter(code) {
  const on = {}, self = { addEventListener(k, f) { on[k] = f; }, skipWaiting: async () => { self.bereit = true; }, clients: { claim: async () => {} }, crypto: crypto.webcrypto };
  vm.runInNewContext(code, { self, caches, fetch: holen, URL, Response, Set, Promise, setTimeout, Uint8Array, Error, crypto: crypto.webcrypto, location: new URL('sw.js', ORT) });
  const lauf = (typ, extra) => { const W = []; let r; on[typ](Object.assign({ waitUntil(p) { W.push(p); }, respondWith(p) { r = p; } }, extra)); return { W, r }; };
  return { self, install: () => Promise.all(lauf('install').W), activate: () => Promise.all(lauf('activate').W),
    async abruf(pfad, o) { const { W, r } = lauf('fetch', { request: Object.assign({ method: 'GET', mode: 'no-cors', url: new URL(pfad, ORT).href }, o) }); if (!r) return null; const x = await r; await Promise.all(W); return x; } };
}
const drin = p => [...(speicher.get('kochatlas-2') || new Map()).keys()].map(u => u.slice(ORT.length) || './').filter(x => !p || p.test(x));

(async () => {
  speicher.set('kochatlas-v12', new Map([['alt', 1]]));
  const A = fassung('aaa', { 'js/app.js': 'app 1', 'css/style.css': 'stil 1', 'data/web/chunk-00.js': 'paket 0', 'data/web/chunk-01.js': 'paket 1' }, ['data/web/chunk-00.js', 'data/web/chunk-01.js']);
  netz.seiten = A.seiten; const a = arbeiter(A.sw); await a.install(); await a.activate();
  gleich([a.self.bereit, drin().sort()], [true, ['./', 'config.js', A.V('css/style.css'), A.V('js/app.js')].sort()], 'nach der Installation liegt der Kern im Speicher'); gleich([...speicher.keys()], ['kochatlas-2'], 'Speicher der alten Fassung ist weg');
  await a.abruf(A.V('data/web/chunk-00.js')); await a.abruf(A.V('data/web/chunk-01.js')); ja(drin(/chunk/).length === 2, 'geöffnete Rezeptpakete bleiben im Speicher');

  netz.an = false;
  ja(/aaa/.test(await (await a.abruf('./', { mode: 'navigate' })).text()), 'Start ohne Internet'); gleich(await (await a.abruf(A.V('js/app.js'))).text(), 'app 1', 'Skript ohne Internet'); gleich(await (await a.abruf('config.js')).text(), 'cfg', 'Einstellungen ohne Internet');
  gleich((await a.abruf('r/carbonara.html', { mode: 'navigate' })).headers.get('location'), ORT + '#r-carbonara', 'geteilter Link ohne Internet');
  netz.an = true; netz.warten = 6000; let t = Date.now(); ja(/aaa/.test(await (await a.abruf('./', { mode: 'navigate' })).text()) && Date.now() - t < 2500, 'langsames Netz: gespeicherte Fassung nach anderthalb Sekunden'); netz.warten = 0;
  gleich([await a.abruf('api/households', {}), await a.abruf('js/app.js?v=1', { method: 'POST' }), await a.abruf('https://thumb.wikimedia.org/x.jpg')], [null, null, null], 'fremde Adressen, Schreibzugriffe und die Familien-Schnittstelle bleiben unberührt');

  /* neue Fassung: App und Paket 1 geändert, Paket 0 gleich */
  const B = fassung('bbb', { 'js/app.js': 'app 2', 'css/style.css': 'stil 1', 'data/web/chunk-00.js': 'paket 0', 'data/web/chunk-01.js': 'paket 1 neu' }, ['data/web/chunk-00.js', 'data/web/chunk-01.js']);
  netz.seiten = B.seiten; netz.kaputt = 'js/app.js'; const b = arbeiter(B.sw); let fehler = null; await b.install().catch(e => { fehler = e; });
  ja(fehler && !b.self.bereit, 'abgebrochenes Update wird nicht aktiv'); netz.an = false; ja(/aaa/.test(await (await a.abruf('./', { mode: 'navigate' })).text()) && (await (await a.abruf(A.V('js/app.js'))).text()) === 'app 1', 'nach dem Abbruch startet die alte Fassung vollständig'); netz.an = true; netz.kaputt = null;
  netz.seiten = Object.assign({}, B.seiten, { 'js/app.js': 'app 1' }); const b1 = arbeiter(B.sw); fehler = null; await b1.install().catch(e => { fehler = e; }); ja(fehler && !drin(/js\/app/).includes(B.V('js/app.js')), 'alter Inhalt unter neuer Adresse kommt nicht in den Speicher');
  netz.seiten = Object.assign({}, B.seiten, { './': A.seiten['./'] }); const b2 = arbeiter(B.sw); fehler = null; await b2.install().catch(e => { fehler = e; }); ja(fehler, 'alte Startseite bricht das Update ab');
  netz.seiten = B.seiten; const b3 = arbeiter(B.sw); netz.n = 0; await b3.install(); ja(netz.n <= 3, 'das Update lädt nur Geändertes (' + netz.n + ' Abrufe)'); await b3.activate();
  gleich(drin().sort(), ['./', 'config.js', B.V('css/style.css'), B.V('js/app.js'), B.V('data/web/chunk-00.js')].sort(), 'nach dem Update: neue Dateien da, veraltete weg, unveränderte Pakete behalten'); ja(/bbb/.test(await (await b3.abruf('./', { mode: 'navigate' })).text()), 'neue Startseite');
  netz.seiten = Object.assign({}, B.seiten, { 'config.js': 'neu' }); gleich([await (await b3.abruf('config.js')).text(), await (await b3.abruf('config.js')).text()], ['cfg', 'neu'], 'geänderte config.js gilt ab dem nächsten Start');
  netz.seiten = {}; ja((await b3.abruf('./', { mode: 'navigate' })).status === 200, 'Störung beim Anbieter (404): gespeicherte Fassung');
  ende('Offline-Speicher'); process.exit();
})();
