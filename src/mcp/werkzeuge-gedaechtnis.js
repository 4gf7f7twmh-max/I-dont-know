// Werkzeuge der Notizpflege: Bezüge, Duplikate, Regeln, Läufe, KI-Canvas.
import { z } from 'zod';
import { registriere } from './werkzeuge.js';

const np = (ctx) => ctx.myzel.notizpflege;
const beide = (ctx, a, b, aktion) => { ctx.pruefe(aktion, { id: a }); ctx.pruefe(aktion, { id: b }); };

export function werkzeugeGedaechtnis(liste) {
  registriere(liste, {
    name: 'notiz_bezuege_vorschlagen', titel: 'Bezüge vorschlagen', art: 'ergaenzen',
    beschreibung: 'Sucht ähnliche, noch nicht verbundene Notizen und legt sie als offene Bezugsvorschläge ab. Liefert auch die bisher offenen.',
    eingabe: { limit: z.number().int().min(1).max(100).optional() },
    ausfuehren: (a, ctx) => {
      const neu = np(ctx).bezuegeVorschlagen({ limit: a.limit || 20 });
      return { neu: neu.length, offen: np(ctx).offeneBezuege({ limit: a.limit || 50 }).filter((p) => ctx.sichtbar([ctx.g.holen(p.a_id), ctx.g.holen(p.b_id)]).length === 2) };
    },
  });
  registriere(liste, {
    name: 'notiz_bezug_entscheiden', titel: 'Bezug entscheiden', art: 'ergaenzen',
    beschreibung: 'Nimmt einen Bezug an (Eigenschaft ki-verwandt, nie [[Link]] im Text) oder lehnt ihn ab. Rückgängig mit notiz_pflege_rueckgaengig.',
    eingabe: { a: z.string().min(1), b: z.string().min(1), entscheidung: z.enum(['angenommen', 'abgelehnt']) },
    ausfuehren: (x, ctx) => { beide(ctx, x.a, x.b, 'ergaenzen'); return np(ctx).bezugEntscheiden(x.a, x.b, x.entscheidung, { herkunft: 'ki' }); },
  });
  registriere(liste, {
    name: 'notiz_duplikate_finden', titel: 'Duplikate finden', art: 'ergaenzen',
    beschreibung: 'Sucht Notizen mit fast gleichem Inhalt und legt sie als offene Duplikat-Paare ab.',
    eingabe: { limit: z.number().int().min(1).max(100).optional() },
    ausfuehren: (a, ctx) => {
      const neu = np(ctx).duplikateFinden({ limit: a.limit || 20 });
      return { neu: neu.length, offen: np(ctx).offeneDuplikate({ limit: a.limit || 50 }).filter((p) => ctx.sichtbar([ctx.g.holen(p.a_id), ctx.g.holen(p.b_id)]).length === 2) };
    },
  });
  registriere(liste, {
    name: 'notiz_duplikate_vorschau', titel: 'Duplikate: Vorschau', art: 'lesen',
    beschreibung: 'Zeigt, wie zwei Notizen zusammengeführt würden (welche bleibt, vereinigter Text).',
    eingabe: { a: z.string().min(1), b: z.string().min(1) },
    ausfuehren: (x, ctx) => { beide(ctx, x.a, x.b, 'lesen'); return np(ctx).duplikateVorschau(x.a, x.b); },
  });
  registriere(liste, {
    name: 'notiz_duplikate_zusammenfuehren', titel: 'Duplikate zusammenführen', art: 'aendern',
    beschreibung: 'Führt zwei Notizen zusammen: die ältere bleibt, die jüngere geht in den Papierkorb, ihr Titel wird Alias. Rückgängig machbar.',
    eingabe: { a: z.string().min(1), b: z.string().min(1) },
    ausfuehren: (x, ctx) => { beide(ctx, x.a, x.b, 'aendern'); return np(ctx).duplikateZusammenfuehren(x.a, x.b, { herkunft: 'ki' }); },
  });
  registriere(liste, {
    name: 'notiz_pflege_probelauf', titel: 'Regeln: Probelauf', art: 'lesen',
    beschreibung: 'Zeigt, was die Notizpflege-Regeln ändern würden, ohne etwas zu ändern.',
    ausfuehren: (_, ctx) => ({ regeln: np(ctx).regeln(), plan: np(ctx).probelauf().filter((s) => ctx.sichtbar([ctx.g.holen(s.id)]).length) }),
  });
  registriere(liste, {
    name: 'notiz_pflege_ausfuehren', titel: 'Regeln ausführen', art: 'aendern',
    beschreibung: 'Führt die Notizpflege-Regeln aus (Tags, Eigenschaften, Verschieben). Rückgängig mit notiz_pflege_rueckgaengig.',
    ausfuehren: (_, ctx) => {
      for (const s of np(ctx).probelauf()) ctx.pruefe('aendern', { id: s.id });
      return np(ctx).ausfuehren({ herkunft: 'ki' });
    },
  });
  registriere(liste, {
    name: 'notiz_pflege_laeufe', titel: 'Pflege-Läufe', art: 'lesen',
    beschreibung: 'Die letzten Läufe der Notizpflege mit ihren Schritten und ihrem Status.',
    eingabe: { limit: z.number().int().min(1).max(200).optional() },
    ausfuehren: (a, ctx) => ({ laeufe: np(ctx).laeufeListe({ limit: a.limit || 20 }).map((l) => ({ ...l, schritte: l.schritte.map(({ vorher, ...s }) => s) })) }),
  });
  registriere(liste, {
    name: 'notiz_pflege_rueckgaengig', titel: 'Pflege-Lauf rückgängig', art: 'aendern',
    beschreibung: 'Macht einen Lauf der Notizpflege vollständig rückgängig.',
    eingabe: { id: z.string().min(1) },
    ausfuehren: (a, ctx) => {
      const lauf = np(ctx).laeufe.holen(a.id);
      for (const s of lauf?.schritte || []) if (s.id && ctx.g.holen(s.id)) ctx.pruefe('aendern', { id: s.id });
      const r = np(ctx).rueckgaengig(a.id);
      return { id: r.id, status: r.status, fehler: r.fehler };
    },
  });
  registriere(liste, {
    name: 'canvas_erzeugen_ki', titel: 'KI-Canvas', art: 'anlegen',
    beschreibung: 'Ordnet die Notizen zu einem Thema als Canvas an, gruppiert nach Themen des Netzes, mit Links als Kanten.',
    eingabe: { thema: z.string().min(1), pfad: z.string().optional(), limit: z.number().int().min(2).max(60).optional() },
    ausfuehren: async (a, ctx) => {
      ctx.pruefe('anlegen', { pfad: a.pfad || 'Myzel/x.canvas' });
      const r = await np(ctx).canvasErzeugenKi({ thema: a.thema, pfad: a.pfad, limit: a.limit });
      return { pfad: r.pfad, knoten: r.daten.nodes.length, kanten: r.daten.edges.length, lauf: r.lauf };
    },
  });
}
