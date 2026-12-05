// Logik des Wissensuniversums (Netz ⌘1): deterministische Lagen aus der Knoten-ID, semantischer Zoom
// (weit = je Bereich ein Knoten, mittel = Themen, nah = alle Einträge), Übergang 500 ms. Ohne Imports, nur lesend.

export const ZOOM_GRENZEN = { mittel: 0.35, nah: 1.1 };
export const UEBERGANG_MS = 500;
export const MAX_EINZELN = 3000;

function uHash(s, salz = 0) {
  let h = 2166136261 ^ salz;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

export function zoomStufe(skala) { return skala < ZOOM_GRENZEN.mittel ? 'weit' : skala < ZOOM_GRENZEN.nah ? 'mittel' : 'nah'; }

const ART_FARBTON = { fakt: 205, kontext: 175, recherche: 260, ergebnis: 145, aufgabe: 30, notiz: 220 };

/**
 * Lagen für Bereiche, Themen und Einträge. Bereiche auf einem goldenen Winkel, Themen um ihren Bereich,
 * Einträge um ihr Thema. Gleiche Eingabe → gleiche Lage (nie zurückgeschrieben).
 */
export function universumLagen(netz) {
  const g = netz.gruppen;
  const bereiche = new Map(), themen = new Map(), eintraege = new Map();
  const gw = Math.PI * (3 - Math.sqrt(5));
  const bListe = (g?.bereiche || []).slice().sort((a, b) => b.anzahl - a.anzahl || (a.id < b.id ? -1 : 1));
  bListe.forEach((b, i) => {
    const r = i === 0 ? 0 : 260 + Math.sqrt(i) * 320;
    const w = i * gw + uHash(b.id) * 0.4;
    bereiche.set(b.id, { x: Math.cos(w) * r, y: Math.sin(w) * r, farbton: b.farbton ?? 212, name: b.name, anzahl: b.anzahl });
  });
  const proBereich = new Map();
  for (const t of (g?.themen || []).slice().sort((a, b) => b.anzahl - a.anzahl || (a.id < b.id ? -1 : 1))) {
    const bid = t.eltern && bereiche.has(t.eltern) ? t.eltern : null;
    const i = proBereich.get(bid) || 0; proBereich.set(bid, i + 1);
    const basis = bid ? bereiche.get(bid) : { x: 0, y: 0 };
    const r = i === 0 ? 0 : 70 + Math.sqrt(i) * 95;
    const w = i * gw + uHash(t.id) * 0.6;
    themen.set(t.id, { x: basis.x + Math.cos(w) * r, y: basis.y + Math.sin(w) * r, farbton: t.farbton ?? basis.farbton ?? 212, name: t.name, anzahl: t.anzahl, bereich: bid });
  }
  const proThema = new Map();
  for (const k of netz.knoten) {
    const t = k.thema && themen.get(k.thema);
    const i = proThema.get(k.thema || '-') || 0; proThema.set(k.thema || '-', i + 1);
    let x, y;
    if (t) {
      const r = 6 + Math.sqrt(i) * 9;
      const w = i * gw + uHash(k.id) * 1.2;
      x = t.x + Math.cos(w) * r; y = t.y + Math.sin(w) * r;
    } else {
      const r = 900 + uHash(k.id, 7) * 600;
      const w = uHash(k.id, 3) * Math.PI * 2;
      x = Math.cos(w) * r; y = Math.sin(w) * r;
    }
    eintraege.set(k.id, { x, y, farbton: t ? t.farbton : (ART_FARBTON[k.art] ?? 212) });
  }
  return { bereiche, themen, eintraege };
}

/** Was auf der Zoomstufe gezeigt wird: Punkte { id, x, y, r, farbton, hell, titel, art } und Linien. */
export function sichtbareElemente(netz, lagen, stufe) {
  const punkte = [], linien = [];
  if (stufe === 'weit' && lagen.bereiche.size) {
    for (const [id, b] of lagen.bereiche) punkte.push({ id: `b:${id}`, gruppe: id, ebene: 'bereich', x: b.x, y: b.y, r: 14 + Math.sqrt(b.anzahl) * 3, farbton: b.farbton, hell: 0.9, titel: `${b.name} · ${b.anzahl}` });
    const gewicht = new Map();
    const idx = new Map(netz.knoten.map((k) => [k.id, k]));
    for (const f of netz.faeden) {
      const a = idx.get(f.von)?.bereich, b = idx.get(f.zu)?.bereich;
      if (!a || !b || a === b) continue;
      const key = a < b ? `${a}|${b}` : `${b}|${a}`;
      gewicht.set(key, (gewicht.get(key) || 0) + 1);
    }
    for (const [key, w] of gewicht) { const [a, b] = key.split('|'); const p = lagen.bereiche.get(a), q = lagen.bereiche.get(b); if (p && q) linien.push({ x1: p.x, y1: p.y, x2: q.x, y2: q.y, staerke: Math.min(1, 0.15 + w / 20) }); }
    return { punkte, linien };
  }
  if ((stufe === 'weit' || stufe === 'mittel') && lagen.themen.size) {
    for (const [id, t] of lagen.themen) punkte.push({ id: `t:${id}`, gruppe: id, ebene: 'thema', x: t.x, y: t.y, r: 6 + Math.sqrt(t.anzahl) * 2.2, farbton: t.farbton, hell: 0.8, titel: `${t.name} · ${t.anzahl}` });
    const idx = new Map(netz.knoten.map((k) => [k.id, k]));
    const gewicht = new Map();
    for (const f of netz.faeden) {
      const a = idx.get(f.von)?.thema, b = idx.get(f.zu)?.thema;
      if (!a || !b || a === b) continue;
      const key = a < b ? `${a}|${b}` : `${b}|${a}`;
      gewicht.set(key, (gewicht.get(key) || 0) + 1);
    }
    for (const [key, w] of gewicht) { const [a, b] = key.split('|'); const p = lagen.themen.get(a), q = lagen.themen.get(b); if (p && q) linien.push({ x1: p.x, y1: p.y, x2: q.x, y2: q.y, staerke: Math.min(1, 0.1 + w / 15) }); }
    return { punkte, linien };
  }
  const knoten = netz.knoten.slice(0, MAX_EINZELN);
  for (const k of knoten) {
    const p = lagen.eintraege.get(k.id);
    if (!p) continue;
    punkte.push({ id: k.id, ebene: 'eintrag', x: p.x, y: p.y, r: 2.2 + Math.sqrt(k.grad || 0) * 1.1 + (k.relevanz || 0) * 2, farbton: p.farbton, hell: 0.45 + Math.min(0.55, (k.relevanz || 0) * 0.6), titel: k.titel, art: k.art });
  }
  for (const f of netz.faeden) {
    const p = lagen.eintraege.get(f.von), q = lagen.eintraege.get(f.zu);
    if (p && q) linien.push({ x1: p.x, y1: p.y, x2: q.x, y2: q.y, staerke: f.ausText ? 0.25 : f.herkunft === 'ki' ? 0.18 : 0.35, gestrichelt: f.status === 'vorschlag' || f.beendet });
  }
  return { punkte, linien };
}

/** Sanfter Übergang (ease-in-out) zwischen zwei Kameras. t in [0,1]. */
export function mische(a, b, t) {
  const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
  return { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e, skala: a.skala * (b.skala / a.skala) ** e };
}

/** Kamera, die auf eine Gruppe zoomt (Klick auf Bereich/Thema). */
export function kameraAufGruppe(lagen, punkt) {
  if (punkt.ebene === 'bereich') return { x: punkt.x, y: punkt.y, skala: (ZOOM_GRENZEN.mittel + ZOOM_GRENZEN.nah) / 2 };
  if (punkt.ebene === 'thema') return { x: punkt.x, y: punkt.y, skala: ZOOM_GRENZEN.nah * 1.6 };
  return { x: punkt.x, y: punkt.y, skala: 3 };
}

export function hslZuRgb(h, s, l) {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}
