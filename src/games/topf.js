(function (HZ) {
'use strict';

// Topfschlagen: Alle suchen gleichzeitig mit verbundenen Augen denselben Topf. Je näher der Schlag, desto heißer
const NAH = [0.085, 0.17, 0.28, 0.42, 0.60];                  // Abstand zum Topf, das Feld ist 1 breit und 1 hoch
const stufe = (d) => { for (let k = 0; k < NAH.length; k++) if (d < NAH[k]) return 5 - k; return 0; };
const WORT = ['eiskalt', 'kalt', 'lauwarm', 'warm', 'heiß', 'Topf!'];
class Topf extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.rounds = [5, 8][this.opts.len || 0];
    this.neu();
  }
  neu() {
    if (this.round >= this.rounds) { this.end(); return; }
    this.round++;
    const alt = this.ort;
    do this.ort = [0.1 + HZ.random() * 0.8, 0.1 + HZ.random() * 0.8]; while (alt && Math.hypot(alt[0] - this.ort[0], alt[1] - this.ort[1]) < 0.3);
    this.hits = this.ids.map(() => []);
    this.zahl = this.ids.map(() => 0);
    this.fund = [];
    this.to('bereit');
    this.wait = this.round === 1 ? 2400 : 1700;
    this.ev('bereit', {});
  }
  play(i, a) {
    if (this.phase !== 'such' || a.type !== 'klopf') throw new Error('Moment noch.');
    if (!this.ask.includes(i) || this.in[i] !== undefined) throw new Error('Du hast ihn schon.');
    const x = Math.max(0, Math.min(1, +a.x || 0)), y = Math.max(0, Math.min(1, +a.y || 0)), h = stufe(Math.hypot(x - this.ort[0], y - this.ort[1])), l = this.hits[i];
    l.push([Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000, h]);
    if (l.length > 14) l.shift();
    this.zahl[i]++;
    this.ev('klopf', { p: this.ids[i], h });
    if (h < 5) return;
    this.fund.push(i);
    this.add(i, Math.max(1, 4 - this.fund.length));
    this.ev('fund', { p: this.ids[i], n: this.fund.length });
    // Nach dem ersten Fund läuft die Zeit für die anderen ab
    if (this.fund.length === 1) this.limit = 8000;
    this.put(i, 1);
  }
  step() {
    if (this.phase === 'bereit') { this.to('such', { ask: this.all(), limit: 40000, hard: true }); this.ev('such', {}); return; }
    if (this.phase === 'zeig') this.neu();
  }
  full() {
    if (this.phase !== 'such') return;
    this.to('zeig');
    this.wait = 3600;
    this.ev('zeig', { l: this.fund.map(i => this.ids[i]) });
  }
  see(i, full) {
    const zeig = this.phase === 'zeig', hat = this.fund.includes(i);
    return { meine: i >= 0 ? this.hits[i] : [], warm: this.hits.map(l => (l.length ? l[l.length - 1][2] : -1)), zahl: this.zahl, fund: this.fund, ort: zeig || hat || i < 0 || full ? this.ort : null };
  }
}
HZ.party({
  id: 'topf', name: 'Topfschlagen', cat: 'party', min: 1, max: 20, Engine: Topf, think: [620, 1050],
  short: 'Augen zu und mit dem Kochlöffel suchen. Kalt, warm, heiß, Topf!',
  options: [{ key: 'len', name: 'Länge', def: 0, choices: [['5 Runden', 'Rund zwei Minuten'], ['8 Runden', 'Rund vier Minuten']] }],
  rules: [
    'Irgendwo auf dem Tisch steht ein Topf. Weil ihr die Augen verbunden habt, seht ihr ihn nicht.',
    'Tipp auf den Tisch, dann schlägt dein Kochlöffel dort hin. Alle suchen gleichzeitig denselben Topf.',
    'Die Farbe sagt dir, wie nah du bist: Blau ist kalt, Gelb ist warm, Rot ist heiß.',
    'Wer den Topf zuerst trifft, bekommt drei Punkte, der Zweite zwei, alle danach einen.',
    'Nach dem ersten Treffer haben die anderen noch acht Sekunden.',
  ],
  soft: () => true,
  bot: (v) => {
    const s = v.seats[v.me];
    if (v.phase !== 'such' || !s.ask || s.done) return null;
    // Rät einen Ort, der zu den bisherigen Schlägen passt, aber nicht immer
    let best = null, wert = -1;
    for (let k = 0; k < (v.meine.length < 2 ? 1 : 10); k++) {
      const x = HZ.random(), y = HZ.random(), w = v.meine.reduce((n, [a, b, h]) => n + (stufe(Math.hypot(x - a, y - b)) === h ? 1 : 0), 0) + HZ.random() * 0.5;
      if (w > wert) { wert = w; best = [x, y]; }
    }
    return { type: 'klopf', x: best[0], y: best[1] };
  },
});
Object.assign(HZ.games.topf, { stufe, WORT });
})(globalThis.HZ);
