// Werkzeugregister des MCP-Servers. Jede Beschreibung: { name, titel, beschreibung, art, eingabe (zod-Shape),
// ausfuehren(args, ctx), immer?, leise? }. art: lesen | anlegen | ergaenzen | aendern | loeschen.
// rufeAuf() prüft das Grundrecht der Art, protokolliert jede Nutzung und gibt JSON-Text zurück.
import { z } from 'zod';
import { rechteFuer, darf, protokolliere, RechteFehler } from './rechte.js';
import { speichernOhneDoppelte } from '../gedaechtnis/doppelte.js';
import { relevanzVon } from '../gedaechtnis/gewichtung.js';
import { notizGraph } from '../wissen/graph.js';
import { ARTEN, BEZIEHUNGEN, VERTRAULICHKEIT, STATUS } from '../gedaechtnis/schema.js';
import { GedaechtnisFehler } from '../gedaechtnis/store.js';
import { werkzeugeMemory } from './werkzeuge-memory.js';
import { werkzeugeGewichtung } from './werkzeuge-gewichtung.js';
import { werkzeugeWissen } from './werkzeuge-wissen.js';
import { werkzeugeGedaechtnis } from './werkzeuge-gedaechtnis.js';

export const ANWEISUNG = 'Myzel ist das gemeinsame Gedächtnis mehrerer KI-Agenten. Hole vor einer Aufgabe mit gedaechtnis_kontext oder gedaechtnis_suchen Vorwissen. '
  + 'Lege Wichtiges mit gedaechtnis_speichern ab und nenne Quellen (URLs) in quellen. Ändert sich ein Fakt, lösche ihn nicht, sondern nutze fakt_ersetzen, '
  + 'relation_beenden oder beobachtung_ersetzen. Notizen im Vault bearbeitest du mit den notiz_*-Werkzeugen. Deine Rechte zeigt myzel_rechte.';

export function registriere(liste, beschreibung) {
  if (!beschreibung?.name || typeof beschreibung.ausfuehren !== 'function') throw new Error('Werkzeug braucht name und ausfuehren');
  if (liste.some((w) => w.name === beschreibung.name)) throw new Error(`Werkzeug ${beschreibung.name} gibt es schon`);
  liste.push({ art: 'lesen', eingabe: {}, titel: beschreibung.name, beschreibung: '', ...beschreibung });
  return liste;
}

const kurz = (e) => e && ({ id: e.id, art: e.art, titel: e.titel, projekt: e.projekt, quelle: e.quelle, geaendert_am: e.geaendert_am, ...(e.snippet ? { ausschnitt: e.snippet } : {}), ...(e.score != null ? { score: Number(e.score.toFixed?.(4) ?? e.score) } : {}) });
const voll = (e) => e && ({ id: e.id, art: e.art, titel: e.titel, inhalt: e.inhalt, projekt: e.projekt, tags: e.tags, quelle: e.quelle, vertraulich: e.vertraulich, status: e.status, metadaten: e.metadaten, erstellt_am: e.erstellt_am, geaendert_am: e.geaendert_am, rev: e.rev });

/** Kontext für einen Aufruf: Rechte, Prüfen von Zielen, eigene Quelle. */
export function erstelleKontext(myzel, { agent, quelle }) {
  const g = myzel.gedaechtnis;
  const rechte = rechteFuer(g, agent);
  const ctx = {
    myzel, g, agent, quelle, rechte,
    maxVertraulich: rechte.privat ? 'privat' : 'intern',
    vorher: null,
    pfadVon(id) { return myzel.notizen?.zeile(id)?.pfad ?? null; },
    pruefe(aktion, ziel = {}) {
      const eintrag = ziel.eintrag || (ziel.id ? g.holen(ziel.id) : null);
      if (ziel.id && !eintrag) throw new GedaechtnisFehler(`Eintrag ${ziel.id} nicht gefunden`, 'nicht_gefunden');
      const pfad = ziel.pfad ?? (eintrag ? ctx.pfadVon(eintrag.id) : null);
      const r = darf(rechte, aktion, { eintrag, pfad, projekt: ziel.projekt, quelle });
      if (!r.erlaubt) throw new RechteFehler(`${agent} darf das nicht (${aktion}): ${r.grund}`);
      return eintrag;
    },
    /** Filtert Treffer nach Leserechten (privat, Projekte, Ordner). */
    sichtbar(liste) {
      return liste.filter((e) => e && darf(rechte, 'lesen', { eintrag: e, pfad: e.pfad ?? ctx.pfadVon(e.id), projekt: e.projekt }).erlaubt);
    },
    merkeVorher(text) { ctx.vorher = text; },
  };
  return ctx;
}

export function alleWerkzeuge(myzel) {
  const liste = [];
  werkzeugeKern(liste);
  werkzeugeMemory(liste);
  werkzeugeGewichtung(liste);
  werkzeugeWissen(liste);
  werkzeugeGedaechtnis(liste);
  for (const p of myzel.plugins?.zusatzWerkzeuge?.() || []) {
    const eingabe = Object.fromEntries(Object.entries(p.eingabe || {}).map(([k, v]) => {
      const typ = { string: z.string(), number: z.number(), boolean: z.boolean(), array: z.array(z.any()) }[v.typ] || z.any();
      return [k, typ.optional().describe(v.beschreibung || k)];
    }));
    registriere(liste, { name: p.name, titel: p.titel, beschreibung: `${p.beschreibung} (Plugin ${p.plugin})`, art: p.art === 'lesen' ? 'lesen' : 'ergaenzen', eingabe, ausfuehren: (args) => p.ausfuehren(args) });
  }
  return liste;
}

/** Führt ein Werkzeug mit Rechteprüfung und Protokoll aus. Gibt das Ergebnisobjekt zurück. */
export async function rufeAuf(myzel, werkzeuge, name, args = {}, { agent = 'unbekannt', quelle = agent } = {}) {
  const w = werkzeuge.find((x) => x.name === name);
  if (!w) throw new Error(`Unbekanntes Werkzeug ${name}`);
  const ctx = erstelleKontext(myzel, { agent, quelle });
  const g = myzel.gedaechtnis;
  const ziel = args.id || args.ref || args.pfad || args.name || args.titel || args.frage || args.aufgabe || null;
  try {
    if (!w.immer) {
      const grund = darf(ctx.rechte, w.art === 'loeschen' ? 'loeschen' : w.art === 'aendern' ? 'aendern' : w.art === 'lesen' ? 'lesen' : 'anlegen', {});
      if (!grund.erlaubt && !(w.art === 'aendern' && ctx.rechte.schreiben === 'ergaenzen')) throw new RechteFehler(`${agent} darf ${name} nicht nutzen: ${grund.grund}`);
    }
    const ergebnis = await w.ausfuehren(args, ctx);
    if (!w.leise) protokolliere(g, { agent, werkzeug: name, art: w.art, ziel: typeof ziel === 'string' ? ziel : JSON.stringify(ziel), erlaubt: true, vorher: ctx.vorher });
    return ergebnis;
  } catch (e) {
    protokolliere(g, { agent, werkzeug: name, art: w.art, ziel: typeof ziel === 'string' ? ziel : JSON.stringify(ziel), erlaubt: !(e instanceof RechteFehler), hinweis: e.message });
    throw e;
  }
}

const zStichtag = z.string().optional().describe('Stichtag JJJJ-MM-TT: was galt an diesem Tag');
const zLimit = (n = 10) => z.number().int().min(1).max(100).optional().describe(`Höchstzahl der Treffer (Standard ${n})`);

function werkzeugeKern(liste) {
  registriere(liste, {
    name: 'myzel_rechte', titel: 'Eigene Rechte', art: 'lesen', immer: true, leise: true,
    beschreibung: 'Zeigt, was dieser Agent in Myzel darf (lesen, Schreibstufe, löschen, privat, Ordner, Projekte).',
    ausfuehren: (_, ctx) => ({ ...ctx.rechte, hinweis: 'Der Agentname ist Selbstauskunft (MYZEL_AGENT/MYZEL_QUELLE).' }),
  });

  registriere(liste, {
    name: 'gedaechtnis_speichern', titel: 'Im Gedächtnis speichern', art: 'anlegen',
    beschreibung: 'Legt einen Eintrag an (Fakt, Kontext, Recherche, Ergebnis, Aufgabe). Doppelte werden erkannt und verstärkt statt neu angelegt. Quellen als URLs in quellen.',
    eingabe: {
      art: z.enum(ARTEN.filter((a) => a !== 'notiz')).optional().describe('Art des Eintrags (Standard kontext)'),
      titel: z.string().min(1).describe('Kurzer Titel'), inhalt: z.string().optional().describe('Inhalt in Markdown'),
      projekt: z.string().optional(), tags: z.array(z.string()).optional(),
      vertraulich: z.enum(VERTRAULICHKEIT).optional(), quellen: z.array(z.string()).optional().describe('Belege (URLs)'),
      relevanz: z.enum(['dauerhaft', 'hoch', 'normal', 'niedrig']).optional(),
      gueltig_ab: z.string().optional(), gueltig_bis: z.string().optional(),
    },
    ausfuehren: (a, ctx) => {
      const projekt = a.projekt || ctx.myzel.konfig.projekt || 'allgemein';
      if (a.vertraulich === 'privat' && !ctx.rechte.privat) throw new RechteFehler(`${ctx.agent} darf keine privaten Einträge anlegen`);
      ctx.pruefe('anlegen', { projekt });
      const metadaten = {};
      if (a.quellen?.length) metadaten.quellen = a.quellen;
      if (a.relevanz) metadaten.relevanz = a.relevanz;
      if (a.gueltig_ab || a.gueltig_bis) metadaten.zeit = { gueltig_ab: a.gueltig_ab || null, gueltig_bis: a.gueltig_bis || null };
      const r = speichernOhneDoppelte(ctx.g, { art: a.art || 'kontext', titel: a.titel, inhalt: a.inhalt || '', projekt, tags: a.tags || [], vertraulich: a.vertraulich || 'intern', quelle: ctx.quelle, metadaten, herkunft: 'ki' });
      ctx.myzel.vektor?.imHintergrund?.().catch(() => {});
      return { ...kurz(r.eintrag), doppelt: r.doppelt, ...(r.doppelt ? { hinweis: 'Gleicher Eintrag war schon da und wurde verstärkt.' } : {}) };
    },
  });

  registriere(liste, {
    name: 'gedaechtnis_suchen', titel: 'Gedächtnis durchsuchen', art: 'lesen',
    beschreibung: 'Sucht im Gedächtnis. Modus netz (Standard: Volltext + Vektor + Netz-Ausbreitung + Relevanz), hybrid, volltext oder vektor.',
    eingabe: { frage: z.string().min(1), modus: z.enum(['netz', 'hybrid', 'volltext', 'vektor']).optional(), limit: zLimit(), projekt: z.string().optional(), art: z.enum(ARTEN).optional(), stichtag: zStichtag },
    ausfuehren: async (a, ctx) => {
      const opts = { limit: a.limit || 10, projekt: a.projekt, art: a.art, maxVertraulich: ctx.maxVertraulich };
      const v = ctx.myzel.vektor;
      let r;
      switch (a.modus || 'netz') {
        case 'volltext': r = ctx.g.suchen(a.frage, opts); break;
        case 'vektor': r = await v.vektorSuche(a.frage, opts); break;
        case 'hybrid': r = await v.hybrid(a.frage, opts); break;
        default: r = await v.netzHybrid(a.frage, { ...opts, stichtag: a.stichtag });
      }
      return { modus: a.modus || 'netz', treffer: ctx.sichtbar(r).map((e) => ({ ...kurz(e), ...(e.wege ? { ueber: e.wege } : {}) })) };
    },
  });

  registriere(liste, {
    name: 'netz_suchen', titel: 'Im Netz suchen', art: 'lesen',
    beschreibung: 'Netz-Suche mit einstellbarer Ausbreitung: Saat aus Volltext und Vektor, dann über Verknüpfungen und Links weiter.',
    eingabe: { frage: z.string().min(1), limit: zLimit(), saat: z.number().int().min(1).max(20).optional(), schritte: z.number().int().min(0).max(4).optional(), daempfung: z.number().min(0).max(1).optional(), netzGewicht: z.number().min(0).max(2).optional(), projekt: z.string().optional(), stichtag: zStichtag },
    ausfuehren: async (a, ctx) => {
      const einst = Object.fromEntries(['saat', 'schritte', 'daempfung', 'netzGewicht'].filter((k) => a[k] != null).map((k) => [k, a[k]]));
      const r = await ctx.myzel.vektor.netzHybrid(a.frage, { limit: a.limit || 10, projekt: a.projekt, maxVertraulich: ctx.maxVertraulich, stichtag: a.stichtag, ...einst });
      return { treffer: ctx.sichtbar(r).map((e) => ({ ...kurz(e), netz: e.netz ?? null, relevanz: e.relevanz ?? null, wege: e.wege ?? null })) };
    },
  });

  registriere(liste, {
    name: 'gedaechtnis_holen', titel: 'Eintrag holen', art: 'lesen',
    beschreibung: 'Holt einen Eintrag vollständig mit seinen Verknüpfungen.',
    eingabe: { id: z.string().min(1), verknuepfungen: z.boolean().optional().describe('Verknüpfungen mitliefern (Standard ja)') },
    ausfuehren: (a, ctx) => {
      const e = ctx.pruefe('lesen', { id: a.id });
      const out = { ...voll(e), relevanz: Number(relevanzVon(ctx.g, e).toFixed(3)) };
      if (a.verknuepfungen !== false) {
        out.verknuepfungen = ctx.g.verknuepfungenVon(e.id).map((k) => {
          const anderes = ctx.g.holen(k.richtung === 'aus' ? k.zu_id : k.von_id);
          return anderes && ctx.sichtbar([anderes]).length ? { richtung: k.richtung, beziehung: k.beziehung, status: k.status, herkunft: k.herkunft, grund: k.grund, gueltig_bis: k.gueltig_bis, mit: kurz(anderes) } : null;
        }).filter(Boolean);
      }
      return out;
    },
  });

  registriere(liste, {
    name: 'gedaechtnis_neueste', titel: 'Neueste Einträge', art: 'lesen',
    beschreibung: 'Listet die zuletzt geänderten Einträge.',
    eingabe: { limit: zLimit(), projekt: z.string().optional(), art: z.enum(ARTEN).optional() },
    ausfuehren: (a, ctx) => ({ eintraege: ctx.sichtbar(ctx.g.neueste({ limit: a.limit || 10, projekt: a.projekt, art: a.art, maxVertraulich: ctx.maxVertraulich })).map(kurz) }),
  });

  registriere(liste, {
    name: 'gedaechtnis_kontext', titel: 'Vorwissen zu einer Aufgabe', art: 'lesen',
    beschreibung: 'Liefert passendes Vorwissen zu einer Aufgabe: Dauerhaftes, Kontext, Fakten und Netz-Treffer mit Umwegen. Vor jeder Aufgabe aufrufen.',
    eingabe: { aufgabe: z.string().min(1), limit: zLimit(8), projekt: z.string().optional(), stichtag: zStichtag },
    ausfuehren: async (a, ctx) => {
      const r = await ctx.myzel.vektor.kontextFuer(a.aufgabe, { limit: a.limit || 8, projekt: a.projekt, erlaubtPrivat: ctx.rechte.privat, stichtag: a.stichtag ? new Date(a.stichtag) : new Date() });
      const liste = Array.isArray(r) ? r : r.eintraege || [];
      return { eintraege: ctx.sichtbar(liste).map((e) => ({ ...kurz(e), inhalt: String(e.inhalt || '').slice(0, 1500), grund: e.grund || e.warum || null })) };
    },
  });

  registriere(liste, {
    name: 'gedaechtnis_verknuepfen', titel: 'Einträge verknüpfen', art: 'ergaenzen',
    beschreibung: `Verknüpft zwei Einträge. Beziehungen: ${BEZIEHUNGEN.join(', ')}.`,
    eingabe: { von: z.string().min(1), zu: z.string().min(1), beziehung: z.enum(BEZIEHUNGEN).optional(), grund: z.string().optional(), gueltig_ab: z.string().optional(), gueltig_bis: z.string().optional() },
    ausfuehren: (a, ctx) => {
      ctx.pruefe('ergaenzen', { id: a.von }); ctx.pruefe('lesen', { id: a.zu });
      const k = ctx.g.verknuepfen(a.von, a.zu, a.beziehung || 'verwandt', { herkunft: 'ki', grund: a.grund || null, gueltig_ab: a.gueltig_ab || null, gueltig_bis: a.gueltig_bis || null });
      return { verknuepft: true, ...k };
    },
  });

  registriere(liste, {
    name: 'gedaechtnis_aktualisieren', titel: 'Eintrag aktualisieren', art: 'aendern',
    beschreibung: 'Ändert einen Eintrag. Status, Tags und Metadaten zu setzen braucht „ergänzen“; Titel oder Inhalt fremder Einträge zu überschreiben braucht „ändern“. Optional basis_rev gegen Konflikte.',
    eingabe: { id: z.string().min(1), titel: z.string().optional(), inhalt: z.string().optional(), tags: z.array(z.string()).optional(), status: z.enum(STATUS).optional(), metadaten: z.record(z.string(), z.any()).optional(), basis_rev: z.string().optional() },
    ausfuehren: (a, ctx) => {
      const ueberschreibt = a.titel != null || a.inhalt != null;
      const e = ctx.pruefe(ueberschreibt ? 'aendern' : 'ergaenzen', { id: a.id });
      if (e.art === 'notiz' && ueberschreibt) throw new GedaechtnisFehler('Notizen bitte mit notiz_aendern bearbeiten');
      if (ueberschreibt) ctx.merkeVorher(JSON.stringify({ titel: e.titel, inhalt: e.inhalt }));
      const felder = Object.fromEntries(['titel', 'inhalt', 'tags', 'status', 'metadaten'].filter((k) => a[k] != null).map((k) => [k, a[k]]));
      return kurz(ctx.g.aktualisieren(a.id, felder, { basisRev: a.basis_rev, herkunft: 'ki' }));
    },
  });

  registriere(liste, {
    name: 'aufgabe_abschliessen', titel: 'Aufgabe abschließen', art: 'anlegen',
    beschreibung: 'Speichert das Ergebnis einer Aufgabe, verknüpft es (beantwortet) und setzt die Aufgabe auf erledigt. Ohne aufgabe_id wird die Aufgabe angelegt.',
    eingabe: { aufgabe_id: z.string().optional(), aufgabe: z.string().optional().describe('Text der Aufgabe, falls keine ID'), ergebnis: z.string().min(1), titel: z.string().optional(), projekt: z.string().optional(), quellen: z.array(z.string()).optional() },
    ausfuehren: (a, ctx) => {
      const g = ctx.g;
      const projekt = a.projekt || ctx.myzel.konfig.projekt || 'allgemein';
      let aufgabe = a.aufgabe_id ? ctx.pruefe('ergaenzen', { id: a.aufgabe_id }) : null;
      if (!aufgabe) {
        if (!a.aufgabe) throw new GedaechtnisFehler('aufgabe_id oder aufgabe angeben');
        ctx.pruefe('anlegen', { projekt });
        aufgabe = g.speichern({ art: 'aufgabe', titel: a.aufgabe.split('\n')[0].slice(0, 120), inhalt: a.aufgabe, projekt, quelle: ctx.quelle, status: 'laeuft', herkunft: 'ki' });
      }
      const ergebnis = g.speichern({ art: 'ergebnis', titel: a.titel || `Antwort von ${ctx.agent}: ${aufgabe.titel}`.slice(0, 160), inhalt: a.ergebnis, projekt: aufgabe.projekt, quelle: ctx.quelle, metadaten: a.quellen?.length ? { quellen: a.quellen } : {}, herkunft: 'ki' });
      g.verknuepfen(ergebnis.id, aufgabe.id, 'beantwortet', { herkunft: 'ki' });
      g.aktualisieren(aufgabe.id, { status: 'erledigt', metadaten: { agent: ctx.agent } }, { herkunft: 'ki' });
      ctx.myzel.pflege?.verarbeite({ aufgabe: g.holen(aufgabe.id), ergebnis, text: a.ergebnis });
      return { aufgabe: kurz(g.holen(aufgabe.id)), ergebnis: kurz(ergebnis) };
    },
  });

  registriere(liste, {
    name: 'notizen_graph', titel: 'Notiz-Graph', art: 'lesen',
    beschreibung: 'Knoten und Kanten des Notiz-Graphen (Links, KI-Bezüge, Platzhalter), optional gefiltert nach Ordner oder Projekt.',
    eingabe: { ordner: z.string().optional(), projekt: z.string().optional(), tags: z.boolean().optional(), platzhalter: z.boolean().optional() },
    ausfuehren: (a, ctx) => {
      const gr = notizGraph(ctx.g, { ordner: a.ordner, projekt: a.projekt, mitTags: !!a.tags, mitPlatzhaltern: a.platzhalter !== false, mitPrivaten: ctx.rechte.privat, hierarchie: ctx.myzel.hierarchie });
      const knoten = gr.knoten.filter((k) => k.art !== 'notiz' || ctx.sichtbar([{ id: k.id, pfad: k.pfad, projekt: k.projekt }]).length);
      const ids = new Set(knoten.map((k) => k.id));
      return { knoten: knoten.map(({ id, titel, pfad, art, grad, thema }) => ({ id, titel, pfad, art, grad, thema })), kanten: gr.kanten.filter((k) => ids.has(k.von) && ids.has(k.zu)) };
    },
  });

  registriere(liste, {
    name: 'gedaechtnis_statistik', titel: 'Statistik', art: 'lesen',
    beschreibung: 'Zahlen zum Gedächtnis: Einträge je Art und Projekt, Verknüpfungen, Notizen, Vektoren.',
    eingabe: { projekt: z.string().optional() },
    ausfuehren: (a, ctx) => ({ ...ctx.g.statistik({ projekt: a.projekt }), notizen: ctx.myzel.notizen?.statistik?.() ?? null, vektor: ctx.myzel.vektor?.status?.() ?? null }),
  });
}
