'use strict';

const $ = (id) => document.getElementById(id);
const SUIT_SYM = { S: '\u2660\uFE0E', H: '\u2665\uFE0E', D: '\u2666\uFE0E', C: '\u2663\uFE0E' };
const SUIT_NAME = { S: 'Pik', H: 'Herz', D: 'Karo', C: 'Kreuz' };
const RANK = (r) => ({ 11: 'B', 12: 'D', 13: 'K', 14: 'A' }[r] || String(r));
const RED = (s) => s === 'H' || s === 'D';

let S = null;            // letzter Zustand vom Server
let selected = null;     // ausgewählte Handkarte (id)
let sortByRank = localStorage.getItem('durak-sort') === 'rank';
let wakeLock = null;
let prevMyTurn = false;
let seenTable = new Set();
let seenHand = new Set();
let busy = false;

const params = new URLSearchParams(location.search);
const linkCode = (params.get('r') || '').toUpperCase().slice(0, 4);
const linkBroker = params.get('b') != null ? Number(params.get('b')) : null;

// ---------- Verbindung ----------

const send = (msg) => Net.send(msg);

function setUrl(code) {
  const u = code ? new URL(Net.inviteUrl(code)) : new URL(location.href);
  if (!code) { u.searchParams.delete('r'); u.searchParams.delete('b'); }
  history.replaceState(null, '', u.pathname + u.search);
}

function setBusy(on, text) {
  busy = on;
  for (const id of ['btnCreate', 'btnJoin', 'btnJoinLink']) $(id).disabled = on;
  if (on) $('btnCreate').dataset.label = $('btnCreate').textContent;
  $('conn').textContent = text || 'Verbinde …';
  $('conn').classList.toggle('hidden', !on);
}

function onMessage(m) {
  switch (m.t) {
    case 'conn':
      $('conn').textContent = m.text || 'Verbinde …';
      $('conn').classList.toggle('hidden', !!m.ok);
      break;
    case 'joined':
      setBusy(false);
      setUrl(m.code);
      break;
    case 'state':
      setBusy(false);
      $('conn').classList.add('hidden');
      S = m;
      render();
      break;
    case 'error':
      setBusy(false);
      if (m.gone && !S) showScreen('home');
      toast(m.msg);
      break;
    case 'kicked':
      S = null;
      setUrl(null);
      showScreen('home');
      $('conn').classList.add('hidden');
      toast(m.msg);
      break;
    case 'left':
      S = null;
      setUrl(null);
      showScreen('home');
      $('conn').classList.add('hidden');
      break;
  }
}

// ---------- Hilfsfunktionen ----------

function myName() {
  return ($('name').value || '').trim() || localStorage.getItem('durak-name') || 'Spieler';
}

let toastTimer = null;
function toast(text) {
  const t = $('toast');
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

function showScreen(name) {
  for (const id of ['home', 'lobby', 'game']) $(id).classList.toggle('hidden', id !== name);
  if (name === 'home') renderHome();
}

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const PIPS = {
  2: [[50, 0], [50, 100, 1]],
  3: [[50, 0], [50, 50], [50, 100, 1]],
  4: [[0, 0], [100, 0], [0, 100, 1], [100, 100, 1]],
  5: [[0, 0], [100, 0], [50, 50], [0, 100, 1], [100, 100, 1]],
  6: [[0, 0], [100, 0], [0, 50], [100, 50], [0, 100, 1], [100, 100, 1]],
  7: [[0, 0], [100, 0], [50, 25], [0, 50], [100, 50], [0, 100, 1], [100, 100, 1]],
  8: [[0, 0], [100, 0], [50, 25], [0, 50], [100, 50], [50, 75, 1], [0, 100, 1], [100, 100, 1]],
  9: [[0, 0], [100, 0], [0, 33], [100, 33], [50, 50], [0, 67, 1], [100, 67, 1], [0, 100, 1], [100, 100, 1]],
  10: [[0, 0], [100, 0], [50, 17], [0, 33], [100, 33], [0, 67, 1], [100, 67, 1], [50, 83, 1], [0, 100, 1], [100, 100, 1]],
};

// small: vereinfachte Karte für kleine Anzeigen (Trumpf oben, Startseite)
function cardEl(c, trumpSuit, small) {
  const d = el('div', 'card' + (RED(c.s) ? ' red' : '') + (c.s === trumpSuit ? ' trump' : '') + (small ? ' small' : ''));
  const r = RANK(c.r), s = SUIT_SYM[c.s];
  let body = `<div class="ix tl"><b>${r}</b><i>${s}</i></div><div class="ix br"><b>${r}</b><i>${s}</i></div>`;
  if (small) body += `<div class="center-suit">${s}</div>`;
  else if (c.r === 14) body += `<div class="ace">${s}</div>`;
  else if (c.r > 10) body += `<div class="face"><b>${r}</b><i>${s}</i></div>`;
  else body += '<div class="pips">' + PIPS[c.r].map(([x, y, f]) => `<span class="pip${f ? ' flip' : ''}" style="left:${x}%;top:${y}%">${s}</span>`).join('') + '</div>';
  d.innerHTML = body;
  d.dataset.id = c.id;
  return d;
}

const AV_COLORS = ['#e2574c', '#e8953a', '#c9a227', '#4caf50', '#26a69a', '#29a3d6', '#5c6bc0', '#8e5bd6', '#d6589a', '#7d8b99'];
function avatarEl(id, name, online) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const a = el('div', 'avatar');
  a.style.setProperty('--c', AV_COLORS[h % AV_COLORS.length]);
  a.textContent = (name || '?').trim().charAt(0).toUpperCase();
  if (online !== undefined) a.appendChild(el('span', 'on' + (online ? '' : ' off')));
  return a;
}

function beats(att, def, trump) {
  if (def.s === att.s) return def.r > att.r;
  return def.s === trump && att.s !== trump;
}

function sortHand(hand, trump) {
  const order = { S: 0, H: 1, C: 2, D: 3 };
  const key = (c) => (c.s === trump ? 4 : order[c.s]);
  return [...hand].sort((a, b) => {
    if (sortByRank) return a.r - b.r || (key(a) - key(b));
    return key(a) - key(b) || a.r - b.r;
  });
}

async function keepAwake() {
  try {
    if ('wakeLock' in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    }
  } catch { /* nicht unterstützt */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && S && S.game) keepAwake();
  if (document.visibilityState === 'visible') Net.wake();
});

// ---------- Startseite ----------

function renderHero() {
  const h = $('hero');
  if (!h || h.childElementCount) return;
  [{ r: 14, s: 'S', id: 'h1' }, { r: 13, s: 'H', id: 'h2' }, { r: 12, s: 'C', id: 'h3' }, { r: 11, s: 'D', id: 'h4' }]
    .forEach(c => h.appendChild(cardEl(c, 'H')));
}

function renderHome() {
  renderHero();
  $('name').value = localStorage.getItem('durak-name') || '';
  if (linkCode) {
    $('joinHint').textContent = `Du wurdest in Raum ${linkCode} eingeladen.`;
    $('joinHint').classList.remove('hidden');
    $('btnJoinLink').classList.remove('hidden');
    $('btnJoinLink').textContent = `Raum ${linkCode} beitreten`;
    $('btnCreate').classList.remove('primary');
    $('code').value = linkCode;
  }
}

function rememberName() {
  const n = ($('name').value || '').trim();
  if (!n) { toast('Gib zuerst deinen Namen ein.'); $('name').focus(); return false; }
  localStorage.setItem('durak-name', n);
  return true;
}

function joinCode(code) {
  code = (code || '').toUpperCase().trim();
  if (code.length !== 4) { toast('Der Code hat 4 Buchstaben.'); return; }
  if (!rememberName()) return;
  setBusy(true, `Suche Raum ${code} …`);
  Net.join(code, myName(), code === linkCode ? linkBroker : null);
}

$('btnCreate').onclick = () => {
  if (!rememberName()) return;
  setBusy(true, 'Raum wird erstellt …');
  Net.create(myName());
};
$('btnJoin').onclick = () => joinCode($('code').value);
$('btnJoinLink').onclick = () => joinCode(linkCode);
$('code').addEventListener('keydown', (e) => { if (e.key === 'Enter') joinCode($('code').value); });
$('btnRules').onclick = $('btnRules2').onclick = showRules;

// ---------- Lobby ----------

function renderLobby() {
  const r = S.room;
  const isHost = r.host === S.me;
  $('lobbyCode').textContent = r.code;
  $('pcount').textContent = `(${r.members.length})`;
  $('notice').textContent = r.notice || '';
  $('notice').classList.toggle('hidden', !r.notice);
  const ul = $('plist');
  ul.innerHTML = '';
  for (const m of r.members) {
    const li = el('li');
    li.appendChild(avatarEl(m.id, m.name, m.online));
    li.appendChild(el('span', 'nm', esc(m.name) + (m.id === S.me ? ' (du)' : '')));
    if (m.id === r.host) li.appendChild(el('span', 'tag gold', 'Gastgeber'));
    if (m.id === r.lastDurak) li.appendChild(el('span', 'tag red', 'letzter Durak'));
    if (isHost && m.id !== S.me) {
      const k = el('button', 'kick', 'entfernen');
      k.onclick = () => { if (confirm(`${m.name} aus dem Raum entfernen?`)) send({ t: 'kick', id: m.id }); };
      li.appendChild(k);
    }
    ul.appendChild(li);
  }
  const n = r.members.length;
  $('optTransfer').checked = !!r.opts.transfer;
  $('optTransfer').disabled = !isHost;
  let deck = n <= 6 ? '36 Karten (6 bis Ass)' : n <= 8 ? '52 Karten (2 bis Ass)' : `${Math.ceil(n * 9 / 52)} Decks mit je 52 Karten`;
  $('deckNote').textContent = `Bei ${n} Spielern: ${deck}.` + (isHost ? '' : ' Einstellungen ändert der Gastgeber.');
  $('btnStart').classList.toggle('hidden', !isHost);
  $('btnStart').disabled = n < 2;
  $('btnStart').textContent = n < 2 ? 'Warte auf Mitspieler …' : `Spiel starten (${n} Spieler)`;
  $('waitHost').classList.toggle('hidden', isHost);
  $('hostNote').classList.toggle('hidden', !(isHost && Net.mode === 'mqtt'));
}

$('optTransfer').onchange = (e) => send({ t: 'opts', opts: { transfer: e.target.checked } });
$('btnStart').onclick = () => send({ t: 'start' });
$('btnLeave').onclick = () => {
  if (!confirm('Raum verlassen?')) return;
  Net.leave();
};
$('btnShare').onclick = async () => {
  const url = Net.inviteUrl(S.room.code);
  const text = `Spiel Durak mit mir! Raumcode ${S.room.code}`;
  if (navigator.share) {
    try { await navigator.share({ title: 'Durak', text, url }); return; } catch { /* abgebrochen */ }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast('Link kopiert');
  } catch {
    prompt('Link kopieren:', url);
  }
};

// ---------- Spiel ----------

function me() { return S.game.players.find(p => p.id === S.me); }

function myRole() {
  const g = S.game;
  const p = me();
  if (!p || p.out || g.over) return 'watch';
  if (p.defender) return 'def';
  return 'att';
}

// Welche Karten darf ich gerade legen und wie?
function playable() {
  const g = S.game;
  const p = me();
  const res = new Map(); // id -> {attack, targets:[], transfer}
  if (!p || p.out || g.over) return res;
  const role = myRole();
  const unbeaten = g.table.map((pr, i) => (pr.d ? -1 : i)).filter(i => i >= 0);
  for (const c of g.hand) {
    const info = { attack: false, targets: [], transfer: false };
    if (role === 'def') {
      if (!g.taking) {
        info.targets = unbeaten.filter(i => beats(g.table[i].a, c, g.trumpSuit));
        info.transfer = g.transferOk && g.table.length > 0 && c.r === g.table[0].a.r;
      }
    } else if (g.table.length === 0) {
      info.attack = p.attacker;
    } else {
      info.attack = g.canAddMore && g.ranks.includes(c.r);
    }
    if (info.attack || info.targets.length || info.transfer) res.set(c.id, info);
  }
  return res;
}

function statusText() {
  const g = S.game;
  const p = me();
  const name = (id) => (g.players.find(x => x.id === id) || {}).name;
  const att = g.players.find(x => x.attacker);
  const def = g.players.find(x => x.defender);
  if (g.over) return { text: 'Spiel vorbei.', mine: false };
  if (!p) return { text: 'Du schaust zu. In der nächsten Runde spielst du mit.', mine: false };
  if (!att || !def) return { text: '', mine: false };
  if (p.out) return { text: `Du bist raus (Platz ${p.place}). Schau den anderen zu.`, mine: false };
  const unbeaten = g.table.filter(x => !x.d).length;
  if (p.defender) {
    if (g.taking) return { text: 'Du nimmst auf. Die anderen können noch Karten dazugeben.', mine: false };
    if (g.table.length === 0) return { text: `${att.name} greift dich an.`, mine: false };
    if (unbeaten > 0) return { text: g.transferOk ? 'Schlagen, verschieben oder aufnehmen.' : 'Schlag die Karten oder nimm auf.', mine: true };
    return { text: 'Alles geschlagen. Warte, ob noch etwas dazukommt.', mine: false };
  }
  if (g.table.length === 0) {
    if (p.attacker) return { text: `Du greifst ${def.name} an: spiel eine Karte aus.`, mine: true };
    return { text: `${att.name} greift ${def.name} an.`, mine: false };
  }
  if (p.passed) return { text: g.taking ? `${def.name} nimmt auf.` : `Warte auf ${def.name}.`, mine: false };
  if (g.taking) return { text: `${def.name} nimmt auf. Noch etwas dazugeben?`, mine: true };
  if (unbeaten === 0) return { text: 'Alles geschlagen. Dazulegen oder Bito?', mine: true };
  return { text: `${def.name} verteidigt.`, mine: false };
}

function renderGame() {
  const g = S.game;
  const p = me();
  const role = myRole();
  $('gCode').textContent = S.room.code;

  // Kopf: Trumpf und Stapel
  const tb = $('trumpBox');
  tb.innerHTML = '';
  if (g.deck > 0) {
    const t = cardEl(g.trump, g.trumpSuit, true);
    t.classList.add('trumpc');
    tb.appendChild(t);
    if (g.deck > 1) { tb.appendChild(el('div', 'card back')); }
    if (g.deck > 8) { tb.appendChild(el('div', 'card back')); }
  } else {
    tb.appendChild(el('div', 'trump-suit' + (RED(g.trumpSuit) ? ' red' : ''), SUIT_SYM[g.trumpSuit]));
  }
  $('deckCount').textContent = g.deck;
  tb.title = `Trumpf: ${SUIT_NAME[g.trumpSuit]}`;

  // Gegner, in Sitzreihenfolge ab mir
  const opps = $('opps');
  opps.innerHTML = '';
  const n = g.players.length;
  const myIdx = g.players.findIndex(x => x.id === S.me);
  const online = new Map(S.room.members.map(m => [m.id, m.online]));
  for (let k = 1; k <= n; k++) {
    const o = g.players[(Math.max(myIdx, 0) + k) % n];
    if (o.id === S.me) continue;
    const d = el('div', 'opp' + (o.attacker ? ' att' : '') + (o.defender ? ' def' : '') + (o.out ? ' out' : '') + (o.passed ? ' passed' : '') + (online.get(o.id) === false ? ' offline' : ''));
    d.dataset.count = o.out ? (o.place ? `${o.place}.` : '-') : String(o.count);
    d.appendChild(avatarEl(o.id, o.name));
    d.appendChild(el('div', 'o-name', esc(o.name)));
    const cards = el('div', 'o-cards');
    const shown = Math.min(o.count, 6);
    for (let i = 0; i < shown; i++) {
      const b = el('div', 'mini-back');
      b.style.transform = `rotate(${(i - (shown - 1) / 2) * 9}deg)`;
      cards.appendChild(b);
    }
    if (!o.out) cards.appendChild(el('span', 'o-count', String(o.count)));
    d.appendChild(cards);
    let role = '';
    if (o.out) role = o.place ? `Platz ${o.place}` : 'raus';
    else if (o.defender) role = g.taking ? 'nimmt auf' : 'verteidigt';
    else if (o.passed) role = 'fertig';
    else if (o.attacker) role = 'greift an';
    d.appendChild(el('div', 'o-role', role));
    opps.appendChild(d);
  }

  // Tisch
  const play = playable();
  const selInfo = selected ? play.get(selected) : null;
  const table = $('table');
  table.innerHTML = '';
  if (g.table.length === 0) {
    table.appendChild(el('div', 'table-empty', g.over ? '' : 'Der Tisch ist leer.'));
  }
  g.table.forEach((pr, i) => {
    const pair = el('div', 'pair');
    const a = cardEl(pr.a, g.trumpSuit);
    a.classList.add('att');
    if (!seenTable.has(pr.a.id)) a.classList.add('enter');
    pair.appendChild(a);
    if (pr.d) {
      const d = cardEl(pr.d, g.trumpSuit);
      d.classList.add('def');
      if (!seenTable.has(pr.d.id)) d.classList.add('enter');
      pair.appendChild(d);
    }
    if (selInfo && selInfo.targets.includes(i)) {
      pair.classList.add('target');
      pair.onclick = () => doDefend(selected, i);
    }
    table.appendChild(pair);
  });
  fitTable(table, g.table.length);
  seenTable = new Set(g.table.flatMap(pr => (pr.d ? [pr.a.id, pr.d.id] : [pr.a.id])));
  if (g.table.length > 0 && !g.over) {
    table.appendChild(el('div', 'table-hint', `${g.table.length} von max. ${g.limit} Angriffskarten`));
  }

  // Status
  const st = statusText();
  $('status').textContent = st.text;
  $('status').classList.toggle('mine', st.mine);
  $('logline').textContent = g.log[g.log.length - 1] || '';
  if (st.mine && !prevMyTurn && navigator.vibrate) navigator.vibrate(60);
  prevMyTurn = st.mine;

  // Aktionen
  const acts = $('actions');
  acts.innerHTML = '';
  const unbeaten = g.table.filter(x => !x.d).length;
  if (role === 'def' && !g.taking && unbeaten > 0) {
    if (selInfo && selInfo.transfer) addBtn(acts, 'Verschieben', '', () => doAct({ type: 'transfer', card: selected }));
    addBtn(acts, 'Aufnehmen', 'danger', () => doAct({ type: 'take' }));
  }
  if (role === 'att' && g.table.length > 0 && !p.passed) {
    const label = g.taking ? 'Fertig, nichts mehr' : unbeaten === 0 ? 'Bito' : 'Nichts dazulegen';
    addBtn(acts, label, unbeaten === 0 || g.taking ? 'primary' : '', () => doAct({ type: 'pass' }));
  }
  if (selInfo && selInfo.attack) addBtn(acts, 'Ausspielen', 'primary', () => doAct({ type: 'attack', card: selected }));

  // Hand
  const hand = $('hand');
  hand.innerHTML = '';
  if (!p) {
    hand.appendChild(el('div', 'hand-empty', 'Du schaust zu.'));
  } else if (g.hand.length === 0) {
    hand.appendChild(el('div', 'hand-empty', p.out ? 'Keine Karten mehr. Gut gemacht.' : 'Keine Karten.'));
  } else {
    const cards = sortHand(g.hand, g.trumpSuit);
    const cs = getComputedStyle(hand);
    const avail = hand.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const probe = cardEl(cards[0], g.trumpSuit);
    hand.appendChild(probe);
    const w = probe.getBoundingClientRect().width || 70;
    hand.removeChild(probe);
    let newCount = 0;
    const step = cards.length > 1 ? Math.min(w * 1.04, (avail - w) / (cards.length - 1)) : w;
    cards.forEach((c, i) => {
      const d = cardEl(c, g.trumpSuit);
      if (i > 0) d.style.marginLeft = `${step - w}px`;
      if (c.id === selected) d.classList.add('sel');
      if (!seenHand.has(c.id)) { d.classList.add('deal'); d.style.animationDelay = `${Math.min(newCount++, 8) * 45}ms`; }
      const canPlay = play.has(c.id);
      if (!canPlay && role !== 'watch' && (role === 'def' ? unbeaten > 0 && !g.taking : g.table.length > 0 || p.attacker)) d.classList.add('dim');
      d.onclick = () => onCardTap(c.id, d);
      hand.appendChild(d);
    });
  }

  seenHand = new Set(g.hand.map(c => c.id));
  $('btnSort').textContent = sortByRank ? 'nach Farbe' : 'nach Wert';
  $('btnSort').classList.toggle('hidden', g.hand.length < 2);

  // Spielende
  if (g.over) showResult();
  else if ($('overlay').dataset.kind === 'result') hideOverlay();
}

// Größte Kartenbreite, bei der alle Paare auf den Tisch passen
function fitTable(table, n) {
  const W = table.clientWidth - 28;
  const H = table.clientHeight - 30;
  const cap = Math.min(96, window.innerWidth * 0.2);
  let best = 30;
  for (let cols = 1; cols <= Math.max(1, n); cols++) {
    const rows = Math.ceil(Math.max(1, n) / cols);
    const tw = Math.min(W / (cols * 1.3 + (cols - 1) * 0.26), H / (rows * 1.78 + (rows - 1) * 0.22), cap);
    if (tw > best) best = tw;
  }
  table.style.setProperty('--tw', `${Math.floor(best)}px`);
}

function addBtn(parent, label, cls, fn) {
  const b = el('button', 'btn ' + cls, label);
  b.onclick = fn;
  parent.appendChild(b);
}

function onCardTap(id, node) {
  const play = playable();
  const info = play.get(id);
  if (!info) {
    node.classList.remove('shake');
    void node.offsetWidth;
    node.classList.add('shake');
    const g = S.game;
    const role = myRole();
    if (role === 'def' && g.taking) toast('Du hast aufgenommen.');
    else if (role === 'def') toast(g.table.some(x => !x.d) ? 'Diese Karte sticht nichts.' : 'Warte auf den Angriff.');
    else if (role === 'att' && g.table.length === 0) toast('Der Angreifer spielt zuerst aus.');
    else if (role === 'att' && !g.canAddMore) toast('Mehr Karten gehen gerade nicht.');
    else if (role === 'att') toast('Nur Werte, die schon auf dem Tisch liegen.');
    return;
  }
  if (selected !== id) {
    selected = id;
    // Verteidiger mit genau einer möglichen Karte zum Schlagen und ohne Verschieben: gleich hervorheben
    render();
    return;
  }
  // Zweites Antippen derselben Karte
  if (info.attack) return doAct({ type: 'attack', card: id });
  if (info.targets.length === 1 && !info.transfer) return doDefend(id, info.targets[0]);
  if (info.targets.length === 0 && info.transfer) return doAct({ type: 'transfer', card: id });
  if (info.targets.length > 1) toast('Tippe auf die Karte auf dem Tisch, die du schlagen willst.');
  else if (info.transfer) toast('Tippe auf eine Tischkarte zum Schlagen oder auf Verschieben.');
}

function doDefend(card, target) {
  doAct({ type: 'defend', card, target });
}

function doAct(a) {
  selected = null;
  send({ t: 'act', a });
}

$('btnSort').onclick = () => {
  sortByRank = !sortByRank;
  localStorage.setItem('durak-sort', sortByRank ? 'rank' : 'suit');
  render();
};

// Tipp neben die Karten hebt die Auswahl auf
$('table').addEventListener('click', (e) => {
  if (e.target === $('table') && selected) { selected = null; render(); }
});

function showResult() {
  const g = S.game;
  const isHost = S.room.host === S.me;
  const name = (id) => esc((g.players.find(x => x.id === id) || {}).name || '?');
  let html = '<h2>Spiel vorbei</h2>';
  if (g.durak === S.me) html += '<div class="big-result lose">Du bist der Durak!</div>';
  else if (g.durak) html += `<div class="big-result${g.finished[0] === S.me ? ' win' : ''}">${name(g.durak)} ist der Durak</div>`;
  else html += '<div class="big-result">Unentschieden</div>';
  html += '<ul class="rank">';
  g.finished.forEach((id, i) => { html += `<li><span class="pl">${i + 1}</span>${name(id)}${id === S.me ? ' (du)' : ''}</li>`; });
  if (g.durak) html += `<li class="durak"><span class="pl">D</span>${name(g.durak)}${g.durak === S.me ? ' (du)' : ''}</li>`;
  html += '</ul>';
  if (isHost) html += '<button class="btn primary" id="ovAgain">Nochmal spielen</button><button class="btn" id="ovLobby">Zur Lobby (Spieler ändern)</button>';
  else html += '<p style="text-align:center;opacity:.8">Der Gastgeber startet die nächste Runde.</p>';
  html += '<button class="link" id="ovClose">Tisch ansehen</button>';
  showOverlay('result', html);
  if (isHost) {
    $('ovAgain').onclick = () => send({ t: 'start' });
    $('ovLobby').onclick = () => send({ t: 'toLobby' });
  }
  $('ovClose').onclick = () => { hideOverlay(); $('overlay').dataset.dismissed = String(g.boutNo); };
}

function showOverlay(kind, html) {
  const ov = $('overlay');
  if (kind === 'result' && ov.dataset.dismissed === String(S.game.boutNo)) return;
  ov.dataset.kind = kind;
  $('ovBox').innerHTML = html;
  ov.classList.remove('hidden');
}
function hideOverlay() {
  const ov = $('overlay');
  ov.classList.add('hidden');
  ov.dataset.kind = '';
}
$('overlay').addEventListener('click', (e) => { if (e.target === $('overlay') && $('overlay').dataset.kind !== 'result') hideOverlay(); });

$('btnMenu').onclick = () => {
  const isHost = S.room.host === S.me;
  let html = `<h2>Raum ${S.room.code}</h2>`;
  html += '<button class="btn" id="mShare">Einladungslink teilen</button>';
  html += '<button class="btn" id="mRules">Spielregeln</button>';
  if (isHost) html += '<button class="btn" id="mLobby">Runde abbrechen, zur Lobby</button>';
  html += '<button class="btn danger" id="mLeave">Raum verlassen</button>';
  html += '<button class="link" id="mClose">Schließen</button>';
  showOverlay('menu', html);
  $('mShare').onclick = () => { hideOverlay(); $('btnShare').onclick(); };
  $('mRules').onclick = showRules;
  if (isHost) $('mLobby').onclick = () => { if (confirm('Laufende Runde wirklich abbrechen?')) { hideOverlay(); send({ t: 'toLobby' }); } };
  $('mLeave').onclick = () => {
    if (!confirm('Raum verlassen? Eine laufende Runde wird dann abgebrochen.')) return;
    hideOverlay();
    Net.leave();
  };
  $('mClose').onclick = hideOverlay;
};

function showRules() {
  const html = `<h2>Spielregeln</h2>
<p>Ziel: Werde deine Karten los. Wer am Ende als Letzter noch Karten hat, ist der Durak (der Dumme).</p>
<ul>
<li>Jeder bekommt 6 Karten. Die unterste Karte des Stapels bestimmt den Trumpf. Trumpf sticht jede andere Farbe.</li>
<li>Der Angreifer legt eine Karte. Der Spieler links von ihm (der Nächste in der Reihe) verteidigt.</li>
<li>Verteidigen: eine höhere Karte derselben Farbe oder einen Trumpf drauflegen. Antippen der Handkarte, dann der Tischkarte.</li>
<li>Alle anderen dürfen Karten mit Werten dazulegen, die schon auf dem Tisch liegen. Höchstens 6 Angriffskarten pro Runde (in der allerersten Runde 5) und nie mehr, als der Verteidiger Karten hat.</li>
<li>Schlägt der Verteidiger alles und keiner legt mehr nach (alle tippen Bito), kommen die Karten weg und der Verteidiger greift als Nächstes an.</li>
<li>Kann oder will er nicht schlagen, nimmt er alle Tischkarten auf. Die anderen dürfen ihm vorher noch passende Karten dazugeben. Danach greift der Spieler nach ihm an.</li>
<li>Nach jeder Runde ziehen alle auf 6 Karten nach, zuerst der Angreifer, zuletzt der Verteidiger.</li>
<li>Ist der Stapel leer und du hast keine Karten mehr, bist du raus.</li>
<li>Verschieben (wenn eingeschaltet): Solange noch nichts geschlagen ist, darf der Verteidiger eine Karte gleichen Werts dazulegen und gibt den Angriff an den nächsten Spieler weiter.</li>
</ul>
<p>Bis 6 Spieler wird mit 36 Karten gespielt (6 bis Ass), bis 8 mit 52 Karten, darüber mit mehreren Decks. B = Bube, D = Dame, K = König, A = Ass.</p>
<button class="btn primary" id="rClose">Verstanden</button>`;
  showOverlay('rules', html);
  $('rClose').onclick = hideOverlay;
}

// ---------- Rendern ----------

function render() {
  if (!S) { showScreen('home'); return; }
  if (S.game) {
    if (selected && !S.game.hand.some(c => c.id === selected)) selected = null;
    showScreen('game');
    if (!S.game.over) {
      delete $('overlay').dataset.dismissed;
      if ($('overlay').dataset.kind === 'result') hideOverlay();
    }
    renderGame();
    keepAwake();
  } else {
    selected = null;
    if ($('overlay').dataset.kind === 'result') hideOverlay();
    showScreen('lobby');
    renderLobby();
  }
}

window.addEventListener('resize', () => { if (S && S.game) renderGame(); });

showScreen('home');
Net.init(onMessage);
