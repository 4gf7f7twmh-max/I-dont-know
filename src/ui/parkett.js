// Anzeige fürs Parkett: Rangliste mit Uhr, Kontostand, Kündigungen, Namensschilder, Todesanzeige, Schlussabrechnung.
import * as THREE from '../../vendor/three.module.min.js';
import { VText, bar, center, wrap } from './vtext.js';
import { KILLNAMES } from '../game/weapons.js';
import { EREIGNIS, TITEL, TOPS, TOT, SIEG, NIEDERLAGE } from '../mp/texte.js';
import { clamp, el, money, num, pick } from '../core/util.js';

const V = new THREE.Vector3(), O = {}, zwei = (t) => String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(Math.floor(t % 60)).padStart(2, '0'), tausend = (n) => (n < 1000 ? num(n) : n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' Mio' : num(n / 1000) + ' T');
export class Parkett {
  constructor(g, A) {
    this.g = g; this.A = A; const H = g.hud; this.uhr = el('div.pk-u'); this.lage = el('div.pk-e'); this.rang = el('div.pk-r'); this.links = el('div.pk-l', this.uhr, this.lage, this.rang); this.bank = el('div.pk-b'); this.feed = el('div.pk-f'); this.ein = el('div.pk-d'); this.totE = el('div.pk-t'); this.tab = el('div.pk-x'); this.e = el('div.pk', this.links, this.bank, this.feed, this.ein); H.ui.append(this.e); H.root.append(this.totE, this.tab); H.root.classList.add('mp');
    this.schild = []; for (let i = 0; i < 12; i++) { const n = el('span'), b = el('i', el('u')), c = el('em'), e = el('div.pk-n', n, b, c); e.style.display = 'none'; H.world.append(e); this.schild.push({ e, n, b: b.firstChild, c, t: '' }); }
    this.zeilen = []; this.t = 0; this.tt = 0; this.sicht = new Map(); this.vt = null; this.liste = null; this.tafelT = 0;
  }
  dispose() { const H = this.g.hud; for (const e of [this.e, this.totE, this.tab]) e.remove(); for (const s of this.schild) s.e.remove(); H.root.classList.remove('mp'); H.setBoss(null); }
  // ---- Meldungen ------------------------------------------------------------------
  meldung(t, cls) { this.g.hud.toast(t, cls); }
  zeile(teile, cls = '') { const e = el('div' + (cls ? '.' + cls : '')); for (const [t, c] of teile) { const s = el('span', t); if (c) s.style.color = `var(--${c})`; e.append(s); } this.feed.append(e); this.zeilen.push({ e, t: 6 }); if (this.zeilen.length > 5) this.zeilen.shift().e.remove(); }
  kuendigung(taeter, kind, opfer, ich, me) {
    const L = KILLNAMES[kind] || KILLNAMES.sturz, t = this.g.bag(L); this.zeile(taeter ? [[taeter, ich ? 'gelb' : 'weiss'], [' ' + t + ' ', 'grau'], [opfer, me ? 'rot' : 'weiss']] : [[opfer, me ? 'rot' : 'weiss'], [' ' + t, 'grau']], ich || me ? 'ich' : ''); if (ich) this.g.hud.killName(t, opfer + ' ist entlassen', kind === 'finisher');
  }
  eingezahlt() { this.bank.classList.remove('neu'); void this.bank.offsetWidth; this.bank.classList.add('neu'); }
  // Farbe der Tresorkreise: grün offen, gold doppelt, rot versiegelt
  tresor() { const L = this.A.L; if (!L) return; const c = this.A.modus ? 0x303840 : this.A.evc === 3 ? 0xff2020 : this.A.evc === 1 ? 0xffd020 : 0x30ff70; for (const t of L.tresore) t.m.material.color.setHex(c); }
  // ---- Tod ----------------------------------------------------------------------------
  tot(o) { this.totE.textContent = ''; this.totE.classList.toggle('on', !!o); if (!o) return; const L = KILLNAMES[o.kind] || KILLNAMES.sturz; this.satz = this.g.bag(TOT); this.totN = el('span'); this.g.hud.unhint(); this.totE.append(el('b', 'GEFEUERT'), el('span', o.von ? `von ${o.von}. Grund: ${pick(L)}.` : `Ohne Fremdeinwirkung. ${pick(L)}, du Trottel.`), el('p', this.totN)); this.wt = -1; }
  warten(n) { if (!this.totN || n === this.wt) return; this.wt = n; this.totN.textContent = n === null ? 'Du liegst, bis die anderen den Tagesordnungspunkt überleben.' : this.satz.replace('{n}', Math.max(1, n)); }
  // ---- Abrechnung und Zwischenstand ----------------------------------------------------
  ergebnis(L) { this.liste = L; if (L) { this.totE.classList.remove('on'); this.g.after(this.A.modus ? 1.4 : 1.8, () => { if (this.liste === L) { this.zeigen(true); this.g.audio.play(L[0] && L[0].ich ? 'jubelklein' : 'applaus', null, 0.7); } }); } else { this.voll = false; this.zu(); } }
  zu() { if (this.vt) { this.tab.textContent = ''; this.tab.classList.remove('on'); this.vt = null; } }
  zeigen(ende) {
    const A = this.A, L = ende ? this.liste : A.liste(); if (!this.vt) { this.vt = new VText(this.tab, null); this.tab.classList.add('on'); } this.voll = ende; const max = (k) => Math.max(...L.map((x) => x[k])), mk = max('kills'), mt = max('tode'), rows = [''];
    if (ende && A.modus) rows.push(center((A.sieg ? '{g}' : '{r}') + (A.sieg ? SIEG : NIEDERLAGE)[0]), ...wrap('{w}' + (A.sieg ? SIEG : NIEDERLAGE)[1], 38), `{o} Geschafft: ${A.sieg ? TOPS.length : Math.max(0, A.w - 1)} von ${TOPS.length} Tagesordnungspunkten`, ''); else if (ende) rows.push(center('{y}SCHLUSSABRECHNUNG'), center('{o}Bargeld zählt nur halb. Selber schuld.'), ''); else rows.push(center('{y}ZWISCHENSTAND'), '');
    rows.push('{c} ' + 'NAME'.padEnd(17) + (A.modus ? 'PRÄMIEN'.padStart(11) : 'TRESOR'.padStart(11)) + 'KÜND'.padStart(6) + 'TOT'.padStart(4), '{b}' + '\ue00c'.repeat(40));
    L.slice(0, 8).forEach((x, i) => { const k = ende && !A.modus ? x.konto + x.bar / 2 : x.konto, f = x.ich ? '{k}{Y}' : x.bot ? '{o}' : '{w}'; rows.push(`${f} ${(i + 1 + ' ' + x.name).slice(0, 17).padEnd(17)}${num(k).padStart(11)}${String(x.kills).padStart(6)}${String(x.tode).padStart(4)} `); if (ende) { const s = Object.assign({}, x, { platz: i + 1, von: L.length, konto: x.konto, meist: x.kills === mk && mk > 0 ? 'kills' : x.tode === mt && mt > 0 ? 'tode' : '' }); rows.push('{c}   ' + (A.modus ? (x.kills === mk && mk ? 'Schlimmstes Schwein im Saal' : x.tode === mt && mt ? 'Lag am meisten im Weg' : 'War auch dabei, leider') : TITEL.find(([f1]) => f1(s))[1]).slice(0, 36)); } });
    rows.push(''); if (ende) { this.restZ = el('div.vr'); rows.push(this.restZ); } this.vt.page({ no: 201, name: 'PARKETT-TEXT', rows, solid: true, cls: 'mid' });
  }
  // ---- Bild für Bild ---------------------------------------------------------------------
  update(dt, raw) {
    const A = this.A, g = this.g, H = g.hud, p = g.player; for (let i = this.zeilen.length - 1; i >= 0; i--) { const z = this.zeilen[i]; z.t -= raw; if (z.t < 0.5) z.e.classList.add('out'); if (z.t <= 0) { z.e.remove(); this.zeilen.splice(i, 1); } }
    this.schilder(raw); const k = A.bk > 0.02 && p && !p.dead; if (k) { const b = 'EINZAHLEN ' + bar(A.bk, 12); if (b !== this.eb) this.ein.textContent = this.eb = b; } this.ein.classList.toggle('on', !!k);
    if (this.liste && this.voll) { const s = `  Nächste Runde in ${Math.ceil(A.t)}`; if (s !== this.rs && this.restZ) this.restZ.textContent = this.rs = s; } else if (!this.liste) { const T = g.input.down('tab') && !A.flow.menu.isOpen; if (T && (!this.vt || (this.tt += raw) > 0.5)) { this.tt = 0; this.zeigen(false); } else if (!T) this.zu(); }
    if ((this.t -= raw) > 0) return; this.t = 0.2; const L = A.liste(), rot = A.ph === 1 && !A.modus && A.t < 30;
    this.uhr.textContent = A.modus ? (A.w ? `TOP ${Math.max(1, A.w)} VON ${TOPS.length}` : 'HAUPTVERSAMMLUNG') : zwei(Math.max(0, A.t) + 0.5); this.uhr.classList.toggle('rot', rot);
    const lage = A.getrennt ? 'LEITUNG TOT' : A.evc ? `${EREIGNIS[A.evc][0].toUpperCase()} ${Math.ceil(A.evt)}` : A.modus ? (A.ph === 1 ? `Noch ${this.rest()} Aktionäre` : A.ph === 0 ? `Pause ${Math.ceil(A.t)}` : 'Ende') : A.ph === 0 ? 'Gleich geht es los' : A.ph === 2 ? 'Handel geschlossen' : 'Übernahme'; if (lage !== this.lg) { this.lg = lage; this.lage.textContent = lage; this.lage.className = 'pk-e' + (A.evc ? ' heiss' : ''); }
    const s = L.map((x) => x.nid + x.konto + x.name + x.tot + (A.modus ? x.kills : '')).join('|'); if (s !== this.rk) { this.rk = s; this.rang.textContent = ''; L.slice(0, 8).forEach((x, i) => { const e = el('div' + (x.ich ? '.ich' : '') + (x.tot ? '.tot' : ''), el('i', String(i + 1)), el('span', x.name), el('b', A.modus ? String(x.kills) : tausend(x.konto))); this.rang.append(e); }); }
    const b = A.modus ? 'PRÄMIEN ' + money(A.konto) : 'IM TRESOR ' + money(A.konto); if (b !== this.bt) this.bank.textContent = this.bt = b; if ((this.tafelT -= 0.2) <= 0) { this.tafelT = 1; this.tafel(L); }
  }
  rest() { let n = this.A.rest; for (const id of this.A.feinde.keys()) { const a = this.A.wer('g' + id); if (a && !a.dead && !a.gone) n++; } return n; }
  // Kurstafel an der Wand: derselbe Stand, groß genug für den ganzen Saal
  tafel(L) {
    const A = this.A, z = L.slice(0, 5); A.L.tafel((c, w, h) => { c.fillStyle = '#04060c'; c.fillRect(0, 0, w, h); c.textBaseline = 'middle'; c.font = '700 46px "Courier New", monospace'; c.textAlign = 'left'; c.fillStyle = '#ffd040'; c.fillText(A.modus ? 'TAGESORDNUNG' : 'ÜBERNAHMEKURSE', 30, 38); c.textAlign = 'right'; c.fillText(A.modus ? 'TOP ' + (A.w || 1) : zwei(Math.max(0, A.t)), w - 30, 38); c.fillStyle = '#28406a'; c.fillRect(24, 66, w - 48, 4); z.forEach((x, i) => { const y = 108 + i * 56; c.fillStyle = x.ich ? '#ffee00' : i ? '#40ff80' : '#ff60e0'; c.textAlign = 'left'; c.fillText((i + 1) + ' ' + x.name.slice(0, 18), 30, y); c.textAlign = 'right'; c.fillText(A.modus ? x.kills + ' TOTE' : num(x.konto) + ' DM', w - 30, y); }); });
  }
  // Namensschild über jeder Figur, die man sehen kann
  schilder(raw) {
    const g = this.g, L = this.A.L, W = L.world, C = g.engine.camera.position; let n = 0; this.st = (this.st || 0) + 1; for (const a of L.actors) { if (n >= this.schild.length) break; if (a.isPlayer || a.dead || a.gone || !a.nid || a.isEnemy) continue; const d = V.copy(a.center).distanceTo(C); if (d > 30) continue; let s = this.sicht.get(a); if (!s || (this.st + a.id) % 12 === 0) { s = W.sees(C.x, C.y, C.z, a.center.x, a.center.y + 0.5, a.center.z); this.sicht.set(a, s); if (this.sicht.size > 60) this.sicht.clear(); } if (!s) continue; a.headPos(V); V.y += 0.34; if (!g.hud.project(V, O)) continue;
      const q = this.schild[n++], bar1 = a.mine ? a.cash || 0 : this.geldVon(a), t = a.name + '|' + (this.A.modus ? 0 : Math.round(bar1 / 1000)); if (q.t !== t) { q.t = t; q.n.textContent = a.name; q.c.textContent = !this.A.modus && bar1 >= 1000 ? tausend(bar1) + ' DM' : ''; } const h = Math.round(clamp(a.hp / a.maxHp) * 100); if (q.h !== h) { q.h = h; q.b.style.width = h + '%'; } const k = clamp(1.25 - d / 34, 0.62, 1); q.e.style.display = ''; q.e.style.transform = `translate(${O.x.toFixed(1)}px,${O.y.toFixed(1)}px) translate(-50%,-100%) scale(${k.toFixed(2)})`; }
    for (; n < this.schild.length; n++) if (this.schild[n].e.style.display !== 'none') this.schild[n].e.style.display = 'none';
  }
  geldVon(a) { const A = this.A; if (a.nid[0] === 'b' && a.nid.length < 4) { const b = A.bots.get(+a.nid.slice(1)); return b ? b.bar : 0; } for (const p of A.peers.values()) if (p.i === a.nid) return p.sc[0]; return 0; }
}
