// Werkzeuge für den Vault: Notizen, Graph, Canvas, Ansichten (.base).
import { z } from 'zod';
import { registriere } from './werkzeuge.js';
import { notizenSuchen } from '../wissen/notizsuche.js';
import { notizGraph, notizNachbarn } from '../wissen/graph.js';
import { GedaechtnisFehler } from '../gedaechtnis/store.js';

const notizKurz = (n) => n && ({ id: n.id, titel: n.titel, pfad: n.pfad, ...(n.ausschnitt || n.snippet ? { ausschnitt: n.ausschnitt || n.snippet } : {}), ...(n.score != null ? { score: n.score } : {}) });

function notizMuss(ctx, ref, aktion) {
  const n = ctx.myzel.notizen.lesen(ref);
  if (!n) throw new GedaechtnisFehler(`Notiz „${ref}“ nicht gefunden`, 'nicht_gefunden');
  ctx.pruefe(aktion, { eintrag: ctx.g.holen(n.id), pfad: n.pfad });
  return n;
}

const zKnoten = z.object({ id: z.string().optional(), type: z.enum(['text', 'file', 'link', 'group']), text: z.string().optional(), file: z.string().optional(), url: z.string().optional(), label: z.string().optional(), x: z.number().optional(), y: z.number().optional(), width: z.number().optional(), height: z.number().optional(), color: z.string().optional() }).passthrough();
const zKante = z.object({ id: z.string().optional(), fromNode: z.string(), toNode: z.string(), fromSide: z.string().optional(), toSide: z.string().optional(), label: z.string().optional(), color: z.string().optional() }).passthrough();

export function werkzeugeWissen(liste) {
  registriere(liste, {
    name: 'notizen_suchen', titel: 'Notizen suchen', art: 'lesen',
    beschreibung: 'Sucht Notizen im Vault (Volltext, Vektor und Netz).',
    eingabe: { frage: z.string().min(1), limit: z.number().int().min(1).max(100).optional(), projekt: z.string().optional() },
    ausfuehren: async (a, ctx) => {
      const r = await notizenSuchen({ g: ctx.g, vektor: ctx.myzel.vektor, notizen: ctx.myzel.notizen }, a.frage, { limit: a.limit || 20, projekt: a.projekt, maxVertraulich: ctx.maxVertraulich });
      return { treffer: ctx.sichtbar(r).map(notizKurz) };
    },
  });
  registriere(liste, {
    name: 'notiz_lesen', titel: 'Notiz lesen', art: 'lesen',
    beschreibung: 'Liest eine Notiz (Titel, Pfad oder ID) mit vollem Text, Eigenschaften, Links und Revision (für notiz_aendern).',
    eingabe: { ref: z.string().min(1) },
    ausfuehren: (a, ctx) => {
      const n = notizMuss(ctx, a.ref, 'lesen');
      return { id: n.id, titel: n.titel, pfad: n.pfad, rev: n.rev, text: n.text, eigenschaften: n.frontmatter, tags: n.tags, aliase: n.aliase, links: n.links.map((l) => ({ ziel: l.ziel, aufgeloest: !!l.ziel_id, art: l.art, property: l.property })), quelle: n.quelle, geaendert_am: n.geaendert_am };
    },
  });
  registriere(liste, {
    name: 'notiz_backlinks', titel: 'Rückverweise', art: 'lesen',
    beschreibung: 'Notizen, die auf diese Notiz verlinken.',
    eingabe: { ref: z.string().min(1) },
    ausfuehren: (a, ctx) => { const n = notizMuss(ctx, a.ref, 'lesen'); return { backlinks: ctx.sichtbar(ctx.myzel.notizen.backlinks(n.id)).map(notizKurz) }; },
  });
  registriere(liste, {
    name: 'notizen_platzhalter', titel: 'Platzhalter', art: 'lesen',
    beschreibung: 'Links auf Notizen, die es noch nicht gibt, mit der Zahl der Verweise.',
    ausfuehren: (_, ctx) => ({ platzhalter: ctx.myzel.notizen.platzhalter() }),
  });
  registriere(liste, {
    name: 'notiz_anlegen', titel: 'Notiz anlegen', art: 'anlegen',
    beschreibung: 'Legt eine Markdown-Notiz im Vault an. [[Links]] und #tags im Text werden erkannt. Eigenschaften landen im Frontmatter.',
    eingabe: { titel: z.string().min(1), text: z.string().optional().describe('Körper in Markdown'), ordner: z.string().optional(), eigenschaften: z.record(z.string(), z.any()).optional(), projekt: z.string().optional() },
    ausfuehren: (a, ctx) => {
      const pfad = `${a.ordner ? `${a.ordner.replace(/\/+$/, '')}/` : ''}${a.titel}.md`;
      ctx.pruefe('anlegen', { pfad, projekt: a.projekt });
      const n = ctx.myzel.notizen.anlegen({ titel: a.titel, ordner: a.ordner || '', koerper: a.text || '', frontmatter: a.eigenschaften || {}, herkunft: 'ki', quelle: ctx.quelle, projekt: a.projekt, grund: `angelegt von ${ctx.agent}` });
      return { id: n.id, titel: n.titel, pfad: n.pfad, rev: n.rev };
    },
  });
  registriere(liste, {
    name: 'notiz_ergaenzen', titel: 'Notiz ergänzen', art: 'ergaenzen',
    beschreibung: 'Hängt Text an eine Notiz an (optional unter einer Überschrift). Überschreibt nichts.',
    eingabe: { ref: z.string().min(1), text: z.string().min(1), ueberschrift: z.string().optional() },
    ausfuehren: (a, ctx) => {
      const n = notizMuss(ctx, a.ref, 'ergaenzen');
      const r = ctx.myzel.notizen.ergaenzen(n.id, a.text, { herkunft: 'ki', quelle: ctx.quelle, ueberschrift: a.ueberschrift, grund: `ergänzt von ${ctx.agent}` });
      return { id: r.id, pfad: r.pfad, rev: r.rev };
    },
  });
  registriere(liste, {
    name: 'notiz_aendern', titel: 'Notiz ändern', art: 'aendern',
    beschreibung: 'Ersetzt den vollen Text einer Notiz. basis_rev aus notiz_lesen angeben; bei Konflikt kommt der aktuelle Stand zurück. Fremde Notizen ändern braucht „ändern“.',
    eingabe: { ref: z.string().min(1), text: z.string(), basis_rev: z.string().optional() },
    ausfuehren: (a, ctx) => {
      const n = notizMuss(ctx, a.ref, 'aendern');
      ctx.merkeVorher(n.text);
      try {
        const r = ctx.myzel.notizen.speichern(n.id, a.text, { basisRev: a.basis_rev, herkunft: 'ki', quelle: ctx.quelle, grund: `geändert von ${ctx.agent}` });
        return { id: r.id, pfad: r.pfad, rev: r.rev };
      } catch (e) {
        if (e.code === 'konflikt') return { konflikt: true, meldung: e.message, aktuelle_rev: e.aktuelleRev, aktueller_text: e.aktuellerText };
        throw e;
      }
    },
  });
  registriere(liste, {
    name: 'notiz_umbenennen', titel: 'Notiz umbenennen', art: 'aendern',
    beschreibung: 'Benennt eine Notiz um oder verschiebt sie; Links in anderen Notizen werden angepasst.',
    eingabe: { ref: z.string().min(1), neuer_pfad: z.string().min(1) },
    ausfuehren: (a, ctx) => {
      const n = notizMuss(ctx, a.ref, 'aendern');
      ctx.pruefe('anlegen', { pfad: a.neuer_pfad });
      const r = ctx.myzel.notizen.umbenennen(n.id, a.neuer_pfad, { herkunft: 'ki' });
      return { id: r.id, alt: n.pfad, pfad: r.pfad };
    },
  });
  registriere(liste, {
    name: 'notiz_loeschen', titel: 'Notiz löschen', art: 'loeschen',
    beschreibung: 'Verschiebt eine Notiz in den Papierkorb (.trash); Versionen bleiben.',
    eingabe: { ref: z.string().min(1) },
    ausfuehren: (a, ctx) => { const n = notizMuss(ctx, a.ref, 'loeschen'); ctx.merkeVorher(n.text); return { geloescht: ctx.myzel.notizen.loeschen(n.id, { herkunft: 'ki' }), pfad: n.pfad }; },
  });
  registriere(liste, {
    name: 'graph_global', titel: 'Globaler Graph', art: 'lesen',
    beschreibung: 'Der ganze Notiz-Graph mit Themen-Gruppen aus der Netz-Hierarchie.',
    eingabe: { tags: z.boolean().optional(), anhaenge: z.boolean().optional() },
    ausfuehren: (a, ctx) => {
      const gr = notizGraph(ctx.g, { hierarchie: ctx.myzel.hierarchie, mitTags: !!a.tags, mitAnhaengen: !!a.anhaenge, mitPrivaten: ctx.rechte.privat });
      const knoten = gr.knoten.filter((k) => k.art !== 'notiz' || ctx.sichtbar([{ id: k.id, pfad: k.pfad, projekt: k.projekt }]).length);
      const ids = new Set(knoten.map((k) => k.id));
      return { knoten: knoten.map(({ id, titel, pfad, art, grad, thema, bereich }) => ({ id, titel, pfad, art, grad, thema, bereich })), kanten: gr.kanten.filter((k) => ids.has(k.von) && ids.has(k.zu)), gruppen: gr.gruppen };
    },
  });
  registriere(liste, {
    name: 'graph_nachbarn', titel: 'Nachbarn im Graph', art: 'lesen',
    beschreibung: 'Die Nachbarschaft einer Notiz bis zur angegebenen Tiefe.',
    eingabe: { ref: z.string().min(1), tiefe: z.number().int().min(1).max(4).optional() },
    ausfuehren: (a, ctx) => {
      const n = notizMuss(ctx, a.ref, 'lesen');
      const gr = notizNachbarn(ctx.g, n.id, { tiefe: a.tiefe || 1, mitPrivaten: ctx.rechte.privat });
      const knoten = gr.knoten.filter((k) => k.art !== 'notiz' || ctx.sichtbar([{ id: k.id, pfad: k.pfad, projekt: k.projekt }]).length);
      const ids = new Set(knoten.map((k) => k.id));
      return { knoten: knoten.map(({ id, titel, pfad, art }) => ({ id, titel, pfad, art })), kanten: gr.kanten.filter((k) => ids.has(k.von) && ids.has(k.zu)) };
    },
  });
  registriere(liste, {
    name: 'canvas_liste', titel: 'Canvas-Liste', art: 'lesen',
    beschreibung: 'Alle Canvas-Dateien (.canvas) im Vault.',
    ausfuehren: (_, ctx) => ({ canvasse: ctx.myzel.canvasse.liste().filter((c) => ctx.sichtbar([{ pfad: c.pfad }]).length) }),
  });
  registriere(liste, {
    name: 'canvas_lesen', titel: 'Canvas lesen', art: 'lesen',
    beschreibung: 'Liest ein Canvas (JSON Canvas 1.0: nodes, edges).',
    eingabe: { pfad: z.string().min(1) },
    ausfuehren: (a, ctx) => { const c = ctx.myzel.canvasse.lesen(a.pfad); ctx.pruefe('lesen', { pfad: c.pfad }); return c; },
  });
  registriere(liste, {
    name: 'canvas_anlegen', titel: 'Canvas anlegen', art: 'anlegen',
    beschreibung: 'Legt ein neues Canvas an. Knoten: text, file (Pfad im Vault), link (url), group.',
    eingabe: { pfad: z.string().min(1), nodes: z.array(zKnoten).optional(), edges: z.array(zKante).optional() },
    ausfuehren: (a, ctx) => {
      const { rel } = ctx.myzel.canvasse.pfad(a.pfad);
      ctx.pruefe('anlegen', { pfad: rel });
      const r = ctx.myzel.canvasse.anlegen(rel, { nodes: a.nodes || [], edges: a.edges || [] }, { herkunft: 'ki', quelle: ctx.quelle, grund: `angelegt von ${ctx.agent}` });
      return { pfad: r.pfad, knoten: r.daten.nodes.length, kanten: r.daten.edges.length };
    },
  });
  registriere(liste, {
    name: 'canvas_ergaenzen', titel: 'Canvas ergänzen', art: 'ergaenzen',
    beschreibung: 'Fügt einem Canvas Knoten und Kanten hinzu; Knoten ohne Lage landen rechts neben dem Bestehenden.',
    eingabe: { pfad: z.string().min(1), nodes: z.array(zKnoten).optional(), edges: z.array(zKante).optional() },
    ausfuehren: (a, ctx) => {
      const { rel } = ctx.myzel.canvasse.pfad(a.pfad);
      ctx.pruefe('ergaenzen', { pfad: rel });
      const r = ctx.myzel.canvasse.ergaenzen(rel, { nodes: a.nodes || [], edges: a.edges || [] }, { herkunft: 'ki', quelle: ctx.quelle, grund: `ergänzt von ${ctx.agent}` });
      return { pfad: r.pfad, knoten: r.daten.nodes.length, kanten: r.daten.edges.length };
    },
  });
  registriere(liste, {
    name: 'ansichten_liste', titel: 'Ansichten', art: 'lesen',
    beschreibung: 'Alle Ansichten (.base, Obsidian Bases) im Vault.',
    ausfuehren: (_, ctx) => ({ ansichten: ctx.myzel.basen.liste().filter((b) => ctx.sichtbar([{ pfad: b.pfad }]).length) }),
  });
  registriere(liste, {
    name: 'ansicht_lesen', titel: 'Ansicht auswerten', art: 'lesen',
    beschreibung: 'Wertet eine Ansicht aus: Spalten und Zeilen nach Filtern, Formeln und Sortierung.',
    eingabe: { pfad: z.string().min(1), ansicht: z.string().optional().describe('Name oder Nummer der Ansicht') },
    ausfuehren: (a, ctx) => {
      const { rel } = ctx.myzel.basen.pfad(a.pfad);
      ctx.pruefe('lesen', { pfad: rel });
      const r = ctx.myzel.basen.auswerten(rel, { ansicht: a.ansicht });
      return { ...r, zeilen: r.zeilen.filter((z) => ctx.sichtbar([ctx.g.holen(z.id)]).length) };
    },
  });
}
