(function (HZ) {
'use strict';

// Käsekästchen: reihum ein Strich. Wer ein Kästchen schließt, behält es und zieht noch mal
// Kanten: erst die waagerechten Reihe für Reihe, danach die senkrechten
const K = HZ.kasten = {
  kanten: (w, h) => (h + 1) * w + h * (w + 1),
  // Die vier Kanten eines Kästchens
  seiten: (w, h, b) => { const x = b % w, y = Math.floor(b / w), o = (h + 1) * w + y * (w + 1) + x; return [y * w + x, (y + 1) * w + x, o, o + 1]; },
  // Anfang und Ende einer Kante in Kästchenmaß
  ort: (w, h, k) => { const n = (h + 1) * w; if (k < n) { const x = k % w, y = Math.floor(k / w); return [x, y, x + 1, y]; } const q = k - n, x = q % (w + 1), y = Math.floor(q / (w + 1)); return [x, y, x, y + 1]; },
  nachbarn: (w, h, k) => { const [x, y, x2] = K.ort(w, h, k), l = []; if (x2 > x) { if (y > 0) l.push((y - 1) * w + x); if (y < h) l.push(y * w + x); } else { if (x > 0) l.push(y * w + x - 1); if (x < w) l.push(y * w + x); } return l; },
};
const voll = (w, h, e, b) => K.seiten(w, h, b).filter(k => e[k] >= 0).length;
// Guter Zug: Kästchen schließen, sonst nichts herschenken, sonst die kürzeste Kette öffnen
function zug(w, h, e) {
  const frei = e.map((x, k) => (x < 0 ? k : -1)).filter(k => k >= 0), gibt = frei.filter(k => K.nachbarn(w, h, k).some(b => voll(w, h, e, b) === 3));
  if (gibt.length) return HZ.pick(gibt);
  const sicher = frei.filter(k => K.nachbarn(w, h, k).every(b => voll(w, h, e, b) < 2));
  if (sicher.length) return HZ.pick(sicher);
  let best = 1e9, l = [];
  for (const k of HZ.shuffle(frei.slice()).slice(0, 40)) {
    const f = e.slice(); f[k] = 0;
    let n = 0, run = true;
    while (run) { run = false; for (let b = 0; b < w * h; b++) if (voll(w, h, f, b) === 3) { const s = K.seiten(w, h, b).find(q => f[q] < 0); f[s] = 0; n++; run = true; } }
    if (n < best) { best = n; l = [k]; } else if (n === best) l.push(k);
  }
  return HZ.pick(l);
}
class Kasten extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    const g = this.opts.size === undefined ? 1 : this.opts.size, m = ids.length > 4 ? 1 : 0;
    [this.w, this.h] = [[4, 4], [5, 5], [6, 7]][Math.min(2, g + (m && g < 2 ? 1 : 0))];
    this.e = Array(K.kanten(this.w, this.h)).fill(-1);
    this.b = Array(this.w * this.h).fill(-1);
    this.last = -1;
    this.cur = HZ.pick(this.all());
    this.dran();
  }
  dran() { this.to('zug', { ask: [this.cur], limit: 30000 }); }
  weiter() { const n = this.p.length; for (let k = 1; k <= n; k++) { const i = (this.cur + k) % n; if (this.here(i)) { this.cur = i; break; } } this.dran(); }
  play(i, a) {
    if (this.phase !== 'zug' || a.type !== 'strich') throw new Error('Moment noch.');
    if (i !== this.cur) throw new Error('Du bist nicht dran.');
    const k = Math.floor(+a.x);
    if (!(k >= 0 && k < this.e.length) || this.e[k] >= 0) throw new Error('Da ist schon ein Strich.');
    this.strich(i, k);
  }
  strich(i, k) {
    this.e[k] = i;
    this.last = k;
    const neu = K.nachbarn(this.w, this.h, k).filter(b => this.b[b] < 0 && voll(this.w, this.h, this.e, b) === 4);
    for (const b of neu) { this.b[b] = i; this.add(i, 1); }
    this.ev('strich', { p: this.ids[i], k, n: neu.length });
    if (this.b.every(x => x >= 0)) { this.to('fertig'); this.wait = 2600; this.ev('fertig', {}); return; }
    if (neu.length) this.dran(); else this.weiter();
  }
  full() { if (this.phase === 'zug') { this.ev('zeit', { p: this.ids[this.cur] }); this.strich(this.cur, zug(this.w, this.h, this.e)); } }
  step() { if (this.phase === 'fertig') this.end(); }
  left(i) { if (this.phase === 'zug' && i === this.cur && this.all().length) this.weiter(); }
  unit(n) { return n === 1 ? 'Kästchen' : 'Kästchen'; }
  see() { return { w: this.w, h: this.h, e: this.e.map(x => (x < 0 ? '.' : x.toString(36))).join(''), b: this.b.map(x => (x < 0 ? '.' : x.toString(36))).join(''), last: this.last, cur: this.cur }; }
}
HZ.party({
  id: 'kaestchen', name: 'Käsekästchen', cat: 'grips', min: 2, max: 6, Engine: Kasten, think: [900, 1500],
  short: 'Reihum ein Strich aufs Karopapier. Wer ein Kästchen schließt, behält es.',
  options: [{ key: 'size', name: 'Blatt', def: 1, choices: [['Klein', '4 mal 4 Kästchen, drei Minuten'], ['Mittel', '5 mal 5, bei mehr als vier Leuten größer'], ['Groß', '6 mal 7 Kästchen']] }],
  rules: [
    'Reihum zeichnet jeder einen Strich zwischen zwei Punkte, die nebeneinander liegen.',
    'Wer den vierten Strich um ein Kästchen setzt, bekommt es und ist gleich noch mal dran.',
    'Setz also möglichst nie den dritten Strich, sonst schnappt sich der Nächste das Kästchen.',
    'Leg den Finger auf das Papier und schieb ihn, bis der richtige Strich leuchtet. Loslassen zeichnet ihn.',
    'Ist das Blatt voll, gewinnt, wer die meisten Kästchen hat.',
  ],
  guess: (v, a) => { if (a.type === 'strich') { v.e = v.e.slice(0, a.x) + v.me.toString(36) + v.e.slice(+a.x + 1); v.last = +a.x; } },
  bot: (v) => (v.phase === 'zug' && v.cur === v.me ? { type: 'strich', x: HZ.random() < 0.07 ? HZ.pick([...v.e].map((c, k) => (c === '.' ? k : -1)).filter(k => k >= 0)) : zug(v.w, v.h, [...v.e].map(c => (c === '.' ? -1 : parseInt(c, 36)))) } : null),
});
})(globalThis.HZ);
