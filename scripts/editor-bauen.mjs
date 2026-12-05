// Bündelt den CodeMirror-Editor nach src/web/editor-bundle.js (eingecheckt; nach Änderungen neu bauen).
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..');
const r = await build({
  entryPoints: [join(wurzel, 'src/web/editor/index.js')],
  outfile: join(wurzel, 'src/web/editor-bundle.js'),
  bundle: true, format: 'iife', minify: true, target: ['chrome120', 'safari17'], legalComments: 'eof',
  banner: { js: '/* Myzel-Editor: CodeMirror 6 (MIT), gebündelt mit esbuild. Quelle: src/web/editor/ */' },
  metafile: true,
});
const groesse = Object.values(r.metafile.outputs)[0].bytes;
console.log(`editor-bundle.js: ${Math.round(groesse / 1024)} KB`);
