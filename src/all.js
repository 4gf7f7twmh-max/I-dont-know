// Lädt die Spiellogik in Node (Server und Tests)
const fs = require('fs'), path = require('path');
require('./core.js');
require('./party.js');
require('./ink.js');
const L = require('./list.js');
for (const g of L.VORRAT) require(`./content/${g}.js`);
for (const g of L.PARTY) if (fs.existsSync(path.join(__dirname, 'content', g + '.js'))) require(`./content/${g}.js`);
for (const g of L.KARTEN.concat(L.PARTY)) require(`./games/${g}.js`);
require('./room.js');
module.exports = globalThis.HZ;
