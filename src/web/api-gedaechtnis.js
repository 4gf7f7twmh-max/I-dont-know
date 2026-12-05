// Routen für Relevanz, Verdichtung, Wissenspflege-Vorschläge und Notizpflege.
import { relevanzDetails, relevanzSetzen } from '../gedaechtnis/gewichtung.js';
import { verdichtungVorschlagen, verdichtungAnwenden, verdichtungZuruecknehmen } from '../gedaechtnis/verdichtung.js';
import { faktErsetzen, zeitVerlauf } from '../gedaechtnis/zeit.js';
import { HttpFehler, zahl, muss } from './router.js';

export function routenGedaechtnis(r) {
  r.get('/api/relevanz/:id', ({ myzel: m, params }) => { const e = m.gedaechtnis.holen(params.id); if (!e) throw new HttpFehler(404, 'Eintrag nicht gefunden'); return relevanzDetails(m.gedaechtnis, e); });
  r.post('/api/relevanz/:id', ({ myzel: m, params, body: b }) => relevanzSetzen(m.gedaechtnis, params.id, muss(b.stufe, 'stufe')));
  r.get('/api/zeitverlauf/:id', ({ myzel: m, params }) => zeitVerlauf(m.gedaechtnis, params.id));
  r.post('/api/fakt-ersetzen', ({ myzel: m, body: b }) => faktErsetzen(m.gedaechtnis, muss(b.id, 'id'), { inhalt: muss(b.inhalt, 'inhalt'), titel: b.titel }, { ab: b.ab, quelle: 'mensch', herkunft: 'mensch' }));

  r.get('/api/verdichtung', async ({ myzel: m, query: q }) => verdichtungVorschlagen(m.gedaechtnis, { projekt: q.projekt || undefined, limit: zahl(q.limit, 10, 50), ki: m.ki }));
  r.post('/api/verdichtung', ({ myzel: m, body: b }) => verdichtungAnwenden(m.gedaechtnis, { vorschlag: b.vorschlag, quellen: b.quellen, titel: b.titel, inhalt: b.inhalt, quelle: 'mensch' }));
  r.post('/api/verdichtung/zuruecknehmen', ({ myzel: m, body: b }) => verdichtungZuruecknehmen(m.gedaechtnis, muss(b.id, 'id')));

  r.get('/api/wissen/vorschlaege', ({ myzel: m }) => m.pflege.vorschlaege());
  r.post('/api/wissen/vorschlaege/:id', async ({ myzel: m, params, body: b }) => m.pflege.vorschlagEntscheiden(params.id, !!b.annehmen));
  r.get('/api/wissen/letzte', ({ myzel: m }) => m.pflege.letzte);

  r.get('/api/pflege/bezuege', ({ myzel: m }) => m.notizpflege.offeneBezuege());
  r.post('/api/pflege/bezuege', ({ myzel: m, body: b }) => ({ neu: m.notizpflege.bezuegeVorschlagen({ limit: zahl(b.limit, 30, 200) }).length, offen: m.notizpflege.offeneBezuege() }));
  r.post('/api/pflege/bezug', ({ myzel: m, body: b }) => m.notizpflege.bezugEntscheiden(muss(b.a, 'a'), muss(b.b, 'b'), muss(b.entscheidung, 'entscheidung')));
  r.get('/api/pflege/duplikate', ({ myzel: m }) => m.notizpflege.offeneDuplikate());
  r.post('/api/pflege/duplikate', ({ myzel: m, body: b }) => ({ neu: m.notizpflege.duplikateFinden({ limit: zahl(b.limit, 30, 200) }).length, offen: m.notizpflege.offeneDuplikate() }));
  r.get('/api/pflege/duplikat', ({ myzel: m, query: q }) => m.notizpflege.duplikateVorschau(muss(q.a, 'a'), muss(q.b, 'b')));
  r.post('/api/pflege/duplikat', ({ myzel: m, body: b }) => m.notizpflege.duplikateZusammenfuehren(muss(b.a, 'a'), muss(b.b, 'b')));
  r.get('/api/pflege/regeln', ({ myzel: m }) => ({ regeln: m.notizpflege.regeln(), plan: m.notizpflege.probelauf() }));
  r.put('/api/pflege/regeln', ({ myzel: m, body: b }) => ({ regeln: m.notizpflege.regelnSetzen(muss(b.regeln, 'regeln')), plan: m.notizpflege.probelauf() }));
  r.post('/api/pflege/ausfuehren', ({ myzel: m }) => m.notizpflege.ausfuehren());
  r.get('/api/pflege/laeufe', ({ myzel: m, query: q }) => m.notizpflege.laeufeListe({ limit: zahl(q.limit, 30, 500) }));
  r.post('/api/pflege/rueckgaengig', ({ myzel: m, body: b }) => m.notizpflege.rueckgaengig(muss(b.id, 'id')));
  r.post('/api/pflege/canvas', async ({ myzel: m, body: b }) => m.notizpflege.canvasErzeugenKi({ thema: muss(b.thema, 'thema'), pfad: b.pfad }));
}
