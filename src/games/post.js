(function (HZ) {
'use strict';

// Stille Post mit Bildern: Satz, Bild, Beschreibung, Bild … Zum Schluss blättern alle zusammen durch die Alben.
const Ink = HZ.Ink, BILD = 4200;
class Post extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    const n = ids.length;
    this.steps = Math.min([3, 5, 7][this.opts.len || 0], n % 2 ? n : n - 1);
    this.books = ids.map((_, i) => ({ by: i, pages: [] }));
    this.tp = ids.map(() => 0);
    this.rounds = this.steps;
    this.open1(0);
  }
  // Wer hat in Schritt s welches Album?
  book(i, s) { const n = this.ids.length; return this.books[((i - s) % n + n) % n]; }
  open1(s) {
    this.s = s;
    this.round = s + 1;
    this.to(!s ? 'satz' : s % 2 ? 'malt' : 'raet', { ask: this.all(), limit: !s ? 75000 : s % 2 ? 100000 : 55000 });
    this.ev(!s ? 'satz' : s % 2 ? 'malt' : 'raet', {});
  }
  play(i, a) {
    if (this.phase === 'schau') {
      const pg = this.books[this.at].pages[this.pg];
      if (a.type !== 'herz' || !pg) return;
      if (pg.i === i) throw new Error('Dir selbst ein Herz geben gilt nicht.');
      if (pg.h.includes(i)) return;
      pg.h.push(i);
      this.add(pg.i, 1);
      this.ev('herz', { p: this.ids[i], to: this.ids[pg.i] });
      return;
    }
    if (this.phase === 'satz' || this.phase === 'raet') {
      if (a.type !== 'text') return;
      const t = HZ.cleanText(a.x, 70);
      if (t.length < 2) throw new Error('Schreib etwas hinein.');
      this.put(i, { t });
    } else if (this.phase === 'malt') {
      if (a.type !== 'bild' || !Array.isArray(a.x)) return;
      const l = a.x.filter(t => Ink.ok(t, 2400)).slice(0, 300), out = [];
      let n = 0;
      for (const t of l) { n += t.length + 1; if (n > BILD) break; out.push(t); }
      this.put(i, { d: out.join('.') });
    } else throw new Error('Moment noch.');
  }
  // Was Computer beitragen, und was bei Leuten einspringt, die nicht fertig geworden sind
  fill(b, s) {
    const last = b.pages[s - 1], C = HZ.content.post, K = HZ.content.kritzel;
    if (!s) return { t: this.draw(C.satz, 'post') };
    if (s % 2) { const f = HZ.fold(last.t || ''), hit = K.findIndex(d => f.includes(HZ.fold(d.w))); return { k: hit >= 0 && HZ.random() < 0.85 ? hit : HZ.rnd(K.length), s: 1 + HZ.rnd(1e6) }; }
    if (last.k !== undefined && HZ.random() < 0.8) { const w = K[last.k].w; return { t: HZ.random() < 0.5 ? w : HZ.pick([`${w} mit schlechter Laune`, `${w} im Urlaub`, `${w} am Montag`, `${w}, aber irgendwie traurig`, `Zweimal ${w} bitte`]) }; }
    return { t: this.draw(C.rat, 'rat') };
  }
  full() {
    if (this.phase === 'schau') { this.flip(); return; }
    const s = this.s;
    this.p.forEach((_, i) => { const b = this.book(i, s), x = this.in[i]; b.pages[s] = Object.assign({ i, h: [] }, x && (x.t || x.d !== undefined) ? x : this.fill(b, s)); });
    if (s + 1 < this.steps) { this.open1(s + 1); return; }
    this.at = 0; this.pg = -1;
    this.flip();
  }
  flip() {
    const b = this.books[this.at];
    this.pg++;
    if (this.pg > b.pages.length) { this.at++; this.pg = 0; if (this.at >= this.books.length) { this.end(); return; } }
    const c = this.books[this.at], last = this.pg === c.pages.length;
    if (last) { c.ok = HZ.alike(c.pages[0].t, c.pages[c.pages.length - 1].t); if (c.ok) for (const i of new Set(c.pages.map(x => x.i))) this.add(i, 2); }
    this.to('schau', { limit: last ? 14000 : c.pages[this.pg].t ? 9000 : 12000 });
    this.ev('blatt', { a: this.at, k: this.pg, ok: !!c.ok && last });
  }
  left(i) { void i; }
  end() {
    const info = {};
    for (const x of this.ranking()) { const p = this.p[x.i]; info[this.ids[x.i]] = `${p.pts} ${this.unit(p.pts)}`; }
    super.end({ info });
  }
  see(i, full) {
    const o = { steps: this.steps, task: null, book: null, my: i >= 0 && this.in[i] !== undefined && this.phase !== 'schau' };
    // Bilder gehen nur einmal je Schritt über die Leitung, sonst wird es für den Gastgeber zu viel
    const neu = full || (i >= 0 && this.tp[i] !== this.ph);
    if (i >= 0) this.tp[i] = this.ph;
    if (i >= 0 && this.s && (this.phase === 'malt' || this.phase === 'raet')) { const q = this.book(i, this.s).pages[this.s - 1]; o.task = neu || q.t ? { t: q.t, d: q.d, k: q.k, s: q.s } : { wait: 1 }; }
    if (this.phase === 'schau') {
      const b = this.books[this.at];
      if (b) o.book = { at: this.at, of: this.books.length, by: b.by, pg: this.pg, n: b.pages.length, ok: !!b.ok, pages: b.pages.slice(0, this.pg + 1).map((q, k) => (neu && (full || i < 0 || k >= this.pg) || q.t ? q : { i: q.i, h: q.h, wait: 1 })) };
    }
    return o;
  }
}
HZ.party({
  id: 'post', name: 'Stille Post', cat: 'grips', min: 3, max: 20, Engine: Post, think: [6000, 14000],
  short: 'Satz, Bild, Satz, Bild. Am Ende kommt garantiert etwas anderes heraus.',
  options: [{ key: 'len', name: 'Länge', def: 1, choices: [['Kurz', 'Drei Stationen: Satz, Bild, Satz'], ['Mittel', 'Bis zu fünf Stationen'], ['Lang', 'Bis zu sieben Stationen']] }],
  rules: [
    'Alle schreiben gleichzeitig einen Satz, je verrückter, desto besser. Fällt dir nichts ein, tipp auf „Idee“.',
    'Dann wandert jeder Satz zum Nächsten. Der malt ihn, ohne Buchstaben und Zahlen.',
    'Das Bild geht wieder weiter. Wer es bekommt, sieht nur das Bild und schreibt auf, was es sein soll.',
    'So geht es abwechselnd, bis alle Alben einmal herumgekommen sind.',
    'Zum Schluss schaut ihr euch jedes Album zusammen an, Blatt für Blatt.',
    'Gefällt dir ein Blatt, tipp auf das Herz. Jedes Herz ist 1 Punkt für den, der es gemacht hat.',
    'Kommt am Ende derselbe Satz an wie am Anfang, bekommen alle Beteiligten 2 Punkte.',
  ],
  soft: (v, a) => a.type === 'herz',
  guess: (v, a) => { if (a.type === 'text' || a.type === 'bild') v.my = true; else if (a.type === 'herz' && v.book && v.book.pages[v.book.pg]) { const h = v.book.pages[v.book.pg].h; if (!h.includes(v.me)) h.push(v.me); } },
  bot: (v, g) => {
    if (v.phase === 'schau') return null;
    const b = g.book(v.me, g.s), x = g.fill(b, g.s);
    return g.bot[v.me] ? (x.t ? { type: 'text', x: x.t } : null) : x.t ? { type: 'text', x: x.t } : { type: 'bild', x: Ink.doodle(HZ.content.kritzel[x.k], x.s) };
  },
});
})(globalThis.HZ);
