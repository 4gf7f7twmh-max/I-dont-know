(function (HZ) {
'use strict';

// Kritzelei: Einer zeichnet, die anderen raten. Die Striche laufen als kleine Stücke an allen Zügen vorbei (Room.handle 'ink').
const Ink = HZ.Ink, SEK = 80;
class Malen extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.rounds = [1, 2, 3][this.opts.len || 0] * ids.length;
    this.cur = HZ.rnd(ids.length);
    this.p.forEach(p => { p.hit = 0; p.art = 0; });
    this.strokes = [];
    this.inkN = 0;
    this.next1();
  }
  next1() {
    if (this.round >= this.rounds) { this.end(); return; }
    this.round++;
    this.cur = this.next(this.cur, i => this.here(i));
    this.strokes = []; this.inkN = 0; this.word = ''; this.got = []; this.dood = null; this.tips = []; this.gain = null;
    if (this.bot[this.cur]) { const d = this.draw(HZ.content.kritzel, 'kri'); this.three = [{ w: d.w, l: 0 }]; this.dood = { k: HZ.content.kritzel.indexOf(d), s: 1 + HZ.rnd(1e6) }; } else this.three = HZ.content.malen.map((p, l) => ({ w: this.draw(p, 'mal' + l), l }));
    this.to('wahl', { ask: [this.cur], limit: 18000 });
    this.ev('dran', { p: this.ids[this.cur] });
  }
  begin(k) {
    const t = this.three[k];
    this.word = t.w; this.lvl = t.l;
    // Nach und nach verrät die App ein, zwei Buchstaben
    const pos = HZ.shuffle(t.w.split('').map((c, i) => (/[\s-]/.test(c) ? -1 : i)).filter(i => i > 0));
    this.tips = (t.w.length < 5 ? [0.6] : [0.45, 0.72]).map((f, i) => [f, pos[i], t.w[pos[i]]]).filter(x => x[1] !== undefined);
    this.p.forEach(p => { p.t = 0; });
    this.to('malen', { ask: this.all().filter(i => i !== this.cur), limit: SEK * 1000, hard: true });
    this.ev('los', { p: this.ids[this.cur] });
  }
  play(i, a) {
    if (this.phase === 'wahl') { if (a.type === 'wort' && i === this.cur && this.three[+a.x]) this.begin(+a.x); return; }
    if (this.phase !== 'malen') throw new Error('Moment noch.');
    if (i === this.cur) { if (a.type === 'passen') { this.gave = true; this.full(); } return; }
    if (a.type !== 'rate') return;
    if (this.in[i] !== undefined) throw new Error('Du hast es schon erraten.');
    const t = HZ.cleanText(a.x, 40), f = HZ.fold(t).replace(/ /g, ''), w = HZ.fold(this.word).replace(/ /g, '');
    if (!f) return;
    if (HZ.alike(t, this.word)) {
      this.got.push(i);
      this.ev('hat', { p: this.ids[i], n: this.got.length });
      this.put(i, this.got.length);
      // Fehlen nur noch Computer, muss niemand auf sie warten
      if (this.phase === 'malen' && !this.bot[i] && !this.open().some(k => !this.bot[k])) this.full();
    } else if (f.length > 3 && HZ.dist(f, w) <= (w.length > 7 ? 2 : 1)) this.ev('nah', { p: this.ids[i] });
    else this.ev('rate', { p: this.ids[i], t });
  }
  // Ein Stück Strich vom Zeichner. Zurück kommt, was die anderen sehen sollen
  ink(i, m) {
    if (this.over || this.phase !== 'malen' || i !== this.cur || m.r !== this.round) return null;
    const l = this.strokes, o = {};
    if (m.u) { while (l.length && Ink.cont(l[l.length - 1])) l.pop(); l.pop(); o.u = 1; } else if (m.x) { l.length = 0; o.x = 1; } else if (Ink.ok(m.d) && l.length < 1500 && l.reduce((n, t) => n + t.length, 0) < 30000) { l.push(m.d); o.d = m.d; } else return null;
    this.inkN++;
    return o;
  }
  full() {
    if (this.phase === 'wahl') { this.begin(HZ.rnd(this.three.length)); return; }
    if (this.phase === 'zeig') { this.next1(); return; }
    const g = {};
    if (this.phase === 'malen') {
      this.got.forEach((i, k) => { g[i] = Math.max(2, 5 - k); this.p[i].hit++; });
      if (this.got.length) { g[this.cur] = this.got.length + this.lvl; this.p[this.cur].art++; }
      for (const i in g) this.p[i].pts += g[i];
    }
    this.gain = g;
    this.to('zeig', { limit: 13000 });
    this.ev('zeig', { w: this.word, n: this.got.length, gave: !!this.gave });
    this.gave = false;
  }
  left(i) { if (i === this.cur && (this.phase === 'wahl' || this.phase === 'malen')) this.next1(); }
  end() {
    const info = {};
    for (const x of this.ranking()) { const p = this.p[x.i]; info[this.ids[x.i]] = `${p.pts} ${this.unit(p.pts)}, ${p.hit} Mal erraten`; }
    super.end({ info });
  }
  see(i, full) {
    const z = this.phase === 'zeig', me = i === this.cur, knows = me || z || (i >= 0 && !!this.in[i]);
    return {
      cur: this.cur, lvl: this.lvl || 0, word: knows ? this.word : '', mask: this.phase === 'malen' ? this.word.replace(/[^\s-]/g, '_') : '', tips: knows ? [] : this.tips,
      three: this.phase === 'wahl' && me ? this.three : null, got: this.got, dood: this.phase === 'wahl' ? null : this.dood, inkN: this.inkN, ink: full ? this.strokes : undefined, gain: z ? this.gain : null,
    };
  }
}
HZ.party({
  id: 'malen', name: 'Kritzelei', cat: 'grips', min: 2, max: 20, Engine: Malen, think: [5000, 9000],
  short: 'Einer malt mit dem Finger, die anderen raten um die Wette. Talent stört nur.',
  options: [{ key: 'len', name: 'Länge', def: 0, choices: [['Jeder einmal', 'Jeder malt ein Bild'], ['Jeder zweimal', 'Jeder malt zwei Bilder'], ['Jeder dreimal', 'Jeder malt drei Bilder']] }],
  rules: [
    'Reihum zeichnet einer. Er sucht sich eins von drei Wörtern aus: leicht, mittel oder schwer.',
    `Dann hat er ${SEK} Sekunden. Gemalt wird mit dem Finger, alle sehen jeden Strich sofort.`,
    'Buchstaben und Zahlen schreiben gilt nicht.',
    'Die anderen tippen, was sie erkennen, so oft sie wollen. Bist du knapp dran, sagt dir die App das.',
    'Wer es zuerst errät, bekommt 5 Punkte, der Nächste 4, dann 3 und alle weiteren 2.',
    'Wer malt, bekommt für jeden, der es errät, 1 Punkt. War das Wort mittel, kommt 1 dazu, war es schwer, 2.',
    'Alle Bilder kannst du dir nach der Partie in der Galerie noch einmal ansehen.',
  ],
  soft: (v, a) => a.type === 'rate',
  bot: (v, g) => {
    if (v.phase === 'wahl') return { type: 'wort', x: 0 };
    if (v.phase !== 'malen' || v.me === v.cur || v.me < 0) return null;
    const p = g.p[v.me];
    if (!p.t) { p.t = 1; return { later: 7000 + HZ.random() * 9000 }; }
    if (!g.dood && g.strokes.length < 3) return { later: 4000 };
    p.t++;
    return { type: 'rate', x: HZ.random() < 0.14 + 0.09 * p.t ? g.word : HZ.pick(HZ.content.malen[Math.min(1, g.lvl)]) };
  },
});
})(globalThis.HZ);
