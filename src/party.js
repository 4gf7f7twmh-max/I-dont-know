(function (HZ) {
'use strict';

// Grundlage für alle Spiele ohne Kartenblatt. Eine Partie besteht aus Phasen. In jeder Phase sind bestimmte
// Leute gefragt (ask), ihre Antworten sammeln sich in this.in. Haben alle geantwortet oder ist die Zeit um,
// läuft full() und das Spiel geht in die nächste Phase. Der Raum stellt nur die Uhr.

// Vorräte an Fragen, Wörtern und Aufgaben, eine Zeile je Eintrag
HZ.content = HZ.content || {};
HZ.lines = (s) => s.split('\n').map(x => x.trim()).filter(Boolean);

HZ.cleanText = function (s, max) {
  return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202f\u2066-\u2069<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 60).trim();
};
// Zum Vergleichen: klein, ohne Umlaute, Satzzeichen und Artikel
HZ.fold = function (s) {
  return HZ.cleanText(s, 80).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(der|die|das|den|dem|ein|eine|einen|einem|einer) (?=\S)/, '').trim();
};
// Abstand zweier Wörter: wie viele Buchstaben müsste man ändern
HZ.dist = function (a, b) {
  if (a === b) return 0;
  const n = a.length, m = b.length;
  if (!n || !m) return n + m;
  let p = Array.from({ length: m + 1 }, (_, k) => k);
  for (let i = 1; i <= n; i++) { const q = [i]; for (let j = 1; j <= m; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; }
  return p[m];
};
// Gilt zwei Mal dieselbe Antwort? Kleine Tippfehler und Mehrzahl zählen mit.
HZ.alike = function (a, b) {
  const x = HZ.fold(a), y = HZ.fold(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const s = x.replace(/ /g, ''), t = y.replace(/ /g, '');
  if (s === t) return true;
  const l = Math.min(s.length, t.length);
  if (l >= 4 && (s === t + 'n' || t === s + 'n' || s === t + 'en' || t === s + 'en' || s === t + 's' || t === s + 's' || s === t + 'e' || t === s + 'e')) return true;
  return l >= 5 && HZ.dist(s, t) <= (l >= 9 ? 2 : 1) && s[0] === t[0];
};

class Party extends HZ.Game {
  constructor(ids, opts) {
    super(ids, opts);
    this.bot = (this.opts.bot || []).slice();
    this.used = this.opts.used ? HZ.clone(this.opts.used) : {};
    delete this.opts.used;
    this.p = ids.map(() => ({ pts: 0 }));
    this.phase = '';
    this.ph = 0;
    this.limit = 0;
    this.hard = false;
    this.ask = [];
    this.in = {};
    this.tap = {};
    this.round = 0;
    this.rounds = 0;
  }
  here(i) { return !this.p[i].gone; }
  all() { return this.p.map((_, i) => i).filter(i => this.here(i)); }
  people() { return this.all().filter(i => !this.bot[i]); }
  // Neue Phase. o: { limit (ms), hard (Uhr läuft immer), ask (Plätze) }
  to(phase, o) {
    o = o || {};
    this.phase = phase;
    this.ph++;
    this.limit = o.limit || 0;
    this.hard = !!o.hard;
    this.dark = !!o.dark;                    // geheime Uhr: niemand sieht, wann sie abläuft
    this.ask = (o.ask || []).filter(i => this.here(i));
    this.in = {};
    this.tap = {};
    this.wait = 0;
  }
  open() { return this.ask.filter(i => this.here(i) && this.in[i] === undefined); }
  actors() { return this.over || this.wait ? [] : this.open().map(i => ({ i, must: true })); }
  put(i, val) {
    if (!this.ask.includes(i)) throw new Error('Du bist gerade nicht gefragt.');
    if (this.in[i] !== undefined) throw new Error('Deine Antwort steht schon.');
    this.in[i] = val;
    if (!this.open().length) this.full();
  }
  half() { return Math.max(1, Math.ceil(this.people().length / 2)); }
  // Weiter: Es geht los, sobald die Hälfte der Leute getippt hat
  more(i) {
    if (this.bot[i]) return;
    this.tap[i] = 1;
    if (Object.keys(this.tap).filter(k => this.here(+k)).length >= this.half()) this.timeUp();
  }
  do(i, a) {
    if (a.type === 'more') { if (!this.canMore(i)) throw new Error('Gleich.'); this.more(i); return; }
    this.play(i, a);
  }
  canMore() { return !this.ask.length; }
  timeUp() { this.wait = 0; this.full(); }
  // Jemand antwortet nicht mehr (Handy weg): die anderen warten nicht
  skip(i) { if (this.over || !this.ask.includes(i) || this.in[i] !== undefined) return; this.in[i] = null; if (!this.open().length && !this.wait) this.full(); }
  quit(i) {
    if (this.over || this.p[i].gone) return;
    this.p[i].gone = true;
    if (this.left) this.left(i);
    if (this.over) return;
    if (this.all().length < (this.least || 2)) { this.end(); return; }
    if (!this.wait && this.ask.length && !this.open().length) this.full();
    else if (!this.wait && !this.ask.length && Object.keys(this.tap).length >= this.half()) this.timeUp();
  }
  back(i) { if (!this.over) this.p[i].gone = false; }
  // Aus einem Vorrat ziehen, ohne dass sich etwas wiederholt
  draw(pool, key) {
    const u = this.used[key] = this.used[key] || [];
    let free = pool.map((_, k) => k).filter(k => !u.includes(k));
    if (!free.length) { u.length = 0; free = pool.map((_, k) => k); }
    const k = HZ.pick(free);
    u.push(k);
    return pool[k];
  }
  // Fragen nach Schärfe: zahm, frech, wild
  mild(c, l) { return !l ? c[0] : l === 1 ? c[0].slice(0, 20).concat(c[1]) : c[1].concat(c[2]); }
  // Vor dem Start schreibt jeder n eigene Sätze, die mit im Stapel landen
  collect(n) { this.own = []; this.need = n; this.to('eigene', { ask: this.all(), limit: 45000 + 45000 * n }); }
  write(i, a) {
    if (a.type !== 'eigene') return;
    const t = HZ.cleanText(a.x, 120);
    if (!t) throw new Error('Schreib etwas hinein.');
    if (!this.ask.includes(i) || (this.p[i].wrote || 0) >= this.need) throw new Error('Danke, das reicht.');
    this.own.push({ t, by: i });
    this.p[i].wrote = (this.p[i].wrote || 0) + 1;
    if (this.p[i].wrote >= this.need) this.put(i, 1); else this.ev('schrieb', { p: this.ids[i] });
  }
  // Nächster Satz: selbst geschriebene kommen bevorzugt dran
  take(pool, key) {
    const own = (this.own || []).filter(o => !o.used);
    if (own.length && HZ.random() < 0.65) { const o = HZ.pick(own); o.used = true; return { t: o.t, by: o.by }; }
    return { t: this.draw(pool, key), by: -1 };
  }
  add(i, n) { this.p[i].pts += n; }
  ranking() { return this.p.map((p, i) => ({ i, p: p.pts, g: p.gone ? 1 : 0 })).sort((a, b) => a.g - b.g || b.p - a.p || a.i - b.i); }
  unit(n) { return n === 1 ? 'Punkt' : 'Punkte'; }
  end(o) {
    const r = this.ranking(), info = {};
    for (const x of r) info[this.ids[x.i]] = `${x.p} ${this.unit(x.p)}`;
    this.finish(Object.assign({ order: r.map(x => this.ids[x.i]), info, winner: this.ids[r[0].i], loser: null }, o));
  }
  see() { return {}; }
  view(id, full) {
    const i = this.idx(id), b = this.base(i);
    b.turn = this.over || this.wait ? [] : this.open();
    return Object.assign(b, {
      hand: [], ph: this.ph, phase: this.phase, round: this.round, rounds: this.rounds, limit: this.dark ? 0 : this.limit,
      taps: Object.keys(this.tap).length, half: this.half(), tapped: !!this.tap[i],
      seats: this.p.map((p, k) => ({ id: this.ids[k], pts: p.pts, gone: !!p.gone, ask: this.ask.includes(k), done: this.ask.includes(k) && this.in[k] !== undefined && this.in[k] !== null })),
    }, this.see(i, full));
  }
}
HZ.Party = Party;

// Anmeldung mit den üblichen Vorgaben
HZ.party = function (def) {
  HZ.register(Object.assign({
    party: true, cat: 'party', together: true, options: [], max: 20, min: 3,
    legal: () => ({ play: {}, btn: [] }),
    // Eigene Eingaben sofort anzeigen, bis der Gastgeber antwortet
    predict: (v, a) => { if (a.type === 'more') { v.tapped = true; return v; } if (v.me >= 0 && v.seats[v.me].ask && !(def.soft && def.soft(v, a))) { v.seats[v.me].done = true; v.turn = v.turn.filter(i => i !== v.me); } if (def.guess) def.guess(v, a); return v; },
    bot: () => null,
  }, def));
};
})(globalThis.HZ);
