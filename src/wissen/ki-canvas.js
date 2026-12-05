// KI-Canvas: Notizen zu einem Thema als Canvas anordnen, gruppiert nach Netz-Themen, Kanten aus Links.
import { notizenSuchen } from './notizsuche.js';

export async function canvasErzeugenKi({ g, vektor, notizen, canvasse, hierarchie, ki = null }, { thema, pfad, limit = 24 } = {}) {
  if (!thema?.trim()) throw new Error('Thema fehlt');
  const treffer = (await notizenSuchen({ g, vektor, notizen }, thema, { limit })).filter((t) => t.pfad);
  if (!treffer.length) throw new Error(`Keine Notizen zu „${thema}“ gefunden`);
  const gruppen = hierarchie?.gruppen();
  const nachThema = new Map();
  for (const t of treffer) {
    const th = gruppen?.zuordnung[t.id]?.thema || 'ohne';
    if (!nachThema.has(th)) nachThema.set(th, []);
    nachThema.get(th).push(t);
  }
  const nodes = [], edges = [];
  const idVon = new Map();
  let gx = 0;
  const B = 300, H = 140, LUECKE = 40;
  let einleitung = `# ${thema}\n\n${treffer.length} Notizen, nach Themen des Netzes gruppiert.`;
  if (ki) {
    try {
      const r = await ki.erzeugen({ prompt: `Schreibe zwei sachliche Sätze als Überblick zum Thema „${thema}“ anhand dieser Notiztitel: ${treffer.map((t) => t.titel).join('; ')}. Nichts erfinden.` });
      if (r.text) einleitung = `# ${thema}\n\n${r.text.trim()}`;
    } catch { /* ohne KI */ }
  }
  nodes.push({ id: 'einleitung', type: 'text', text: einleitung, x: 0, y: -260, width: 600, height: 200, color: '6' });
  for (const [th, liste] of nachThema) {
    const name = gruppen?.themen.find((t) => t.id === th)?.name || 'Weitere';
    const spalten = Math.min(3, liste.length);
    const zeilen = Math.ceil(liste.length / spalten);
    const breite = spalten * (B + LUECKE) + LUECKE;
    nodes.push({ id: `g${nodes.length}`, type: 'group', label: name, x: gx, y: 0, width: breite, height: zeilen * (H + LUECKE) + LUECKE + 30 });
    liste.forEach((t, i) => {
      const id = `n${nodes.length}`;
      idVon.set(t.id, id);
      nodes.push({ id, type: 'file', file: t.pfad, x: gx + LUECKE + (i % spalten) * (B + LUECKE), y: 30 + LUECKE + Math.floor(i / spalten) * (H + LUECKE), width: B, height: H });
    });
    gx += breite + 80;
  }
  for (const l of g.db.prepare("SELECT DISTINCT von_id, ziel_id FROM links WHERE ziel_id IS NOT NULL AND art IN ('link','einbettung','markdown')").iterate()) {
    if (idVon.has(l.von_id) && idVon.has(l.ziel_id) && l.von_id !== l.ziel_id) edges.push({ id: `k${edges.length}`, fromNode: idVon.get(l.von_id), toNode: idVon.get(l.ziel_id) });
  }
  for (const v of g.db.prepare("SELECT von_id, zu_id FROM verknuepfungen WHERE herkunft = 'ki' AND status = 'aktiv'").iterate()) {
    if (idVon.has(v.von_id) && idVon.has(v.zu_id)) edges.push({ id: `k${edges.length}`, fromNode: idVon.get(v.von_id), toNode: idVon.get(v.zu_id), color: '5', label: 'KI' });
  }
  const ziel = pfad || `Myzel/Canvas ${thema.replace(/[\\/:*?"<>|#^\[\]]/g, ' ').trim()}`;
  return canvasse.speichern(ziel, { nodes, edges }, { herkunft: 'ki', grund: `KI-Canvas „${thema}“` });
}
