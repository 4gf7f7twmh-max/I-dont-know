(function (root) {
'use strict';

// Ein Spielraum. Wird vom Node-Server und vom Gastgeber-Browser gleichermaßen benutzt.
// out(memberId, msg) liefert eine Nachricht an genau ein Mitglied aus.

const Game = typeof module !== 'undefined' && module.exports ? require('./game.js').DurakGame : root.DurakGame;
const MAX_PLAYERS = 20;

function cleanName(n) {
  const s = String(n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16);
  return s || 'Spieler';
}

class Room {
  constructor(code, out, opts = {}) {
    this.code = code;
    this.out = out;
    this.members = [];          // {id, name, online}
    this.host = null;
    this.game = null;
    this.opts = { transfer: false };
    this.notice = null;
    this.lastDurak = null;
    this.blocked = new Set();
    this.closeOnHostLeave = !!opts.closeOnHostLeave;
    this.onChange = null;       // wird nach jeder Änderung aufgerufen (zum Speichern)
    this.onRemove = null;       // (id) wenn jemand entfernt wurde
  }

  member(id) { return this.members.find(m => m.id === id); }

  addMember(id, name) {
    if (this.blocked.has(id)) throw new Error('Der Gastgeber hat dich aus dem Raum entfernt.');
    let m = this.member(id);
    if (!m) {
      if (this.members.length >= MAX_PLAYERS) throw new Error('Der Raum ist voll.');
      m = { id, name: cleanName(name), online: true };
      this.members.push(m);
      if (!this.host) this.host = id;
    } else {
      m.online = true;
    }
    return m;
  }

  setOnline(id, on) {
    const m = this.member(id);
    if (!m || m.online === on) return;
    m.online = on;
    this.broadcast();
  }

  stateFor(id) {
    return {
      t: 'state',
      room: {
        code: this.code,
        host: this.host,
        opts: this.opts,
        members: this.members.map(x => ({
          id: x.id,
          name: x.name,
          online: !!x.online,
          playing: !!(this.game && this.game.idx(x.id) >= 0),
        })),
        notice: this.notice,
        lastDurak: this.lastDurak,
      },
      me: id,
      game: this.game ? this.game.view(id) : null,
    };
  }

  sendState(id) { this.out(id, this.stateFor(id)); }

  broadcast() {
    for (const m of this.members) if (m.online) this.sendState(m.id);
    if (this.onChange) this.onChange();
  }

  remove(id, reason) {
    const m = this.member(id);
    if (!m) return;
    this.members = this.members.filter(x => x !== m);
    if (this.game && !this.game.over && this.game.idx(id) >= 0) {
      this.game = null;
      this.notice = `${m.name} ${reason}. Die Runde wurde abgebrochen.`;
    }
    if (this.host === id) this.host = this.members.length ? this.members[0].id : null;
    if (this.onRemove) this.onRemove(id);
    this.broadcast();
  }

  requireHost(id) {
    if (this.host !== id) throw new Error('Das darf nur der Gastgeber.');
  }

  handle(id, msg) {
    const m = this.member(id);
    if (!m) throw new Error('Du bist nicht in diesem Raum.');
    switch (msg.t) {
      case 'leave':
        if (this.closeOnHostLeave && id === this.host) {
          for (const x of this.members) if (x.id !== id) this.out(x.id, { t: 'kicked', msg: 'Der Gastgeber hat den Raum geschlossen.' });
          this.members = [];
          if (this.onRemove) this.onRemove(null);
          return;
        }
        this.remove(id, 'hat den Raum verlassen');
        this.out(id, { t: 'left' });
        return;
      case 'rename':
        m.name = cleanName(msg.name);
        break;
      case 'opts':
        this.requireHost(id);
        this.opts = { transfer: !!(msg.opts && msg.opts.transfer) };
        break;
      case 'start':
        this.requireHost(id);
        if (this.game && !this.game.over) throw new Error('Es läuft schon ein Spiel.');
        if (this.members.length < 2) throw new Error('Es braucht mindestens 2 Spieler.');
        this.game = new Game(this.members.map(x => ({ id: x.id, name: x.name })), this.opts);
        this.notice = null;
        break;
      case 'kick': {
        this.requireHost(id);
        const target = this.member(msg.id);
        if (!target || target.id === id) return;
        this.blocked.add(target.id);
        this.out(target.id, { t: 'kicked', msg: 'Der Gastgeber hat dich aus dem Raum entfernt.' });
        this.remove(target.id, 'wurde entfernt');
        return;
      }
      case 'toLobby':
        this.requireHost(id);
        if (this.game && this.game.over) this.lastDurak = this.game.durak;
        this.game = null;
        this.notice = null;
        break;
      case 'act':
        if (!this.game) throw new Error('Es läuft kein Spiel.');
        this.game.act(id, msg.a || {});
        if (this.game.over) this.lastDurak = this.game.durak;
        break;
      case 'ping':
        m.online = true;
        this.sendState(id);
        return;
      default:
        return;
    }
    this.broadcast();
  }

  toJSON() {
    return {
      code: this.code, members: this.members, host: this.host, game: this.game, opts: this.opts,
      notice: this.notice, lastDurak: this.lastDurak, blocked: [...this.blocked],
    };
  }

  static restore(data, out, opts) {
    const r = new Room(data.code, out, opts);
    r.members = data.members.map(m => ({ ...m, online: false }));
    r.host = data.host;
    r.game = data.game ? Game.restore(data.game) : null;
    r.opts = data.opts;
    r.notice = data.notice;
    r.lastDurak = data.lastDurak;
    r.blocked = new Set(data.blocked || []);
    return r;
  }
}

Room.cleanName = cleanName;

if (typeof module !== 'undefined' && module.exports) module.exports = { Room };
else root.Room = Room;
})(typeof self !== 'undefined' ? self : this);
