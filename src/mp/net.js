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
class Plattform extends Netz {
  static async auf(lobby, name, cb) {
    for (let k = 1; k < 5; k++) {
      const r = await lobby.join(raumName(name, k)), n = new Plattform(cb); n.art = 'claude'; n.r = r; n.name = raumName(name, k); let erst; const bereit = new Promise((res) => { erst = res; });
      n.off = r.onPeers(({ joined, updated, left }) => { if (n.zu) return; for (const p of [...joined, ...updated]) { if (p.sameTab || p.kind !== 'viewer') continue; const s = p.presence && p.presence.s; if (s && typeof s === 'object') n.hat(p.peer, s); } for (const p of left) n.weg(p.peer); erst(); }, (e) => { if (!n.zu) cb.aus(e && e.code); });
      await frist(bereit, 2500); await warte(700); if (r.peers().filter((p) => !p.sameTab && p.presence && p.presence.s).length < VOLL) { n.lobby = lobby; try { lobby.presence({ r: n.name }).catch(() => {}); } catch { /* Aushang ist Zugabe */ } return n; } n.schliesse();
    } return null;
  }
  sende(d) { if (!this.zu) this.r.presence({ s: d }).catch(() => {}); }
  schliesse() { if (this.zu) return; super.schliesse(); try { this.off && this.off(); this.r.leave().catch(() => {}); if (this.lobby) this.lobby.presence({ r: null }).catch(() => {}); } catch { /* schon weg */ } }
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
