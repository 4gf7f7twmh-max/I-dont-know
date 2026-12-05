// Notizpflege-Regeln (einstellungen.notizpflege_regeln):
// [{ name, wenn: { ordner?, tag?, titelEnthaelt?, ohneTags? }, dann: { tagHinzu?, tagEntfernen?, verschiebeNach?, eigenschaft?: {k: v} } }]
import { trenneFrontmatter, setzeFrontmatterFeld } from './markdown.js';

export function regeln(g) { return g.einstellung('notizpflege_regeln', []) || []; }
export function regelnSetzen(g, liste) {
  if (!Array.isArray(liste)) throw new Error('Regeln müssen eine Liste sein');
  for (const r of liste) if (!r?.wenn || !r?.dann) throw new Error('Jede Regel braucht „wenn“ und „dann“');
  g.einstellungSetzen('notizpflege_regeln', liste);
  return liste;
}

function passt(n, wenn) {
  const ordner = n.pfad.includes('/') ? n.pfad.slice(0, n.pfad.lastIndexOf('/')) : '';
  if (wenn.ordner != null && !(ordner === wenn.ordner || ordner.startsWith(`${wenn.ordner}/`))) return false;
  if (wenn.tag && !n.tags.includes(String(wenn.tag).replace(/^#/, ''))) return false;
  if (wenn.titelEnthaelt && !n.titel.toLowerCase().includes(String(wenn.titelEnthaelt).toLowerCase())) return false;
  if (wenn.ohneTags && n.tags.length) return false;
  return true;
}

/** Geplante Schritte, ohne etwas zu ändern. */
export function probelauf(g, notizen) {
  const plan = [];
  for (const regel of regeln(g)) {
    for (const n of notizen.liste()) {
      if (!passt(n, regel.wenn)) continue;
      const d = regel.dann;
      if (d.tagHinzu && !n.tags.includes(d.tagHinzu.replace(/^#/, ''))) plan.push({ regel: regel.name, id: n.id, pfad: n.pfad, aktion: 'tagHinzu', wert: d.tagHinzu.replace(/^#/, '') });
      if (d.tagEntfernen && n.tags.includes(d.tagEntfernen.replace(/^#/, ''))) plan.push({ regel: regel.name, id: n.id, pfad: n.pfad, aktion: 'tagEntfernen', wert: d.tagEntfernen.replace(/^#/, '') });
      if (d.eigenschaft) for (const [k, v] of Object.entries(d.eigenschaft)) plan.push({ regel: regel.name, id: n.id, pfad: n.pfad, aktion: 'eigenschaft', schluessel: k, wert: v });
      if (d.verschiebeNach != null) {
        const ziel = `${d.verschiebeNach.replace(/\/$/, '')}/${n.pfad.split('/').pop()}`.replace(/^\//, '');
        if (ziel !== n.pfad) plan.push({ regel: regel.name, id: n.id, pfad: n.pfad, aktion: 'verschieben', wert: ziel });
      }
    }
  }
  return plan;
}

export function ausfuehren(g, notizen, plan, { lauf } = {}) {
  const fehler = [];
  for (const s of plan) {
    try {
      if (s.aktion === 'verschieben') {
        const vorher = notizen.lesen(s.id).pfad;
        notizen.umbenennen(s.id, s.wert, { herkunft: 'myzel' });
        lauf?.schritt({ typ: 'notiz_umbenannt', id: s.id, von: vorher, nach: s.wert });
        continue;
      }
      const n = notizen.lesen(s.id);
      let text = n.text;
      const fm = trenneFrontmatter(text).frontmatter;
      const tags = Array.isArray(fm.tags) ? fm.tags : fm.tags ? [fm.tags] : [];
      if (s.aktion === 'tagHinzu') text = setzeFrontmatterFeld(text, 'tags', [...new Set([...tags, s.wert])]);
      if (s.aktion === 'tagEntfernen') {
        text = setzeFrontmatterFeld(text, 'tags', tags.filter((t) => t !== s.wert).length ? tags.filter((t) => t !== s.wert) : null);
        text = text.replace(new RegExp(`(^|\\s)#${s.wert.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}_/-])`, 'gu'), '$1');
      }
      if (s.aktion === 'eigenschaft') text = setzeFrontmatterFeld(text, s.schluessel, s.wert);
      if (text !== n.text) {
        lauf?.schritt({ typ: 'notiz_geaendert', id: s.id, vorher: n.text });
        notizen.speichern(s.id, text, { basisRev: n.rev, herkunft: 'myzel', grund: `Regel ${s.regel || ''}`.trim() });
      }
    } catch (e) { fehler.push(`${s.pfad}: ${e.message}`); }
  }
  return { schritte: plan.length, fehler };
}
