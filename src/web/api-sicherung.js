// Sicherungen, Vollsicherungen, vorgemerktes Wiederherstellen, Export.
import { vollsicherungErstellen, vollsicherungen, vollsicherungVormerken, vorgemerkt, vormerkungAufheben } from '../sicherheit/vollsicherung.js';
import { muss, ja } from './router.js';

export function routenSicherung(r) {
  r.get('/api/sicherungen', ({ myzel: m }) => ({ einzeln: m.sicherung.liste(), voll: vollsicherungen(m.konfig.home), vorgemerkt: vorgemerkt(m.konfig.home) }));
  r.post('/api/sicherung', ({ myzel: m }) => m.sicherung.erstellen());
  r.post('/api/sicherung/voll', ({ myzel: m }) => vollsicherungErstellen({ g: m.gedaechtnis, home: m.konfig.home, vault: m.konfig.vault.ordner }));
  r.post('/api/wiederherstellen', ({ myzel: m, body: b }) => {
    if (b.voll) return vollsicherungVormerken(m.konfig.home, b.voll);
    const s = m.sicherung.liste().find((x) => x.name === muss(b.name, 'name oder voll'));
    if (!s) throw Object.assign(new Error('Sicherung nicht gefunden'), { code: 'nicht_gefunden' });
    return m.sicherung.vormerken(s.pfad);
  });
  r.delete('/api/wiederherstellen', ({ myzel: m }) => { vormerkungAufheben(m.konfig.home); return { aufgehoben: true }; });
  r.get('/api/export', ({ myzel: m, query: q, senden }) => {
    const x = m.sicherung.exportieren({ format: 'json', mitPrivat: ja(q.mitPrivat) });
    senden(200, x.text, { 'content-type': 'application/json; charset=utf-8', 'content-disposition': `attachment; filename="myzel-export-${new Date().toISOString().slice(0, 10)}.json"` });
  });
}
