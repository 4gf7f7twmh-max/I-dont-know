// Logik des Notiz-Graphen (⌘4): Kosmos-Layout, Gruppen aus der Netz-Hierarchie, Zeichnen auf Canvas-2D.
// Ohne Imports (wird in die Oberfläche eingesetzt). Liest nur, schreibt nichts zurück.

/** Deterministische Zahl in [0,1) aus einer Zeichenkette (FNV-1a). */
export function hashZahl(s, salz = 0) {
  let h = 2166136261 ^ salz;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** Gruppen der Hierarchie als Cluster: Thema = Cluster, Bereich = Obergruppe. */
export function gruppenAlsCluster(gruppen, knoten) {
  if (!gruppen?.themen?.length) return null;
  const themen = new Map(gruppen.themen.map((t) => [t.id, t]));
  const bereiche = new Map((gruppen.bereiche || []).map((b) => [b.id, b]));
  const zuordnung = new Map();
  for (const k of knoten) {
    if (!k.thema || !themen.has(k.thema)) continue;
    const t = themen.get(k.thema);
    const b = bereiche.get(k.bereich || t.eltern);
    zuordnung.set(k.id, { cluster: t.id, name: t.name, farbton: t.farbton ?? b?.farbton ?? 212, bereich: b?.id || null, bereichName: b?.name || null });
  }
  return zuordnung;
}

/** Notbehelf ohne Hierarchie: Louvain (eine Ebene, deterministische Reihenfolge). */
export function louvain(knoten, kanten, { runden = 8 } = {}) {
  const ids = knoten.map((k) => k.id).sort();
  const index = new Map(ids.map((id, i) => [id, i]));
  const nach = ids.map(() => new Map());
  let m2 = 0;
  for (const k of kanten) {
    const a = index.get(k.von), b = index.get(k.zu);
    if (a == null || b == null || a === b) continue;
    nach[a].set(b, (nach[a].get(b) || 0) + 1); nach[b].set(a, (nach[b].get(a) || 0) + 1); m2 += 2;
  }
  const grad = nach.map((n) => [...n.values()].reduce((s, x) => s + x, 0));
  const gem = ids.map((_, i) => i);
  const summe = grad.slice();
  if (!m2) return new Map(ids.map((id, i) => [id, i]));
  for (let r = 0; r < runden; r++) {
    let bewegt = false;
    for (let i = 0; i < ids.length; i++) {
      const alt = gem[i];
      const gewichte = new Map();
      for (const [j, w] of nach[i]) gewichte.set(gem[j], (gewichte.get(gem[j]) || 0) + w);
      summe[alt] -= grad[i];
      let best = alt, bestGewinn = (gewichte.get(alt) || 0) - summe[alt] * grad[i] / m2;
      for (const [c, w] of gewichte) {
        const gewinn = w - summe[c] * grad[i] / m2;
        if (gewinn > bestGewinn + 1e-12 || (Math.abs(gewinn - bestGewinn) < 1e-12 && c < best)) { best = c; bestGewinn = gewinn; }
      }
      gem[i] = best; summe[best] += grad[i];
      if (best !== alt) bewegt = true;
    }
    if (!bewegt) break;
  }
  return new Map(ids.map((id, i) => [id, gem[i]]));
}

export const FARBTOENE = [212, 190, 234, 200, 250, 180, 222, 262, 196, 242];

export function knotenGroesse(grad) { return 3 + Math.min(14, Math.sqrt(grad || 0) * 2.2); }

/**
 * Kosmos-Layout: Bereiche auf einer Spirale, Themen um ihren Bereich, Notizen um ihr Thema;
 * danach wenige Kraftschritte (Abstoßung im Raster, Anziehung entlang der Kanten). Deterministisch.
 */
export function kosmosLayout(knoten, kanten, { cluster = null, schritte = 60, abstand = 26 } = {}) {
  let zu = cluster;
  if (!zu) {
    const l = louvain(knoten, kanten);
    zu = new Map(knoten.map((k) => [k.id, { cluster: `l${l.get(k.id)}`, name: null, farbton: FARBTOENE[l.get(k.id) % FARBTOENE.length], bereich: null }]));
  }
  const gruppen = new Map();
  for (const k of knoten) {
    const c = zu.get(k.id)?.cluster || 'ohne';
    if (!gruppen.has(c)) gruppen.set(c, { id: c, bereich: zu.get(k.id)?.bereich || 'ohne', mitglieder: [] });
    gruppen.get(c).mitglieder.push(k);
  }
  const bereiche = new Map();
  for (const gr of gruppen.values()) { if (!bereiche.has(gr.bereich)) bereiche.set(gr.bereich, []); bereiche.get(gr.bereich).push(gr); }
  const bereichListe = [...bereiche.entries()].sort((a, b) => b[1].reduce((s, g) => s + g.mitglieder.length, 0) - a[1].reduce((s, g) => s + g.mitglieder.length, 0));
  const lage = new Map();
  const zentren = new Map();
  const goldenerWinkel = Math.PI * (3 - Math.sqrt(5));
  let bi = 0;
  for (const [bid, gruppenListe] of bereichListe) {
    const groesse = gruppenListe.reduce((s, g) => s + g.mitglieder.length, 0);
    const rB = bi === 0 ? 0 : Math.sqrt(bi) * abstand * 9 + Math.sqrt(groesse) * abstand * 0.6;
    const wB = bi * goldenerWinkel + hashZahl(String(bid)) * 0.3;
    const bx = Math.cos(wB) * rB, by = Math.sin(wB) * rB;
    gruppenListe.sort((a, b) => b.mitglieder.length - a.mitglieder.length);
    gruppenListe.forEach((gr, ti) => {
      const rT = ti === 0 ? 0 : Math.sqrt(ti) * abstand * 3.2;
      const wT = ti * goldenerWinkel + hashZahl(gr.id) * 0.5;
      const cx = bx + Math.cos(wT) * rT, cy = by + Math.sin(wT) * rT;
      zentren.set(gr.id, { x: cx, y: cy, bereich: bid, anzahl: gr.mitglieder.length });
      gr.mitglieder.sort((a, b) => (b.grad || 0) - (a.grad || 0) || (a.id < b.id ? -1 : 1));
      gr.mitglieder.forEach((k, i) => {
        const r = i === 0 ? 0 : Math.sqrt(i) * abstand * 0.55;
        const w = i * goldenerWinkel + hashZahl(k.id) * 0.8;
        lage.set(k.id, { x: cx + Math.cos(w) * r, y: cy + Math.sin(w) * r });
      });
    });
    bi++;
  }
  // Kraftschritte
  const ids = knoten.map((k) => k.id);
  const zelle = abstand;
  for (let s = 0; s < schritte; s++) {
    const kuehl = 1 - s / schritte;
    const raster = new Map();
    for (const id of ids) { const p = lage.get(id); const key = `${Math.floor(p.x / zelle)},${Math.floor(p.y / zelle)}`; if (!raster.has(key)) raster.set(key, []); raster.get(key).push(id); }
    const verschiebung = new Map(ids.map((id) => [id, { x: 0, y: 0 }]));
    for (const id of ids) {
      const p = lage.get(id), gx = Math.floor(p.x / zelle), gy = Math.floor(p.y / zelle);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        for (const anderes of raster.get(`${gx + dx},${gy + dy}`) || []) {
          if (anderes <= id) continue;
          const q = lage.get(anderes);
          let ex = p.x - q.x, ey = p.y - q.y;
          let d = Math.hypot(ex, ey);
          if (d < 0.01) { ex = hashZahl(id + anderes) - 0.5; ey = hashZahl(anderes + id) - 0.5; d = 0.5; }
          if (d < zelle) {
            const f = (zelle - d) / d * 0.25;
            verschiebung.get(id).x += ex * f; verschiebung.get(id).y += ey * f;
            verschiebung.get(anderes).x -= ex * f; verschiebung.get(anderes).y -= ey * f;
          }
        }
      }
    }
    for (const k of kanten) {
      const p = lage.get(k.von), q = lage.get(k.zu);
      if (!p || !q) continue;
      const ex = q.x - p.x, ey = q.y - p.y, d = Math.hypot(ex, ey);
      if (d < abstand * 2) continue;
      const f = 0.004 * (zu.get(k.von)?.cluster === zu.get(k.zu)?.cluster ? 1 : 0.3);
      verschiebung.get(k.von).x += ex * f; verschiebung.get(k.von).y += ey * f;
      verschiebung.get(k.zu).x -= ex * f; verschiebung.get(k.zu).y -= ey * f;
    }
    for (const id of ids) {
      const p = lage.get(id), v = verschiebung.get(id);
      const z = zentren.get(zu.get(id)?.cluster || 'ohne');
      if (z) { v.x += (z.x - p.x) * 0.01; v.y += (z.y - p.y) * 0.01; }
      const laenge = Math.hypot(v.x, v.y), grenze = abstand * kuehl;
      const f = laenge > grenze ? grenze / laenge : 1;
      p.x += v.x * f; p.y += v.y * f;
    }
  }
  return { lage, zentren, cluster: zu };
}

/** Rahmen aller Lagen, für „Alles zeigen“. */
export function rahmen(lage) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of lage.values()) { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); }
  if (!Number.isFinite(minX)) return { minX: -100, minY: -100, maxX: 100, maxY: 100 };
  return { minX, minY, maxX, maxY };
}

export function kameraFuer(r, breite, hoehe, rand = 40) {
  const w = Math.max(1, r.maxX - r.minX), h = Math.max(1, r.maxY - r.minY);
  const skala = Math.min((breite - rand * 2) / w, (hoehe - rand * 2) / h, 3);
  return { x: (r.minX + r.maxX) / 2, y: (r.minY + r.maxY) / 2, skala };
}

export function weltZuBild(p, kamera, breite, hoehe) { return { x: (p.x - kamera.x) * kamera.skala + breite / 2, y: (p.y - kamera.y) * kamera.skala + hoehe / 2 }; }
export function bildZuWelt(p, kamera, breite, hoehe) { return { x: (p.x - breite / 2) / kamera.skala + kamera.x, y: (p.y - hoehe / 2) / kamera.skala + kamera.y }; }

/** Knoten unter dem Mauszeiger (Bildkoordinaten). */
export function trefferBei(punkt, knoten, lage, kamera, breite, hoehe) {
  let best = null, bestD = Infinity;
  for (const k of knoten) {
    const p = lage.get(k.id);
    if (!p) continue;
    const b = weltZuBild(p, kamera, breite, hoehe);
    const r = Math.max(5, knotenGroesse(k.grad) * Math.min(1.6, Math.max(0.6, kamera.skala)));
    const d = Math.hypot(b.x - punkt.x, b.y - punkt.y);
    if (d <= r + 3 && d < bestD) { best = k; bestD = d; }
  }
  return best;
}

export function farbeFuer(k, cluster, dunkel = true) {
  if (k.art === 'platzhalter') return dunkel ? 'hsla(0,0%,60%,0.55)' : 'hsla(0,0%,45%,0.55)';
  if (k.art === 'tag') return dunkel ? 'hsl(140,45%,58%)' : 'hsl(140,45%,38%)';
  if (k.art === 'anhang') return dunkel ? 'hsl(35,60%,60%)' : 'hsl(35,60%,40%)';
  const c = cluster?.get(k.id);
  const ton = c ? c.farbton : 212;
  return dunkel ? `hsl(${ton},70%,66%)` : `hsl(${ton},60%,42%)`;
}

/** Zeichnet den Graphen (nur lesend). LOD: bei vielen Knoten Kanten und Beschriftungen ausdünnen. */
export function zeichneGraph(ctx, { knoten, kanten, lage, cluster, zentren, kamera, breite, hoehe, dunkel = true, auswahl = null, hover = null, suche = '' }) {
  ctx.clearRect(0, 0, breite, hoehe);
  const viele = knoten.length > 2500;
  const nachbarn = new Set();
  const fokus = hover || auswahl;
  if (fokus) for (const k of kanten) { if (k.von === fokus) nachbarn.add(k.zu); if (k.zu === fokus) nachbarn.add(k.von); }
  ctx.lineWidth = 1;
  if (!viele || kamera.skala > 0.6) {
    for (const k of kanten) {
      const p = lage.get(k.von), q = lage.get(k.zu);
      if (!p || !q) continue;
      const a = weltZuBild(p, kamera, breite, hoehe), b = weltZuBild(q, kamera, breite, hoehe);
      if ((a.x < 0 && b.x < 0) || (a.x > breite && b.x > breite) || (a.y < 0 && b.y < 0) || (a.y > hoehe && b.y > hoehe)) continue;
      const hervor = fokus && (k.von === fokus || k.zu === fokus);
      ctx.strokeStyle = hervor ? (dunkel ? 'rgba(140,180,255,0.9)' : 'rgba(40,90,200,0.9)')
        : k.art === 'ki' ? (dunkel ? 'rgba(190,150,255,0.28)' : 'rgba(120,70,200,0.3)')
          : (dunkel ? 'rgba(160,170,200,0.16)' : 'rgba(60,70,100,0.18)');
      if (k.art === 'ki' || k.status === 'vorschlag') ctx.setLineDash([3, 3]); else ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  const s = suche.trim().toLowerCase();
  for (const k of knoten) {
    const p = lage.get(k.id);
    if (!p) continue;
    const b = weltZuBild(p, kamera, breite, hoehe);
    if (b.x < -20 || b.y < -20 || b.x > breite + 20 || b.y > hoehe + 20) continue;
    const r = knotenGroesse(k.grad) * Math.min(1.6, Math.max(0.5, kamera.skala));
    const gedimmt = (fokus && k.id !== fokus && !nachbarn.has(k.id)) || (s && !String(k.titel).toLowerCase().includes(s));
    ctx.globalAlpha = gedimmt ? 0.18 : 1;
    ctx.fillStyle = farbeFuer(k, cluster, dunkel);
    ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2); ctx.fill();
    if (k.id === auswahl) { ctx.strokeStyle = dunkel ? '#fff' : '#000'; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1; }
  }
  ctx.globalAlpha = 1;
  // Beschriftungen: nah alle, sonst nur große Knoten; weit die Themen-Namen
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  if (kamera.skala < 0.45 && zentren && cluster) {
    const namen = new Map();
    for (const c of cluster.values()) if (c.name) namen.set(c.cluster, c.name);
    ctx.font = '600 13px system-ui, sans-serif';
    for (const [id, z] of zentren) {
      if (!namen.has(id) || z.anzahl < 3) continue;
      const b = weltZuBild(z, kamera, breite, hoehe);
      ctx.fillStyle = dunkel ? 'rgba(230,235,255,0.85)' : 'rgba(20,25,40,0.85)';
      ctx.fillText(`${namen.get(id)} · ${z.anzahl}`, b.x, b.y);
    }
    return;
  }
  for (const k of knoten) {
    const p = lage.get(k.id);
    if (!p) continue;
    const wichtig = k.id === fokus || nachbarn.has(k.id) || kamera.skala > 1.2 || (kamera.skala > 0.7 && (k.grad || 0) >= 3);
    if (!wichtig || (viele && kamera.skala < 1.5 && k.id !== fokus)) continue;
    const b = weltZuBild(p, kamera, breite, hoehe);
    if (b.x < 0 || b.y < 0 || b.x > breite || b.y > hoehe) continue;
    ctx.fillStyle = dunkel ? 'rgba(225,230,245,0.9)' : 'rgba(25,30,45,0.9)';
    ctx.fillText(String(k.titel).slice(0, 40), b.x, b.y - knotenGroesse(k.grad) * Math.min(1.6, Math.max(0.5, kamera.skala)) - 4);
  }
}
