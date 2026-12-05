// Regelbasierte Agentenwahl: kostenlos und nachvollziehbar.
// Wortlisten mit \p{L}-Lookarounds statt \b (\b kennt keine Umlaute); * = beliebige Endung, _ = Leerraum.

export const WORTLISTEN = {
  recherche: `recherch* finde_heraus such*_nach quelle* aktuell* neueste* nachrichten news preis* kosten*_aktuell wie_viel_kostet
    was_kostet wo_gibt_es wer_ist wer_war wann_ist wann_war studie* statistik* daten_zu vergleich*_von angebot* öffnungszeit*
    fahrplan* wetter* termin* veranstaltung* gesetz* urteil* stand_der link* url* web* internet* google* search research latest`,
  code: `code programm* funktion* bug* fehler*_im skript* script* klasse* methode* variable* compil* kompilier* test* refactor*
    api endpoint* datenbank* sql query regex javascript typescript python java kotlin swift rust golang c++ html css react node*
    npm git docker kubernetes linux bash shell terminal debug* stacktrace exception deploy* server* frontend backend json yaml`,
  text: `schreib* formulier* zusammenfass* umformulier* übersetz* uebersetz* e-mail* email* mail brief* text* artikel* aufsatz*
    gedicht* geschichte* slogan* beschreibung* einleitung* fazit* korrigier* rechtschreib* grammatik* stil* ton* post* tweet*
    anschreiben bewerbung* rede* protokoll* entwurf* lektor* kürz* kuerz* verbesser*_text`,
  analyse: `analys* bewert* erklär* erklaer* warum wieso weshalb plan* strategie* lohnt* sollte_ich vorteil* nachteil* risik*
    abwäg* abwaeg* vergleich* entscheid* begründ* begruend* ursache* zusammenhang* einschätz* einschaetz* prüf* pruef* kritik*
    beurteil* priorisier* optimier* konzept* architektur*`,
};

function muster(wort) {
  const teile = wort.split('_').map((t) => t.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[\\p{L}\\p{N}-]*'));
  return teile.join('\\s+');
}

export const REGELN = Object.fromEntries(Object.entries(WORTLISTEN).map(([k, liste]) => {
  const woerter = liste.split(/\s+/).filter(Boolean);
  return [k, new RegExp(`(?<![\\p{L}\\p{N}])(?:${woerter.map(muster).join('|')})(?![\\p{L}\\p{N}])`, 'giu')];
}));

export const KATEGORIEN = ['recherche', 'code', 'text', 'analyse'];

export function kategorie(text, { privat = false } = {}) {
  if (privat) return { kategorie: 'privat', treffer: {} };
  const treffer = {};
  let beste = 'allgemein', max = 0;
  for (const k of KATEGORIEN) {
    const n = (String(text || '').match(REGELN[k]) || []).length;
    treffer[k] = n;
    if (n > max) { max = n; beste = k; }
  }
  return { kategorie: beste, treffer };
}

/**
 * Wählt die Agenten in Reihenfolge.
 * @returns {Promise<Array<{ name, adapter, punkte, eignung, grund }>>}
 */
export async function waehleAgenten({ adapter, g, konfig = {} }, { aufgabe, privat = false, kategorie: kat, ausschliessen = [], jetzt = new Date() } = {}) {
  const k = kat || kategorie(aufgabe, { privat }).kategorie;
  const auto = konfig.automatik || {};
  const pauseMs = (auto.pauseNachFehlerMinuten ?? 15) * 60_000;
  const fensterMs = (auto.verteilungsfensterStunden ?? 5) * 3600_000;
  const seit = new Date(jetzt.getTime() - fensterMs).toISOString();
  const liste = [];
  const ausgeschlossen = [];
  let rang = 0;
  for (const [name, a] of adapter) {
    const r = rang++;
    const raus = (grund) => ausgeschlossen.push({ name, grund });
    if (ausschliessen.includes(name)) { raus('ausgeschlossen'); continue; }
    if (!a.aktiv) { raus('nicht aktiv'); continue; }
    if (!a.automatisch) { raus(a.attrappe ? 'Attrappe' : 'nicht automatisch'); continue; }
    if (k === 'privat' && !a.lokal) { raus('privat und nicht lokal'); continue; }
    const sperre = g.sperre(name);
    if (sperre) { raus(`Limit bis ${sperre.bis}`); continue; }
    const fehler = g.letzterFehler(name);
    if (fehler && jetzt.getTime() - Date.parse(fehler.zeitpunkt) < pauseMs) { raus(`Fehler vor kurzem: ${String(fehler.fehler || '').slice(0, 80)}`); continue; }
    let ok = false;
    try { ok = await a.verfuegbar(); } catch { ok = false; }
    if (!ok) { raus('nicht verfügbar'); continue; }
    let eignung = a.staerken.indexOf(k);
    if (k === 'privat') eignung = a.lokal ? 0 : -1;
    // bei „allgemein“ sind alle Cloud-Agenten gleich gut
    if (k === 'allgemein' && eignung >= 0 && !a.lokal) eignung = 0;
    const punkte = (eignung === -1 ? 100 : eignung * 10) + r * 0.01;
    liste.push({ name, adapter: a, punkte, eignung, rang: r, nutzung: g.nutzungSeit(name, seit) });
  }
  // Gleich gut Geeignete teilen sich die Arbeit: weniger Aufrufe im Fenster zuerst
  liste.sort((x, y) => Math.floor(x.punkte) - Math.floor(y.punkte) || x.nutzung - y.nutzung || x.rang - y.rang);
  for (const l of liste) {
    l.grund = l.eignung === -1 ? `Ersatz (keine Stärke „${k}“)` : `Kategorie „${k}“, Stärke ${l.eignung + 1}, ${l.nutzung} Aufrufe in ${auto.verteilungsfensterStunden ?? 5} h`;
  }
  liste.kategorie = k;
  liste.ausgeschlossen = ausgeschlossen;
  return liste;
}
