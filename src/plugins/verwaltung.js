// Plugin-Verwaltung: installierte Plugins in ~/.myzel/plugins/<name>/ mit plugin.json.
// Jedes Plugin läuft in einem eigenen Kindprozess (kind.mjs, node --permission) und bringt
// Werkzeuge mit (zusatzWerkzeuge), die der MCP-Server und die Weboberfläche anbieten.
import { fork } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, cpSync, mkdirSync, renameSync, realpathSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const KIND = join(dirname(fileURLToPath(import.meta.url)), 'kind.mjs');
export const AUFRUF_ZEITLIMIT_MS = 30_000;
const NAME = /^[a-z0-9][a-z0-9-]{0,40}$/;
const WERKZEUG = /^[a-z][a-z0-9_]{0,60}$/;

export function leseManifest(ordner) {
  const p = join(ordner, 'plugin.json');
  if (!existsSync(p)) throw new Error(`${ordner}: plugin.json fehlt`);
  const m = JSON.parse(readFileSync(p, 'utf8'));
  if (!NAME.test(m.name || '')) throw new Error('plugin.json: name fehlt oder ist ungültig (a-z, 0-9, -)');
  m.einstieg = m.einstieg || 'index.mjs';
  if (m.einstieg.includes('..') || m.einstieg.startsWith('/')) throw new Error('plugin.json: einstieg muss im Plugin-Ordner liegen');
  m.werkzeuge = (m.werkzeuge || []).map((w) => {
    if (!WERKZEUG.test(w.name || '')) throw new Error(`plugin.json: Werkzeugname ${w.name} ist ungültig`);
    return { art: 'lesen', eingabe: {}, ...w };
  });
  m.rechte = { schreiben: false, ...(m.rechte || {}) };
  return m;
}

export class PluginVerwaltung {
  constructor({ g, notizen = null, home, env = process.env }) {
    this.g = g;
    this.notizen = notizen;
    this.ordner = join(home, 'plugins');
    this.env = env;
    this.prozesse = new Map();
    this.zaehler = 0;
  }

  #zustand() { return this.g.einstellung('plugins', {}) || {}; }

  liste() {
    if (!existsSync(this.ordner)) return [];
    const z = this.#zustand();
    const out = [];
    for (const name of readdirSync(this.ordner)) {
      if (name.startsWith('.')) continue;
      try {
        const m = leseManifest(join(this.ordner, name));
        out.push({ ...m, ordner: join(this.ordner, name), aktiv: z[m.name]?.aktiv !== false, laeuft: this.prozesse.has(m.name) });
      } catch (e) { out.push({ name, fehler: e.message, aktiv: false }); }
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
  }

  installieren(quelle) {
    const m = leseManifest(resolve(quelle));
    const ziel = join(this.ordner, m.name);
    mkdirSync(this.ordner, { recursive: true, mode: 0o700 });
    if (existsSync(ziel)) this.#ablegen(m.name);
    cpSync(resolve(quelle), ziel, { recursive: true, filter: (p) => !p.includes('node_modules') });
    return this.liste().find((p) => p.name === m.name);
  }

  /** Entfernen verschiebt nach plugins/.entfernt/ (nichts still löschen). */
  entfernen(name) {
    this.beenden(name);
    if (!existsSync(join(this.ordner, name))) return false;
    this.#ablegen(name);
    const z = this.#zustand(); delete z[name]; this.g.einstellungSetzen('plugins', z);
    return true;
  }

  #ablegen(name) {
    const ablage = join(this.ordner, '.entfernt');
    mkdirSync(ablage, { recursive: true });
    renameSync(join(this.ordner, name), join(ablage, `${name}-${Date.now()}`));
  }

  aktivSetzen(name, aktiv) {
    const z = this.#zustand();
    z[name] = { ...(z[name] || {}), aktiv: !!aktiv };
    this.g.einstellungSetzen('plugins', z);
    if (!aktiv) this.beenden(name);
    return z[name];
  }

  #starten(p) {
    if (this.prozesse.has(p.name)) return this.prozesse.get(p.name).bereit;
    // Das Permission-Modell vergleicht aufgelöste Pfade: unter macOS zeigt z. B. /var auf /private/var.
    // Freigabe, Startskript und Plugin-Ordner deshalb alle als echten Pfad übergeben.
    const ordner = realpathSync(p.ordner);
    const kindPfad = realpathSync(KIND);
    const kind = fork(kindPfad, [ordner, p.einstieg], {
      execArgv: ['--permission', `--allow-fs-read=${ordner}`, `--allow-fs-read=${kindPfad}`, '--disable-warning=ExperimentalWarning'],
      env: { PATH: this.env.PATH || '', MYZEL_PLUGIN: p.name },
      stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
      cwd: ordner,
    });
    const eintrag = { kind, offen: new Map(), stderr: '' };
    kind.stderr.on('data', (d) => { eintrag.stderr = (eintrag.stderr + d).slice(-4000); });
    eintrag.bereit = new Promise((ok, fehler) => {
      const t = setTimeout(() => fehler(new Error(`Plugin ${p.name} startet nicht`)), 10_000);
      kind.once('message', (m) => {
        clearTimeout(t);
        if (m.art === 'bereit' && !m.fehler) ok(m.werkzeuge); else fehler(new Error(`Plugin ${p.name}: ${m.fehler || 'unerwartete Antwort'}`));
      });
    });
    kind.on('message', (m) => this.#nachricht(p, eintrag, m));
    kind.on('exit', () => {
      for (const { fehler, t } of eintrag.offen.values()) { clearTimeout(t); fehler(new Error(`Plugin ${p.name} wurde beendet${eintrag.stderr ? `: ${eintrag.stderr.trim().split('\n').at(-1)}` : ''}`)); }
      this.prozesse.delete(p.name);
    });
    this.prozesse.set(p.name, eintrag);
    eintrag.bereit.catch(() => this.beenden(p.name));
    return eintrag.bereit;
  }

  async #nachricht(p, eintrag, m) {
    if (m.art === 'ergebnis') {
      const w = eintrag.offen.get(m.id);
      if (!w) return;
      eintrag.offen.delete(m.id); clearTimeout(w.t);
      if (m.fehler) w.fehler(new Error(m.fehler)); else w.ok(m.ergebnis);
    } else if (m.art === 'anfrage') {
      let ergebnis = null, fehler = null;
      try { ergebnis = await this.#anfrage(p, m.methode, m.params || {}); } catch (e) { fehler = e.message; }
      if (eintrag.kind.connected) eintrag.kind.send({ art: 'antwort', id: m.id, ergebnis, fehler });
    }
  }

  /** Was ein Plugin von Myzel lesen darf; private Inhalte nie, Schreiben nur mit rechte.schreiben. */
  async #anfrage(p, methode, a) {
    switch (methode) {
      case 'suchen': return this.g.suchen(String(a.frage || ''), { limit: Math.min(Number(a.limit) || 10, 50), maxVertraulich: 'intern' }).map(({ id, titel, art, snippet }) => ({ id, titel, art, snippet }));
      case 'holen': { const e = this.g.holen(a.id); return e && e.vertraulich !== 'privat' ? e : null; }
      case 'notizLesen': {
        if (!this.notizen) return null;
        const n = this.notizen.lesen(a.ref);
        return n && this.g.holen(n.id)?.vertraulich !== 'privat' ? { id: n.id, titel: n.titel, pfad: n.pfad, text: n.text } : null;
      }
      case 'notizen': return this.notizen ? this.notizen.liste(a).filter((n) => n.vertraulich !== 'privat').map(({ id, titel, pfad }) => ({ id, titel, pfad })) : [];
      case 'speichern':
        if (!p.rechte.schreiben) throw new Error(`Plugin ${p.name} darf nicht schreiben`);
        return this.g.speichern({ ...a, vertraulich: a.vertraulich === 'privat' ? 'intern' : a.vertraulich, quelle: `plugin:${p.name}`, herkunft: 'automatisch' });
      default: throw new Error(`Unbekannte Anfrage ${methode}`);
    }
  }

  async aufrufen(name, werkzeug, args = {}, { zeitlimit = AUFRUF_ZEITLIMIT_MS } = {}) {
    const p = this.liste().find((x) => x.name === name);
    if (!p) throw new Error(`Plugin ${name} ist nicht installiert`);
    if (!p.aktiv) throw new Error(`Plugin ${name} ist ausgeschaltet`);
    if (!p.werkzeuge.some((w) => w.name === werkzeug)) throw new Error(`Plugin ${name} hat kein Werkzeug ${werkzeug}`);
    await this.#starten(p);
    const e = this.prozesse.get(name);
    const id = `r${++this.zaehler}`;
    return new Promise((ok, fehler) => {
      const t = setTimeout(() => { e.offen.delete(id); fehler(new Error(`Plugin ${name}: Zeitlimit überschritten`)); this.beenden(name); }, zeitlimit);
      e.offen.set(id, { ok, fehler, t });
      e.kind.send({ art: 'aufruf', id, werkzeug, args });
    });
  }

  /** Werkzeugbeschreibungen für den MCP-Server: Name plugin_<plugin>_<werkzeug>. */
  zusatzWerkzeuge() {
    const out = [];
    for (const p of this.liste()) {
      if (!p.aktiv || p.fehler) continue;
      for (const w of p.werkzeuge) {
        out.push({
          name: `plugin_${p.name.replace(/-/g, '_')}_${w.name}`, titel: w.titel || w.name, beschreibung: w.beschreibung || '',
          art: w.art, eingabe: w.eingabe, plugin: p.name,
          ausfuehren: (args) => this.aufrufen(p.name, w.name, args),
        });
      }
    }
    return out;
  }

  beenden(name) {
    const namen = name ? [name] : [...this.prozesse.keys()];
    for (const n of namen) { const e = this.prozesse.get(n); if (e) { try { e.kind.kill(); } catch { /* schon weg */ } this.prozesse.delete(n); } }
  }
}
