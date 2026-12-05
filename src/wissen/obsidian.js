// Vault-Import/-Export (Obsidian-Ordner).
import { cpSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** Kopiert einen Obsidian-Vault in den Myzel-Vault (ohne versteckte Ordner außer .obsidian-Einstellungen) und gleicht ab. */
export function vaultImportieren(notizen, quelle, { unterordner = '' } = {}) {
  const q = resolve(quelle);
  if (!existsSync(q) || !statSync(q).isDirectory()) throw new Error(`${q} ist kein Ordner`);
  const ziel = unterordner ? notizen.sichererPfad(unterordner, { endung: '' }).abs : notizen.wurzel;
  if (resolve(ziel).startsWith(q + '/') || resolve(ziel) === q) throw new Error('Quelle und Ziel überschneiden sich');
  mkdirSync(ziel, { recursive: true });
  let dateien = 0;
  for (const n of readdirSync(q, { withFileTypes: true })) {
    if (n.name.startsWith('.') && !(n.name === '.obsidian' && !unterordner)) continue;
    if (n.name === '.trash') continue;
    cpSync(join(q, n.name), join(ziel, n.name), { recursive: true, errorOnExist: false, force: false, filter: (s) => !/\/\.(git|trash)(\/|$)/.test(s) });
    dateien++;
  }
  const abgleich = notizen.abgleichen();
  notizen.linksNeuAufloesen();
  return { kopiert: dateien, ...abgleich };
}

export function vaultExportieren(notizen, ziel) {
  const z = resolve(ziel);
  if (z.startsWith(notizen.wurzel)) throw new Error('Ziel liegt im Vault');
  mkdirSync(z, { recursive: true });
  cpSync(notizen.wurzel, z, { recursive: true, filter: (s) => !s.includes('/.trash') && !s.endsWith('.myzel-tmp') });
  return { ziel: z };
}
