// Import von Chat-Exporten: ChatGPT (conversations.json mit mapping), Claude (conversations.json mit
// chat_messages), Gemini (Google Takeout „Meine Aktivitäten“, MyActivity.json).
// Je Gespräch ein Eintrag art = kontext; metadaten.import_id verhindert Doppelte beim erneuten Import.
import { readFileSync } from 'node:fs';

const MAX_INHALT = 200_000;
const zeitIso = (t) => {
  if (t == null || t === '') return undefined;
  const d = typeof t === 'number' ? new Date(t < 1e12 ? t * 1000 : t) : new Date(t);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
};
const ohneHtml = (h) => String(h || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n\n').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').trim();

function textAusTeilen(parts) {
  return (parts || []).map((p) => (typeof p === 'string' ? p : p?.text || '')).filter(Boolean).join('\n');
}

export function erkenneFormat(daten) {
  const liste = Array.isArray(daten) ? daten : daten?.conversations;
  if (!Array.isArray(liste) || !liste.length) return null;
  const x = liste[0];
  if (x.mapping) return 'chatgpt';
  if (x.chat_messages) return 'claude';
  if (x.header && (x.safeHtmlItem || x.title) && /gemini|bard/i.test(`${x.header} ${(x.products || []).join(' ')}`)) return 'gemini';
  return null;
}

function chatgpt(liste) {
  return liste.map((c) => {
    const knoten = c.mapping || {};
    let id = c.current_node;
    const kette = [];
    if (id && knoten[id]) {
      while (id && knoten[id]) { kette.push(knoten[id]); id = knoten[id].parent; }
      kette.reverse();
    } else {
      kette.push(...Object.values(knoten).sort((a, b) => (a.message?.create_time || 0) - (b.message?.create_time || 0)));
    }
    const nachrichten = kette.map((k) => k.message).filter((m) => m && ['user', 'assistant'].includes(m.author?.role))
      .map((m) => ({ rolle: m.author.role === 'user' ? 'mensch' : 'ki', text: textAusTeilen(m.content?.parts) || m.content?.text || '', zeit: zeitIso(m.create_time) }))
      .filter((m) => m.text.trim());
    return { quelle: 'chatgpt', id: c.conversation_id || c.id, titel: c.title, zeit: zeitIso(c.create_time), geaendert: zeitIso(c.update_time), nachrichten };
  });
}

function claude(liste) {
  return liste.map((c) => ({
    quelle: 'claude', id: c.uuid, titel: c.name, zeit: zeitIso(c.created_at), geaendert: zeitIso(c.updated_at),
    nachrichten: (c.chat_messages || []).map((m) => ({
      rolle: m.sender === 'human' ? 'mensch' : 'ki',
      text: m.text || (m.content || []).filter((t) => t.type === 'text').map((t) => t.text).join('\n'),
      zeit: zeitIso(m.created_at),
    })).filter((m) => m.text?.trim()),
  }));
}

function gemini(liste) {
  return liste.filter((a) => /gemini|bard/i.test(`${a.header} ${(a.products || []).join(' ')}`)).map((a) => {
    const frage = String(a.title || '').replace(/^(Prompted|Gefragt|Eingegeben)\s*/i, '').trim();
    const antwort = ohneHtml((a.safeHtmlItem || []).map((s) => s.html).join('\n'));
    const zeit = zeitIso(a.time);
    return {
      quelle: 'gemini', id: `${zeit}|${frage.slice(0, 80)}`, titel: frage.slice(0, 80), zeit, geaendert: zeit,
      nachrichten: [{ rolle: 'mensch', text: frage, zeit }, { rolle: 'ki', text: antwort, zeit }].filter((m) => m.text),
    };
  });
}

export function leseChatExport(daten, format = erkenneFormat(daten)) {
  const liste = Array.isArray(daten) ? daten : daten?.conversations || [];
  if (format === 'chatgpt') return chatgpt(liste);
  if (format === 'claude') return claude(liste);
  if (format === 'gemini') return gemini(liste);
  throw new Error('Unbekanntes Exportformat (erwartet ChatGPT, Claude oder Gemini)');
}

function alsText(g) {
  const name = { chatgpt: 'ChatGPT', claude: 'Claude', gemini: 'Gemini' }[g.quelle] || g.quelle;
  return g.nachrichten.map((m) => `**${m.rolle === 'mensch' ? 'Frage' : name}:**\n${m.text.trim()}`).join('\n\n').slice(0, MAX_INHALT);
}

/**
 * Speichert bereits gelesene Gespräche ({ quelle, id, titel, zeit, geaendert, nachrichten: [{ rolle, text, zeit }] }).
 * Gibt { neu, aktualisiert, unveraendert, ids } zurück; import_id = quelle:id verhindert Doppelte.
 */
export function gespraecheImportieren(g, gespraeche, { projekt = 'allgemein', vertraulich = 'intern', tags = [] } = {}) {
  const bericht = { neu: 0, aktualisiert: 0, unveraendert: 0, ids: [] };
  const finde = g.db.prepare("SELECT id FROM eintraege WHERE json_extract(metadaten, '$.import_id') = ?");
  g.transaktion(() => {
    for (const x of gespraeche.filter((y) => y.nachrichten?.length)) {
      const importId = `${x.quelle}:${x.id}`;
      const inhalt = alsText(x);
      const titel = (x.titel || x.nachrichten[0].text.split('\n')[0]).trim().slice(0, 120) || 'Gespräch';
      const vorhanden = finde.get(importId);
      if (vorhanden) {
        const alt = g.holen(vorhanden.id);
        if (alt.inhalt === inhalt) { bericht.unveraendert++; bericht.ids.push(alt.id); continue; }
        g.aktualisieren(alt.id, { inhalt, titel }, { herkunft: 'import' });
        bericht.aktualisiert++; bericht.ids.push(alt.id);
        continue;
      }
      const e = g.speichern({
        art: 'kontext', titel, inhalt, projekt, quelle: x.quelle, vertraulich, tags: ['import', x.quelle, ...tags],
        metadaten: { import_id: importId, nachrichten: x.nachrichten.length, ...(x.url ? { url: x.url } : {}) },
        erstellt_am: x.zeit, geaendert_am: x.geaendert || x.zeit, herkunft: 'import',
      });
      bericht.neu++; bericht.ids.push(e.id);
    }
  });
  return bericht;
}

/** Importiert Gespräche; gibt { neu, aktualisiert, unveraendert, format } zurück. */
export function chatExportImportieren(g, quelle, { projekt = 'allgemein', vertraulich = 'intern', format } = {}) {
  const daten = typeof quelle === 'string' ? JSON.parse(readFileSync(quelle, 'utf8')) : quelle;
  const fmt = format || erkenneFormat(daten);
  return { format: fmt, ...gespraecheImportieren(g, leseChatExport(daten, fmt), { projekt, vertraulich }) };
}
