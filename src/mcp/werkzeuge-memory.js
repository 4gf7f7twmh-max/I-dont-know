// MCP-Memory-Standardwerkzeuge (englische Namen wie beim Referenzserver) plus Zeitwerkzeuge.
// Entität = Eintrag, Beobachtung = Listenpunkt, Relation = Verknüpfung (freie Typen als verwandt + memory:<typ>).
import { z } from 'zod';
import { registriere } from './werkzeuge.js';

const zEntitaet = z.object({ name: z.string().min(1), entityType: z.string().optional(), observations: z.array(z.string()).optional() });
const zRelation = z.object({ from: z.string().min(1), to: z.string().min(1), relationType: z.string().min(1) });
const wg = (ctx) => ctx.myzel.wissensgraph(ctx.quelle);

/** Prüft jede genannte Entität (Ordner, Projekte, privat, eigen/fremd). */
function jede(ctx, namen, aktion) {
  const w = wg(ctx);
  for (const n of namen) { const e = w.finde(n, { maxVertraulich: ctx.maxVertraulich }); if (e) ctx.pruefe(aktion, { eintrag: e }); }
  return w;
}
const sichtbarerGraph = (ctx, gr) => {
  const ents = gr.entities.filter((e) => ctx.sichtbar([ctx.g.holen(e.id)]).length);
  const namen = new Set(ents.map((e) => e.name));
  return { entities: ents.map(({ id, ...rest }) => rest), relations: gr.relations.filter((r) => namen.has(r.from) && namen.has(r.to)) };
};

export function werkzeugeMemory(liste) {
  registriere(liste, {
    name: 'create_entities', titel: 'Entitäten anlegen', art: 'anlegen',
    beschreibung: 'Legt Entitäten an (Notiz im Ordner Entitäten/). Vorhandene werden nicht doppelt angelegt; ihre Beobachtungen werden ergänzt.',
    eingabe: { entities: z.array(zEntitaet).min(1) },
    ausfuehren: (a, ctx) => { ctx.pruefe('anlegen', { pfad: 'Entitäten/x.md' }); return { entities: wg(ctx).createEntities(a.entities).map(({ id, ...r }) => r) }; },
  });
  registriere(liste, {
    name: 'create_relations', titel: 'Relationen anlegen', art: 'ergaenzen',
    beschreibung: 'Verknüpft Entitäten. Typen aus Myzels Beziehungen direkt, andere als verwandt mit grund memory:<typ>.',
    eingabe: { relations: z.array(zRelation).min(1) },
    ausfuehren: (a, ctx) => ({ relations: jede(ctx, a.relations.map((r) => r.from), 'ergaenzen').createRelations(a.relations) }),
  });
  registriere(liste, {
    name: 'add_observations', titel: 'Beobachtungen ergänzen', art: 'ergaenzen',
    beschreibung: 'Ergänzt Beobachtungen (Listenpunkte) einer Entität; vorhandene werden übersprungen.',
    eingabe: { observations: z.array(z.object({ entityName: z.string().min(1), contents: z.array(z.string()).min(1) })).min(1) },
    ausfuehren: (a, ctx) => ({ results: jede(ctx, a.observations.map((o) => o.entityName), 'ergaenzen').addObservations(a.observations) }),
  });
  registriere(liste, {
    name: 'delete_entities', titel: 'Entitäten löschen', art: 'loeschen',
    beschreibung: 'Löscht Entitäten (Notizen wandern in den Papierkorb). Besser: fakt_ersetzen oder relation_beenden, wenn sich nur etwas geändert hat.',
    eingabe: { entityNames: z.array(z.string()).min(1) },
    ausfuehren: (a, ctx) => ({ geloescht: jede(ctx, a.entityNames, 'loeschen').deleteEntities(a.entityNames) }),
  });
  registriere(liste, {
    name: 'delete_observations', titel: 'Beobachtungen löschen', art: 'loeschen',
    beschreibung: 'Entfernt Beobachtungen. Besser: beobachtung_ersetzen (das Alte bleibt mit „bis“ erhalten).',
    eingabe: { deletions: z.array(z.object({ entityName: z.string().min(1), observations: z.array(z.string()).min(1) })).min(1) },
    ausfuehren: (a, ctx) => { jede(ctx, a.deletions.map((d) => d.entityName), 'loeschen').deleteObservations(a.deletions); return { ok: true }; },
  });
  registriere(liste, {
    name: 'delete_relations', titel: 'Relationen löschen', art: 'loeschen',
    beschreibung: 'Entfernt Relationen. Besser: relation_beenden (bleibt als beendet sichtbar).',
    eingabe: { relations: z.array(zRelation).min(1) },
    ausfuehren: (a, ctx) => { jede(ctx, a.relations.map((r) => r.from), 'loeschen').deleteRelations(a.relations); return { ok: true }; },
  });
  registriere(liste, {
    name: 'read_graph', titel: 'Graph lesen', art: 'lesen',
    beschreibung: 'Alle Entitäten mit Beobachtungen und Relationen.',
    eingabe: { limit: z.number().int().min(1).max(2000).optional() },
    ausfuehren: (a, ctx) => sichtbarerGraph(ctx, wg(ctx).readGraph({ limit: a.limit || 500 })),
  });
  registriere(liste, {
    name: 'search_nodes', titel: 'Knoten suchen', art: 'lesen',
    beschreibung: 'Sucht Entitäten und Einträge (Netz-Suche) und liefert sie als Entitäten mit Relationen.',
    eingabe: { query: z.string().min(1), limit: z.number().int().min(1).max(50).optional() },
    ausfuehren: async (a, ctx) => sichtbarerGraph(ctx, await wg(ctx).searchNodes(a.query, { limit: a.limit || 10 })),
  });
  registriere(liste, {
    name: 'open_nodes', titel: 'Knoten öffnen', art: 'lesen',
    beschreibung: 'Öffnet Entitäten nach Namen.',
    eingabe: { names: z.array(z.string()).min(1) },
    ausfuehren: (a, ctx) => sichtbarerGraph(ctx, wg(ctx).openNodes(a.names)),
  });
  registriere(liste, {
    name: 'beobachtung_ersetzen', titel: 'Beobachtung ersetzen', art: 'ergaenzen',
    beschreibung: 'Ersetzt eine Beobachtung: die alte bleibt mit „bis <Datum>“ erhalten, die neue kommt mit „seit <Datum>“ dazu.',
    eingabe: { entityName: z.string().min(1), alt: z.string().min(1), neu: z.string().min(1) },
    ausfuehren: (a, ctx) => { const { id, ...r } = jede(ctx, [a.entityName], 'ergaenzen').beobachtungErsetzen(a.entityName, a.alt, a.neu); return r; },
  });
  registriere(liste, {
    name: 'relation_beenden', titel: 'Relation beenden', art: 'ergaenzen',
    beschreibung: 'Beendet eine Relation (gueltig_bis, beendet_am); sie bleibt für Fragen nach früher sichtbar.',
    eingabe: { from: z.string().min(1), to: z.string().min(1), relationType: z.string().min(1), bis: z.string().optional().describe('JJJJ-MM-TT, Standard heute') },
    ausfuehren: (a, ctx) => jede(ctx, [a.from], 'ergaenzen').relationBeenden(a.from, a.to, a.relationType, { bis: a.bis }),
  });
  registriere(liste, {
    name: 'fakt_ersetzen', titel: 'Fakt ersetzen', art: 'ergaenzen',
    beschreibung: 'Ersetzt einen Fakt, ohne ihn zu löschen: der alte bekommt gueltig_bis, der neue gueltig_ab und eine Verknüpfung ersetzt.',
    eingabe: { name: z.string().min(1).describe('Titel des Fakts oder der Entität'), inhalt: z.string().min(1), ab: z.string().optional().describe('JJJJ-MM-TT, Standard heute') },
    ausfuehren: (a, ctx) => {
      const r = jede(ctx, [a.name], 'ergaenzen').faktErsetzen(a.name, a.inhalt, { ab: a.ab });
      return { alt: r.alt ? { id: r.alt.id, titel: r.alt.titel, gueltig_bis: r.alt.metadaten?.zeit?.gueltig_bis } : null, neu: r.neu ? { id: r.neu.id, titel: r.neu.titel, gueltig_ab: r.neu.metadaten?.zeit?.gueltig_ab } : r };
    },
  });
  registriere(liste, {
    name: 'zeit_verlauf', titel: 'Zeitverlauf', art: 'lesen',
    beschreibung: 'Zeigt die Kette der Fassungen eines Fakts (ersetzt/abgelöst) mit Gültigkeiten.',
    eingabe: { name: z.string().min(1) },
    ausfuehren: (a, ctx) => { jede(ctx, [a.name], 'lesen'); return wg(ctx).zeitVerlauf(a.name); },
  });
}
