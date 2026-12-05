// starteMyzel(): baut das myzel-Objekt, das CLI, Weboberfläche, Desktop-App und MCP-Server gemeinsam nutzen.
// Startreihenfolge laut ARCHITEKTUR.md: Schlüssel → vorgemerkte Sicherung → Gedaechtnis → quick_check →
// hängende Aufgaben → Rolle → Notizen + abgleichen → Canvasse, Basen, Organisation → Einbetter + VektorSuche
// → KiVerwaltung → Adapter → Orchestrator → Wissenspflege, Notizpflege, Hierarchie, Sicherung.
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { ladeKonfiguration, sichereHome } from './konfiguration.js';
import { ladeOderErzeugeSchluessel } from './sicherheit/verschluesselung.js';
import { vorgemerktWiederherstellen, vollsicherungErstellen, vollsicherungFaellig } from './sicherheit/vollsicherung.js';
import { Sicherung } from './sicherheit/sicherung.js';
import { Gedaechtnis } from './gedaechtnis/store.js';
import { autoImport } from './import/automatisch.js';
import { Netzmodell } from './gedaechtnis/netzmodell.js';
import { VektorSuche, erstelleEinbetter } from './gedaechtnis/vektoren.js';
import { Hierarchie } from './gedaechtnis/hierarchie.js';
import { Notizen } from './wissen/notizen.js';
import { Canvasse } from './wissen/canvas.js';
import { Basen } from './wissen/basen.js';
import { Organisation } from './wissen/organisation.js';
import { Anhaenge } from './wissen/anhaenge.js';
import { Wissenspflege } from './wissen/pflege.js';
import { Notizpflege } from './wissen/notizpflege.js';
import { Wissensgraph } from './gedaechtnis/wissensgraph.js';
import { KiVerwaltung } from './ki/verwaltung.js';
import { erstelleAdapter } from './agenten/register.js';
import { Orchestrator } from './kern/orchestrator.js';
import { PluginVerwaltung } from './plugins/verwaltung.js';

export const TAKTE = { vaultSekunden: 5, vektorSekunden: 60, notizpflegeMinuten: 30, vollsicherungPruefenMinuten: 60 };
export const ROLLEN = ['einzeln', 'client', 'server'];

/**
 * @param {object} p
 * @param {object} [p.env]            Umgebung (MYZEL_HOME, MYZEL_DB, MYZEL_VAULT, MYZEL_PASSWORT …)
 * @param {object} [p.werkzeuge]      Ersatzteile für Tests: { ollamaClient, einbetter, schluessel }
 * @param {object} [p.agentenErsatz]  Adapter-Ersatz je Agentname (z. B. AttrappeAdapter)
 * @param {object} [p.konfig]         eigene Konfiguration (überschreibt config.json)
 * @param {string} [p.rolle]          einzeln | client | server
 */
export async function starteMyzel({ env = process.env, werkzeuge = {}, agentenErsatz = {}, konfig: eigene = undefined, rolle: rolleWunsch = null, quelle = 'mensch' } = {}) {
  const konfig = ladeKonfiguration({ env, eigene: eigene ?? undefined });
  sichereHome(konfig.home);
  const meldungen = [];

  // 1. Schlüssel
  const schluessel = werkzeuge.schluessel || ladeOderErzeugeSchluessel(konfig.home, { ort: konfig.verschluesselung?.schluesselOrt, aktiv: konfig.verschluesselung?.aktiv !== false });

  // 2. Vorgemerkte Sicherung vor dem Öffnen der DB einspielen
  try {
    const r = vorgemerktWiederherstellen({ home: konfig.home, datenbank: konfig.datenbank, vault: konfig.vault?.ordner, env });
    if (r) meldungen.push(r.fehler ? `Wiederherstellen fehlgeschlagen: ${r.fehler}` : `Sicherung ${r.id || r.pfad} eingespielt; alter Stand in ${r.alter_stand}`);
  } catch (e) { meldungen.push(`Wiederherstellen fehlgeschlagen: ${e.message}`); }

  // 3. Gedächtnis (Migrationen, sqlite-vec)
  mkdirSync(dirname(konfig.datenbank), { recursive: true, mode: 0o700 });
  const g = new Gedaechtnis(konfig.datenbank, { schluessel, env });

  // 4. quick_check
  const pruefung = Object.values(g.db.prepare('PRAGMA quick_check').get())[0];
  if (pruefung !== 'ok') meldungen.push(`Datenbankprüfung meldet: ${pruefung}`);

  // 5. Hängende Aufgaben beenden
  const beendet = g.haengendeAufgabenBeenden(6);
  if (beendet) meldungen.push(`${beendet} hängende Aufgabe(n) beendet`);

  // 6. Rolle
  const rolle = rolleWunsch || konfig.rolle || 'einzeln';
  if (!ROLLEN.includes(rolle)) throw new Error(`Unbekannte Rolle ${rolle} (einzeln, client oder server)`);

  // 7. Notizen
  const notizen = new Notizen(g, { ordner: konfig.vault.ordner, projekt: konfig.projekt });
  try { notizen.abgleichen(); } catch (e) { meldungen.push(`Vault-Abgleich: ${e.message}`); }

  // 8. Canvasse, Basen, Organisation, Anhänge
  const canvasse = new Canvasse(g, notizen);
  const basen = new Basen(g, notizen);
  const organisation = new Organisation(g, notizen);
  const anhaenge = new Anhaenge(notizen, { geheimnis: schluessel ? schluessel.toString('hex') : `myzel-${g.geraet}` });

  // 9. Einbetter + VektorSuche
  const netzmodell = new Netzmodell(g);
  const { einbetter, ersatzFuer } = werkzeuge.einbetter
    ? { einbetter: werkzeuge.einbetter, ersatzFuer: null }
    : await erstelleEinbetter(konfig, { client: werkzeuge.ollamaClient });
  const vektor = new VektorSuche(g, einbetter, { ersatzFuer, netzmodell, konfig });

  // 10. KI
  const ki = new KiVerwaltung(konfig, { client: werkzeuge.ollamaClient, rolle });

  // 11. Adapter
  const adapter = erstelleAdapter(konfig, { env, ki, ersatz: agentenErsatz });

  // 12. Wissenspflege, Orchestrator, Notizpflege, Hierarchie, Sicherung
  const pflege = new Wissenspflege({ g, notizen, ki, vektor, konfig });
  const kern = new Orchestrator({
    g, vektor, adapter, konfig, quelle,
    nachAntwort: async (out) => {
      vektor.imHintergrund().catch(() => {});
      await pflege.verarbeite(out);
    },
  });
  const hierarchie = new Hierarchie(g, { vektor });
  const notizpflege = new Notizpflege({ g, notizen, vektor, canvasse, hierarchie, ki });
  const sicherung = new Sicherung({ g, konfig, env });
  const plugins = new PluginVerwaltung({ g, notizen, home: konfig.home, env });
  const wissensgraph = (q = quelle) => new Wissensgraph(g, { notizen, quelle: q, projekt: konfig.projekt, suche: vektor });

  const timer = [];
  let geschlossen = false;

  const myzel = {
    konfig, rolle, meldungen,
    gedaechtnis: g, vektor, netzmodell, adapter, kern, notizen, canvasse, basen, organisation, anhaenge,
    ki, pflege, notizpflege, sicherung, hierarchie, plugins, wissensgraph,
    verbindung: null, sync: null,

    /** Ein Takt der Vektoren: erst zum echten Modell wechseln, wenn es wieder da ist, dann nachziehen. */
    async vektorTakt() {
      try { await vektor.nachverbinden(); } catch { /* bleibt lokal */ }
      const r = await vektor.imHintergrund();
      try { hierarchie.aktualisieren(); } catch { /* nächster Takt */ }
      return r;
    },

    /** Automatischer Import (Claude Code, Export-Dateien von ChatGPT, Claude, Gemini); danach Vektoren nachziehen. */
    async autoImportieren({ alle = false, ...weitere } = {}) {
      const a = konfig.autoimport || {};
      const r = autoImport(g, {
        home: konfig.home, claudeCode: a.claudeCode !== false, projekt: konfig.projekt, alle,
        ...(Array.isArray(a.ordner) && a.ordner.length ? { ordner: a.ordner } : {}), ...weitere,
      });
      if (r.neu || r.aktualisiert) await vektor.imHintergrund().catch(() => {});
      return r;
    },

    async vollsicherungWennFaellig() {
      if (!vollsicherungFaellig(konfig.home)) return null;
      return vollsicherungErstellen({ g, home: konfig.home, vault: konfig.vault.ordner });
    },

    hintergrundStarten({ takte = TAKTE } = {}) {
      if (timer.length) return;
      const alle = (ms, f) => { const t = setInterval(() => { if (!geschlossen) Promise.resolve().then(f).catch(() => {}); }, ms); t.unref?.(); timer.push(t); };
      alle((konfig.vault.abgleichSekunden || takte.vaultSekunden) * 1000, () => notizen.abgleichen());
      alle(takte.vektorSekunden * 1000, () => myzel.vektorTakt());
      alle(takte.notizpflegeMinuten * 60_000, () => notizpflege.automatik());
      alle(takte.vollsicherungPruefenMinuten * 60_000, () => myzel.vollsicherungWennFaellig());
      // erster Lauf gleich nach dem Start, ohne den Start zu blockieren
      const t = setTimeout(() => { if (!geschlossen) { myzel.vektorTakt().catch(() => {}); myzel.vollsicherungWennFaellig().catch(() => {}); } }, 2000);
      t.unref?.(); timer.push(t);
    },

    async schliessen() {
      if (geschlossen) return;
      geschlossen = true;
      for (const t of timer) { clearInterval(t); clearTimeout(t); }
      plugins.beenden();
      try { await pflege.warteschlange; } catch { /* egal */ }
      try { await vektor.laeuft; } catch { /* egal */ }
      g.schliessen();
    },

    /** Neu starten mit frisch gelesener Konfiguration (nach Einstellungsänderungen). */
    async neustart(opts = {}) {
      await myzel.schliessen();
      return starteMyzel({ env, werkzeuge, agentenErsatz, konfig: eigene, rolle: rolleWunsch, quelle, ...opts });
    },
  };
  return myzel;
}
