// Dateibaum des Vaults: Notizen, Canvas, Ansichten, Anhänge (ohne versteckte Ordner).
import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep, extname } from 'node:path';

export function vaultDateien(notizen, { max = 20000 } = {}) {
  const out = [];
  const lauf = (d) => {
    let liste;
    try { liste = readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const n of liste) {
      if (n.name.startsWith('.') || out.length >= max) continue;
      const p = join(d, n.name);
      const rel = relative(notizen.wurzel, p).split(sep).join('/');
      if (n.isDirectory()) { out.push({ pfad: rel, art: 'ordner' }); lauf(p); continue; }
      const ext = extname(n.name).toLowerCase();
      const art = ext === '.md' ? 'notiz' : ext === '.canvas' ? 'canvas' : ext === '.base' ? 'ansicht' : 'anhang';
      let groesse = 0, geaendert = null;
      try { const st = statSync(p); groesse = st.size; geaendert = st.mtime.toISOString(); } catch { /* weg */ }
      out.push({ pfad: rel, art, groesse, geaendert });
    }
  };
  lauf(notizen.wurzel);
  return out.sort((a, b) => a.pfad.localeCompare(b.pfad, 'de'));
}
