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
const AVATARS = 12;
const NAMES = ['Kalle', 'Uschi', 'Atze', 'Moni', 'Horst', 'Renate', 'Manni', 'Trude', 'Ede', 'Gisela', 'Günni', 'Doris',
  'Keule', 'Biggi', 'Paule', 'Hilde', 'Rudi', 'Elli', 'Fiete', 'Mandy'];

HZ.SAYS = ['Prost!', 'Mach hinne!', 'Na warte.', 'Stark.', 'Autsch.', 'Reiner Zufall.', 'Tschüssikowski!', 'Wer mischt hier?', 'Du bluffst.', 'Noch eine Runde!'];
HZ.THROWS = ['tomate', 'rose', 'pantoffel', 'bier'];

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
    this.due = { wait: 0, seat: {} };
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
    this.flush();
  }

  inGame(id) { return this.running() && this.game.idx(id) >= 0; }

  // Wer mitten in der Partie geht, wird vom Computer zu Ende gespielt.
  drop(id) {
    const m = this.member(id);
    if (!m) return;
    if (this.inGame(id)) { m.gone = true; m.on = false; } else this.members.splice(this.members.indexOf(m), 1);
    this.sent.delete(id);
    this.v++;
    if (this.host === id) {
      const h = this.humans();
      const nx = h.find(x => x.on) || h[0];
      this.host = nx ? nx.id : null;
    }
    if (this.onRemove && !m.bot) this.onRemove(id);
    if (!this.humans().length) { this.close(); return; }
    this.flush();
  }

  close() {
    this.closed = true;
    if (this.timer) this.env.clear(this.timer);
    this.timer = null;
    if (this.onEmpty) this.onEmpty();
  }

  // ---------- Partie ----------
  start() {
    if (this.running()) throw new Error('Es läuft schon eine Partie.');
    const G = HZ.games[this.gid];
    this.members = this.members.filter(m => !m.gone);
    let who = this.members.filter(m => m.bot || m.on);
    if (who.length < G.min) throw new Error(`${G.name} braucht mindestens ${G.min} Leute. Hol einen Computergegner dazu.`);
    if (who.length > G.max) {
      // Zu viele: Menschen zuerst, und wer letztes Mal zugeschaut hat, ist jetzt dran.
      const rate = (m) => (m.bot ? 2 : 0) + (m.sat ? 0 : 1);
      const keep = who.slice().sort((a, b) => rate(a) - rate(b)).slice(0, G.max);
      who = who.filter(m => keep.includes(m));
    }
    for (const m of this.members) { m.sat = !who.includes(m); m.strikes = 0; }
    const ids = who.map(m => m.id), opts = HZ.clone(this.opts[this.gid] || {});
    if (this.gid === 'praesident' && this.last && this.last.length === ids.length && ids.every(id => this.last.includes(id))) opts.prev = this.last.slice();
    this.game = new G.Engine(ids, opts);
    this.no++;
    this.due = { wait: 0, seat: {} };
    this.v++;
    this.settle();
  }

  // Nach jedem Zug: Ist die Partie vorbei, kommen Sieg und Strich aufs Konto.
  settle() {
    const g = this.game;
    if (!g || !g.over || g.booked) return;
    g.booked = true;
    const r = g.result || {};
    const w = this.member(r.winner), l = this.member(r.loser);
    if (w) w.w++;
    if (l) l.l++;
    this.last = this.gid === 'praesident' ? r.order.slice() : null;
    this.log.push({ g: g.constructor.id, win: w ? w.name : '', lose: l ? l.name : '' });
    if (this.log.length > 30) this.log.shift();
    this.members = this.members.filter(m => {
      if (m.gone) this.sent.delete(m.id);
      return !m.gone;
    });
    this.v++;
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
    if (!g || g.over) { this.due = { wait: 0, seat: {} }; return; }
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

  arm() {
    if (this.timer) this.env.clear(this.timer);
    this.timer = null;
    if (this.closed || !this.game || this.game.over) return;
    let at = this.due.wait || Infinity;
    for (const i in this.due.seat) at = Math.min(at, this.due.seat[i].at);
    if (at === Infinity) return;
    this.timer = this.env.set(() => { this.timer = null; this.tick(); }, Math.max(0, at - this.env.now()));
  }

  tick() {
    const g = this.game, now = this.env.now() + 2;
    if (this.closed || !g || g.over) return;
    let changed = false;
    if (g.wait) {
      if (this.due.wait && this.due.wait <= now) { this.due.wait = 0; g.advance(); this.lastAt = this.env.now(); this.lastBy = -1; changed = true; }
    } else {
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
      code: this.code, host: this.host, gid: this.gid, opts: this.opts, tempo: this.tempo, speed: this.speed, no: this.no, log: this.log.slice(-12),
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
      const view = Object.assign({}, g.view(id));
      const from = s ? (s.no === this.no ? s.k : 0) : g.k;
      view.ev = view.ev.filter(e => e.k > from);
      view.no = this.no;
      view.k = g.k;
      msg.g = view;
      const now = this.env.now(), left = {};
      for (const i in this.due.seat) { const d = this.due.seat[i]; if (d.limit) left[i] = [Math.max(0, Math.round(d.at - now)), d.limit]; }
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
        this.game = null;
        this.v++;
        break;
      case 'opt': {
        this.needHost(id);
        const G = HZ.games[msg.g];
        if (!G || !G.options.some(o => o.key === msg.key)) return;
        this.opts[msg.g][msg.key] = !!msg.on;
        this.v++;
        break;
      }
      case 'tempo':
        this.needHost(id);
        if (!TEMPI.includes(msg.s)) return;
        this.tempo = msg.s;
        this.due.seat = {};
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
        this.start();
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
    const { code, host, gid, opts, tempo, speed, game, no, log, last, blocked, q, v } = this;
    return { code, host, gid, opts, tempo, speed, game, no, log, last, blocked, q, v, g: game ? game.constructor.id : null,
      members: this.members.map(m => { const c = Object.assign({}, m); delete c.said; return c; }) };
  }
  static restore(d, out, env) {
    const r = new Room(d.code, out, env);
    if (d.speed !== undefined) r.speed = d.speed;
    for (const k of ['host', 'gid', 'tempo', 'no', 'log', 'last', 'blocked', 'q', 'v', 'members']) r[k] = HZ.clone(d[k] === undefined ? null : d[k]);
    for (const g in d.opts) if (r.opts[g]) Object.assign(r.opts[g], d.opts[g]);
    r.game = d.game ? HZ.restoreGame(d.g, HZ.clone(d.game)) : null;
    const now = r.env.now();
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
