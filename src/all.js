// Lädt die Spiellogik in Node (Server und Tests)
require('./core.js');
for (const g of ['durak', 'maumau', 'praesident', 'schwimmen', 'luegen', 'poker', 'blackjack']) require(`./games/${g}.js`);
require('./room.js');
module.exports = globalThis.HZ;
