/* Erweiterungen 7: ZIP lesen und schreiben, verschlüsselte Sicherung, App-Sperre mit PIN, Bilder einfügen,
   Vorschau von Verweisen, Schnellfilter, Akte mit Verlauf, Namen und Links, Benachrichtigungen,
   Rechtschreibprüfung, Jahresvergleich, Suchverlauf. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const enc = new TextEncoder(), dec = new TextDecoder();

  // ---------- ZIP ----------
  /** Liest ein ZIP-Archiv (gespeichert oder Deflate) und gibt dateiähnliche Objekte für den Import zurück. */
  S.unzip = async (file) => {
    const buf = new Uint8Array(await file.arrayBuffer()), dv = new DataView(buf.buffer);
    let eocd = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('kein gültiges ZIP');
    const n = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
    const out = [];
    for (let k = 0; k < n; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const t = dv.getUint16(p + 12, true), d = dv.getUint16(p + 14, true);
      const name = dec.decode(buf.subarray(p + 46, p + 46 + nlen));
      p += 46 + nlen + xlen + clen;
      if (name.endsWith('/') || !/\.(json|jsonl|js|md|markdown|txt|enex|opml|csv|ics|canvas|ipynb|srt|vtt|eml|vcf|xml|rss|atom|html?|xhtml|opf|rels)$/i.test(name) || /(^|\/)(__MACOSX|\.)/.test(name)) continue;
      const lh = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
      const raw = buf.subarray(lh, lh + csize);
      let data;
      if (method === 0) data = raw;
      else if (method === 8) {
        if (!window.DecompressionStream) throw new Error('dieser Browser kann ZIP nicht entpacken');
        data = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
      } else continue;
      const mtime = new Date(((d >> 9) & 127) + 1980, ((d >> 5) & 15) - 1, d & 31, (t >> 11) & 31, (t >> 5) & 63, (t & 31) * 2).getTime();
      const base = name.split('/').pop();
      out.push({ name: base, webkitRelativePath: file.name + '/' + name, size: data.length, lastModified: mtime || file.lastModified, text: async () => dec.decode(data) });
    }
    return out;
  };
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  /** Schreibt ein ZIP ohne Kompression. files: [{ name, text, date }] */
  S.zip = (files) => {
    const parts = [], central = []; let off = 0;
    for (const f of files) {
      const name = enc.encode(f.name), data = enc.encode(f.text), crc = crc32(data), d = new Date(f.date || Date.now());
      const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
      const lh = new DataView(new ArrayBuffer(30));
      [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [10, time, 2], [12, date, 2], [14, crc, 4], [18, data.length, 4], [22, data.length, 4], [26, name.length, 2], [28, 0, 2]].forEach(([o, v, s]) => s === 4 ? lh.setUint32(o, v, true) : lh.setUint16(o, v, true));
      parts.push(new Uint8Array(lh.buffer), name, data);
      const ch = new DataView(new ArrayBuffer(46));
      [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [12, time, 2], [14, date, 2], [16, crc, 4], [20, data.length, 4], [24, data.length, 4], [28, name.length, 2], [42, off, 4]].forEach(([o, v, s]) => s === 4 ? ch.setUint32(o, v, true) : ch.setUint16(o, v, true));
      central.push(new Uint8Array(ch.buffer), name);
      off += 30 + name.length + data.length;
    }
    const csize = central.reduce((a, b) => a + b.length, 0), end = new DataView(new ArrayBuffer(22));
    [[0, 0x06054b50, 4], [8, files.length, 2], [10, files.length, 2], [12, csize, 4], [16, off, 4]].forEach(([o, v, s]) => s === 4 ? end.setUint32(o, v, true) : end.setUint16(o, v, true));
    return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
  };
  const safe = (t) => String(t).replace(/[\\/:*?"<>|#^[\]]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Ohne Titel';
  S.actions['zip-export'] = () => {
    const used = new Set();
    const files = S.idx.active.map(e => {
      const folder = S.folderOf(e.id) === 'inbox' ? 'Eingang' : safe(S.folderName(S.folderOf(e.id)));
      let n = `Sediment/${folder}/${safe(S.titleOf(e))}.md`, i = 2;
      while (used.has(n)) n = `Sediment/${folder}/${safe(S.titleOf(e))} ${i++}.md`;
      used.add(n);
      const t = S.idx.tags.get(e.id) || { manual: [], auto: [] };
      return { name: n, date: e.created, text: `---\nsediment_id: ${e.id}\ndatum: ${new Date(e.created).toISOString()}\nquelle: ${S.SOURCES[e.source]}\nschlagwoerter: [${[...t.manual, ...t.auto].join(', ')}]\n---\n${S.textOf(e)}\n` };
    });
    const a = document.createElement('a'); a.href = URL.createObjectURL(S.zip(files)); a.download = `sediment-${A().dayKey(Date.now())}.zip`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  };

  // ---------- Verschlüsselte Sicherung (PBKDF2 + AES-GCM) ----------
  const b64 = (u) => btoa(String.fromCharCode(...u)), unb64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const b64big = (u) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
  async function keyFrom(pw, salt) {
    const base = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  S.encryptBackup = async (obj, pw) => {
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFrom(pw, salt), enc.encode(JSON.stringify(obj))));
    return { sediment_encrypted: 1, kdf: 'PBKDF2-SHA256-250000', cipher: 'AES-256-GCM', salt: b64(salt), iv: b64(iv), data: b64big(ct) };
  };
  S.decryptBackup = async (box, pw) => {
    pw = pw ?? prompt('Passwort für die verschlüsselte Sicherung:');
    if (!pw) throw new Error('kein Passwort eingegeben');
    try { return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, await keyFrom(pw, unb64(box.salt)), unb64(box.data)))); }
    catch (_) { throw new Error('Passwort falsch oder Datei beschädigt'); }
  };
  S.actions['export-enc'] = async () => {
    const pw = $('#encPw').value;
    if (pw.length < 8) { $('#encMsg').textContent = 'Mindestens 8 Zeichen.'; return; }
    $('#encMsg').textContent = 'Verschlüssele …';
    const box = await S.encryptBackup({ ...S.db, settings: { ...S.db.settings, apiKey: '', pinHash: '' } }, pw);
    A().download(`sediment-${A().dayKey(Date.now())}-verschluesselt.json`, JSON.stringify(box), 'application/json');
    $('#encPw').value = ''; $('#encMsg').textContent = 'Heruntergeladen. Ohne das Passwort lässt sich die Datei nicht öffnen.';
  };

  // ---------- App-Sperre ----------
  const hashPin = async (pin, salt) => b64(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(salt + ':' + pin))));
  let idleTimer = null;
  function lock() {
    if (!S.db.settings.pinHash) return;
    $('#lock').hidden = false; document.body.classList.add('locked');
    const i = $('#lockIn'); i.value = ''; $('#lockMsg').textContent = ''; setTimeout(() => i.focus(), 30);
  }
  async function tryUnlock() {
    const st = S.db.settings, h = await hashPin($('#lockIn').value, st.pinSalt);
    if (h === st.pinHash) { $('#lock').hidden = true; document.body.classList.remove('locked'); armIdle(); }
    else { $('#lockMsg').textContent = 'Falsche PIN.'; $('#lockIn').value = ''; }
  }
  function armIdle() {
    clearTimeout(idleTimer);
    const m = S.db.settings.lockMinutes;
    if (S.db.settings.pinHash && m) idleTimer = setTimeout(lock, m * 60000);
  }
  ['pointerdown', 'keydown'].forEach(t => document.addEventListener(t, () => { if ($('#lock') && $('#lock').hidden) armIdle(); }, { passive: true }));
  S.actions['pin-set'] = async () => {
    const pin = $('#pinIn').value.trim();
    if (!/^\d{4,12}$/.test(pin)) { $('#pinMsg').textContent = '4 bis 12 Ziffern.'; return; }
    const salt = b64(crypto.getRandomValues(new Uint8Array(12)));
    S.setSetting('pinSalt', salt); S.setSetting('pinHash', await hashPin(pin, salt));
    $('#pinIn').value = ''; $('#pinMsg').textContent = 'PIN gesetzt.'; renderLockBox(); armIdle();
  };
  S.actions['pin-del'] = () => { S.setSetting('pinHash', ''); S.setSetting('pinSalt', ''); renderLockBox(); };
  S.actions['lock-now'] = () => lock();
  function renderLockBox() {
    const has = !!S.db.settings.pinHash;
    $('#pinState').textContent = has ? 'Eine PIN ist gesetzt.' : 'Keine PIN gesetzt.';
    $('#pinDel').hidden = !has; $('#lockNow').hidden = !has;
    $('#lockMin').value = String(S.db.settings.lockMinutes || 0);
  }

  // ---------- Bilder beim Schreiben einfügen ----------
  function shrink(file) {
    return new Promise((ok, fail) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const k = Math.min(1, 1200 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        ok(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => fail(new Error('Bild nicht lesbar')); img.src = url;
    });
  }
  S.shrinkImage = shrink;
  async function insertImages(files, w) {
    for (const f of files) {
      if (!/^image\//.test(f.type)) continue;
      const data = await shrink(f);
      w.focus(); document.execCommand('insertText', false, `\n![${(f.name || 'Bild').replace(/[[\]]/g, '')}](${data})\n`);
    }
  }

  // ---------- Vorschau von [[Verweisen]] ----------
  let pv = null;
  document.addEventListener('mouseover', (ev) => {
    const a = ev.target.closest && ev.target.closest('a.wl'); const tip = $('#wlTip');
    if (!a) { if (pv) { tip.hidden = true; pv = null; } return; }
    if (pv === a) return; pv = a;
    const e = S.idx.byTitle.get((a.dataset.title || '').toLowerCase());
    const target = e && (typeof e === 'string' ? S.idx.byId.get(e) : e.id ? e : S.idx.byId.get(e[0]));
    if (!target) { tip.hidden = true; return; }
    const r = a.getBoundingClientRect();
    tip.innerHTML = `<b>${A().esc(S.titleOf(target))}</b><span>${A().esc(S.folderName(S.folderOf(target.id)))} · ${A().fmtDate(target.created)}</span><p>${A().esc(S.textOf(target).replace(/^#.*\n/, '').slice(0, 320))}${S.textOf(target).length > 320 ? ' …' : ''}</p>`;
    tip.style.left = Math.min(innerWidth - 340, r.left) + 'px'; tip.style.top = (r.bottom + 8) + 'px'; tip.hidden = false;
  });

  // ---------- Schnellfilter in den Notizen ----------
  function quickFilters() {
    const box = $('#quickF'); if (!box) return;
    const dk = A().dayKey, d = new Date(); const mon = new Date(d); mon.setDate(d.getDate() - ((d.getDay() + 6) % 7)); const m1 = new Date(d.getFullYear(), d.getMonth(), 1);
    const F = [['Heute', `am:${dk(d)}`], ['Diese Woche', `nach:${dk(mon)}`], ['Dieser Monat', `nach:${dk(m1)}`], ['Angeheftet', 'ist:angeheftet'], ['Mit Aufgaben', 'hat:aufgabe'], ['Mit Fragen', 'hat:frage'], ['Gespräche', 'ist:chat'], ['Bearbeitet', 'ist:bearbeitet'], ['Eingang', 'ist:eingang'], ['Ohne Verbindung', 'ist:isoliert']];
    const q = A().ui.noteQuery.trim();
    box.innerHTML = F.map(([l, v]) => `<button class="qf ${q === v ? 'on' : ''}" data-act="qf" data-q="${v}">${l}</button>`).join('');
  }
  S.actions['qf'] = (el, ds) => { const ui = A().ui; ui.noteQuery = ui.noteQuery.trim() === ds.q ? '' : ds.q; $('#noteSearch').value = ui.noteQuery; ui.noteLimit = 120; A().render(); };

  // ---------- Akte: Verlauf, Namen, Links, Drucken ----------
  function akteExtras() {
    const ui = A().ui, box = $('#akten'), head = box && box.querySelector('.akte-head');
    if (!ui.akte || !head || box.querySelector('.akte-extra')) return;
    const { esc, dayKey } = A();
    const es = S.visible().filter(e => S.folderOf(e.id) === ui.akte);
    const by = new Map(); es.forEach(e => { const k = dayKey(e.created).slice(0, 7); by.set(k, (by.get(k) || 0) + 1); });
    const ks = [...by.keys()].sort(), series = [];
    if (ks.length) for (let d = new Date(ks[0] + '-01'); dayKey(d).slice(0, 7) <= ks[ks.length - 1]; d.setMonth(d.getMonth() + 1)) series.push([dayKey(d).slice(0, 7), by.get(dayKey(d).slice(0, 7)) || 0]);
    const mx = Math.max(1, ...series.map(x => x[1]));
    const names = S.findNames ? S.findNames(es).slice(0, 12) : [], links = S.findLinks ? S.findLinks(es).slice(0, 8) : [];
    head.insertAdjacentHTML('afterend', `<section class="akte-extra">
      <div class="akte-sec"><h4>Verlauf</h4><div class="mbars">${series.map(([k, v]) => `<i title="${k}: ${v}" style="height:${(4 + v / mx * 46).toFixed(0)}px"></i>`).join('')}</div><div class="mbars-l"><span>${ks[0] || ''}</span><span>${ks[ks.length - 1] || ''}</span></div></div>
      ${names.length ? `<div class="akte-sec"><h4>Personen</h4><div class="pills">${names.map(([n, ids]) => `<button class="pill" data-act="fund-show" data-ids="${ids.join(',')}" data-l="${esc(n)}">${esc(n)} <b>${ids.length}</b></button>`).join('')}</div></div>` : ''}
      ${links.length ? `<div class="akte-sec"><h4>Quellen im Netz</h4>${links.map(([d, us]) => `<div class="linkrow"><span>${esc(d)}</span><span class="muted">${us.length} Link${us.length > 1 ? 's' : ''}</span></div>`).join('')}</div>` : ''}
      <button class="link" data-act="akte-print">Akte drucken</button></section>`);
  }
  S.actions['akte-print'] = () => { document.body.classList.add('print-akte'); window.print(); setTimeout(() => document.body.classList.remove('print-akte'), 500); };

  // ---------- Benachrichtigungen ----------
  function notifyDue() {
    if (!S.db.settings.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
    const k = A().dayKey(Date.now()); if (S.db.settings.lastNotify === k) return;
    const reviews = S.dueReviews ? S.dueReviews().length : 0;
    const d0 = new Date(); d0.setHours(23, 59, 59, 999);
    const tasks = S.tasksOf ? S.idx.active.flatMap(e => S.tasksOf(e)).filter(t => !t.done && t.due != null && t.due <= d0.getTime()).length : 0;
    const cards = S.dueCards ? S.dueCards().length : 0;
    if (!reviews && !tasks && !cards) return;
    new Notification('Sediment', { body: [tasks ? `${tasks} Aufgaben fällig` : '', reviews ? `${reviews} zur Wiedervorlage` : '', cards ? `${cards} Lernkarten` : ''].filter(Boolean).join(', ') });
    S.setSetting('lastNotify', k);
  }
  S.actions['notify-on'] = async () => {
    if (!('Notification' in window)) { $('#notifyMsg').textContent = 'Dieser Browser kann keine Benachrichtigungen.'; return; }
    const p = await Notification.requestPermission();
    S.setSetting('notify', p === 'granted'); $('#notifyMsg').textContent = p === 'granted' ? 'Eingeschaltet. Einmal am Tag, solange Sediment offen ist.' : 'Nicht erlaubt.';
    notifyDue();
  };

  // ---------- Statistik: Jahresvergleich ----------
  function yearCompare() {
    const out = $('#statOut'); if (!out || $('#yearCmp')) return;
    const by = new Map();
    A().shown().forEach(e => { const d = new Date(e.created), y = d.getFullYear(); if (!by.has(y)) by.set(y, { n: 0, w: 0, m: Array(12).fill(0) }); const o = by.get(y); o.n++; o.w += (S.textOf(e).match(/\S+/g) || []).length; o.m[d.getMonth()]++; });
    const ys = [...by.keys()].sort((a, b) => b - a); if (ys.length < 1) return;
    const mx = Math.max(1, ...ys.flatMap(y => by.get(y).m)), MON = 'JFMAMJJASOND';
    out.insertAdjacentHTML('beforeend', `<h2 class="sub">Jahre im Vergleich</h2><div id="yearCmp" class="ycmp">${ys.map(y => { const o = by.get(y); return `<div class="yrow"><b>${y}</b><span>${A().num(o.n)} Einträge · ${A().num(o.w)} Wörter</span><div class="ym">${o.m.map((v, i) => `<i title="${MON[i]} ${y}: ${v}" style="--a:${(v ? 0.15 + 0.85 * v / mx : 0).toFixed(2)}"></i>`).join('')}</div></div>`; }).join('')}<div class="yrow"><b></b><span></span><div class="ym lbl">${[...MON].map(c => `<span>${c}</span>`).join('')}</div></div></div>`);
  }

  // ---------- Suchverlauf in der Palette ----------
  const HIST = 'sediment.searches';
  S.rememberSearch = (q) => { q = q.trim(); if (q.length < 2) return; try { const h = JSON.parse(localStorage.getItem(HIST) || '[]').filter(x => x !== q); h.unshift(q); localStorage.setItem(HIST, JSON.stringify(h.slice(0, 12))); } catch (_) { /* privat */ } };
  S.recentSearches = () => { try { return JSON.parse(localStorage.getItem(HIST) || '[]'); } catch (_) { return []; } };

  // ---------- Einbau ----------
  S.hooks.ready.push(() => {
    const w = $('#writer');
    w.addEventListener('paste', (ev) => { const fs = [...(ev.clipboardData ? ev.clipboardData.files : [])]; if (fs.some(f => /^image\//.test(f.type))) { ev.preventDefault(); insertImages(fs, w); } });
    w.addEventListener('drop', (ev) => { const fs = [...(ev.dataTransfer ? ev.dataTransfer.files : [])]; if (fs.some(f => /^image\//.test(f.type))) { ev.preventDefault(); ev.stopPropagation(); insertImages(fs, w); } }, true);
    const wt = $('#wTools'); if (wt) wt.insertAdjacentHTML('beforeend', '<label class="seg-btn"><input type="file" id="imgPick" accept="image/*" hidden>Bild</label><button class="seg-btn" data-act="spell">Rechtschreibung</button>');
    $('#imgPick').addEventListener('change', (ev) => { insertImages([...ev.target.files], w); ev.target.value = ''; });
    w.spellcheck = !!S.db.settings.spell; w.lang = 'de';
    S.actions['spell'] = (el) => { const on = !S.db.settings.spell; S.setSetting('spell', on); w.spellcheck = on; el.classList.toggle('on', on); w.blur(); w.focus(); };
    $('#lockIn').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') tryUnlock(); });
    $('#lockGo').addEventListener('click', tryUnlock);
    $('#lockMin').addEventListener('change', (ev) => { S.setSetting('lockMinutes', +ev.target.value); armIdle(); });
    document.addEventListener('keydown', (ev) => { if ((ev.ctrlKey || ev.metaKey) && ev.shiftKey && ev.key.toLowerCase() === 'l') { ev.preventDefault(); lock(); } }, true);
    $('#noteSearch').addEventListener('change', (ev) => S.rememberSearch(ev.target.value));
    S.hooks.afterRender.push(() => {
      const v = A().ui.view;
      if (v === 'notizen') quickFilters();
      if (v === 'akten') akteExtras();
      if (v === 'statistik') yearCompare();
      if (v === 'mehr') renderLockBox();
      if (v === 'schreiben') { const b = document.querySelector('[data-act="spell"]'); if (b) b.classList.toggle('on', !!S.db.settings.spell); }
    });
    $('#noteSearch').addEventListener('input', () => setTimeout(quickFilters, 0));
    lock(); armIdle(); notifyDue();
    setInterval(notifyDue, 30 * 60000);
  });
})();
