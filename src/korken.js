(function (HZ) {
'use strict';

// Kronkorken sammeln: einer je Spiel für den ersten Sieg, dazu besondere. Alles bleibt auf diesem Gerät.
const UI = HZ.UI, { $, esc, does, sheet } = UI, Art = HZ.Art, A = HZ.Audio;
const Ko = HZ.Korken = {};
const load = () => { try { return JSON.parse(localStorage.getItem('hz-korken')) || {}; } catch (e) { return {}; } };
const D = Object.assign({ w: {}, n: {}, s: {}, all: 0, row: 0, throws: 0, neu: 0 }, load());
const save = () => { try { localStorage.setItem('hz-korken', JSON.stringify(D)); } catch (e) { /* privater Modus */ } };
const won = (c) => HZ.order.filter(g => (HZ.games[g].cat || 'karten') === c && D.w[g]).length;
const S = (d, f) => `<path d="${d}" fill="${f || 'none'}" stroke="#191d2e" stroke-width="4"/>`;
const T = (t, s) => `<text x="50" y="${50 + (s || 40) * 0.33}" text-anchor="middle" font-family="Grenze Gotisch" font-weight="800" font-size="${s || 40}" fill="#191d2e">${t}</text>`;
const STAR = 'M50 18 L59 40 L83 42 L65 58 L71 81 L50 68 L29 81 L35 58 L17 42 L41 40 Z';
// Besondere Kronkorken: Kennung, Name, wofür, Farbe, Bild, Bedingung
const EXTRA = [
  ['erst', 'Neu hier', 'Eine Partie zu Ende gespielt', '#e3aa3e', T('1', 56), () => D.all >= 1],
  ['zehn', 'Stammgast', 'Zehn Partien gespielt', '#d8722c', T('10', 46), () => D.all >= 10],
  ['hundert', 'Gehört zum Inventar', 'Hundert Partien gespielt', '#c8392e', T('100', 34), () => D.all >= 100],
  ['reise', 'Einmal querbeet', 'Zehn verschiedene Spiele gespielt', '#2b8f6b', S('M18 62 C30 20 44 84 54 44 C60 22 72 30 82 24') + S('M72 18 L84 23 L77 34'), () => Object.keys(D.n).length >= 10],
  ['alles', 'Karte rauf und runter', 'Jedes Spiel mindestens einmal gespielt', '#7a2f96', S('M26 20 H74 V80 H26 Z', '#fdf3dc') + S('M35 34 H65 M35 47 H65 M35 60 H56'), () => HZ.order.every(g => D.n[g])],
  ['serie', 'Lauf', 'Drei Siege hintereinander', '#ff7a2a', T('III', 46), () => D.row >= 3],
  ['hai', 'Kartenhai', 'In vier verschiedenen Kartenspielen gewonnen', '#1f5fa8', S('M14 66 C30 66 36 30 62 18 C58 40 66 60 86 66 Z', '#dfe9ec') + S('M12 74 C24 66 34 82 46 74 C58 66 68 82 88 74'), () => won('karten') >= 4],
  ['kopf', 'Klugscheißer', 'In drei verschiedenen Gripsspielen gewonnen', '#3570dc', S('M50 20 C70 20 78 36 72 50 C68 58 62 60 62 70 H38 C38 60 32 58 28 50 C22 36 30 20 50 20 Z', '#ffd34d') + S('M40 78 H60 M44 86 H56'), () => won('grips') >= 3],
  ['glueck', 'Glückspilz', 'In drei verschiedenen Würfelspielen gewonnen', '#3cab54', S('M20 52 C20 30 34 20 50 20 C66 20 80 30 80 52 Z', '#d8322c') + S('M40 52 V74 C40 84 60 84 60 74 V52', '#fdf3dc') + '<circle cx="38" cy="38" r="5" fill="#fff"/><circle cx="58" cy="32" r="6" fill="#fff"/>', () => won('wuerfel') >= 3],
  ['party', 'Stimmungskanone', 'In vier verschiedenen Partyspielen gewonnen', '#d13a76', S('M22 78 L42 34 L66 58 Z', '#ffd34d') + S('M58 34 L62 20 M68 42 L82 36 M66 52 L80 58 M50 28 L46 16'), () => won('party') >= 4],
  ['huette', 'Volle Hütte', 'Mit mindestens acht Leuten am Tisch gespielt', '#b35a14', S('M16 50 L50 20 L84 50 M26 44 V80 H74 V44') + S('M42 80 V60 H58 V80'), null],
  ['eule', 'Nachteule', 'Zwischen Mitternacht und fünf Uhr gespielt', '#35408a', S('M60 18 C36 22 28 48 42 66 C54 82 76 78 82 66 C62 70 48 46 60 18 Z', '#ffe08a'), null],
  ['abend', 'Bis zum Schluss', 'Einen ganzen Spieleabend mitgemacht', '#a3225c', S('M30 26 H70 V44 C70 60 60 64 50 64 C40 64 30 60 30 44 Z', '#ffd34d') + S('M50 64 V76 M36 80 H64'), null],
  ['gold', 'Ganz oben', 'Einen Spieleabend gewonnen', '#f2b84b', S(STAR, '#fff'), null],
  ['narr', 'Einmal Durak', 'Beim Durak als Letzter sitzen geblieben', '#6b4fa8', S('M22 70 C20 44 24 26 40 22 C48 26 52 34 50 44 C52 32 60 22 74 26 C82 38 78 56 76 70 Z', '#ff8f5a') + S('M20 72 H80 V82 H20 Z', '#ffd34d'), null],
  ['wolf', 'Im Schafspelz', 'Als Werwolf gewonnen', '#4154a6', S('M22 24 L38 36 H62 L78 24 L76 56 L50 82 L24 56 Z', '#9aa4c4') + '<circle cx="39" cy="52" r="4" fill="#191d2e"/><circle cx="61" cy="52" r="4" fill="#191d2e"/>', null],
  ['werfer', 'Wurfarm', 'Zwanzig Sachen auf andere geworfen', '#cf5418', S('M50 28 C74 22 86 40 82 58 C78 78 62 84 50 82 C38 84 22 78 18 58 C14 40 26 22 50 28 Z', '#db3324') + S('M50 28 C46 20 38 18 32 20 M50 28 C56 20 62 18 68 20'), () => D.throws >= 20],
  ['kerze', 'Lichtaus', 'Die Kerze auf dem Tisch ausgepustet', '#8a6a45', S('M38 46 H62 V84 H38 Z', '#fdf3dc') + S('M50 46 C38 36 46 28 50 16 C54 28 62 36 50 46 Z', '#ffc23a'), null],
];
// Kronkorken mit 21 Zacken. rim: Farbe des Rands
const zack = (() => { let d = ''; for (let k = 0; k < 42; k++) { const a = k / 42 * 2 * Math.PI, r = k % 2 ? 49 : 44.5; d += `${k ? 'L' : 'M'}${(50 + Math.cos(a) * r).toFixed(1)} ${(50 + Math.sin(a) * r).toFixed(1)}`; } return d + 'Z'; })();
const cap = (col, rim, inner, dim) => `<div class="cap${dim ? ' zu' : ''}"><svg viewBox="0 0 100 100" stroke-linejoin="round" stroke-linecap="round"><path d="${zack}" fill="${rim}" stroke="#191d2e" stroke-width="2.6"/><circle cx="50" cy="50" r="39" fill="${col}" stroke="rgba(0,0,0,.35)" stroke-width="2"/><path d="M18 40 A34 34 0 0 1 52 15 A40 40 0 0 0 18 40 Z" fill="#fff" opacity=".45"/>${inner && inner[0] === '<' ? `<g transform="translate(16 16) scale(.68)">${inner}</g>` : ''}</svg>${inner && inner[0] !== '<' ? `<canvas data-emb="${inner}"></canvas>` : ''}</div>`;
const RIM = ['#b9b2a4', '#c98a4e', '#e8edf2', '#ffd34d'];
const level = (g) => { const n = D.w[g] || 0; return n >= 10 ? 3 : n >= 5 ? 2 : n ? 1 : 0; };
const gameCap = (g) => { const l = level(g), t = Art.THEME[g]; return cap(l ? t.sky || t.back : '#5a5148', RIM[l], g, !l); };
Ko.total = () => HZ.order.length + EXTRA.length;
Ko.have = () => HZ.order.filter(g => D.w[g]).length + EXTRA.filter(x => D.s[x[0]]).length;

// ---------- Verdienen ----------
const news = [];
function give(id) { if (D.s[id]) return; D.s[id] = 1; const x = EXTRA.find(e => e[0] === id); news.push([cap(x[3], '#ffd34d', x[4]), x[1], x[2]]); }
const check = () => { for (const x of EXTRA) if (x[5] && !D.s[x[0]] && x[5]()) give(x[0]); };
Ko.result = function (v) {
  if (v.me < 0) return;
  const r = v.result, me = v.seats[v.me].id, g = v.g, w = r.winners ? r.winners.includes(me) : r.winner === me, l0 = level(g), h = new Date().getHours();
  D.all++; D.n[g] = (D.n[g] || 0) + 1;
  D.row = w ? D.row + 1 : 0;
  if (w) D.w[g] = (D.w[g] || 0) + 1;
  const l1 = level(g);
  if (l1 > l0) news.push([gameCap(g), HZ.games[g].name, l1 === 1 ? 'Erster Sieg' : `${D.w[g]} Siege, der Rand ist jetzt ${l1 === 2 ? 'aus Silber' : 'aus Gold'}`]);
  if (HZ.App.room && HZ.App.room.members.filter(m => !m.bot && !m.gone).length >= 8) give('huette');
  if (h < 5) give('eule');
  if (g === 'durak' && r.loser === me) give('narr');
  if (g === 'werwolf' && w && r.team === 'w') give('wolf');
  check(); save();
};
Ko.evening = function (first) { give('abend'); if (first) give('gold'); save(); Ko.show(10500); };
Ko.thrown = () => { D.throws++; check(); save(); Ko.show(900); };
Ko.once = (id) => { if (D.s[id]) return; give(id); save(); Ko.show(500); };
// Neue Kronkorken fallen nacheinander von oben ins Bild
let busy = false;
Ko.show = function (wait) {
  if (busy || !news.length) return;
  busy = true;
  setTimeout(() => {
    const [html, name, why] = news.shift(), d = document.createElement('div');
    d.className = 'korkneu';
    d.innerHTML = `${html}<div><small>Neuer Kronkorken</small><b>${esc(name)}</b><span>${esc(why)}</span></div>`;
    document.body.appendChild(d);
    UI.emblems(d);
    A.go('chip'); A.go('clink', 1, 0.16);
    setTimeout(() => d.classList.add('weg'), 2900);
    setTimeout(() => { d.remove(); busy = false; badge(); Ko.show(150); }, 3300);
  }, wait || 0);
};
const badge = () => { const e = $('korken'); if (e) e.dataset.n = Ko.have(); };

// ---------- Sammlung ansehen ----------
does.korken = function (seite) {
  const reiter = `<div class="seg wide"><button class="${seite === 'buch' ? '' : 'on'}" data-do="korken">Kronkorken</button><button class="${seite === 'buch' ? 'on' : ''}" data-do="korken" data-x="buch">Stammtischbuch</button></div>`;
  if (seite === 'buch') { sheet('Stammtischbuch', reiter + HZ.Buch.seite(), { id: 'korken', cls: 'korken' }); return; }
  const cell = (html, x) => `<button data-do="kork" data-x="${x}">${html}</button>`;
  sheet('Kronkorken', `${reiter}<p class="hint">${Ko.have()} von ${Ko.total()}. Für den ersten Sieg in einem Spiel gibt es einen, nach fünf Siegen wird der Rand silbern, nach zehn golden.</p><div class="kinfo" id="kinfo">Tipp einen Kronkorken an.</div>${HZ.CATS.map(([c, n]) => `<h3>${n}</h3><div class="kgrid">${HZ.order.filter(g => (HZ.games[g].cat || 'karten') === c).map(g => cell(gameCap(g), g)).join('')}</div>`).join('')}<h3>Besondere</h3><div class="kgrid">${EXTRA.map(x => cell(cap(D.s[x[0]] ? x[3] : '#5a5148', D.s[x[0]] ? '#ffd34d' : RIM[0], x[4], !D.s[x[0]]), '+' + x[0])).join('')}</div>`, { id: 'korken', cls: 'korken' });
  UI.emblems($('sheet'));
};
does.kork = function (x, b) {
  const e = $('kinfo');
  for (const q of document.querySelectorAll('.kgrid .on')) q.classList.remove('on');
  b.classList.add('on');
  if (x[0] === '+') { const q = EXTRA.find(y => y[0] === x.slice(1)); e.innerHTML = `<b>${q[1]}</b> ${q[2]}`; } else { const n = D.w[x] || 0, m = D.n[x] || 0; e.innerHTML = `<b>${esc(HZ.games[x].name)}</b> ${m ? `${m === 1 ? 'Einmal' : m + ' Mal'} gespielt, ${n ? (n === 1 ? 'einmal gewonnen' : `${n} Mal gewonnen`) : 'noch nicht gewonnen'}` : 'Noch nie gespielt'}`; }
  A.go('chip');
};
Ko.badge = badge;
})(globalThis.HZ);
