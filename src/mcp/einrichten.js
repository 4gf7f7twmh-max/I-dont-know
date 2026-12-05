// myzel mcp einrichten: trägt Myzel bei Claude Code, Codex CLI (je Konto) und Antigravity CLI ein.
// --probelauf zeigt nur, was sich ändern würde; --rueckgaengig entfernt die Einträge wieder.
// Vor jeder Änderung bleibt eine Kopie <datei>.myzel-sicherung liegen (nichts still überschreiben).
import { existsSync, readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const NAME = 'myzel';

export function startBefehl({ repo = REPO, electron = null } = {}) {
  if (electron) return { command: electron, args: [join(repo, 'bin', 'myzel.js'), 'mcp'], env: { ELECTRON_RUN_AS_NODE: '1' } };
  return { command: 'node', args: [join(repo, 'bin', 'myzel.js'), 'mcp'], env: {} };
}

function ziele({ konfig, env }) {
  const heim = env.HOME || homedir();
  const out = [
    { name: 'claude-code', art: 'json', datei: join(heim, '.claude.json'), quelle: 'claude-code', typFeld: true },
    { name: 'antigravity', art: 'json', datei: join(heim, '.gemini', 'config', 'mcp_config.json'), quelle: 'gemini' },
  ];
  for (const [name, a] of Object.entries(konfig.agenten || {})) {
    if (a?.typ === 'codex' && a.aktiv !== false && a.codexHome) out.push({ name, art: 'toml', datei: join(a.codexHome, 'config.toml'), quelle: name });
  }
  return out;
}

function jsonAendern(text, eintrag, entfernen) {
  const daten = text.trim() ? JSON.parse(text) : {};
  daten.mcpServers = daten.mcpServers || {};
  if (entfernen) { if (!daten.mcpServers[NAME]) return null; delete daten.mcpServers[NAME]; }
  else {
    if (JSON.stringify(daten.mcpServers[NAME]) === JSON.stringify(eintrag)) return null;
    daten.mcpServers[NAME] = eintrag;
  }
  return `${JSON.stringify(daten, null, 2)}\n`;
}

const tomlWert = (v) => (typeof v === 'string' ? JSON.stringify(v) : Array.isArray(v) ? `[${v.map(tomlWert).join(', ')}]` : `{ ${Object.entries(v).map(([k, x]) => `${k} = ${tomlWert(x)}`).join(', ')} }`);

function tomlAendern(text, eintrag, entfernen) {
  const block = /(^|\n)\[mcp_servers\.myzel\][^\n]*\n(?:(?!\[)[^\n]*\n?)*/;
  const neu = `[mcp_servers.${NAME}]\ncommand = ${tomlWert(eintrag.command)}\nargs = ${tomlWert(eintrag.args)}\nenv = ${tomlWert(eintrag.env)}\n`;
  const vorhanden = block.exec(text);
  if (entfernen) return vorhanden ? text.replace(block, (m, vor) => vor).replace(/\n{3,}/g, '\n\n') : null;
  if (vorhanden && vorhanden[0].replace(/^\n/, '') === neu) return null;
  if (vorhanden) return text.replace(block, (m, vor) => `${vor}${neu}`);
  return `${text}${text && !text.endsWith('\n') ? '\n' : ''}${text.trim() ? '\n' : ''}${neu}`;
}

export function mcpEinrichten({ konfig, env = process.env, probelauf = false, rueckgaengig = false, repo, electron, nur } = {}) {
  const basis = startBefehl({ repo, electron });
  const bericht = [];
  for (const z of ziele({ konfig, env })) {
    if (nur && !nur.includes(z.name)) continue;
    const eintrag = { ...(z.typFeld ? { type: 'stdio' } : {}), command: basis.command, args: basis.args, env: { ...basis.env, MYZEL_QUELLE: z.quelle, ...(env.MYZEL_HOME ? { MYZEL_HOME: env.MYZEL_HOME } : {}) } };
    const alt = existsSync(z.datei) ? readFileSync(z.datei, 'utf8') : '';
    let neu;
    try { neu = z.art === 'json' ? jsonAendern(alt, eintrag, rueckgaengig) : tomlAendern(alt, eintrag, rueckgaengig); }
    catch (e) { bericht.push({ ziel: z.name, datei: z.datei, aktion: 'fehler', fehler: `Datei nicht lesbar: ${e.message}` }); continue; }
    if (neu == null) { bericht.push({ ziel: z.name, datei: z.datei, aktion: 'unveraendert' }); continue; }
    const aktion = rueckgaengig ? 'entfernt' : alt ? 'aktualisiert' : 'neu';
    if (!probelauf) {
      mkdirSync(dirname(z.datei), { recursive: true });
      if (alt) copyFileSync(z.datei, `${z.datei}.myzel-sicherung`);
      writeFileSync(z.datei, neu, { mode: 0o600 });
    }
    bericht.push({ ziel: z.name, datei: z.datei, aktion, probelauf, ...(probelauf ? { inhalt: neu } : {}) });
  }
  return bericht;
}
