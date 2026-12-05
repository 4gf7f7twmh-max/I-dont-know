// Kern-Routen: Status, Einträge, Suche, Fragen (Hintergrundaufträge), Agenten, Netz, Graph, Einstellungen.
import { APP_VERSION, leseEigeneKonfiguration, speichereKonfiguration } from '../konfiguration.js';
import { zerlegen, rat } from '../kern/ablaeufe.js';
import { speichernOhneDoppelte } from '../gedaechtnis/doppelte.js';
import { relevanzDetails } from '../gedaechtnis/gewichtung.js';
import { notizGraph, notizNachbarn } from '../wissen/graph.js';
import { baueNetz } from './netz.js';
import { HttpFehler, zahl, ja, muss } from './router.js';

const max = (q) => (ja(q.privat) ? 'privat' : 'intern');
const kurz = (e) => ({ id: e.id, art: e.art, titel: e.titel, projekt: e.projekt, quelle: e.quelle, vertraulich: e.vertraulich, status: e.status, tags: e.tags, geaendert_am: e.geaendert_am, erstellt_am: e.erstellt_am, ...(e.snippet ? { ausschnitt: e.snippet } : {}), ...(e.score != null ? { score: e.score } : {}), ...(e.wege ? { wege: e.wege } : {}) });
const ergebnisKurz = (r) => r && ({
  agent: r.agent, text: r.text, ausGedaechtnis: r.ausGedaechtnis, kategorie: r.kategorie, modell: r.modell, aufwand: r.aufwand, hinweise: r.hinweise,
  aufgabe: r.aufgabe && kurz(r.aufgabe), ergebnis: r.ergebnis && { ...kurz(r.ergebnis), inhalt: r.ergebnis.inhalt },
  quellen: (r.quellen || []).map((q) => ({ id: q.id, titel: q.titel, art: q.art, genannt: !!q.genannt })), versuche: r.versuche,
});

/** Geheimnisse aus der Konfiguration nie ausliefern. */
function oeffentlicheKonfig(k) {
  const { home, datenbank, ...rest } = k;
  return { ...rest, pfade: { home, datenbank, vault: k.vault?.ordner } };
}

export function routenKern(r, { neustart }) {
  r.get('/api/status', async ({ myzel: m }) => ({
    version: APP_VERSION, rolle: m.rolle, meldungen: m.meldungen, projekt: m.konfig.projekt,
    statistik: m.gedaechtnis.statistik(), notizen: m.notizen.statistik(), vektor: m.vektor.status(),
    ki: { verfuegbar: await m.ki.verfuegbar().catch(() => false), modell: m.ki.modell },
    pflege: m.pflege.letzte, vault: m.konfig.vault.ordner,
  }));

  r.get('/api/projekte', ({ myzel: m }) => m.gedaechtnis.projekte());
  r.get('/api/rollen', ({ myzel: m }) => Object.entries(m.konfig.rollen || {}).map(([name, x]) => ({ name, ...x })));

  r.get('/api/eintraege', ({ myzel: m, query: q }) => m.gedaechtnis.neueste({ limit: zahl(q.limit, 50, 1000), projekt: q.projekt || undefined, art: q.art || undefined, maxVertraulich: max(q) }).map(kurz));

  r.get('/api/suche', async ({ myzel: m, query: q }) => {
    const frage = muss(q.q, 'Suchtext q');
    const opts = { limit: zahl(q.limit, 20, 200), projekt: q.projekt || undefined, art: q.art || undefined, maxVertraulich: max(q) };
    const modus = q.modus || 'netz';
    const liste = modus === 'volltext' ? m.gedaechtnis.suchen(frage, opts)
      : modus === 'vektor' ? await m.vektor.vektorSuche(frage, opts)
        : modus === 'hybrid' ? await m.vektor.hybrid(frage, opts)
          : await m.vektor.netzHybrid(frage, { ...opts, stichtag: q.stichtag || undefined });
    return { modus, treffer: liste.map(kurz) };
  });

  r.get('/api/eintrag/:id', ({ myzel: m, params }) => {
    const g = m.gedaechtnis;
    const e = g.holen(params.id);
    if (!e) throw new HttpFehler(404, 'Eintrag nicht gefunden');
    const verknuepfungen = g.verknuepfungenVon(e.id).map((k) => {
      const anderes = g.holen(k.richtung === 'aus' ? k.zu_id : k.von_id);
      return { ...k, mit: anderes ? kurz(anderes) : null };
    });
    return { ...e, relevanz: relevanzDetails(g, e), verknuepfungen, pfad: m.notizen.zeile(e.id)?.pfad || null };
  });

  r.post('/api/eintrag', ({ myzel: m, body: b }) => {
    const x = speichernOhneDoppelte(m.gedaechtnis, { art: b.art || 'fakt', titel: muss(b.titel, 'titel'), inhalt: b.inhalt || '', projekt: b.projekt || m.konfig.projekt, tags: b.tags || [], vertraulich: b.vertraulich || 'intern', quelle: 'mensch', metadaten: b.metadaten || {} });
    m.vektor.imHintergrund().catch(() => {});
    return { ...kurz(x.eintrag), doppelt: x.doppelt };
  });

  r.put('/api/eintrag/:id', ({ myzel: m, params, body: b }) => {
    const felder = Object.fromEntries(['titel', 'inhalt', 'tags', 'status', 'projekt', 'vertraulich', 'metadaten'].filter((k) => b[k] !== undefined).map((k) => [k, b[k]]));
    const e = m.gedaechtnis.aktualisieren(params.id, felder, { basisRev: b.basis_rev, herkunft: 'mensch' });
    m.vektor.imHintergrund().catch(() => {});
    return kurz(e);
  });

  r.delete('/api/eintrag/:id', ({ myzel: m, params }) => {
    const e = m.gedaechtnis.holen(params.id);
    if (!e) throw new HttpFehler(404, 'Eintrag nicht gefunden');
    if (e.art === 'notiz') m.notizen.loeschen(e.id); else m.gedaechtnis.loeschen(e.id, { herkunft: 'mensch' });
    return { geloescht: e.id };
  });

  r.post('/api/verknuepfung', ({ myzel: m, body: b }) => m.gedaechtnis.verknuepfen(muss(b.von, 'von'), muss(b.zu, 'zu'), b.beziehung || 'verwandt', { herkunft: 'mensch', grund: b.grund || null }));
  r.delete('/api/verknuepfung', ({ myzel: m, body: b, query: q }) => ({ entfernt: m.gedaechtnis.entknuepfen(b.von || q.von, b.zu || q.zu, b.beziehung || q.beziehung || 'verwandt') }));
  r.post('/api/verknuepfung/status', ({ myzel: m, body: b }) => { m.gedaechtnis.verknuepfungStatusSetzen(b.von, b.zu, b.beziehung || 'verwandt', muss(b.status, 'status')); return m.gedaechtnis.verknuepfung(b.von, b.zu, b.beziehung || 'verwandt'); });

  // Fragen laufen als Hintergrundauftrag
  r.post('/api/frage', ({ myzel: m, body: b, auftraege }) => {
    const aufgabe = muss(String(b.aufgabe || b.frage || '').trim(), 'aufgabe');
    const basis = { aufgabe, projekt: b.projekt || undefined, privat: !!b.privat };
    if (b.ablauf === 'zerlegen') return auftraege.starten('zerlegen', ({ signal, melde }) => zerlegen(m.kern, { ...basis, signal, beiSchritt: (s) => melde({ schritt: s.titel || s.aufgabe, rolle: s.rolle }) }));
    if (b.ablauf === 'rat') return auftraege.starten('rat', ({ signal }) => rat(m.kern, { ...basis, agenten: b.agenten, richter: b.richter, signal }));
    return auftraege.starten('frage', async ({ signal }) => ergebnisKurz(await m.kern.frage({ ...basis, agent: b.agent || null, rolle: b.rolle || null, modell: b.modell, aufwand: b.aufwand, neu: !!b.neu, antwort: b.antwort, signal, mitVorwissen: b.vorwissen !== false })));
  });
  r.get('/api/auftrag/:id', ({ auftraege, params }) => { const a = auftraege.stand(params.id); if (!a) throw new HttpFehler(404, 'Auftrag nicht gefunden'); return a; });
  r.post('/api/auftrag/:id/abbrechen', ({ auftraege, params }) => ({ abgebrochen: auftraege.abbrechen(params.id) }));
  r.get('/api/auftraege', ({ auftraege }) => auftraege.laufende());
  r.get('/api/vorwissen', async ({ myzel: m, query: q }) => m.kern.vorwissen ? m.kern.vorwissen(muss(q.aufgabe, 'aufgabe'), { projekt: q.projekt }) : []);

  r.get('/api/agenten', async ({ myzel: m }) => {
    const out = [];
    for (const [name, a] of m.adapter) {
      out.push({ ...a.info(), name, verfuegbar: await a.verfuegbar().catch(() => false), sperre: m.gedaechtnis.sperre(name), modelle: await a.modelle().catch(() => []), manuell: !!a.manuell, attrappe: !!a.attrappe });
    }
    return out;
  });
  r.post('/api/agenten/:name/entsperren', ({ myzel: m, params }) => { m.gedaechtnis.sperreAufheben(params.name); return { ok: true }; });
  r.get('/api/nutzung', ({ myzel: m, query: q }) => {
    const stunden = zahl(q.stunden, m.konfig.automatik?.verteilungsfensterStunden || 5, 24 * 365);
    return { stunden, nutzung: m.gedaechtnis.nutzung({ seitIso: new Date(Date.now() - stunden * 3600_000).toISOString() }) };
  });

  // Visualisierungen lesen nur
  r.get('/api/netz', ({ myzel: m, query: q }) => baueNetz(m.gedaechtnis, { projekt: q.projekt || undefined, limit: zahl(q.limit, 3000, 3000), mitPrivaten: ja(q.privat), hierarchie: m.hierarchie, art: q.art || undefined }));
  r.get('/api/graph', ({ myzel: m, query: q }) => notizGraph(m.gedaechtnis, { hierarchie: m.hierarchie, mitTags: ja(q.tags), mitAnhaengen: ja(q.anhaenge), mitPlatzhaltern: q.platzhalter !== '0', projekt: q.projekt || undefined, ordner: q.ordner || undefined, mitPrivaten: ja(q.privat) }));
  r.get('/api/graph/nachbarn', ({ myzel: m, query: q }) => notizNachbarn(m.gedaechtnis, muss(q.id, 'id'), { tiefe: zahl(q.tiefe, 1, 4) }));
  r.post('/api/hierarchie', ({ myzel: m, body: b }) => m.hierarchie.aktualisieren({ erzwingen: !!b.erzwingen }));
  r.get('/api/hierarchie', ({ myzel: m }) => m.hierarchie.gruppen());

  r.get('/api/konfiguration', ({ myzel: m }) => ({ wirksam: oeffentlicheKonfig(m.konfig), eigene: leseEigeneKonfiguration(m.konfig.home) }));
  r.put('/api/konfiguration', async ({ myzel: m, body: b }) => {
    if (!b || typeof b.eigene !== 'object' || Array.isArray(b.eigene)) throw new HttpFehler(400, 'eigene (Objekt) fehlt');
    for (const k of ['home', 'datenbank']) delete b.eigene[k];
    speichereKonfiguration(m.konfig.home, b.eigene);
    const neu = await neustart();
    return { gespeichert: true, wirksam: oeffentlicheKonfig(neu.konfig) };
  });
}
