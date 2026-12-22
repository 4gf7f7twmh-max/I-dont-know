(function (HZ) {
'use strict';

// Ein Raum mit Mitspielern, Spielauswahl, Uhr und Computergegnern.
// Läuft im Browser des Gastgebers, beim Spiel gegen Computer lokal und auf dem Node-Server.
// out(id, msg) stellt eine Nachricht an genau ein Mitglied zu.

const MAX = 20;
const GRACE = 6000;          // so lange warten wir auf jemanden ohne Verbindung
const TEMPI = [0, 60, 30, 15];
// Wie lange Computergegner überlegen: Grundzeit, Zufall obendrauf, Mindestabstand zwischen zwei Zügen am Tisch, Dauer der Pausen
const BOT = [[2500, 1500, 2000, 1.35], [1600, 1100, 1450, 1], [750, 600, 650, 0.65]];
// Partyspiele: Tempo streckt oder kürzt die Zeit jeder Phase
const STRETCH = { 0: 0, 60: 1.7, 30: 1, 15: 0.65 };
const AVATARS = 24;
const NAMES = ['Kalle', 'Uschi', 'Atze', 'Moni', 'Horst', 'Renate', 'Manni', 'Trude', 'Ede', 'Gisela', 'Günni', 'Doris',
  'Keule', 'Biggi', 'Paule', 'Hilde', 'Rudi', 'Elli', 'Fiete', 'Mandy'];

HZ.SAYS = ['Prost!', 'Mach hinne!', 'Na warte.', 'Stark.', 'Autsch.', 'Reiner Zufall.', 'Tschüssikowski!', 'Wer mischt hier?', 'Du bluffst.', 'Noch eine Runde!'];
HZ.THROWS = ['tomate', 'rose', 'pantoffel', 'bier', 'torte', 'schneeball', 'huhn', 'eimer', 'konfetti', 'kuss', 'fisch', 'rolle'];
HZ.THROW_NAME = { tomate: 'Tomate', rose: 'Rose', pantoffel: 'Pantoffel', bier: 'Bier', torte: 'Torte', schneeball: 'Schneeball', huhn: 'Gummihuhn', eimer: 'Wassereimer', konfetti: 'Konfetti', kuss: 'Kussmund', fisch: 'Fisch', rolle: 'Klopapier' };

HZ.cleanName = function (n) {
  return String(n == null ? '' : n).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202f\u2066-\u2069<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim();
};

class Room {
  constructor(code, out, env) {
    this.code = code;
    this.out = out || (() => {});
    this.env = Object.assign({ now: () => Date.now(), set: (f, ms) => setTimeout(f, ms), clear: (t) => clearTimeout(t) }, env);
    this.members = [];       // { id, name, av, bot, on, off, auto, strikes, gone, w, l, n }
    this.host = null;
    this.gid = 'durak';
    this.opts = {};
    this.tempo = 30;
    this.speed = 1;          // Computergegner: 0 gemütlich, 1 normal, 2 flott
    this.lastAt = 0;         // wann zuletzt etwas am Tisch passiert ist, und durch wen
    this.lastBy = -1;
    this.game = null;
    this.no = 0;             // laufende Nummer der Partie
    this.log = [];           // [{ g, win, lose }]
    this.last = null;        // letzte Reihenfolge, für den Kartentausch bei Präsident
    this.blocked = [];
    this.q = 0;              // laufende Nummer der Zustände
    this.v = 1;              // Version der Raumdaten
    this.sent = new Map();   // was jedes Mitglied zuletzt bekommen hat
    this.due = { wait: 0, seat: {}, phase: null };
    this.used = {};          // schon gestellte Fragen und Aufgaben je Spiel
    this.intro = null;       // Erklärrunde vor dem Start
    this.abend = null;       // Spieleabend: { list, n (gespielte Spiele), pts, plus, who, wins, done }
    this.timer = null;
    this.onChange = null;    // nach jeder Änderung, zum Speichern
    this.onRemove = null;    // (id) jemand ist endgültig weg
    this.onEmpty = null;     // kein Mensch mehr da
    for (const g of HZ.order) {
      this.opts[g] = {};
      for (const o of HZ.games[g].options) this.opts[g][o.key] = o.def;
    }
  }

  // ---------- Mitglieder ----------
  member(id) { return this.members.find(m => m.id === id); }
  humans() { return this.members.filter(m => !m.bot && !m.gone); }
  running() { return !!(this.game && !this.game.over); }

  uniqueName(name, id) {
    const taken = (n) => this.members.some(m => m.id !== id && m.name.toLowerCase() === n.toLowerCase());
    let base = HZ.cleanName(name) || 'Gast', out = base;
    for (let k = 2; taken(out); k++) out = `${base.slice(0, 11)} ${k}`;
    return out;
  }
  freeAvatar(want) {
    const used = this.members.map(m => m.av);
    if (Number.isInteger(want) && want >= 0 && want < AVATARS && !used.includes(want)) return want;
    const free = Array.from({ length: AVATARS }, (_, k) => k).filter(k => !used.includes(k));
    return free.length ? HZ.pick(free) : HZ.rnd(AVATARS);
  }

  join(id, name, av) {
    if (this.blocked.includes(id)) throw new Error('Der Gastgeber hat dich aus dem Raum entfernt.');
    let m = this.member(id);
    if (!m) {
      if (this.members.length >= MAX) {
        const bot = this.members.find(x => x.bot && !this.inGame(x.id));
        if (!bot) throw new Error('Der Raum ist voll.');
        this.members.splice(this.members.indexOf(bot), 1);
      }
      m = { id, name: this.uniqueName(name, id), av: this.freeAvatar(av), bot: false, on: true, off: 0, auto: false, strikes: 0, gone: false, w: 0, l: 0, n: 0 };
      this.members.push(m);
      if (!this.member(this.host)) this.host = id;
      this.fx({ k: 'join', id });
    } else {
      m.on = true;
      m.gone = false;
      m.auto = false;
      m.strikes = 0;
      if (this.inGame(id) && this.game.back) this.game.back(this.game.idx(id));
    }
    this.sent.delete(id);
    this.v++;
    return m;
  }

  addBot() {
    if (this.members.length >= MAX) throw new Error('Der Raum ist voll.');
    const free = NAMES.filter(n => !this.members.some(m => m.name === n));
    let k = 1;
    while (this.member('bot' + k)) k++;
    const m = { id: 'bot' + k, name: free.length ? HZ.pick(free) : this.uniqueName('Kalle'), av: this.freeAvatar(), bot: true, on: true, off: 0, auto: true, strikes: 0, gone: false, w: 0, l: 0, n: 0 };
    this.members.push(m);
    this.v++;
    return m;
  }

  online(id, on) {
    const m = this.member(id);
    if (!m || m.bot || m.on === on) return;
    m.on = on;
    m.off = on ? 0 : this.env.now();
    if (on) this.sent.delete(id);
    this.v++;
    this.intros();
    this.flush();
  }

  // Haben alle die Erklärung gesehen, geht es los
  intros() {
    const i = this.intro;
    if (!i || this.running() || !this.humans().some(x => x.on) || !this.humans().every(x => !x.on || (x.seen && x.seen[i.g]))) return;
    try { this.start(); } catch (e) { this.intro = null; this.v++; }
  }

  inGame(id) { return this.running() && this.game.idx(id) >= 0; }

  // Wer mitten in der Partie geht, wird vom Computer zu Ende gespielt.
  drop(id) {
    const m = this.member(id);
    if (!m) return;
    if (this.inGame(id)) { m.gone = true; m.on = false; if (this.game.quit) { this.game.quit(this.game.idx(id)); this.settle(); } } else this.members.splice(this.members.indexOf(m), 1);
    this.sent.delete(id);
    this.v++;
    if (this.host === id) {
      const h = this.humans();
      const nx = h.find(x => x.on) || h[0];
      this.host = nx ? nx.id : null;
    }
    if (this.onRemove && !m.bot) this.onRemove(id);
    if (!this.humans().length) { this.close(); return; }
    this.intros();
    this.flush();
  }

  close() {
    this.closed = true;
    if (this.timer) this.env.clear(this.timer);
    this.timer = null;
    if (this.onEmpty) this.onEmpty();
  }

  // ---------- Partie ----------
  enough() {
    const G = HZ.games[this.gid], who = this.members.filter(m => !m.gone && (m.bot || m.on));
    if (who.length < G.min) throw new Error(`${G.name} braucht mindestens ${G.min} Leute. Hol einen Computergegner dazu.`);
  }
  start() {
    if (this.running()) throw new Error('Es läuft schon eine Partie.');
    const G = HZ.games[this.gid];
    this.enough();
    this.members = this.members.filter(m => !m.gone);
    let who = this.members.filter(m => m.bot || m.on);
    if (who.length > G.max) {
      // Zu viele: Menschen zuerst, und wer letztes Mal zugeschaut hat, ist jetzt dran.
      const rate = (m) => (m.bot ? 2 : 0) + (m.sat ? 0 : 1);
      const keep = who.slice().sort((a, b) => rate(a) - rate(b)).slice(0, G.max);
      who = who.filter(m => keep.includes(m));
    }
    for (const m of this.members) { m.sat = !who.includes(m); m.strikes = 0; }
    const ids = who.map(m => m.id), opts = HZ.clone(this.opts[this.gid] || {});
    this.intro = null;
    if (G.party) { opts.bot = who.map(m => !!m.bot); opts.used = this.used[this.gid]; }
    if (this.gid === 'praesident' && this.last && this.last.length === ids.length && ids.every(id => this.last.includes(id))) opts.prev = this.last.slice();
    this.game = new G.Engine(ids, opts);
    this.no++;
    this.due = { wait: 0, seat: {}, phase: null };
    this.v++;
    this.settle();
  }

  // Nach jedem Zug: Ist die Partie vorbei, kommen Sieg und Strich aufs Konto.
  settle() {
    const g = this.game;
    if (!g || !g.over || g.booked) return;
    g.booked = true;
    if (g.used) this.used[g.constructor.id] = g.used;
    const r = g.result || {};
    this.score(g, r);
    const team = (r.winners || [r.winner]).map(x => this.member(x)).filter(Boolean), w = team[0], l = this.member(r.loser);
    for (const x of team) x.w++;
    if (l) l.l++;
    this.last = this.gid === 'praesident' ? r.order.slice() : null;
    this.log.push({ g: g.constructor.id, win: r.side || (w ? w.name : ''), lose: l ? l.name : '' });
    if (this.log.length > 30) this.log.shift();
    this.members = this.members.filter(m => {
      if (m.gone) this.sent.delete(m.id);
      return !m.gone;
    });
    this.v++;
  }

  // Spieleabend: Punkte nach Platz, gleicher Punktestand heißt gleicher Platz. Das letzte Spiel zählt doppelt
  score(g, r) {
    const A = this.abend;
    if (!A || A.done || A.n >= A.list.length || !r.order) return;
    const x2 = A.list.length > 1 && A.n === A.list.length - 1 ? 2 : 1, own = {}, plus = {};
    let top = 0;
    if (HZ.games[g.constructor.id].party && g.p) for (const id of r.order) { const p = g.p[g.idx(id)]; own[id] = p && typeof p.pts === 'number' ? p.pts : 0; top = Math.max(top, own[id]); }
    r.order.forEach((id, k) => {
      const place = top > 0 ? r.order.filter(x => own[x] > own[id]).length : k;
      const n = (r.winners ? (r.winners.includes(id) ? 4 : 1) : id === r.loser && r.order.length > 1 ? 0 : [5, 3, 2][place] || 1) * x2, m = this.member(id);
      plus[id] = n;
      A.pts[id] = (A.pts[id] || 0) + n;
      if (m) A.who[id] = [m.name, m.av];
    });
    for (const id of r.winners || [r.winner]) if (id) A.wins[id] = (A.wins[id] || 0) + 1;
    A.plus = plus;
    A.last = g.constructor.id;
    A.n++;
    if (A.n < A.list.length) this.gid = A.list[A.n];
  }

  // ---------- Uhr ----------
  isAuto(m) { return !m || m.bot || m.gone || m.auto; }
  // Sind nur noch Computer am Zug, geht es im Zeitraffer weiter.
  pace() {
    const g = this.game;
    const seats = g.p || [];
    const alive = g.ids.some((id, i) => {
      const m = this.member(id);
      return m && !m.bot && !m.gone && !(seats[i] && seats[i].out);
    });
    return alive ? 1 : 0.4;
  }

  plan() {
    const g = this.game, now = this.env.now();
    if (!g || g.over) { this.due = { wait: 0, seat: {}, phase: null }; return; }
    if (HZ.games[g.constructor.id].party) { this.planParty(g, now); return; }
    if (g.wait) {
      if (!this.due.wait) this.due.wait = now + g.wait * BOT[this.speed][3] * this.pace();
      this.due.seat = {};
      return;
    }
    this.due.wait = 0;
    const old = this.due.seat, seat = {}, pace = this.pace(), B = BOT[this.speed], bots = g.ids.filter(id => this.isAuto(this.member(id))).length;
    // Zwischen zwei Zügen bleibt Zeit zum Hinschauen. Spielen alle gleichzeitig, darf es dichter werden.
    const gap = (HZ.games[g.constructor.id].together ? Math.min(B[2] * 0.4, 4000 / Math.max(1, bots)) : B[2]) * pace;
    for (const a of g.actors()) {
      const m = this.member(g.ids[a.i]), was = old[a.i];
      const kind = this.isAuto(m) ? 'bot' : !m.on ? 'off' : 'human';
      const mark = kind + (a.must ? 'm' : a.quick ? 'q' : 'i');
      if (was && was.mark === mark && !(was.at === Infinity && was.k !== g.k)) { if (kind === 'bot') was.at = Math.max(was.at, this.lastAt + gap); seat[a.i] = was; continue; }
      let ms = Infinity, limit = 0;
      if (kind === 'bot') ms = Math.max((B[0] + HZ.random() * B[1]) * (a.must ? 1 : a.quick ? 0.85 : 1.3) * (this.lastBy === a.i ? 0.75 : 1) * pace, this.lastAt + gap - now);
      else if (kind === 'off') ms = a.idle ? Infinity : Math.max(400, m.off + GRACE - now);
      else if (this.tempo && a.must) ms = limit = this.tempo * 1000;
      else if (this.tempo && a.quick) ms = limit = Math.min(10000, Math.max(5000, this.tempo * 333));
      seat[a.i] = { mark, kind, at: now + ms, limit, k: g.k };
    }
    this.due.seat = seat;
  }

  planParty(g, now) {
    const D = this.due, G = HZ.games[g.constructor.id];
    if (g.wait) { if (!D.wait) D.wait = now + g.wait; D.seat = {}; D.phase = null; return; }
    D.wait = 0;
    const f = g.hard ? 1 : STRETCH[this.tempo], lim = Math.round((g.limit || 0) * f);
    if (!D.phase || D.phase.no !== g.ph || D.phase.raw !== g.limit) { D.phase = { no: g.ph, raw: g.limit, limit: lim, at: lim ? now + lim : Infinity }; D.seat = {}; }
    const old = D.seat, seat = {};
    for (const a of g.actors()) {
      const m = this.member(g.ids[a.i]), was = old[a.i], kind = !m || m.bot || m.gone ? 'bot' : !m.on ? 'off' : 'human';
      if (was && was.kind === kind) { seat[a.i] = was; continue; }
      let ms = Infinity;
      if (kind === 'bot') { const [t, r] = G.think || [1600, 3800]; ms = (t + HZ.random() * r) * BOT[this.speed][3]; if (lim) ms = Math.min(ms, lim * (0.45 + HZ.random() * 0.4)); } else if (kind === 'off') ms = Math.max(400, m.off + 14000 - now);
      seat[a.i] = { kind, at: now + ms, limit: 0, k: g.k };
    }
    D.seat = seat;
  }

  arm() {
    if (this.timer) this.env.clear(this.timer);
    this.timer = null;
    if (this.closed || !this.game || this.game.over) return;
    let at = this.due.wait || Infinity;
    for (const i in this.due.seat) at = Math.min(at, this.due.seat[i].at);
    if (this.due.phase) at = Math.min(at, this.due.phase.at);
    if (at === Infinity) return;
    this.timer = this.env.set(() => { this.timer = null; this.tick(); }, Math.max(0, at - this.env.now()));
  }

  tick() {
    const g = this.game, now = this.env.now() + 2;
    if (this.closed || !g || g.over) return;
    let changed = false;
    if (g.wait) {
      if (this.due.wait && this.due.wait <= now) { this.due.wait = 0; g.advance(); this.lastAt = this.env.now(); this.lastBy = -1; changed = true; }
    } else if (this.due.phase && this.due.phase.no === g.ph && this.due.phase.at <= now) { this.due.phase = null; g.timeUp(); changed = true; } else {
      for (const a of g.actors()) {
        const d = this.due.seat[a.i];
        if (!d || d.at > now) continue;
        if (this.playFor(a, d)) { changed = true; break; }
      }
    }
    if (changed) { this.settle(); this.flush(); } else { this.plan(); this.arm(); }
  }

  // Zug für Computergegner, Abwesende und Leute, deren Zeit um ist
  playFor(a, d) {
    const g = this.game, G = HZ.games[g.constructor.id], id = g.ids[a.i], m = this.member(id);
    delete this.due.seat[a.i];
    if (G.party) {
      const b = d.kind === 'bot' ? G.bot(HZ.clone(g.view(id)), g) : null;
      if (b && b.later) { this.due.seat[a.i] = Object.assign({}, d, { at: this.env.now() + b.later }); return false; }
      if (b) { try { g.act(id, b); return true; } catch (e) { /* dann eben gar nichts */ } }
      g.skip(a.i);
      return true;
    }
    if (d.kind === 'human' && m && a.must) {
      m.strikes++;
      if (m.strikes >= 2) { m.auto = true; this.v++; }
      this.fx({ k: 'slow', id, auto: m.auto });
    }
    const v = HZ.clone(g.view(id));
    const tries = [];
    if (d.kind === 'human' && a.quick) tries.push({ type: 'pass' });
    const b = G.bot(v);
    if (b) tries.push(b);
    if (a.must) {
      const L = G.legal(v);
      for (const c in L.play) for (const mv of L.play[c]) if (!mv.any && !mv.group) tries.push(mv.wish === '?' ? Object.assign({}, mv, { wish: 'S' }) : mv);
      for (const t of L.btn) tries.push({ type: t });
    }
    for (const t of tries) {
      try { g.act(id, t); this.lastAt = this.env.now(); this.lastBy = a.i; return true; } catch (e) { /* nächster Versuch */ }
    }
    // Nichts zu tun, bis sich am Tisch etwas ändert
    this.due.seat[a.i] = Object.assign({}, d, { at: a.must ? this.env.now() + 1500 : Infinity, k: g.k });
    return false;
  }

  // ---------- Nachrichten ----------
  info() {
    return {
      code: this.code, host: this.host, gid: this.gid, opts: this.opts, tempo: this.tempo, speed: this.speed, no: this.no, log: this.log.slice(-12), intro: this.intro, abend: this.abend,
      members: this.members.map(m => ({ id: m.id, name: m.name, av: m.av, bot: m.bot, on: !!m.on, auto: !m.bot && !!m.auto, gone: !!m.gone, w: m.w, l: m.l })),
    };
  }

  send(id) {
    const m = this.member(id);
    if (!m || m.bot || m.gone) return;
    const s = this.sent.get(id), msg = { t: 's', q: this.q, v: this.v, ack: m.n };
    if (!s || s.v !== this.v) msg.r = this.info();
    const g = this.game;
    if (g) {
      const full = !s || s.no !== this.no || !s.v, view = Object.assign({}, g.view(id, full));
      const from = s ? (s.no === this.no ? s.k : 0) : g.k;
      view.ev = view.ev.filter(e => e.k > from);
      view.no = this.no;
      view.k = g.k;
      msg.g = view;
      const now = this.env.now(), left = {};
      for (const i in this.due.seat) { const d = this.due.seat[i]; if (d.limit) left[i] = [Math.max(0, Math.round(d.at - now)), d.limit]; }
      if (this.due.phase && this.due.phase.limit && !g.dark) left.all = [Math.max(0, Math.round(this.due.phase.at - now)), this.due.phase.limit];
      msg.left = left;
    }
    this.sent.set(id, { v: this.v, no: this.no, k: g ? g.k : 0 });
    this.out(id, msg);
  }

  flush() {
    if (this.closed) return;
    this.q++;
    this.plan();
    for (const m of this.members.slice()) if (m.on) this.send(m.id);
    this.arm();
    if (this.onChange) this.onChange();
  }

  fx(data) {
    const msg = Object.assign({ t: 'fx' }, data);
    for (const m of this.members) if (!m.bot && m.on && !m.gone) this.out(m.id, msg);
  }

  needHost(id) { if (this.host !== id) throw new Error('Das darf nur der Gastgeber.'); }
  needPause() { if (this.running()) throw new Error('Das geht erst nach der Partie.'); }

  handle(id, msg) {
    const m = this.member(id);
    if (!m || m.gone) throw new Error('Du bist nicht in diesem Raum.');
    switch (msg.t) {
      case 'act': {
        const n = +msg.n || 0;
        if (n && n <= m.n) { this.send(id); return; }       // schon verarbeitet, die Antwort ging verloren
        if (n) m.n = n;
        if (!this.game) throw new Error('Es läuft keine Partie.');
        if (m.auto) { m.auto = false; this.v++; }
        m.strikes = 0;
        const i = this.game.idx(id);
        this.game.act(id, msg.a && typeof msg.a === 'object' ? msg.a : {});
        delete this.due.seat[i];
        this.lastAt = this.env.now();
        this.lastBy = i;
        this.settle();
        break;
      }
      case 'ink': {
        // Striche beim Zeichnen: gehen sofort an alle weiter, ohne den ganzen Stand zu verschicken
        const g = this.game, i = g ? g.idx(id) : -1, o = g && g.ink && i >= 0 ? g.ink(i, msg) : null;
        if (!o) return;
        const out = Object.assign({ t: 'fx', k: 'ink', r: g.round, n: g.inkN }, o);
        for (const x of this.members) if (!x.bot && x.on && !x.gone && x.id !== id) this.out(x.id, out);
        if (this.onChange && this.env.now() - (this.inkAt || 0) > 2500) { this.inkAt = this.env.now(); this.onChange(); }
        return;
      }
      case 'sync':
        // Dem Gerät fehlen Nachrichten: Raumdaten und alle verpassten Ereignisse noch einmal
        if (msg.no === this.no && this.game && Number.isInteger(msg.k)) this.sent.set(id, { v: 0, no: this.no, k: msg.k });
        else this.sent.delete(id);
        this.send(id);
        return;
      case 'back':
        if (!m.auto) return;
        m.auto = false;
        m.strikes = 0;
        this.v++;
        break;
      case 'me':
        if (msg.name !== undefined) m.name = this.uniqueName(msg.name, id);
        if (Number.isInteger(msg.av) && msg.av >= 0 && msg.av < AVATARS) m.av = msg.av;
        this.v++;
        break;
      case 'game':
        this.needHost(id);
        this.needPause();
        if (!HZ.games[msg.g]) return;
        this.gid = msg.g;
        if (this.abend) { if (this.abend.n < this.abend.list.length) this.abend.list[this.abend.n] = msg.g; else this.abend = null; }
        this.game = null;
        this.intro = null;
        this.v++;
        break;
      case 'abend': {
        // Spieleabend anlegen oder beenden
        this.needHost(id);
        this.needPause();
        const list = (Array.isArray(msg.list) ? msg.list : []).filter(g => HZ.games[g]).slice(0, 9);
        this.abend = list.length ? { list, n: 0, pts: {}, plus: null, who: {}, wins: {}, done: false, last: '' } : null;
        if (list.length) this.gid = list[0];
        this.game = null;
        this.intro = null;
        this.v++;
        break;
      }
      case 'opt': {
        this.needHost(id);
        const G = HZ.games[msg.g];
        const o = G && G.options.find(x => x.key === msg.key);
        if (!o) return;
        if (o.choices) { if (!Number.isInteger(msg.val) || !o.choices[msg.val]) return; this.opts[msg.g][msg.key] = msg.val; } else this.opts[msg.g][msg.key] = !!msg.on;
        this.v++;
        break;
      }
      case 'tempo':
        this.needHost(id);
        if (!TEMPI.includes(msg.s)) return;
        this.tempo = msg.s;
        this.due.seat = {};
        this.due.phase = null;
        this.v++;
        break;
      case 'speed':
        this.needHost(id);
        if (!BOT[msg.s]) return;
        this.speed = msg.s;
        this.v++;
        break;
      case 'bot':
        this.needHost(id);
        this.addBot();
        break;
      case 'mix':
        this.needHost(id);
        this.needPause();
        HZ.shuffle(this.members);
        this.v++;
        break;
      case 'kick': {
        this.needHost(id);
        const x = this.member(msg.id);
        if (!x || x.id === id) return;
        if (!x.bot) {
          this.blocked.push(x.id);
          this.out(x.id, { t: 'bye', msg: 'Der Gastgeber hat dich aus dem Raum entfernt.' });
        }
        this.drop(x.id);
        return;
      }
      case 'start':
        this.needHost(id);
        if (this.abend && this.abend.n >= this.abend.list.length) {
          // Letztes Spiel vorbei: erst die Siegerehrung, danach geht es ohne Abend weiter
          if (!this.abend.done && !this.running()) { this.abend.done = true; this.v++; break; }
          this.abend = null;
          this.v++;
        }
        // Wer das Spiel noch nicht kennt, bekommt es erst erklärt
        if (msg.intro && !this.intro && !this.running() && this.humans().some(x => x.on && !(x.seen && x.seen[this.gid]))) {
          this.enough();
          this.game = null;
          this.intro = { g: this.gid, ok: [] };
          this.v++;
          break;
        }
        this.start();
        break;
      case 'seen':
        // Das Gerät meldet, welche Spiele hier schon erklärt wurden
        m.seen = m.seen || {};
        for (const g of Array.isArray(msg.list) ? msg.list.slice(0, 60) : []) if (HZ.games[g]) m.seen[g] = 1;
        return;
      case 'ready': {
        m.seen = m.seen || {};
        if (this.intro) m.seen[this.intro.g] = 1;
        if (!this.intro || this.intro.ok.includes(id)) return;
        this.intro.ok.push(id);
        this.v++;
        this.intros();
        break;
      }
      case 'skip':
        // Der Gastgeber drückt aufs Tempo, wenn jemand eingeschlafen ist
        this.needHost(id);
        if (!this.running() || !this.game.timeUp) return;
        if (this.game.wait) { this.due.wait = 0; this.game.advance(); } else this.game.timeUp();
        this.settle();
        break;
      case 'stop':
        // Poker und Blackjack werden sofort abgerechnet, andere Spiele ohne Wertung abgebrochen
        this.needHost(id);
        if (!this.running()) return;
        if (this.game.stop) { this.game.stop(); this.settle(); } else { this.game = null; this.members = this.members.filter(x => !x.gone); this.v++; }
        break;
      case 'lobby':
        this.needHost(id);
        this.needPause();
        this.game = null;
        this.intro = null;
        if (this.abend && this.abend.done) this.abend = null;
        this.v++;
        break;
      case 'say':
      case 'throw': {
        const now = this.env.now();
        if (now - (m.said || 0) < 600) return;
        m.said = now;
        if (msg.t === 'say' && HZ.SAYS[msg.k]) this.fx({ k: 'say', id, n: msg.k });
        if (msg.t === 'throw' && HZ.THROWS[msg.k] && this.member(msg.to)) this.fx({ k: 'throw', id, to: msg.to, n: msg.k });
        return;
      }
      case 'leave':
        this.out(id, { t: 'left' });
        this.drop(id);
        return;
      default: return;
    }
    this.flush();
  }

  // ---------- Speichern und Übergeben ----------
  toJSON() {
    const { code, host, gid, opts, tempo, speed, game, no, log, last, blocked, q, v, used, intro, abend } = this;
    const D = this.due.phase, clock = D && D.limit ? { no: D.no, raw: D.raw, limit: D.limit, rest: Math.max(0, D.at - this.env.now()) } : null;
    return { code, host, gid, opts, tempo, speed, game, no, log, last, blocked, q, v, used, intro, abend, clock, g: game ? game.constructor.id : null,
      members: this.members.map(m => { const c = Object.assign({}, m); delete c.said; return c; }) };
  }
  static restore(d, out, env) {
    const r = new Room(d.code, out, env);
    if (d.speed !== undefined) r.speed = d.speed;
    if (d.used) r.used = HZ.clone(d.used);
    if (d.intro) r.intro = HZ.clone(d.intro);
    if (d.abend) r.abend = HZ.clone(d.abend);
    for (const k of ['host', 'gid', 'tempo', 'no', 'log', 'last', 'blocked', 'q', 'v', 'members']) r[k] = HZ.clone(d[k] === undefined ? null : d[k]);
    for (const g in d.opts) if (r.opts[g]) Object.assign(r.opts[g], d.opts[g]);
    r.game = d.game ? HZ.restoreGame(d.g, HZ.clone(d.game)) : null;
    const now = r.env.now();
    // Die laufende Phase behält ihre Restzeit
    if (d.clock && r.game) r.due.phase = { no: d.clock.no, raw: d.clock.raw, limit: d.clock.limit, at: now + d.clock.rest };
    for (const m of r.members) if (!m.bot) { m.on = false; m.off = now; }
    r.v++;
    // Großer Sprung, damit die Gäste diesen Stand annehmen, auch wenn sie schon weiter waren
    r.q = (r.q || 0) + 1000;
    return r;
  }
}

Room.MAX = MAX;
Room.TEMPI = TEMPI;
Room.AVATARS = AVATARS;
HZ.Room = Room;
})(globalThis.HZ);
