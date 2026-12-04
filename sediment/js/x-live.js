/* Erweiterungen 3: Live-Aufzeichnung von Claude-Code- und Codex-Verläufen, Ordnerabgleich
   (z. B. Obsidian-Tresor) und tägliche Sicherung. Alles nur, wenn die Seite vom lokalen Server kommt. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const A = () => S.App;
  const api = async (p, body) => {
    const r = await fetch('/api/' + p, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error || r.status); return j;
  };
  const state = { status: null, liveLog: [], vaultTimer: null };

  // ---------- Live-Aufzeichnung ----------
  S.hooks.bridge = S.hooks.bridge || [];
  S.hooks.bridge.push((es) => {
    es.addEventListener('import', async (ev) => {
      const { name, text } = JSON.parse(ev.data);
      const log = await S.importText(name, text);
      if (log.added || log.updated) {
        state.liveLog.unshift({ at: Date.now(), name: name.split(/[\\/]/).slice(-2).join('/'), added: log.added, updated: log.updated });
        state.liveLog = state.liveLog.slice(0, 8);
        if (A().ui.view === 'mehr') renderLive();
      }
    });
    es.addEventListener('hello', () => {
      // Einstellungen wiederherstellen, die über einen Neustart des Servers hinaus gelten sollen
      const st = S.db.settings;
      if (st.liveOn) api('live/start', {}).catch(() => {});
      if (st.vaultDir) startVault(st.vaultDir, true);
      dailyBackup();
      refreshStatus();
    });
  });
  async function refreshStatus() {
    try { state.status = await api('live/status'); } catch (_) { state.status = null; }
    if (A().ui.view === 'mehr') renderLive();
  }

  // ---------- Ordnerabgleich ----------
  function vaultNotes() {
    return S.idx.active.filter(e => !e.messages).map(e => {
      const t = S.idx.tags.get(e.id) || { manual: [], auto: [] };
      return { id: e.id, name: S.titleOf(e), date: new Date(e.created).toISOString(), folder: S.folderOf(e.id) === 'inbox' ? '' : S.folderName(S.folderOf(e.id)), tags: [...t.manual, ...t.auto.slice(0, 3)], text: S.textOf(e) };
    });
  }
  let lastWrite = '';
  async function writeVault(dir) {
    const notes = vaultNotes(), sig = JSON.stringify(notes);
    if (sig === lastWrite) return null;
    const r = await api('vault/write', { dir, notes }); lastWrite = sig; return r;
  }
  async function pullVault() {
    const r = await api('vault/changes', {});
    let n = 0;
    if (r.changes.length) S.mutate(`Aus dem Ordner (${r.changes.length})`, d => {
      for (const c of r.changes) {
        const e = d.entries.find(x => x.id === c.id);
        if (e && S.textOf(e).trim() !== c.text) { S.addVersion(e, c.text, 'du', 'im Ordner bearbeitet'); n++; }
      }
    });
    const known = new Set(S.db.entries.map(e => e.file).filter(Boolean));
    const fresh = r.fresh.filter(f => f.text && !known.has('vault:' + f.name + ':' + f.mtime));
    if (fresh.length) S.mutate(`Neu im Ordner (${fresh.length})`, d => { fresh.forEach(f => { d.entries.push(S.makeEntry({ text: /^\s*#/.test(f.text) ? f.text : `# ${f.name.replace(/\.md$/i, '').split(/[\\/]/).pop()}\n${f.text}`, created: f.mtime, source: 'datei', file: 'vault:' + f.name + ':' + f.mtime })); n++; }); });
    state.adopt = (state.adopt || []).concat(fresh.map(f => f.name));
    return n;
  }
  async function startVault(dir, quiet) {
    try {
      lastWrite = '';
      const r = await writeVault(dir);
      if (S.db.settings.vaultDir !== dir) S.setSetting('vaultDir', dir);
      clearInterval(state.vaultTimer);
      state.vaultTimer = setInterval(async () => {
        try {
          const n = await pullVault(); await writeVault(dir);
          if (state.adopt && state.adopt.length) { await api('vault/adopt', { names: state.adopt }); state.adopt = []; }
          if (n && A().ui.view === 'mehr') renderLive();
        } catch (_) { /* Server weg */ }
      }, 5000);
      if (!quiet) { $('#vaultMsg').textContent = r ? `${r.written} Dateien geschrieben, ${r.total} Notizen im Abgleich.` : 'Abgleich läuft.'; }
      refreshStatus();
    } catch (err) { if (!quiet) $('#vaultMsg').textContent = err.message; }
  }
  S.actions['vault-start'] = () => { const d = $('#vaultDir').value.trim(); if (d) startVault(d); };
  S.actions['vault-stop'] = () => { clearInterval(state.vaultTimer); state.vaultTimer = null; S.setSetting('vaultDir', ''); refreshStatus(); };
  S.actions['live-toggle'] = async () => {
    const on = !(state.status && state.status.on);
    try { await api(on ? 'live/start' : 'live/stop', {}); S.setSetting('liveOn', on); } catch (err) { $('#liveMsg').textContent = err.message; }
    refreshStatus();
  };
  S.actions['live-all'] = async () => { try { const r = await api('live/import-all', {}); $('#liveMsg').textContent = `${r.files} Dateien werden eingelesen.`; } catch (err) { $('#liveMsg').textContent = err.message; } };

  // ---------- Tägliche Sicherung ----------
  async function dailyBackup(force) {
    const st = S.db.settings, today = A().dayKey(Date.now());
    if (st.autoBackup === false && !force) return;
    if (!force && st.lastBackup === today) return;
    try {
      const r = await api('backup/write', { data: { ...S.db, settings: { ...st, apiKey: '' } } });
      S.db.settings.lastBackup = today; S.save();
      if (force) $('#backupMsg').textContent = `Gespeichert: ${r.file}`;
    } catch (err) { if (force) $('#backupMsg').textContent = err.message; }
  }
  S.actions['backup-now'] = () => dailyBackup(true).then(refreshStatus);

  // ---------- Darstellung unter „Mehr“ ----------
  function renderLive() {
    const box = $('#liveBox'); if (!box) return;
    const { esc, fmtTime, num } = A();
    if (!A().bridge.served) {
      box.innerHTML = '<p class="muted">Diese Seite ist direkt als Datei geöffnet. Starte Sediment mit <code>npm start</code> und öffne <code>http://localhost:4321</code>, dann sind Live-Aufzeichnung, Ordnerabgleich und automatische Sicherung verfügbar.</p>';
      return;
    }
    const s = state.status, st = S.db.settings;
    box.innerHTML = `
      <h4>Live-Aufzeichnung</h4>
      <div class="row wrap"><button class="${s && s.on ? 'primary' : ''}" data-act="live-toggle">${s && s.on ? 'Aufzeichnung läuft, anhalten' : 'Aufzeichnung starten'}</button><button data-act="live-all">Vorhandene Verläufe einmal einlesen</button><span id="liveMsg" class="muted"></span></div>
      ${s ? `<p class="hint">${s.dirs.map(d => `<code>${esc(d.dir)}</code> ${d.exists ? '' : '(nicht vorhanden)'}`).join(', ')}. ${s.on ? `${num(s.files)} Dateien unter Beobachtung.` : ''}</p>` : ''}
      ${state.liveLog.map(l => `<div class="frow"><span>${fmtTime(l.at)}</span><span>${esc(l.name)}</span><span class="muted">${l.added ? l.added + ' neu' : ''}${l.updated ? l.updated + ' ergänzt' : ''}</span></div>`).join('')}
      <h4>Ordnerabgleich</h4>
      <div class="row wrap"><input id="vaultDir" class="field small" placeholder="~/Obsidian/Sediment" value="${esc(st.vaultDir || '')}"><button data-act="vault-start">${state.vaultTimer ? 'Neu schreiben' : 'Abgleich starten'}</button>${state.vaultTimer ? '<button data-act="vault-stop">Beenden</button>' : ''}<span id="vaultMsg" class="muted">${state.vaultTimer ? 'Abgleich läuft alle 5 Sekunden.' : ''}</span></div>
      <h4>Automatische Sicherung</h4>
      <label class="frow"><span>Täglich nach <code>~/.sediment/backups</code>, die letzten 14 bleiben</span><input type="checkbox" id="autoBackup" ${st.autoBackup === false ? '' : 'checked'}></label>
      <div class="row"><button data-act="backup-now">Jetzt sichern</button><span id="backupMsg" class="muted">${s && s.backups.length ? `${s.backups.length} Sicherungen, zuletzt ${esc(s.backups[0].name)}` : ''}</span></div>`;
    const ab = $('#autoBackup'); ab.addEventListener('change', () => S.setSetting('autoBackup', ab.checked));
  }
  S.hooks.afterRender.push(() => { if (A().ui.view === 'mehr') renderLive(); });
  S.liveState = state;
})();
