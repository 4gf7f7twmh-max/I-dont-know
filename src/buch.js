(function (HZ) {
'use strict';

// Stammtischbuch: Wer hat wie oft gewonnen? Merkt sich jede Partie mit mindestens zwei Menschen, nur auf diesem Gerät.
const UI = HZ.UI, { $, esc, does, sheet } = UI, Art = HZ.Art;
const Bu = HZ.Buch = {}, MAX = 120;
const load = () => { try { return JSON.parse(localStorage.getItem('hz-buch')) || {}; } catch (e) { return {}; } };
const D = Object.assign({ p: {}, l: [], n: 0 }, load());
const save = () => { try { localStorage.setItem('hz-buch', JSON.stringify(D)); } catch (e) { /* privater Modus */ } };
// Menschen, die am Tisch sitzen
const leute = (ids) => ids.map(id => HZ.App.member(id)).filter(m => m && !m.bot);
function merke(ms, sieger, durak) {
  for (const m of ms) {
    const p = D.p[m.id] = D.p[m.id] || { g: 0, w: 0, d: 0, e: 0 };
    p.n = m.name; p.a = m.av; p.at = Date.now();
    if (sieger) { p.g++; if (sieger.includes(m.id)) p.w++; if (durak === m.id) p.d++; }
  }
  // Höchstens 60 Namen, die ältesten Gelegenheitsgäste fallen heraus
  const ids = Object.keys(D.p);
  if (ids.length > 60) ids.sort((a, b) => D.p[a].at - D.p[b].at).slice(0, ids.length - 60).forEach(id => { delete D.p[id]; });
}
const zeile = (o) => { D.l.unshift(o); D.l.length = Math.min(D.l.length, MAX); };
Bu.partie = function (v) {
  if (v.me < 0) return;
  const r = v.result, ids = v.seats.filter(s => !s.gone).map(s => s.id), ms = leute(ids);
  if (ms.length < 2) return;
  const sieger = r.winners && r.winners.length ? r.winners : r.winner ? [r.winner] : [], durak = v.g === 'durak' ? r.loser : null;
  merke(ms, sieger, durak);
  D.n++;
  zeile({ t: Date.now(), g: v.g, w: sieger.slice(0, 6).map(HZ.App.name), l: durak ? HZ.App.name(durak) : '' });
  save();
};
Bu.abend = function (pts) {
  const ids = Object.keys(pts), ms = leute(ids), top = Math.max(...ids.map(x => pts[x]));
  if (ms.length < 2) return;
  merke(ms, null, null);
  const vorn = ids.filter(x => pts[x] === top);
  for (const id of vorn) if (D.p[id]) D.p[id].e++;
  zeile({ t: Date.now(), g: '', w: vorn.map(HZ.App.name), l: '' });
  save();
};
const tag = (t) => { const d = new Date(t), h = new Date(), a = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), n = Math.round((a(h) - a(d)) / 864e5); return n === 0 ? 'Heute' : n === 1 ? 'Gestern' : `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear() === h.getFullYear() ? '' : String(d.getFullYear()).slice(2)}`; };
const viele = (n, a, b) => `${n} ${n === 1 ? a : b}`;
Bu.seite = function () {
  const ps = Object.keys(D.p).map(id => Object.assign({ id }, D.p[id])).filter(p => p.g || p.e).sort((a, b) => b.w - a.w || b.w / Math.max(1, b.g) - a.w / Math.max(1, a.g) || b.e - a.e || b.g - a.g);
  if (!ps.length) return `<div class="buchleer"><div class="bwirt">${Art.WIRT}</div><p>Noch leer. Sobald du mit mindestens einem anderen Menschen eine Partie zu Ende spielst, schreibe ich hier mit: wer gewonnen hat, wie oft, und wer der Durak war.</p></div>`;
  const top = Math.max(1, ps[0].w);
  let tagalt = '';
  return `<div class="buch"><h3>${viele(D.n, 'Partie', 'Partien')} zusammen gespielt</h3>${ps.slice(0, 20).map((p, k) => `<div class="bzeile${HZ.App.isMe(p.id) ? ' ich' : ''}"><b class="bplatz">${k + 1}</b><div class="av">${Art.avatar(p.a || 0)}</div><div class="bname"><b>${esc(p.n || 'Gast')}</b><i style="width:${Math.max(3, p.w / top * 100).toFixed(0)}%"></i><small>${viele(p.g, 'Partie', 'Partien')}${p.d ? `, ${p.d} Mal Durak` : ''}${p.e ? `, ${viele(p.e, 'Spieleabend', 'Spieleabende')} gewonnen` : ''}</small></div><div class="bsieg">${p.w}<small>${p.w === 1 ? 'Sieg' : 'Siege'}</small></div></div>`).join('')}
    <h3>Letzte Partien</h3>${D.l.slice(0, 40).map(o => { const t = tag(o.t), neu = t !== tagalt; tagalt = t; return `${neu ? `<div class="btag">${t}</div>` : ''}<div class="beintrag"><b>${o.g ? esc((HZ.games[o.g] || { name: 'Spiel' }).name) : 'Spieleabend'}</b><span>${o.l ? `${esc(o.l)} ist der Durak` : o.w.length ? `${esc(o.w.slice(0, 3).join(', '))}${o.w.length > 3 ? ' und andere' : ''} ${o.w.length > 1 ? 'gewinnen' : 'gewinnt'}` : 'Unentschieden'}</span></div>`; }).join('')}
    <button class="btn paper small bweg" data-do="buchweg">Buch leeren</button></div>`;
};
does.buchweg = function (x, b) {
  if (b.dataset.sicher) { D.p = {}; D.l = []; D.n = 0; save(); does.korken('buch'); return; }
  b.dataset.sicher = 1; b.textContent = 'Wirklich alles löschen?'; b.classList.remove('paper');
};
Bu.daten = D;
void $; void sheet;
})(globalThis.HZ);
