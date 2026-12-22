(function (root) {
'use strict';

// Gemeinsame Grundlage für Browser und Node: Karten, Zufall, Basisklasse der Spiele.
const HZ = root.HZ = root.HZ || {};

// ---------- Zufall ----------
// Echte Zufallszahlen aus der Krypto-Schnittstelle. Tests ersetzen HZ.random durch einen festen Generator.
HZ.random = function () {
  return root.crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
};
HZ.seeded = function (seed) {
  let s = seed | 0;
  return function () {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
HZ.rnd = (n) => Math.floor(HZ.random() * n);
// Zu wievielt?
HZ.zu = (n) => ['null', 'einem', 'zweit', 'dritt', 'viert', 'fünft', 'sechst', 'siebt', 'acht', 'neunt', 'zehnt', 'elft', 'zwölft'][n] || n + 't';
HZ.pick = (a) => a[HZ.rnd(a.length)];
HZ.shuffle = function (a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = HZ.rnd(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// ---------- Karten ----------
// Eine Karte ist ein kurzer Text: Farbe, Wert, Nummer des Decks. "SA0" ist das Pik-Ass aus Deck 0.
const RANKS = '23456789TJQKA';
HZ.SUITS = ['S', 'H', 'D', 'C'];           // Pik, Herz, Karo, Kreuz
HZ.SUIT_NAME = { S: 'Pik', H: 'Herz', D: 'Karo', C: 'Kreuz' };
HZ.suit = (c) => c[0];
HZ.rank = (c) => RANKS.indexOf(c[1]) + 2;  // 2 bis 14
HZ.card = (s, r, d) => s + RANKS[r - 2] + (d || 0).toString(36);
HZ.rankName = (r) => ({ 11: 'Bube', 12: 'Dame', 13: 'König', 14: 'Ass' }[r] || String(r));
HZ.rankPlural = (r) => ({ 11: 'Buben', 12: 'Damen', 13: 'Könige', 14: 'Asse' }[r] || `${r}er`);
HZ.deck = function (minRank, decks) {
  const out = [];
  for (let d = 0; d < (decks || 1); d++) for (const s of HZ.SUITS) for (let r = minRank; r <= 14; r++) out.push(HZ.card(s, r, d));
  return HZ.shuffle(out);
};
// Karten nach Wert gruppieren: { 7: ['S70','H70'], ... }
HZ.byRank = function (cards) {
  const m = {};
  for (const c of cards) (m[HZ.rank(c)] = m[HZ.rank(c)] || []).push(c);
  return m;
};
HZ.clone = (o) => JSON.parse(JSON.stringify(o));

// ---------- Basisklasse ----------
// Regeln für alle Spiele:
//  - Der Zustand besteht nur aus JSON-Daten, damit er gespeichert und übergeben werden kann.
//  - act(id, aktion) prüft und führt aus, bei Regelverstoß gibt es einen Error mit Text für den Spieler.
//  - wait > 0 heißt: Nach so vielen Millisekunden ruft der Raum advance() auf (Stich abräumen, neue Runde).
//  - view(id) enthält nur, was dieser Spieler sehen darf.
//  - ev(...) meldet Ereignisse für Animation und Ton. Sie sind öffentlich, also ohne verdeckte Karten.
class Game {
  constructor(ids, opts) {
    this.ids = ids.slice();
    this.opts = opts || {};
    this.k = 0;
    this.events = [];
    this.over = false;
    this.result = null;
    this.wait = 0;
  }
  ev(e, data) {
    this.events.push(Object.assign({ k: ++this.k, e }, data));
    if (this.events.length > 48) this.events.shift();
  }
  idx(id) { return this.ids.indexOf(id); }
  // Index des nächsten Platzes ab i, für den ok(j) gilt
  next(i, ok, dir) {
    const n = this.ids.length;
    for (let k = 1; k <= n; k++) {
      const j = (((i + k * (dir || 1)) % n) + n) % n;
      if (ok(j)) return j;
    }
    return -1;
  }
  act(id, a) {
    if (this.over) throw new Error('Das Spiel ist vorbei.');
    const i = this.idx(id);
    if (i < 0) throw new Error('Du schaust diese Runde nur zu.');
    if (this.wait) throw new Error('Moment noch.');
    this.do(i, a || {});
  }
  advance() {
    if (!this.wait) return;
    this.wait = 0;
    this.step();
  }
  finish(result) {
    this.over = true;
    this.wait = 0;
    this.result = result;
    this.ev('over', {});
  }
  base(i) {
    return {
      g: this.constructor.id, me: i, over: this.over, result: this.result,
      hold: this.wait > 0, turn: this.over ? [] : this.actors().map(a => a.i), ev: this.events,
    };
  }
  static restore(Cls, data) { return Object.assign(Object.create(Cls.prototype), data); }
}
HZ.Game = Game;

HZ.games = {};
HZ.order = [];
HZ.register = function (def) { HZ.games[def.id] = def; HZ.order.push(def.id); def.Engine.id = def.id; };
HZ.restoreGame = (id, data) => Game.restore(HZ.games[id].Engine, data);

if (typeof module !== 'undefined' && module.exports) module.exports = HZ;
})(typeof globalThis !== 'undefined' ? globalThis : self);
