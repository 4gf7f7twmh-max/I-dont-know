#!/usr/bin/env node
/* Alle Tests gleichzeitig: node tests/run.js [ohne-browser]. Der Klicktest braucht Playwright. */
const { spawn } = require('child_process'), path = require('path'), fs = require('fs');
let browser = !process.argv.includes('ohne-browser'); if (browser) try { require.resolve('playwright'); } catch (e) { browser = false; console.log('Playwright fehlt, der Klicktest entfällt'); }
const L = fs.readdirSync(__dirname).filter(f => /\.test\.js$/.test(f) && (browser || f !== 'app.test.js')).map(f => path.join(__dirname, f)).concat(path.join(__dirname, '../server/test.js'));
Promise.all(L.map(f => new Promise(ok => { let t = ''; const p = spawn(process.execPath, [f], { env: process.env }); p.stdout.on('data', d => { t += d; }); p.stderr.on('data', d => { t += d; }); p.on('close', c => { console.log('── ' + path.relative(path.join(__dirname, '..'), f) + (c ? ' FEHLGESCHLAGEN' : '') + '\n' + t.trim()); ok(c); }); })))
  .then(C => { const n = C.filter(Boolean).length; console.log(n ? '\n' + n + ' von ' + C.length + ' Testdateien fehlgeschlagen' : '\nAlle ' + C.length + ' Testdateien bestanden'); process.exit(n ? 1 : 0); });
