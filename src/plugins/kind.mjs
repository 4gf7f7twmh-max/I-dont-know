// Kindprozess für ein Plugin. Läuft mit node --permission (Lesen nur im Plugin-Ordner, kein Schreiben,
// keine Kindprozesse). --permission sperrt keine Netzverbindungen; die Sperre der Netzmodule hier ist nur eine Hilfe.
import { registerHooks } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const GESPERRT = new Set(['net', 'http', 'https', 'http2', 'tls', 'dgram', 'dns', 'child_process', 'worker_threads', 'cluster', 'inspector']);
registerHooks({
  resolve(spec, ctx, weiter) {
    const name = spec.replace(/^node:/, '').split('/')[0];
    if (GESPERRT.has(name)) throw new Error(`Plugins dürfen „${spec}“ nicht laden`);
    return weiter(spec, ctx);
  },
});
for (const k of ['fetch', 'WebSocket', 'EventSource']) {
  if (k in globalThis) Object.defineProperty(globalThis, k, { value: () => { throw new Error(`Plugins dürfen ${k} nicht benutzen`); }, configurable: false });
}

const [ordner, einstieg = 'index.mjs'] = process.argv.slice(2);
let offen = 0;
const warten = new Map();
const api = {
  anfrage(methode, params = {}) {
    const id = `a${++offen}`;
    process.send({ art: 'anfrage', id, methode, params });
    return new Promise((ok, fehler) => warten.set(id, { ok, fehler }));
  },
};
api.suchen = (frage, opts) => api.anfrage('suchen', { frage, ...opts });
api.holen = (id) => api.anfrage('holen', { id });
api.notizLesen = (ref) => api.anfrage('notizLesen', { ref });
api.notizen = (opts) => api.anfrage('notizen', opts);
api.speichern = (eintrag) => api.anfrage('speichern', eintrag);

let modul;
try { modul = await import(pathToFileURL(join(ordner, einstieg)).href); }
catch (e) { process.send({ art: 'bereit', fehler: e.message }); process.exit(1); }
process.send({ art: 'bereit', werkzeuge: Object.keys(modul.werkzeuge || {}) });

process.on('message', async (m) => {
  if (m.art === 'antwort') {
    const w = warten.get(m.id);
    if (!w) return;
    warten.delete(m.id);
    if (m.fehler) w.fehler(new Error(m.fehler)); else w.ok(m.ergebnis);
    return;
  }
  if (m.art === 'aufruf') {
    try {
      const f = modul.werkzeuge?.[m.werkzeug];
      if (typeof f !== 'function') throw new Error(`Werkzeug ${m.werkzeug} gibt es in diesem Plugin nicht`);
      const ergebnis = await f(m.args || {}, api);
      process.send({ art: 'ergebnis', id: m.id, ergebnis: ergebnis ?? null });
    } catch (e) { process.send({ art: 'ergebnis', id: m.id, fehler: e.message }); }
  }
});
process.on('disconnect', () => process.exit(0));
