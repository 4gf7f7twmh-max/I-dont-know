#!/usr/bin/env node
// Baut Myzel.app mit @electron/packager (asar aus: bin/myzel.js muss eine echte Datei sein, damit
// MCP-Clients sie starten können), signiert unter macOS ad hoc und installiert auf Wunsch.
//   node scripts/app-bauen.mjs                 → dist/Myzel-<plattform>-<arch>/
//   node scripts/app-bauen.mjs --installieren  → zusätzlich nach /Applications (sonst ~/Applications)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { packager } from '@electron/packager';

const REPO = resolve(import.meta.dirname, '..');
const installieren = process.argv.includes('--installieren');
const mac = process.platform === 'darwin';
const lauf = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: 'inherit', ...opts });

console.log('Editor bündeln …');
lauf(process.execPath, [join(REPO, 'scripts/editor-bauen.mjs')]);

let icon = join(REPO, 'desktop/icon.png');
if (mac) {
  const icns = join(REPO, 'desktop/icon.icns');
  if (!existsSync(icns)) {
    // icon.icns aus icon.png erzeugen (sips + iconutil sind Teil von macOS)
    const set = join(tmpdir(), `myzel-${Date.now()}.iconset`);
    mkdirSync(set);
    for (const g of [16, 32, 128, 256, 512]) {
      lauf('sips', ['-z', String(g), String(g), icon, '--out', join(set, `icon_${g}x${g}.png`)], { stdio: 'ignore' });
      lauf('sips', ['-z', String(g * 2), String(g * 2), icon, '--out', join(set, `icon_${g}x${g}@2x.png`)], { stdio: 'ignore' });
    }
    lauf('iconutil', ['-c', 'icns', set, '-o', icns]);
    rmSync(set, { recursive: true, force: true });
  }
  icon = icns;
}

console.log('Paketieren …');
const [ziel] = await packager({
  dir: REPO,
  out: join(REPO, 'dist'),
  name: 'Myzel',
  executableName: mac ? 'Myzel' : 'myzel',
  overwrite: true,
  asar: false,
  prune: true,
  icon,
  appBundleId: 'de.myzel.app',
  appCategoryType: 'public.app-category.productivity',
  darwinDarkModeSupport: true,
  ignore: [/^\/dist(\/|$)/, /^\/test(\/|$)/, /^\/scripts(\/|$)/, /^\/\./, /\.db(-wal|-shm)?$/, /\.DS_Store$/, /^\/src\/web\/editor(\/|$)/,
    // Nur zum Bauen nötig; der Editor steckt fertig gebündelt in src/web/editor-bundle.js
    /^\/node_modules\/(@codemirror|@lezer|@marijn|@esbuild|esbuild|@electron|@electron-internal|@malept|@xmldom|@napi-rs|@types|playwright|playwright-core|electron)(\/|$)/],
});
console.log(`Gebaut: ${ziel}`);

if (mac) {
  const app = join(ziel, 'Myzel.app');
  console.log('Ad-hoc-Signatur …');
  lauf('codesign', ['--force', '--deep', '--sign', '-', app]);
  lauf('codesign', ['--verify', '--deep', '--strict', app]);
  if (installieren) {
    try { lauf('osascript', ['-e', 'tell application "Myzel" to quit'], { stdio: 'ignore' }); } catch { /* lief nicht */ }
    let ordner = '/Applications';
    try { execFileSync('test', ['-w', ordner]); } catch { ordner = join(homedir(), 'Applications'); mkdirSync(ordner, { recursive: true }); }
    const neu = join(ordner, 'Myzel.app');
    rmSync(neu, { recursive: true, force: true });
    lauf('ditto', [app, neu]);
    console.log(`Installiert: ${neu}`);
    console.log(`MCP ohne eigenes Node: command ${neu}/Contents/MacOS/Myzel, args [${neu}/Contents/Resources/app/bin/myzel.js, mcp], env ELECTRON_RUN_AS_NODE=1`);
  }
} else if (installieren) {
  console.log('--installieren gibt es nur unter macOS; unter Linux die gebaute Mappe direkt starten.');
}
