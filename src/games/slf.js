(function (HZ) {
'use strict';

// Stadt, Land, Fluss: Buchstabe stoppen, Blatt ausfüllen, wer fertig ist, drückt. Danach wird gemeinsam geprüft.
const NOT = 10000;                       // so lange haben die anderen noch, wenn einer fertig ist
const first = (t) => (HZ.fold(t)[0] || '').toUpperCase();
class Slf extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.rounds = [3, 5, 8][this.opts.len || 0];
    const C = HZ.content.slf, k = Object.keys(C.klassisch), q = HZ.shuffle(Object.keys(C.quatsch)), m = this.opts.satz || 0;
    this.cats = m === 0 ? k.slice(0, 6) : m === 1 ? [...k.slice(0, 2), ...HZ.shuffle(k.slice(3)).slice(0, 2), ...q.slice(0, 2)] : q.slice(0, 5);
    this.caller = HZ.rnd(ids.length);
    this.letters = [];
    this.next1();
  }
  next1() {
    if (this.round >= this.rounds) { this.end(); return; }
    this.round++;
    this.caller = this.next(this.caller, i => this.here(i));
    this.letter = '';
    this.fast = -1;
    this.sheet = null;
    this.got = this.p.map(() => 0);
    this.p.forEach(p => { p.w = 0; });
    this.to('stopp', { ask: [this.caller], limit: 12000, hard: true });
    this.ev('dreht', { p: this.ids[this.caller] });
  }
  stop() {
    let l = HZ.content.slf.buchstaben.split('').filter(c => !this.letters.includes(c));
    // Selten benutzte Buchstaben kommen halb so oft
    l = l.concat(l.filter(c => !'CIJOUVZ'.includes(c)));
    this.letter = HZ.pick(l);
    this.letters.push(this.letter);
    this.to('schreib', { ask: this.all(), limit: 150000 });
    this.ev('los', { l: this.letter });
  }
  play(i, a) {
    if (this.phase === 'stopp') { if (a.type === 'stopp' && i === this.caller) this.stop(); return; }
    if (this.phase === 'schreib') {
      if (a.type !== 'fertig' || !Array.isArray(a.x)) return;
      const s = this.cats.map((_, k) => HZ.cleanText(typeof a.x[k] === 'string' ? a.x[k] : '', 36)), all = s.every(t => first(t) === this.letter);
      if (this.fast < 0 && !all) throw new Error(`Als Erster musst du alles ausgefüllt haben, jedes mit ${this.letter}.`);
      if (this.in[i] !== undefined) throw new Error('Dein Blatt liegt schon da.');
      if (this.fast < 0) { this.fast = i; this.limit = NOT; this.hard = true; this.ev('fertig', { p: this.ids[i] }); }
      this.put(i, s);
      return;
    }
    if (this.phase !== 'pruef' || a.type !== 'zweifel') return;
    const k = +a.x, r = this.rows.find(x => x.i === k);
    if (!r || !r.t || r.auto) return;
    if (k === i) throw new Error('Deine eigene Antwort zweifelst du nicht an.');
    const at = r.no.indexOf(i);
    if (at >= 0) r.no.splice(at, 1); else { r.no.push(i); this.ev('zweifel', { p: this.ids[i], q: this.ids[k] }); }
    this.count();
  }
  // Computer schreiben am Ende auf, was ihnen eingefallen ist
  fill(i) {
    const C = HZ.content.slf;
    return this.cats.map(c => { const l = (C.klassisch[c] || C.quatsch[c]).filter(t => first(t) === this.letter); return l.length && HZ.random() < 0.8 ? HZ.pick(l) : ''; });
  }
  full() {
    if (this.phase === 'stopp') { this.stop(); return; }
    if (this.phase === 'schreib') {
      this.sheet = this.p.map((_, i) => (!this.here(i) ? [] : this.in[i] || (this.bot[i] ? this.fill(i) : [])));
      this.cat = -1;
      this.turn1();
      return;
    }
    if (this.phase === 'pruef') { for (const r of this.rows) { this.p[r.i].pts += r.p; this.got[r.i] += r.p; } this.turn1(); return; }
    this.next1();
  }
  turn1() {
    this.cat++;
    if (this.cat >= this.cats.length) { this.to('stand', { limit: 14000 }); this.ev('stand', {}); return; }
    this.rows = this.all().map(i => { const t = this.sheet[i][this.cat] || ''; return { i, t, auto: !!t && first(t) !== this.letter, no: [], p: 0 }; });
    this.count();
    this.to('pruef', { limit: 24000 });
    this.ev('rubrik', { k: this.cat });
  }
  bad(r) { return r.auto || r.no.length > Math.max(0, this.people().filter(i => i !== r.i).length) / 2; }
  count() {
    const ok = this.rows.filter(r => r.t && !this.bad(r));
    for (const r of this.rows) r.p = !ok.includes(r) ? 0 : ok.length === 1 ? 20 : ok.some(x => x !== r && HZ.alike(x.t, r.t)) ? 5 : 10;
  }
  left(i) { if (this.phase === 'stopp' && i === this.caller) this.stop(); }
  end() { super.end({}); }
  see(i) {
    return {
      cats: this.cats, letter: this.letter, caller: this.caller, fast: this.fast, cat: this.phase === 'pruef' ? this.cat : -1,
      rows: this.phase === 'pruef' ? this.rows.map(r => ({ i: r.i, t: r.t, bad: !!r.t && this.bad(r), auto: r.auto, no: r.no, p: r.p })) : null, got: this.phase === 'stand' ? this.got : null,
      my: i >= 0 && this.phase === 'schreib' ? this.in[i] || null : null,
    };
  }
}
HZ.party({
  id: 'slf', name: 'Stadt, Land, Fluss', cat: 'grips', min: 2, max: 20, Engine: Slf, think: [1800, 3400],
  short: 'Ein Buchstabe, sechs Spalten, einer ist immer schneller fertig.',
  options: [
    { key: 'satz', name: 'Klassisch', def: 0, choices: [['Klassisch', 'Stadt, Land, Fluss, Name, Tier und Beruf'], ['Gemischt', 'Vier übliche Spalten und zwei alberne'], ['Quatsch', 'Nur alberne Spalten, zum Beispiel „Schlechtes Geschenk“']] },
    { key: 'len', name: 'Länge', def: 0, choices: [['3 Buchstaben', 'Rund zwölf Minuten'], ['5 Buchstaben', 'Rund zwanzig Minuten'], ['8 Buchstaben', 'Rund eine halbe Stunde']] },
  ],
  rules: [
    'Einer ruft „Stopp!“, während das Alphabet durchläuft. Mit dem Buchstaben, der stehen bleibt, geht es los.',
    'Schreib in jede Zeile ein Wort, das mit diesem Buchstaben anfängt. Artikel zählen nicht mit.',
    `Wer als Erster alles ausgefüllt hat, drückt „Fertig“. Dann haben die anderen noch ${NOT / 1000} Sekunden.`,
    'Danach geht ihr Zeile für Zeile durch. Tippst du eine Antwort an, zweifelst du sie an. Zweifelt mehr als die Hälfte, zählt sie nicht.',
    'Eine Antwort, die sonst keiner hat: 10 Punkte. Haben mehrere dasselbe: je 5 Punkte. Bist du der Einzige mit einer gültigen Antwort: 20 Punkte.',
    'Wörter mit falschem Anfangsbuchstaben streicht die App von selbst.',
    'Nach dem letzten Buchstaben gewinnt, wer die meisten Punkte hat.',
  ],
  soft: (v, a) => a.type === 'zweifel',
  guess: (v, a) => { if (a.type === 'fertig') v.my = a.x; else if (a.type === 'zweifel' && v.rows) { const r = v.rows.find(x => x.i === +a.x), k = r ? r.no.indexOf(v.me) : -1; if (r && r.i !== v.me && !r.auto && r.t) { if (k >= 0) r.no.splice(k, 1); else r.no.push(v.me); } } },
  bot: (v, g) => {
    if (v.phase === 'stopp') return { type: 'stopp' };
    if (v.phase !== 'schreib') return null;
    const p = g.p[v.me];
    if (g.fast < 0) {
      // Vor dem ersten „Fertig“ lassen sie sich Zeit
      if (!p.w) { p.w = 1; return { later: 50000 + HZ.random() * 60000 }; }
      const s = g.fill(v.me);
      return s.every(Boolean) ? { type: 'fertig', x: s } : { later: 9000 };
    }
    return { type: 'fertig', x: g.fill(v.me) };
  },
});
})(globalThis.HZ);
