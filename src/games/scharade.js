(function (HZ) {
'use strict';

// Scharade: vormachen, erklären oder summen. Wer es errät, bekommt einen Punkt, wer es zeigt, auch.
HZ.MODE = { mime: 'Vormachen', wort: 'Erklären', lied: 'Summen' };
class Scharade extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.p.forEach(p => { p.got = 0; });
    const n = this.actorsOf().length;
    this.rounds = n * [1, 2, 3][this.opts.len || 0];
    this.star = this.actorsOf()[HZ.rnd(n)];
    this.next1();
  }
  // Vormachen können nur Menschen. Sitzt jemand allein mit Computern da, sind auch die dran.
  actorsOf() { const h = this.people(); return h.length > 1 ? h : this.all(); }
  next1() {
    if (this.round >= this.rounds) { this.end(); return; }
    this.round++;
    const who = this.actorsOf();
    this.star = this.next(this.star, i => who.includes(i));
    const alone = this.people().length < 2, m = this.opts.art || 0;
    this.mode = this.bot[this.star] || alone ? 'wort' : m ? ['mime', 'wort', 'lied'][m - 1] : HZ.pick(['mime', 'wort', 'wort', 'mime', 'lied']);
    this.done = [];
    this.tips = [];
    this.wrong = [];
    this.card();
    this.to('bereit', { ask: [this.star], limit: 40000 });
    this.ev('dran', { p: this.ids[this.star], m: this.mode });
  }
  card() {
    const C = HZ.content;
    this.tips = [];
    if (this.mode === 'wort') { const w = this.draw(C.woerter, 'wort'); this.word = { t: w.w, tabu: w.h.slice(0, 4), k: w.k }; } else this.word = { t: this.draw(C.scharade[this.mode], this.mode), tabu: [], k: '' };
  }
  play(i, a) {
    if (this.phase === 'bereit') { if (i !== this.star) throw new Error('Gleich geht es los.'); if (a.type === 'los') this.go(); return; }
    if (this.phase !== 'zeigen') throw new Error('Moment noch.');
    if (i === this.star) {
      if (a.type === 'hat') { const k = this.idx(a.x); if (k < 0 || k === i || !this.here(k)) return; this.solved(k); } else if (a.type === 'weiter') { this.done.push({ t: this.word.t, by: -1 }); this.ev('weiter', { t: this.word.t }); this.card(); } else if (a.type === 'tipp' && this.mode === 'wort') {
        const t = HZ.cleanText(a.x, 60);
        if (!t) return;
        const f = ' ' + HZ.fold(t) + ' ';
        if (f.replace(/ /g, '').includes(HZ.fold(this.word.t).replace(/ /g, ''))) throw new Error('Das Wort selbst ist verboten.');
        if (!this.bot[i]) for (const x of this.word.tabu) if (f.includes(HZ.fold(x))) throw new Error(`„${x}“ ist tabu.`);
        this.tips.push(t); if (this.tips.length > 8) this.tips.shift();
        this.ev('tipp', { p: this.ids[i], t });
      }
      return;
    }
    if (a.type !== 'rate') return;
    const t = HZ.cleanText(a.x, 50);
    if (!t) return;
    const ok = this.mode === 'mime' ? HZ.fold(t) === HZ.fold(this.word.t) || this.close(t) : HZ.alike(t, this.word.t);
    if (ok) this.solved(i); else { this.wrong.push({ i, t }); if (this.wrong.length > 5) this.wrong.shift(); this.ev('rate', { p: this.ids[i], t }); }
  }
  // Bei ganzen Sätzen reicht es, wenn die wichtigen Wörter vorkommen
  close(t) {
    const w = HZ.fold(this.word.t).split(' ').filter(x => x.length > 3 && !['einen', 'eine', 'einem', 'einer', 'jemand', 'seinen', 'beim', 'nicht', 'etwas', 'durch', 'nachmachen', 'machen'].includes(x)), g = HZ.fold(t).split(' ');
    return w.length > 0 && w.filter(x => g.some(y => HZ.alike(x, y))).length >= Math.max(1, Math.ceil(w.length * 0.6));
  }
  solved(k) {
    this.add(k, 1); this.p[k].got++;
    this.add(this.star, 1);
    this.done.push({ t: this.word.t, by: k });
    this.wrong = [];
    this.ev('hat', { p: this.ids[k], t: this.word.t });
    this.card();
  }
  go() {
    // Ist nur ein Mensch da, raten die Computer mit
    const mates = this.people().length < 2 ? this.all().filter(i => this.bot[i] && i !== this.star) : [];
    this.to('zeigen', { ask: [this.star].concat(mates), limit: 60000, hard: true }); this.ev('los', { p: this.ids[this.star] }); }
  full() {
    if (this.phase === 'bereit') this.go();
    else if (this.phase === 'zeigen') { this.last = this.word.t; this.to('bilanz', { limit: 14000 }); this.ev('ende', { n: this.done.filter(d => d.by >= 0).length }); } else if (this.phase === 'bilanz') this.next1();
  }
  skip(i) { if (i === this.star && this.phase !== 'bilanz') { this.in[i] = null; if (this.phase === 'bereit') { this.round--; this.next1(); } else this.full(); } }
  left(i) { if (i === this.star && this.phase !== 'bilanz') { this.rounds = Math.max(this.round, this.rounds - 1); this.round--; this.next1(); } }
  end() {
    const info = {};
    for (const x of this.ranking()) { const p = this.p[x.i]; info[this.ids[x.i]] = `${p.pts} ${this.unit(p.pts)}, ${p.got} Mal erraten`; }
    super.end({ info });
  }
  see(i) {
    const me = i === this.star, z = this.phase === 'zeigen';
    return { star: this.star, mode: this.mode, word: me && (z || this.phase === 'bereit') ? (z ? this.word : null) : null, tips: this.tips, wrong: this.wrong, done: this.phase === 'bilanz' ? this.done : this.done.map(d => ({ by: d.by, t: d.t })), last: this.phase === 'bilanz' ? this.last : '', kat: this.mode === 'wort' && z ? this.word.k : '' };
  }
}


HZ.party({
  id: 'scharade', name: 'Scharade', cat: 'party', min: 2, max: 20, Engine: Scharade, think: [2600, 2600], people: true,
  short: 'Vormachen, erklären, summen. Eine Minute, so viele Begriffe wie möglich.',
  options: [
    { key: 'art', name: 'Gemischt', def: 0, choices: [['Gemischt', 'Mal vormachen, mal erklären, mal summen'], ['Vormachen', 'Nur mit Händen und Füßen'], ['Erklären', 'Mit Worten, aber ohne die Tabuwörter'], ['Summen', 'Bekannte Melodien']] },
    { key: 'len', name: 'Länge', def: 0, choices: [['Jeder 1 Mal', 'Schnelle Runde'], ['Jeder 2 Mal', 'Normale Runde'], ['Jeder 3 Mal', 'Lange Runde']] },
  ],
  rules: [
    'Reihum steht einer auf und hat 60 Sekunden Zeit. Nur er sieht die Begriffe auf seinem Handy.',
    'Vormachen: ohne Worte und ohne Geräusche. Erklären: mit Worten, aber ohne das Wort selbst und ohne die vier Tabuwörter. Summen: nur die Melodie, kein Text.',
    'Alle anderen rufen laut, was es sein könnte. Wer nicht im selben Raum sitzt, tippt seinen Tipp ein.',
    'Hat es jemand, tippt der Vorführende auf dessen Gesicht. Sofort kommt der nächste Begriff.',
    'Für jeden erratenen Begriff bekommen beide 1 Punkt, der Vorführende und wer es erraten hat.',
    'Zu schwer? Mit „Nächster“ geht es ohne Punkt weiter.',
  ],
  soft: () => true,
  guess: () => {},
  bot: (v, g) => {
    if (v.phase === 'bereit') return v.me === v.star ? { type: 'los' } : null;
    if (v.phase !== 'zeigen' || !g || v.mode !== 'wort') return null;
    const all = HZ.content.woerter, w = all.find(x => x.w === g.word.t);
    if (v.me !== v.star) {
      if (!v.tips.length || HZ.random() < 0.55) return { later: 2200 };
      return { type: 'rate', x: HZ.random() < 0.2 + 0.18 * v.tips.length ? w.w : HZ.pick(all.filter(x => x.k === w.k)).w };
    }
    const left = w.h.filter(t => !g.tips.includes(t));
    return left.length ? { type: 'tipp', x: left[0] } : { type: 'weiter' };
  },
});
})(globalThis.HZ);
