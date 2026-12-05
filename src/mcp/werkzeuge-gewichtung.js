// Relevanz und Verdichtung als MCP-Werkzeuge.
import { z } from 'zod';
import { registriere } from './werkzeuge.js';
import { relevanzDetails, relevanzSetzen } from '../gedaechtnis/gewichtung.js';
import { verdichtungVorschlagen, verdichtungAnwenden, verdichtungZuruecknehmen, VERDICHTBAR } from '../gedaechtnis/verdichtung.js';

export function werkzeugeGewichtung(liste) {
  registriere(liste, {
    name: 'relevanz_zeigen', titel: 'Relevanz zeigen', art: 'lesen',
    beschreibung: 'Zeigt die Relevanz eines Eintrags mit allen Faktoren (Art, Stufe, Alter, Nutzung, Vernetzung, Gültigkeit).',
    eingabe: { id: z.string().min(1) },
    ausfuehren: (a, ctx) => { const e = ctx.pruefe('lesen', { id: a.id }); return { id: e.id, titel: e.titel, ...relevanzDetails(ctx.g, e) }; },
  });
  registriere(liste, {
    name: 'relevanz_setzen', titel: 'Relevanz setzen', art: 'ergaenzen',
    beschreibung: 'Setzt die Relevanzstufe: dauerhaft, hoch, normal oder niedrig (Aliase wichtig, langfristig, immer, unwichtig).',
    eingabe: { id: z.string().min(1), stufe: z.string().min(1) },
    ausfuehren: (a, ctx) => { ctx.pruefe('ergaenzen', { id: a.id }); const e = relevanzSetzen(ctx.g, a.id, a.stufe, { herkunft: 'ki' }); return { id: e.id, titel: e.titel, relevanz: e.metadaten?.relevanz }; },
  });
  registriere(liste, {
    name: 'verdichtung_vorschlagen', titel: 'Verdichtung vorschlagen', art: 'ergaenzen',
    beschreibung: `Sucht Gruppen sehr ähnlicher Einträge (${VERDICHTBAR.join(', ')}) und schlägt je Gruppe eine Zusammenfassung vor. Ändert nichts an den Einträgen.`,
    eingabe: { projekt: z.string().optional(), art: z.enum(VERDICHTBAR).optional(), limit: z.number().int().min(1).max(50).optional() },
    ausfuehren: async (a, ctx) => {
      const r = await verdichtungVorschlagen(ctx.g, { projekt: a.projekt, art: a.art, limit: a.limit || 10, ki: ctx.myzel.ki });
      return { vorschlaege: r.filter((v) => (v.quellen || []).every((id) => ctx.sichtbar([ctx.g.holen(id)]).length)) };
    },
  });
  registriere(liste, {
    name: 'verdichtung_anwenden', titel: 'Verdichtung anwenden', art: 'ergaenzen',
    beschreibung: 'Legt die Zusammenfassung an; die Quellen bleiben erhalten und werden nur abgewertet (verdichtet_in). Rücknahme mit verdichtung_zuruecknehmen.',
    eingabe: { vorschlag: z.string().optional().describe('ID aus verdichtung_vorschlagen'), quellen: z.array(z.string()).optional(), titel: z.string().optional(), inhalt: z.string().optional() },
    ausfuehren: (a, ctx) => {
      for (const id of a.quellen || []) ctx.pruefe('ergaenzen', { id });
      const e = verdichtungAnwenden(ctx.g, { vorschlag: a.vorschlag, quellen: a.quellen, titel: a.titel, inhalt: a.inhalt, quelle: ctx.quelle });
      return { id: e.id, titel: e.titel, quellen: e.metadaten?.verdichtung?.quellen || a.quellen || [] };
    },
  });
  registriere(liste, {
    name: 'verdichtung_zuruecknehmen', titel: 'Verdichtung zurücknehmen', art: 'ergaenzen',
    beschreibung: 'Nimmt eine Verdichtung zurück: Zusammenfassung weg, Quellen wieder voll gewichtet.',
    eingabe: { id: z.string().min(1).describe('ID der Zusammenfassung') },
    ausfuehren: (a, ctx) => { ctx.pruefe('ergaenzen', { id: a.id }); return verdichtungZuruecknehmen(ctx.g, a.id); },
  });
}
