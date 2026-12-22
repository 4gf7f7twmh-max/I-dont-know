(function (HZ) {
'use strict';

// Verbindung zwischen den Handys. Drei Betriebsarten:
//  solo    Raum läuft nur auf diesem Gerät, die Gegner sind Computer.
//  p2p     Ein Handy ist Gastgeber und führt den Raum. Die anderen finden es über öffentliche MQTT-Relays,
//          danach läuft das Spiel direkt von Handy zu Handy (WebRTC). Klappt das nicht, bleibt es beim Relay.
//          Alles über das Relay ist Ende-zu-Ende verschlüsselt (ECDH P-256, AES-GCM).
//  server  Die Seite kommt vom eigenen Node-Server (server.js), der führt den Raum.
// Fällt der Gastgeber aus, übernimmt ein Mitspieler mit seiner Sicherungskopie den Raum.

const root = globalThis;
const params = new URLSearchParams(root.location ? location.search : '');
const BROKERS = params.get('broker') ? params.get('broker').split(',')
  : ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const ICE = params.get('ice') === '0' ? [] : [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
const NORTC = params.get('rtc') === '0';
const PREFIX = 'dkq7-durak/v2/';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const QUIET = 6000;          // so lange ohne Lebenszeichen gilt jemand als weg

const te = new TextEncoder(), td = new TextDecoder();
const now = () => Date.now();
const rndText = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), x => LETTERS[x % LETTERS.length]).join('');
const load = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
const save = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* privater Modus */ } };

// ---------- Kleiner MQTT-Client ----------
// Kann nur, was wir brauchen: verbinden, abonnieren, senden ohne Quittung. Dafür ohne Umwege.
class Mq {
  constructor(url, cb) {
    this.url = url; this.cb = cb; this.topics = []; this.ok = false; this.dead = false; this.wait = 400; this.rtt = 0; this.heard = 0;
    this.open();
  }
  open() {
    if (this.dead) return;
    let ws;
    try { ws = new WebSocket(this.url, 'mqtt'); } catch (e) { this.again(); return; }
    this.ws = ws;
    this.buf = new Uint8Array(0);
    ws.binaryType = 'arraybuffer';
    const limit = setTimeout(() => this.lost(ws), 8000);
    this.limit = limit;
    ws.onopen = () => {
      this.t0 = performance.now();
      this.raw(0x10, [...str('MQTT'), 4, 2, 0, 40, ...str('hz' + rndText(14))]);
    };
    ws.onmessage = (e) => { if (this.ws === ws) this.feed(new Uint8Array(e.data)); };
    ws.onerror = () => {};
    ws.onclose = () => this.lost(ws);
  }
  lost(ws) {
    if (this.ws !== ws) return;
    clearTimeout(this.limit);
    clearInterval(this.beat);
    this.ws = null;
    try { ws.close(); } catch (e) { /* war schon zu */ }
    const was = this.ok;
    this.ok = false;
    if (was) this.cb.down(this);
    this.again();
  }
  again() {
    if (this.dead) return;
    clearTimeout(this.retry);
    this.retry = setTimeout(() => this.open(), this.wait);
    this.wait = Math.min(this.wait * 1.8, 6000);
  }
  // Nach dem Aufwachen prüfen, ob die Leitung noch lebt
  check() {
    if (this.dead) return;
    if (!this.ws) { this.wait = 400; clearTimeout(this.retry); this.open(); return; }
    if (!this.ok) return;
    const ws = this.ws, t = performance.now();
    this.raw(0xC0, []);
    setTimeout(() => { if (this.ws === ws && this.heard < t) this.lost(ws); }, 2500);
  }
  raw(type, body) {
    if (!this.ws || this.ws.readyState !== 1) return false;
    const head = [type];
    let n = body.length;
    do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; head.push(b); } while (n);
    const out = new Uint8Array(head.length + body.length);
    out.set(head); out.set(body, head.length);
    this.ws.send(out);
    return true;
  }
  feed(chunk) {
    this.heard = performance.now();
    if (this.buf.length) { const j = new Uint8Array(this.buf.length + chunk.length); j.set(this.buf); j.set(chunk, this.buf.length); chunk = j; }
    let p = 0;
    for (;;) {
      if (chunk.length - p < 2) break;
      let n = 0, mul = 1, q = p + 1, b;
      do { if (q >= chunk.length) { b = -1; break; } b = chunk[q++]; n += (b & 127) * mul; mul *= 128; } while (b & 128);
      if (b === -1 || chunk.length - q < n) break;
      this.packet(chunk[p], chunk.subarray(q, q + n));
      p = q + n;
    }
    this.buf = chunk.slice(p);
  }
  packet(type, b) {
    const kind = type >> 4;
    if (kind === 2) {
      if (b[1]) { this.lost(this.ws); return; }
      clearTimeout(this.limit);
      this.ok = true;
      this.wait = 400;
      this.rtt = performance.now() - this.t0;
      this.beat = setInterval(() => this.check(), 20000);
      if (this.topics.length) this.sub(this.topics);
      this.cb.up(this);
    } else if (kind === 3) {
      const tl = b[0] * 256 + b[1];
      let p = 2 + tl;
      if (type & 6) p += 2;
      this.cb.msg(this, td.decode(b.subarray(2, 2 + tl)), b.slice(p));
    }
  }
  sub(topics) {
    this.topics = [...new Set([...this.topics, ...topics])];
    if (this.ok) this.raw(0x82, [0, 1, ...topics.flatMap(t => [...str(t), 0])]);
  }
  pub(topic, data, keep) {
    if (!this.ok) return false;
    const h = str(topic), body = new Uint8Array(h.length + data.length);
    body.set(h); body.set(data, h.length);
    return this.raw(0x30 | (keep ? 1 : 0), body);
  }
  end() {
    this.dead = true;
    clearTimeout(this.retry); clearTimeout(this.limit); clearInterval(this.beat);
    if (this.ws) { const ws = this.ws; this.ws = null; try { if (this.ok) ws.send(new Uint8Array([0xE0, 0])); ws.close(); } catch (e) { /* egal */ } }
    this.ok = false;
  }
}
function str(s) { const b = te.encode(s); return [b.length >> 8, b.length & 255, ...b]; }

// ---------- Schlüssel ----------
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const hash16 = async (raw) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', raw))].slice(0, 8).map(x => x.toString(16).padStart(2, '0')).join('');
const CURVE = { name: 'ECDH', namedCurve: 'P-256' };
let mePromise = null;
let second = false;          // zweites Fenster im selben Browser

// Zwei Fenster im selben Browser wären sonst dieselbe Person. Das zweite bekommt einen eigenen Schlüssel auf Zeit.
function claim() {
  if (!navigator.locks) return Promise.resolve(true);
  return new Promise(res => {
    navigator.locks.request('hz-ich', { ifAvailable: true }, (l) => { res(!!l); return l ? new Promise(() => {}) : null; }).catch(() => res(true));
  });
}

function identity() {
  if (!mePromise) mePromise = (async () => {
    second = !(await claim());
    const old = second ? null : load('durak-key');
    if (old && old.priv && old.pub) {
      try {
        const raw = unb64(old.pub);
        return { priv: await crypto.subtle.importKey('jwk', old.priv, CURVE, false, ['deriveKey']), raw, pub: old.pub, id: await hash16(raw) };
      } catch (e) { /* unbrauchbar, neu erzeugen */ }
    }
    const kp = await crypto.subtle.generateKey(CURVE, true, ['deriveKey']);
    const raw = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
    if (!second) save('durak-key', { priv: await crypto.subtle.exportKey('jwk', kp.privateKey), pub: b64(raw) });
    return { priv: kp.privateKey, raw, pub: b64(raw), id: await hash16(raw) };
  })();
  return mePromise;
}
async function sharedKey(raw) {
  const me = await identity();
  const pub = await crypto.subtle.importKey('raw', raw, CURVE, false, []);
  return crypto.subtle.deriveKey({ name: 'ECDH', public: pub }, me.priv, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function seal(key, obj, head) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(obj))));
  const h = head ? head.length : 0, out = new Uint8Array(h + 12 + ct.length);
  if (head) out.set(head);
  out.set(iv, h); out.set(ct, h + 12);
  return out;
}
async function unseal(key, b) {
  return JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, key, b.subarray(12))));
}
// Arbeitet Aufgaben streng nacheinander ab, damit die Reihenfolge trotz Verschlüsselung stimmt
function queue() {
  let tail = Promise.resolve();
  return (f) => { tail = tail.then(f).catch((e) => { if (root.HZ_DEBUG) console.warn(e); }); return tail; };
}

// ---------- Zustand ----------
let mode = null;             // null | 'solo' | 'host' | 'guest' | 'server'
let H = null;                // Gastgeberseite: { room, links, mqs, ep, rid, code }
let G = null;                // Gastseite
let S = null;                // Serverbetrieb
let deliver = () => {};
let serverMode = false;
let myId = 'ich';
let lastN = 0;
const pending = [];          // eigene Züge ohne Bestätigung
let link = { kind: '', ok: true, ms: 0, text: '' };

const emit = (m) => { const c = JSON.stringify(m); queueMicrotask(() => deliver(JSON.parse(c))); };
function setLink(l) {
  const n = Object.assign({}, link, l);
  const same = n.kind === link.kind && n.ok === link.ok && n.text === link.text && Math.abs(n.ms - link.ms) < 15;
  link = n;
  if (!same) emit(Object.assign({ t: 'link' }, link));
}
const session = (v) => { if (!second) save('hz-session', v && Object.assign({ at: now() }, v)); };

// ---------- Direktverbindung ----------
// ln: { sig(obj) schickt Vermittlungsdaten übers Relay, got(obj) nimmt Nachrichten an }
function openChannel(ln, dc) {
  dc.onopen = () => { ln.dc = dc; ln.onroute(); };
  dc.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } ln.got(m, 'dc'); };
  dc.onclose = () => { if (ln.dc === dc) { ln.dc = null; ln.onroute(); } };
}
function dropPeer(ln) {
  const pc = ln.pc;
  ln.pc = null;
  if (ln.dc) { const d = ln.dc; ln.dc = null; try { d.close(); } catch (e) { /* zu */ } }
  if (pc) { pc.onicecandidate = pc.ondatachannel = pc.onconnectionstatechange = null; try { pc.close(); } catch (e) { /* zu */ } }
}
async function callHost(ln) {
  if (NORTC || !root.RTCPeerConnection) return;
  dropPeer(ln);
  const id = rndText(6), pc = new RTCPeerConnection({ iceServers: ICE });
  ln.pc = pc;
  ln.call = id;
  pc.onicecandidate = (e) => { if (e.candidate && ln.pc === pc) ln.sig({ t: 'rtc', id, c: e.candidate.toJSON() }); };
  pc.onconnectionstatechange = () => { if (ln.pc === pc && (pc.connectionState === 'failed' || pc.connectionState === 'closed')) { dropPeer(ln); ln.onroute(); } };
  openChannel(ln, pc.createDataChannel('hz', { ordered: true }));
  await pc.setLocalDescription(await pc.createOffer());
  ln.sig({ t: 'rtc', id, sdp: pc.localDescription.sdp });
}
async function onSignal(ln, m, host) {
  if (NORTC || !root.RTCPeerConnection) return;
  if (m.sdp && host) {
    dropPeer(ln);
    const pc = new RTCPeerConnection({ iceServers: ICE });
    ln.pc = pc;
    ln.call = m.id;
    pc.onicecandidate = (e) => { if (e.candidate && ln.pc === pc) ln.sig({ t: 'rtc', id: m.id, c: e.candidate.toJSON() }); };
    pc.ondatachannel = (e) => openChannel(ln, e.channel);
    pc.onconnectionstatechange = () => { if (ln.pc === pc && (pc.connectionState === 'failed' || pc.connectionState === 'closed')) dropPeer(ln); };
    await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp });
    await pc.setLocalDescription(await pc.createAnswer());
    ln.sig({ t: 'rtc', id: m.id, sdp: pc.localDescription.sdp });
  } else if (ln.pc && ln.call === m.id) {
    if (m.sdp) await ln.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp });
    else if (m.c) await ln.pc.addIceCandidate(m.c);
  }
}

// ---------- Gastgeber ----------
const roomKey = (code) => 'hz-room-' + code;

function localRoom(data, code) {
  const env = {};
  const h = { room: null, links: new Map(), mqs: [], ep: 0, rid: '', code: code || '', keep: 0 };
  const out = (id, msg) => {
    if (H !== h) return;
    if (id === myId) { emit(msg); return; }
    const ln = h.links.get(id);
    if (ln) ln.send(msg);
  };
  h.room = data ? HZ.Room.restore(data, out, env) : new HZ.Room(code || '', out, env);
  h.room.onChange = () => {
    if (H !== h) return;
    if (mode === 'host') { keepRoom(h); backup(h); }
  };
  h.room.onRemove = (id) => {
    const ln = h.links.get(id);
    if (ln) setTimeout(() => { if (h.links.get(id) === ln && !h.room.member(id)) { dropPeer(ln); h.links.delete(id); } }, 1500);
  };
  return h;
}
// Der Raum liegt auch im Speicher des Browsers, damit ein Neuladen nichts kaputt macht.
function keepNow(h) {
  clearTimeout(h.keep);
  h.keep = 0;
  if (H === h && !h.room.closed) save(roomKey(h.code), { at: now(), ep: h.ep, rid: h.rid, d: slim(h.room) });
}
function keepRoom(h) { if (!h.keep) h.keep = setTimeout(() => keepNow(h), 120); }
function slim(room) {
  const d = room.toJSON();
  if (d.game) { d.game = Object.assign({}, d.game, { events: [] }); }
  return d;
}
// Der Stellvertreter bekommt laufend eine Kopie des Raums.
function deputy(h) {
  const m = h.room.humans().find(x => x.id !== myId && x.on && h.links.has(x.id));
  return m ? h.links.get(m.id) : null;
}
function backup(h) {
  if (h.bak) return;
  const ln = deputy(h);
  if (!ln) return;
  const gap = ln.dc ? Math.max(200, (h.bakN || 0) / 30) : Math.max(2500, (h.bakN || 0) / 4);
  h.bak = setTimeout(() => {
    h.bak = null;
    const l = deputy(h);
    if (H !== h || !l || h.room.closed) return;
    h.bakAt = now();
    const d = slim(h.room);
    h.bakN = JSON.stringify(d).length;
    l.send({ t: 'bak', ep: h.ep, rid: h.rid, d });
  }, Math.max(0, (h.bakAt || 0) + gap - now()));
}

async function hostOnline(h, ep, careful) {
  const me = await identity();
  const base = PREFIX + h.code;
  h.ep = ep || now();
  h.rid = h.rid || rndText(8);
  const card = () => te.encode(JSON.stringify({ pub: me.pub, ep: h.ep, rid: h.rid }));
  h.announce = () => { for (const mq of h.mqs) mq.pub(base + '/h', card(), true); };
  h.mqs = BROKERS.map(url => new Mq(url, {
    up: (mq) => {
      if (H !== h) return;
      h.up = true;
      // Nach einem Neustart erst horchen, ob inzwischen jemand anderes übernommen hat
      if (careful && !h.ready) setTimeout(() => { if (H === h) mq.pub(base + '/h', card(), true); }, 900); else mq.pub(base + '/h', card(), true);
      setLink({ kind: 'host', ok: true, text: '', ms: 0 });
      if (!h.ready) { h.ready = true; emit({ t: 'open', code: h.code }); }
    },
    down: () => { if (H === h && !h.mqs.some(m => m.ok)) setLink({ ok: false, text: 'Kein Netz. Es geht weiter, sobald du wieder verbunden bist.' }); },
    msg: (mq, topic, data) => {
      if (H !== h) return;
      if (topic === base + '/q') { mq.pub(base + '/h', card(), true); return; }
      if (topic === base + '/h') { rival(h, data, mq, card); return; }
      const m = topic.match(/\/u\/([0-9a-f]{16})$/);
      if (!m || data.length < 80 || m[1] === myId) return;
      const id = m[1];
      let ln = h.links.get(id);
      if (!ln) { ln = hostLink(h, id, base); h.links.set(id, ln); }
      ln.inq(async () => {
        const raw = data.slice(0, 65);
        if (!ln.key) {
          if (await hash16(raw) !== id) { h.links.delete(id); return; }
          ln.key = await sharedKey(raw);
        }
        const msg = await unseal(ln.key, data.subarray(65));
        ln.mq = mq;
        ln.got(msg, 'mq');
      });
    },
  }));
  for (const mq of h.mqs) mq.sub([base + '/q', base + '/h', base + '/u/+']);
  h.timer = setInterval(() => {
    if (H !== h) return;
    for (const [id, ln] of h.links) {
      const m = h.room.member(id);
      if (m && m.on && now() - ln.seen > QUIET) h.room.online(id, false);
    }
  }, 2000);
  setTimeout(() => { if (H === h && !h.up) setLink({ ok: false, text: 'Kein Relay erreichbar. Prüf deine Internetverbindung.' }); }, 9000);
}

function hostLink(h, id, base) {
  const ln = { id, seen: now(), route: 'mq', dc: null, pc: null, key: null, mq: null, inq: queue(), outq: queue(), sigq: queue() };
  const viaMq = (msg) => ln.outq(async () => { if (ln.key && ln.mq) ln.mq.pub(`${base}/d/${id}`, await seal(ln.key, msg)); });
  ln.sig = viaMq;
  ln.onroute = () => {};
  ln.send = (msg) => {
    if (ln.route === 'dc' && ln.dc && ln.dc.readyState === 'open') { try { ln.dc.send(JSON.stringify(msg)); return; } catch (e) { /* dann übers Relay */ } }
    viaMq(msg);
  };
  ln.got = (msg, via) => {
    if (H !== h) return;
    ln.seen = now();
    if (msg.t !== 'rtc') ln.route = via;       // geantwortet wird auf dem Weg, der zuletzt funktioniert hat
    if (msg.t === 'rtc') { ln.sigq(() => onSignal(ln, msg, true)); return; }
    const room = h.room, m = room.member(id);
    if (msg.t === 'join') {
      try {
        room.join(id, msg.name, msg.av);
        ln.send({ t: 'joined', code: h.code, id });
        room.flush();
      } catch (e) { ln.send({ t: 'bye', msg: e.message }); }
      return;
    }
    if (!m || m.gone) { ln.send({ t: 'who' }); return; }
    if (msg.t === 'p') {
      ln.send({ t: 'o', a: msg.a, q: room.q });
      if (!m.on) room.online(id, true);
      return;
    }
    if (!m.on) room.online(id, true);
    try { room.handle(id, msg); } catch (e) { ln.send({ t: 'err', n: msg.n, msg: e.message }); }
  };
  return ln;
}

// Jemand anderes hat denselben Raum übernommen, während dieses Gerät weg war: als Gast dazusetzen.
async function rival(h, data, mq, card) {
  let a = null;
  try { a = JSON.parse(td.decode(data)); } catch (e) { /* gelöscht oder Unsinn */ }
  if (a && a.rid === h.rid && a.ep === h.ep) return;
  if (!a || a.rid !== h.rid || a.ep < h.ep) {
    // Fremder oder veralteter Aushang: unseren wieder hinhängen
    if (now() - (h.posted || 0) > 1500) { h.posted = now(); setTimeout(() => { if (H === h) mq.pub(PREFIX + h.code + '/h', card(), true); }, 200); }
    return;
  }
  const raw = unb64(a.pub);
  if (raw.length !== 65 || H !== h) return;
  const id = await hash16(raw);
  if (id === myId || H !== h || !h.room.member(id)) return;
  const code = h.code;
  stopHost(h);
  save(roomKey(code), null);
  join(code, h.profile);
}
function stopHost(h) {
  clearInterval(h.timer);
  clearTimeout(h.keep);
  clearTimeout(h.bak);
  h.room.closed = true;
  if (h.room.timer) clearTimeout(h.room.timer);
  // Letzte Nachrichten noch hinauslassen
  setTimeout(() => { for (const ln of h.links.values()) dropPeer(ln); for (const mq of h.mqs) mq.end(); }, 700);
  if (H === h) H = null;
}

// ---------- Gast ----------
async function join(code, profile, opts) {
  leaveQuietly();
  const me = await identity();
  myId = me.id;
  mode = 'guest';
  const base = PREFIX + code;
  const g = { code, base, profile, mqs: [], mq: null, key: null, host: '', ep: 0, rid: '', joined: false, seen: now(), q: 0, tries: 0, cand: [], me, bak: null, dc: null, pc: null, route: 'mq', dcSeen: 0, inq: queue(), outq: queue(), sigq: queue(), t0: now() };
  G = g;
  setLink({ kind: 'relay', ok: false, text: 'Raum wird gesucht …', ms: 0 });
  const hello = { t: 'join', name: profile.name, av: profile.av };

  g.viaMq = (msg) => g.outq(async () => { if (g.key && g.mq) g.mq.pub(`${base}/u/${me.id}`, await seal(g.key, msg, me.raw)); });
  g.sig = g.viaMq;
  g.send = (msg) => {
    if (g.route === 'dc' && g.dc && g.dc.readyState === 'open') { try { g.dc.send(JSON.stringify(msg)); return; } catch (e) { /* dann übers Relay */ } }
    g.viaMq(msg);
  };
  g.onroute = () => {
    if (G !== g) return;
    if (g.dc) { g.dcSeen = now(); g.route = 'dc'; g.send({ t: 'p', a: performance.now(), q: g.q }); } else if (g.route === 'dc') { g.route = 'mq'; g.send({ t: 'p', a: performance.now(), q: g.q }); g.redial = now() + 3000; }
  };
  const follow = async (mq, a, again) => {
    // Neuer oder erster Gastgeber
    const raw = unb64(a.pub);
    if (raw.length !== 65) return;
    const id = await hash16(raw), key = await sharedKey(raw);
    if (G !== g || id === me.id) return;
    if (g.joined && (a.rid !== g.rid || a.ep < g.ep || (id !== g.host && !(g.people || []).includes(id)))) return;
    if (g.joined && id === g.host && a.ep === g.ep) { if (now() - g.seen > 2500) g.viaMq(hello); return; }
    const moved = g.joined;
    if (!g.joined) {
      // Mehrere Aushänge möglich: der schnellste zuerst, die anderen nacheinander, falls er nicht antwortet
      if (!g.cand.some(c => c.mq === mq && c.a.pub === a.pub && c.a.ep === a.ep)) g.cand.push({ mq, a });
      if (g.mq && !again) return;
    }
    g.mq = mq; g.key = key; g.host = id; g.ep = a.ep; g.rid = a.rid;
    dropPeer(g);
    g.route = 'mq';
    if (moved) { g.q = 0; g.again = true; }
    g.viaMq(hello);
  };
  g.got = (m, via) => {
    if (G !== g) return;
    g.seen = now();
    if (via === 'dc') g.dcSeen = now();
    switch (m.t) {
      case 'rtc': g.sigq(() => onSignal(g, m, false)); return;
      case 'joined':
        if (!g.joined) {
          g.joined = true;
          session({ code });
          for (const mq of g.mqs) if (mq !== g.mq) mq.end();
          g.mqs = [g.mq];
          emit(m);
        }
        g.again = false;
        setLink({ ok: true, text: '' });
        g.redial = now() + 100;
        flushPending(true);
        return;
      case 'o': {
        const ms = performance.now() - m.a;
        if (ms >= 0 && ms < 20000) g.ms = g.ms ? g.ms * 0.6 + ms * 0.4 : ms;
        setLink({ ok: true, text: '', kind: via === 'dc' ? 'direkt' : 'relay', ms: Math.round(g.ms || 0) });
        if (m.q > g.q) { const q = g.q; setTimeout(() => { if (G === g && g.q === q) g.send({ t: 'sync', no: g.no, k: g.k }); }, 350); }
        return;
      }
      case 's':
        if (m.q < g.q) return;
        g.q = m.q;
        if (m.r) { g.rv = m.v; g.people = m.r.members.filter(x => !x.bot).map(x => x.id); } else if (g.rv !== m.v) g.send({ t: 'sync', no: g.no, k: g.k });
        if (m.g) { g.no = m.g.no; g.k = m.g.k; }
        acked(m.ack);
        emit(m);
        return;
      case 'err': refused(m.n); emit(m); return;
      case 'who': g.viaMq(hello); return;
      case 'bak': g.bak = m; return;
      case 'take': g.bak = m; takeOver(g); return;
      case 'bye': case 'left': endGuest(g); emit(m); return;
      default: emit(m);
    }
  };
  g.mqs = BROKERS.map(url => new Mq(url, {
    up: (mq) => { if (G !== g) return; mq.pub(base + '/q', te.encode('?')); if (g.joined && g.mq === mq) g.viaMq(hello); },
    down: (mq) => { if (G === g && g.mq === mq && g.route === 'mq') setLink({ ok: false, text: 'Verbindung weg, wird neu aufgebaut …' }); },
    msg: (mq, topic, data) => {
      if (G !== g) return;
      if (topic === base + '/h') { if (data.length) { let a; try { a = JSON.parse(td.decode(data)); } catch (e) { return; } g.inq(() => follow(mq, a)); } return; }
      if (topic === `${base}/d/${me.id}`) g.inq(async () => { if (g.mq === mq || !g.joined) g.got(await unseal(g.key, data), 'mq'); });
    },
  }));
  for (const mq of g.mqs) mq.sub([base + '/h', `${base}/d/${me.id}`]);

  g.timer = setInterval(() => {
    if (G !== g) return;
    const t = now(), quiet = t - g.seen;
    if (!g.joined) {
      if (g.mq && ++g.tries % 2 === 0) { const c = g.cand[(g.tries / 2) % g.cand.length]; if (c) g.inq(() => follow(c.mq, c.a, true)); }
      if (t - g.t0 > (opts && opts.patient ? 20000 : 12000)) {
        const any = g.mqs.some(m => m.ok), had = !!g.mq;
        endGuest(g);
        emit({ t: 'bye', gone: true, msg: !any ? 'Kein Relay erreichbar. Prüf deine Internetverbindung.' : had ? `Der Gastgeber von Raum ${code} antwortet nicht. Sein Handy muss an und die Seite offen sein.` : `Raum ${code} gibt es gerade nicht. Stimmt der Code?` });
      }
      return;
    }
    // Direktleitung stumm? Dann zurück aufs Relay und später neu wählen
    if (g.route === 'dc' && t - g.dcSeen > 4500) { dropPeer(g); g.onroute(); }
    if (!g.dc && !g.pc && g.redial && t > g.redial && !g.again) { g.dials = (g.dials || 0) + 1; g.redial = t + Math.min(60000, 6000 * g.dials); callHost(g).catch(() => {}); }
    if (g.pc && !g.dc && t > g.redial + 9000) dropPeer(g);
    g.send({ t: 'p', a: performance.now(), q: g.q });
    if (quiet > QUIET) {
      setLink({ ok: false, text: g.mq && !g.mq.ok ? 'Verbindung weg, wird neu aufgebaut …' : 'Der Gastgeber ist gerade nicht erreichbar …' });
      if (g.mq && g.mq.ok) g.mq.pub(base + '/q', te.encode('?'));
      // Nur wer selbst sicher online ist, darf übernehmen
      if (g.bak && g.mq && g.mq.ok && performance.now() - g.mq.heard < 6000 && quiet > QUIET + 3000) takeOver(g);
    }
    if (g.mq && quiet > 5000) g.mq.check();
  }, 1500);
}

async function takeOver(g) {
  if (G !== g || g.taking) return;
  g.taking = true;
  const b = g.bak, profile = g.profile, code = g.code;
  const old = g.host;
  endGuest(g, true);
  const h = localRoom(b.d, code);
  h.rid = b.rid;
  h.profile = profile;
  H = h;
  mode = 'host';
  const was = h.room.member(old);
  h.room.join(myId, profile.name, profile.av);
  h.room.host = myId;
  if (b.t === 'take' && was) { if (h.room.inGame(old)) { was.gone = true; if (h.room.game.quit) { h.room.game.quit(h.room.game.idx(old)); h.room.settle(); } } else h.room.members = h.room.members.filter(m => m.id !== old); }
  h.room.v++;
  h.room.fx({ k: 'host', id: myId });
  session({ code, host: true });
  h.room.flush();
  await hostOnline(h, Math.max((b.ep || 0) + 1, now()));
  flushPending(true);
}
function endGuest(g, keep) {
  if (G === g) G = null;
  clearInterval(g.timer);
  dropPeer(g);
  for (const mq of g.mqs) mq.end();
  if (!keep) { mode = null; session(null); pending.length = 0; }
}

// ---------- Eigene Züge: sofort zeigen, im Hintergrund bestätigen lassen ----------
function flushPending(all) {
  for (const p of pending) if (all || now() - p.t > Math.max(1100, (G && G.ms ? G.ms * 3 : 0))) { p.t = now(); transmit({ t: 'act', n: p.n, a: p.a }); }
}
function acked(n) { for (let k = pending.length - 1; k >= 0; k--) if (pending[k].n <= n) pending.splice(k, 1); }
function refused(n) { const k = pending.findIndex(p => p.n === n); if (k >= 0) pending.splice(k, 1); }
setInterval(() => { if (pending.length) flushPending(false); }, 400);

function transmit(msg) {
  if (mode === 'solo' || mode === 'host') {
    if (!H) return;
    try { H.room.handle(myId, msg); } catch (e) { refused(msg.n); emit({ t: 'err', n: msg.n, msg: e.message }); return; }
    if (msg.t === 'act') acked(msg.n);
  } else if (mode === 'guest' && G) G.send(msg);
  else if (mode === 'server') serverSend(msg);
}

// ---------- Eigener Server ----------
function serverSend(msg) { if (S && S.ws && S.ws.readyState === 1) S.ws.send(JSON.stringify(msg)); }
function serverConnect(first) {
  const s = S = { first, delay: 400, q: 0 };
  let token = second ? null : load('hz-token');
  if (!token) { token = rndText(24); if (!second) save('hz-token', token); }
  mode = 'server';
  const open = () => {
    if (S !== s) return;
    const ws = s.ws = new WebSocket(location.origin.replace(/^http/, 'ws') + location.pathname.replace(/[^/]*$/, ''));
    ws.onopen = () => { s.delay = 400; ws.send(JSON.stringify(Object.assign({ token }, s.code ? { t: 'join', code: s.code, name: first.name, av: first.av } : first))); };
    ws.onmessage = (e) => {
      if (S !== s) return;
      const m = JSON.parse(e.data);
      s.seen = now();
      if (m.t === 'joined') { myId = m.id; s.code = m.code; session({ code: m.code }); setLink({ kind: 'server', ok: true, text: '' }); flushPending(true); if (s.in) return; s.in = true; }
      if (m.t === 'o') { setLink({ kind: 'server', ok: true, text: '', ms: Math.round(performance.now() - m.a) }); return; }
      if (m.t === 's') { if (m.r) s.rv = m.v; else if (s.rv !== m.v) serverSend({ t: 'sync' }); acked(m.ack); }
      if (m.t === 'err') refused(m.n);
      if (m.t === 'bye' || m.t === 'left') { S = null; clearInterval(s.timer); mode = null; session(null); ws.close(); }
      emit(m);
    };
    ws.onclose = () => {
      if (S !== s) return;
      setLink({ kind: 'server', ok: false, text: 'Verbindung weg, wird neu aufgebaut …' });
      setTimeout(open, s.delay);
      s.delay = Math.min(s.delay * 2, 5000);
    };
  };
  s.timer = setInterval(() => serverSend({ t: 'p', a: performance.now() }), 3000);
  open();
}

function leaveQuietly() {
  if (G) endGuest(G);
  if (H) stopHost(H);
  if (S) { const s = S; S = null; clearInterval(s.timer); if (s.ws) s.ws.close(); }
  mode = null;
  pending.length = 0;
}

// ---------- Schnittstelle für die Oberfläche ----------
const Net = HZ.Net = {
  onmessage(f) { deliver = f; },
  get mode() { return mode; },
  get id() { return myId; },
  get link() { return link; },
  get pending() { return pending; },
  get session() { return second ? null : load('hz-session'); },

  async init() {
    try { await identity(); } catch (e) { /* ohne sichere Verbindung gibt es nur Runden gegen den Computer */ }
    try { const r = await fetch(new URL('health', location.href), { cache: 'no-store' }); serverMode = r.ok && (await r.text()) === 'ok'; } catch (e) { serverMode = false; }
  },

  // Runde gegen den Computer, ganz ohne Netz
  async solo(profile) {
    leaveQuietly();
    try { myId = (await identity()).id; } catch (e) { myId = 'ich'; }
    mode = 'solo';
    H = localRoom(null, '');
    H.profile = profile;
    H.room.join(myId, profile.name, profile.av);
    setLink({ kind: 'lokal', ok: true, text: '', ms: 0 });
    emit({ t: 'joined', code: '', id: myId });
    H.room.flush();
  },

  // Raum für Freunde öffnen. Aus einer Runde gegen Computer wird dabei derselbe Raum mit Code.
  async create(profile) {
    if (serverMode) { leaveQuietly(); serverConnect({ t: 'create', name: profile.name, av: profile.av }); return; }
    const me = await identity(), code = rndText(4);
    if (mode === 'solo' && H && myId === me.id) {
      H.code = code;
      H.room.code = code;
    } else {
      leaveQuietly();
      myId = me.id;
      H = localRoom(null, code);
      H.room.join(myId, profile.name, profile.av);
    }
    mode = 'host';
    H.profile = profile;
    H.room.v++;
    session({ code, host: true });
    setLink({ kind: 'host', ok: false, text: 'Raum wird geöffnet …', ms: 0 });
    emit({ t: 'joined', code, id: myId });
    H.room.flush();
    await hostOnline(H, now());
  },

  async join(code, profile, opts) {
    code = String(code).toUpperCase().replace(/[^A-Z]/g, '');
    if (serverMode) { leaveQuietly(); serverConnect({ t: 'join', code, name: profile.name, av: profile.av }); return; }
    // War ich selbst der Gastgeber dieses Raums, geht es mit dem gespeicherten Stand weiter
    const kept = load(roomKey(code));
    if (kept && kept.d && now() - kept.at < 12 * 3600e3) {
      leaveQuietly();
      myId = (await identity()).id;
      H = localRoom(kept.d, code);
      H.rid = kept.rid;
      H.profile = profile;
      mode = 'host';
      H.room.join(myId, profile.name, profile.av);
      session({ code, host: true });
      setLink({ kind: 'host', ok: false, text: 'Raum wird geöffnet …', ms: 0 });
      emit({ t: 'joined', code, id: myId });
      H.room.flush();
      await hostOnline(H, kept.ep, true);
      return;
    }
    await join(code, profile, opts);
  },

  act(a) {
    const n = lastN = Math.max(lastN + 1, now());
    pending.push({ n, a, t: now() });
    transmit({ t: 'act', n, a });
    return n;
  },
  send(msg) {
    if (msg.t === 'me' && H) H.profile = Object.assign({}, H.profile, msg);
    if (msg.t === 'me' && G) G.profile = Object.assign({}, G.profile, msg);
    transmit(msg);
  },

  leave() {
    if (mode === 'host' && H) {
      const h = H, ln = deputy(h), code = h.code;
      if (ln) { clearTimeout(h.bak); ln.send({ t: 'take', ep: h.ep, rid: h.rid, d: slim(h.room) }); } else for (const mq of h.mqs) mq.pub(PREFIX + code + '/h', new Uint8Array(0), true);
      stopHost(h);
      save(roomKey(code), null);
    } else if (mode === 'solo' && H) stopHost(H);
    else if (mode === 'guest' && G) { const g = G; g.send({ t: 'leave' }); setTimeout(() => endGuest(g, true), 500); G = null; clearInterval(g.timer); } else if (mode === 'server') { serverSend({ t: 'leave' }); const s = S; S = null; if (s) { clearInterval(s.timer); setTimeout(() => s.ws && s.ws.close(), 300); } }
    mode = null;
    pending.length = 0;
    session(null);
    emit({ t: 'left' });
  },

  // Handy war weg oder in der Tasche: Leitungen prüfen, Gäste informieren
  wake() {
    if (H && mode === 'host') { for (const mq of H.mqs) mq.check(); H.room.flush(); }
    if (G) { for (const mq of G.mqs) mq.check(); if (G.joined) G.send({ t: 'p', a: performance.now(), q: G.q }); }
    if (S && S.ws && S.ws.readyState === 1) serverSend({ t: 'sync' });
  },
  load, save,
};
// Beim Verlassen der Seite sofort sichern, danach ist es zu spät
const secure = () => { if (H && mode === 'host') keepNow(H); };
if (root.document) {
  document.addEventListener('visibilitychange', () => { if (document.hidden) secure(); else Net.wake(); });
  root.addEventListener('pagehide', secure);
}
})(globalThis.HZ);
