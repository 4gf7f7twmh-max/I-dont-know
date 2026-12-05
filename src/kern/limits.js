// Freigabezeit aus Fehlermeldungen lesen, Agent sperren.
// Ohne Zeitangabe 1 Stunde, höchstens 8 Tage. Nicht erkannte Limits wirken wie Fehler (15 min Pause).

export const STANDARD_SPERRE_MS = 3600_000;
export const MAX_SPERRE_MS = 8 * 86400_000;

const LIMIT = /(rate[\s_-]?limit|usage[\s_-]?limit|limit (?:reached|exceeded|erreicht)|reached (?:your|the) .*limit|quota|too many requests|\b429\b|try again (?:in|after|at|later)|kontingent|nutzungslimit|limit überschritten|out of (?:credits|messages)|resource[_ ]exhausted|overloaded)/i;

export const istLimit = (text) => LIMIT.test(String(text || ''));

const EINHEITEN = [
  [/^(s|sec|secs|second|seconds|sek|sekunde|sekunden)$/i, 1000],
  [/^(m|min|mins|minute|minutes|minuten|minute[n]?)$/i, 60_000],
  [/^(h|hr|hrs|hour|hours|std|stunde|stunden)$/i, 3600_000],
  [/^(d|day|days|tag|tage|tagen)$/i, 86400_000],
];
const einheitMs = (e) => EINHEITEN.find(([r]) => r.test(e))?.[1];

export function leseFreigabezeit(text, jetzt = new Date()) {
  const s = String(text || '');
  // (1) Dauer: „in/after/nach/wait/warte <zahl einheit> …“
  const dauer = s.match(/\b(?:in|after|nach|wait|warte|again in|erneut in|wieder in)\s+((?:(?:\d+(?:[.,]\d+)?)\s*[a-zäöü]+[\s,]*(?:and|und)?\s*)+)/i);
  if (dauer) {
    let ms = 0;
    for (const m of dauer[1].matchAll(/(\d+(?:[.,]\d+)?)\s*([a-zäöü]+)/gi)) {
      const f = einheitMs(m[2]);
      if (f) ms += parseFloat(m[1].replace(',', '.')) * f;
    }
    if (ms > 0) return new Date(jetzt.getTime() + ms);
  }
  // (3) Zeitstempel
  const iso = s.match(/\b(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)\b/);
  if (iso) { const d = new Date(iso[1].replace(' ', 'T')); if (!isNaN(d)) return d; }
  // (2) Uhrzeit: „at/um/ab HH[:MM] [am|pm|uhr]“
  const uhr = s.match(/\b(?:at|um|ab|until|bis)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm|uhr|a\.m\.|p\.m\.)?/i);
  if (uhr && (uhr[2] || uhr[3])) {
    let h = +uhr[1];
    const min = +(uhr[2] || 0);
    const zusatz = (uhr[3] || '').toLowerCase().replace(/\./g, '');
    if (zusatz === 'pm' && h < 12) h += 12;
    if (zusatz === 'am' && h === 12) h = 0;
    if (h < 24 && min < 60) {
      const d = new Date(jetzt);
      d.setHours(h, min, 0, 0);
      if (d <= jetzt) d.setDate(d.getDate() + 1);
      return d;
    }
  }
  return null;
}

export function sperreBis(text, jetzt = new Date()) {
  const f = leseFreigabezeit(text, jetzt);
  const ms = f ? f.getTime() - jetzt.getTime() : STANDARD_SPERRE_MS;
  return new Date(jetzt.getTime() + Math.min(Math.max(ms, 60_000), MAX_SPERRE_MS));
}

/** Wertet einen Agentenfehler aus; bei Limit wird der Agent gesperrt. */
export function behandleFehler(g, agent, fehler, jetzt = new Date()) {
  const text = `${fehler?.message || ''}\n${fehler?.ausgabe || ''}`;
  if (fehler?.limit || istLimit(text)) {
    const bis = sperreBis(text, jetzt);
    g.sperreSetzen(agent, bis, text.trim().slice(0, 300));
    return { limit: true, bis: bis.toISOString() };
  }
  return { limit: false };
}
