// Verbindung zu den Mitspielern. Vier Wege, eine Schnittstelle: Raum der Plattform, eigener Server, Tabs im selben Browser, allein.
// Es wird immer der ganze Zustand verschickt, nie ein Unterschied. Verlorene Nachrichten sind deshalb egal.
const jetzt = () => performance.now(), warte = (ms) => new Promise((r) => setTimeout(r, ms)), frist = (p, ms) => Promise.race([p, warte(ms).then(() => null)]);
export const raumName = (s, n = 1) => (String(s || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').replace(/^[_-]+/, '').slice(0, 24) || 'parkett') + (n > 1 ? '.' + n : '');
const VOLL = 8;

class Netz {
  constructor(cb) { this.cb = cb; this.da = new Map(); this.zu = false; }
  hat(id, d) { let p = this.da.get(id); if (!p) this.da.set(id, p = { id }); p.t = jetzt(); if (d) this.cb.daten(id, d); }
  weg(id) { if (this.da.delete(id)) this.cb.weg(id); }
  alleWeg() { for (const id of [...this.da.keys()]) this.weg(id); }
  sende() {} schliesse() { this.zu = true; this.alleWeg(); }
}
// ---- Raum der Plattform: nur Anwesenheit, die darf jeder Zuschauer senden ------------------
// Einen eigenen Raum je Runde erlaubt die Plattform nicht jedem. Wer keinen bekommt, spielt über den Vorraum, den alle auf der Seite
// teilen, mit dem Namen der Runde neben dem Zustand (r Runde, o ohne eigenen Raum, s Zustand). Wer einen eigenen Raum hat und im
// Vorraum jemanden ohne sieht, sendet in beide. So passt auch eine gemischte Runde zusammen.
async function eigener(lobby, name) {
  if (stand.ohne || typeof lobby.join !== 'function') return null; let zuSpaet = false; const j = Promise.resolve().then(() => lobby.join(name));
  j.then((r) => { if (zuSpaet) r.leave().catch(() => {}); }, (e) => { stand.fehler = e && e.code; if (stand.fehler === 'not_permitted') stand.ohne = true; });
  const r = await frist(j.catch(() => null), 4000); if (!r) zuSpaet = true; return r;
}
class Plattform extends Netz {
  static async auf(lobby, name, cb) {
    for (let k = 1; k < 5; k++) {
      const n = new Plattform(cb); Object.assign(n, { art: 'claude', lobby, name: raumName(name, k), wo: new Map(), ohne: new Set(), offs: [] }); n.r = await eigener(lobby, n.name); n.ruf(lobby, { r: n.name, o: n.r ? null : 1 });
      await frist(Promise.all([[n.r, 1], [lobby, 2]].filter(([q]) => q).map(([q, w]) => new Promise((erst) => n.offs.push(n.horche(q, w, erst))))), 2500); if (!n.taub) await warte(n.r ? 700 : 1100); if (!n.r && n.taub) { n.schliesse(); return null; } if (n.wo.size < VOLL) { n.steht = true; return n; } n.schliesse();
    } return null;
  }
  // w: 1 eigener Raum, 2 Vorraum. Jemand ist erst weg, wenn er in keinem von beiden mehr steht.
  horche(q, w, erst) {
    return q.onPeers(({ joined, updated, left }) => {
      if (this.zu) return; for (const p of [...joined, ...updated]) { if (p.sameTab || p.kind !== 'viewer') continue; const d = p.presence || {}, hier = w === 1 || d.r === this.name; if (w === 2) { if (hier && d.o) this.ohne.add(p.peer); else this.ohne.delete(p.peer); } if (hier && d.s && typeof d.s === 'object') { this.wo.set(p.peer, this.wo.get(p.peer) | w); this.hat(p.peer, d.s); } else this.fort(p.peer, w); }
      for (const p of left) { if (w === 2) this.ohne.delete(p.peer); this.fort(p.peer, w); } erst();
    }, (e) => { this.aus(w, e && e.code); erst(); });
  }
  fort(id, w) { if (!this.wo.has(id)) return; const x = this.wo.get(id) & ~w; if (x) this.wo.set(id, x); else { this.wo.delete(id); this.weg(id); } }
  aus(w, code) { if (this.zu) return; if (w === 1) { this.r = null; for (const id of [...this.wo.keys()]) this.fort(id, 1); this.ruf(this.lobby, { r: this.name, o: 1 }); } else this.taub = true; if (!this.r && this.taub && this.steht) this.cb.aus(code); }
  ruf(q, d) { try { q.presence(d).catch(() => {}); } catch { /* der nächste Zustand kommt gleich */ } }
  sende(d) { if (this.zu) return; const vorne = !this.r || this.ohne.size > 0; if (this.r) this.ruf(this.r, { s: d }); if (vorne) this.ruf(this.lobby, { s: d }); else if (this.vorne) this.ruf(this.lobby, { s: null }); this.vorne = vorne; }
  schliesse() { if (this.zu) return; super.schliesse(); for (const f of this.offs) f(); if (this.r) { try { this.r.leave().catch(() => {}); } catch { /* schon weg */ } } this.ruf(this.lobby, { r: null, o: null, s: null }); }
}
// ---- Eigener Server (server/server.js) ---------------------------------------------------------
class Server extends Netz {
  static auf(name, cb) { return new Promise((ok, no) => { const n = new Server(cb); n.art = 'ws'; n.basis = name; n.nr = 1; const t = setTimeout(() => { n.schliesse(); no(new Error('keine Antwort')); }, 3000); n.verbinde(() => { clearTimeout(t); ok(n); }, () => { clearTimeout(t); no(new Error('kein Server')); }); }); }
  verbinde(ok, no) {
    let s; try { s = new WebSocket(location.origin.replace(/^http/, 'ws') + '/ws'); } catch (e) { no && no(e); return; } this.s = s; let drin = false; const rein = () => s.send(JSON.stringify({ t: 'join', room: this.name = raumName(this.basis, this.nr) })); s.onopen = rein;
    s.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (!m || this.zu) return; if (m.t === 'welcome') { drin = true; this.versuch = 0; for (const p of m.peers || []) this.hat(p.id, p.d && p.d.i ? p.d : null); ok && ok(); ok = null; } else if (m.t === 'p') this.hat(m.id, m.d); else if (m.t === 'left') this.weg(m.id); else if (m.t === 'full' && this.nr < 6) { this.nr++; rein(); } };
    s.onclose = () => { if (this.zu) return; if (!drin) { no && no(); return; } this.alleWeg(); this.cb.stoerung(true); this.versuch = (this.versuch || 0) + 1; if (this.versuch > 12) { this.cb.aus('getrennt'); return; } setTimeout(() => { if (!this.zu) this.verbinde(() => this.cb.stoerung(false), () => s.onclose()); }, Math.min(4000, 500 * this.versuch)); }; s.onerror = () => {};
  }
  sende(d) { if (this.s && this.s.readyState === 1 && this.s.bufferedAmount < 65536) this.s.send(JSON.stringify({ t: 'p', d })); }
  schliesse() { if (this.zu) return; super.schliesse(); try { this.s.close(); } catch { /* war nie offen */ } }
}
// ---- Mehrere Tabs desselben Browsers ------------------------------------------------------------
class Tabs extends Netz {
  static async auf(name, cb) {
    if (typeof BroadcastChannel !== 'function') return null; const n = new Tabs(cb); n.art = 'tab'; n.name = raumName(name); n.id = Math.random().toString(36).slice(2, 10); try { n.k = new BroadcastChannel('kurssturz.' + n.name); } catch { return null; }
    n.k.onmessage = (e) => { const m = e.data; if (n.zu || !m || typeof m !== 'object' || typeof m.id !== 'string' || m.id === n.id) return; if (m.t === 'p') n.hat(m.id, m.d); else if (m.t === 'weg') n.weg(m.id); }; n.uhr = setInterval(() => { for (const p of [...n.da.values()]) if (jetzt() - p.t > 6000) n.weg(p.id); }, 1000); n.gehe = () => { try { n.k.postMessage({ t: 'weg', id: n.id }); } catch { /* zu spät */ } }; addEventListener('pagehide', n.gehe); await warte(350); return n;
  }
  sende(d) { if (!this.zu) this.k.postMessage({ t: 'p', id: this.id, d }); }
  schliesse() { if (this.zu) return; super.schliesse(); clearInterval(this.uhr); removeEventListener('pagehide', this.gehe); this.gehe(); this.k.close(); }
}
class Allein extends Netz { constructor(cb) { super(cb); this.art = 'solo'; } }

// ---- Einstieg ----------------------------------------------------------------------------------
// Die Plattform braucht unter Umständen lange für die Antwort, deshalb wird schon beim Start gefragt.
export const stand = { art: 'unklar', lobby: null };
export function vorbereiten() {
  if (stand.frage) return stand.frage; const c = window.claude; if (!c || typeof c.use !== 'function') { stand.art = /^https?:$/.test(location.protocol) ? 'server' : 'tab'; return (stand.frage = Promise.resolve(null)); }
  stand.art = 'fragt'; return (stand.frage = Promise.resolve().then(() => c.use('room')).then((r) => { stand.lobby = r || null; stand.art = r ? 'claude' : 'tab'; return stand.lobby; }, () => { stand.art = 'tab'; return null; }));
}
// cb: daten(id, d), weg(id), stoerung(an), aus(grund)
export async function verbinden(name, cb) {
  const plattform = !!(window.claude && window.claude.use), lobby = await frist(vorbereiten(), 9000); if (lobby) { try { const n = await Plattform.auf(lobby, name, cb); if (n) return n; } catch (e) { stand.fehler = e && e.code; } }
  if (!plattform && /^https?:$/.test(location.protocol)) { try { const n = await Server.auf(name, cb); stand.art = 'ws'; return n; } catch { stand.art = 'tab'; } }
  try { const n = await Tabs.auf(name, cb); if (n) return n; } catch { /* dann eben allein */ } return new Allein(cb);
}
// Welche Räume sind offen? [[Name, Leute], ...]
export async function raeume() {
  const m = new Map(); if (stand.lobby) { for (const p of stand.lobby.peers()) { const r = p.presence && p.presence.r; if (!p.sameTab && typeof r === 'string' && /^[a-z0-9][a-z0-9_.-]{0,40}$/.test(r)) m.set(r, (m.get(r) || 0) + 1); } return [...m]; }
  if (stand.art === 'server' || stand.art === 'ws') { try { const r = await fetch('raeume', { cache: 'no-store' }); if (r.ok) { const d = await r.json(); stand.art = 'ws'; return Array.isArray(d) ? d.filter((q) => Array.isArray(q) && typeof q[0] === 'string').slice(0, 20) : []; } stand.art = 'tab'; } catch { stand.art = 'tab'; } } return [];
}
