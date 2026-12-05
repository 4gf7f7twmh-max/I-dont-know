// Bilder/PDF/Audio im Vault, Pfadschutz, signierte Auslieferung über /datei/<Pfad>?s=<Signatur>.
import { existsSync, readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { join, dirname, extname, basename } from 'node:path';
import { createHmac, timingSafeEqual } from 'node:crypto';

export const STANDARD_ORDNER = 'Anhänge';
export const MAX_GROESSE = 100 * 1024 * 1024;
export const MIME = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.bmp': 'image/bmp', '.avif': 'image/avif', '.pdf': 'application/pdf', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg', '.flac': 'audio/flac', '.webm': 'video/webm', '.mp4': 'video/mp4', '.mov': 'video/quicktime',
  '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.canvas': 'application/json', '.base': 'text/yaml; charset=utf-8',
};

export class Anhaenge {
  constructor(notizen, { geheimnis = 'myzel' } = {}) { this.notizen = notizen; this.geheimnis = geheimnis; }

  ordner() {
    try {
      const p = join(this.notizen.wurzel, '.obsidian', 'app.json');
      if (existsSync(p)) {
        const j = JSON.parse(readFileSync(p, 'utf8'));
        const o = j.attachmentFolderPath;
        if (o && o !== '/' && !o.startsWith('./')) return o.replace(/^\/+|\/+$/g, '');
      }
    } catch { /* Standard */ }
    return STANDARD_ORDNER;
  }

  speichern(name, puffer, { ordner } = {}) {
    if (!puffer?.length) throw new Error('Leere Datei');
    if (puffer.length > MAX_GROESSE) throw new Error('Datei zu groß');
    const sauber = basename(String(name || 'datei')).replace(/[\\/:*?"<>|#^\[\]\u0000-\u001f]/g, ' ').trim() || 'datei';
    const ext = extname(sauber).toLowerCase();
    if (!MIME[ext] || ext === '.md') throw new Error(`Dateityp ${ext || '(ohne)'} wird nicht unterstützt`);
    const o = ordner ?? this.ordner();
    let rel = `${o ? `${o}/` : ''}${sauber}`;
    let { abs } = this.notizen.sichererPfad(rel, { endung: '' });
    for (let i = 1; existsSync(abs); i++) {
      rel = `${o ? `${o}/` : ''}${sauber.slice(0, -ext.length)} ${i}${ext}`;
      abs = this.notizen.sichererPfad(rel, { endung: '' }).abs;
    }
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, puffer);
    return { pfad: rel, groesse: puffer.length, mime: MIME[ext], link: `![[${basename(rel)}]]` };
  }

  /** Findet einen Anhang über seinen Namen (wie Obsidian: kürzester Pfad). */
  finde(ziel) {
    const name = String(ziel).replace(/\\/g, '/');
    try { const { abs, rel } = this.notizen.sichererPfad(name, { endung: '' }); if (existsSync(abs)) return rel; } catch { /* weiter */ }
    try { const { abs, rel } = this.notizen.sichererPfad(`${this.ordner()}/${basename(name)}`, { endung: '' }); if (existsSync(abs)) return rel; } catch { /* weiter */ }
    return null;
  }

  signatur(rel) { return createHmac('sha256', this.geheimnis).update(rel).digest('hex').slice(0, 32); }

  url(rel) { return `/datei/${rel.split('/').map(encodeURIComponent).join('/')}?s=${this.signatur(rel)}`; }

  pruefeSignatur(rel, s) {
    const a = Buffer.from(this.signatur(rel)), b = Buffer.from(String(s || ''));
    return a.length === b.length && timingSafeEqual(a, b);
  }

  lesen(rel) {
    const { abs } = this.notizen.sichererPfad(rel, { endung: '' });
    if (!existsSync(abs) || !statSync(abs).isFile()) return null;
    return { puffer: readFileSync(abs), mime: MIME[extname(abs).toLowerCase()] || 'application/octet-stream' };
  }
}
