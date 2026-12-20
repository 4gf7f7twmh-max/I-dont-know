(function (root) {
'use strict';

// Durak-Spiellogik (Podkidnoy, optional Perevodnoy). Der Server ist die einzige Instanz,
// die den Spielzustand verändert; Clients bekommen nur ihre eigene Sicht.

const SUITS = ['S', 'H', 'D', 'C']; // Pik, Herz, Karo, Kreuz
const HAND_SIZE = 6;

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Deckgröße je nach Spielerzahl: bis 6 Spieler 36 Karten, bis 8 Spieler 52 Karten,
// darüber mehrere 52er-Decks, damit jeder 6 Karten bekommt und ein Stapel übrig bleibt.
function buildDeck(playerCount) {
  let minRank = 6;
  let decks = 1;
  if (playerCount > 6) minRank = 2;
  if (playerCount > 8) decks = Math.ceil((playerCount * HAND_SIZE * 1.5) / 52);
  const deck = [];
  for (let d = 0; d < decks; d++) {
    for (const s of SUITS) {
      for (let r = minRank; r <= 14; r++) deck.push({ id: `${r}${s}${d}`, r, s });
    }
  }
  return shuffle(deck);
}

class DurakGame {
  constructor(players, opts = {}) {
    this.opts = { transfer: !!opts.transfer };
    this.players = players.map(p => ({ id: p.id, name: p.name, hand: [], out: false }));
    this.deck = buildDeck(this.players.length);
    this.trumpCard = this.deck[0]; // unterste Karte, wird als letzte gezogen
    this.trumpSuit = this.trumpCard.s;
    this.discard = 0;
    this.table = [];
    this.finished = [];
    this.over = false;
    this.durak = null;
    this.boutNo = 0;
    this.log = [];
    this.lastEvent = null;

    // Austeilen: vom Ende des Stapels ziehen, die Trumpfkarte liegt an Index 0.
    for (let i = 0; i < HAND_SIZE; i++) {
      for (const p of this.players) p.hand.push(this.deck.pop());
    }

    // Wer den niedrigsten Trumpf hat, beginnt.
    let first = -1;
    let low = 99;
    this.players.forEach((p, i) => {
      for (const c of p.hand) {
        if (c.s === this.trumpSuit && c.r < low) { low = c.r; first = i; }
      }
    });
    if (first < 0) first = Math.floor(Math.random() * this.players.length);
    else this.addLog(`${this.players[first].name} hat den niedrigsten Trumpf und beginnt.`);
    this.startBout(first);
  }

  addLog(msg) {
    this.log.push(msg);
    if (this.log.length > 30) this.log.shift();
  }

  idx(pid) { return this.players.findIndex(p => p.id === pid); }

  nextActive(i) {
    const n = this.players.length;
    for (let k = 1; k <= n; k++) {
      const j = (i + k) % n;
      if (!this.players[j].out) return j;
    }
    return -1;
  }

  activeCount() { return this.players.filter(p => !p.out).length; }

  startBout(attacker) {
    this.boutNo++;
    this.attacker = attacker;
    this.defender = this.nextActive(attacker);
    this.table = [];
    this.taking = false;
    this.passed = new Set();
    this.baseLimit = this.boutNo === 1 ? 5 : 6;
    this.defenderStart = this.players[this.defender].hand.length;
  }

  get limit() { return Math.min(this.baseLimit, this.defenderStart); }

  beats(att, def) {
    if (def.s === att.s) return def.r > att.r;
    return def.s === this.trumpSuit && att.s !== this.trumpSuit;
  }

  tableRanks() {
    const set = new Set();
    for (const p of this.table) { set.add(p.a.r); if (p.d) set.add(p.d.r); }
    return set;
  }

  unbeaten() { return this.table.filter(p => !p.d).length; }

  canAddMore() {
    const def = this.players[this.defender];
    return this.table.length < this.limit && this.unbeaten() < def.hand.length;
  }

  // Spieler, die (noch) Karten dazulegen dürfen: alle aktiven außer dem Verteidiger.
  throwerIdxs() {
    const res = [];
    this.players.forEach((p, i) => {
      if (i !== this.defender && !p.out && p.hand.length > 0) res.push(i);
    });
    return res;
  }

  takeCard(p, cardId) {
    const k = p.hand.findIndex(c => c.id === cardId);
    if (k < 0) return null;
    return p.hand.splice(k, 1)[0];
  }

  // ---- Aktionen -------------------------------------------------------------

  act(pid, a) {
    if (this.over) throw new Error('Das Spiel ist vorbei.');
    const i = this.idx(pid);
    if (i < 0) throw new Error('Du spielst in dieser Runde nicht mit.');
    if (this.players[i].out) throw new Error('Du bist schon raus.');
    switch (a.type) {
      case 'attack': this.attack(i, a.card); break;
      case 'defend': this.defend(i, a.card, a.target); break;
      case 'transfer': this.transfer(i, a.card); break;
      case 'take': this.take(i); break;
      case 'pass': this.pass(i); break;
      default: throw new Error('Unbekannte Aktion.');
    }
    this.checkEnd();
  }

  attack(i, cardId) {
    if (i === this.defender) throw new Error('Du verteidigst gerade.');
    const p = this.players[i];
    const card = p.hand.find(c => c.id === cardId);
    if (!card) throw new Error('Diese Karte hast du nicht.');
    if (this.table.length === 0) {
      if (i !== this.attacker) throw new Error(`${this.players[this.attacker].name} spielt zuerst aus.`);
    } else if (!this.tableRanks().has(card.r)) {
      throw new Error('Diesen Wert gibt es noch nicht auf dem Tisch.');
    }
    if (!this.canAddMore()) throw new Error('Es dürfen keine weiteren Karten gelegt werden.');
    this.takeCard(p, cardId);
    this.table.push({ a: card, d: null, by: p.id });
    this.passed.clear();
    this.lastEvent = { type: 'attack', by: p.id };
  }

  defend(i, cardId, target) {
    if (i !== this.defender) throw new Error('Du bist nicht der Verteidiger.');
    if (this.taking) throw new Error('Du hast schon aufgenommen.');
    const pair = this.table[target];
    if (!pair || pair.d) throw new Error('Diese Karte ist schon geschlagen.');
    const p = this.players[i];
    const card = p.hand.find(c => c.id === cardId);
    if (!card) throw new Error('Diese Karte hast du nicht.');
    if (!this.beats(pair.a, card)) throw new Error('Diese Karte sticht nicht.');
    this.takeCard(p, cardId);
    pair.d = card;
    this.passed.clear();
    this.lastEvent = { type: 'defend', by: p.id };
  }

  canTransfer(i) {
    if (!this.opts.transfer || i !== this.defender || this.taking) return false;
    if (this.table.length === 0 || this.table.some(p => p.d)) return false;
    const next = this.nextActive(this.defender);
    if (next < 0 || next === this.defender) return false;
    return this.players[next].hand.length >= this.table.length + 1;
  }

  transfer(i, cardId) {
    if (!this.canTransfer(i)) throw new Error('Verschieben ist gerade nicht möglich.');
    const p = this.players[i];
    const card = p.hand.find(c => c.id === cardId);
    if (!card) throw new Error('Diese Karte hast du nicht.');
    if (this.table[0].a.r !== card.r) throw new Error('Zum Verschieben brauchst du denselben Wert.');
    if (this.table.length + 1 > this.baseLimit) throw new Error('Es liegen schon zu viele Karten.');
    this.takeCard(p, cardId);
    this.table.push({ a: card, d: null, by: p.id });
    const next = this.nextActive(this.defender);
    this.attacker = this.defender;
    this.defender = next;
    this.defenderStart = this.players[next].hand.length;
    this.passed.clear();
    this.addLog(`${p.name} schiebt weiter an ${this.players[next].name}.`);
    this.lastEvent = { type: 'transfer', by: p.id };
  }

  take(i) {
    if (i !== this.defender) throw new Error('Nur der Verteidiger kann aufnehmen.');
    if (this.taking) return;
    if (this.unbeaten() === 0) throw new Error('Es liegt nichts Ungeschlagenes auf dem Tisch.');
    this.taking = true;
    this.passed.clear();
    this.addLog(`${this.players[i].name} nimmt auf.`);
    this.lastEvent = { type: 'take', by: this.players[i].id };
  }

  pass(i) {
    if (i === this.defender) throw new Error('Der Verteidiger kann nicht passen.');
    if (this.table.length === 0) throw new Error('Es muss zuerst ausgespielt werden.');
    this.passed.add(this.players[i].id);
    this.lastEvent = { type: 'pass', by: this.players[i].id };
  }

  // ---- Rundenende -----------------------------------------------------------

  checkEnd() {
    if (this.table.length === 0) return;
    const throwers = this.throwerIdxs();
    const allPassed = throwers.every(t => this.passed.has(this.players[t].id));
    if (this.taking) {
      if (allPassed || !this.canAddMore()) this.endBout(true);
      return;
    }
    if (this.unbeaten() > 0) return;
    const def = this.players[this.defender];
    if (def.hand.length === 0 || this.table.length >= this.limit || allPassed) this.endBout(false);
  }

  endBout(took) {
    const defIdx = this.defender;
    const def = this.players[defIdx];
    const cards = this.table.flatMap(p => (p.d ? [p.a, p.d] : [p.a]));
    if (took) {
      def.hand.push(...cards);
    } else {
      this.discard += cards.length;
      this.addLog(`Bito: ${def.name} hat alles geschlagen.`);
    }
    this.table = [];
    this.drawCards(defIdx);

    // Wer ohne Karten ist und nichts mehr ziehen kann, ist raus.
    this.players.forEach(p => {
      if (!p.out && p.hand.length === 0 && this.deck.length === 0) {
        p.out = true;
        this.finished.push(p.id);
        this.addLog(`${p.name} ist raus.`);
      }
    });

    const active = this.players.filter(p => !p.out);
    if (active.length <= 1) {
      this.over = true;
      this.durak = active.length === 1 ? active[0].id : null;
      this.addLog(this.durak ? `${active[0].name} ist der Durak.` : 'Unentschieden, keiner ist Durak.');
      this.lastEvent = { type: 'over' };
      return;
    }

    let nextAtt;
    if (took) nextAtt = this.nextActive(defIdx);
    else nextAtt = def.out ? this.nextActive(defIdx) : defIdx;
    this.startBout(nextAtt);
  }

  drawCards(defIdx) {
    const n = this.players.length;
    const order = [];
    for (let k = 0; k < n; k++) {
      const j = (this.attacker + k) % n;
      if (j !== defIdx) order.push(j);
    }
    order.push(defIdx);
    for (const j of order) {
      const p = this.players[j];
      if (p.out) continue;
      while (p.hand.length < HAND_SIZE && this.deck.length > 0) p.hand.push(this.deck.pop());
    }
  }

  // ---- Sicht für einen Spieler ---------------------------------------------

  view(pid) {
    const i = this.idx(pid);
    const me = i >= 0 ? this.players[i] : null;
    const ranks = [...this.tableRanks()];
    return {
      players: this.players.map((p, k) => ({
        id: p.id,
        name: p.name,
        count: p.hand.length,
        out: p.out,
        place: p.out ? this.finished.indexOf(p.id) + 1 : 0,
        attacker: k === this.attacker && !this.over,
        defender: k === this.defender && !this.over,
        passed: this.passed.has(p.id),
      })),
      hand: me ? me.hand : [],
      table: this.table.map(p => ({ a: p.a, d: p.d })),
      deck: this.deck.length,
      trump: this.trumpCard,
      trumpSuit: this.trumpSuit,
      discard: this.discard,
      taking: this.taking,
      limit: this.limit,
      canAddMore: !this.over && this.canAddMore(),
      ranks,
      transferOk: me ? this.canTransfer(i) : false,
      transferOption: this.opts.transfer,
      over: this.over,
      durak: this.durak,
      finished: this.finished,
      log: this.log.slice(-6),
      lastEvent: this.lastEvent,
      boutNo: this.boutNo,
    };
  }
}

// Zustand speichern/wiederherstellen (für den Gastgeber im Browser)
DurakGame.prototype.toJSON = function () {
  return Object.assign({}, this, { passed: [...this.passed] });
};
DurakGame.restore = function (data) {
  const g = Object.assign(Object.create(DurakGame.prototype), data);
  g.passed = new Set(data.passed || []);
  return g;
};

if (typeof module !== 'undefined' && module.exports) module.exports = { DurakGame, buildDeck };
else root.DurakGame = DurakGame;
})(typeof self !== 'undefined' ? self : this);
