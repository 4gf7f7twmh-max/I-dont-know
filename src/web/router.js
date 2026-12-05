// Kleiner Router für node:http: Routen mit :parametern, JSON-Körper, einheitliche Fehler.
export class HttpFehler extends Error {
  constructor(status, meldung) { super(meldung); this.status = status; }
}

export class Router {
  constructor() { this.routen = []; }
  add(methode, muster, handler) {
    const namen = [];
    const re = new RegExp(`^${muster.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/:(\w+)/g, (_, n) => { namen.push(n); return '([^/]+)'; }).replace(/\*$/, '(.*)')}$`);
    if (muster.endsWith('*')) namen.push('rest');
    this.routen.push({ methode, re, namen, handler, muster });
    return this;
  }
  get(m, h) { return this.add('GET', m, h); }
  post(m, h) { return this.add('POST', m, h); }
  put(m, h) { return this.add('PUT', m, h); }
  delete(m, h) { return this.add('DELETE', m, h); }
  finde(methode, pfad) {
    let pfadPasst = false;
    for (const r of this.routen) {
      const m = r.re.exec(pfad);
      if (!m) continue;
      pfadPasst = true;
      if (r.methode !== methode) continue;
      const params = Object.fromEntries(r.namen.map((n, i) => [n, decodeURIComponent(m[i + 1])]));
      return { route: r, params };
    }
    return pfadPasst ? { falscheMethode: true } : null;
  }
}

/** Fehler aus den Modulen in HTTP-Status übersetzen. */
export function statusFuer(e) {
  if (e instanceof HttpFehler) return e.status;
  if (e.code === 'nicht_gefunden') return 404;
  if (e.code === 'konflikt' || e.code === 'vorhanden') return 409;
  if (e.code === 'keine_rechte') return 403;
  if (e.name === 'PfadFehler' || e.code === 'pfad' || e.code === 'ungueltig' || e.name === 'GedaechtnisFehler' || e.name === 'ZodError' || e instanceof SyntaxError) return 400;
  return 500;
}

export const zahl = (v, standard, max = 10_000) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.min(n, max) : standard; };
export const ja = (v) => v === true || v === '1' || v === 'true' || v === 'ja';
export function muss(wert, name) { if (wert == null || wert === '') throw new HttpFehler(400, `${name} fehlt`); return wert; }
