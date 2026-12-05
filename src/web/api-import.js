// Import über die Oberfläche: Chat-Exporte (JSON) und Dokumente (PDF/MD/TXT/Webseite).
import { chatExportImportieren } from '../import/chat-exporte.js';
import { dokumentImportieren } from '../import/dokumente.js';
import { muss } from './router.js';

export function routenImport(r) {
  r.post('/api/import/chat', ({ myzel: m, body: b, roh, query: q }) => {
    const daten = b.daten || (roh?.length && !b.projekt ? JSON.parse(roh.toString('utf8')) : null);
    const x = chatExportImportieren(m.gedaechtnis, muss(daten, 'daten'), { projekt: b.projekt || q.projekt || m.konfig.projekt });
    m.vektor.imHintergrund().catch(() => {});
    return x;
  });
  r.post('/api/import/dokument', async ({ myzel: m, body: b, roh, query: q }) => {
    const quelle = b.url ? b.url : { name: muss(q.name || b.name, 'name'), puffer: b.base64 ? Buffer.from(b.base64, 'base64') : roh };
    const n = await dokumentImportieren({ notizen: m.notizen, anhaenge: m.anhaenge }, quelle, { projekt: b.projekt || q.projekt || undefined });
    m.vektor.imHintergrund().catch(() => {});
    return n;
  });
}
