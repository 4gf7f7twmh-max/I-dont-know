// Befehlspalette und Schnellsuche: unscharfes Finden mit Bewertung (ohne Imports).

const normal = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss');

/** Bewertet, wie gut eingabe zu text passt (0 = gar nicht). Zusammenhängende Treffer und Wortanfänge zählen mehr. */
export function bewerte(eingabe, text) {
  const e = normal(eingabe).trim(), t = normal(text);
  if (!e) return 1;
  if (t === e) return 1000;
  if (t.startsWith(e)) return 500 - t.length * 0.1;
  const pos = t.indexOf(e);
  if (pos >= 0) return 300 - pos - t.length * 0.05 + (/[\s/_-]/.test(t[pos - 1] || ' ') ? 50 : 0);
  let punkte = 0, j = 0, folge = 0;
  for (let i = 0; i < t.length && j < e.length; i++) {
    if (t[i] === e[j]) {
      folge++;
      punkte += 1 + folge * 2 + (i === 0 || /[\s/_-]/.test(t[i - 1]) ? 5 : 0);
      j++;
    } else folge = 0;
  }
  return j === e.length ? punkte - t.length * 0.02 : 0;
}

/** Filtert und sortiert Einträge { titel, ... } nach Bewertung. */
export function sucheInListe(eingabe, liste, { schluessel = (x) => x.titel, max = 50 } = {}) {
  return liste.map((x) => ({ x, p: Math.max(bewerte(eingabe, schluessel(x)), ...(x.aliase || []).map((a) => bewerte(eingabe, a) * 0.9)) }))
    .filter((r) => r.p > 0).sort((a, b) => b.p - a.p).slice(0, max).map((r) => r.x);
}

/** Markiert die getroffenen Buchstaben (für die Anzeige, Ergebnis ist maskiertes HTML). */
export function markiere(eingabe, text) {
  const m = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const e = normal(eingabe), t = String(text);
  if (!e) return m(t);
  const n = normal(t);
  const pos = n.indexOf(e);
  if (pos >= 0 && n.length === t.length) return `${m(t.slice(0, pos))}<b>${m(t.slice(pos, pos + e.length))}</b>${m(t.slice(pos + e.length))}`;
  let j = 0, out = '';
  for (let i = 0; i < t.length; i++) {
    if (j < e.length && normal(t[i]) === e[j]) { out += `<b>${m(t[i])}</b>`; j++; } else out += m(t[i]);
  }
  return out;
}
