(function (HZ) {
'use strict';

// Alle Spiele auf einen Blick, nach Rubrik sortiert, mit Zufallsgenerator.
const UI = HZ.UI, { $, esc, btn, does, sheet } = UI, Art = HZ.Art, A = HZ.Audio, I = Art.ICON;
const cat = (id) => HZ.games[id].cat || 'karten';
const lobby = () => HZ.App.scr === 'lobby' && HZ.App.room;
const heads = () => (lobby() ? HZ.App.room.members.filter(m => !m.gone && (m.bot || m.on)).length : 0);
const span = (g) => (g.min === g.max ? `${g.min}` : g.max >= 20 ? `ab ${g.min}` : `${g.min} bis ${g.max}`);
const fits = (id) => { const n = heads(), g = HZ.games[id]; return !n || (n >= g.min && n <= g.max); };
let only = 'alle', timer = 0;

function tile(id) {
  const g = HZ.games[id], t = Art.THEME[id], n = heads(), why = !n || fits(id) ? '' : n < g.min ? `erst ab ${g.min}` : `höchstens ${g.max}`;
  return `<button class="tile${why ? ' eng' : ''}" data-do="nimm" data-x="${id}" style="--a:${t.sky || t.felt || '#2f6a55'};--b:${t.back || '#26304f'}"><canvas data-emb="${id}"></canvas><b>${esc(g.name)}</b><small>${why || span(g) + ' Leute'}</small></button>`;
}
does.regal = function () {
  clearInterval(timer);
  const n = heads(), list = (c) => HZ.order.filter(id => cat(id) === c);
  sheet(`${HZ.order.length} Spiele`, `<div class="seg wide">${[['alle', 'Alle'], ...HZ.CATS].map(([k, x]) => `<button data-do="regalc" data-x="${k}" class="${k === only ? 'on' : ''}">${x}</button>`).join('')}</div>${n ? `<p class="hint">${n === 1 ? 'Du bist noch allein.' : n < 13 ? `Ihr seid zu ${HZ.zu(n)}.` : `Ihr seid ${n} Leute.`} Abgedunkelte Spiele passen dafür nicht.</p>` : ''}${HZ.CATS.filter(([c]) => only === 'alle' || only === c).map(([c, name]) => `${only === 'alle' ? `<h3>${name}</h3>` : ''}<div class="tiles">${list(c).map(tile).join('')}</div>`).join('')}<div class="duo uno">${btn('zufall', 'Überrasch mich', 'mid', undefined, 'mix')}</div>`, { id: 'regal', cls: 'abend regal' });
  UI.emblems($('sheet'));
};
does.regalc = (c) => { only = c; A.go('tap'); does.regal(); };
does.nimm = function (id) {
  clearInterval(timer);
  const g = HZ.games[id];
  if (HZ.App.scr === 'home') { HZ.Home.show(id, true); HZ.Home.blink([[0, 0.15], [0.07, 0.9], [0.12, 0.2], [0.2, 1]]); HZ.Home.onpick(id, false); UI.close(); return; }
  if (!HZ.App.amHost()) { UI.rules(id); return; }
  if (!fits(id)) UI.toast(heads() < g.min ? `${g.name} geht erst ab ${g.min} Leuten.` : `${g.name} geht nur bis ${g.max} Leute, der Rest schaut zu.`);
  UI.close();
  HZ.Home.onpick(id, false);
};
// Ein Lichtfeld springt über die Kacheln und wird langsamer
does.zufall = function () {
  const all = [...document.querySelectorAll('.tile:not(.eng)')];
  if (!all.length) return;
  clearTimeout(timer);
  const goal = HZ.pick(all), hops = Math.min(17, 7 + all.length);
  let k = 0, last = null;
  const step = () => {
    if (UI.open !== 'regal') return;
    const e = k >= hops ? goal : HZ.pick(all.filter(x => x !== last && (k < hops - 1 || x !== goal))) || goal;
    if (last) last.classList.remove('an');
    e.classList.add('an');
    if (k > hops - 4 || k === 0) e.scrollIntoView({ block: 'center', behavior: 'smooth' });
    last = e;
    if (k++ >= hops) { e.classList.add('da'); A.go('sting'); A.haptic([30, 40, 60]); timer = setTimeout(() => { if (UI.open === 'regal') does.nimm(e.dataset.x); }, 950); return; }
    A.go('tick'); A.haptic(6);
    timer = setTimeout(step, 60 + k * k * 1.7);
  };
  step();
};
})(globalThis.HZ);
