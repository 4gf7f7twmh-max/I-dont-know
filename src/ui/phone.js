// Telefonabzocke: Kunde im eigenen Wohnzimmer, drei Einwände, drei Antworten, Gier gegen Misstrauen.
import { el, money, shuffle, clamp, pick } from '../core/util.js';
import { bar } from './vtext.js';
import { CALLS } from '../story/calls.js';

const STUMM = [['...', 0, 1, 'Hallo? Sind Sie noch dran, Sie Pfeife?'], ['...', 0, 1, 'Atmen kann ich selber. Reden Sie!']];
export class Tel {
  constructor(host, name, sum) { this.e = el('div.tel'); this.name = name; this.sum = sum; this.g = 0; this.m = 0; host.append(this.e); this.draw(); }
  draw(hit) { const L = [['gelb', ' ' + this.name.toUpperCase().slice(0, 25).padEnd(25)], ['gruen', ' GIER       ' + bar(this.g / 6, 12) + ' '], ['rot', ' MISSTRAUEN ' + bar(this.m / 3, 12) + ' '], ['weiss', (' SUMME      ' + (this.g ? money(this.worth()) : 'noch nichts')).padEnd(26)]]; this.e.textContent = ''; L.forEach(([c, t], i) => { const s = el('span', t); s.style.color = `var(--${c})`; const d = el('div', s); if ((hit === 'g' && i === 1) || (hit === 'm' && i === 2)) d.className = 'shake'; this.e.append(d); }); }
  worth() { return Math.round(this.sum * clamp(0.1 + this.g * 0.15, 0, 1) / 100) * 100; }
  add(g, m) { this.g = clamp(this.g + g, 0, 6); this.m = clamp(this.m + m, 0, 3); this.draw(m ? 'm' : g ? 'g' : ''); }
  end() { this.e.remove(); }
}
// Ein Gespräch. seat = Sitzplatz des Kunden, desk = Platz am eigenen Schreibtisch
export async function call(S, key, o) {
  const C = CALLS[key], g = S.g, p = S.P, a = g.audio, st = o.seat; S.cut(true); p.setWeapon('hoerer'); p.place(o.desk[0], o.desk[1], o.desk[2]); p.an.play(o.sit === false ? 'phone' : 'sitPhone', { loop: true }); const k = S.npc('kunde', st.x, st.z + 0.05, 0, { id: 'kunde', look: S.look(C.look), idle: 'sitPhone' }); k.name = C.name; k.voice = C.v; k.setWeapon('hoerer'); k.an.play('sitPhone', { loop: true }); k.lookAt = null; k.mood = 'neutral'; k.an.setFace('neutral');
  const T = new Tel(S.dom, C.name, C.sum), camK = (near) => S.shot(near ? { p: [st.x + 0.55, 1.42, st.z + 1.75], l: [st.x - 0.12, 1.12, st.z], p2: [st.x + 0.48, 1.40, st.z + 1.55], fov: 38, t: 7, ease: 'l' } : { p: [st.x + 1.2, 1.7, st.z + 3.9], l: [st.x - 0.1, 1.0, st.z], p2: [st.x + 0.9, 1.6, st.z + 3.3], fov: 44, t: 8, ease: 'l' }), camP = () => { const y = o.desk[2], s = Math.random() < 0.5 ? 1 : -1, X = p.pos.x, Z = p.pos.z, d = 1.75, q = y + s * 0.55; S.shot({ p: [X + Math.sin(q) * d, 1.46, Z + Math.cos(q) * d], l: [X, 1.16, Z], p2: [X + Math.sin(q) * (d - 0.2), 1.44, Z + Math.cos(q) * (d - 0.2)], fov: 38, t: 7, ease: 'l' }); };
  const said = { cam: false, lookAt: false }, kunde = (t, face) => { camK(Math.random() < 0.75); return S.say('kunde', t, Object.assign({ face }, said)); }, ich = (t, face) => { camP(); return S.say('raffke', t, Object.assign({ face: face || 'smug' }, said)); };
  camP(); a.play('abheben', null, 0.9); await S.wait(0.4); a.play('freiton', null, 0.5); await S.wait(0.9); await kunde(C.open); await ich(C.pitch, 'grin'); let res = 0;
  for (const [ein, ant] of C.rounds) { await kunde(ein, pick(['neutral', 'angry', 'smug'])); camP(); const L = shuffle(ant), i = await S.choice(null, L.map((x) => x[0]), { time: o.time || 14, def: 9 }), x = L[i] || pick(STUMM); await ich(x[0], x[2] ? 'neutral' : 'grin'); T.add(x[1], x[2]); a.play(x[2] ? 'besetzt' : 'kaching', null, x[2] ? 0.45 : 0.35); await kunde(x[3], x[2] ? 'angry' : 'happy'); if (T.m >= 3) { res = -1; break; } }
  const won = res === 0 && T.g >= 4; let sum = 0; if (won) { sum = T.worth(); camK(true); await S.say('kunde', C.win, Object.assign({ face: 'happy' }, said)); g.earn(sum, C.name); a.play('kasse', null, 0.9); g.run.stats.scam += sum; g.run.stats.calls++; } else { camK(true); await S.say('kunde', C.lose, Object.assign({ face: 'angry', play: 'point' }, said)); a.play('besetzt', null, 0.7); }
  T.end(); if (won && C.fate) { S.fadeT = 0; await S.card('WAS WURDE AUS', C.name.split(',')[0], C.fate, 3.6); } p.setWeapon(null); S.put(k); return { won, sum, name: C.name };
}
