/* Speicher, Datenmodell, Versionen, Rückgängig. */
window.S = window.S || {};
(() => {
  'use strict';
  const DB_NAME = 'sediment', STORE = 'kv', KEY = 'record';

  const empty = () => ({
    version: 2,
    entries: [],          // Originale. entry.original wird nie verändert.
    derived: {},          // id -> { folder, tags, by } : alles, was die Maschine ableitet
    folders: [],          // { id, name, by, space }
    spaces: [],           // { id, name }
    rules: [],            // Ausschlussregeln { source, role }
    livingFiles: {},      // folderId -> { summary, sources, at, by }
    stamps: [],           // Fingerabdrücke { at, hash, count }
    settings: { theme: 'dark', palette: 'gold', threshold: 0.14, model: 'claude-opus-5-5', apiKey: '' },
  });

  let db = empty();
  const undoStack = [], redoStack = [];
  const listeners = new Set();

  function idb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function load() {
    try {
      const d = await idb();
      const val = await new Promise((res, rej) => {
        const t = d.transaction(STORE).objectStore(STORE).get(KEY);
        t.onsuccess = () => res(t.result); t.onerror = () => rej(t.error);
      });
      if (val && Array.isArray(val.entries)) db = { ...empty(), ...val, settings: { ...empty().settings, ...val.settings } };
    } catch (e) {
      // Fallback, falls IndexedDB fehlt (z. B. manche file://-Kontexte)
      try { const v = JSON.parse(localStorage.getItem('sediment.v2')); if (v) db = { ...empty(), ...v }; } catch (_) { /* leer */ }
    }
    // Daten aus Version 1 übernehmen
    try {
      const old = JSON.parse(localStorage.getItem('sediment.v1'));
      if (old && old.notes && !db.entries.length) {
        old.notes.forEach(n => db.entries.push(makeEntry({ text: n.text, created: n.created, source: 'notiz' })));
        localStorage.removeItem('sediment.v1');
      }
    } catch (_) { /* leer */ }
    return db;
  }
  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      try {
        const d = await idb();
        d.transaction(STORE, 'readwrite').objectStore(STORE).put(JSON.parse(JSON.stringify(db)), KEY);
      } catch (e) {
        try { localStorage.setItem('sediment.v2', JSON.stringify(db)); } catch (_) { console.warn('Speichern fehlgeschlagen', e); }
      }
    }, 250);
  }

  const uid = (p = 'e') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  function makeEntry({ text, created, source = 'notiz', messages, thread, title, file }) {
    return {
      id: uid(), created: created || Date.now(), source,
      title: title || null, thread: thread || null, file: file || null,
      original: text, messages: messages || null,
      versions: [], excluded: false,
    };
  }

  /** Jede Änderung läuft hierüber: Schnappschuss für Rückgängig, dann speichern. */
  function mutate(label, fn) {
    undoStack.push({ label, at: Date.now(), snap: JSON.stringify({ ...db, settings: undefined }) });
    if (undoStack.length > 40) undoStack.shift();
    redoStack.length = 0;
    const out = fn(db);
    save();
    emit();
    return out;
  }
  function undo() {
    const last = undoStack.pop();
    if (!last) return null;
    redoStack.push({ label: last.label, at: Date.now(), snap: JSON.stringify({ ...db, settings: undefined }) });
    const settings = db.settings;
    db = { ...JSON.parse(last.snap), settings };
    save(); emit();
    return last.label;
  }
  /** Macht das letzte Rückgängig wieder rückgängig. */
  function redo() {
    const nx = redoStack.pop();
    if (!nx) return null;
    undoStack.push({ label: nx.label, at: Date.now(), snap: JSON.stringify({ ...db, settings: undefined }) });
    db = { ...JSON.parse(nx.snap), settings: db.settings };
    save(); emit();
    return nx.label;
  }
  /** Liste der Änderungen, neueste zuerst, und Sprung zurück vor eine bestimmte. */
  const history = () => undoStack.map((u, i) => ({ i, label: u.label, at: u.at })).reverse();
  function undoTo(i) { let n = 0; while (undoStack.length > i) { undo(); n++; } return n; }
  const redoLabel = () => redoStack.length ? redoStack[redoStack.length - 1].label : null;
  function replaceAll(next) { db = { ...empty(), ...next, settings: { ...db.settings, ...(next.settings || {}) } }; save(); emit(); }
  function setSetting(k, v) { db.settings[k] = v; save(); }

  const current = (e) => e.versions.length ? e.versions[e.versions.length - 1].text : e.original;
  function addVersion(e, text, by, reason) {
    if (text === current(e)) return false;
    e.versions.push({ at: Date.now(), text, by, reason: reason || '' });
    return true;
  }
  const titleOf = (e) => {
    if (e.title) return e.title;
    const t = (current(e).split('\n').find(l => l.trim()) || 'Ohne Titel').replace(/^#+\s*/, '').trim();
    return t.length > 90 ? t.slice(0, 88) + '…' : t;
  };
  const ruleMatches = (r, source, role) => (!r.source || r.source === source) && (!r.role || r.role === role);

  function emit() { listeners.forEach(f => f()); }

  Object.defineProperty(S, 'db', { get: () => db });
  Object.assign(S, {
    load, save, mutate, undo, redo, history, undoTo, redoLabel, replaceAll, setSetting, uid, makeEntry, current, addVersion, titleOf, ruleMatches,
    undoLabel: () => undoStack.length ? undoStack[undoStack.length - 1].label : null,
    onChange: (f) => listeners.add(f),
    SOURCES: { notiz: 'Notiz', datei: 'Datei', chatgpt: 'ChatGPT', claude: 'Claude', 'claude-code': 'Claude Code', codex: 'Codex', gemini: 'Gemini', whatsapp: 'WhatsApp', telegram: 'Telegram', discord: 'Discord', slack: 'Slack', messenger: 'Messenger', ki: 'KI-Notiz' },
    HUMAN_SOURCES: ['whatsapp', 'telegram', 'discord', 'slack', 'messenger'],
  });
})();
