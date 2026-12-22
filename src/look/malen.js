(function (HZ) {
'use strict';

// Kritzelei: Wortwahl, Zeichenblatt, Raten, Auflösung
const { esc, stamp, toast, does } = HZ.UI;
const P = HZ.Play, A = HZ.Audio, St = HZ.Stage, Pad = HZ.Pad, Net = HZ.Net, Ink = HZ.Ink;
const V = () => P.v, HARD = ['Leicht', 'Mittel', 'Schwer'];
let pen = null, view = new Pad.View(), key = '', dood = null, timer = 0, late = 0;
const mine = (v) => v.me >= 0 && v.me === v.cur;
const knows = (v) => mine(v) || (v.me >= 0 && v.seats[v.me].done);

// Neues Bild: Stift und Ansicht leeren
function sync(v) {
  const k = v.no + '/' + v.round;
  if (key !== k) {
    key = k; pen = null; dood = null; view.reset(); clearInterval(timer);
    if (mine(v)) { const r = v.round; pen = new Pad.Pen((o) => Net.send(Object.assign({ t: 'ink', r }, o))); }
  }
  if (v.dood && !dood) { dood = Ink.join(Ink.doodle(HZ.content.kritzel[v.dood.k], v.dood.s)); }
  if (v.ink && !pen && !dood && v.inkN !== view.n) view.set(v.ink, v.inkN);
  if (pen && v.ink && v.ink.length && !pen.raw.length) { pen.raw = v.ink.slice(); pen.s = Ink.join(v.ink); }     // nach dem Neuladen weitermalen
  if (!pen && !dood && !v.ink && v.inkN !== view.n) check(v);
}
// Fehlt ein Stück, noch einmal den ganzen Stand holen
function check(v) { clearTimeout(late); late = setTimeout(() => { const w = P.v; if (w && w.g === 'malen' && w.round === v.round && !pen && !dood && view.n !== w.inkN && w.inkN) Net.send({ t: 'sync', no: w.no, k: 0 }); }, 900); }
const strokes = () => (pen ? pen.s : dood || view.s);
const part = (v) => { if (v.phase !== 'malen') return 1; const t = (P.span() - P.left()) / 1000; return Math.max(0, Math.min(1, (t - 1) / 34)); };

P.add('malen', {
  must: () => { const v = V(); return v.phase === 'wahl' ? mine(v) : v.phase === 'malen' && v.me >= 0 && !mine(v) && !v.seats[v.me].done && !v.hold; },
  turn: (i) => i === V().cur && V().phase !== 'zeig',
  seat: (s, i) => { const v = V(); return { out: s.gone, tg: s.pts ? `${s.pts} P.` : '', mark: i === v.cur ? 'star' : '', done: v.got.includes(i) }; },
  sub: () => { const v = V(); return `Bild ${v.round} von ${v.rounds}`; },
  btns() { const v = V(); return v.phase === 'zeig' ? St.more(v) : v.phase === 'malen' && mine(v) ? [['passen', 'Aufgeben', 'paper']] : []; },
  hint: () => { const v = V(); return v.phase === 'malen' && !mine(v) && knows(v) ? 'Erraten! Nichts verraten.' : ''; },
  ink(m) {
    const v = V();
    if (!v || v.phase !== 'malen' || m.r !== v.round || pen || dood) return;
    if (m.n !== view.n + 1) { check(v); return; }
    view.n = m.n;
    if (m.d) view.add(m.d); else if (m.u) view.cut(); else if (m.x) { const n = view.n; view.reset(); view.n = n; view.wake(); }
  },
  grab(art, x, y, name, el) { if (pen && V().phase === 'malen') pen.grab(art, x, y, el); },
  stage() {
    const v = V();
    sync(v);
    if (v.phase === 'wahl') {
      if (!mine(v)) return `${St.who(v.seats[v.cur].id, 'big')}<div class="stagehead">${esc(P.at(v.cur))} sucht sich ein Wort aus<small>Gleich wird geraten. Finger warm machen.</small></div>`;
      return `<div class="stagehead">Was malst du?</div><div class="drei" data-k="drei${v.round}">${v.three.map((t, k) => `<button class="tcard slim" data-k="t${k}" data-do="move" data-x="wort" data-y="${k}" style="--i:${k}"><div class="kick">${HARD[t.l]}</div><div class="wort lang">${esc(t.w)}</div></button>`).join('')}</div>`;
    }
    const z = v.phase === 'zeig';
    let head;
    if (z) head = `<div class="stagehead" data-k="loes">${esc(v.word)}<small>gemalt von ${v.cur === v.me ? 'dir' : esc(P.at(v.cur))}, ${v.got.length ? `${v.got.length} Mal erraten` : 'keiner hat es erraten'}</small></div>`;
    else {
      const t = (P.span() - P.left()) / Math.max(1, P.span()), m = v.mask.split('').map((c, i) => { const q = v.tips.find(x => x[1] === i && t >= x[0]); return q ? q[2] : c; });
      head = `<div class="cliprow malk" data-k="kopf">${St.clock('uhr' + v.ph)}${v.word ? `<div class="wortz">${esc(v.word)}</div>` : `<div class="luecke" data-k="mask">${m.map((c) => (c === ' ' || c === '-' ? `<u>${c === '-' ? '-' : ''}</u>` : `<i>${c === '_' ? '' : esc(c)}</i>`)).join('')}</div>`}</div>`;
    }
    const sheet = Pad.sheet('blatt' + v.round, { edit: !!pen && !z });
    if (z) return head + sheet + `<div class="whos ${v.got.length > 6 ? 'many' : ''}" data-k="got">${v.got.slice(0, 12).map((i) => `<div class="who hot" data-k="g${i}">${St.face(v.seats[i].id)}<span>${esc(P.at(i))}</span><b class="n">+${v.gain[i] || 0}</b></div>`).join('')}</div>`;
    return head + sheet + (pen ? Pad.tools() : v.me >= 0 && !knows(v) ? St.input({ k: 'rate', send: 'rate', max: 40, ph: 'Was ist das?', label: 'Raten' }).replace('data-send', 'data-stay="1" data-send') : '');
  },
  after(el) {
    const v = V(), c = el.querySelector('.papier canvas');
    if (!c) return;
    if (pen) { const neu = pen.c !== c; pen.c = c; pen.show(neu); return; }
    if (dood) { clearInterval(timer); const f = () => { if (!c.isConnected) { clearInterval(timer); return; } Pad.paint(c, dood, part(P.v || v)); if (part(P.v || v) >= 1) clearInterval(timer); }; f(); if (part(v) < 1) timer = setInterval(f, 50); return; }
    if (view.c !== c || view.w !== c.clientWidth) { view.c = c; view.w = c.clientWidth; view.dirty = true; }
    view.wake();
  },
  tick() { const v = V(); if (v.phase === 'malen' && v.tips.length) { const t = (P.span() - P.left()) / Math.max(1, P.span()), n = v.tips.filter(x => t >= x[0]).length; if (n !== P.GAME.malen.nt) { P.GAME.malen.nt = n; if (n) A.go('neon'); P.redraw(); } } },
  leave() { key = ''; pen = null; dood = null; view.reset(); clearInterval(timer); clearTimeout(late); },
}, {
  dran(e) { A.go('deal'); if (P.mine(e.p)) { A.go('turn', 1, 0.15); A.haptic([25, 25, 50]); } if (V().round === 1) Pad.gallery.length = 0; },
  los(e) { stamp(P.mine(e.p) ? 'Mal los!' : 'Was wird das?', { ms: 900, sound: 'sting' }); },
  rate(e, x) { x.pop(e.p, `${e.t}?`, 'say'); A.go('tick'); },
  nah(e, x) { if (P.mine(e.p)) { toast('Ganz nah dran!'); A.go('neon'); A.haptic([20, 20, 20]); } else x.pop(e.p, 'fast!', 'say'); },
  hat(e, x) { x.pop(e.p, e.n === 1 ? 'Erster!' : 'Erraten!', 'good'); A.go('sting'); if (P.mine(e.p)) { stamp('Erraten!', { ms: 900, cls: 'soft' }); const q = P.spotOf(e.p); if (q) P.FX.confetti(40, q.x, q.y); A.haptic([20, 30, 50]); } },
  zeig(e) { const v = V(); A.go(e.n ? 'win' : 'lose', 0.8); if (!e.n) stamp(e.gave ? 'Aufgegeben' : 'Moderne Kunst', { ms: 1300, cls: 'soft' }); const s = strokes(); if (s.length) Pad.keep({ key: v.no + '/' + v.round, w: v.word, by: P.at(v.cur), s: s.map(x => ({ c: x.c, w: x.w, p: x.p.slice() })) }); if (v.me >= 0 && v.gain && v.gain[v.me]) P.pop(v.seats[v.me].id, `+${v.gain[v.me]}`, 'good'); },
});
does.zurueck = () => { const g = P.v && P.GAME[P.v.g]; if (g.undo ? g.undo() : pen && pen.undo()) A.go('whoosh', 0.6); };
does.leer = () => { const g = P.v && P.GAME[P.v.g]; if (g.wipe ? g.wipe() : pen && pen.clear()) A.go('whoosh'); };
})(globalThis.HZ);
