(function (HZ) {
'use strict';

// Kneipensport: kurze Prüfungen, die alle gleichzeitig auf dem eigenen Handy machen. Der Gastgeber vergleicht nur die Ergebnisse.
// low: Der kleinste Wert gewinnt. lim: Zeit in ms. rob: Wert eines Computers
const R = (a, b) => a + HZ.random() * (b - a), com = (n, d) => n.toFixed(d === undefined ? 1 : d).replace('.', ',');
const D = {
  blitz: { name: 'Blitzmerker', low: 1, lim: 50000, lo: 60, hi: 9999, how: 'Warte, bis die Lampe grün wird. Dann tipp so schnell wie möglich. Drei Versuche, der beste zählt.', say: (x) => (x >= 9999 ? 'nur Frühstarts' : `${Math.round(x)} ms`), rob: () => R(235, 430) },
  arm: { name: 'Armdrücken', lim: 30000, lo: 0, hi: 160, how: 'Tipp sieben Sekunden lang so schnell du kannst. Zwei Finger sind erlaubt.', say: (x) => `${x} Mal getippt`, rob: () => Math.round(R(34, 62)) },
  nagel: { name: 'Nageln', lim: 45000, lo: 0, hi: 100, how: 'Schlag zu, wenn der Zeiger in der Mitte steht. Fünf Schläge, dann muss der Nagel drin sein.', say: (x) => `${com(x)} % versenkt`, rob: () => Math.round(R(44, 96) * 10) / 10 },
  korken: { name: 'Kronkorken schnippen', low: 1, lim: 60000, lo: 0, hi: 999, how: 'Wisch den Kronkorken so nah wie möglich an die Kreidelinie. Rutscht er drüber, zählt der Versuch nicht. Drei Versuche.', say: (x) => (x >= 999 ? 'immer drüber' : `${com(x)} cm vor der Linie`), rob: () => Math.round(R(0.6, 17) * 10) / 10 },
  zehn: { name: 'Zehn Sekunden', low: 1, lim: 60000, lo: 0, hi: 60000, how: 'Starte die Uhr und stopp sie nach genau zehn Sekunden. Nach drei Sekunden siehst du sie nicht mehr. Zwei Versuche.', say: (x) => (x >= 60000 ? 'nicht gestoppt' : `${com(x / 1000, 2)} s daneben`), rob: () => Math.round(R(40, 1300)) },
  augen: { name: 'Augenmaß', low: 1, lim: 60000, lo: 0, hi: 99, how: 'Kurz siehst du einen Haufen Kronkorken. Wie viele waren es? Drei Haufen, die Fehler werden zusammengezählt.', say: (x) => (x === 0 ? 'alles richtig' : `${x} daneben`), rob: () => Math.round(R(0, 7)) },
  farbe: { name: 'Farbenrausch', lim: 32000, lo: -40, hi: 60, how: 'Tipp auf die Farbe, in der das Wort geschrieben ist. Was da steht, ist gelogen. Zwanzig Sekunden, Fehler kosten einen Punkt.', say: (x) => `${x} richtig`, rob: () => Math.round(R(8, 19)) },
  merk: { name: 'Deckel merken', lim: 95000, lo: 0, hi: 40, how: 'Die Bierdeckel leuchten auf. Tipp sie in derselben Reihenfolge an. Jede Runde kommt einer dazu, bis zum ersten Fehler.', say: (x) => `${x} gemerkt`, rob: () => Math.round(R(4, 9)) },
  zeche: { name: 'Zeche rechnen', lim: 45000, lo: -40, hi: 40, how: 'Was macht das zusammen? Dreißig Sekunden, Fehler kosten einen Punkt.', say: (x) => `${x} richtig`, rob: () => Math.round(R(3, 9)) },
  fang: { name: 'Deckel fangen', lim: 30000, lo: -40, hi: 120, how: 'Tipp die fallenden Bierdeckel an, bevor sie auf dem Boden landen. Goldene zählen drei, Tomaten kosten zwei.', say: (x) => `${x} ${x === 1 ? 'Punkt' : 'Punkte'}`, rob: () => Math.round(R(12, 27)) },
};
HZ.SPORT = D;
const PAY = [5, 3, 2];

class Sport extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.rounds = [4, 7, 10][this.opts.len || 0];
    this.p.forEach(p => { p.win = 0; });
    const u = this.used.sport = (this.used.sport || []).filter(k => D[k]);
    let left = Object.keys(D).filter(k => !u.includes(k));
    this.plan = [];
    while (this.plan.length < this.rounds) { if (!left.length) { left = Object.keys(D).filter(k => !this.plan.slice(-3).includes(k)); u.length = 0; } const k = HZ.pick(left); left = left.filter(x => x !== k); this.plan.push(k); u.push(k); }
    this.neu();
  }
  neu() {
    if (this.round >= this.rounds) { this.end(); return; }
    this.d = this.plan[this.round];
    this.round++;
    this.res = null;
    this.to('bereit', { ask: this.all(), limit: 25000 });
    this.ev('sport', { d: this.d });
  }
  play(i, a) {
    if (this.phase === 'bereit') { if (a.type === 'ok') this.put(i, 1); return; }
    if (this.phase !== 'los' || a.type !== 'fertig') return;
    const d = D[this.d], x = typeof a.x === 'number' && Number.isFinite(a.x) ? a.x : NaN;
    if (Number.isNaN(x)) throw new Error('Das Ergebnis ist nicht angekommen.');
    this.put(i, Math.round(Math.max(d.lo, Math.min(d.hi, x)) * 100) / 100);
    this.ev('fertig', { p: this.ids[i] });
  }
  full() {
    if (this.phase === 'bereit') { this.to('los', { ask: this.all(), limit: D[this.d].lim, hard: true }); this.ev('los', {}); } else if (this.phase === 'los') this.count(); else if (this.phase === 'wertung') this.neu();
  }
  count() {
    const d = D[this.d], r = this.all().filter(i => typeof this.in[i] === 'number').map(i => ({ i, x: this.in[i] })).sort((a, b) => (d.low ? a.x - b.x : b.x - a.x));
    let place = 0;
    r.forEach((q, k) => { if (!k || q.x !== r[k - 1].x) place = k; q.r = place + 1; q.n = d.low && q.x >= d.hi ? 0 : PAY[place] || 1; this.add(q.i, q.n); if (!place && q.n) this.p[q.i].win++; });
    this.res = r;
    this.to('wertung', { limit: 16000 });
    this.ev('wertung', { d: this.d, w: r.filter(q => q.r === 1 && q.n).map(q => this.ids[q.i]) });
  }
  end() {
    const info = {};
    for (const x of this.ranking()) { const p = this.p[x.i]; info[this.ids[x.i]] = `${p.pts} ${this.unit(p.pts)}, ${p.win} ${p.win === 1 ? 'Sieg' : 'Siege'}`; }
    super.end({ info });
  }
  see(i) { return { d: this.d, res: this.res, my: this.phase === 'los' && typeof this.in[i] === 'number' ? this.in[i] : null }; }
}
HZ.party({
  id: 'sport', name: 'Kneipensport', cat: 'wuerfel', min: 1, max: 20, Engine: Sport, think: [3500, 6000],
  short: 'Nageln, schnippen, Armdrücken. Zehn kurze Prüfungen für Reflexe und Augenmaß.',
  options: [{ key: 'len', name: 'Prüfungen', def: 0, choices: [['4 Prüfungen', 'Rund fünf Minuten'], ['7 Prüfungen', 'Rund zehn Minuten'], ['10 Prüfungen', 'Einmal alles']] }],
  rules: [
    'Alle machen gleichzeitig dieselbe Prüfung, jeder auf seinem eigenen Handy.',
    'Vor jeder Prüfung steht auf der Karte, was zu tun ist. Wenn alle bereit sind, geht es los.',
    'Gemessen wird auf deinem Handy, eine langsame Verbindung ist also kein Nachteil.',
    'Der Beste bekommt 5 Punkte, der Zweite 3, der Dritte 2, alle anderen 1.',
    'Es gibt zehn Prüfungen: Blitzmerker, Armdrücken, Nageln, Kronkorken schnippen, Zehn Sekunden, Augenmaß, Farbenrausch, Deckel merken, Zeche rechnen und Deckel fangen.',
    'Wer am Ende die meisten Punkte hat, gewinnt.',
  ],
  bot: (v) => { if (v.phase === 'bereit') return { type: 'ok' }; if (v.phase === 'los') return { type: 'fertig', x: Math.round(D[v.d].rob() * 10) / 10 }; return null; },
});
})(globalThis.HZ);
