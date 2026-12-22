(function (HZ) {
'use strict';

// Stille Post: schreiben, malen, beschreiben, und am Ende das große Blättern
const { esc, stamp } = HZ.UI;
const P = HZ.Play, A = HZ.Audio, St = HZ.Stage, Pad = HZ.Pad, Net = HZ.Net, Ink = HZ.Ink;
const V = () => P.v;
let pen = null, key = '', task = null, sent = '', pages = [], late = 0, anim = 0;
const open = (v) => v.seats.filter(s => s.ask && !s.done && !s.gone).length;
const free = (v) => v.me >= 0 && v.seats[v.me].ask && !v.seats[v.me].done && !v.hold;
const strokes = (q) => (q._s = q._s || (q.k !== undefined ? Ink.join(Ink.doodle(HZ.content.kritzel[q.k], q.s)) : Ink.join((q.d || '').split('.').filter(t => t.length >= 6))));
function again(v) { clearTimeout(late); late = setTimeout(() => { const w = P.v; if (w && w.g === 'post' && w.ph === v.ph) Net.send({ t: 'sync', no: w.no, k: 0 }); }, 500); }
function sync(v) {
  const k = v.no + '/' + v.ph;
  if (key !== k) { key = k; task = null; if (v.phase === 'malt') pen = new Pad.Pen(null); else if (v.phase !== 'schau') pen = null; }
  if (v.task) { if (!v.task.wait) task = v.task; else if (!task) again(v); }
  if (v.book) { const b = v.book, bk = v.no + '/' + b.at; if (pages.key !== bk) { pages = []; pages.key = bk; } b.pages.forEach((q, i) => { if (!q.wait) pages[i] = Object.assign(pages[i] && pages[i]._s ? { _s: pages[i]._s } : {}, q); else if (pages[i]) pages[i].h = q.h; }); if (b.pages.some((q, i) => !pages[i])) again(v); }
}
function submit() { const v = V(); if (!v || sent === key) return; sent = key; P.act({ type: 'bild', x: pen ? pen.raw.slice(0, 300) : [] }); }

P.add('post', {
  must: () => { const v = V(); return v.phase !== 'schau' && free(v); },
  turn: (i) => { const v = V(), b = v.book; return !!b && pages[b.pg] && pages[b.pg].i === i; },
  seat: (s, i) => { const v = V(), b = v.book; return { out: s.gone, tg: s.pts ? `${s.pts} P.` : '', mark: b && pages[b.pg] && pages[b.pg].i === i ? 'star' : '', done: v.phase === 'schau' ? false : s.done }; },
  sub: () => { const v = V(); return v.book ? `Album ${v.book.at + 1} von ${v.book.of}` : `Station ${v.round} von ${v.steps}`; },
  btns() {
    const v = V(), f = free(v);
    if (v.phase === 'satz') return f ? [['idee', 'Idee', 'paper']] : [];
    if (v.phase === 'malt') return f ? [['ab', 'Fertig', 'glow']] : [];
    if (v.phase !== 'schau') return [];
    const q = pages[v.book.pg], can = q && v.me >= 0 && q.i !== v.me && !q.h.includes(v.me);
    return [...(can ? [['herz', 'Herz', 'red']] : []), ...St.more(v)];
  },
  idee() { const i = document.querySelector('#stage form.say input'); if (i) { i.value = HZ.pick(HZ.content.post.satz); A.go('dice', 0.6); } return true; },
  ab() { submit(); return true; },
  undo: () => !!pen && pen.undo(), wipe: () => !!pen && pen.clear(),
  hint: () => { const v = V(), n = open(v); return v.phase !== 'schau' && !free(v) && n ? `Noch ${n} ${v.phase === 'malt' ? (n === 1 ? 'malt' : 'malen') : n === 1 ? 'schreibt' : 'schreiben'}.` : ''; },
  grab(art, x, y, name, el) { if (pen && V().phase === 'malt' && free(V())) pen.grab(art, x, y, el); },
  tick() { const v = V(); if (v.phase === 'malt' && free(v) && P.span() > 0 && P.left() < 1600 && P.left() > 0) submit(); },
  stage() {
    const v = V();
    sync(v);
    const f = free(v);
    if (v.phase === 'satz') return St.card({ k: 'satz', kick: 'Station 1', title: 'Schreib einen Satz', text: 'Der Nächste muss ihn malen. Je verrückter, desto besser.' }) + (f ? St.input({ k: 'satz', send: 'text', max: 70, ph: 'Ein Fisch fährt Fahrrad' }) : '');
    if (v.phase === 'malt') {
      if (v.me < 0 || !task) return St.wait(open(v), 'malen gerade.');
      return `<div class="saidbox" data-k="auf${v.ph}">${esc(task.t)}</div>${Pad.sheet('m' + v.ph, { edit: f })}${f ? Pad.tools() : ''}`;
    }
    if (v.phase === 'raet') {
      if (v.me < 0 || !task) return St.wait(open(v), 'überlegen gerade.');
      return `<div class="stagehead small">Was soll das sein?</div>${Pad.sheet('r' + v.ph)}${f ? St.input({ k: 'raet' + v.ph, send: 'text', max: 70, ph: 'Das ist …' }) : ''}`;
    }
    const b = v.book;
    if (!b) return '';
    const head = `<div class="stagehead small" data-k="alb${b.at}">Album von ${esc(P.at(b.by))}</div>`;
    if (b.pg >= b.n) return head + `<div class="stagehead" data-k="war${b.at}"><small>Am Anfang stand</small></div><div class="saidbox" data-k="a">${esc((pages[0] || {}).t || '')}</div><div class="stagehead" data-k="wurde${b.at}"><small>und heraus kam</small></div><div class="saidbox end" data-k="b">${esc((pages[b.n - 1] || {}).t || '')}</div><div class="verdict ${b.ok ? 'ok' : ''}" data-k="urteil${b.at}">${b.ok ? 'Angekommen!' : 'Knapp daneben'}</div>`;
    const q = pages[b.pg], was = pages[b.pg - 1];
    if (!q) return head;
    const by = `<div class="vom" data-k="vom${b.at}_${b.pg}">${St.face(v.seats[q.i].id)}<b>${esc(P.at(q.i))}</b>${q.h.length ? `<em>${'<svg viewBox="-50 -50 100 100"><path d="M0 40C-60 0-46-42-20-40-8-39 0-28 0-20 0-28 8-39 20-40 46-42 60 0 0 40Z" fill="#ff4b3a" stroke="#101833" stroke-width="7"/></svg>'.repeat(Math.min(8, q.h.length))}</em>` : ''}</div>`;
    return head + (was ? (was.t ? `<div class="saidbox alt" data-k="alt${b.at}_${b.pg}">${esc(was.t)}</div>` : Pad.sheet(`alt${b.at}_${b.pg}`, { cls: 'klein' })) : '')
      + (q.t ? `<div class="saidbox gross" data-k="neu${b.at}_${b.pg}">${esc(q.t)}</div>` : Pad.sheet(`neu${b.at}_${b.pg}`)) + by;
  },
  after(el) {
    const v = V(), big = el.querySelector('.papier:not(.klein) canvas'), small = el.querySelector('.papier.klein canvas');
    if (v.phase === 'malt') { if (pen && big) { const neu = pen.c !== big; pen.c = big; pen.show(neu); } return; }
    if (v.phase === 'raet') { if (big && task && !task.wait && (big._k !== key || big._w !== big.clientWidth)) { big._k = key; big._w = big.clientWidth; Pad.paint(big, strokes(task)); } return; }
    if (!v.book) return;
    if (small && pages[v.book.pg - 1]) Pad.paint(small, strokes(pages[v.book.pg - 1]));
    if (big && pages[v.book.pg] && !pages[v.book.pg].t) {
      const q = pages[v.book.pg];
      if (big._q === q.i + '/' + key && big._w === big.clientWidth) return;
      const first = big._q === undefined; big._q = q.i + '/' + key; big._w = big.clientWidth;
      if (!first) { Pad.paint(big, strokes(q)); return; }
      const t0 = performance.now(), s = strokes(q); cancelAnimationFrame(anim);
      const f = () => { if (!big.isConnected) return; const t = Math.min(1, (performance.now() - t0) / 2600); Pad.paint(big, s, t); if (Math.random() < 0.1) A.go('kratz', 0.35); if (t < 1) anim = requestAnimationFrame(f); };
      f();
    }
  },
  leave() { key = ''; pen = null; task = null; pages = []; sent = ''; clearTimeout(late); cancelAnimationFrame(anim); },
}, {
  satz() { A.go('deal'); Pad.gallery.length = 0; },
  malt() { stamp('Malen!', { ms: 900, sound: 'sting' }); },
  raet() { stamp('Was ist das?', { ms: 1000, sound: 'whoosh' }); },
  blatt(e) {
    const v = V(), q = pages[e.k];
    A.go(e.k ? 'whoosh' : 'drum');
    if (q && q.t) setTimeout(() => St.speak(q.t), 350);
    if (q && !q.t) Pad.keep({ key: `${v.no}/${e.a}/${e.k}`, w: (pages[e.k - 1] || {}).t || 'Bild', by: P.at(q.i), s: strokes(q) });
    if (v.book && e.k >= v.book.n) { if (e.ok) { P.FX.confetti(110); A.go('crowd'); } else A.go('sting'); }
  },
  herz(e, x) { x.pop(e.to, 'Herz!', 'good'); A.go('neon'); const q = P.spotOf(e.to); if (q) P.FX.sparks(q.x, q.y, 14, [1, 0.35, 0.3]); if (P.mine(e.to)) A.haptic([20, 30, 40]); },
});
})(globalThis.HZ);
