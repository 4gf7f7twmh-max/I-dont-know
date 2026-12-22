(function (HZ) {
'use strict';

// Tauziehen: zwei Mannschaften, ein Seil. Alle ziehen im selben Takt, wie stark, entscheidet das Timing jedes Einzelnen.
const ZIEL = 5, MAXZUG = 12, VOR = 350;
const dauer = (n) => Math.max(1300, 2300 - n * 95);
class Tau extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.rounds = [3, 5, 7][this.opts.len || 0];
    this.p.forEach(p => { p.sum = 0; p.n = 0; p.rs = 0; });
    this.next1();
  }
  next1() {
    if (this.round >= this.rounds) { this.end(); return; }
    this.round++;
    this.team = {};
    HZ.shuffle(this.all()).forEach((i, k) => { this.team[i] = k % 2; this.p[i].rs = 0; });
    this.x = 0; this.zug = 0; this.kraft = {}; this.mit = [0, 0]; this.sieg = -1; this.best = -1; this.zone = [0.6, 0.1];
    this.to('auf', { limit: 4600 });
    this.ev('auf', {});
  }
  los() {
    this.zug++;
    this.zone = [Math.round((0.42 + HZ.random() * 0.42) * 100) / 100, Math.max(0.045, 0.085 - this.zug * 0.004)];
    this.to('zieh', { ask: this.all(), limit: VOR + dauer(this.zug) + 750, hard: true });
    this.ev('zieh', { n: this.zug });
  }
  play(i, a) {
    if (this.phase !== 'zieh') throw new Error('Noch nicht ziehen!');
    if (a.type === 'zieh') this.put(i, Math.max(0, Math.min(100, Math.round(+a.x) || 0)));
  }
  full() {
    if (this.phase === 'auf') { this.los(); return; }
    if (this.phase === 'sieg') { this.next1(); return; }
    if (this.phase === 'ruck') { if (Math.abs(this.x) >= ZIEL || this.zug >= MAXZUG) this.aus(); else this.los(); return; }
    const s = [0, 0], n = [0, 0];
    this.kraft = {};
    for (const i of this.all()) {
      const t = this.team[i], k = this.in[i] || 0, p = this.p[i];
      if (t === undefined) continue;
      s[t] += k; n[t]++; this.kraft[i] = k; p.sum += k; p.n++; p.rs += k;
    }
    this.mit = s.map((v, k) => (n[k] ? Math.round(v / n[k]) : 0));
    // Es zählt der Schnitt der Mannschaft, damit ungleiche Größe nichts ausmacht. Jeder Zug wiegt mehr als der davor
    // und in großen Runden, wo sich die Schnitte angleichen, zieht jeder Unterschied stärker
    const gr = Math.sqrt(Math.max(1, (n[0] + n[1]) / 3));
    this.x = Math.max(-ZIEL, Math.min(ZIEL, this.x + (this.mit[1] - this.mit[0]) / 100 * (5.4 + this.zug * 0.9) * gr));
    this.to('ruck', { limit: 1500, hard: true });
    this.ev('ruck', { m: this.mit });
  }
  aus() {
    this.sieg = this.x > 0.02 ? 1 : this.x < -0.02 ? 0 : -1;
    const l = this.all().filter(i => this.team[i] !== undefined);
    for (const i of l) if (this.team[i] === this.sieg) this.add(i, 3);
    this.best = l.slice().sort((a, b) => this.p[b].rs - this.p[a].rs)[0];
    if (this.best === undefined || !this.p[this.best].rs) this.best = -1; else this.add(this.best, 1);
    this.schnitt = this.best < 0 ? 0 : Math.round(this.p[this.best].rs / Math.max(1, this.zug));
    this.to('sieg', { limit: 9000 });
    this.ev('sieg', { t: this.sieg });
  }
  end() {
    const info = {};
    for (const x of this.ranking()) { const p = this.p[x.i]; info[this.ids[x.i]] = `${p.pts} ${this.unit(p.pts)}, im Schnitt ${p.n ? Math.round(p.sum / p.n) : 0} % Kraft`; }
    super.end({ info });
  }
  see(i) {
    return {
      team: this.p.map((_, k) => (this.team[k] === undefined ? -1 : this.team[k])), x: Math.round(this.x * 100) / 100, ziel: ZIEL, zug: this.zug, zone: this.zone, dauer: dauer(this.zug), vor: VOR,
      my: i >= 0 && this.phase === 'zieh' && this.in[i] !== undefined ? this.in[i] : null, kraft: this.phase === 'ruck' ? this.kraft : null, mit: this.mit, sieg: this.sieg, best: this.best, schnitt: this.schnitt || 0,
    };
  }
}
HZ.party({
  id: 'tau', name: 'Tauziehen', cat: 'party', min: 2, max: 20, Engine: Tau, think: [900, 1700],
  short: 'Zwei Mannschaften, ein Seil. Wer im richtigen Moment zieht, gewinnt.',
  options: [{ key: 'len', name: 'Länge', def: 0, choices: [['3 Runden', 'Jede Runde neue Mannschaften'], ['5 Runden', 'Für ausgeruhte Arme'], ['7 Runden', 'Morgen habt ihr Muskelkater']] }],
  rules: [
    'Die App teilt euch in zwei Mannschaften auf: Rot zieht nach links, Blau nach rechts.',
    'Alle ziehen gleichzeitig. Ein Strich läuft über den Balken. Tippst du, wenn er im hellen Feld ist, ziehst du mit voller Kraft.',
    'Je weiter daneben, desto schwächer ziehst du. Tippst du gar nicht, zählt null.',
    'Verglichen wird der Schnitt beider Mannschaften. Es macht also nichts, wenn auf einer Seite einer mehr steht.',
    'Mit jedem Zug läuft der Strich schneller und das Feld wird kleiner.',
    'Wer das Seil über die eigene Linie zieht, gewinnt die Runde. Nach zwölf Zügen gewinnt, wer weiter vorn ist.',
    'Jeder in der Siegermannschaft bekommt 3 Punkte, der stärkste Zieher der Runde 1 dazu. Danach werden die Mannschaften neu gemischt.',
  ],
  bot: (v) => (v.phase === 'zieh' && v.me >= 0 ? { type: 'zieh', x: Math.round(HZ.random() < 0.12 ? HZ.random() * 40 : 48 + HZ.random() * 50) } : null),
});
})(globalThis.HZ);
