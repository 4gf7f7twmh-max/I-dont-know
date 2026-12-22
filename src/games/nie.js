(function (HZ) {
'use strict';

// Ich hab noch nie: Alle antworten verdeckt, dann wird getippt, wie viele es schon getan haben.
class Nie extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.rounds = [10, 20, 40][this.opts.len || 0];
    this.p.forEach(p => { p.did = 0; });
    this.say = {};
    if (this.opts.own) this.collect(2); else this.ask1();
  }
  ask1() {
    if (this.round >= this.rounds) { this.end(); return; }
    this.round++;
    const l = this.opts.level || 0;
    this.card = this.take(this.mild(HZ.content.nie, l), 'nie' + l);
    this.say = {};
    this.to('frage', { ask: this.all(), limit: 45000 });
    this.ev('karte', {});
  }
  play(i, a) {
    if (this.phase === 'eigene') { this.write(i, a); return; }
    if (this.phase !== 'frage') throw new Error('Moment noch.');
    if (this.in[i] !== undefined) throw new Error('Deine Antwort steht schon.');
    if (a.type === 'ja' || a.type === 'nein') { this.say[i] = a.type; return; }
    if (a.type !== 'tipp') return;
    const n = Math.floor(+a.x);
    if (!this.say[i]) throw new Error('Erst antworten, dann tippen.');
    if (!(n >= 0 && n <= this.ids.length)) return;
    this.put(i, n);
  }
  full() {
    if (this.phase === 'eigene' || this.phase === 'zeig') { this.ask1(); return; }
    const did = this.all().filter(i => this.say[i] === 'ja'), n = did.length, hit = [];
    for (const i of did) this.p[i].did++;
    for (const i of this.all()) {
      const t = this.in[i];
      if (t === undefined || t === null) continue;
      const g = t === n ? 2 : Math.abs(t - n) === 1 && this.all().length > 3 ? 1 : 0;
      if (g) { this.add(i, g); hit.push([i, g]); }
    }
    this.did = did; this.hit = hit; this.n = n; this.from = Object.keys(this.say).length;
    this.to('zeig', { limit: 16000 });
    this.ev('zeig', { n });
  }
  end() {
    const info = {}, r = this.ranking();
    for (const x of r) { const p = this.p[x.i]; info[this.ids[x.i]] = `${p.pts} ${this.unit(p.pts)}${this.opts.geheim ? '' : `, ${p.did} Mal „Hab ich schon“`}`; }
    super.end({ info });
  }
  see(i) {
    const zeig = this.phase === 'zeig', open = zeig && !this.opts.geheim;
    return { card: this.card || null, say: this.say[i] || '', tip: this.in[i] === undefined ? -1 : this.in[i], n: zeig ? this.n : -1, from: zeig ? this.from : 0, did: open ? this.did : [], hit: zeig ? this.hit : [], geheim: !!this.opts.geheim, wrote: i >= 0 ? this.p[i].wrote || 0 : 0, dids: this.opts.geheim ? null : this.p.map(p => p.did) };
  }
}
HZ.party({
  id: 'nie', name: 'Ich hab noch nie', cat: 'party', min: 2, max: 20, Engine: Nie, think: [1800, 4200],
  short: 'Alle geben zu, was sie schon getan haben. Und raten, wie viele es noch waren.',
  options: [
    { key: 'level', name: 'Zahm', def: 0, choices: [['Zahm', 'Geht auch mit Familie'], ['Frech', 'Für Leute, die sich kennen'], ['Wild', 'Für Leute, die sich gut kennen']] },
    { key: 'len', name: 'Runden', def: 0, choices: [['10 Runden', 'Rund zehn Minuten'], ['20 Runden', 'Rund zwanzig Minuten'], ['40 Runden', 'Für einen langen Abend']] },
    { key: 'geheim', name: 'Geheim', hint: 'Es wird nur gezeigt, wie viele es waren, aber nicht wer.', def: false },
    { key: 'own', name: 'Eigene Sätze', hint: 'Vor dem Start schreibt jeder zwei Sätze, die mit „Ich hab noch nie“ anfangen.', def: false },
  ],
  rules: [
    'Auf der Karte steht ein Satz, der mit „Ich hab noch nie“ anfängt.',
    'Jeder tippt verdeckt an: Noch nie oder Hab ich schon. Ehrlich sein.',
    'Danach rätst du, wie viele aus der Runde es schon getan haben.',
    'Dann wird aufgedeckt. Genau getroffen bringt 2 Punkte, um einen daneben 1 Punkt.',
    'Wer mag, erzählt die Geschichte dazu. Mit „Geheim“ bleibt offen, wer es war.',
    'Nach der letzten Karte gewinnt, wer die anderen am besten eingeschätzt hat.',
  ],
  soft: (v, a) => a.type !== 'tipp' && a.type !== 'eigene',
  guess: (v, a) => { if (a.type === 'ja' || a.type === 'nein') v.say = a.type; if (a.type === 'tipp') v.tip = a.x; },
  bot: (v) => {
    if (v.phase === 'eigene') return { type: 'eigene', x: HZ.pick(['einen Toaster angeschrien.', 'mit einer Kasse gestritten.', 'eine Fliege aus Mitleid freigelassen.', 'das Kleingedruckte gelesen.']) };
    if (v.phase !== 'frage') return null;
    if (!v.say) return { type: HZ.random() < 0.5 ? 'ja' : 'nein' };
    const n = v.seats.filter(s => !s.gone).length;
    return { type: 'tipp', x: Math.max(0, Math.min(n, Math.round(n * (0.25 + HZ.random() * 0.5)))) };
  },
});
})(globalThis.HZ);
