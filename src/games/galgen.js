(function (HZ) {
'use strict';

// Wackelstuhl: ein Wort Buchstabe für Buchstabe raten. Jeder falsche Buchstabe sägt am Stuhl vom Wirt
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜß', OFT = 'ENIRSTAHDULCGMOBWFKZPVÜÄÖJYXQß', MAX = 8;
const ART = { Stadt: 'Eine Stadt', Land: 'Ein Land', Fluss: 'Ein Fluss', Tier: 'Ein Tier', Beruf: 'Ein Beruf', 'Essen und Trinken': 'Etwas zu essen oder trinken', Pflanze: 'Eine Pflanze' };
const gross = (w) => [...w].map(c => (c === 'ß' ? c : c.toUpperCase())).join('');
let pool = null;
const worte = () => pool || (pool = Object.keys(ART).flatMap(k => HZ.content.slf.klassisch[k].filter(w => w.length > 4 && w.length < 14 && /^[A-Za-zÄÖÜäöüß]+$/.test(w)).map(w => ({ k, w }))));
class Galgen extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    this.own = this.opts.wort === 1;
    this.rounds = [4, 7, 10][this.opts.len === undefined ? 0 : this.opts.len];
    if (this.own) this.rounds = Math.max(ids.length, Math.min(12, ids.length * Math.max(1, Math.round(this.rounds / ids.length))));
    this.cur = HZ.pick(this.all()); this.geb = this.cur;
    this.neu();
  }
  naechster(i) { const n = this.p.length; for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (this.here(j) && !(this.own && j === this.geb)) return j; } return i; }
  neu() {
    this.round++;
    this.t = []; this.cut = 0; this.plus = {}; this.ende = 0; this.wort = ''; this.art = '';
    if (this.own) { if (this.round > 1) { const n = this.p.length; for (let k = 1; k <= n; k++) { const j = (this.geb + k) % n; if (this.here(j)) { this.geb = j; break; } } } this.to('wort', { ask: [this.geb], limit: 60000 }); this.ev('wort', { p: this.ids[this.geb] }); return; }
    this.los();
  }
  los(w) {
    if (w) { this.wort = gross(w); this.art = 'Selbst ausgedacht'; } else { const l = worte(), x = this.draw(l, 'galgen'); this.wort = gross(x.w); this.art = ART[x.k]; this.fremd = true; }
    this.cur = this.naechster(this.cur);
    this.dran();
    this.ev('los', {});
  }
  dran() { this.to('zug', { ask: [this.cur], limit: 24000 }); }
  offen() { return [...this.wort].map(c => (ABC.includes(c) ? (this.t.includes(c) ? c : '_') : c)); }
  play(i, a) {
    if (this.phase === 'wort' && a.type === 'wort') {
      const w = HZ.cleanText(a.x, 24);
      if (!/^[A-Za-zÄÖÜäöüß][A-Za-zÄÖÜäöüß \-]*$/.test(w) || w.replace(/[^A-Za-zÄÖÜäöüß]/g, '').length < 4) throw new Error('Mindestens vier Buchstaben, keine Zahlen.');
      this.put(i, w);
      return;
    }
    if (this.phase !== 'zug') throw new Error('Moment noch.');
    if (i !== this.cur) throw new Error('Du bist nicht dran.');
    if (a.type === 'b') {
      const c = String(a.x || '');
      if (c.length !== 1 || !ABC.includes(c)) return;
      if (this.t.includes(c)) throw new Error('Der war schon.');
      this.t.push(c);
      const n = [...this.wort].filter(x => x === c).length;
      if (n) { this.gut(i, n); this.ev('treffer', { p: this.ids[i], c, n }); if (!this.offen().includes('_')) this.fertig(i); else this.dran(); } else this.saeg(i, c);
    } else if (a.type === 'loes') {
      const w = HZ.fold(HZ.cleanText(a.x, 30)).replace(/ /g, '');
      if (!w) return;
      if (w === HZ.fold(this.wort).replace(/ /g, '')) { const n = this.offen().filter(x => x === '_').length; this.gut(i, n + 2); this.fertig(i); } else this.saeg(i, HZ.cleanText(a.x, 24));
    }
  }
  gut(i, n) { this.add(i, n); this.plus[i] = (this.plus[i] || 0) + n; }
  saeg(i, c) {
    this.cut++;
    this.ev('saeg', { p: this.ids[i], c, n: this.cut });
    if (this.cut >= MAX) { this.bruch(); return; }
    this.cur = this.naechster(i);
    this.dran();
  }
  // Der Stuhl ist durch: Die Punkte dieser Runde sind weg
  bruch() {
    for (const i in this.plus) this.add(+i, -this.plus[i]);
    if (this.own && this.here(this.geb) && !this.fremd) this.add(this.geb, 5);
    this.ende = 2;
    this.to('ende', { limit: 9000 });
    this.ev('bruch', {});
  }
  fertig(i) {
    for (const c of new Set(this.wort)) if (ABC.includes(c) && !this.t.includes(c)) this.t.push(c);
    this.sieger = i;
    if (this.own && this.here(this.geb) && !this.fremd) this.add(this.geb, Math.ceil(this.cut / 2));
    this.ende = 1;
    this.to('ende', { limit: 9000 });
    this.ev('geloest', { p: this.ids[i] });
  }
  full() {
    if (this.phase === 'wort') { const w = this.in[this.geb]; this.fremd = !w; this.los(w || ''); } else if (this.phase === 'zug') { this.ev('zeit', { p: this.ids[this.cur] }); this.cur = this.naechster(this.cur); this.dran(); } else if (this.phase === 'ende') { if (this.round >= this.rounds) this.end(); else this.neu(); }
  }
  left(i) { if (this.phase === 'zug' && i === this.cur) { this.cur = this.naechster(i); this.dran(); } }
  see(i) { return { w: this.phase === 'ende' ? [...this.wort] : this.offen(), voll: this.own && i === this.geb && !this.fremd ? this.wort : '', art: this.art, t: this.t.join(''), cut: this.cut, max: MAX, cur: this.cur, geb: this.own ? this.geb : -1, ende: this.ende, held: this.ende === 1 ? this.sieger : -1, falsch: this.t.filter(c => !this.wort.includes(c)).join('') }; }
}
HZ.party({
  id: 'galgen', name: 'Wackelstuhl', cat: 'grips', min: 2, max: 12, Engine: Galgen, think: [1300, 2200],
  short: 'Buchstaben raten, bevor der Stuhl vom Wirt durchgesägt ist.',
  options: [
    { key: 'wort', name: 'Wörter', def: 0, choices: [['Vom Wirt', 'Mit Hinweis, zum Beispiel „Ein Tier“'], ['Von euch', 'Reihum denkt sich einer ein Wort aus, die anderen raten']] },
    { key: 'len', name: 'Länge', def: 0, choices: [['Vier Wörter', 'Rund acht Minuten'], ['Sieben Wörter', 'Rund eine Viertelstunde'], ['Zehn Wörter', 'Gut zwanzig Minuten']] },
  ],
  rules: [
    'Ihr ratet zusammen ein Wort. Wer dran ist, tippt einen Buchstaben an.',
    'Kommt der Buchstabe vor, gibt es für jede Stelle einen Punkt und du darfst weitermachen.',
    'Kommt er nicht vor, wird am Stuhl vom Wirt gesägt und der Nächste ist dran.',
    'Wer dran ist, darf das ganze Wort lösen. Richtig bringt einen Punkt je offener Stelle und zwei dazu. Falsch heißt: Säge.',
    'Nach acht Schnitten bricht der Stuhl. Dann sind alle Punkte aus dieser Runde weg.',
    'Denkt ihr euch die Wörter selbst aus, bekommt der Wortgeber für je zwei Schnitte einen Punkt und fünf, wenn der Stuhl bricht.',
  ],
  bot: (v, g) => {
    if (v.phase === 'wort') return v.geb === v.me ? { type: 'wort', x: HZ.pick(worte()).w } : null;
    if (v.phase !== 'zug' || v.cur !== v.me) return null;
    const wort = g ? g.wort : '', rest = [...OFT].filter(c => !v.t.includes(c)), gut = rest.filter(c => wort.includes(c)), leer = v.w.filter(c => c === '_').length;
    if (wort && leer <= Math.max(1, Math.floor(v.w.length * 0.4)) && HZ.random() < 0.3) return { type: 'loes', x: wort };
    // Computer kennen das Wort nicht, haben aber ein Gefühl für Sprache
    if (gut.length && HZ.random() < 0.42) return { type: 'b', x: gut[0] };
    return { type: 'b', x: rest[Math.min(rest.length - 1, Math.floor(HZ.random() * HZ.random() * 7))] };
  },
});
})(globalThis.HZ);
