// Lesetafel: geöffnete Notizen als Stapel von Karten neben dem Netz (ohne Imports, nur lesend).
export const MAX_KARTEN = 4;

/** Öffnet eine Notiz auf der Tafel: schon offen → nach vorn; sonst vorn anlegen, älteste fällt weg. */
export function tafelOeffnen(stapel, id, { max = MAX_KARTEN, neben = null } = {}) {
  const ohne = stapel.filter((x) => x !== id);
  if (neben && ohne.includes(neben)) {
    const i = ohne.indexOf(neben);
    return [...ohne.slice(0, i + 1), id, ...ohne.slice(i + 1)].slice(-max);
  }
  return [...ohne, id].slice(-max);
}

export function tafelSchliessen(stapel, id) { return stapel.filter((x) => x !== id); }

/** Spalten nebeneinander, Breite passend zur Fläche; letzte Karte breiter. */
export function tafelLayout(stapel, breite, { minBreite = 300, maxBreite = 560 } = {}) {
  if (!stapel.length) return [];
  const n = stapel.length;
  const passend = Math.max(minBreite, Math.min(maxBreite, Math.floor(breite / n)));
  const ueberlapp = passend * n > breite ? (passend * n - breite) / Math.max(1, n - 1) : 0;
  return stapel.map((id, i) => ({ id, x: Math.round(i * (passend - ueberlapp)), breite: passend, vorn: i === n - 1 }));
}

/** Kurztext einer Notiz für Vorschau-Kärtchen (ohne Frontmatter, ohne Markdown-Zeichen). */
export function kurztext(text, laenge = 220) {
  const t = String(text || '').replace(/^---\n[\s\S]*?\n---\n?/, '').replace(/```[\s\S]*?```/g, ' ')
    .replace(/!?\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, z, a) => a || z).replace(/[#>*_`~=-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return t.length > laenge ? `${t.slice(0, laenge - 1)}…` : t;
}
