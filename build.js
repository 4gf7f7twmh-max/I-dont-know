'use strict';

// Baut aus src/ eine einzige Datei: public/index.html. Aufruf: node build.js
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, 'src');
const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
const font = (f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(dir, 'fonts', f)).toString('base64')}) format("woff2")`;
const face = (name, weight, file) => `@font-face{font-family:"${name}";font-weight:${weight};font-display:block;src:${font(file)}}`;

const { KARTEN, PARTY, VORRAT } = require('./src/list.js');
const JS = ['core.js', 'party.js', 'ink.js', ...VORRAT.map(g => `content/${g}.js`),
  ...PARTY.filter(g => fs.existsSync(path.join(dir, 'content', g + '.js'))).map(g => `content/${g}.js`),
  ...KARTEN.concat(PARTY).map(g => `games/${g}.js`),
  'room.js', 'net.js', 'art/deck.js', 'art/backs.js', 'art/signs.js', 'art/figures.js', 'gfx.js', 'mesh.js', 'dice.js', 'props.js', 'table.js', 'audio.js', 'musik.js', 'home.js', 'qr.js', 'ui.js', 'winter.js', 'play.js', 'stage.js', 'guide.js', 'guides.js', 'pad.js', 'abend.js', 'buch.js', 'korken.js', 'regal.js', ...PARTY.map(g => `look/${g}.js`), 'app.js'];

const fonts = [
  face('Grenze Gotisch', '100 900', 'gotisch.woff2'), face('Grenze', 700, 'grenze-700.woff2'), face('Grenze', 800, 'grenze-800.woff2'),
  face('Barlow SC', 500, 'barlow-500.woff2'), face('Barlow SC', 600, 'barlow-600.woff2'), face('Barlow SC', 700, 'barlow-700.woff2'),
].join('\n');
// Kommentarzeilen und Einrückung fallen weg, sonst bleibt der Code lesbar
const slim = (s) => s.split('\n').filter(l => !/^\s*\/\//.test(l)).map(l => l.replace(/^\s+/, '')).filter(Boolean).join('\n');

const js = JS.map(f => slim(read(f))).join('\n');
// Die Vorschauseite ersetzt diese Zeichenfolgen, deshalb dürfen sie im Code nicht vorkommen
for (const bad of [/<\/?script/i, /<head/i]) if (bad.test(js)) throw new Error(`Im Code steht ${bad}, das stört beim Einbetten.`);
const icon = `data:image/svg+xml,${encodeURIComponent(read('icon.svg').trim())}`;
const css = (read('style.css') + read('party.css')).replace('/*FONTS*/', () => fonts).split('\n').filter(Boolean).join('\n');
const html = read('index.html')
  .replace('/*ICON*/', () => icon)
  .replace('/*CSS*/', () => css)
  .replace('<!--SCRIPTS-->', () => `<script>\n${js}\n</script>`);
const out = path.join(__dirname, 'public', 'index.html');
fs.writeFileSync(out, html);
console.log(`public/index.html: ${Math.round(html.length / 1024)} KB, davon Schriften ${Math.round(fonts.length / 1024)} KB, Code ${Math.round(js.length / 1024)} KB`);
