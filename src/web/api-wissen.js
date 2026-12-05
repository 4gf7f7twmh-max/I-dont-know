// Routen für den Vault: Notizen, Versionen, Papierkorb, Canvas, Ansichten.
import { notizenSuchen } from '../wissen/notizsuche.js';
import { HttpFehler, zahl, ja, muss } from './router.js';

function notizOderFehler(m, ref) {
  const n = m.notizen.lesen(muss(ref, 'ref'));
  if (!n) throw new HttpFehler(404, `Notiz „${ref}“ nicht gefunden`);
  return n;
}

export function routenWissen(r) {
  r.get('/api/notizen', ({ myzel: m, query: q }) => m.notizen.liste({ ordner: q.ordner || undefined, projekt: q.projekt || undefined, limit: zahl(q.limit, 5000, 50_000), maxVertraulich: ja(q.privat) ? 'privat' : 'privat' }));
  r.get('/api/ordner', ({ myzel: m }) => m.notizen.ordnerListe());
  r.get('/api/notizen/suche', async ({ myzel: m, query: q }) => notizenSuchen({ g: m.gedaechtnis, vektor: m.vektor, notizen: m.notizen }, muss(q.q, 'q'), { limit: zahl(q.limit, 30, 200), projekt: q.projekt || undefined, maxVertraulich: 'privat' }));
  r.get('/api/notiz', ({ myzel: m, query: q }) => {
    const n = notizOderFehler(m, q.ref);
    m.organisation.geoeffnet(n.id);
    return { ...n, backlinks: m.notizen.backlinks(n.id) };
  });
  r.post('/api/notiz', ({ myzel: m, body: b }) => {
    const n = m.notizen.anlegen({ pfad: b.pfad, titel: b.titel, text: b.text, koerper: b.koerper || '', frontmatter: b.frontmatter || {}, ordner: b.ordner || '', projekt: b.projekt, vertraulich: b.vertraulich, herkunft: 'mensch', quelle: 'mensch' });
    m.vektor.imHintergrund().catch(() => {});
    return n;
  });
  r.put('/api/notiz', ({ myzel: m, body: b }) => {
    const n = m.notizen.speichern(muss(b.ref || b.id, 'ref'), muss(b.text ?? null, 'text'), { basisRev: b.basis_rev, herkunft: 'mensch', quelle: 'mensch', grund: b.grund || null });
    m.vektor.imHintergrund().catch(() => {});
    return n;
  });
  r.post('/api/notiz/ergaenzen', ({ myzel: m, body: b }) => m.notizen.ergaenzen(muss(b.ref, 'ref'), muss(b.text, 'text'), { herkunft: 'mensch', ueberschrift: b.ueberschrift }));
  r.post('/api/notiz/umbenennen', ({ myzel: m, body: b }) => m.notizen.umbenennen(muss(b.ref, 'ref'), muss(b.pfad, 'pfad'), { linksAnpassen: b.links !== false }));
  r.delete('/api/notiz', ({ myzel: m, query: q, body: b }) => ({ geloescht: m.notizen.loeschen(muss(q.ref || b.ref, 'ref')) }));
  r.get('/api/notiz/versionen', ({ myzel: m, query: q }) => m.notizen.versionen(muss(q.ref, 'ref')));
  r.get('/api/notiz/version/:id', ({ myzel: m, params }) => { const v = m.notizen.version(Number(params.id)); if (!v) throw new HttpFehler(404, 'Version nicht gefunden'); return v; });
  r.get('/api/notiz/backlinks', ({ myzel: m, query: q }) => m.notizen.backlinks(muss(q.ref, 'ref')));
  r.get('/api/platzhalter', ({ myzel: m }) => m.notizen.platzhalter());
  r.get('/api/papierkorb', ({ myzel: m }) => m.notizen.papierkorb());
  r.post('/api/papierkorb/wiederherstellen', ({ myzel: m, body: b }) => m.notizen.wiederherstellen(muss(b.pfad, 'pfad')));
  r.post('/api/abgleichen', ({ myzel: m }) => m.notizen.abgleichen() ?? { ok: true });

  r.get('/api/canvas', ({ myzel: m }) => m.canvasse.liste());
  r.get('/api/canvas/datei', ({ myzel: m, query: q }) => m.canvasse.lesen(muss(q.pfad, 'pfad')));
  r.put('/api/canvas/datei', ({ myzel: m, body: b }) => m.canvasse.speichern(muss(b.pfad, 'pfad'), muss(b.daten, 'daten'), { herkunft: 'mensch' }));
  r.post('/api/canvas', ({ myzel: m, body: b }) => m.canvasse.anlegen(muss(b.pfad, 'pfad'), b.daten || { nodes: [], edges: [] }));
  r.post('/api/canvas/umbenennen', ({ myzel: m, body: b }) => m.canvasse.umbenennen(muss(b.alt, 'alt'), muss(b.neu, 'neu')));
  r.delete('/api/canvas', ({ myzel: m, query: q }) => ({ geloescht: m.canvasse.loeschen(muss(q.pfad, 'pfad')) }));
  r.get('/api/canvas/versionen', ({ myzel: m, query: q }) => m.canvasse.versionen.liste(m.canvasse.pfad(muss(q.pfad, 'pfad')).rel));
  r.post('/api/canvas/wiederherstellen', ({ myzel: m, body: b }) => m.canvasse.wiederherstellen(muss(b.pfad, 'pfad'), Number(muss(b.version, 'version'))));

  r.get('/api/ansichten', ({ myzel: m }) => m.basen.liste());
  r.get('/api/ansicht', ({ myzel: m, query: q }) => m.basen.auswerten(muss(q.pfad, 'pfad'), { ansicht: q.ansicht }));
  r.get('/api/ansicht/text', ({ myzel: m, query: q }) => m.basen.lesen(muss(q.pfad, 'pfad')));
  r.put('/api/ansicht', ({ myzel: m, body: b }) => m.basen.speichern(muss(b.pfad, 'pfad'), muss(b.text ?? b.daten, 'text')));
  r.post('/api/ansicht', ({ myzel: m, body: b }) => m.basen.anlegen(muss(b.pfad, 'pfad'), b.daten));
}
