(function (HZ) {
'use strict';

// Reise nach Jerusalem: Solange die Musik spielt, laufen alle im Kreis. Stoppt sie, braucht jeder einen Hocker. Es fehlt immer einer.
class Stuhl extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.games = [1, 3][this.opts.len || 0];
    this.nr = 0;
    this.neu();
  }
  neu() {
    if (this.nr >= this.games) { this.end(); return; }
    this.nr++;
    this.round = 0;
    this.in1 = HZ.shuffle(this.all());
    this.champ = -1;
    this.musik();
  }
  alive() { return this.in1.filter(i => this.here(i)); }
  musik() {
    const l = this.in1 = this.alive(), n = l.length;
    if (n < 2) { this.sieg(l[0]); return; }
    this.round++;
    this.st = Array.from({ length: Math.max(1, n - (n > 13 ? 3 : n > 8 ? 2 : 1)) }, () => null);
    this.raus = [];
    // Sind nur noch Computer im Rennen, geht es flotter
    const flott = !l.some(i => !this.bot[i]);
    this.to('musik', { limit: Math.round(flott ? 1800 + HZ.random() * 1400 : 3200 + HZ.random() * 7200), hard: true, dark: true });
    this.ev('musik', { n, s: this.st.length });
  }
  canMore() { return !this.ask.length && this.phase === 'sieg'; }
  play(i, a) {
    if (a.type === 'stolper') { if (this.phase === 'musik' && this.in1.includes(i)) this.ev('stolper', { p: this.ids[i] }); return; }
    if (this.phase !== 'sitz' || a.type !== 'sitz') throw new Error('Moment noch.');
    if (!this.ask.includes(i) || this.in[i] !== undefined) throw new Error('Du sitzt schon.');
    const k = Math.floor(+a.x), ms = Math.max(0, Math.min(9999, Math.floor(+a.y) || 9999)), now = Date.now();
    if (!(k >= 0 && k < this.st.length)) return;
    const s = this.st[k];
    // Kommen zwei fast gleichzeitig, sitzt der Schnellere. So ist es egal, wessen Handy die bessere Verbindung hat
    if (s && !(ms + 30 < s.ms && now - s.at < 420)) { this.ev('besetzt', { p: this.ids[i], s: k }); return; }
    if (s) { delete this.in[s.i]; this.ev('schubs', { p: this.ids[i], to: this.ids[s.i], s: k }); } else this.ev('sitzt', { p: this.ids[i], s: k });
    this.st[k] = { i, ms, at: now };
    this.in[i] = 1;
    if (this.st.every(x => x)) this.full();
  }
  full() {
    if (this.phase === 'musik') { this.to('sitz', { ask: this.in1, limit: 6500, hard: true }); this.ev('halt', {}); return; }
    if (this.phase === 'sitz') {
      const l = this.alive();
      let out = l.filter(i => !this.st.some(s => s && s.i === i));
      // Hat keiner reagiert, zählt die Runde nicht
      if (out.length === l.length) out = [];
      for (const i of l) if (!out.includes(i)) this.add(i, 1);
      this.raus = out;
      this.in1 = l.filter(i => !out.includes(i));
      this.to('raus');
      this.wait = 2900;
      this.ev('raus', { p: out.map(i => this.ids[i]) });
      return;
    }
    if (this.phase === 'sieg') this.neu();
  }
  step() { if (this.phase === 'raus') this.musik(); }
  sieg(i) {
    this.champ = i === undefined ? -1 : i;
    if (i !== undefined) this.add(i, 2);
    this.to('sieg', { limit: 9000 });
    this.ev('sieg', { p: i === undefined ? '' : this.ids[i] });
  }
  skip(i) { if (this.phase === 'sitz') { this.in[i] = null; if (!this.open().length) this.full(); } }
  left(i) { this.in1 = this.in1.filter(k => k !== i); if (this.phase === 'musik' && this.alive().length < 2) this.sieg(this.alive()[0]); }
  see() { return { nr: this.nr, games: this.games, alive: this.in1, st: this.st.map(s => (s ? s.i : -1)), raus: this.raus, champ: this.champ, ms: this.st.map(s => (s ? s.ms : 0)) }; }
}
HZ.party({
  id: 'stuhl', name: 'Reise nach Jerusalem', cat: 'party', min: 2, max: 20, Engine: Stuhl, think: [820, 1500],
  short: 'Solange die Musik spielt, laufen alle. Dann fehlt ein Hocker.',
  options: [{ key: 'len', name: 'Durchgänge', def: 0, choices: [['Ein Durchgang', 'Zwei bis fünf Minuten'], ['Drei Durchgänge', 'Rund zehn Minuten']] }],
  rules: [
    'In der Mitte stehen Hocker, immer zu wenige für alle.',
    'Solange die Musik spielt, laufen alle im Kreis. Finger weg vom Bildschirm!',
    'Stoppt die Musik, tippst du so schnell du kannst auf einen freien Hocker.',
    'Ist er schon besetzt, such dir sofort den nächsten.',
    'Wer keinen Hocker bekommt, ist raus. Danach kommen Hocker weg und die Musik spielt weiter.',
    'Wer tippt, solange die Musik noch spielt, stolpert und muss kurz warten.',
    'Jede überstandene Runde bringt einen Punkt, der Sieg zwei extra.',
  ],
  soft: () => true,
  bot: (v) => {
    if (v.phase !== 'sitz' || !v.seats[v.me].ask || v.seats[v.me].done) return null;
    const free = v.st.map((s, k) => (s < 0 ? k : -1)).filter(k => k >= 0);
    return free.length ? { type: 'sitz', x: HZ.pick(free), y: 1200 } : null;
  },
});
})(globalThis.HZ);
