(function (HZ) {
'use strict';

// Falscher Fuffziger: Alle kennen das Wort, nur einer nicht. Wer blufft?
class Fuffziger extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.rounds = [3, 6, 10][this.opts.len || 0];
    this.p.forEach(p => { p.fuf = 0; p.weg = 0; });
    this.start = HZ.rnd(ids.length);
    this.neu();
  }
  neu() {
    if (this.round >= this.rounds) { this.end(); return; }
    this.round++;
    const w = this.draw(HZ.content.woerter, 'wort'), all = this.all(), low = Math.min(...all.map(i => this.p[i].fuf)), bag = all.filter(i => this.p[i].fuf <= low + 1);
    this.word = w.w; this.kat = w.k; this.near = w.a;
    this.fake = HZ.pick(bag);
    this.p[this.fake].fuf++;
    this.said = [];
    this.lap = 1;
    this.laps = all.length <= 6 ? 2 : 1;
    this.res = null;
    this.to('wort', { ask: all, limit: 24000 });
    this.ev('wort', {});
  }
  // Der Falsche fängt nie an, sonst hätte er gar keine Chance
  talk(first) {
    if (first) { do this.start = this.next(this.start, i => this.here(i)); while (this.start === this.fake && this.all().length > 1); this.at = this.start; } else {
      const n = this.next(this.at, i => this.here(i));
      const wrap = this.said.filter(s => s.lap === this.lap).length >= this.all().length;
      if (wrap) { this.lap++; if (this.lap > this.laps) { this.to('wahl', { ask: this.all(), limit: 75000 }); this.ev('wahl', {}); return; } }
      this.at = n;
    }
    this.to('hinweis', { ask: [this.at], limit: 45000 });
    this.ev('dran', { p: this.ids[this.at] });
  }
  play(i, a) {
    if (this.phase === 'wort') { if (a.type === 'ok') this.put(i, 1); return; }
    if (this.phase === 'hinweis') {
      if (i !== this.at) throw new Error(`Gerade ist jemand anderes dran.`);
      if (a.type === 'laut') { this.hint(i, ''); return; }
      if (a.type !== 'tipp') return;
      const t = HZ.cleanText(a.x, 30);
      if (!t) throw new Error('Tipp ein Wort ein oder sag es laut.');
      if (i !== this.fake && HZ.alike(t, this.word)) throw new Error('Das Wort selbst darfst du nicht verraten.');
      this.hint(i, t);
      return;
    }
    if (this.phase === 'wahl') {
      if (a.type !== 'vote') return;
      const k = this.idx(a.x);
      if (k < 0 || !this.here(k)) return;
      if (k === i) throw new Error('Dich selbst kannst du nicht wählen.');
      this.put(i, k);
      return;
    }
    if (this.phase === 'raten') {
      if (i !== this.fake) throw new Error('Jetzt rät der Falsche Fuffziger.');
      if (a.type !== 'raten') return;
      const t = HZ.cleanText(a.x, 30);
      if (!t) throw new Error('Rate ein Wort.');
      this.guess = t;
      this.put(i, HZ.alike(t, this.word) ? 1 : 0);
    }
  }
  hint(i, t) { this.said.push({ i, t, lap: this.lap }); this.ev('sagt', { p: this.ids[i], t }); this.talk(); }
  full() {
    if (this.phase === 'wort') this.talk(true);
    else if (this.phase === 'hinweis') { this.said.push({ i: this.at, t: '', lap: this.lap, no: true }); this.talk(); } else if (this.phase === 'wahl') this.count();
    else if (this.phase === 'raten') this.close(true, this.in[this.fake] === 1);
    else if (this.phase === 'fazit') this.neu();
  }
  count() {
    const by = this.p.map(() => []);
    for (const i of this.all()) if (Number.isInteger(this.in[i])) by[this.in[i]].push(i);
    const most = Math.max(...by.map(b => b.length)), top = by.map((b, k) => (b.length === most && most ? k : -1)).filter(k => k >= 0);
    this.by = by;
    this.guess = '';
    const caught = top.length === 1 && top[0] === this.fake;
    this.susp = top.length === 1 ? top[0] : -1;
    if (caught && !this.opts.nah) { this.to('raten', { ask: [this.fake], limit: 30000 }); this.ev('ertappt', { p: this.ids[this.fake] }); } else this.close(caught, false);
  }
  // Erwischt: alle anderen je 1, wer richtig lag 1 dazu. Nicht erwischt: 3 für den Falschen.
  close(caught, knew) {
    const gain = {}, f = this.fake;
    if (!caught) { gain[f] = 3; this.p[f].weg++; } else if (knew) gain[f] = 2;
    for (const i of this.all()) if (i !== f) { const n = (caught && !knew ? 1 : 0) + (this.by[f].includes(i) ? 1 : 0); if (n) gain[i] = n; }
    for (const i in gain) this.add(+i, gain[i]);
    this.res = { caught, knew, gain, guess: this.guess };
    this.to('fazit', { limit: 20000 });
    this.ev('fazit', { p: this.ids[f], caught, knew });
  }
  left(i) {
    if (this.phase === 'fazit') return;
    if (i === this.fake) { this.ev('weg', { p: this.ids[i] }); this.round--; this.neu(); } else if (this.phase === 'hinweis' && i === this.at) this.talk();
  }
  end() {
    const info = {};
    for (const x of this.ranking()) { const p = this.p[x.i]; info[this.ids[x.i]] = `${p.pts} ${this.unit(p.pts)}${p.weg ? `, ${p.weg} Mal davongekommen` : ''}`; }
    super.end({ info });
  }
  see(i) {
    const z = this.phase === 'fazit', f = i === this.fake, near = !!this.opts.nah;
    return {
      kat: this.kat, word: z ? this.word : i < 0 ? '' : f ? (near ? this.near : '') : this.word, fake: z || (f && !near) || (this.phase === 'raten') ? this.fake : -1, near: z && near ? this.near : '', nah: near,
      said: this.said, at: this.phase === 'hinweis' ? this.at : -1, lap: this.lap, laps: this.laps, my: this.phase === 'wahl' && Number.isInteger(this.in[i]) ? this.in[i] : -1, by: z ? this.by : null, res: z ? this.res : null,
    };
  }
}
HZ.party({
  id: 'fuffziger', name: 'Falscher Fuffziger', cat: 'party', min: 3, max: 16, Engine: Fuffziger, think: [2200, 4200],
  short: 'Alle kennen das geheime Wort. Nur einer tut so. Findet ihn.',
  options: [
    { key: 'len', name: 'Wörter', def: 0, choices: [['3 Wörter', 'Rund zehn Minuten'], ['6 Wörter', 'Rund zwanzig Minuten'], ['10 Wörter', 'Für einen langen Abend']] },
    { key: 'nah', name: 'Ähnliches Wort', hint: 'Der Falsche Fuffziger bekommt ein ähnliches Wort und weiß selbst nicht, dass er es ist.', def: false },
  ],
  rules: [
    'Alle bekommen dasselbe geheime Wort. Nur einer nicht, das ist der Falsche Fuffziger. Er kennt nur das Thema.',
    'Reihum gibt jeder einen Hinweis, am besten ein einziges Wort. Laut sagen oder eintippen, beides geht.',
    'Sei nicht zu deutlich, sonst errät der Fuffziger das Wort. Sei nicht zu vage, sonst verdächtigt man dich.',
    'Dann diskutiert ihr und jeder wählt heimlich, wen er für falsch hält.',
    'Bekommt der Fuffziger allein die meisten Stimmen, ist er ertappt. Er darf aber noch das Wort raten.',
    'Ertappt und falsch geraten: alle anderen bekommen 1 Punkt. Wer richtig gewählt hat, bekommt immer 1 Punkt dazu.',
    'Rät er das Wort, bekommt er 2 Punkte. Kommt er davon, sind es 3.',
  ],
  guess: (v, a) => { if (a.type === 'vote') v.my = v.seats.findIndex(s => s.id === a.x); },
  bot: (v, g) => {
    const W = HZ.content.woerter;
    if (v.phase === 'wort') return { type: 'ok' };
    if (v.phase === 'hinweis' && v.at === v.me) {
      const known = v.word ? W.filter(w => w.w === v.word || w.a === v.word) : W.filter(w => w.k === v.kat), said = v.said.map(s => HZ.fold(s.t));
      const bag = [].concat(...known.map(w => w.h)).filter(h => !said.includes(HZ.fold(h)) && !(v.word && HZ.alike(h, v.word)));
      return bag.length ? { type: 'tipp', x: HZ.pick(bag) } : { type: 'laut' };
    }
    if (v.phase === 'wahl') { const l = v.seats.map((s, i) => i).filter(i => i !== v.me && !v.seats[i].gone), k = g && g.fake !== v.me && HZ.random() < 0.3 ? g.fake : HZ.pick(l); return { type: 'vote', x: v.seats[k].id }; }
    if (v.phase === 'raten') { const said = v.said.map(s => HZ.fold(s.t)), best = W.filter(w => w.k === v.kat).map(w => [w.h.filter(h => said.includes(HZ.fold(h))).length + HZ.random() * 0.8, w.w]).sort((a, b) => b[0] - a[0]); return { type: 'raten', x: best.length ? best[0][1] : 'Keine Ahnung' }; }
    return null;
  },
});
})(globalThis.HZ);
