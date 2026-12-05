// Web-Server der Oberfläche: nur node:http, lauscht nur auf 127.0.0.1 (Standard 4747).
// Jede API-Anfrage braucht das Token aus ~/.myzel/web-schluessel im Header x-myzel-schluessel
// (timingSafeEqual). Host-Header muss localhost/127.0.0.1 sein (DNS-Rebinding), keine CORS-Freigaben.
import { createServer } from 'node:http';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { Router, HttpFehler, statusFuer } from './router.js';
import { Auftraege } from './auftraege.js';
import { routenKern } from './api-kern.js';
import { routenWissen } from './api-wissen.js';
import { routenGedaechtnis } from './api-gedaechtnis.js';
import { routenOrganisation } from './api-organisation.js';
import { routenAnhaenge, dateiAusliefern } from './api-anhaenge.js';
import { routenImport } from './api-import.js';
import { routenSicherung } from './api-sicherung.js';
import { routenErweiterung } from './api-erweiterung.js';
import { baueOberflaeche } from './oberflaeche.js';

const HIER = dirname(fileURLToPath(import.meta.url));
export const MAX_KOERPER = 110 * 1024 * 1024;
const SICHERHEIT = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'DENY',
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-origin',
  'x-myzel-dienst': 'myzel',
};
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";

export function ladeWebSchluessel(home) {
  const p = join(home, 'web-schluessel');
  if (existsSync(p)) { const s = readFileSync(p, 'utf8').trim(); if (s.length >= 32) return { schluessel: s, datei: p }; }
  const s = randomBytes(32).toString('hex');
  writeFileSync(p, `${s}\n`, { mode: 0o600 });
  return { schluessel: s, datei: p };
}

function gleich(a, b) {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length === y.length && timingSafeEqual(x, y);
}

export function erlaubterHost(host, port) {
  if (!host) return false;
  const h = String(host).toLowerCase();
  return [`127.0.0.1:${port}`, `localhost:${port}`, `[::1]:${port}`].includes(h);
}

function leseKoerper(req, max = MAX_KOERPER) {
  return new Promise((ok, fehler) => {
    const teile = [];
    let groesse = 0;
    req.on('data', (c) => { groesse += c.length; if (groesse > max) { fehler(new HttpFehler(413, 'Anfrage zu groß')); req.destroy(); } else teile.push(c); });
    req.on('end', () => ok(Buffer.concat(teile)));
    req.on('error', fehler);
  });
}

/**
 * @param {object} myzel  Objekt aus starteMyzel()
 * @param {{ port?: number, token?: string, host?: string }} opts
 */
export async function starteWeb(myzel, { port = myzel.konfig.web?.port ?? 4747, token = null } = {}) {
  const zustand = { myzel };
  const { schluessel, datei } = token ? { schluessel: token, datei: null } : ladeWebSchluessel(myzel.konfig.home);
  const auftraege = new Auftraege();
  const router = new Router();
  const neustart = async () => { zustand.myzel = await zustand.myzel.neustart(); zustand.myzel.hintergrundStarten(); return zustand.myzel; };
  for (const f of [routenKern, routenWissen, routenGedaechtnis, routenOrganisation, routenAnhaenge, routenImport, routenSicherung, routenErweiterung]) f(router, { neustart });

  let tatsaechlicherPort = port;
  const server = createServer(async (req, res) => {
    const senden = (status, koerper, kopf = {}) => {
      if (res.headersSent) return;
      const istPuffer = Buffer.isBuffer(koerper) || typeof koerper === 'string';
      const daten = istPuffer ? koerper : JSON.stringify(koerper);
      res.writeHead(status, { ...SICHERHEIT, 'cache-control': 'no-store', ...(istPuffer ? {} : { 'content-type': 'application/json; charset=utf-8' }), ...kopf });
      res.end(daten);
    };
    try {
      if (!erlaubterHost(req.headers.host, tatsaechlicherPort)) return senden(403, { fehler: 'Host nicht erlaubt' });
      const url = new URL(req.url, `http://${req.headers.host}`);
      const pfad = url.pathname;
      const herkunft = req.headers.origin;
      // Die Browser-Erweiterung (chrome-extension://…) darf nur /api/erweiterung/… erreichen, mit Schlüssel wie jede API-Anfrage.
      const vonErweiterung = /^chrome-extension:\/\/[a-p]{32}$/.test(herkunft || '') && pfad.startsWith('/api/erweiterung/');
      if (herkunft && !vonErweiterung && !erlaubterHost(herkunft.replace(/^https?:\/\//, ''), tatsaechlicherPort)) return senden(403, { fehler: 'Fremde Herkunft' });
      if (req.headers['sec-fetch-site'] === 'cross-site' && !vonErweiterung) return senden(403, { fehler: 'Fremde Herkunft' });

      if (req.method === 'GET' && (pfad === '/' || pfad === '/index.html')) {
        return senden(200, baueOberflaeche({ schluessel }), { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': CSP });
      }
      if (req.method === 'GET' && pfad === '/editor-bundle.js') {
        const p = join(HIER, 'editor-bundle.js');
        if (!existsSync(p)) return senden(404, { fehler: 'Editor nicht gebaut (npm run editor:bauen)' });
        return senden(200, readFileSync(p), { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'max-age=3600' });
      }
      if (req.method === 'GET' && pfad === '/favicon.svg') {
        return senden(200, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="5" fill="#5b8def"/><g stroke="#5b8def" stroke-width="2"><path d="M16 11V3M16 21v8M11 16H3M21 16h8M12.5 12.5 7 7M19.5 19.5 25 25M19.5 12.5 25 7M12.5 19.5 7 25"/></g></svg>', { 'content-type': 'image/svg+xml' });
      }
      if (req.method === 'GET' && pfad.startsWith('/datei/')) return dateiAusliefern(zustand.myzel, decodeURIComponent(pfad.slice(7)), url.searchParams.get('s'), senden);
      if (!pfad.startsWith('/api/')) return senden(404, { fehler: 'Nicht gefunden' });

      if (!gleich(req.headers['x-myzel-schluessel'], schluessel)) return senden(req.headers['x-myzel-schluessel'] ? 403 : 401, { fehler: 'Schlüssel fehlt oder falsch' });
      const treffer = router.finde(req.method, pfad);
      if (!treffer) return senden(404, { fehler: `Keine Route ${pfad}` });
      if (treffer.falscheMethode) return senden(405, { fehler: 'Methode nicht erlaubt' });
      let body = {}, roh = null;
      if (['POST', 'PUT', 'DELETE'].includes(req.method)) {
        roh = await leseKoerper(req);
        const typ = req.headers['content-type'] || '';
        if (typ.includes('application/json') && roh.length) {
          try { body = JSON.parse(roh.toString('utf8')); } catch { throw new HttpFehler(400, 'Ungültiges JSON'); }
        }
      }
      const c = { myzel: zustand.myzel, params: treffer.params, query: Object.fromEntries(url.searchParams), body, roh, req, auftraege, senden, neustart, zustand };
      const ergebnis = await treffer.route.handler(c);
      if (ergebnis === undefined) { if (!res.headersSent) senden(204, ''); return; }
      senden(200, ergebnis);
    } catch (e) {
      const status = statusFuer(e);
      senden(status, { fehler: e.message, code: e.code || null, ...(e.aktuelleRev ? { aktuelle_rev: e.aktuelleRev, aktueller_text: e.aktuellerText } : {}) });
    }
  });
  server.headersTimeout = 30_000;
  await new Promise((ok, fehler) => { server.once('error', fehler); server.listen(port, '127.0.0.1', ok); });
  tatsaechlicherPort = server.address().port;
  return {
    server, auftraege, zustand,
    port: tatsaechlicherPort,
    url: `http://127.0.0.1:${tatsaechlicherPort}`,
    schluessel, schluesselDatei: datei,
    async schliessen() {
      for (const a of auftraege.laufende()) auftraege.abbrechen(a.id);
      await new Promise((r) => { server.close(() => r()); server.closeAllConnections?.(); });
    },
  };
}
