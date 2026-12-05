#!/usr/bin/env node
// Einstieg der Kommandozeile. Unterdrückt die ExperimentalWarning von node:sqlite und ruft src/cli.js.
const warn = process.emitWarning;
process.emitWarning = (w, ...rest) => { if (String(w?.message ?? w).includes('SQLite') || rest[0] === 'ExperimentalWarning' || rest[0]?.type === 'ExperimentalWarning') return; return warn.call(process, w, ...rest); };
const { hauptprogramm } = await import('../src/cli.js');
const code = await hauptprogramm(process.argv.slice(2));
process.exitCode = code;
