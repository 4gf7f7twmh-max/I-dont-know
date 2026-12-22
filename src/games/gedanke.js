(function (HZ) {
'use strict';

// Zwei Dumme, ein Gedanke: Schreib, was genau ein anderer auch schreibt.
const PAY = [0, 0, 3, 2, 1];
class Gedanke extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.rounds = [8, 12, 20][this.opts.len || 0];
    this.p.forEach(p => { p.pair = 0; p.solo = 0; });
    this.next1();
  }
  next1() {
    if (this.round >= this.rounds) { this.end(); return; }
    this.round++;
    this.card = this.draw(HZ.content.gedanke, 'ged');
    this.res = null;
    this.to('frage', { ask: this.all(), limit: 40000 });
    this.ev('frage', {});
  }
  play(i, a) {
    if (this.phase !== 'frage') throw new Error('Moment noch.');
    if (a.type !== 'text') return;
    const t = HZ.cleanText(a.x, 40);
    if (!HZ.fold(t)) throw new Error('Schreib etwas hinein.');
    this.put(i, t);
  }
  full() {
    if (this.phase === 'zeig') { this.next1(); return; }
    const gr = [];
    for (const i of this.all()) {
      const t = this.in[i];
      if (!t) continue;
      const g = gr.find(x => x.all.some(y => HZ.alike(y, t)));
      if (g) { g.by.push(i); g.all.push(t); } else gr.push({ t, by: [i], all: [t] });
    }
    gr.sort((a, b) => (b.by.length > 1 ? 1 : 0) - (a.by.length > 1 ? 1 : 0) || a.by.length - b.by.length);
    for (const g of gr) { g.p = PAY[Math.min(4, g.by.length)]; for (const i of g.by) { this.p[i].pts += g.p; if (g.by.length === 2) this.p[i].pair++; if (g.by.length === 1) this.p[i].solo++; } }
    this.res = gr.map(g => ({ t: g.t, by: g.by, p: g.p }));
    this.to('zeig', { limit: 18000 });
    this.ev('zeig', { pair: gr.filter(g => g.by.length === 2).length });
  }
  end() {
    const info = {};
    for (const x of this.ranking()) { const p = this.p[x.i]; info[this.ids[x.i]] = `${p.pts} ${this.unit(p.pts)}, ${p.pair} Mal genau zu zweit`; }
    super.end({ info });
  }
  see(i) { const m = i >= 0 ? this.in[i] : null; return { q: this.card ? this.card.q : '', my: m === undefined || m === null ? null : m, res: this.phase === 'zeig' ? this.res : null }; }
}
HZ.party({
  id: 'gedanke', name: 'Zwei Dumme, ein Gedanke', cat: 'grips', min: 3, max: 20, Engine: Gedanke, think: [3500, 9500],
  short: 'Schreib auf, was genau ein anderer auch aufschreibt. Allein gibt es nichts.',
  options: [{ key: 'len', name: 'Länge', def: 0, choices: [['8 Fragen', 'Rund acht Minuten'], ['12 Fragen', 'Rund zwölf Minuten'], ['20 Fragen', 'Rund zwanzig Minuten']] }],
  rules: [
    'Alle bekommen dieselbe Aufgabe, zum Beispiel: „Etwas Gelbes“.',
    'Jeder schreibt eine Antwort auf, ohne sich mit den anderen abzusprechen.',
    'Steht deine Antwort auch bei jemand anderem, gibt es Punkte: zu zweit 3, zu dritt 2, ab vier Leuten 1.',
    'Ganz allein mit deiner Antwort? Null Punkte.',
    'Kleine Tippfehler, Mehrzahl und Artikel sind egal, die App erkennt das.',
    'Es hilft also nicht, besonders schlau zu sein. Du musst denken wie genau einer der anderen.',
  ],
  guess: (v, a) => { if (a.type === 'text') v.my = a.x; },
  bot: (v, g) => {
    if (v.phase !== 'frage') return null;
    const l = g.card.a, r = HZ.random(), k = r < 0.36 ? 0 : r < 0.62 ? 1 : r < 0.8 ? 2 : HZ.rnd(l.length);
    return { type: 'text', x: l[Math.min(k, l.length - 1)] };
  },
});
})(globalThis.HZ);
