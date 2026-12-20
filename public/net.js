'use strict';

// Verbindungsschicht. Zwei Betriebsarten:
//  - "ws":   Die Seite kommt vom Node-Server (server.js), der die Räume verwaltet.
//  - "mqtt": Die Seite liegt statisch im Netz. Der Gastgeber-Browser führt den Raum,
//            die Mitspieler reden über ein öffentliches MQTT-Relay mit ihm.
//            Alle Nachrichten sind Ende-zu-Ende verschlüsselt (ECDH P-256 + AES-GCM).

const Net = (() => {
  const params = new URLSearchParams(location.search);
  const BROKERS = params.get('broker')
    ? [params.get('broker')]
    : ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  const PREFIX = 'dkq7-durak/v1/';
  const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

  let mode = null;
  let deliver = () => {};
  let session = load('durak-session');

  function load(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }
  function store(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* privat */ } }
  function setSession(s) { session = s; store('durak-session', s); }
  const emit = (m) => setTimeout(() => deliver(m), 0);
  const status = (ok, text) => emit({ t: 'conn', ok, text });

  // ---------------------------------------------------------------- WebSocket

  const W = { ws: null, delay: 500 };

  function wsConnect() {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${proto}://${location.host}${location.pathname.replace(/[^/]*$/, '')}`);
    W.ws = ws;
    ws.onopen = () => {
      W.delay = 500;
      status(true);
      if (session && session.mode === 'ws') ws.send(JSON.stringify({ t: 'join', code: session.code, token: session.token }));
    };
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.t === 'joined') setSession({ mode: 'ws', code: m.code, token: m.token });
      if (m.t === 'kicked' || m.t === 'left') setSession(null);
      if (m.t === 'error' && /gibt es nicht/.test(m.msg) && session) { setSession(null); m.gone = true; }
      deliver(m);
    };
    ws.onclose = () => {
      W.ws = null;
      if (session) status(false, 'Verbindung wird hergestellt …');
      setTimeout(wsConnect, W.delay);
      W.delay = Math.min(W.delay * 2, 5000);
    };
  }

  function wsSend(m) {
    if (W.ws && W.ws.readyState === 1) W.ws.send(JSON.stringify(m));
    else emit({ t: 'error', msg: 'Keine Verbindung, versuche es gleich nochmal.' });
  }

  // ---------------------------------------------------------------- Krypto

  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const hex = (buf) => [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2, '0')).join('');
  const te = new TextEncoder();
  const td = new TextDecoder();

  let ident = null; // {priv: CryptoKey, pub: base64, cid}

  async function identity() {
    if (ident) return ident;
    const saved = load('durak-key');
    let priv, pubRaw;
    if (saved) {
      priv = await crypto.subtle.importKey('jwk', saved.priv, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveKey']);
      pubRaw = unb64(saved.pub);
    } else {
      const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey']);
      priv = kp.privateKey;
      pubRaw = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
      store('durak-key', { priv: await crypto.subtle.exportKey('jwk', kp.privateKey), pub: b64(pubRaw) });
    }
    const cid = hex(await crypto.subtle.digest('SHA-256', pubRaw)).slice(0, 16);
    ident = { priv, pub: b64(pubRaw), cid };
    return ident;
  }

  async function derive(pubB64) {
    const me = await identity();
    const pub = await crypto.subtle.importKey('raw', unb64(pubB64), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
    return crypto.subtle.deriveKey({ name: 'ECDH', public: pub }, me.priv, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function cidOf(pubB64) {
    return hex(await crypto.subtle.digest('SHA-256', unb64(pubB64))).slice(0, 16);
  }
  async function enc(key, obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(obj)));
    return { iv: b64(iv), ct: b64(ct) };
  }
  async function dec(key, p) {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(p.iv) }, key, unb64(p.ct));
    return JSON.parse(td.decode(pt));
  }

  // ---------------------------------------------------------------- MQTT

  let libPromise = null;
  function loadLib() {
    if (window.mqtt) return Promise.resolve();
    if (!libPromise) {
      libPromise = new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = 'vendor/mqtt.min.js';
        s.onload = res;
        s.onerror = () => { libPromise = null; rej(new Error('Netzwerkbibliothek konnte nicht geladen werden.')); };
        document.head.appendChild(s);
      });
    }
    return libPromise;
  }

  async function brokerConnect(i) {
    await loadLib();
    return new Promise((res, rej) => {
      const c = window.mqtt.connect(BROKERS[i], {
        clientId: 'dk_' + Math.random().toString(36).slice(2, 12),
        connectTimeout: 7000, reconnectPeriod: 2000, keepalive: 25, clean: true,
      });
      const fail = () => { c.end(true); rej(new Error('Relay nicht erreichbar')); };
      const t = setTimeout(fail, 8000);
      c.once('connect', () => { clearTimeout(t); res(c); });
    });
  }

  const pub = (c, topic, obj, retain) => new Promise(res =>
    c.publish(topic, obj == null ? '' : JSON.stringify(obj), { qos: 1, retain: !!retain }, () => res()));

  // ---- Gastgeber

  let H = null;

  async function startHost(code, b, client, roomData, name) {
    const me = await identity();
    const p = PREFIX + code;
    const chains = new Map();
    const keys = new Map();
    const lastSeen = new Map();
    const out = (id, msg) => {
      if (id === me.cid) { emit(msg); return; }
      const key = keys.get(id);
      if (!key) return;
      const prev = chains.get(id) || Promise.resolve();
      chains.set(id, prev.then(async () => pub(client, `${p}/down/${id}`, await enc(key, msg))).catch(() => {}));
    };
    const room = roomData ? Room.restore(roomData, out, { closeOnHostLeave: true }) : new Room(code, out, { closeOnHostLeave: true });
    if (!roomData) room.addMember(me.cid, name);
    room.member(me.cid).online = true;
    room.onChange = () => store('durak-room-' + code, room);
    room.onRemove = (id) => {
      if (id === null) { stopHost(); return; }
      keys.delete(id);
    };
    H = { code, b, client, room, me, p, timer: null };

    const announce = () => pub(client, `${p}/host`, { pub: me.pub, v: 1 }, true);
    client.on('connect', () => { status(true); announce(); });
    client.on('offline', () => status(false, 'Keine Verbindung zum Relay …'));
    client.on('message', async (topic, payload) => {
      if (!H || H.client !== client) return;
      if (topic === `${p}/hello`) { announce(); return; }
      const m = topic.match(/\/up\/([0-9a-f]{16})$/);
      if (!m) return;
      const cid = m[1];
      let data;
      try {
        data = JSON.parse(payload.toString());
        if (!keys.has(cid)) {
          if ((await cidOf(data.pub)) !== cid) return;
          keys.set(cid, await derive(data.pub));
        }
        data = await dec(keys.get(cid), data);
      } catch { return; }
      lastSeen.set(cid, Date.now());
      try {
        if (data.t === 'join') {
          if (room.blocked.has(cid)) { out(cid, { t: 'kicked', msg: 'Der Gastgeber hat dich aus dem Raum entfernt.' }); return; }
          room.addMember(cid, data.name);
          out(cid, { t: 'joined', code, b });
          room.broadcast();
        } else if (room.member(cid)) {
          if (!room.member(cid).online) room.setOnline(cid, true);
          room.handle(cid, data);
        } else {
          out(cid, { t: 'kicked', msg: 'Du bist nicht mehr in diesem Raum.' });
        }
      } catch (e) {
        out(cid, { t: 'error', msg: e.message || 'Fehler' });
      }
    });
    await new Promise(res => client.subscribe([`${p}/up/+`, `${p}/hello`], { qos: 1 }, res));
    await announce();
    H.timer = setInterval(() => {
      const now = Date.now();
      for (const mb of room.members) {
        if (mb.id !== me.cid && mb.online && now - (lastSeen.get(mb.id) || 0) > 25000) room.setOnline(mb.id, false);
      }
    }, 5000);
    setSession({ mode: 'mqtt', role: 'host', code, b });
    store('durak-room-' + code, room);
    emit({ t: 'joined', code, b });
    room.broadcast();
  }

  async function stopHost() {
    if (!H) return;
    const h = H;
    H = null;
    clearInterval(h.timer);
    store('durak-room-' + h.code, null);
    setSession(null);
    await new Promise(r => setTimeout(r, 400)); // letzte Nachrichten raus
    await pub(h.client, `${h.p}/host`, null, true);
    h.client.end();
    emit({ t: 'left' });
  }

  async function firstBroker() {
    for (let i = 0; i < BROKERS.length; i++) {
      try { return { client: await brokerConnect(i), b: i }; } catch { /* nächster */ }
    }
    throw new Error('Kein Relay-Server erreichbar. Prüfe die Internetverbindung.');
  }

  // Wartet kurz auf eine (retained) Gastgeber-Ankündigung für einen Code.
  function probeHost(client, code, ms) {
    return new Promise(res => {
      const topic = PREFIX + code + '/host';
      let done = false;
      const fin = (v) => { if (done) return; done = true; client.removeListener('message', on); client.unsubscribe(topic); res(v); };
      const on = (t, payload) => {
        if (t !== topic) return;
        const s = payload.toString();
        if (s) { try { fin(JSON.parse(s)); } catch { /* ignorieren */ } }
      };
      client.on('message', on);
      client.subscribe(topic, { qos: 1 }, () => pub(client, PREFIX + code + '/hello', { q: 1 }));
      setTimeout(() => fin(null), ms);
    });
  }

  async function mqttCreate(name) {
    const { client, b } = await firstBroker();
    let code;
    for (let tries = 0; tries < 5; tries++) {
      code = Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
      if (!(await probeHost(client, code, 1200))) break;
    }
    await startHost(code, b, client, null, name);
  }

  // ---- Mitspieler

  let G = null;

  async function mqttJoin(code, name, bHint) {
    const me = await identity();
    if (G) { G.client.end(true); clearInterval(G.timer); G = null; }
    const order = bHint != null && BROKERS[bHint] ? [bHint, ...BROKERS.keys()].filter((v, i, a) => a.indexOf(v) === i) : [...BROKERS.keys()];
    let client = null, info = null, b = null;
    for (const i of order) {
      try {
        const c = await brokerConnect(i);
        info = await probeHost(c, code, 5000);
        if (info) { client = c; b = i; break; }
        c.end(true);
      } catch { /* nächster */ }
    }
    if (!client) throw Object.assign(new Error(`Raum ${code} nicht gefunden. Stimmt der Code und ist der Gastgeber gerade online?`), { gone: true });

    const p = PREFIX + code;
    G = { code, b, client, key: await derive(info.pub), hostPub: info.pub, joined: false, lastHost: Date.now(), timer: null, down: false };
    const g = G;
    const send = async (msg) => {
      if (!g.key) return;
      pub(client, `${p}/up/${me.cid}`, Object.assign({ pub: me.pub }, await enc(g.key, msg)));
    };
    g.send = send;
    client.on('message', async (topic, payload) => {
      if (G !== g) return;
      if (topic === `${p}/host`) {
        const s = payload.toString();
        if (!s) return;
        try {
          const inf = JSON.parse(s);
          if (inf.pub !== g.hostPub) { g.hostPub = inf.pub; g.key = await derive(inf.pub); }
          send({ t: 'join', name });
        } catch { /* ignorieren */ }
        return;
      }
      if (topic !== `${p}/down/${me.cid}`) return;
      let m;
      try { m = await dec(g.key, JSON.parse(payload.toString())); } catch { return; }
      g.lastHost = Date.now();
      if (g.down) { g.down = false; status(true); }
      if (m.t === 'joined') {
        g.joined = true;
        setSession({ mode: 'mqtt', role: 'guest', code, b });
      }
      if (m.t === 'kicked' || m.t === 'left') { leaveGuest(); }
      deliver(m);
    });
    client.on('offline', () => { g.down = true; status(false, 'Keine Verbindung zum Relay …'); });
    client.on('connect', () => send({ t: 'join', name }));
    await new Promise(res => client.subscribe([`${p}/down/${me.cid}`, `${p}/host`], { qos: 1 }, res));
    await send({ t: 'join', name });
    g.timer = setInterval(() => {
      if (G !== g) return;
      if (g.joined) send({ t: 'ping' });
      else send({ t: 'join', name });
      if (Date.now() - g.lastHost > 20000 && !g.down) {
        g.down = true;
        status(false, 'Gastgeber ist gerade nicht erreichbar …');
      }
    }, 7000);
    // Auf Bestätigung warten
    const ok = await new Promise(res => {
      const t0 = Date.now();
      const iv = setInterval(() => {
        if (g.joined) { clearInterval(iv); res(true); }
        else if (Date.now() - t0 > 9000 || G !== g) { clearInterval(iv); res(false); }
      }, 100);
    });
    if (!ok && G === g) {
      leaveGuest();
      throw Object.assign(new Error('Der Gastgeber antwortet nicht. Ist er gerade online?'), { gone: !session });
    }
  }

  function leaveGuest() {
    if (!G) return;
    const g = G;
    G = null;
    clearInterval(g.timer);
    setTimeout(() => g.client.end(), 300);
    setSession(null);
  }

  async function mqttResume() {
    const s = session;
    if (s.role === 'host') {
      const data = load('durak-room-' + s.code);
      if (!data) { setSession(null); throw new Error('Der Raum ist nicht mehr gespeichert.'); }
      const client = await brokerConnect(s.b).catch(() => null) || (await firstBroker()).client;
      await startHost(s.code, s.b, client, data);
    } else {
      await mqttJoin(s.code, localStorage.getItem('durak-name') || 'Spieler', s.b);
    }
  }

  // ---------------------------------------------------------------- öffentlich

  async function detectMode() {
    if (params.get('broker')) return 'mqtt';
    if (location.protocol === 'file:') return 'mqtt';
    try {
      const r = await fetch('health', { cache: 'no-store' });
      if (r.ok && (await r.text()).trim() === 'ok') return 'ws';
    } catch { /* statisch */ }
    return 'mqtt';
  }

  function wrap(fn) {
    return (...a) => Promise.resolve().then(() => fn(...a)).catch(e => {
      deliver({ t: 'error', msg: e.message || 'Fehler', gone: !!e.gone });
    });
  }

  return {
    get mode() { return mode; },
    get session() { return session; },
    async init(onMsg) {
      deliver = onMsg;
      mode = await detectMode();
      if (mode === 'ws') wsConnect();
      else if (session && session.mode === 'mqtt') {
        status(false, 'Verbinde …');
        wrap(async () => { await mqttResume(); status(true); })();
      } else if (session) setSession(null);
      return mode;
    },
    create: wrap(async (name) => {
      if (mode === 'ws') return wsSend({ t: 'create', name });
      await mqttCreate(name);
    }),
    join: wrap(async (code, name, b) => {
      if (mode === 'ws') {
        const token = session && session.code === code ? session.token : undefined;
        return wsSend({ t: 'join', code, name, token });
      }
      if (H && H.code === code) return;
      await mqttJoin(code, name, b);
    }),
    send(msg) {
      if (mode === 'ws') return wsSend(msg);
      if (H) {
        try { H.room.handle(H.me.cid, msg); } catch (e) { emit({ t: 'error', msg: e.message }); }
      } else if (G) {
        G.send(msg);
      } else emit({ t: 'error', msg: 'Keine Verbindung.' });
    },
    leave() {
      if (mode === 'ws') { wsSend({ t: 'leave' }); setSession(null); emit({ t: 'left' }); return; }
      if (H) { Net.send({ t: 'leave' }); return; }
      if (G) { G.send({ t: 'leave' }); leaveGuest(); emit({ t: 'left' }); }
    },
    wake() {
      if (mode === 'ws' && !W.ws) wsConnect();
      if (H && !H.client.connected) H.client.reconnect();
      if (G && !G.client.connected) G.client.reconnect();
      if (G && G.joined) G.send({ t: 'ping' });
    },
    // Einladungsdaten stehen im #-Teil, damit die Seite auch hinter
    // htmlpreview.github.io (das die Query selbst braucht) funktioniert.
    inviteUrl(code) {
      const base = location.href.split('#')[0];
      const h = new URLSearchParams();
      h.set('r', code);
      if (mode === 'mqtt' && session && session.b != null) h.set('b', session.b);
      return code ? `${base}#${h}` : base;
    },
    linkParams() {
      const h = new URLSearchParams(location.hash.slice(1));
      const get = (k) => h.get(k) != null ? h.get(k) : params.get(k);
      return { code: (get('r') || '').toUpperCase().slice(0, 4), b: get('b') != null ? Number(get('b')) : null };
    },
  };
})();
