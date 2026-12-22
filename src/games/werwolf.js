(function (HZ) {
'use strict';

// Werwolf: Nachts schlagen die Wölfe zu, tagsüber sucht das Dorf die Schuldigen.
const ROLE = { w: 'Werwolf', s: 'Seherin', n: 'Nachtwächter', f: 'Förster', d: 'Dorfbewohner' };
class Werwolf extends HZ.Party {
  constructor(ids, opts) {
    super(ids, opts);
    const n = ids.length, wolves = n <= 6 ? 1 : n <= 9 ? 2 : n <= 13 ? 3 : n <= 17 ? 4 : 5, r = Array(wolves).fill('w').concat(['s']);
    if (n >= 6) r.push('n');
    if (n >= 8) r.push('f');
    while (r.length < n) r.push('d');
    HZ.shuffle(r);
    this.p.forEach((p, i) => { p.r = r[i]; p.out = false; p.end = ''; p.seen = []; p.last = -1; p.hit = 0; });
    this.night = 0;
    this.say = null;
    this.vote = {};
    this.least = 1;
    this.to('rolle', { ask: this.all(), limit: 30000 });
  }
  alive() { return this.all().filter(i => !this.p[i].out); }
  wolves() { return this.alive().filter(i => this.p[i].r === 'w'); }
  done() {
    const w = this.wolves().length, a = this.alive().length;
    if (!w) { this.win('d'); return true; }
    if (w * 2 >= a) { this.win('w'); return true; }
    return false;
  }
  win(side) {
    this.side = side;
    const team = this.p.map((p, i) => i).filter(i => (this.p[i].r === 'w') === (side === 'w')), rest = this.p.map((_, i) => i).filter(i => !team.includes(i)), key = (i) => (this.p[i].out || this.p[i].gone ? 1 : 0);
    const order = team.sort((a, b) => key(a) - key(b)).concat(rest.sort((a, b) => key(a) - key(b))), info = {};
    for (const i of order) info[this.ids[i]] = `${ROLE[this.p[i].r]}, ${this.p[i].end || (this.p[i].gone ? 'ist gegangen' : 'hat überlebt')}`;
    const w = team.filter(i => !this.p[i].gone).map(i => this.ids[i]);
    this.finish({ order: order.map(i => this.ids[i]), info, winner: w[0] || this.ids[team[0]], winners: w, loser: null, side: side === 'w' ? 'die Werwölfe' : 'das Dorf', team: side });
  }
  dusk() {
    if (this.done()) return;
    this.night++;
    this.vote = {};
    this.to('nacht', { ask: this.alive(), limit: 50000 });
    this.ev('nacht', { n: this.night });
  }
  play(i, a) {
    if (this.phase === 'rolle') { if (a.type === 'ok') this.put(i, 1); return; }
    if (this.p[i].out && this.phase !== 'schuss') throw new Error('Du bist raus. Die Toten schweigen.');
    if (this.phase === 'nacht') {
      if (a.type !== 'wer') return;
      const k = this.idx(a.x), r = this.p[i].r;
      if (k < 0 || !this.here(k) || this.p[k].out) throw new Error('Tipp jemanden an, der noch lebt.');
      if (r === 'w' && this.p[k].r === 'w') throw new Error('Das ist einer von euch.');
      if (r !== 'n' && k === i) throw new Error('Nicht dich selbst.');
      if (r === 'n' && k === this.p[i].last) throw new Error('Nicht zweimal hintereinander dieselbe Person.');
      if (r === 's' && this.p[i].seen.some(x => x.i === k)) throw new Error('Das weißt du schon.');
      this.put(i, k);
      return;
    }
    if (this.phase === 'tag') {
      if (this.in[i] !== undefined) throw new Error('Deine Stimme steht fest.');
      if (a.type === 'zeig') { const k = this.idx(a.x); if (k < 0 || !this.here(k) || this.p[k].out || k === i) throw new Error('Tipp jemanden an, der noch lebt.'); if (this.vote[i] === k) return; this.vote[i] = k; this.ev('zeig', { p: this.ids[i], to: this.ids[k] }); } else if (a.type === 'fest') { this.put(i, 1); } else if (a.type === 'nix') { delete this.vote[i]; this.put(i, 0); }
      return;
    }
    if (this.phase === 'schuss') { if (i !== this.shot || a.type !== 'wer') throw new Error('Der Förster entscheidet.'); const k = this.idx(a.x); if (k < 0 || !this.here(k) || this.p[k].out || k === i) throw new Error('Tipp jemanden an, der noch lebt.'); this.put(i, k); }
  }
  kill(i, how) { this.p[i].out = true; this.p[i].end = how; }
  full() {
    if (this.phase === 'rolle') { this.dusk(); return; }
    if (this.phase === 'nacht') { this.dawn(); return; }
    if (this.phase === 'tag') { this.judge(); return; }
    if (this.phase === 'schuss') {
      const k = this.in[this.shot], from = this.shot;
      if (Number.isInteger(k)) { this.kill(k, 'vom Förster mitgenommen'); this.say = { t: 'schuss', by: from, i: k, r: this.p[k].r }; this.to('danach'); this.ev('tot', { p: this.ids[k], r: this.p[k].r, how: 'schuss' }); this.wait = 5200; } else this.after();
      return;
    }
  }
  dawn() {
    const pick = this.in, count = {};
    for (const i of this.wolves()) if (Number.isInteger(pick[i])) count[pick[i]] = (count[pick[i]] || 0) + 1;
    const most = Math.max(0, ...Object.values(count)), top = Object.keys(count).filter(k => count[k] === most).map(Number), prey = top.length ? HZ.pick(top) : -1;
    let safe = -1;
    for (const i of this.alive()) {
      const p = this.p[i], k = pick[i];
      if (!Number.isInteger(k)) continue;
      if (p.r === 's') p.seen.push({ i: k, w: this.p[k].r === 'w', n: this.night });
      if (p.r === 'n') { safe = k; p.last = k; }
      if (p.r !== 'w' && this.p[k].r === 'w') p.hit++;
    }
    this.shot = -1;
    this.nxt = 'tag';
    const dead = prey >= 0 && prey !== safe ? prey : -1;
    if (dead >= 0) this.kill(dead, `in Nacht ${this.night} gefressen`);
    this.say = { t: 'morgen', i: dead, r: dead >= 0 ? this.p[dead].r : '', safe: prey >= 0 && prey === safe };
    this.to('morgen');
    this.ev('morgen', { p: dead >= 0 ? this.ids[dead] : null, r: this.say.r, safe: this.say.safe });
    this.wait = 6500;
    if (dead >= 0 && this.p[dead].r === 'f') this.shot = dead;
  }
  step() {
    if ((this.phase === 'morgen' || this.phase === 'urteil') && this.shot >= 0 && this.here(this.shot) && this.alive().length) { this.to('schuss', { ask: [this.shot], limit: 30000 }); this.ev('schuss', { p: this.ids[this.shot] }); return; }
    this.after();
  }
  after() {
    this.shot = -1;
    if (this.done()) return;
    if (this.nxt === 'tag') { this.vote = {}; this.to('tag', { ask: this.alive(), limit: [75000, 150000, 300000][this.opts.zeit === undefined ? 1 : this.opts.zeit] }); this.ev('tag', {}); } else this.dusk();
  }
  judge() {
    const by = {};
    for (const i of this.alive()) if (Number.isInteger(this.vote[i]) && this.here(this.vote[i])) (by[this.vote[i]] = by[this.vote[i]] || []).push(i);
    const most = Math.max(0, ...Object.values(by).map(b => b.length)), top = Object.keys(by).filter(k => by[k].length === most).map(Number), k = top.length === 1 ? top[0] : -1;
    this.shot = -1;
    this.nxt = 'nacht';
    if (k >= 0) { this.kill(k, `an Tag ${this.night} verurteilt`); if (this.p[k].r === 'f') this.shot = k; }
    this.say = { t: 'urteil', i: k, r: k >= 0 ? this.p[k].r : '', tie: top.length > 1, n: most };
    this.to('urteil');
    this.ev('urteil', { p: k >= 0 ? this.ids[k] : null, r: this.say.r, tie: top.length > 1 });
    this.wait = 6000;
  }
  left() { if (!this.wait) this.done(); }
  // Wer weg ist, stimmt nicht mit ab
  see(i) {
    const p = i >= 0 ? this.p[i] : null, ghost = !p || p.out || this.over, day = this.phase === 'tag' || this.phase === 'urteil', wolf = p && p.r === 'w';
    return {
      role: p ? p.r : '', night: this.night, out: this.p.map(x => x.out ? 1 : 0), known: this.p.map((x, k) => (x.out || (p && (p.out || k === i || (wolf && x.r === 'w'))) || this.over ? x.r : '')), ends: this.p.map(x => (x.out ? x.end : '')),
      seen: p ? p.seen : [], votes: day ? this.vote : {}, pack: wolf && this.phase === 'nacht' ? Object.fromEntries(this.wolves().filter(k => Number.isInteger(this.in[k])).map(k => [k, this.in[k]])) : {},
      my: p && this.phase === 'nacht' && Number.isInteger(this.in[i]) ? this.in[i] : -1, last: p && p.r === 'n' ? p.last : -1, say: this.say, shot: this.phase === 'schuss' ? this.shot : -1, count: this.roles(), ghost: !!ghost, dream: this.over ? this.p.map(x => x.hit) : null,
    };
  }
  roles() { const c = {}; for (const p of this.p) c[p.r] = (c[p.r] || 0) + 1; return c; }
}
Werwolf.ROLE = ROLE;
HZ.ROLE = ROLE;
HZ.party({
  id: 'werwolf', name: 'Werwolf', cat: 'party', min: 5, max: 20, Engine: Werwolf, think: [3200, 6500],
  short: 'Nachts jagen die Wölfe, am Tag sucht das Dorf die Schuldigen. Traut keinem.',
  options: [
    { key: 'zeit', name: 'Redezeit', def: 1, choices: [['Kurze Tage', '75 Sekunden zum Reden'], ['Normale Tage', 'Zweieinhalb Minuten zum Reden'], ['Lange Tage', 'Fünf Minuten zum Reden']] },
  ],
  rules: [
    'Jeder bekommt heimlich eine Rolle. Das Handy ist der Spielleiter, alle können mitspielen.',
    'Nachts tippt jeder jemanden an, auch die Dorfbewohner. So verrät sich keiner durch Tippen.',
    'Die Werwölfe wählen ein Opfer. Sie sehen, wer noch Wolf ist und wen die anderen Wölfe nehmen.',
    'Die Seherin erfährt jede Nacht von einer Person, ob sie ein Werwolf ist.',
    'Der Nachtwächter beschützt eine Person vor den Wölfen, aber nie zweimal hintereinander dieselbe.',
    'Trifft es den Förster, nimmt er noch jemanden mit.',
    'Am Tag wird geredet. Tipp jemanden an, um auf ihn zu zeigen, und leg dich dann fest. Wer allein die meisten Stimmen hat, fliegt raus. Bei Gleichstand passiert nichts.',
    'Das Dorf gewinnt, wenn alle Wölfe raus sind. Die Wölfe gewinnen, sobald sie die Hälfte der Lebenden sind.',
    'Wer raus ist, sieht alle Rollen und schweigt.',
  ],
  soft: (v, a) => a.type === 'zeig',
  guess: (v, a) => { if (a.type === 'zeig') v.votes[v.me] = v.seats.findIndex(s => s.id === a.x); if (a.type === 'wer') v.my = v.seats.findIndex(s => s.id === a.x); },
  bot: (v) => {
    const live = v.seats.map((s, i) => i).filter(i => !v.out[i] && !v.seats[i].gone && i !== v.me), id = (i) => v.seats[i].id, wolf = (i) => v.known[i] === 'w';
    if (v.phase === 'rolle') return { type: 'ok' };
    if (v.phase === 'nacht') {
      if (v.role === 'w') { const p = Object.values(v.pack); const prey = live.filter(i => !wolf(i)); return prey.length ? { type: 'wer', x: id(p.length ? HZ.pick(p) : HZ.pick(prey)) } : null; }
      if (v.role === 's') { const l = live.filter(i => !v.seen.some(s => s.i === i)); return l.length ? { type: 'wer', x: id(HZ.pick(l)) } : null; }
      if (v.role === 'n') { const l = live.concat([v.me]).filter(i => i !== v.last); return l.length ? { type: 'wer', x: id(HZ.pick(l)) } : null; }
      return live.length ? { type: 'wer', x: id(HZ.pick(live)) } : null;
    }
    if (v.phase === 'schuss') { const l = live.filter(i => i !== v.shot); return l.length ? { type: 'wer', x: id(HZ.pick(l)) } : null; }
    if (v.phase === 'tag') {
      const mine = v.votes[v.me];
      if (mine !== undefined && HZ.random() < 0.65) return { type: 'fest' };
      const c = {};
      for (const k in v.votes) if (+k !== v.me) c[v.votes[k]] = (c[v.votes[k]] || 0) + 1;
      const known = v.role === 's' ? v.seen.filter(s => s.w && live.includes(s.i)).map(s => s.i) : [], clean = v.role === 's' ? v.seen.filter(s => !s.w).map(s => s.i) : [];
      let l = live.filter(i => !clean.includes(i) && !(v.role === 'w' && wolf(i)));
      if (known.length) l = known; else { const hot = l.filter(i => c[i]); if (hot.length && HZ.random() < 0.6) l = hot; }
      return l.length ? { type: 'zeig', x: id(HZ.pick(l)) } : { type: 'nix' };
    }
    return null;
  },
});
})(globalThis.HZ);
