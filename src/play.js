(function (HZ) {
'use strict';

// Alles, was am Spieltisch zu tippen und zu lesen ist: Plätze, Hinweise, Knöpfe, Auswahl,
// dazu Ansagen, Funken und Töne zu jedem Ereignis.
const { $, esc, btn, stamp, toast, does } = HZ.UI;
const G = HZ.Gfx, T = HZ.Table, A = HZ.Audio, Art = HZ.Art, I = Art.ICON, Net = HZ.Net;
const rank = HZ.rank, suit = HZ.suit, PI = Math.PI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const P = HZ.Play = { picker: '' };
let sv = null, v = null, L = null;          // Stand vom Gastgeber, gezeigter Stand, erlaubte Züge
let clocks = {}, clockAt = 0, warned = 0, wasMine = false, flash = null;
const nm = (id) => HZ.App.name(id);
const at = (i) => nm(v.seats[i].id);
const me = () => (v.me >= 0 ? v.seats[v.me] : null);
const mine = (id) => !!v && v.me >= 0 && v.seats[v.me].id === id;
const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' und ' + a[a.length - 1]);

// ---------- Neuer Stand ----------
P.state = function (g, left) {
  const neu = !sv || sv.no !== g.no;
  sv = g;
  clocks = left || {};
  clockAt = performance.now();
  if (neu) { closePick(); flash = null; warned = 0; wasMine = false; HZ.UI.clearStamp(); pops.clear(); for (const d of document.querySelectorAll('.pop,.fly')) d.remove(); }
  P.show(g.ev, neu);
};
P.show = function (evs, neu) {
  if (!sv) return;
  const def = HZ.games[sv.g];
  v = HZ.clone(sv);
  if (v.me >= 0) for (const p of Net.pending) { try { def.predict(v, p.a); } catch (e) { /* der Gastgeber entscheidet */ } }
  L = v.me >= 0 ? def.legal(v) : { play: {}, btn: [] };
  P.v = v; P.L = L;
  const ui = GAME[v.g], any = Object.keys(L.play).length, must = v.me >= 0 && ui.must();
  T.playable = def.party || v.g === 'poker' || (v.g === 'stiche' && v.phase !== 'play') || v.g === 'blackjack' || (v.g === 'durak' && any && me().passed) ? null : any ? L.play : must ? {} : null;
  T.quiet = !!T.playable && v.hand.every(c => L.play[c]);
  T.canDrag = !!any;
  T.set(v, evs, nm);
  T.glow = ui.glow ? ui.glow() : null;
  if (P.picker && !(must && (P.picker !== 'suit' || any))) closePick();
  paint();
  for (const e of evs) { try { event(e, evs); } catch (x) { if (window.HZ_DEBUG) console.warn(x); } }
  const now = must && !v.over;
  if (now && !wasMine) { A.go('turn', 1, 0.12); A.haptic([26, 50, 26]); }
  wasMine = now;
  if (ui.open && now) ui.open(neu);
};
// Partyspiele melden sich hier mit ihrer Oberfläche an, was fehlt, kommt aus den Vorgaben
P.add = function (id, ui, ev) {
  GAME[id] = Object.assign({
    mode: () => 'bench',
    must: () => { const m = me(); return !!m && m.ask && !m.done && !v.hold; },
    turn: (i) => v.seats[i].ask && !v.seats[i].done,
    seat: (s) => ({ out: s.gone, tg: s.pts ? `${s.pts}` : '' }),
    hint: () => '', btns: () => [], stage: () => '', spot() {}, tap() {},
  }, ui);
  EV[id] = ev || {};
};
// Zug aus der Bühne: das Spiel darf ihn ablehnen
P.party = function (type, val) { if (!v || v.over) return false; const g = GAME[v.g]; if (g[type]) return g[type](val); return act({ type, x: val }); };
P.act = (a) => act(a);
P.me = me; P.mine = mine; P.nm = nm; P.at = at; P.du = (i) => (i === v.me ? 'Du' : at(i)); P.list = list; P.redraw = () => { if (v) paint(); };
P.left = () => (clocks.all ? Math.max(0, clocks.all[0] - (performance.now() - clockAt)) : 0);
P.span = () => (clocks.all ? clocks.all[1] : 0);
P.clear = function () { const ui = v && GAME[v.g]; if (ui && ui.leave) ui.leave(); if (HZ.Stage) { HZ.Stage.morph($('stage'), ''); HZ.Stage.hush(); } $('table').classList.remove('party'); sv = v = L = null; P.v = null; T.clear(); closePick(); for (const [, e] of els) e.remove(); els.clear(); for (const [, e] of labs) e.remove(); labs.clear(); $('bar').innerHTML = ''; sig = ''; };
P.relayout = function () { if (!v) return; T.relayout(nm); paint(); };
// Der Gastgeber hat einen Zug abgelehnt: alles wieder an den richtigen Platz
P.refused = function () { if (sv) P.show([]); };
P.repaint = () => { if (v) paint(); };
P.names = () => { if (v) { P.show([]); } };

function act(a) {
  closePick();
  T.sel.clear(); T.aim = null; T.glow = null; flash = null;
  Net.act(a);
  if (Net.pending.length) P.show([]);
  return true;
}
function no(card, text) {
  T.shake(card); A.go('no'); A.haptic(18);
  if (text) { flash = text; clearTimeout(no.t); no.t = setTimeout(() => { flash = null; if (v) bar(); }, 1900); bar(); }
  return false;
}
const redo = () => { bar(); return false; };

// ---------- Die sieben Spiele ----------
const role = (r) => v.seats.findIndex(s => s.role === r);
const pay = (n) => (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(n);
const COUNT = ['keine', 'eine', 'zwei', 'drei', 'vier'];
const GAME = {
  durak: {
    must: () => { const m = me(); return !m.out && !v.hold && (m.role === 'a' ? !v.table.length : m.role === 'd' ? !v.taking && v.table.some(t => !t.d) : false); },
    turn: (i) => (v.table.length ? role('d') === i && !v.taking && v.table.some(t => !t.d) : role('a') === i),
    seat: (s) => ({ ct: s.out ? '' : s.n, bd: s.out || '', out: s.out, tg: s.out ? 'raus' : s.role === 'd' ? (v.taking ? 'nimmt auf' : 'wehrt ab') : s.role === 'a' ? 'greift an' : s.passed && v.table.length ? 'fertig' : '', cls: s.role === 'a' ? 'hot' : s.role === 'd' ? 'cool' : '' }),
    hint() {
      const m = me(), a = role('a'), d = role('d');
      if (a < 0 || d < 0) return '';
      if (!m) return `${at(a)} greift ${at(d)} an.`;
      if (m.out) return m.out === 1 ? 'Du bist als Erster raus. Lehn dich zurück.' : 'Du bist raus. Lehn dich zurück.';
      const open = v.table.filter(t => !t.d).length, can = Object.keys(L.play).length;
      if (m.role === 'd') {
        if (!v.table.length) return `${at(a)} greift dich an.`;
        if (v.taking) return 'Du nimmst auf. Es darf noch nachgelegt werden.';
        if (!open) return 'Alles geschlagen. Kommt noch was?';
        if (T.aim) return 'Welche Karte willst du schlagen?';
        return can ? (v.push && v.hand.some(c => L.play[c] && L.play[c].some(x => x.type === 'transfer')) ? 'Schlagen, schieben oder aufnehmen.' : open > 1 ? `Schlag alle ${open} Karten oder nimm auf.` : 'Schlag die Karte oder nimm auf.') : 'Da kommst du nicht drüber.';
      }
      if (!v.table.length) return m.role === 'a' ? `Greif ${at(d)} an.` : `${at(a)} greift ${at(d)} an.`;
      if (can && !m.passed) return v.taking ? `${at(d)} nimmt auf. Leg noch was dazu.` : 'Du kannst nachlegen.';
      return v.taking ? `${at(d)} nimmt auf.` : open ? `${at(d)} muss schlagen.` : 'Alles geschlagen.';
    },
    btns() {
      const b = [];
      if (T.aim && L.play[T.aim.card] && L.play[T.aim.card].some(x => x.type === 'transfer')) b.push(['push', 'Schieben', '']);
      if (L.btn.includes('take')) b.push(['take', 'Aufnehmen', Object.keys(L.play).length ? 'paper' : 'red glow']);
      if (L.btn.includes('pass')) b.push(['pass', 'Fertig', 'paper']);
      return b;
    },
    push: () => act({ type: 'transfer', card: T.aim.card }),
    tap(c, drop) {
      const m = L.play[c], my = me();
      if (!m) {
        const open = v.table.some(t => !t.d);
        return no(c, my.out || v.hold ? '' : my.role === 'd' ? (v.taking ? 'Du nimmst schon auf.' : open ? 'Die ist zu niedrig oder die falsche Farbe.' : 'Warte auf den Angriff.')
          : !v.table.length ? 'Du bist gerade nicht dran.' : !v.space ? 'Mehr Karten gehen nicht.' : 'Nur Werte, die schon auf dem Tisch liegen.');
      }
      if (m.length === 1) return act(m[0]);
      const def = m.filter(x => x.type === 'defend'), tr = m.find(x => x.type === 'transfer');
      if (drop) {
        let best = null, d = 1e9;
        for (const x of def) { const s = T.slots[x.target], q = Math.hypot(drop.x - s.x, drop.y - s.y); if (q < d) { d = q; best = x; } }
        return act(tr && d > 78 * T.L.U ? tr : best);
      }
      if (T.aim && T.aim.card === c) return act(def[0]);
      T.aim = { card: c, spots: def.map(x => 'a' + x.target) };
      A.go('tick');
      return redo();
    },
    spot(s) {
      if (!T.aim) return;
      const x = s && s[0] === 'a' && L.play[T.aim.card] && L.play[T.aim.card].find(q => q.type === 'defend' && 'a' + q.target === s);
      if (x) act(x); else { T.aim = null; bar(); }
    },
  },

  maumau: {
    must: () => v.at === v.me && !v.hold,
    turn: (i) => v.at === i,
    seat: (s) => ({ ct: s.n, tg: s.said && s.n <= 2 ? 'Mau!' : '', cls: 'hot' }),
    hint() {
      const m = me();
      if (v.at !== v.me || !m) return v.at >= 0 ? `${at(v.at)} ist dran.` : '';
      const can = Object.keys(L.play).length;
      if (v.drawn) return can ? 'Die passt. Legen oder behalten?' : 'Passt auch nicht.';
      if (v.pend) return can ? `Leg eine 7 drauf oder zieh ${v.pend}.` : `Du musst ${v.pend} Karten ziehen.`;
      return can ? (v.color !== suit(v.top[v.top.length - 1]) ? `Gewünscht ist ${HZ.SUIT_NAME[v.color]}.` : 'Du bist dran.') : 'Nichts passt. Zieh eine Karte.';
    },
    btns() {
      const b = [], can = Object.keys(L.play).length;
      if (L.btn.includes('mau')) b.push(['mau', 'Mau!', 'red glow']);
      if (L.btn.includes('catch')) b.push(['catch', 'Erwischt!', 'red glow']);
      if (L.btn.includes('draw')) b.push(['draw', v.pend ? `${v.pend} ziehen` : 'Ziehen', can ? 'paper' : 'glow']);
      if (L.btn.includes('keep')) b.push(['keep', 'Behalten', can ? 'paper' : 'glow']);
      return b;
    },
    glow: () => (L.btn.includes('draw') && !Object.keys(L.play).length ? ['deck'] : null),
    tap(c) {
      const m = L.play[c];
      if (!m) return no(c, v.at !== v.me ? '' : v.drawn ? 'Nur die gezogene Karte zählt jetzt.' : v.pend ? `Nur eine 7 rettet dich, sonst ${v.pend} ziehen.` : `Leg ${HZ.SUIT_NAME[v.color]}${v.color === suit(v.top[v.top.length - 1]) ? `, ${HZ.rankName(rank(v.top[v.top.length - 1]))}` : ''} oder einen Buben.`);
      if (m[0].wish !== '?') return act(m[0]);
      T.sel.clear(); T.sel.add(c);
      pick('suit', `<div class="card-box"><h3>Welche Farbe wünschst du dir?</h3><div class="suits">${HZ.SUITS.map(s => `<button data-do="wish" data-x="${s}" aria-label="${HZ.SUIT_NAME[s]}"><svg viewBox="-50 -50 100 100"><path d="${Art.SUIT[s]}" fill="${Art.suitColor(s, HZ.Prefs.four)}"/></svg></button>`).join('')}</div></div>`);
      return redo();
    },
    wish: (s) => { const c = [...T.sel][0]; if (c) act({ type: 'play', card: c, wish: s }); },
    spot(s) { if (P.picker) { closePick(); T.sel.clear(); return; } if (s === 'deck' && L.btn.includes('draw')) act({ type: 'draw' }); },
  },

  stiche: {
    must: () => !v.hold && v.at === v.me,
    turn: (i) => v.at === i,
    seat: (s, i) => ({ ct: s.n || '', tg: v.phase === 'bid' ? (s.bid < 0 ? `${s.pts} P.` : `sagt ${s.bid}`) : v.phase === 'ende' ? `${s.pts} P.` : `${s.got} von ${s.bid}`, cls: v.phase === 'bid' ? (s.bid >= 0 ? 'hot' : '') : v.phase === 'ende' ? (s.plus ? 'gut' : '') : s.got === s.bid ? 'gut' : s.got > s.bid ? 'hot' : '', mark: v.phase === 'ende' && s.plus ? 'star' : '' }),
    hint() {
      const m = me();
      if (v.phase === 'ende') return m ? (m.plus ? `Du hast jetzt ${m.pts} Punkte.` : 'Null Punkte in dieser Runde.') : '';
      if (v.phase === 'bid') return v.at === v.me ? (v.nein >= 0 && v.nein <= v.size ? `Wie viele Stiche machst du? ${v.nein} geht nicht.` : 'Wie viele Stiche machst du?') : v.at >= 0 ? `${at(v.at)} sagt an.` : '';
      const st = m ? `Du hast ${m.got} von ${m.bid}.` : '';
      if (v.at !== v.me) return v.at >= 0 ? `${at(v.at)} ist dran. ${st}` : st;
      return v.tab.length ? `${Object.keys(L.play).length < v.hand.length ? `${HZ.SUIT_NAME[suit(v.tab[0].c)]} bedienen` : 'Leg, was du willst'}. ${st}` : `Du spielst aus. ${st}`;
    },
    btns: () => (v.phase === 'bid' && v.at === v.me && !v.hold ? Array.from({ length: v.size + 1 }, (_, n) => ['b' + n, String(n), 'glow', n === v.nein]) : []),
    tap(c) { const m = L.play[c]; if (!m) return no(c, v.phase === 'bid' ? 'Erst ansagen.' : v.at !== v.me ? '' : `Du musst ${HZ.SUIT_NAME[suit(v.tab[0].c)]} bedienen.`); return act(m[0]); },
  },

  praesident: {
    must: () => !v.hold && (v.phase === 'swap' ? !!v.give : v.at === v.me),
    turn: (i) => (v.phase === 'swap' ? v.turn.includes(i) : v.at === i),
    seat: (s) => ({ ct: s.out ? '' : s.n, bd: s.out || '', out: s.out, tg: s.out ? HZ.games.praesident.title(s.out - 1, v.seats.length) : s.passed && v.trick ? 'passt' : '' }),
    hint() {
      const m = me();
      if (v.phase === 'swap') {
        if (!v.give) return 'Oben und unten tauschen Karten.';
        const g = v.give, got = g.got && g.got.length ? `Von ${nm(g.to)} ${g.got.length === 1 ? 'kommt' : 'kommen'} ${list(g.got.map(c => `${HZ.SUIT_NAME[suit(c)]} ${HZ.rankName(rank(c))}`))}. ` : '';
        return `${got}Gib ${g.n === 1 ? 'eine Karte' : g.n + ' Karten'} zurück.`;
      }
      if (m && m.out) return 'Du bist raus. Schau dir den Rest an.';
      if (!m || v.at !== v.me) return v.at >= 0 ? `${at(v.at)} ${v.trick ? 'ist dran' : 'spielt aus'}.` : '';
      if (!v.trick) return T.sel.size > 1 ? 'Tippen nimmt einzelne wieder weg.' : 'Du spielst aus.';
      if (!Object.keys(L.play).length) return 'Da kommst du nicht drüber.';
      return `${['', 'Leg eine höhere Karte', 'Leg ein höheres Paar', 'Leg einen höheren Drilling', 'Leg einen höheren Vierling'][v.trick.n] || `Leg ${v.trick.n} höhere gleiche`}.`;
    },
    btns() {
      const n = T.sel.size, b = [];
      if (v.phase === 'swap') return v.give ? [['give', 'Abgeben', n === v.give.n ? 'glow' : '', n !== v.give.n]] : [];
      if (!v.trick && v.at === v.me && n) b.push(['lay', `${(COUNT[n] || String(n)).replace(/^./, x => x.toUpperCase())} legen`, 'glow']);
      if (L.btn.includes('pass')) b.push(['pass', 'Passen', Object.keys(L.play).length ? 'paper' : 'glow']);
      return b;
    },
    give: () => act({ type: 'give', cards: [...T.sel] }),
    lay: () => act({ type: 'play', cards: [...T.sel] }),
    tap(c, drop) {
      const m = L.play[c];
      if (!m) return no(c, v.at !== v.me ? '' : v.trick && v.trick.n > 1 && rank(c) > v.trick.r ? `Du brauchst ${v.trick.n} gleiche.` : 'Zu niedrig.');
      if (v.phase === 'swap') {
        if (T.sel.has(c)) T.sel.delete(c); else { if (T.sel.size >= v.give.n) T.sel.delete([...T.sel][0]); T.sel.add(c); }
        A.go('tick');
        return redo();
      }
      const g = m[0].group;
      if (v.trick) return act({ type: 'play', cards: [c, ...g.filter(x => x !== c)].slice(0, v.trick.n) });
      if (drop) return act({ type: 'play', cards: T.sel.has(c) ? [...T.sel] : [c] });
      if (g.length === 1) return act({ type: 'play', cards: [c] });
      if (T.sel.size && rank([...T.sel][0]) === rank(c)) { if (T.sel.has(c)) T.sel.delete(c); else T.sel.add(c); } else { T.sel.clear(); g.forEach(x => T.sel.add(x)); }
      A.go('tick');
      return redo();
    },
    spot() { if (T.sel.size) { T.sel.clear(); bar(); } },
  },

  schwimmen: {
    must: () => v.at === v.me && !v.hold,
    turn: (i) => v.at === i,
    seat: (s) => ({ out: s.out, tg: s.out ? 'untergegangen' : s.knocked ? 'hat geklopft' : s.lives === 0 ? 'schwimmt' : '', cls: s.knocked ? 'hot' : s.lives === 0 && !s.out ? 'cool' : '', dots: s.out ? -1 : s.lives }),
    hint() {
      const m = me(), pts = String(v.v).replace('.', ',');
      if (v.show) { const s = v.show; return s.fire ? 'Feuer! Alle anderen verlieren ein Leben.' : s.lose.length ? `${list(s.lose.map(id => (mine(id) ? 'Du' : nm(id))))} ${s.lose.length === 1 ? (mine(s.lose[0]) ? 'verlierst' : 'verliert') : s.lose.some(mine) ? 'verliert' : 'verlieren'} ein Leben.` : ''; }
      if (!m) return v.at >= 0 ? `${at(v.at)} ist dran.` : '';
      if (m.out) return 'Du bist untergegangen. Blubb.';
      const k = v.knock !== null && v.knock !== v.me ? `${at(v.knock)} hat geklopft. ` : '';
      if (v.at !== v.me) return `${k}Du hast ${pts}.`;
      if (T.sel.size) return 'Jetzt eine Karte aus der Mitte antippen.';
      if (P.mid) return 'Jetzt eine eigene Karte antippen.';
      return `${k}Du hast ${pts}. Tausch eine Karte oder nimm einen Knopf.`;
    },
    btns: () => (v.at === v.me && L.btn.length ? [['all', 'Alle drei', 'paper'], ['push', 'Schieben', 'paper'], ...(L.btn.includes('knock') ? [['knock', 'Klopfen', 'red']] : [])] : []),
    glow: () => (v.at === v.me && T.sel.size ? v.mid.map(c => 'm:' + c) : P.mid ? ['m:' + P.mid] : null),
    tap(c, drop) {
      if (!L.play[c]) return no(c);
      if (drop) {
        let best = null, d = 1e9;
        for (const m of v.mid) { const e = T.ents.get(m); if (!e) continue; const s = G.screen(e.cur.x, e.cur.y, e.cur.z), q = Math.hypot(drop.x - s[0], drop.y - s[1]); if (q < d) { d = q; best = m; } }
        return best ? act({ type: 'swap', own: c, mid: best }) : false;
      }
      if (P.mid) { const m = P.mid; P.mid = null; return act({ type: 'swap', own: c, mid: m }); }
      const had = T.sel.has(c);
      T.sel.clear();
      if (!had) T.sel.add(c);
      T.glow = GAME.schwimmen.glow();
      A.go('tick');
      return redo();
    },
    spot(s) {
      if (v.at !== v.me || v.hold) return;
      if (s && s.startsWith('m:')) {
        const m = s.slice(2);
        if (T.sel.size) { const c = [...T.sel][0]; act({ type: 'swap', own: c, mid: m }); return; }
        P.mid = P.mid === m ? null : m; A.go('tick');
      } else { P.mid = null; T.sel.clear(); }
      T.glow = GAME.schwimmen.glow();
      bar();
    },
  },

  luegen: {
    must: () => v.at === v.me && !v.hold,
    turn: (i) => v.at === i,
    seat: (s) => ({ ct: s.n }),
    hint() {
      if (v.reveal) return v.reveal.lie ? `${nm(v.reveal.by)} hat gelogen und nimmt alles.` : `${mine(v.reveal.caller) ? 'Du nimmst' : nm(v.reveal.caller) + ' nimmt'} alles.`;
      if (v.at !== v.me || v.me < 0) return v.at >= 0 ? `${at(v.at)} überlegt.` : '';
      if (v.claim === null) return T.sel.size ? 'Und was sagst du an?' : `Leg 1 bis ${v.max} Karten verdeckt.`;
      return T.sel.size ? `Du behauptest: ${HZ.rankPlural(v.claim)}.` : `Angesagt sind ${HZ.rankPlural(v.claim)}. Glaubst du das?`;
    },
    btns() {
      const n = T.sel.size, b = [];
      if (v.at === v.me && !v.hold && (n || v.claim === null)) b.push(['lay', n ? `${n} legen` : 'Legen', n ? 'glow' : '', !n]);
      if (L.btn.includes('call')) b.push(['call', 'Lüge!', 'red']);
      return b;
    },
    lay() {
      const cards = [...T.sel];
      if (!cards.length) return;
      if (v.claim !== null) { act({ type: 'lay', cards }); return; }
      const own = HZ.byRank(cards), all = HZ.byRank(v.hand), b = [];
      for (let r = v.low; r <= 13; r++) if (!v.dead.includes(r)) b.push(`<button data-do="claim" data-x="${r}" class="${own[r] ? 'has' : ''}">${HZ.rankPlural(r)}${all[r] ? ` <small>${all[r].length}</small>` : ''}</button>`);
      pick('rank', `<div class="card-box"><h3>${cards.length === 1 ? 'Was ist das?' : 'Was sind das?'}</h3><div class="ranks">${b.join('')}</div></div>`);
      bar();
    },
    claim: (r) => act({ type: 'lay', cards: [...T.sel], claim: +r }),
    tap(c, drop) {
      if (!L.play[c]) return no(c);
      if (drop) { if (!T.sel.has(c)) { T.sel.clear(); T.sel.add(c); } if (v.claim !== null) return act({ type: 'lay', cards: [...T.sel] }); GAME.luegen.lay(); return false; }
      if (T.sel.has(c)) T.sel.delete(c); else if (T.sel.size >= L.max) return no(c, `Höchstens ${L.max} Karten.`); else T.sel.add(c);
      closePick();
      A.go('tick');
      return redo();
    },
    spot() { if (P.picker) closePick(); else if (T.sel.size) T.sel.clear(); bar(); },
  },

  poker: {
    must: () => v.at === v.me && !v.hold,
    turn: (i) => v.at === i,
    seat: (s) => ({ ct: '', bd: s.d ? 'D' : '', out: s.out || s.fold, tg: s.out ? 'pleite' : s.allin ? 'All-in' : `${s.chips}`, cls: s.allin ? 'hot' : '' }),
    hint() {
      const m = me();
      if (v.show) return list(v.show.winners.map(w => `${mine(w.id) ? 'Du gewinnst' : nm(w.id) + ' gewinnt'} ${w.n}${w.name ? ` mit ${w.name}` : ''}`)) + '.';
      if (!m) return v.at >= 0 ? `${at(v.at)} ist dran.` : '';
      if (m.out) return 'Deine Chips sind weg. Schau zu, wer alles kriegt.';
      const best = m.fold ? 'Du bist ausgestiegen' : v.best ? v.best : `${m.chips} Chips`;
      return v.at === v.me ? `${best}.` : v.at >= 0 ? `${at(v.at)} ist dran. ${best}.` : `${best}.`;
    },
    btns() {
      const b = [];
      if (v.at !== v.me || !L.btn.length) return b;
      if (L.btn.includes('fold')) b.push(['fold', 'Passen', 'paper']);
      b.push(['call', L.owe > 0 ? (L.owe >= me().chips ? `All-in ${L.owe}` : `Mitgehen ${L.owe}`) : 'Schieben', '']);
      if (L.btn.includes('raise')) b.push(L.min >= L.max ? ['allin', `All-in ${L.max}`, 'red'] : ['raise', v.cur ? 'Erhöhen' : 'Setzen', 'red']);
      return b;
    },
    allin: () => act({ type: 'raise', to: L.max }),
    raise() {
      if (P.picker === 'raise') { closePick(); return; }
      const m = me(), owe = v.cur - m.bet, pot = (f) => clamp(Math.round((v.cur + (v.pot + owe) * f) / 5) * 5, L.min, L.max);
      pick('raise', `<div class="card-box"><div class="raise"><input id="rs" type="range" min="${L.min}" max="${L.max}" step="${L.max - L.min > 5 ? 5 : 1}" value="${L.min}" aria-label="Höhe des Einsatzes">
        <div class="duo">${[['½ Pot', pot(0.5)], ['Pot', pot(1)], ['Alles', L.max]].map(([t, n]) => `<button data-do="rset" data-x="${n}">${t}</button>`).join('')}</div>
        <button class="btn red" data-do="rgo" id="rgo"></button></div></div>`);
      const rs = $('rs'), paintR = () => { const n = +rs.value >= L.max - 4 ? L.max : +rs.value; $('rgo').textContent = n >= L.max ? `Alles rein: ${L.max}` : `${v.cur ? 'Auf' : ''} ${n} ${v.cur ? 'erhöhen' : 'setzen'}`; P.to = n; };
      rs.oninput = () => { paintR(); A.go('tick'); };
      paintR();
      does.rset = (n) => { rs.value = n; paintR(); };
      does.rgo = () => act({ type: 'raise', to: P.to });
    },
    spot() { if (P.picker) closePick(); },
  },

  blackjack: {
    must: () => !v.hold && v.turn.includes(v.me),
    turn: (i) => v.turn.includes(i) && !v.hold,
    seat: (s) => ({ ct: '', out: s.out, tg: s.out ? 'pleite' : v.phase === 'pay' && s.win !== null ? pay(s.win) : `${s.chips}`, cls: v.phase === 'pay' && s.win > 0 ? 'cool' : v.phase === 'pay' && s.win < 0 ? 'hot' : '' }),
    hint() {
      const m = me();
      if (!m) return `Runde ${v.round} von ${v.rounds}.`;
      if (m.out) return 'Deine Chips sind weg. Die Bank bedankt sich.';
      if (v.phase === 'bet') return m.bet ? 'Einsatz steht. Gleich geht es los.' : `Wie viel setzt du? Du hast ${m.chips}.`;
      if (v.phase === 'bank') return 'Die Bank zieht.';
      if (v.phase === 'pay') return m.win > 0 ? `Du gewinnst ${m.win}.` : m.win < 0 ? `Du verlierst ${-m.win}.` : 'Unentschieden, Einsatz zurück.';
      return m.done ? 'Du bist fertig. Die anderen noch nicht.' : m.hands.length > 1 ? `Hand ${m.at + 1} von ${m.hands.length}.` : 'Noch eine Karte?';
    },
    btns() {
      const b = [];
      if (L.btn.includes('hit')) b.push(['hit', 'Karte', '']);
      if (L.btn.includes('stand')) b.push(['stand', 'Halten', 'paper']);
      if (L.btn.includes('double')) b.push(['double', 'Doppeln', 'paper']);
      if (L.btn.includes('split')) b.push(['split', 'Teilen', 'paper']);
      return b;
    },
    open() {
      if (!L.btn.includes('bet') || P.picker === 'bet') return;
      const m = me(), last = v.mine && v.mine.last ? Math.min(v.mine.last, m.chips) : 0, opts = [10, 25, 50, 100].filter(n => n <= m.chips);
      if (!opts.length) opts.push(m.chips);
      pick('bet', `<div class="chips">${opts.map(n => `<button data-do="bet" data-x="${n}" class="c${n}"><b>${n}</b></button>`).join('')}${last && !opts.includes(last) ? `<button data-do="bet" data-x="${last}" class="c0"><b>${last}</b></button>` : ''}</div>`);
    },
    bet: (n) => act({ type: 'bet', n: +n }),
    spot() {},
  },
};
P.GAME = GAME;
// Knöpfe ohne eigene Handlung schicken einfach ihren Namen als Zug
does.move = (t, b) => { if (!v) return; const g = GAME[v.g], y = b && b.dataset.y; if (g[t]) g[t](y); else act(y === undefined ? { type: t } : { type: t, x: /^-?\d+$/.test(y) ? +y : y }); };
does.wish = (s) => GAME.maumau.wish(s);
does.claim = (r) => GAME.luegen.claim(r);
for (let n = 0; n < 10; n++) GAME.stiche['b' + n] = () => act({ type: 'bid', n });
does.bet = (n) => GAME.blackjack.bet(n);

T.on.tap = (c, drop) => { if (!v || v.me < 0 || v.over) return false; const g = GAME[v.g]; return g.tap ? g.tap(c, drop) : false; };
T.on.spot = (s) => { if (!v || v.me < 0 || v.over) return; const g = GAME[v.g]; if (g.spot) g.spot(s); };
T.on.lift = () => { A.go('tick'); };
T.on.scrub = () => { A.go('tick'); A.haptic(4); };

// ---------- Auswahlkästen über der Hand ----------
function pick(kind, html) { P.picker = kind; const p = $('pick'); p.innerHTML = html; p.hidden = false; placePick(); }
function placePick() { if (P.picker) $('pick').style.bottom = G.H - T.L.barY + (['bet', 'suit', 'rank'].includes(P.picker) ? 0 : 6 * T.L.U) + 'px'; }
function closePick() { if (!P.picker) return; P.picker = ''; $('pick').hidden = true; $('pick').innerHTML = ''; }

// ---------- Plätze ----------
const els = new Map(), labs = new Map(), pops = new Map();
const RING = 2 * PI * 55;
function seats() {
  const seen = new Set(), ui = GAME[v.g], small = T.L.size < 40 * T.L.U;
  v.seats.forEach((s, i) => {
    const q = T.L.seat[i], m = HZ.App.member(s.id) || { av: 0, on: true };
    if (!q) return;
    seen.add(s.id);
    let e = els.get(s.id);
    if (!e) {
      e = document.createElement('div');
      e.innerHTML = `<div class="av"></div><svg class="ring" viewBox="0 0 124 124"><circle class="bg" cx="62" cy="62" r="55"/><circle class="fg" cx="62" cy="62" r="55"/></svg><div class="nm"></div><div class="ct"></div><div class="tg"></div><div class="bd"></div>`;
      e.dataset.do = 'seat';
      e.dataset.x = s.id;
      e.p = Object.fromEntries(['av', 'nm', 'ct', 'tg', 'bd', 'fg'].map(k => [k, e.querySelector('.' + k)]));
      els.set(s.id, e);
      $('seats').appendChild(e);
    }
    const x = ui.seat(s, i), turn = !v.over && !v.hold && ui.turn(i), c = clocks[i], away = m.gone || m.on === false;
    if (e.av !== m.av) { e.av = m.av; e.p.av.innerHTML = Art.avatar(m.av); }
    e.className = `seat${q.me ? ' me' : ''}${q.mine ? ' own' : ''}${x.done === undefined ? (s.done ? ' done' : '') : x.done ? ' done' : ''}${x.mark ? ' ' + x.mark : ''}${turn ? ' turn' : ''}${turn && c ? ' timed' : ''}${x.out ? ' out' : ''}${away ? ' off' : ''}${small ? ' tiny' : ''}${q.side ? ' side' : ''}`;
    e.style.setProperty('--s', q.s + 'px');
    e.style.setProperty('--at', `translate(${q.x}px,${q.y}px)`);
    e.style.transform = `translate(${q.x}px,${q.y}px)`;
    put(e.p.nm, x.nm || nm(s.id));
    put(e.p.ct, x.ct === undefined ? '' : String(x.ct));
    put(e.p.bd, x.bd ? String(x.bd) : '');
    const auto = !m.bot && (m.auto || away) && (!x.out || s.gone);
    const tag = auto ? (away ? 'ist weg' : 'Autopilot') : x.tg || '';
    if (x.dots !== undefined && x.dots > 0 && !tag) { const h = '<i></i>'.repeat(x.dots); if (e.dots !== h) { e.dots = h; e.p.tg.innerHTML = h; } e.p.tg.className = 'tg dots'; } else { e.dots = ''; put(e.p.tg, tag); e.p.tg.className = 'tg ' + (auto ? '' : x.cls && tag ? x.cls : ''); }
    ring(e.p.fg, turn && c ? c : null);
  });
  for (const [id, e] of els) if (!seen.has(id)) { e.remove(); els.delete(id); }
}
const put = (e, t) => { if (e._t !== t) { e._t = t; e.textContent = t; e.style.display = t === '' ? 'none' : ''; } };
// Ablaufende Zeit als Ring. Läuft als CSS-Übergang, kostet also keine Rechenzeit.
function ring(fg, c) {
  if (!c) { if (fg.end) { fg.end = 0; fg.style.transition = fg.style.strokeDashoffset = ''; } return; }
  const rest = Math.max(0, c[0] - (performance.now() - clockAt)), end = performance.now() + rest;
  if (fg.end && Math.abs(fg.end - end) < 300) return;
  fg.end = end;
  fg.style.transition = 'none';
  fg.style.strokeDashoffset = RING * (rest / c[1] - 1);
  fg.getBoundingClientRect();
  fg.style.transition = `stroke-dashoffset ${rest}ms linear`;
  fg.style.strokeDashoffset = -RING;
}

function labels() {
  const seen = new Set(), box = $('labels');
  for (const l of T.labels) {
    seen.add(l.k);
    let e = labs.get(l.k);
    if (!e) { e = document.createElement('div'); labs.set(l.k, e); box.appendChild(e); }
    const h = String(l.html);
    if (e._h !== h) { e._h = h; e.innerHTML = h; }
    if (e._c !== l.cls) { e._c = l.cls; e.className = 'lab ' + l.cls; }
    e.style.transform = `translate(${l.x}px,${l.y}px) translate(-50%,-50%)`;
  }
  for (const [k, e] of labs) if (!seen.has(k)) { e.remove(); labs.delete(k); }
}

// ---------- Leiste ----------
let sig = '', clockEnd = 0;
function bar() {
  const U = T.L.U, b = $('bar'), ui = GAME[v.g];
  let bt = v.over || v.me < 0 ? [] : ui.btns(), text = v.over ? '' : flash || ui.hint();
  const party = HZ.games[v.g].party;
  if (v.me < 0 && !v.over) text = `Du schaust zu. ${text}`;
  if (P.picker === 'bet') bt = [];
  const wide = bt.length >= 3 || (bt.length === 2 && G.W < 370 * U + 1 && text.length > 34);
  const s = JSON.stringify(bt) + wide;
  if (!b.firstChild) { b.innerHTML = '<div class="hint"></div><div class="acts"></div><div class="clock" hidden><i></i></div>'; sig = ''; }
  const [h, a, c] = b.children;
  if (sig !== s) { sig = s; a.innerHTML = bt.map(([t, label, cls, off]) => `<button class="btn ${cls}" data-do="move" data-x="${t}"${off ? ' disabled' : ''}>${esc(label)}</button>`).join(''); }
  a.className = 'acts' + (bt.length > 2 ? ' wide' : '') + (bt.length > 3 ? ' many' : '');
  if (h._t !== text) { h._t = text; h.textContent = text; }
  const must = v.me >= 0 && !v.over && ui.must();
  h.className = 'hint' + (flash ? ' bad' : must ? ' mine' : '') + (wide ? ' above' : '');
  b.style.top = T.L.barY + 'px';
  b.style.height = T.L.barH + 'px';
  b.classList.toggle('solo', !text && bt.length > 0);
  b.style.paddingLeft = (v.me >= 0 && !party ? 68 * U : 14 * U) + T.safe.l + 'px';
  // Eigene Uhr
  const k = v.over || v.hold ? null : clocks.all || (v.me >= 0 ? clocks[v.me] : null);
  c.hidden = !k;
  if (k) {
    const rest = Math.max(0, k[0] - (performance.now() - clockAt)), end = performance.now() + rest, i = c.firstChild;
    if (Math.abs(clockEnd - end) > 300) { clockEnd = end; warned = 0; i.style.transition = 'none'; i.style.transform = `scaleX(${rest / k[1]})`; i.getBoundingClientRect(); i.style.transition = `transform ${rest}ms linear`; i.style.transform = 'scaleX(0)'; }
  } else clockEnd = 0;
  placePick();
}
P.ink = (m) => { const g = v && GAME[v.g]; if (g && g.ink) g.ink(m); };
P.tick = function () { // zweimal je Sekunde: letzte Sekunden anmahnen
  if (!v) return;
  boxes();
  if (v.over) return;
  if (GAME[v.g].tick) GAME[v.g].tick();
  if (!clockEnd) return;
  const rest = clockEnd - performance.now();
  if (rest < 5200 && rest > 300 && GAME[v.g].must() && performance.now() - warned > 950) { warned = performance.now(); A.go('slow'); A.haptic(12); }
};

function head() {
  const g = HZ.games[v.g], l = Net.link, sub = { stiche: () => `Runde ${v.no + 1} von ${v.rounds}`, durak: () => `Trumpf ${HZ.SUIT_NAME[v.trump]}`, maumau: () => (v.dir < 0 ? 'andersrum' : ''), poker: () => `Hand ${v.handNo}, Blinds ${v.sb} und ${v.bb}`, blackjack: () => `Runde ${v.round} von ${v.rounds}`, schwimmen: () => `Runde ${v.round}` }[v.g] || GAME[v.g].sub || (g.party && v.rounds ? () => `Runde ${Math.max(1, v.round)} von ${v.rounds}` : null);
  const code = HZ.App.room && HZ.App.room.code;
  const html = `<b data-do="rules">${esc(g.name)}<i>?</i></b>${l.ok ? esc([sub ? sub() : '', HZ.Abend.now() ? `Spiel ${Math.min(HZ.Abend.now().n + (v.over ? 0 : 1), HZ.Abend.now().list.length)}/${HZ.Abend.now().list.length}` : code ? `Raum ${code}` : ''].filter(Boolean).join(', ')) : `<span class="bad">${esc(l.text)}</span>`}`;
  const e = $('info');
  if (e._h !== html) { e._h = html; e.innerHTML = html; }
}
P.head = () => { if (v) head(); };
function paint() {
  document.documentElement.style.setProperty('--u', T.L.U);
  $('stamp').style.setProperty('--sy', T.L.cy + 'px');
  $('table').classList.toggle('full', !T.L.port && v.seats.length > 9);
  const ui = GAME[v.g], party = !!HZ.games[v.g].party, tb = $('table');
  tb.classList.toggle('party', party);
  tb.classList.toggle('ring', party && !!T.L.ring);
  tb.classList.toggle('wide', !T.L.port);
  seats(); labels(); bar(); head();
  if (party) {
    const s = $('stage'), L2 = T.L;
    const u0 = s.style.getPropertyValue('--u');
    s.style.cssText = `--u:${u0 || T.L.U};left:${L2.x0}px;top:${L2.y0}px;width:${L2.x1 - L2.x0}px;height:${Math.max(60, L2.y1 - L2.y0)}px`;
    const neu = HZ.Stage.morph(s, v.over && !ui.keep ? s._html || '' : ui.stage() || '');
    const size = `${s.clientWidth}x${s.clientHeight}`;
    if (neu || s._size !== size) { s._size = size; fit(s); }
    if (ui.after) ui.after(s, neu);
    clearTimeout(boxes.t); boxes.t = setTimeout(boxes, 320);
  }
}
// Wo liegt gerade Oberfläche? Der Kleinkram auf dem Tisch weicht ihr aus
function boxes() {
  if (!v || !T.view || !HZ.games[v.g].party || HZ.App.scr !== 'table') return;
  const out = [], g = GAME[v.g], L = T.L;
  const walk = (e, d) => {
    if (out.length > 46) return;
    const r = e.getBoundingClientRect();
    if (r.width < 3 || r.height < 3) return;
    const c = getComputedStyle(e);
    if (c.visibility === 'hidden' || +c.opacity < 0.05) return;
    if (d < 5 && e.children.length && !(e instanceof SVGElement) && c.backgroundColor === 'rgba(0, 0, 0, 0)' && c.backgroundImage === 'none' && c.borderTopWidth === '0px' && ![...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) { for (const x of e.children) walk(x, d + 1); return; }
    out.push([r.left - 4, r.top - 4, r.right + 4, r.bottom + 4]);
  };
  for (const e of $('stage').children) if (!/\b(arrows)\b/.test(e.getAttribute('class') || '')) walk(e, 0);
  if (g.deco && !g.frei) out.push([L.cx - 128 * L.U, L.cy - 128 * L.U, L.cx + 128 * L.U, L.cy + 128 * L.U]);
  HZ.Props.kram(v, L, out);
}
// Passt der Inhalt nicht auf die Bühne (quer gehaltenes Handy, viele Leute), wird alles darauf etwas kleiner
function fit(s) {
  const U = T.L.U, H = s.clientHeight + 6 * U;
  let k = 1;
  for (let n = 0; n < 7; n++) {
    s.style.setProperty('--u', (U * k).toFixed(4));
    let a = 1e9, b = -1e9;
    for (const e of s.children) if (e.offsetHeight && !/\b(arrows|hit)\b/.test(e.getAttribute('class') || '')) { a = Math.min(a, e.offsetTop); b = Math.max(b, e.offsetTop + e.offsetHeight); }
    const h = b - a;
    if (h <= H || k <= 0.5) break;
    k = Math.max(0.5, k * Math.max(0.8, Math.min(0.97, H / h)));
  }
}

// ---------- Sprechblasen ----------
P.spotOf = function (id) {
  const e = els.get(id) || document.querySelector(`.guest[data-x="${CSS.escape(id)}"] .av`);
  if (!e) return null;
  const r = e.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, s: r.width, e: els.get(id) || e };
};
P.pop = function (id, text, cls, wait) {
  if (wait) { setTimeout(() => P.pop(id, text, cls), wait); return; }
  const q = P.spotOf(id);
  if (!q) return;
  const old = pops.get(id);
  if (old) old.remove();
  const d = document.createElement('div');
  d.className = 'pop ' + (cls || '');
  d.textContent = text;
  document.body.appendChild(d);
  const w = d.offsetWidth, h = d.offsetHeight, below = q.y < h + q.s * 0.7 + 60;
  d.style.left = clamp(q.x - w / 2, 6, G.W - w - 6) + 'px';
  d.style.top = (below ? q.y + q.s * 0.72 : q.y - q.s * 0.62 - h) + 'px';
  pops.set(id, d);
  d.addEventListener('animationend', () => { d.remove(); if (pops.get(id) === d) pops.delete(id); });
};

// ---------- Funken, Staub, Schnipsel ----------
const FX = P.FX = {
  uv(c) { const { cx, y0, s, c: k } = G.cam, Y = y0 - c.y; return [c.x - cx, Y * k - c.z * s]; },
  ring(c, r, col, a, life) { const [u, w] = FX.uv(c); G.emit({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, flat: true, u, v: w, h: 1.5, r: r * 0.35, gr: r * 2.6, c: col, a, life: life || 0.34, kind: 4, m1: 0.32, hold: 1 }); },
  dust(c, n) { const U = T.L ? T.L.U : 1; for (let k = 0; k < n; k++) { const a = Math.random() * 2 * PI, v0 = (50 + Math.random() * 90) * U; G.emit({ x: c.x + Math.cos(a) * 34 * U, y: c.y + Math.sin(a) * 26 * U, z: c.z + 6, vx: Math.cos(a) * v0, vy: Math.sin(a) * v0 * 0.6 - 12, vz: 0, d: 4.5, r: (6 + Math.random() * 9) * U, gr: 26 * U, c: [0.9, 0.78, 0.62], a: 0.16, life: 0.45 + Math.random() * 0.25, kind: 10, m1: 0.4 }); } },
  sparks(x, y, z, n, col, pow) { const U = T.L ? T.L.U : 1; for (let k = 0; k < n; k++) { const a = Math.random() * 2 * PI, v0 = (120 + Math.random() * 330) * U * (pow || 1); G.emit({ x, y, z: z + 8, vx: Math.cos(a) * v0, vy: Math.sin(a) * v0 * 0.72 - 90 * U, vz: Math.random() * 160, g: 620 * U, d: 1.6, r: (2.2 + Math.random() * 2.4) * U, c: col, a: 1, life: 0.34 + Math.random() * 0.42, kind: 11, m1: 0 }); } },
  stars(x, y, n, col) { const U = T.L ? T.L.U : 1; for (let k = 0; k < n; k++) { const a = Math.random() * 2 * PI, r = Math.random() * 40 * U; G.emit({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, z: 30, vx: Math.cos(a) * 40, vy: -30 - Math.random() * 60, g: 0, d: 1, r: (3 + Math.random() * 5) * U, c: col, a: 0.9, life: 0.6 + Math.random() * 0.8, kind: 3, m1: 0 }); } },
  confetti(n, x, y) {
    const U = T.L ? T.L.U : G.unit || 1, C = [[0.95, 0.68, 0.2], [0.86, 0.2, 0.15], [0.99, 0.95, 0.86], [0.2, 0.5, 0.85], [0.25, 0.65, 0.36], [0.85, 0.35, 0.65]];
    for (let k = 0; k < (G.lite ? n / 3 : n); k++) {
      const from = x === undefined, a = Math.random() * 2 * PI, v0 = (90 + Math.random() * 380) * U;
      G.emit({ x: from ? Math.random() * G.W : x, y: from ? -20 - Math.random() * G.H * 0.5 : y, z: 40 + Math.random() * 160, vx: from ? 0 : Math.cos(a) * v0, vy: from ? 60 : Math.sin(a) * v0 - 260 * U, vz: 0, g: (from ? 130 : 520) * U, d: from ? 0.9 : 1.5, r: (4 + Math.random() * 5) * U, asp: 0.5 + Math.random() * 0.5, c: C[k % 6], a: 1, life: from ? 3.4 + Math.random() * 1.8 : 1.5 + Math.random(), hold: 5, kind: 5, m1: 0, spin: 3 + Math.random() * 7, sway: 1 + Math.random() * 6, rot: Math.random() * 6 });
    }
  },
  coins(x, y, n) { FX.sparks(x, y, 20, n, [1, 0.8, 0.3], 0.7); },
  splash(x, y) { const U = T.L ? T.L.U : 1; for (let k = 0; k < 34; k++) { const a = -PI * Math.random(), s = (120 + Math.random() * 260) * U; G.emit({ x, y, z: 30, vx: Math.cos(a) * s * 0.7, vy: Math.sin(a) * s, g: 760 * U, d: 0.6, r: (3 + Math.random() * 6) * U, c: [0.5, 0.86, 1], a: 0.8, life: 0.7 + Math.random() * 0.4, kind: 3, m1: 0.35 }); } },
};
const own = (e) => v && v.me >= 0 && T.on.last === e.c;
T.on.land = (e, kind) => {
  const U = T.L.U, c = e.cur;
  if (kind === 'deal') { A.go('deal'); return; }
  if (kind === 'tick') { A.go('deal', 0.6); return; }
  A.go(kind === 'trump' ? 'trump' : 'slap', e.ord >= 2000 ? 0.7 : 1);
  if (c.p < 0.5) return;
  const big = kind === 'trump';
  if (HZ.Props) HZ.Props.bump(big ? 0.5 : 0.10);
  FX.dust(c, G.lite ? 2 : big ? 9 : 5);
  G.kick((c.x < G.cam.cx ? -1 : 1) * (big ? 0.42 : 0.13));
  if (big) { G.shake = Math.max(G.shake, 5 * U); FX.ring(c, 64 * U, G.neon.slice(), 0.9); FX.sparks(c.x, c.y, c.z, G.lite ? 8 : 26, [1, 0.72, 0.32]); A.haptic([14, 24, 30]); } else A.haptic(own(e) ? 12 : 7);
};

// ---------- Ereignisse ----------
const GOLD = [1, 0.78, 0.3];
const cheer = (id, n) => { const q = P.spotOf(id); if (q) FX.confetti(n, q.x, q.y); };
function event(e, all) {
  const U = T.L.U, cx = T.L.cx, cy = T.L.cy, pop = P.pop, f = EV[v.g] && EV[v.g][e.e];
  if (e.e === 'deal' && v.g !== 'blackjack' && !HZ.games[v.g].party) A.go('shuffle');
  if (f) f(e, { U, cx, cy, pop, all });
}
const EV = {
  durak: {
    take: (e, x) => { x.pop(e.p, 'Ich nehme', 'bad'); if (!mine(e.p)) A.go('whoosh'); },
    transfer: (e, x) => { x.pop(e.p, 'Geschoben!', 'good'); A.go('whoosh'); },
    pickup: (e, x) => { A.go('whoosh', 1, 0.05); x.pop(e.p, `+${e.n}`, 'bad'); },
    bito: () => A.go('whoosh', 1, 0.05),
    out: (e, x) => { x.pop(e.p, e.place === 1 ? 'Als Erster raus!' : 'Raus!', 'good'); cheer(e.p, 46); A.go('sting'); if (mine(e.p)) stamp('Du bist raus!', { color: 'var(--gold)', ms: 1500 }); },
  },
  maumau: {
    penalty: (e, x) => { x.pop(e.p, `+${e.n} Karten`, 'bad'); A.go('no'); if (mine(e.p)) { G.shake = 7; A.haptic([30, 40, 60]); } },
    skip: (e, x) => { x.pop(e.p, 'Aussetzen', 'bad'); },
    wish: (e, x) => x.pop(e.p, `${HZ.SUIT_NAME[e.s]}, bitte`, 'say'),
    turn: () => { stamp('Andersrum', { cls: 'soft', ms: 900 }); A.go('whoosh'); },
    again: (e, x) => x.pop(e.p, 'Noch mal', 'good'),
    mau: (e, x) => { x.pop(e.p, 'Mau!', 'say good'); A.go('sting'); },
    caught: (e, x) => { stamp('Erwischt!', { color: 'var(--red)', cls: 'ink', ms: 1300, sound: 'burn' }); x.pop(e.p, 'Mau vergessen', 'bad'); },
    maumau: (e) => { stamp('Mau-Mau!', { ms: 1500 }); cheer(e.p, 90); },
    shuffle: () => A.go('shuffle'),
  },
  stiche: {
    bid: (e, x) => { if (!mine(e.p)) x.pop(e.p, `${e.n} ${e.n === 1 ? 'Stich' : 'Stiche'}`, 'say'); A.go('tap'); },
    los: (e) => { A.go('knock'); void e; },
    stich: (e, x) => { setTimeout(() => { x.pop(e.p, 'Stich!', 'say good'); A.go('turn'); if (mine(e.p)) A.haptic([25, 25, 50]); }, 420); },
    clear: () => A.go('whoosh'),
    wertung: (e, x) => { let k = 0; for (const [id, n] of e.l) { if (!n) continue; const d = 260 + k++ * 160; x.pop(id, `+${n}`, 'good', d); if (mine(id)) setTimeout(() => { A.go('sting'); A.haptic([30, 30, 80]); cheer(id, 60); }, d); } if (!k) stamp('Alle daneben!', { ms: 1300, cls: 'soft', sound: 'crowd' }); },
  },
  praesident: {
    deal: () => {},
    tribute: (e, x) => { if (mine(e.p) || mine(e.to)) x.pop(e.p, e.n === 1 ? 'Gibt seine beste Karte' : `Gibt seine ${e.n} besten`, '', 900); },
    pass: (e, x) => { if (!mine(e.p)) x.pop(e.p, 'Passt', ''); },
    out: (e, x) => { const t = HZ.games.praesident.title(e.place - 1, v.seats.length); x.pop(e.p, t, 'good'); cheer(e.p, 50); if (e.place === 1) stamp(mine(e.p) ? 'Du bist Präsident' : `${nm(e.p)}\nist Präsident`, { color: '#ffd166', ms: 1700, sound: 'sting' }); },
    clear: () => A.go('whoosh'),
  },
  schwimmen: {
    all: (e, x) => { x.pop(e.p, 'Alle drei', ''); A.go('whoosh'); },
    push: (e, x) => x.pop(e.p, 'Schiebt', ''),
    knock: (e, x) => { stamp(mine(e.p) ? 'Geklopft' : `${nm(e.p)}\nklopft`, { ms: 1200 }); A.go('knock'); A.haptic([40, 90, 40]); G.shake = 6; G.kick(0.5); void x; },
    newmid: () => A.go('whoosh'),
    show: (e, x) => { if (e.hit) { stamp(e.fire ? 'Feuer!' : '31!', { color: '#ff8a3c', ms: 1500, sound: 'burn' }); G.shake = 8; FX.sparks(x.cx, x.cy, 20, 60, [1, 0.55, 0.2], 1.4); } },
    life: (e, x) => { x.pop(e.p, 'Ein Leben weg', 'bad', 700); if (mine(e.p)) A.haptic([60, 40, 60]); },
    drown: (e, x) => { x.pop(e.p, 'Blubb …', 'say', 700); setTimeout(() => { const q = P.spotOf(e.p); A.go('splash'); if (q) FX.splash(q.x, q.y); }, 700); },
  },
  luegen: {
    quad: (e, x) => x.pop(e.p, `Vier ${HZ.rankPlural(e.r)} raus`, 'good'),
    call: (e, x) => {
      x.pop(e.p, 'Lüge!', 'say bad');
      A.go('knock');
      const w = 420 + e.cards.length * 230 + 240;
      stamp(e.lie ? 'Gelogen!' : 'Ehrlich!', { wait: w, color: e.lie ? 'var(--red)' : '#2f8f4e', cls: 'ink', ms: 1500, sound: e.lie ? 'burn' : 'sting', keep: true });
      setTimeout(() => { if (!v || v.g !== 'luegen') return; G.shake = 7; G.kick(0.4); if (mine(e.lie ? e.to : e.p)) A.haptic([60, 40, 90]); }, w);
    },
    pickup: (e, x) => { x.pop(e.p, `+${e.n}`, 'bad'); A.go('whoosh'); },
  },
  poker: {
    hand: (e) => { A.go('shuffle'); if (e.up) toast(`Die Blinds steigen auf ${e.sb} und ${e.bb}.`); },
    board: (e, x) => { void x; },
    fold: (e, x) => { x.pop(e.p, 'Passt', ''); A.go('whoosh'); },
    check: (e, x) => { x.pop(e.p, 'Schiebt', ''); A.go('knock', 0.6); },
    call: (e, x) => { x.pop(e.p, e.allin ? 'All-in!' : 'Geht mit', e.allin ? 'bad' : ''); A.go('chip'); },
    raise: (e, x) => { x.pop(e.p, e.allin ? 'All-in!' : e.first ? `Setzt ${e.to}` : `Erhöht auf ${e.to}`, e.allin ? 'bad' : 'good'); A.go('chip'); if (e.allin) { stamp('All-in!', { ms: 1100, sound: 'sting' }); G.shake = 6; } },
    win: (e, x) => { for (const w of e.w) { x.pop(w.p, `+${w.n}`, 'good', 350); setTimeout(() => { const q = P.spotOf(w.p); A.go('chip'); if (q) { FX.coins(q.x, q.y, 34); cheer(w.p, 24); } }, 350); } if (!e.fold && e.w[0].name) stamp(e.w[0].name, { cls: 'soft', color: '#ffb52e', ms: 2100, wait: 300, y: T.L.cy + 118 * x.U }); },
    bust: (e, x) => { x.pop(e.p, 'Pleite', 'bad', 500); },
  },
  blackjack: {
    shuffle: () => A.go('shuffle'),
    round: (e) => { stamp(`Runde ${e.no}`, { cls: 'soft', ms: 900 }); },
    bet: (e, x) => { void x; A.go('chip'); },
    double: (e, x) => { x.pop(e.p, 'Doppelt', 'good'); A.go('chip'); },
    split: (e, x) => { x.pop(e.p, 'Teilt', 'good'); A.go('chip'); },
    stand: (e, x) => { if (!mine(e.p)) x.pop(e.p, 'Hält', ''); },
    bust: (e, x) => { x.pop(e.p, 'Überkauft', 'bad'); if (mine(e.p)) { stamp('Überkauft', { cls: 'soft', color: 'var(--red)', ms: 1000, wait: 260 }); A.go('no'); } },
    blackjack: (e, x) => { x.pop(e.p, 'Blackjack!', 'say good', 600); cheer(e.p, 40); if (mine(e.p)) stamp('Blackjack!', { wait: 700, ms: 1500, sound: 'win' }); },
    pay: (e, x) => { for (const r of e.r) { if (r.n > 0 && mine(r.p)) { const q = P.spotOf(r.p); A.go('chip'); FX.coins(q ? q.x : x.cx, q ? q.y : x.cy, 40); stamp(`+${r.n}`, { cls: 'soft', color: '#ffd34d', ms: 1300 }); } else if (r.n < 0 && mine(r.p)) stamp(`−${-r.n}`, { cls: 'soft', color: 'var(--red)', ms: 1100 }); } },
    broke: (e, x) => x.pop(e.p, 'Pleite', 'bad', 300),
  },
};

// ---------- Sprüche und Wurfgeschosse ----------
P.throwAt = function (from, to, n) {
  const kind = HZ.THROWS[n], b = P.spotOf(to), a = P.spotOf(from) || { x: G.W / 2, y: -40, s: 40 };
  if (!b) return;
  const d = document.createElement('div');
  d.className = 'fly';
  d.innerHTML = Art.THROW[kind];
  document.body.appendChild(d);
  const mx = (a.x + b.x) / 2, my = Math.min(a.y, b.y) - 90 * (G.unit || 1), pts = [];
  for (let k = 0; k <= 12; k++) { const t = k / 12, u = 1 - t; pts.push({ transform: `translate(${u * u * a.x + 2 * u * t * mx + t * t * b.x}px,${u * u * a.y + 2 * u * t * my + t * t * b.y}px) rotate(${t * ({ bier: 360, eimer: 180, kuss: 0, konfetti: -40, torte: 360, fisch: 720 }[kind] ?? 640)}deg) scale(${0.55 + Math.sin(t * PI) * 0.75})` }); }
  A.go('whoosh');
  const an = d.animate(pts, { duration: 560, easing: 'cubic-bezier(.3,.1,.7,1)' });
  an.onfinish = () => {
    d.remove();
    const q = P.spotOf(to) || b, U = G.unit || 1;
    A.go(HIT[kind][0]);
    if (HZ.App.isMe(to)) { A.haptic([30, 30, 50]); G.shake = Math.max(G.shake, 5); }
    if (!HIT[kind][2] && q.e && els.get(to)) { q.e.classList.remove('hurt'); void q.e.offsetWidth; q.e.classList.add('hurt'); setTimeout(() => q.e.classList.remove('hurt'), 500); }
    HIT[kind][1](q, U, kind);
  };
};
// Was nach dem Treffer am Spieler hängen bleibt: ein Bild, das sich danach verabschiedet
function sticker(q, html, cls, ms, scale) {
  const s = document.createElement('div');
  s.className = 'hit ' + cls;
  s.style.cssText = `left:${q.x}px;top:${q.y}px;--w:${q.s * (scale || 1)}px`;
  s.innerHTML = html;
  document.body.appendChild(s);
  setTimeout(() => s.remove(), ms);
}
const puffs = (q, U, n, col, a, r) => { for (let k = 0; k < n; k++) { const w = Math.random() * 2 * PI, v0 = (40 + Math.random() * 130) * U; G.emit({ x: q.x, y: q.y, z: 40, vx: Math.cos(w) * v0, vy: Math.sin(w) * v0 - 30 * U, g: 70 * U, d: 2.6, r: (r || 7) * (0.6 + Math.random()) * U, gr: 16 * U, c: col, a, life: 0.6 + Math.random() * 0.5, kind: 10, m1: 0.5 }); } };
// Klang, Wirkung, ob die Figur ruhig bleibt
const HIT = {
  tomate: ['splat', (q, U) => splat(q, U)],
  rose: ['sting', (q) => FX.stars(q.x, q.y, 26, [1, 0.45, 0.55]), true],
  pantoffel: ['knock', (q) => FX.dust({ x: q.x, y: q.y, z: 20 }, 9)],
  bier: ['clink', (q) => FX.stars(q.x, q.y, 18, [1, 0.82, 0.35])],
  torte: ['splat', (q, U) => { splat(q, U, ['#fff3df', '#c99a62', '#ffffff', [1, 0.93, 0.82]]); setTimeout(() => sticker(q, `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="17" fill="#d3372a" stroke="#191d2e" stroke-width="5"/><path d="M54 34C58 20 68 16 76 18" fill="none" stroke="#191d2e" stroke-width="5" stroke-linecap="round"/><ellipse cx="44" cy="44" rx="5" ry="3.500" fill="#fff" opacity=".8"/></svg>`, 'kirsche', 1500, 0.55), 160); }],
  schneeball: ['schnee', (q, U) => { splat(q, U, ['#f4faff', '#a9c9e4', '#ffffff', [0.92, 0.97, 1]]); puffs(q, U, 16, [0.95, 0.98, 1], 0.55, 8); }],
  huhn: ['quiek', (q, U) => { sticker(q, Art.THROW.huhn, 'huhn', 1500, 1.1); for (let k = 0; k < 14; k++) { const w = Math.random() * 2 * PI, v0 = (60 + Math.random() * 190) * U; G.emit({ x: q.x, y: q.y, z: 40, vx: Math.cos(w) * v0, vy: Math.sin(w) * v0 - 150 * U, g: 190 * U, d: 2.2, r: (4 + Math.random() * 4) * U, asp: 0.45, c: k % 3 ? [1, 0.86, 0.3] : [1, 0.98, 0.9], a: 1, life: 1.2 + Math.random() * 0.7, hold: 4, kind: 5, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 9, m1: Math.random() }); } }],
  eimer: ['splash', (q, U) => { sticker(q, Art.THROW.eimer, 'eimer', 1700, 1.25); for (let k = 0; k < 3; k++) setTimeout(() => FX.splash(q.x, q.y - q.s * (0.6 - k * 0.3)), k * 120); setTimeout(() => sticker(q, [18, 40, 62, 82].map((x, k) => `<i style="left:${x}%;--d:${(k * 0.23) % 0.7}s"></i>`).join(''), 'tropf', 2100), 320); }],
  konfetti: ['knall', (q, U) => { FX.confetti(70, q.x, q.y); FX.sparks(q.x, q.y, 30, 16, [1, 0.85, 0.4], 0.9); }, true],
  kuss: ['schmatz', (q, U) => { sticker(q, Art.THROW.kuss, 'kuss', 2200, 0.72); for (let k = 0; k < 7; k++) sticker({ x: q.x + (Math.random() - 0.5) * q.s * 1.5, y: q.y - Math.random() * q.s * 0.3, s: q.s }, HERZ, 'herz', 1900, 0.18 + Math.random() * 0.2); }, true],
  fisch: ['patsch', (q, U) => { sticker(q, Art.THROW.fisch, 'fisch', 1500, 1.15); FX.splash(q.x, q.y); setTimeout(() => { if (!q.e || !els.get) return; q.e.classList.remove('hurt'); void q.e.offsetWidth; q.e.classList.add('hurt'); setTimeout(() => q.e.classList.remove('hurt'), 500); }, 210); }],
  rolle: ['flatter', (q) => sticker(q, `<svg viewBox="0 0 100 190" preserveAspectRatio="xMidYMin meet"><g fill="#fdfaf2" stroke="#191d2e" stroke-width="3.500" stroke-linejoin="round"><path d="M4 30C20 14 62 4 96 24L92 44C62 28 28 34 10 50Z"/><path d="M8 66C34 48 74 52 98 74L90 92C70 76 36 74 14 86Z"/><path d="M58 78C66 100 52 122 64 146C70 160 62 172 66 184L44 184C40 170 48 158 42 144C32 120 44 100 36 80Z"/></g><path d="M42 104h18M44 128h18M46 152h16" stroke="#b9ae9a" stroke-width="2.500" stroke-dasharray="4 4" fill="none"/></svg>`, 'rolle', 2400, 1.2), true],
};
const HERZ = '<svg viewBox="0 0 100 100"><path d="M50 88C20 64 8 48 8 32C8 16 20 8 32 8C41 8 48 14 50 22C52 14 59 8 68 8C80 8 92 16 92 32C92 48 80 64 50 88Z" fill="#e8415a" stroke="#191d2e" stroke-width="6" stroke-linejoin="round"/></svg>';
function splat(q, U, C) {
  C = C || ['#d8301f', '#7c150f', '#ff9c8a', [0.95, 0.25, 0.15]];
  const s = document.createElement('div');
  s.className = 'splat';
  s.style.cssText = `left:${q.x}px;top:${q.y}px;--w:${q.s * 1.5}px`;
  const n = 15, pts = [], R = Math.random;
  for (let k = 0; k < n; k++) { const w = k / n * 2 * PI + (R() - 0.5) * 0.2, r = k % 2 ? 15 + R() * 6 : 27 + R() * 15; pts.push([Math.cos(w) * r, Math.sin(w) * r * (w < PI ? 1.12 : 0.92)]); }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], f = (q2) => q2.map(z => z.toFixed(1)).join(' ');
  let path = 'M' + f(mid(pts[n - 1], pts[0]));
  pts.forEach((q2, k) => { path += `Q${f(q2)} ${f(mid(q2, pts[(k + 1) % n]))}`; });
  const drops = Array.from({ length: 7 }, () => { const w = R() * 2 * PI, r = 34 + R() * 14; return `<circle cx="${(Math.cos(w) * r).toFixed(1)}" cy="${(Math.sin(w) * r).toFixed(1)}" r="${(1.6 + R() * 3).toFixed(1)}"/>`; }).join('');
  s.innerHTML = `<svg viewBox="-55 -55 110 110"><g fill="${C[0]}" stroke="${C[1]}" stroke-width="2"><path d="${path}Z"/>${drops}<path d="M-9 16c-1 12-2 22 1 27 4 3 6-1 5-9l1-18zM10 14c0 9-1 15 1 20 3 3 5 0 4-6l1-14z" stroke="none"/></g><path d="M-14-9c4-7 13-8 18-5" fill="none" stroke="${C[2]}" stroke-width="4" stroke-linecap="round"/><g fill="#ffd98c"><ellipse cx="7" cy="3" rx="2.6" ry="1.7"/><ellipse cx="-6" cy="6" rx="2" ry="1.4"/><ellipse cx="2" cy="-4" rx="1.8" ry="1.3"/><ellipse cx="13" cy="-8" rx="1.8" ry="1.2"/></g></svg>`;
  document.body.appendChild(s);
  setTimeout(() => s.remove(), 1900);
  FX.sparks(q.x, q.y, 20, 16, C[3], 0.7 * U);
}
let arm = 0;
P.talk = function (to) {
  const r = HZ.App.room, here = v ? v.seats.map(s => s.id) : r ? r.members.map(m => m.id) : [], others = here.filter(id => id !== Net.id);
  const m = to && HZ.App.member(to), host = HZ.App.amHost();
  const says = `<div class="says">${HZ.SAYS.map((s, k) => `<button data-do="say" data-x="${k}">${esc(s)}</button>`).join('')}</div>`;
  const arms = `<div class="arms">${HZ.THROWS.map((t, k) => `<button data-do="arm" data-x="${k}" class="${k === arm ? 'on' : ''}" aria-label="${HZ.THROW_NAME[t]}">${Art.THROW[t]}</button>`).join('')}</div>`;
  if (m) {
    HZ.UI.sheet(m.name, `${arms}${btn('hurl', 'Werfen', 'big', to)}${host && to !== Net.id ? `<div class="stack" style="margin-top:14px">${btn('kick', m.bot ? 'Wegschicken' : 'Aus dem Raum werfen', 'mid paper', to)}</div>` : ''}`, { id: 'wurf' });
    return;
  }
  HZ.UI.sheet('Dazwischenrufen', says + (others.length ? `<p style="text-align:center;font-weight:600;margin:0">Oder etwas werfen, auf wen?</p>${arms}<div class="aims">${others.map(id => { const x = HZ.App.member(id); return x ? `<button data-do="hurl" data-x="${esc(id)}">${Art.avatar(x.av)}${esc(x.name)}</button>` : ''; }).join('')}</div>` : ''), { id: 'rufen' });
};
does.arm = (k, b) => { arm = +k; for (const c of b.parentNode.children) c.classList.toggle('on', c === b); };
does.say = (k) => { HZ.UI.close(); Net.send({ t: 'say', k: +k }); };
does.hurl = (id) => { HZ.UI.close(); Net.send({ t: 'throw', k: arm, to: id }); HZ.Korken.thrown(); };
does.kick = (id) => { HZ.UI.close(); Net.send({ t: 'kick', id }); };
does.seat = (id) => { const ui = v && GAME[v.g]; if (ui && ui.who && ui.who(id)) return; if (id !== Net.id) P.talk(id); };
void I;
})(globalThis.HZ);
