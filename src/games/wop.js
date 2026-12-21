(function (HZ) {
'use strict';

// Wahrheit oder Pflicht: Die Flasche sucht jemanden aus, der wählt, die Runde stimmt ab.
class WoP extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.rounds = [8, 15, 30][this.opts.len || 0];
    this.p.forEach(p => { p.n = 0; p.swap = 2; p.no = 0; });
    this.cur = -1;
    this.spinner = HZ.rnd(ids.length);
    this.own = { w: [], p: [] };
    if (this.opts.own) this.to('eigene', { ask: this.all(), limit: 90000 }); else this.bottle();
  }
  pool(k) {
    const c = HZ.content.wop[k], l = this.opts.level || 0;
    return l === 0 ? c[0] : l === 1 ? c[0].slice(0, 24).concat(c[1]) : c[1].concat(c[2]);
  }
  bottle() {
    if (this.round >= this.rounds) { this.end(); return; }
    if (!this.here(this.spinner)) this.spinner = HZ.pick(this.all());
    this.task = null;
    this.to('flasche', { ask: [this.spinner], limit: 14000 });
  }
  spin(power) {
    // Wer selten dran war, wird eher getroffen, und nie zweimal hintereinander
    const all = this.all().filter(i => i !== this.cur || this.all().length === 1), low = Math.min(...all.map(i => this.p[i].n)), bag = [];
    for (const i of all) for (let k = 0; k < Math.max(1, 4 - 2 * (this.p[i].n - low)); k++) bag.push(i);
    const to = HZ.pick(bag);
    this.round++;
    this.cur = to;
    this.p[to].n++;
    this.to('dreh');
    this.ev('spin', { p: this.ids[this.spinner], to: this.ids[to], n: 3 + Math.round(Math.max(0, Math.min(1, power || 0.5)) * 4) });
    this.wait = 5000;
  }
  give() {
    const w = this.kind, own = this.own[w].filter(o => o.by !== this.cur && !o.used), pool = this.pool(w);
    let t = null, by = -1;
    if (own.length && HZ.random() < 0.6) { const o = HZ.pick(own); o.used = true; t = o.t; by = o.by; } else t = this.draw(pool, w + (this.opts.level || 0));
    const [text, sec] = t.split('|'), others = this.all().filter(i => i !== this.cur), x = others.length ? HZ.pick(others) : this.cur;
    this.task = { t: text.replace(/\{x\}/g, `@${x}`), sec: +sec || 0, by };
    this.said = '';
    this.run = 0;
    if (this.bot[this.cur]) this.said = HZ.pick(HZ.content.wop[w === 'w' ? 'sag' : 'tut']).replace(/\{x\}/g, `@${x}`);
  }
  step() {
    if (this.phase === 'dreh') this.to('wahl', { ask: [this.cur], limit: 30000 });
    else if (this.phase === 'fazit') { this.spinner = this.cur; this.bottle(); }
  }
  play(i, a) {
    if (this.phase === 'eigene') {
      if (a.type !== 'eigene') return;
      const t = HZ.cleanText(a.x, 120), n = (this.p[i].wrote = (this.p[i].wrote || 0));
      if (!t) throw new Error('Schreib etwas hinein.');
      this.own[n ? 'p' : 'w'].push({ t, by: i });
      this.p[i].wrote++;
      if (n) this.put(i, 1); else this.ev('schrieb', { p: this.ids[i] });
      return;
    }
    if (this.phase === 'flasche') { if (a.type !== 'spin' || i !== this.spinner) throw new Error(`Die Flasche dreht jemand anderes.`); this.spin(+a.x); return; }
    if (this.phase === 'wahl') { if (i !== this.cur) throw new Error('Du bist nicht gemeint.'); if (a.type !== 'w' && a.type !== 'p') return; this.put(i, a.type); return; }
    if (this.phase !== 'aufgabe') throw new Error('Moment noch.');
    if (i === this.cur) {
      if (a.type === 'swap') { if (!this.p[i].swap) throw new Error('Deine Tauschkarten sind alle.'); this.p[i].swap--; this.give(); this.to('aufgabe', { ask: this.all().filter(k => k !== this.cur), limit: 150000 }); this.ev('swap', { p: this.ids[i] }); } else if (a.type === 'no') this.close(false);
      else if (a.type === 'say') { this.said = HZ.cleanText(a.x, 140); this.ev('said', { p: this.ids[i] }); } else if (a.type === 'los' && this.task.sec) { this.run++; this.ev('los', { p: this.ids[i], s: this.task.sec }); }
      return;
    }
    if (a.type === 'ja' || a.type === 'nein') this.put(i, a.type);
  }
  full() {
    if (this.phase === 'eigene') this.bottle();
    else if (this.phase === 'flasche') this.spin(HZ.random());
    else if (this.phase === 'wahl') { this.kind = this.in[this.cur] || HZ.pick(['w', 'p']); this.give(); this.to('aufgabe', { ask: this.all().filter(k => k !== this.cur), limit: 150000 }); this.ev('wahl', { p: this.ids[this.cur], w: this.kind }); } else if (this.phase === 'aufgabe') { const v = Object.values(this.in); this.close(v.filter(x => x === 'nein').length <= v.filter(x => x === 'ja').length); }
  }
  close(ok) {
    const n = ok ? (this.kind === 'w' ? 1 : 2) : 0;
    if (ok) this.add(this.cur, n); else this.p[this.cur].no++;
    this.ok = ok;
    const task = this.task;
    this.to('fazit');
    this.task = task;
    this.ev('fazit', { p: this.ids[this.cur], ok, n });
    this.wait = 2900;
  }
  left(i) { if (i === this.cur && (this.phase === 'wahl' || this.phase === 'aufgabe')) this.bottle(); }
  end() {
    const r = this.ranking(), info = {};
    for (const x of r) { const p = this.p[x.i]; info[this.ids[x.i]] = `${p.pts} ${p.pts === 1 ? 'Punkt' : 'Punkte'}${p.no ? `, ${p.no} Mal gekniffen` : ''}`; }
    super.end({ info });
  }
  see(i) {
    const nm = (t) => t;
    return { cur: this.cur, spinner: this.spinner, kind: this.kind || '', task: this.task ? { t: nm(this.task.t), sec: this.task.sec, by: this.task.by } : null, said: this.said || '', ok: !!this.ok, swap: i >= 0 ? this.p[i].swap : 0, wrote: i >= 0 ? this.p[i].wrote || 0 : 0, yes: Object.values(this.in).filter(x => x === 'ja').length, no: Object.values(this.in).filter(x => x === 'nein').length, nos: this.p.map(p => p.no) };
  }
}

HZ.party({
  id: 'wop', name: 'Wahrheit oder Pflicht', cat: 'party', min: 2, max: 20, Engine: WoP, people: true,
  short: 'Die Flasche dreht sich. Wer getroffen wird, packt aus oder macht sich zum Affen.',
  options: [
    { key: 'level', name: 'Zahm', def: 0, choices: [['Zahm', 'Geht auch mit Familie'], ['Frech', 'Für Leute, die sich kennen'], ['Wild', 'Für Leute, die sich gut kennen']] },
    { key: 'len', name: 'Runden', def: 0, choices: [['8 Runden', 'Rund eine Viertelstunde'], ['15 Runden', 'Für einen halben Abend'], ['30 Runden', 'Für den ganzen Abend']] },
    { key: 'own', name: 'Eigene Karten', hint: 'Vor dem Start schreibt jeder eine Frage und eine Aufgabe. Die landen mit im Stapel.', def: false },
  ],
  rules: [
    'Einer dreht die Flasche. Auf wen sie zeigt, der ist dran.',
    'Wer dran ist, wählt: Wahrheit heißt eine Frage ehrlich beantworten, Pflicht heißt eine Aufgabe erledigen.',
    'Sitzt ihr nicht im selben Raum, tippst du deine Antwort einfach ein. Alle sehen sie.',
    'Steht eine Zeit dabei, startest du die Stoppuhr selbst. Sie läuft auf allen Handys mit.',
    'Die anderen stimmen ab, ob es gilt. Eine Wahrheit bringt 1 Punkt, eine Pflicht 2 Punkte.',
    'Zweimal darfst du die Karte tauschen. Und du darfst immer kneifen, das kostet nur die Punkte.',
    'Danach drehst du die Flasche. Nach der letzten Runde gewinnt, wer die meisten Punkte hat.',
  ],
  bot: (v) => {
    if (v.phase === 'flasche') return { type: 'spin', x: HZ.random() };
    if (v.phase === 'wahl') return { type: HZ.pick(['w', 'p']) };
    if (v.phase === 'aufgabe') return { type: HZ.random() < 0.85 ? 'ja' : 'nein' };
    if (v.phase === 'eigene') return { type: 'eigene', x: v.wrote ? 'Mach ein Geräusch, das nach Montag klingt.' : 'Wann hast du zuletzt mit einer Pflanze geredet?' };
    return null;
  },
});
})(globalThis.HZ);
