// Kommandozeile: myzel <befehl> [argumente] [--optionen]. Jeder Befehl baut sein myzel über starteMyzel().
import { existsSync, readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { starteMyzel } from './app.js';
import { APP_VERSION, ladeKonfiguration, schreibeStartKonfiguration, sichereHome } from './konfiguration.js';
import { zerlegen, rat } from './kern/ablaeufe.js';
import { relevanzDetails, relevanzSetzen } from './gedaechtnis/gewichtung.js';
import { verdichtungVorschlagen, verdichtungAnwenden, verdichtungZuruecknehmen } from './gedaechtnis/verdichtung.js';
import { chatExportImportieren, erkenneFormat } from './import/chat-exporte.js';
import { dokumentImportieren } from './import/dokumente.js';
import { vollsicherungErstellen, vollsicherungen, vollsicherungVormerken } from './sicherheit/vollsicherung.js';
import { mcpEinrichten } from './mcp/einrichten.js';
import { befehleWissen } from './cli-wissen.js';
import { befehlePflege } from './cli-pflege.js';
import { befehleErweiterung } from './cli-erweiterung.js';

export function leseArgumente(argv) {
  const pos = [], opt = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') { pos.push(...argv.slice(i + 1)); break; }
    if (a.startsWith('--')) {
      const [k, v] = a.slice(2).split(/=(.*)/s);
      if (v !== undefined) opt[k] = v;
      else if (argv[i + 1] != null && !argv[i + 1].startsWith('--') && !SCHALTER.has(k)) opt[k] = argv[++i];
      else opt[k] = true;
    } else if (/^-[a-z]$/.test(a)) {
      const k = { p: 'projekt', a: 'agent', n: 'limit', h: 'hilfe' }[a[1]] || a[1];
      if (k === 'hilfe') opt.hilfe = true; else opt[k] = argv[++i];
    } else pos.push(a);
  }
  return { pos, opt };
}
const SCHALTER = new Set(['privat', 'json', 'neu', 'mit-privat', 'probelauf', 'rueckgaengig', 'anwenden', 'voll', 'alle', 'hilfe', 'ohne-vorwissen', 'zerlegen', 'rat', 'erzwingen', 'app', 'zurueck', 'verfuegbar', 'auto']);

export const HILFE = `Myzel ${APP_VERSION}: gemeinsames Gedächtnis für KI-Agenten

Gedächtnis
  myzel frage "<text>" [--agent <name>] [--rolle <rolle>] [--projekt <p>] [--privat] [--neu] [--zerlegen | --rat]
  myzel merke "<titel>" ["<inhalt>"] [--art fakt|kontext|recherche] [--projekt <p>] [--tags a,b] [--privat]
  myzel suche "<text>" [--modus netz|hybrid|volltext|vektor] [-n 10]
  myzel zeige <id>          myzel vergiss <id>          myzel verlauf [-n 20]
  myzel projekte            myzel rollen                myzel agenten [--verfuegbar]
  myzel nutzung [--stunden 5]
  myzel index [--alle]      myzel relevanz <id> [<stufe>]
  myzel verdichten [--anwenden <nr>] [--zurueck <id>]

Vault (Notizen)
  myzel notizen [--ordner <o>]      myzel notiz "<titel|pfad|id>"      myzel notiz neu "<titel>" ["<text>"] [--ordner <o>]
  myzel tagesnotiz [JJJJ-MM-TT]     myzel canvas                      myzel abgleichen

Pflege
  myzel pflege bezuege | duplikate | regeln | ausfuehren | laeufe | rueckgaengig <lauf-id>

Daten
  myzel import <datei|url> [--projekt <p>]       (ChatGPT/Claude/Gemini-Export, PDF, MD, TXT, Webseite)
  myzel import --auto [--alle]                   (Claude Code und Exporte in ~/.myzel/eingang und ~/Downloads)
  myzel sicherung [liste | voll]                 myzel wiederherstellen <datei|voll-id>
  myzel export [--format json|md] [--ziel <pfad>] [--mit-privat]

Einrichtung und Dienste
  myzel einrichten          myzel mcp [--agent <n>] [--quelle <n>]
  myzel mcp einrichten [--probelauf] [--rueckgaengig]
  myzel web [--port 4747]   myzel plugins [...]   myzel rechte [...]   myzel protokoll [--agent <n>]
`;

const zeit = (iso) => (iso ? iso.replace('T', ' ').slice(0, 16) : '');

/** @returns {Promise<number>} Exit-Code */
export async function hauptprogramm(argv, { env = process.env, aus = (t) => process.stdout.write(`${t}\n`), fehlerAus = (t) => process.stderr.write(`${t}\n`), starte = starteMyzel, startOptionen = {} } = {}) {
  const { pos, opt } = leseArgumente(argv);
  const befehl = pos.shift();
  const json = (x) => aus(JSON.stringify(x, null, 2));
  if (!befehl || befehl === 'hilfe' || opt.hilfe && !befehl) { aus(HILFE); return 0; }
  if (befehl === 'version' || befehl === '--version') { aus(APP_VERSION); return 0; }

  if (befehl === 'einrichten') {
    const k = ladeKonfiguration({ env });
    sichereHome(k.home);
    const { neu } = schreibeStartKonfiguration(k.home, { projekt: opt.projekt || 'allgemein' });
    for (const a of Object.values(k.agenten)) if (a?.codexHome) mkdirSync(a.codexHome, { recursive: true, mode: 0o700 });
    const m = await starte({ env, ...startOptionen });
    aus(`${neu ? 'Startkonfiguration angelegt' : 'Konfiguration vorhanden'}: ${join(k.home, 'config.json')}`);
    aus(`Datenbank: ${m.konfig.datenbank}\nVault: ${m.konfig.vault.ordner}`);
    for (const z of m.meldungen) aus(z);
    aus('Weiter: bei den CLIs anmelden (claude, CODEX_HOME=… codex login, agy), dann „myzel agenten“ und „myzel mcp einrichten“.');
    await m.schliessen();
    return 0;
  }

  if (befehl === 'mcp' && pos[0] === 'einrichten') {
    const k = ladeKonfiguration({ env });
    const b = mcpEinrichten({ konfig: k, env, probelauf: !!opt.probelauf, rueckgaengig: !!opt.rueckgaengig });
    for (const z of b) {
      aus(`${z.ziel.padEnd(14)} ${z.aktion.padEnd(13)} ${z.datei}${z.fehler ? `  (${z.fehler})` : ''}`);
      if (z.inhalt && opt.json) aus(z.inhalt);
    }
    if (opt.probelauf) aus('Probelauf: nichts geändert.');
    return b.some((z) => z.aktion === 'fehler') ? 1 : 0;
  }

  if (befehl === 'mcp') {
    const { starteMcp } = await import('./mcp/server.js');
    const m = await starte({ env, quelle: opt.quelle || env.MYZEL_QUELLE || opt.agent || env.MYZEL_AGENT || 'mcp', ...startOptionen });
    const t = setInterval(() => { try { m.notizen.abgleichen(); } catch { /* weiter */ } }, (m.konfig.vault.abgleichSekunden || 5) * 1000);
    t.unref();
    await starteMcp(m, { agent: opt.agent || env.MYZEL_AGENT || opt.quelle || env.MYZEL_QUELLE, quelle: opt.quelle || env.MYZEL_QUELLE || opt.agent || env.MYZEL_AGENT });
    return new Promise(() => {}); // läuft, bis stdin endet
  }

  if (befehl === 'web') {
    const { starteWeb } = await import('./web/server.js');
    const m = await starte({ env, ...startOptionen });
    m.hintergrundStarten();
    const w = await starteWeb(m, { port: opt.port ? Number(opt.port) : m.konfig.web?.port });
    aus(`Myzel läuft auf ${w.url}`);
    aus(`Schlüssel steht in ${w.schluesselDatei}`);
    const ende = async () => { await w.schliessen(); await m.schliessen(); process.exit(0); };
    process.on('SIGINT', ende); process.on('SIGTERM', ende);
    return new Promise(() => {});
  }

  if (befehl === 'server') {
    fehlerAus('Die Server-Rolle (Sync zwischen Geräten) ist in diesem Nachbau nicht enthalten; Myzel läuft als „einzeln“.');
    return 2;
  }

  const m = await starte({ env, quelle: opt.quelle || 'mensch', ...startOptionen });
  try {
    for (const z of m.meldungen) fehlerAus(z);
    const g = m.gedaechtnis;
    const weitere = { ...befehleWissen, ...befehlePflege, ...befehleErweiterung };
    if (weitere[befehl]) return (await weitere[befehl]({ m, pos, opt, aus, fehlerAus, json })) ?? 0;

    switch (befehl) {
      case 'frage': {
        const aufgabe = pos.join(' ').trim();
        if (!aufgabe) { fehlerAus('Frage fehlt: myzel frage "<text>"'); return 1; }
        const basis = { aufgabe, projekt: opt.projekt, privat: !!opt.privat };
        if (opt.zerlegen) {
          const r = await zerlegen(m.kern, { ...basis, beiSchritt: (s) => fehlerAus(`Schritt: ${s.titel || s.aufgabe || ''}`) });
          if (opt.json) json(r); else aus(r.text || r.ergebnis?.inhalt || '');
        } else if (opt.rat) {
          const r = await rat(m.kern, { ...basis, agenten: opt.agenten ? String(opt.agenten).split(',') : undefined, richter: opt.richter });
          if (opt.json) json(r); else aus(r.text || r.urteil?.inhalt || '');
        } else {
          const r = await m.kern.frage({ ...basis, agent: opt.agent || null, rolle: opt.rolle || null, modell: opt.modell, aufwand: opt.aufwand, neu: !!opt.neu, mitVorwissen: !opt['ohne-vorwissen'] });
          if (opt.json) json({ agent: r.agent, ausGedaechtnis: r.ausGedaechtnis, aufgabe: r.aufgabe?.id, ergebnis: r.ergebnis?.id, text: r.text, quellen: r.quellen?.map((q) => q.id) });
          else {
            aus(r.text || r.ergebnis?.inhalt || '');
            fehlerAus(`\n— ${r.ausGedaechtnis ? 'aus dem Gedächtnis' : `Antwort von ${r.agent}`}${r.quellen?.length ? `, ${r.quellen.length} Quelle(n) aus dem Vorwissen` : ''}`);
          }
        }
        try { await m.pflege.warteschlange; } catch { /* egal */ }
        return 0;
      }
      case 'merke': {
        const [titel, ...rest] = pos;
        if (!titel) { fehlerAus('Titel fehlt: myzel merke "<titel>" ["<inhalt>"]'); return 1; }
        const { speichernOhneDoppelte } = await import('./gedaechtnis/doppelte.js');
        const r = speichernOhneDoppelte(g, { art: opt.art || 'fakt', titel, inhalt: rest.join(' '), projekt: opt.projekt || m.konfig.projekt, tags: opt.tags ? String(opt.tags).split(',').map((s) => s.trim()) : [], vertraulich: opt.privat ? 'privat' : 'intern', quelle: 'mensch' });
        await m.vektor.imHintergrund();
        aus(r.doppelt ? `Schon vorhanden, verstärkt: ${r.eintrag.id}` : `Gemerkt: ${r.eintrag.id}`);
        return 0;
      }
      case 'suche': {
        const frage = pos.join(' ').trim();
        if (!frage) { fehlerAus('Suchtext fehlt'); return 1; }
        const limit = Number(opt.limit) || 10;
        const optionen = { limit, projekt: opt.projekt, maxVertraulich: opt.privat ? 'privat' : 'intern' };
        const modus = opt.modus || 'netz';
        const r = modus === 'volltext' ? g.suchen(frage, optionen) : modus === 'vektor' ? await m.vektor.vektorSuche(frage, optionen) : modus === 'hybrid' ? await m.vektor.hybrid(frage, optionen) : await m.vektor.netzHybrid(frage, optionen);
        if (opt.json) { json(r.map((e) => ({ id: e.id, art: e.art, titel: e.titel, projekt: e.projekt }))); return 0; }
        if (!r.length) aus('Nichts gefunden.');
        for (const e of r) aus(`${e.id}  ${e.art.padEnd(9)} ${e.titel}${e.snippet ? `\n    ${e.snippet.replace(/\s+/g, ' ')}` : ''}`);
        return 0;
      }
      case 'zeige': {
        const e = g.holen(pos[0]);
        if (!e) { fehlerAus(`Eintrag ${pos[0]} nicht gefunden`); return 1; }
        if (opt.json) { json({ ...e, verknuepfungen: g.verknuepfungenVon(e.id) }); return 0; }
        aus(`# ${e.titel}\n${e.art} · ${e.projekt} · ${e.quelle} · ${e.vertraulich} · ${zeit(e.geaendert_am)}${e.tags.length ? ` · #${e.tags.join(' #')}` : ''}\n\n${e.inhalt}`);
        const k = g.verknuepfungenVon(e.id);
        if (k.length) {
          aus('\nVerknüpfungen:');
          for (const v of k) { const anderes = g.holen(v.richtung === 'aus' ? v.zu_id : v.von_id); aus(`  ${v.richtung === 'aus' ? '→' : '←'} ${v.beziehung} ${anderes?.titel || '?'} (${anderes?.id})${v.status !== 'aktiv' ? ` [${v.status}]` : ''}`); }
        }
        return 0;
      }
      case 'vergiss': {
        const e = g.holen(pos[0]);
        if (!e) { fehlerAus(`Eintrag ${pos[0]} nicht gefunden`); return 1; }
        if (e.art === 'notiz') m.notizen.loeschen(e.id); else g.loeschen(e.id, { herkunft: 'mensch' });
        aus(`Vergessen: ${e.titel}${e.art === 'notiz' ? ' (Datei im Papierkorb .trash)' : ''}`);
        return 0;
      }
      case 'verlauf': {
        const r = g.neueste({ limit: Number(opt.limit) || 20, projekt: opt.projekt, maxVertraulich: 'privat', art: opt.art });
        for (const e of r) aus(`${zeit(e.geaendert_am)}  ${e.id}  ${e.art.padEnd(9)} ${e.titel}`);
        return 0;
      }
      case 'projekte':
        for (const p of g.projekte()) aus(`${p.projekt.padEnd(24)} ${String(p.anzahl).padStart(6)}  zuletzt ${zeit(p.zuletzt)}`);
        return 0;
      case 'rollen':
        for (const [name, r] of Object.entries(m.konfig.rollen || {})) aus(`${name.padEnd(16)} ${r.agent.padEnd(10)} ${r.anweisung}`);
        return 0;
      case 'agenten': {
        for (const [name, a] of m.adapter) {
          const verf = await a.verfuegbar().catch(() => false);
          const sp = g.sperre(name);
          if (opt.verfuegbar && !verf) continue;
          aus(`${name.padEnd(16)} ${verf ? 'bereit ' : 'fehlt  '} ${a.einst?.aktiv === false ? 'aus ' : '    '}${sp ? `gesperrt bis ${zeit(sp.bis)} (${sp.grund || 'Limit'})` : ''}`);
        }
        return 0;
      }
      case 'nutzung': {
        const stunden = Number(opt.stunden) || m.konfig.automatik?.verteilungsfensterStunden || 5;
        const seit = new Date(Date.now() - stunden * 3600_000).toISOString();
        aus(`Nutzung der letzten ${stunden} Stunden:`);
        for (const n of g.nutzung({ seitIso: seit })) aus(`${n.agent.padEnd(16)} ${String(n.aufrufe).padStart(4)} Aufrufe, ${n.erfolge || 0} erfolgreich, ⌀ ${Math.round((n.dauer_ms || 0) / 1000)} s`);
        return 0;
      }
      case 'index': {
        if (opt.alle) await m.vektor.nachverbinden().catch(() => {});
        let summe = 0;
        for (let i = 0; i < 1000; i++) { const r = await m.vektor.aktualisieren(); const n = r?.neu ?? r?.anzahl ?? 0; summe += n; if (!n) break; }
        const s = m.vektor.status();
        aus(`Vektoren: ${s.vektoren} von ${s.eintraege} Einträgen (Modell ${s.modell}${s.lokal ? ', lokal' : ''}); neu berechnet: ${summe}`);
        if (s.ersatzFuer) aus(`Hinweis: ${s.ersatzFuer} ist nicht erreichbar, Myzel nutzt so lange die lokalen Trigramm-Vektoren.`);
        return 0;
      }
      case 'relevanz': {
        const e = g.holen(pos[0]);
        if (!e) { fehlerAus(`Eintrag ${pos[0]} nicht gefunden`); return 1; }
        if (pos[1]) relevanzSetzen(g, e.id, pos[1]);
        const d = relevanzDetails(g, g.holen(e.id));
        if (opt.json) json(d); else aus(Object.entries(d).map(([k, v]) => `${k}: ${typeof v === 'number' ? v.toFixed(3) : v}`).join('\n'));
        return 0;
      }
      case 'verdichten': {
        if (opt.zurueck) { json(verdichtungZuruecknehmen(g, opt.zurueck)); return 0; }
        const v = await verdichtungVorschlagen(g, { projekt: opt.projekt, limit: Number(opt.limit) || 10, ki: m.ki, speichern: false });
        if (opt.anwenden) {
          const nr = Number(opt.anwenden) - 1;
          if (!v[nr]) { fehlerAus(`Vorschlag ${opt.anwenden} gibt es nicht`); return 1; }
          const e = verdichtungAnwenden(g, { quellen: v[nr].quellen, titel: v[nr].titel, inhalt: v[nr].inhalt, quelle: 'mensch' });
          aus(`Verdichtet in ${e.id}: ${e.titel}`);
          return 0;
        }
        if (!v.length) aus('Nichts zu verdichten.');
        v.forEach((x, i) => aus(`${i + 1}. ${x.titel} (${x.quellen.length} Einträge, ${x.art})`));
        if (v.length) aus('Anwenden mit: myzel verdichten --anwenden <nr>');
        return 0;
      }
      case 'import': {
        const quelle = pos[0];
        if (opt.auto) {
          const r = await m.autoImportieren({ alle: !!opt.alle });
          for (const d of r.dateien) aus(`${d.format}: ${d.neu} neu, ${d.aktualisiert} aktualisiert  ${d.datei}`);
          for (const f of r.fehler) fehlerAus(f);
          aus(`Automatischer Import: ${r.neu} neu, ${r.aktualisiert} aktualisiert`);
          return 0;
        }
        if (!quelle) { fehlerAus('Datei oder URL fehlt'); return 1; }
        if (!/^https?:/i.test(quelle) && quelle.toLowerCase().endsWith('.json')) {
          const daten = JSON.parse(readFileSync(quelle, 'utf8'));
          if (!erkenneFormat(daten)) { fehlerAus('Unbekanntes Exportformat (ChatGPT, Claude oder Gemini erwartet)'); return 1; }
          const r = chatExportImportieren(g, daten, { projekt: opt.projekt || m.konfig.projekt });
          await m.vektor.imHintergrund();
          aus(`${r.format}: ${r.neu} neu, ${r.aktualisiert} aktualisiert, ${r.unveraendert} unverändert`);
          return 0;
        }
        if (!/^https?:/i.test(quelle) && !existsSync(quelle)) { fehlerAus(`${quelle} gibt es nicht`); return 1; }
        const n = await dokumentImportieren({ notizen: m.notizen, anhaenge: m.anhaenge }, quelle, { projekt: opt.projekt });
        aus(`Importiert als ${n.pfad}${n.anhang ? ` (Original: ${n.anhang.pfad})` : ''}`);
        return 0;
      }
      case 'sicherung': {
        if (pos[0] === 'liste') {
          for (const s of m.sicherung.liste()) aus(`${s.name}  ${Math.round(s.groesse / 1024)} KB${s.verschluesselt ? '  verschlüsselt' : ''}`);
          for (const v of vollsicherungen(m.konfig.home)) aus(`voll/${v.id}  ${v.eintraege} Einträge, ${v.notizen} Notizen`);
          return 0;
        }
        if (pos[0] === 'voll' || opt.voll) {
          const v = vollsicherungErstellen({ g, home: m.konfig.home, vault: m.konfig.vault.ordner });
          aus(`Vollsicherung ${v.id}: ${v.ordner}`);
          return 0;
        }
        const s = m.sicherung.erstellen();
        aus(`Sicherung: ${s.pfad}${s.verschluesselt ? ' (mit MYZEL_PASSWORT verschlüsselt)' : ''}`);
        return 0;
      }
      case 'wiederherstellen': {
        const ziel = pos[0];
        if (!ziel) { fehlerAus('Sicherung fehlt: Datei oder ID einer Vollsicherung (myzel sicherung liste)'); return 1; }
        const id = ziel.replace(/^voll\//, '');
        if (vollsicherungen(m.konfig.home).some((v) => v.id === id)) vollsicherungVormerken(m.konfig.home, id);
        else m.sicherung.vormerken(existsSync(ziel) ? ziel : join(m.sicherung.ordner, ziel));
        aus('Vorgemerkt. Die Sicherung wird beim nächsten Start eingespielt; der jetzige Stand bleibt in ~/.myzel/.sicherung-<zeit>/.');
        return 0;
      }
      case 'export': {
        const r = m.sicherung.exportieren({ format: opt.format || 'json', mitPrivat: !!opt['mit-privat'], ziel: opt.ziel });
        if (r.text) aus(r.text); else aus(`${r.anzahl} Einträge exportiert nach ${r.ziel}`);
        return 0;
      }
      default:
        fehlerAus(`Unbekannter Befehl „${befehl}“. Hilfe: myzel hilfe`);
        return 1;
    }
  } catch (e) {
    fehlerAus(`Fehler: ${e.message}`);
    return 1;
  } finally {
    await m.schliessen();
  }
}
