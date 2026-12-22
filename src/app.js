(function (HZ) {
'use strict';

// Ablauf: Start, Raum, Partie, Ergebnis. Hier laufen Netz, Grafik und Oberfläche zusammen.
const UI = HZ.UI, { $, esc, btn, toast, does, sheet } = UI, Ab = HZ.Abend;
const G = HZ.Gfx, T = HZ.Table, A = HZ.Audio, M = HZ.Home, P = HZ.Play, Net = HZ.Net, Art = HZ.Art, I = Art.ICON, Prefs = HZ.Prefs;
const Q = new URLSearchParams(location.search);
M.names = Object.fromEntries(HZ.order.map(id => [id, id === 'poker' ? 'Hold’em' : HZ.games[id].name]));

const App = HZ.App = { scr: '', room: null, joining: '', plan: null };
const known = {};
App.member = (id) => App.room && App.room.members.find(m => m.id === id);
App.name = (id) => { const m = App.member(id); if (m) known[id] = m.name; return known[id] || 'Gast'; };
App.isMe = (id) => id === Net.id;
App.amHost = () => !!App.room && App.room.host === Net.id;
App.profile = () => ({ name: Prefs.name || 'Du', av: Prefs.av });
App.url = () => location.href.split('#')[0] + '#r=' + App.room.code;

// ---------- Netz ----------
let ready = null;
const waiting = [];          // Stände, die während des Szenenwechsels ankommen
Net.onmessage((m) => {
  switch (m.t) {
    case 'joined': App.joining = ''; if (UI.open && !UI.fixed) UI.close(); setHash(m.code); begin(); break;
    case 's': state(m); break;
    case 'fx': fx(m); break;
    case 'err': P.refused(); toast(m.msg, true); A.go('no'); break;
    case 'bye': App.joining = ''; home(); toast(m.msg, true, 5600); break;
    case 'left': home(); break;
    case 'link': link(); break;
    case 'open': break;
    default:
  }
});
function state(m) {
  if (m.r) { App.room = m.r; m.r.members.forEach(x => { known[x.id] = x.name; }); }
  if (!App.room) return;
  if (m.g) {
    if (App.scr !== 'table') { waiting.push(m); show('table'); } else if (waiting.length) waiting.push(m); else game(m);
  } else { waiting.length = 0; show('lobby'); lobby(); }
  intro();
}
// ---------- Erklärrunde: Wer das Spiel nicht kennt, sieht erst den Film ----------
let film = '';
function intro() {
  const r = App.room, i = r && r.intro;
  if (!i) { if (film) { film = ''; if (['film', 'warte', 'regeln'].includes(UI.open)) UI.close(); } return; }
  const key = `${r.code}/${r.no}/${i.g}`, me = i.ok.includes(Net.id);
  if (film !== key) { film = key; if (!me) { if (HZ.Guide.known(i.g)) Net.send({ t: 'ready' }); else HZ.Guide.show(i.g, true); } }
  if (!me || (UI.open && UI.open !== 'warte')) return;
  const l = r.members.filter(m => !m.bot && !m.gone), miss = l.filter(m => m.on && !i.ok.includes(m.id));
  if (!miss.length) return;
  sheet('Gleich geht’s los', `<p style="text-align:center">${miss.length === 1 ? `${esc(miss[0].name)} schaut sich noch an, wie das Spiel geht.` : `${miss.length} Leute schauen sich noch an, wie das Spiel geht.`}</p><div class="gwait">${l.map(m => `<div class="g${i.ok.includes(m.id) ? ' ok' : ''}"><div class="av">${Art.avatar(m.av)}</div>${esc(m.name)}</div>`).join('')}</div><div class="stack">${App.amHost() ? btn('start', 'Jetzt anfangen', 'big') : ''}</div>`, { id: 'warte', cls: 'warte', fixed: true });
}
function game(m) {
  const g = m.g;
  P.state(g, m.left);
  if (m.r) P.repaint();
  if (!g.over) Ab.stop();
  if (g.over) { if (App.overFor !== App.room.code + g.no) { App.overFor = App.room.code + g.no; HZ.Buch.partie(g); HZ.Korken.result(g); const n = g.no; clearTimeout(game.t); game.t = setTimeout(() => { if (App.scr === 'table' && P.v && P.v.no === n && P.v.over) results(); }, g.g === 'poker' ? 2400 : g.g === 'luegen' || g.g === 'schwimmen' ? 1900 : 1250); } else if (m.r && (!$('over').hidden || Ab.live)) results(true); } else if (!$('over').hidden) $('over').hidden = true;
  if (UI.open === 'menue' && (menu.run !== !g.over || menu.speed !== App.room.speed)) menu();
}
function fx(m) {
  const later = (f) => setTimeout(f, 80);

  if (m.k === 'join') later(() => { if (!App.isMe(m.id) && App.scr) { toast(`${App.name(m.id)} ist da.`); A.go('clink'); } });
  else if (m.k === 'ink') P.ink(m);
  else if (m.k === 'host') later(() => toast(App.isMe(m.id) ? 'Du bist jetzt der Gastgeber.' : `${App.name(m.id)} ist jetzt der Gastgeber.`));
  else if (m.k === 'slow') { P.pop(m.id, 'Zeit um', 'bad'); if (App.isMe(m.id)) toast(m.auto ? 'Der Computer spielt für dich weiter, bis du wieder tippst.' : 'Zeit um. Der Computer hat für dich gespielt.', true); } else if (m.k === 'say') { P.pop(m.id, HZ.SAYS[m.n], 'say'); A.go('tap'); if (m.n === 0 && App.scr === 'table') HZ.Props.cheers(); } else if (m.k === 'throw') P.throwAt(m.id, m.to, m.n);
}
function setHash(code) { try { history.replaceState(history.state, '', location.href.split('#')[0] + (code ? '#r=' + code : '')); } catch (e) { /* in manchen Vorschauen gesperrt */ } }
const codeIn = () => { const m = location.hash.match(/r=([a-z]{4})/i); return m ? m[1].toUpperCase() : ''; };
function link() {
  const l = Net.link, e = $('net');
  const text = App.scr !== 'lobby' && !App.joining ? '' : !l.ok ? l.text : Net.mode === 'host' ? 'Raum ist offen' : Net.mode === 'guest' ? `${l.kind === 'direkt' ? 'Direkt verbunden' : 'Über Relay'}${l.ms ? `, ${l.ms} ms` : ''}` : Net.mode === 'server' ? 'Verbunden' : '';
  e.className = 'net' + (l.ok ? '' : ' bad');
  e.innerHTML = text ? `<i></i>${esc(text)}` : '';
  P.head();
}

// ---------- Szenen ----------
function show(scr) {
  if (App.scr === scr) return;
  const was = App.scr, dark = was === 'table' || scr === 'table';
  App.scr = scr;
  clearTimeout(show.t);
  $('over').hidden = true;
  UI.clearStamp();
  const go = () => {
    const tab = App.scr === 'table';
    if (!tab) { Ab.stop(); P.clear(); }
    G.parts.length = 0;
    $('home').hidden = tab;
    $('table').hidden = !tab;
    $('home').classList.toggle('lobby', App.scr === 'lobby');
    $('invite').hidden = App.scr !== 'lobby';
    if (tab) {
      finishCards();
      G.mode = 'table';
      const id = waiting.length ? waiting[0].g.g : App.room.gid;
      G.theme(id); G.print(id, HZ.games[id].name);
      while (waiting.length) game(waiting.shift());
    } else if (App.scr === 'lobby') { M.sign(App.room.code || 'Stammtisch'); M.layout('lobby'); lobby(); } else { M.sign('Hinterzimmer'); M.layout('home'); M.lock = false; M.show(Prefs.game, true); panel(); }
    G.dimTo = 1;
    link();
    if (!tab && was) M.blink([[0, 0], [0.12, 0.8], [0.17, 0.1], [0.27, 1], [0.31, 0.4], [0.38, 1]]);
    awake();
  };
  if (was && dark) { G.dimTo = 0; $('home').hidden = $('table').hidden = true; show.t = setTimeout(go, 170); } else go();
  if (scr !== 'home') trap();
}
function home() {
  App.room = null; waiting.length = 0; App.plan = null;
  setHash('');
  UI.close();
  show('home');
  panel();
  link();
}

// ---------- Startseite ----------
let panelSig = '';
function panel() {
  const p = $('panel');
  $('who').innerHTML = `${Art.avatar(Prefs.av)}<span>${esc(Prefs.name || 'Wer bist du?')}</span>`;
  if (App.scr !== 'home') return;
  const g = HZ.games[M.game], s = App.joining || 'frei';
  if (panelSig !== s || !p.querySelector('.blurb')) {
    panelSig = s;
    p.innerHTML = App.joining ? `<div class="blurb"><span>Raum ${esc(App.joining)} wird gesucht …</span></div>${btn('cancel', 'Abbrechen', 'paper mid')}`
      : `<div class="blurb"></div>${btn('create', 'Mit Freunden spielen', 'big')}<div class="duo">${btn('solo', 'Gegen Computer', 'paper mid', undefined, 'bot')}${btn('rules', 'So geht’s', 'paper mid', undefined, 'book')}</div>
      <form class="code" id="cf"><input id="code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" inputmode="text" placeholder="Raumcode eintippen" aria-label="Raumcode">${btn('enter', 'Rein', '')}</form>`;
    if (!App.joining) {
      $('cf').onsubmit = (e) => { e.preventDefault(); does.enter(); };
      $('code').oninput = (e) => { const x = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); if (x !== e.target.value) e.target.value = x; if (x.length === 4) { e.target.blur(); does.enter(); } };
    }
  }
  if (!App.joining) p.querySelector('.blurb').innerHTML = `<span>${esc(g.short)}</span><b>${g.min === g.max ? g.min : `${g.min} bis ${g.max}`} Leute</b>`;
}
M.onpick = (id, live) => {
  lastIn[M.cat] = id;
  if (App.scr === 'home') { Prefs.game = id; HZ.savePrefs(); panel(); } else if (App.scr === 'lobby' && !live && App.amHost() && App.room.gid !== id) { Prefs.game = id; HZ.savePrefs(); Net.send({ t: 'game', g: id }); }
};
M.onopen = (id) => { A.go('tap'); UI.rules(id); };
does.rules = (x) => UI.rules(x || (App.scr === 'table' ? P.v.g : App.scr === 'lobby' ? App.room.gid : M.game));
does.who = () => UI.profile('Wer bist du?', 'Fertig', (name, av) => { if (App.room) Net.send({ t: 'me', name, av }); panel(); });
does.gear = () => (App.scr === 'home' ? UI.settings() : menu());
// Reiter unter dem Schild
const lastIn = {};           // zuletzt gewähltes Spiel je Rubrik
M.oncat = (c) => { const n = $('cats'); if (n.dataset.c === c) return; n.dataset.c = c; for (const b of n.children) b.classList.toggle('on', b.dataset.x === c); };
does.cat = (c) => {
  if (M.lock || M.cat === c) return;
  const ids = HZ.order.filter(id => (HZ.games[id].cat || 'karten') === c), id = lastIn[c] && ids.includes(lastIn[c]) ? lastIn[c] : ids[0];
  M.show(id, true);
  M.blink([[0, 0.15], [0.07, 0.9], [0.12, 0.2], [0.2, 1]]);
  M.onpick(id, false);
};
does.prev = () => M.step(-1);
does.next = () => M.step(1);
const named = (title, label, f, intro) => { if (Prefs.name) f(); else UI.profile(title, label, () => { panel(); f(); }, intro); };
const blocked = (e) => { console.warn(e); App.joining = ''; home(); toast('Dieser Browser lässt hier keine verschlüsselte Verbindung zu. Öffne die Seite über https in Chrome, Safari oder Firefox.', true, 7000); };
does.create = () => named('Wer bist du?', 'Raum öffnen', async () => { App.plan = { g: M.game }; await ready; Net.create(App.profile()).catch(blocked); });
does.solo = async () => { App.plan = { g: M.game, solo: true }; await ready; Net.solo(App.profile()).catch(blocked); };
does.enter = () => { const c = $('code').value; if (c.length === 4) enter(c); else { $('code').focus(); toast('Der Code hat vier Buchstaben.'); } };
does.cancel = () => { Net.leave(); };
function enter(code, patient, intro) {
  named(intro ? 'Komm rein' : 'Wer bist du?', 'Reinkommen', async () => { App.joining = code; panel(); await ready; Net.join(code, App.profile(), { patient }).catch(blocked); link(); }, intro);
}
// Gleich nach dem Öffnen: gewünschtes Spiel einstellen, gegen Computer sofort austeilen
function begin() {
  const p = App.plan;
  App.plan = null;
  film = '';
  Net.send({ t: 'seen', list: HZ.Guide.list() });
  if (!p) return;
  Net.send({ t: 'game', g: p.g });
  Net.send({ t: 'speed', s: Prefs.speed });
  if (!p.solo) return;
  const n = Math.max(1, Math.min(HZ.games[p.g].max - 1, Math.max(HZ.games[p.g].min - 1, Prefs.bots)));
  for (let k = 0; k < n; k++) Net.send({ t: 'bot' });
  Net.send({ t: 'start', intro: 1 });
}

// ---------- Lobby ----------
const TEMPO = { 0: 'Ohne Zeitlimit', 60: '60 s je Zug', 30: '30 s je Zug', 15: '15 s je Zug' };
const ZEIT = { 0: 'Ohne Uhr', 60: 'Viel Zeit', 30: 'Normale Zeit', 15: 'Wenig Zeit' };
const guests = new Map();
function lobby() {
  if (App.scr !== 'lobby' || !App.room || $('home').hidden) return;
  const r = App.room, host = App.amHost(), g = HZ.games[r.gid], solo = Net.mode === 'solo', p = $('panel');
  panelSig = '';
  M.lock = !host;
  if (M.game !== r.gid && !M.press) M.show(r.gid);
  M.sign(r.code || 'Stammtisch');
  $('share').innerHTML = `${I.share}${solo ? 'Freunde dazuholen' : 'Einladen'}`;
  $('qr').hidden = solo;
  $('qr').innerHTML = `${I.qr}Code`;
  $('prev').hidden = $('next').hidden = !host;
  if (!p.querySelector('.crowd')) { p.innerHTML = '<div class="pills"></div><div class="crowd"></div><div class="foot"></div>'; guests.clear(); }
  const [pills, crowd, foot] = p.children;
  const set = (e, h) => { if (e._h !== h) { e._h = h; e.innerHTML = h; } };
  const ab = r.abend;
  set(pills, `<button class="pill" data-do="rules">So geht’s</button><button class="pill gold" data-do="regal">${I.grid}Alle Spiele</button>${ab ? `<button class="pill gold" data-do="abinfo">${I.crown}Spieleabend, Spiel ${Math.min(ab.n + 1, ab.list.length)} von ${ab.list.length}</button>` : host ? `<button class="pill gold" data-do="abend">${I.crown}Spieleabend</button>` : ''}${g.options.map(o => { const on = r.opts[r.gid][o.key]; if (o.choices) return `<button class="pill lvl" data-do="opt" data-x="${o.key}" title="${esc(o.choices[on][1])}"${host ? '' : ' disabled'}>${esc(o.choices[on][0])}</button>`; return host || on ? `<button class="pill ${on ? 'on' : ''}" data-do="opt" data-x="${o.key}" title="${esc(o.hint)}"${host ? '' : ' disabled'}><i class="dot"></i>${esc(o.name)}</button>` : ''; }).join('')}<button class="pill" data-do="tempo"${host ? '' : ' disabled'}>${g.party ? ZEIT[r.tempo] : TEMPO[r.tempo]}</button>${r.members.some(m => m.bot) ? `<button class="pill" data-do="speed"${host ? '' : ' disabled'}>${SPEED[r.speed]}</button>` : ''}`);
  const seen = new Set();
  for (const m of r.members) {
    seen.add(m.id);
    let e = guests.get(m.id);
    if (!e) { e = document.createElement('button'); e.dataset.do = 'guest'; e.dataset.x = m.id; guests.set(m.id, e); }
    e.className = 'guest' + (m.on || m.bot ? '' : ' off');
    set(e, `<div class="av">${Art.avatar(m.av)}</div>${m.id === r.host ? `<div class="crown">${I.crown}</div>` : ''}<span>${esc(m.name)}</span><div class="strokes">${UI.tally(m.l)}</div>`);
    if (crowd.children[seen.size - 1] !== e) crowd.insertBefore(e, crowd.children[seen.size - 1] || null);
  }
  crowd.classList.toggle('few', r.members.length < 9);
  for (const [id, e] of guests) if (!seen.has(id)) { e.remove(); guests.delete(id); }
  let add = crowd.querySelector('.add');
  if (host && r.members.length < 20) {
    if (!add) { add = document.createElement('button'); add.className = 'guest add'; add.dataset.do = 'bot'; add.innerHTML = `<div class="av">${I.plus}</div><span>Computer</span>`; }
    if (crowd.lastElementChild !== add) crowd.appendChild(add);
  } else if (add) add.remove();
  const n = r.members.filter(m => m.bot || m.on).length, less = g.min - n;
  const boss = r.members.find(m => m.id === r.host);
  set(foot, host ? (less > 0 ? `<div class="wait">Noch ${less === 1 ? 'einer fehlt' : less + ' fehlen'}. Lad jemanden ein oder nimm einen Computer.</div>` : btn('start', g.go || (g.party ? 'Los geht’s' : 'Karten geben'), 'big'))
    + (n > g.max ? `<div class="wait">${g.max} spielen, ${n - g.max} schauen zu und sind danach dran.</div>` : '') : `<div class="wait">${esc(boss ? boss.name : 'Der Gastgeber')} ${g.party ? 'startet gleich.' : 'gibt gleich die Karten.'}</div>`);
}
does.opt = (key) => {
  const g = App.room.gid, o = HZ.games[g].options.find(x => x.key === key), now = App.room.opts[g][key];
  if (o.choices) { const n = (now + 1) % o.choices.length; Net.send({ t: 'opt', g, key, val: n }); if (o.choices[n][1]) toast(`${o.choices[n][0]}: ${o.choices[n][1]}`); } else { Net.send({ t: 'opt', g, key, on: !now }); if (!now) toast(`${o.name}: ${o.hint}`); }
};
const SPEED = ['Computer gemütlich', 'Computer normal', 'Computer flott'];
does.speed = () => { const s = [1, 2, 0][App.room.speed]; Prefs.speed = s; HZ.savePrefs(); Net.send({ t: 'speed', s }); toast(['Die Computer lassen sich jetzt viel Zeit.', 'Die Computer spielen in normalem Tempo.', 'Die Computer spielen jetzt flott.'][s]); };
does.tempo = () => { const o = [30, 15, 0, 60], s = o[(o.indexOf(App.room.tempo) + 1) % 4]; Net.send({ t: 'tempo', s }); };
does.bot = () => { A.go('clink'); Net.send({ t: 'bot' }); };
does.guest = (id) => { if (App.isMe(id)) does.who(); else P.talk(id); };
does.start = () => { if (!(App.room.abend && !Ab.next())) $('over').hidden = true; if (UI.open === 'warte') UI.close(); Net.send({ t: 'start', intro: 1 }); };
does.lobby = () => { $('over').hidden = true; Net.send({ t: 'lobby' }); };
does.talk = () => P.talk();
does.share = async () => {
  if (Net.mode === 'solo') { named('Wer bist du?', 'Raum öffnen', async () => { await ready; Net.create(App.profile()).catch(blocked); if (Prefs.name) Net.send({ t: 'me', name: Prefs.name, av: Prefs.av }); }); return; }
  const url = App.url(), text = `Komm ins Hinterzimmer! Wir spielen ${HZ.games[App.room.gid].name}, Raum ${App.room.code}`;
  if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ title: 'Hinterzimmer', text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); toast('Link kopiert. Schick ihn in eure Gruppe.'); } catch (e) { does.qr(); }
};
does.qr = () => {
  const url = App.url();
  sheet(`Raum ${App.room.code}`, `<div class="qrbox">${HZ.qrSvg(url)}</div><p style="text-align:center">Mit der Kamera scannen oder auf der Startseite den Code ${esc(App.room.code)} eintippen.</p><p class="url">${esc(url)}</p>`, { id: 'qr' });
};

// ---------- Menü ----------
const row = (act, icon, label, hint, x) => `<button class="row" data-do="${act}"${x ? ` data-x="${x}"` : ''}><span class="ic">${I[icon]}</span><span class="tx">${label}${hint ? `<small>${hint}</small>` : ''}</span></button>`;
function menu() {
  const r = App.room, v = App.scr === 'table' ? P.v : null, run = !!v && !v.over, host = App.amHost();
  menu.run = run;
  menu.speed = r.speed;
  sheet(run ? 'Pause' : 'Raum', row('rules', 'book', 'So geht’s', 'Film und alle Regeln') + (r.code ? row('share', 'share', 'Freunde einladen', `Raum ${r.code}`) + row('qr', 'qr', 'QR-Code zeigen') : row('share', 'share', 'Freunde dazuholen', 'Öffnet einen Raum mit Code'))
    + (host && r.members.some(m => m.bot) ? row('speed', 'bot', SPEED[r.speed], 'Antippen ändert, wie schnell sie legen') : '') + row('score', 'score', 'Strichliste') + row('box', 'note', 'Musikbox', UI.platte()) + row('settings', 'gear', 'Einstellungen') + (!run && host && r.members.length > 2 ? row('mix', 'mix', 'Plätze neu mischen') : '')
    + (run && host ? (v.g === 'poker' || v.g === 'blackjack' ? row('stop', 'close', 'Jetzt abrechnen', 'Wer die meisten Chips hat, gewinnt') : row('stop', 'close', 'Partie abbrechen', 'Ohne Wertung zurück in den Raum')) : '')
    + row('leave', 'door', Net.mode === 'solo' ? 'Zur Startseite' : 'Raum verlassen', run && Net.mode !== 'solo' ? 'Für dich spielt der Computer weiter' : ''), { id: 'menue' });
}
does.menu = menu;
does.settings = () => UI.settings();
does.mix = () => { UI.close(); Net.send({ t: 'mix' }); A.go('shuffle'); };
does.stop = () => { UI.close(); Net.send({ t: 'stop' }); };
does.leave = () => { UI.close(); Net.leave(); };
does.score = () => {
  const ms = App.room.members.slice().sort((a, b) => b.w - a.w || a.l - b.l);
  sheet('Strichliste', `<div>${ms.map(m => `<div class="rank${App.isMe(m.id) ? ' me' : ''}"><div class="av">${Art.avatar(m.av)}</div><div class="n">${esc(m.name)}<small>${m.w} ${m.w === 1 ? 'Sieg' : 'Siege'}, ${m.l} ${m.l === 1 ? 'Strich' : 'Striche'}</small></div><div class="strokes">${UI.tally(m.l)}</div></div>`).join('')}</div>
    <p style="margin-top:14px;font-size:15px">Einen Strich bekommt, wer eine Partie verliert.</p>${App.room.log.length ? `<div class="log">${App.room.log.slice(-6).reverse().map(l => `<div><b>${esc(HZ.games[l.g].name)}</b> ${l.win ? `Sieg ${esc(l.win)}` : ''}${l.lose ? `, Strich ${esc(l.lose)}` : ''}</div>`).join('')}</div>` : ''}`, { id: 'striche' });
};

// ---------- Ergebnis ----------
function results(again) {
  const v = P.v, r = v.result, id = Net.id, o = $('over'), isMe = (x) => x === id, ab = App.room.abend;
  if (ab && ab.done) { const first = !Ab.live; Ab.podium(again); if (first && ab.pts[id] !== undefined) HZ.Buch.abend(ab.pts); if (first && ab.pts[id] !== undefined) HZ.Korken.evening(Object.keys(ab.pts).every(x => ab.pts[x] <= ab.pts[id])); return; }
  if (again && o.dataset.k === 'stand') { Ab.stand(true); return; }
  o.dataset.k = 'res';
  const du = (x, a, b) => (isMe(x) ? `Du ${a}` : `${App.name(x)} ${b}`);
  const lead = { durak: r.loser, praesident: r.winner }[v.g] || r.winner;
  const title = { durak: () => (r.loser ? du(r.loser, 'bist der Durak', 'ist der Durak') : 'Unentschieden'), praesident: () => du(r.winner, 'bist Präsident', 'ist Präsident'), schwimmen: () => du(r.winner, 'bleibst trocken', 'bleibt trocken'), poker: () => du(r.winner, 'gewinnst alles', 'gewinnt alles'), blackjack: () => du(r.winner, 'gewinnst', 'gewinnt') }[v.g] || (P.GAME[v.g].title ? () => P.GAME[v.g].title(r, du) : () => du(r.winner, 'gewinnst', 'gewinnt'));
  const lost = v.g === 'durak' && !!r.loser, host = App.amHost(), av = App.member(lead);
  const info = r.info || {}, boss = App.member(App.room.host), plus = ab && ab.plus && ab.last === v.g ? ab.plus : null, team = (r.winners || []).filter(x => App.member(x));
  const gal = HZ.Pad.gallery.length && (v.g === 'malen' || v.g === 'post') ? btn('galerie', 'Galerie', 'mid paper') : '';
  o.innerHTML = `<div class="menu res${lost ? ' lost' : ''}">${team.length > 1 ? `<div class="team"><div class="hat">${Art.HAT.krone}</div>${team.slice(0, 7).map(x => `<div class="av">${Art.avatar(App.member(x).av)}</div>`).join('')}</div>` : `<div class="face"><div class="hat">${Art.HAT[lost ? 'narr' : 'krone']}</div>${Art.avatar(av ? av.av : 0)}</div>`}<h2>${esc(title())}</h2><div class="in">${r.order.map((x, k) => { const m = App.member(x) || { av: 0, l: 0, w: 0 }; return `<div class="rank${isMe(x) ? ' me' : ''}"><i>${v.g === 'durak' && x === r.loser ? '' : k + 1}</i><div class="av">${Art.avatar(m.av)}</div><div class="n">${esc(App.name(x))}${info[x] ? `<small>${esc(info[x])}</small>` : ''}</div>${plus ? `<em class="plus" style="--k:${k}">+${plus[x] || 0}</em>` : m.l ? `<div class="strokes">${UI.tally(m.l)}</div>` : ''}</div>`; }).join('')}</div>
    <div class="ends">${plus ? Ab.ends() + gal : host ? btn('start', 'Noch eine Runde', 'big') + btn('lobby', 'Anderes Spiel', 'mid paper') + gal : `<p>${esc(boss ? boss.name : 'Der Gastgeber')} entscheidet, wie es weitergeht.</p>${gal}`}</div></div>`;
  UI.emblems(o);
  o.hidden = false;
  if (again) return;
  HZ.Korken.show(plus ? 5200 : 1700);
  if (plus) { const n = v.no; setTimeout(() => { if (App.scr === 'table' && P.v && P.v.no === n && !o.hidden && o.dataset.k === 'res' && !UI.open) Ab.stand(); }, 3600); }
  const won = r.winners ? r.winners.includes(id) : isMe(r.winner), bad = isMe(r.loser) || (!!r.winners && !won && v.me >= 0);
  A.go(won ? 'win' : bad ? 'lose' : 'sting');
  if (won) { P.FX.confetti(170); A.haptic([40, 40, 40, 40, 90]); } else if (!bad) P.FX.confetti(60);
  if (bad) { A.haptic([200, 80, 260]); M.blink([[0, 1], [0.2, 0.15], [0.3, 0.8], [0.4, 0.05], [0.7, 0.5], [0.76, 0.1], [1.1, 1]]); }
}

// ---------- Finger, Tasten, Zurück-Knopf ----------
const cv = $('cv');
const scene = () => (App.scr === 'table' ? T : M);
cv.addEventListener('pointerdown', (e) => { if (e.button) return; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* egal */ } if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); scene().down(e.clientX, e.clientY, e.pointerId); stir(); });
cv.addEventListener('pointermove', (e) => { const c = e.getCoalescedEvents ? e.getCoalescedEvents() : [e], l = c[c.length - 1] || e; scene().move(l.clientX, l.clientY, e.pointerId); if (e.buttons) stir(); });
cv.addEventListener('pointerup', (e) => scene().up(e.clientX, e.clientY, e.pointerId, false));
cv.addEventListener('pointercancel', (e) => scene().up(e.clientX, e.clientY, e.pointerId, true));
cv.addEventListener('wheel', (() => { let last = 0; return (e) => { if (App.scr === 'table') return; const n = performance.now(), d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (n - last < 260 || Math.abs(d) < 8) return; last = n; M.step(Math.sign(d)); }; })(), { passive: true });
document.addEventListener('contextmenu', (e) => { if (!e.target.closest('input,.url')) e.preventDefault(); });
document.addEventListener('touchmove', (e) => { if (!e.target.closest('.in,.crowd,input')) e.preventDefault(); }, { passive: false });
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (UI.open && !UI.fixed) UI.close(); else if (App.scr !== 'home') menu(); return; }
  if (UI.open || /INPUT/.test(document.activeElement.tagName)) return;
  if (App.scr !== 'table' && !M.lock) { if (e.key === 'ArrowLeft') M.step(-1); else if (e.key === 'ArrowRight') M.step(1); }
});
for (const t of ['pointerdown', 'touchend', 'click', 'keydown']) document.addEventListener(t, () => A.unlock(), { capture: true, passive: true });
let trapped = false;
function trap() { if (trapped) return; trapped = true; try { history.pushState({ hz: 1 }, ''); } catch (e) { /* dann eben ohne */ } }
window.addEventListener('popstate', () => {
  trapped = false;
  if (UI.open) { UI.close(); if (App.scr !== 'home') trap(); } else if (App.scr !== 'home') { trap(); menu(); }
});
window.addEventListener('hashchange', () => { const c = codeIn(); if (c && !App.joining && (!App.room || App.room.code !== c)) { if (App.room) Net.leave(); setTimeout(() => enter(c, false, `Raum ${c} wartet auf dich.`), 60); } });
// Bildschirm anlassen, solange ein Raum offen ist
let lock = null;
async function awake() {
  try { if (App.scr !== 'home' && App.room && !document.hidden) { if (!lock && navigator.wakeLock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } else if (lock) { lock.release(); lock = null; } } catch (e) { lock = null; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { awake(); last = 0; } });

// ---------- Einstellungen anwenden ----------
App.pref = function (key) {
  if (key === 'sound') A.on = Prefs.sound;
  if (key === 'music') A.play(Prefs.music);
  if (key === 'lite') { G.lite = Prefs.lite; size(true); }
  if (key === 'four') paintCards();
  if (key === 'vib') A.haptic(30);
  if (key === 'winter') HZ.Winter.bau(App.scr);
};

// ---------- Kartenblatt malen, in Häppchen neben dem laufenden Bild ----------
let job = null;
function paintCards() { job = G.paint(Prefs.four); }
function finishCards() { if (job) { while (!job.next().done); job = null; } }

// ---------- Bildschleife ----------
let last = 0, skip = false, held = 0, stirred = 0, slow = 0, frames = 0, beat = 0;
const stir = () => { stirred = performance.now(); };
const fixed = Q.has('q');
function size(force) {
  const s = getComputedStyle($('safe')), n = (x) => parseFloat(x) || 0;
  T.safe = { t: n(s.paddingTop), r: n(s.paddingRight), b: n(s.paddingBottom), l: n(s.paddingLeft) };
  if (!G.resize(force) && !force) return;
  if (App.scr === 'table') P.relayout(); else if (App.scr) M.layout();
}
// Schiebt sich die Handytastatur über ein Eingabefeld, rutscht der Tisch so weit hoch, dass man sieht, was man tippt
const vv = window.visualViewport;
let typing = null, lifted = 0;
function lift() {
  let y = 0;
  if (typing && typing.isConnected) {
    const low = vv ? vv.offsetTop + vv.height : innerHeight, r = typing.getBoundingClientRect(), was = new DOMMatrix(getComputedStyle($('table')).transform).m42;
    y = Math.max(0, Math.round(Math.min(r.bottom - was + 16 - low, r.top - was - 70)));
  }
  if (y !== lifted) { lifted = y; document.documentElement.style.setProperty('--lift', -y + 'px'); }
}
document.addEventListener('focusin', (e) => { if (!e.target.matches('#stage input')) return; typing = e.target; for (const t of [60, 260, 520]) setTimeout(lift, t); });
document.addEventListener('focusout', (e) => { if (e.target !== typing) return; typing = null; setTimeout(() => { if (typing) return; lift(); window.scrollTo(0, 0); size(); }, 90); });
if (vv) { vv.addEventListener('resize', lift); vv.addEventListener('scroll', lift); }
function resized() { if (typing && innerWidth === Math.round(G.W) && innerHeight < G.H - 90) { lift(); return; } size(); }
let bilder = 0;
function loop(t) {
  requestAnimationFrame(loop);
  if (document.hidden || !G.ok) { last = 0; return; }
  if (!last) { last = t; return; }
  let dt = (t - last) / 1000;
  last = t;
  if (job) { const t0 = performance.now(); while (performance.now() - t0 < 7) if (job.next().done) { job = null; break; } }
  // Akku schonen: Wenn gerade nichts passiert, reicht jedes zweite Bild
  const calm = App.scr === 'table' && !T.busy && !T.drag && !T.leaving.length && G.parts.length < 4 && t - stirred > 1200 && Math.abs(G.dim - G.dimTo) < 0.01;
  held += dt;
  if (calm && (skip = !skip)) return;
  dt = Math.min(0.05, held);
  if (!calm && !fixed) govern(held);
  held = 0;
  if (App.scr === 'table') { if (G.mode === 'table') { T.update(dt); G.frame(dt, T.draw); } } else { M.update(dt); HZ.Winter.tick(dt, M); G.frame(dt, M.draw); }
  if (++bilder % 15 === 0) HZ.Winter.bau(App.scr);
  beat += dt;
  if (beat > 0.5) { beat = 0; P.tick(); }
}
// Zu langsam? Dann erst die Auflösung senken, danach die Effekte
function govern(dt) {
  if (dt > 0.2) return;
  slow += dt; frames++;
  if (frames < 70) return;
  const ms = slow / frames * 1000;
  slow = frames = 0;
  if (ms < 25) return;
  if (G.quality > 0.62) { G.quality = Math.max(0.62, G.quality - 0.19); size(true); } else if (!G.lite) { G.lite = true; size(true); }
}

// ---------- Start ----------
const nextFrame = () => new Promise(r => requestAnimationFrame(r));
async function boot() {
  HZ.Korken.badge();
  for (const [id, icon] of [['korken', 'cap'], ['gear', 'gear'], ['prev', 'back'], ['next', 'back'], ['menu', 'menu'], ['talk', 'talk']]) { UI.icon(id, icon); $(id).dataset.do = id; }
  for (const id of ['who', 'share', 'qr']) $(id).dataset.do = id;
  $('cats').innerHTML = HZ.CATS.map(([c, n]) => `<button data-do="cat" data-x="${c}">${n}</button>`).join('') + `<button data-do="regal" class="all" aria-label="Alle Spiele">${I.grid}</button>`;
  A.on = Prefs.sound; A.music = Prefs.music;
  G.lite = Prefs.lite;
  if (fixed) G.quality = +Q.get('q') || 1;
  ready = Net.init();
  if (!G.init(cv)) { $('boot').innerHTML = '<p>Hinterzimmer</p><div>Dein Browser kann hier keine 3D-Grafik zeigen. Öffne die Seite in Chrome, Safari oder Firefox und schalte die Hardwarebeschleunigung ein.</div>'; $('boot').className = 'stop'; return; }
  const fonts = ['700 70px Grenze', '800 70px Grenze', '300 70px "Grenze Gotisch"', '600 70px "Grenze Gotisch"', '700 70px "Grenze Gotisch"', '800 70px "Grenze Gotisch"', '500 16px "Barlow SC"', '600 16px "Barlow SC"', '700 16px "Barlow SC"'];
  if (document.fonts) await Promise.race([Promise.all(fonts.map(f => document.fonts.load(f, 'Aä7'))), new Promise(r => setTimeout(r, 4000))]);
  G.resize(true);
  M.show(Prefs.game, true);
  while (M.paint()) await nextFrame();
  G.onrestore = () => { G.theme(App.scr === 'table' && P.v ? P.v.g : M.game); G.dropPosters(); M.paint(true); const s = M.text; M.text = ''; M.sign(s); paintCards(); finishCards(); size(true); };
  G.neon = G.neonTo.slice();
  size(true);
  show('home');
  M.blink([[0, 0], [0.35, 0.7], [0.41, 0], [0.62, 1], [0.68, 0.2], [0.8, 1]]);
  paintCards();
  requestAnimationFrame(loop);
  window.addEventListener('resize', resized);
  window.addEventListener('orientationchange', () => setTimeout(() => size(true), 250));
  $('boot').className = 'go';
  setTimeout(() => $('boot').remove(), 600);
  const code = codeIn(), s = Net.session;
  if (code) enter(code, !!(s && s.code === code), s && s.code === code ? '' : `In Raum ${code} ist noch ein Stuhl frei.`);
  else if (s && s.code && Date.now() - (s.at || 0) < 3 * 3600e3) enter(s.code, true);
}
boot();
})(globalThis.HZ);
