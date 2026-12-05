#!/usr/bin/env node
// Falsche Agenten-CLI für Tests: gibt Argumente und Umgebung als Antwort zurück.
import { writeFileSync } from 'node:fs';
const args = process.argv.slice(2);
const art = process.env.FALSCHE_CLI_ART || 'claude';
if (process.env.FALSCHE_CLI_FEHLER) { process.stderr.write(process.env.FALSCHE_CLI_FEHLER); process.exit(1); }
if (art === 'claude') {
  process.stdout.write(JSON.stringify({ result: `ARGS:${JSON.stringify(args)}`, is_error: process.env.FALSCHE_CLI_ISERROR === '1' }));
} else if (art === 'codex') {
  const i = args.indexOf('--output-last-message');
  writeFileSync(args[i + 1], `ARGS:${JSON.stringify(args)} HOME:${process.env.CODEX_HOME || ''}`);
  process.stdout.write('Protokoll…');
} else {
  process.stdout.write(`ARGS:${JSON.stringify(args)} CWD:${process.cwd()}`);
}
