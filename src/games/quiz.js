(function (HZ) {
'use strict';

// Kneipenquiz: vier Antworten, die Uhr läuft, vor der letzten Frage wird gesetzt.
const SEK = 20;
class Quiz extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.rounds = [10, 15, 25][this.opts.len || 0];
    this.p.forEach((p, i) => { p.half = 1; p.dbl = 1; p.ok = 0; p.row = 0; p.best = 0; p.iq = this.bot[i] ? 0.4 + HZ.random() * 0.35 : 0; });
    this.next1();
  }
  next1() {
    if (this.round >= this.rounds) { this.end(); return; }
    if (this.round && this.round % 5 === 0 && !this.shown && this.round < this.rounds - 1) { this.shown = true; this.to('stand', { limit: 12000 }); this.ev('stand', {}); return; }
    this.shown = false;
    if (this.round === this.rounds - 1 && !this.stake) { this.stake = {}; this.to('einsatz', { ask: this.all(), limit: 25000 }); this.ev('einsatz', {}); return; }
    this.round++;
    const c = this.draw(HZ.content.quiz, 'quiz'), o = HZ.shuffle([c.a, ...c.f]);
    this.card = { q: c.q, o, r: o.indexOf(c.a), w: c.w };
    this.weg = {};
    this.dbl = {};
    this.last = null;
    this.to('frage', { ask: this.all(), limit: SEK * 1000, hard: true });
    this.ev('frage', { n: this.round });
  }
  play(i, a) {
    if (this.phase === 'einsatz') {
      if (a.type !== 'setz' || ![0, 1, 2].includes(a.x)) return;
      this.stake[i] = a.x; this.put(i, a.x); return;
    }
    if (this.phase !== 'frage') throw new Error('Moment noch.');
    if (this.in[i] !== undefined) throw new Error('Deine Antwort steht schon.');
    const p = this.p[i], final = this.round === this.rounds;
    if (a.type === 'halb') {
      if (!p.half || final) throw new Error(final ? 'In der letzten Frage gibt es keine Joker.' : 'Den Joker hast du schon benutzt.');
      p.half = 0;
      this.weg[i] = HZ.shuffle([0, 1, 2, 3].filter(k => k !== this.card.r)).slice(0, 2);
      this.ev('joker', { p: this.ids[i], w: 'halb' });
    } else if (a.type === 'doppelt') {
      if (!p.dbl || final) throw new Error(final ? 'In der letzten Frage gibt es keine Joker.' : 'Den Joker hast du schon benutzt.');
      p.dbl = 0; this.dbl[i] = 1;
      this.ev('joker', { p: this.ids[i], w: 'doppelt' });
    } else if (a.type === 'a') {
      const k = +a.x;
      if (!(k >= 0 && k < 4)) return;
      // Jedes Handy misst selbst, wie lange es gebraucht hat. So ist eine schlechte Verbindung kein Nachteil.
      const ms = Number.isFinite(+a.ms) ? Math.max(300, Math.min(SEK * 1000, +a.ms)) : SEK * 1000;
      this.put(i, { k, ms });
    }
  }
  full() {
    if (this.phase === 'einsatz' || this.phase === 'stand' || this.phase === 'zeig') { this.next1(); return; }
    const c = this.card, final = this.round === this.rounds, g = {}, pick = {};
    let fast = -1;
    for (const i of this.all()) {
      const x = this.in[i], p = this.p[i], ok = !!x && x.k === c.r;
      pick[i] = x ? x.k : -1;
      if (ok && (fast < 0 || x.ms < this.in[fast].ms)) fast = i;
      if (final) { const s = this.stake[i] === 1 ? Math.floor(p.pts / 2) : this.stake[i] === 2 ? p.pts : 0; g[i] = ok ? s + 5 : -s; } else g[i] = ok ? Math.max(3, 10 - Math.floor(x.ms / 2000)) * (this.dbl[i] ? 2 : 1) : 0;
      if (ok) { p.ok++; p.row++; p.best = Math.max(p.best, p.row); } else p.row = 0;
      p.pts += g[i];
    }
    this.last = { g, pick, fast };
    const n = Object.values(pick).filter(k => k === c.r).length;
    this.to('zeig', { limit: 14000 });
    this.ev('zeig', { r: c.r, n });
  }
  unit(n) { return n === 1 ? 'Punkt' : 'Punkte'; }
  end() {
    const info = {};
    for (const x of this.ranking()) { const p = this.p[x.i]; info[this.ids[x.i]] = `${p.pts} ${this.unit(p.pts)}, ${p.ok} von ${this.rounds} richtig`; }
    super.end({ info });
  }
  see(i) {
    const c = this.card, z = this.phase === 'zeig', my = i >= 0 ? this.in[i] : null;
    return {
      card: c && this.phase !== 'stand' && this.phase !== 'einsatz' ? { q: c.q, o: c.o, r: z ? c.r : -1, w: z ? c.w : '' } : null,
      my: z ? (i >= 0 ? this.last.pick[i] : -1) : my && my.k !== undefined ? my.k : -1,
      weg: (this.weg && this.weg[i]) || [], dbl: !!(this.dbl && this.dbl[i]), half: i >= 0 ? this.p[i].half : 0, can2: i >= 0 ? this.p[i].dbl : 0,
      res: z ? this.last : null, final: this.round === this.rounds, rows: this.p.map(p => p.row), my2: this.phase === 'einsatz' && i >= 0 && this.stake[i] !== undefined ? this.stake[i] : -1,
    };
  }
}
HZ.party({
  id: 'quiz', name: 'Kneipenquiz', cat: 'grips', min: 2, max: 20, Engine: Quiz, think: [2600, 7000],
  short: 'Vier Antworten, eine stimmt. Wer schnell ist, kriegt mehr Punkte.',
  options: [{ key: 'len', name: 'Länge', def: 0, choices: [['10 Fragen', 'Rund sechs Minuten'], ['15 Fragen', 'Rund neun Minuten'], ['25 Fragen', 'Rund eine Viertelstunde']] }],
  rules: [
    'Alle sehen dieselbe Frage und vier Antworten. Eine davon stimmt.',
    `Du hast ${SEK} Sekunden. Sofort richtig bringt 10 Punkte, mit jeder zweiten Sekunde wird es einer weniger, mindestens aber 3.`,
    'Dein Handy stoppt selbst. Wer schlechtes Netz hat, verliert dadurch keine Zeit.',
    'Jeder hat zwei Joker: „Halbieren“ streicht zwei falsche Antworten, „Doppelt“ verdoppelt die Punkte dieser Frage. Jeder Joker geht einmal.',
    'Vor der letzten Frage setzt du nichts, die Hälfte oder alles. Richtig heißt: Einsatz dazu und 5 Punkte extra. Falsch heißt: Einsatz weg.',
    'Danach gewinnt, wer die meisten Punkte hat.',
  ],
  soft: (v, a) => a.type === 'halb' || a.type === 'doppelt',
  guess: (v, a) => { if (a.type === 'a') v.my = +a.x; else if (a.type === 'setz') v.my2 = a.x; else if (a.type === 'doppelt') { v.dbl = true; v.can2 = 0; } else if (a.type === 'halb') v.half = 0; },
  bot: (v, g) => {
    if (v.phase === 'einsatz') return { type: 'setz', x: HZ.pick([0, 1, 1, 2]) };
    if (v.phase !== 'frage') return null;
    const r = g && g.card ? g.card.r : 0, iq = g ? g.p[v.me].iq : 0.5, k = HZ.random() < iq ? r : HZ.pick([0, 1, 2, 3].filter(x => x !== r));
    return { type: 'a', x: k, ms: 2600 + HZ.random() * 9000 };
  },
});
})(globalThis.HZ);
