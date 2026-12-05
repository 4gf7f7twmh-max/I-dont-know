// Datumsformate wie in Obsidian (Moment-Untermenge): YYYY MM DD HH mm ss dddd ddd MMMM MMM WW.

const TAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const z2 = (n) => String(n).padStart(2, '0');

export function kalenderwoche(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const tag = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - tag);
  const jahr = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - jahr) / 86400000 + 1) / 7);
}

export function formatiere(d = new Date(), muster = 'YYYY-MM-DD') {
  const ersatz = {
    YYYY: String(d.getFullYear()), YY: String(d.getFullYear()).slice(-2), MMMM: MONATE[d.getMonth()], MMM: MONATE[d.getMonth()].slice(0, 3),
    MM: z2(d.getMonth() + 1), M: String(d.getMonth() + 1), DD: z2(d.getDate()), D: String(d.getDate()), dddd: TAGE[d.getDay()], ddd: TAGE[d.getDay()].slice(0, 2),
    HH: z2(d.getHours()), H: String(d.getHours()), mm: z2(d.getMinutes()), ss: z2(d.getSeconds()), WW: z2(kalenderwoche(d)), W: String(kalenderwoche(d)),
  };
  return muster.replace(/\[([^\]]*)\]|YYYY|YY|MMMM|MMM|MM|M|DD|D|dddd|ddd|HH|H|mm|ss|WW|W/g, (m, wortlich) => (wortlich != null ? wortlich : ersatz[m]));
}

/** Platzhalter in Vorlagen: {{date}}, {{date:FORMAT}}, {{time}}, {{title}}. */
export function fuelleVorlage(text, { titel = '', jetzt = new Date(), datumsFormat = 'YYYY-MM-DD', zeitFormat = 'HH:mm' } = {}) {
  return String(text)
    .replace(/\{\{\s*date(?::([^}]+))?\s*\}\}/g, (_, f) => formatiere(jetzt, f?.trim() || datumsFormat))
    .replace(/\{\{\s*time(?::([^}]+))?\s*\}\}/g, (_, f) => formatiere(jetzt, f?.trim() || zeitFormat))
    .replace(/\{\{\s*title\s*\}\}/g, titel);
}
