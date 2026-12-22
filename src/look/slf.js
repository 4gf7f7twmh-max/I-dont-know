(function (HZ) {
'use strict';

// Stadt, Land, Fluss: laufendes Alphabet, Zettel mit Zeilen, gemeinsames Prüfen
const { esc, stamp, toast } = HZ.UI;
const P = HZ.Play, A = HZ.Audio, G = HZ.Gfx, St = HZ.Stage;
const V = () => P.v;
let spin = 0, sent = '';
const free = (v) => v.me >= 0 && v.seats[v.me].ask && !v.seats[v.me].done && !v.hold;
const fields = () => [...document.querySelectorAll('#stage .blatt input')];
const first = (t) => (HZ.fold(t)[0] || '').toUpperCase();
const ready = (v) => { const f = fields(); return f.length === v.cats.length && f.every(i => first(i.value) === v.letter); };
function submit() { const v = V(); if (!v || sent === v.no + '/' + v.round) return; sent = v.no + '/' + v.round; P.act({ type: 'fertig', x: fields().map(i => HZ.cleanText(i.value, 36)) }); }

P.add('slf', {
  must: () => { const v = V(); return (v.phase === 'stopp' || v.phase === 'schreib') && free(v); },
  turn: (i) => { const v = V(); return v.phase === 'stopp' && i === v.caller; },
  seat: (s, i) => { const v = V(); return { out: s.gone, tg: s.pts ? `${s.pts} P.` : '', mark: v.phase === 'schreib' && v.fast === i ? 'star' : '', done: v.phase === 'schreib' ? s.done : false }; },
  sub: () => { const v = V(); return `Runde ${v.round} von ${v.rounds}`; },
  btns() {
    const v = V();
    if (v.phase === 'stopp') return v.me === v.caller ? [['stopp', 'Stopp!', 'red glow']] : [];
    if (v.phase === 'schreib') return free(v) ? [['ab', v.fast >= 0 ? 'Abgeben' : 'Fertig!', ready(v) || v.fast >= 0 ? 'glow' : '', v.fast < 0 && !ready(v)]] : [];
    return St.more(v);
  },
  ab() { submit(); return true; },
  hint: () => { const v = V(); if (v.phase === 'schreib' && !free(v)) { const n = v.seats.filter(s => s.ask && !s.done && !s.gone).length; return `Noch ${n} ${n === 1 ? 'schreibt' : 'schreiben'}.`; } return ''; },
  stage() {
    const v = V();
    if (v.phase === 'stopp') return `<div class="stagehead">${v.me === v.caller ? 'Ruf Stopp!' : `${esc(P.at(v.caller))} ruft gleich Stopp`}</div><div class="deckel abc" data-k="abc${v.round}" data-own="1"><b>A</b></div>`;
    if (v.phase === 'schreib') {
      const head = `<div class="cliprow" data-k="kopf"><div class="deckel klein" data-k="l${v.round}"><b>${v.letter}</b></div>${v.fast >= 0 ? St.clock('not' + v.round) : ''}</div>`;
      if (v.me < 0 || v.my) return head + `<div class="blatt zu" data-k="blatt${v.round}">${v.cats.map((c, k) => `<div class="zl"><span>${esc(c)}</span><b>${esc(v.my ? v.my[k] || '' : '')}</b></div>`).join('')}</div>`;
      return head + `<div class="blatt" data-k="blatt${v.round}">${v.cats.map((c, k) => `<label class="zl" data-k="z${k}"><span>${esc(c)}</span><input data-k="i${k}" maxlength="36" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="${k < v.cats.length - 1 ? 'next' : 'done'}" placeholder="${v.letter} …" aria-label="${esc(c)}"></label>`).join('')}</div>`;
    }
    if (v.phase === 'pruef' && v.rows) {
      const l = v.rows, can = v.me >= 0;
      return `<div class="cliprow" data-k="kopf"><div class="deckel klein" data-k="l${v.round}"><b>${v.letter}</b></div><div class="stagehead" data-k="c${v.cat}">${esc(v.cats[v.cat])}<small>${v.cat + 1} von ${v.cats.length}${can ? ', antippen heißt anzweifeln' : ''}</small></div></div>
        <div class="pruef ${l.length > 8 ? 'many' : ''}" data-k="p${v.round}_${v.cat}">${l.map((r, k) => `<button data-k="r${r.i}" data-do="move" data-x="zweifel" data-y="${r.i}" class="${r.t ? '' : 'leer'} ${r.bad ? 'bad' : ''} ${r.i === v.me ? 'mein' : ''}"${can && r.t && !r.auto && r.i !== v.me ? '' : ' disabled'} style="--i:${k}">${St.face(v.seats[r.i].id)}<span>${r.t ? esc(r.t) : 'nichts'}</span>${r.no.length ? `<em>${r.no.length > 3 ? `${r.no.length} ×` : ''}${'?'.repeat(Math.min(3, r.no.length))}</em>` : ''}<strong class="p${r.p}">${r.p || (r.t ? '0' : '')}</strong></button>`).join('')}</div>`;
    }
    if (v.phase === 'stand') return `<div class="stagehead">Zwischenstand</div>${v.seats.length < 9 ? St.hole(110, 'pokal') : ''}${St.scores(v.seats.map((s, i) => ({ id: s.id, pts: s.pts, add: v.got[i], gone: s.gone })).filter(r => !r.gone))}`;
    return '';
  },
  tick() {
    const v = V();
    if (v.phase === 'schreib' && free(v) && P.span() > 0 && P.left() < 1500 && P.left() > 0) submit();
  },
  after(el) {
    clearInterval(spin);
    const b = el.querySelector('.abc b');
    if (b) { let k = 0; const l = HZ.content.slf.buchstaben; spin = setInterval(() => { if (!b.isConnected) { clearInterval(spin); return; } k = (k + 1) % l.length; b.textContent = l[k]; if (k % 3 === 0) A.go('tick', 0.35); }, 62); }
  },
  deco(v, L, t) {
    if (v.phase !== 'stand' || v.seats.length > 8) return;
    const q = St.spot(), p = G.toTable(q.x, q.y + q.h * 0.42), a = L.px(110 * (q.u / L.U), q.y);
    G.Thing.trophy(p[0], p[1], 0, a, t * 0.9);
  },
  leave() { clearInterval(spin); sent = ''; },
}, {
  dreht(e) { sent = ''; if (P.mine(e.p)) A.haptic([25, 25, 50]); },
  los(e) { stamp(e.l, { ms: 1000, sound: 'boom' }); St.speak(`Buchstabe ${e.l}`); setTimeout(() => { const f = fields()[0]; if (f && matchMedia('(pointer:fine)').matches) f.focus(); }, 300); },
  fertig(e) { stamp(P.mine(e.p) ? 'Erster!' : `${P.nm(e.p)} ist fertig!`, { ms: 1300, color: '#ffd34d', sound: 'bell' }); if (!P.mine(e.p)) { A.haptic([80, 40, 80]); G.shake = 4; } },
  rubrik() { A.go('deal'); },
  zweifel(e, x) { x.pop(e.p, 'Echt jetzt?', 'say'); A.go('no', 0.6); },
  stand() { A.go('drum'); const v = V(); if (v.got && v.me >= 0) { const g = v.got[v.me]; if (g) P.pop(v.seats[v.me].id, `+${g}`, 'good'); } },
});
document.addEventListener('input', (e) => { const v = P.v; if (v && v.g === 'slf' && e.target.closest('#stage .blatt')) { const r = ready(v), l = first(e.target.value); e.target.classList.toggle('falsch', !!l && l !== v.letter); if (r !== submit.r) { submit.r = r; P.redraw(); } } });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !P.v || P.v.g !== 'slf' || !e.target.closest || !e.target.closest('#stage .blatt')) return;
  e.preventDefault();
  const f = fields(), k = f.indexOf(e.target), n = f.slice(k + 1).concat(f.slice(0, k)).find(i => !i.value);
  if (n) n.focus(); else { e.target.blur(); if (ready(P.v)) toast('Alles voll. Drück „Fertig“!'); }
});
})(globalThis.HZ);
