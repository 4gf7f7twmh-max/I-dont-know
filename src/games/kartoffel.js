(function (HZ) {
'use strict';

// Heiße Kartoffel: Ein Wort zur Kategorie sagen und schnell weitergeben. Wer sie beim Knall hält, bekommt einen Strich.
class Kartoffel extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.rounds = [5, 10, 20][this.opts.len || 0];
    this.p.forEach(p => { p.bum = 0; });
    this.holder = HZ.rnd(ids.length);
    this.neu();
  }
  neu() {
    if (this.round >= this.rounds) { this.end(); return; }
    this.round++;
    if (!this.here(this.holder)) this.holder = HZ.pick(this.all());
    const c = this.draw(HZ.content.kartoffel, 'kart');
    this.cat = c.k;
    this.words = [];
    this.no = {};
    this.from = -1;
    this.to('los');
    this.wait = 3600;
    this.ev('karte', { p: this.ids[this.holder] });
  }
  step() {
    if (this.phase === 'los') {
      const n = this.all().length, base = [16000, 24000, 38000][this.opts.zunder === undefined ? 1 : this.opts.zunder];
      this.to('heiss', { ask: [this.holder], limit: Math.round(base * (0.55 + HZ.random() * 0.95) + n * 900), hard: true, dark: true });
      this.ev('heiss', { p: this.ids[this.holder] });
    } else if (this.phase === 'bumm') this.neu();
  }
  give(i, w) {
    const to = this.opts.quer ? HZ.pick(this.all().filter(k => k !== i && (this.all().length < 3 || k !== this.from))) : this.next(i, k => this.here(k));
    if (w !== null) this.words.push({ i, w });
    if (this.words.length > 60) this.words.shift();
    this.from = i;
    this.holder = to;
    this.no = {};
    this.ask = [to];
    this.in = {};
    this.ev('pass', { p: this.ids[i], to: this.ids[to], w: w || '' });
  }
  play(i, a) {
    if (this.phase !== 'heiss') throw new Error('Moment noch.');
    if (a.type === 'nein') {
      // Einspruch: Hält die Hälfte das letzte Wort für Quatsch, fliegt die Kartoffel zurück
      const l = this.words[this.words.length - 1];
      if (!l || l.i === i || l.bad || this.from < 0) throw new Error('Da gibt es gerade nichts zu meckern.');
      this.no[i] = 1;
      const need = Math.max(1, Math.ceil((this.people().filter(k => k !== l.i).length) / 2));
      if (Object.keys(this.no).length < need) { this.ev('nein', { p: this.ids[i], n: Object.keys(this.no).length, need }); return; }
      if (!this.here(l.i)) return;
      l.bad = true;
      this.from = -1; this.no = {};
      const was = this.holder;
      this.holder = l.i; this.ask = [l.i]; this.in = {};
      this.ev('back', { p: this.ids[was], to: this.ids[l.i], w: l.w });
      return;
    }
    if (i !== this.holder) throw new Error('Du hast die Kartoffel gerade nicht.');
    if (a.type !== 'wort') return;
    if (!this.opts.tippen) { this.give(i, ''); return; }
    const w = HZ.cleanText(a.x, 40);
    if (w.length < 2) throw new Error('Erst ein Wort eintippen.');
    if (this.words.some(x => !x.bad && HZ.fold(x.w) === HZ.fold(w))) throw new Error(`„${w}“ gab es schon.`);
    this.give(i, w);
  }
  // Wer gerade weg ist, gibt die Kartoffel weiter, statt für alle zu platzen
  skip(i) { if (this.phase === 'heiss' && i === this.holder && this.all().length > 1) this.give(i, null); }
  left(i) { if (this.phase === 'heiss' && i === this.holder && this.all().length > 1) { this.holder = this.next(i, k => this.here(k)); this.ask = [this.holder]; this.in = {}; this.ev('pass', { p: this.ids[i], to: this.ids[this.holder], w: '' }); } }
  full() {
    if (this.phase !== 'heiss') return;
    const i = this.holder;
    this.p[i].bum++;
    this.p[i].pts--;
    this.to('bumm');
    this.boom = i;
    this.wait = 3800;
    this.ev('bumm', { p: this.ids[i] });
  }
  end() {
    const info = {};
    for (const x of this.ranking()) { const n = this.p[x.i].bum; info[this.ids[x.i]] = n ? `${n} Mal erwischt` : 'Kein einziges Mal erwischt'; }
    super.end({ info });
  }
  see() { return { cat: this.cat, holder: this.holder, words: this.words.slice(-4), nw: this.words.length, from: this.from, tippen: !!this.opts.tippen, no: Object.keys(this.no).length, boom: this.phase === 'bumm' ? this.boom : -1, bums: this.p.map(p => p.bum) }; }
}
HZ.party({
  id: 'kartoffel', name: 'Heiße Kartoffel', cat: 'party', min: 2, max: 20, Engine: Kartoffel, think: [1500, 3400],
  short: 'Ein Wort nennen, Kartoffel weiterwerfen. Bei wem sie platzt, der hat Pech.',
  options: [
    { key: 'len', name: 'Runden', def: 0, choices: [['5 Runden', 'Rund fünf Minuten'], ['10 Runden', 'Rund zehn Minuten'], ['20 Runden', 'Rund zwanzig Minuten']] },
    { key: 'zunder', name: 'Zündschnur', def: 1, choices: [['Kurze Schnur', 'Platzt oft schon nach zehn Sekunden'], ['Normale Schnur', 'Platzt meist nach einer halben Minute'], ['Lange Schnur', 'Gut für große Runden']] },
    { key: 'tippen', name: 'Wörter tippen', hint: 'Für Runden, die nicht im selben Raum sitzen. Doppelte Wörter erkennt das Spiel.', def: false },
    { key: 'quer', name: 'Kreuz und quer', hint: 'Die Kartoffel fliegt zu irgendwem, nicht der Reihe nach.', def: false },
  ],
  rules: [
    'Auf der Karte steht eine Kategorie, zum Beispiel Käsesorten.',
    'Wer die Kartoffel hat, nennt laut etwas Passendes und tippt auf Weiter. Sie fliegt zum Nächsten.',
    'Nichts doppelt sagen. Mit „Wörter tippen“ schreibt ihr die Wörter und das Spiel merkt sich alles.',
    'Niemand weiß, wann die Kartoffel platzt. Je heißer sie glüht, desto länger ist sie schon unterwegs.',
    'Bei wem sie platzt, der bekommt einen Strich. Danach kommt eine neue Kategorie.',
    'Findet die Hälfte ein Wort unpassend, tippt sie auf „Gilt nicht“. Dann fliegt die Kartoffel zurück.',
    'Am Ende gewinnt, wer die wenigsten Striche hat.',
  ],
  bot: (v, g) => {
    if (v.phase !== 'heiss' || v.holder !== v.me) return null;
    if (!v.tippen) return { type: 'wort' };
    const c = HZ.content.kartoffel.find(x => x.k === v.cat), used = g ? g.words.map(x => HZ.fold(x.w)) : v.words.map(x => HZ.fold(x.w)), free = c ? c.w.filter(w => !used.includes(HZ.fold(w))) : [];
    return free.length && HZ.random() < 0.93 ? { type: 'wort', x: HZ.pick(free) } : { later: 2600 };
  },
});
})(globalThis.HZ);
