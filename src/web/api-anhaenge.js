// Anhänge hochladen und signiert ausliefern (/datei/<Pfad>?s=<Signatur>, ohne Token, damit <img> funktioniert).
import { HttpFehler, muss } from './router.js';

export function routenAnhaenge(r) {
  r.post('/api/anhang', ({ myzel: m, query: q, roh, body: b }) => {
    const name = muss(q.name || b.name, 'name');
    const puffer = b.base64 ? Buffer.from(b.base64, 'base64') : roh;
    const a = m.anhaenge.speichern(name, puffer, { ordner: q.ordner || b.ordner });
    return { ...a, url: m.anhaenge.url(a.pfad) };
  });
  r.get('/api/anhang/url', ({ myzel: m, query: q }) => {
    const rel = m.anhaenge.finde(muss(q.ziel, 'ziel'));
    if (!rel) throw new HttpFehler(404, 'Anhang nicht gefunden');
    return { pfad: rel, url: m.anhaenge.url(rel) };
  });
}

export function dateiAusliefern(m, rel, signatur, senden) {
  if (!m.anhaenge.pruefeSignatur(rel, signatur)) return senden(403, { fehler: 'Signatur fehlt oder passt nicht' });
  let d;
  try { d = m.anhaenge.lesen(rel); } catch { return senden(400, { fehler: 'Ungültiger Pfad' }); }
  if (!d) return senden(404, { fehler: 'Datei nicht gefunden' });
  const typ = d.mime.startsWith('image/svg') ? 'text/plain; charset=utf-8' : d.mime; // SVG nie als Dokument ausliefern
  return senden(200, d.puffer, { 'content-type': typ, 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox", 'cache-control': 'private, max-age=300', 'content-disposition': d.mime === 'application/pdf' || d.mime.startsWith('image/') || d.mime.startsWith('audio/') || d.mime.startsWith('video/') ? 'inline' : 'attachment' });
}
