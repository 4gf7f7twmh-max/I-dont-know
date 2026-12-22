/* Kochatlas – Service Worker: Die App startet auch ohne Internet und bei schlechter Verbindung sofort.
   Jede Datei steht mit ihrem Stand in der Adresse (?v=…). Gleiche Adresse heißt gleicher Inhalt, deshalb kommt sie aus dem Speicher.
   index.html wird immer frisch geholt; dauert das länger als anderthalb Sekunden, startet die gespeicherte Fassung. */
/* >>> eingetragen von tools/release.js */
const FASSUNG = "17a9150a";
const KERN = [
 "css/style.css?v=7d04b809",
 "css/scenes.css?v=6be15ae9",
 "js/devices.js?v=68d53121",
 "js/icons.js?v=5a918da1",
 "js/animations.js?v=17702ab9",
 "js/plating.js?v=badb0ce7",
 "js/mengen.js?v=a5835d96",
 "js/schritte.js?v=5d2c0a30",
 "data/01-fruehstueck.js?v=b830b25d",
 "data/02-suppen.js?v=d2df23dc",
 "data/03-pasta.js?v=79f20c6c",
 "data/04-fleisch.js?v=7fd81b8b",
 "data/05-fisch.js?v=9fcd1986",
 "data/06-veggie.js?v=99348d44",
 "data/07-beilagen-salate.js?v=11b0ca54",
 "data/08-snacks.js?v=7aedd4f0",
 "data/09-kuchen.js?v=e099a171",
 "data/10-brot.js?v=b184478f",
 "data/11-dessert.js?v=11aca2a1",
 "data/12-kreationen.js?v=b55a3bf9",
 "data/13-sterne.js?v=6f05ba55",
 "data/14-schnell.js?v=59b751ce",
 "data/15-kreationen-2.js?v=d0aa2ed8",
 "data/16-sterne-2.js?v=eafd48c5",
 "data/images.js?v=66d13e2c",
 "data/preise.js?v=4d379ef9",
 "js/kern.js?v=c432dded",
 "js/daten.js?v=9fd46997",
 "js/sync.js?v=d570efdb",
 "js/karten.js?v=6643a8c3",
 "js/start.js?v=cc7d06e1",
 "js/rezept.js?v=f6f49344",
 "js/kochen.js?v=afaf0b3e",
 "js/einkauf.js?v=6ab5ee2c",
 "js/meine.js?v=2f9032bd",
 "js/plan.js?v=f07600ed",
 "js/welt.js?v=b34c7ed6",
 "js/app.js?v=9080fe07",
 "config.js",
 "fonts/manrope.woff2",
 "fonts/big-shoulders.woff2",
 "icon.svg",
 "icon-180.png",
 "icon-192.png",
 "manifest.webmanifest"
];
const NACH = [
 "data/web/index.js?v=5df966c1",
 "data/web/suche.js?v=84b9bfc4",
 "js/prices.js?v=b4bea547",
 "data/web/chunk-00.js?v=7c4a0601",
 "data/web/chunk-01.js?v=5930f78d",
 "data/web/chunk-02.js?v=67b532b0",
 "data/web/chunk-03.js?v=4c1243de",
 "data/web/chunk-04.js?v=b827aac1",
 "data/web/chunk-05.js?v=bfd3d840",
 "data/web/chunk-06.js?v=46835dc8",
 "data/web/chunk-07.js?v=495b6c55",
 "data/web/chunk-08.js?v=b731bc66",
 "data/web/chunk-09.js?v=e2e55e79",
 "data/web/chunk-10.js?v=224d0034",
 "data/web/chunk-11.js?v=fa72efa9",
 "data/web/chunk-12.js?v=76915469",
 "data/web/chunk-13.js?v=bc91a728",
 "data/web/chunk-14.js?v=5b11982c",
 "data/web/chunk-15.js?v=686d1b52",
 "data/web/chunk-16.js?v=d1f5e1d4",
 "data/web/chunk-17.js?v=60e2c4c9"
];
/* <<< */
const CACHE = 'kochatlas-2', WARTEN = 1500, BASIS = new URL('./', location);
const adresse = u => new URL(u, BASIS).href, mitStand = u => new URL(u, BASIS).searchParams.get('v');

/* Stimmt der Inhalt mit dem Stand in der Adresse überein? Kurz nach dem Hochladen kann noch eine alte Datei ankommen, die darf nicht in den Speicher. */
async function echt(u, r) {
  const v = mitStand(u); if (!v || !self.crypto || !crypto.subtle) return true;
  const h = new Uint8Array(await crypto.subtle.digest('SHA-1', await r.arrayBuffer()));
  return [...h.slice(0, 4)].map(b => b.toString(16).padStart(2, '0')).join('') === v;
}

self.addEventListener('install', e => {
  /* Einzeln und nur, was fehlt: Bricht die Verbindung ab, macht der nächste Versuch dort weiter. Die Startseite kommt zuletzt,
     denn eine neue Startseite ohne ihre Dateien würde offline nicht laufen. */
  e.waitUntil(caches.open(CACHE).then(async c => {
    const da = new Set((await c.keys()).map(r => r.url)), offen = KERN.filter(u => !mitStand(u) || !da.has(adresse(u)));
    const holen = async () => {
      while (offen.length) {
        const u = offen.shift(); let r = await fetch(u, { cache: mitStand(u) ? 'default' : 'no-cache' });
        if (r.ok && !await echt(u, r.clone())) { r = await fetch(u, { cache: 'reload' }); if (!await echt(u, r.clone())) throw new Error('andere Fassung: ' + u); }
        if (!r.ok) throw new Error(r.status + ' ' + u);
        await c.put(u, r);
      }
    };
    await Promise.all([holen(), holen(), holen(), holen(), holen(), holen()]);
    const s = await fetch('./', { cache: 'no-cache' }); if (!s.ok || !(await s.clone().text()).includes("KA_FASSUNG = '" + FASSUNG + "'")) throw new Error('Startseite gehört zu einer anderen Fassung');
    await c.put('./', s); await self.skipWaiting();
  }));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE && k.startsWith('kochatlas-')) await caches.delete(k);
    const c = await caches.open(CACHE), gilt = new Set(['./', ...KERN, ...NACH].map(adresse));
    for (const r of await c.keys()) if (!gilt.has(r.url)) await c.delete(r);
    await self.clients.claim();
  })());
});

/* Startseite: Netz zuerst, nach kurzer Wartezeit die gespeicherte Fassung */
async function start() {
  const alt = await (await caches.open(CACHE)).match('./'), netz = fetch('./', { cache: 'no-cache' });
  if (!alt) return netz;
  return Promise.race([netz.then(r => r.ok ? r : alt, () => alt), new Promise(ok => setTimeout(ok, WARTEN, alt))]);
}
/* aus dem Speicher, sonst aus dem Netz und dann merken */
async function gespeichert(e, req) {
  const c = await caches.open(CACHE), da = await c.match(req, { ignoreVary: true }); if (da) return da;
  const r = await fetch(req);
  if (r.ok) { const probe = r.clone(), kopie = r.clone(); e.waitUntil(echt(req.url, probe).then(ok => ok && c.put(req, kopie)).catch(() => { /* Speicher voll: geht auch ohne */ })); }
  return r;
}
/* config.js darf man von Hand ändern: gespeicherte Fassung sofort, im Hintergrund die neue für den nächsten Start holen */
async function einstellungen(e, req) {
  const c = await caches.open(CACHE), da = await c.match(req, { ignoreVary: true }), neu = fetch(req, { cache: 'no-cache' }).then(async r => { if (r.ok) await c.put(req, r.clone()); return r; });
  if (!da) return neu;
  e.waitUntil(neu.catch(() => { /* offline */ })); return da;
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(BASIS.pathname)) return;
  const p = u.pathname.slice(BASIS.pathname.length);
  if (e.request.mode === 'navigate') {
    if (p === '' || p === 'index.html') e.respondWith(start());
    else if (p.startsWith('r/')) e.respondWith(fetch(e.request).catch(() => Response.redirect(BASIS.href + '#r-' + p.slice(2).replace(/\.html$/, ''))));
    return;
  }
  if (p === 'config.js') e.respondWith(einstellungen(e, e.request));
  else if (u.searchParams.has('v') || /^(fonts\/|icon|manifest)/.test(p)) e.respondWith(gespeichert(e, e.request));
});
