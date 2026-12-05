// Vektoren: LokalerEinbetter (Trigramm 512), OllamaEinbetter mit Rezepten, RRF, VektorSuche.
import { createHash } from 'node:crypto';
import { VektorIndex } from './vektorindex.js';
import { OllamaClient } from '../ki/ollama.js';
import { vertraulichErlaubt, jetzt } from './store.js';
import { netzHybrid } from './hybridsuche.js';
import { relevanzVon, abrufMerken } from './gewichtung.js';
import { eintragGiltAm } from './zeit.js';

export const LOKAL_MODELL = 'myzel-trigramm-512';
export const LOKAL_DIMENSION = 512;
export const STAPEL = 32;
export const MAX_JE_LAUF = 5000;
export const PHRASE_GEWICHT = 1;
export const PHRASE_HOECHSTENS = 3;
export const MAX_TEXT = 8000;
/** Trigramm-Rauschen liegt um ±0,05; darunter ist ein Vektortreffer keiner. */
export const MIN_AEHNLICHKEIT_LOKAL = 0.08;

export const textHash = (t) => createHash('sha256').update(String(t)).digest('hex').slice(0, 32);

function normieren(v) {
  let s = 0;
  for (let i = 0; i < v.length; i++) s += v[i] * v[i];
  s = Math.sqrt(s);
  if (s > 0) for (let i = 0; i < v.length; i++) v[i] /= s;
  return v;
}

export function kosinus(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let s = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { s += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return na && nb ? s / Math.sqrt(na * nb) : 0;
}

export function vektorAusBlob(b) {
  const u = b instanceof Uint8Array ? b : new Uint8Array(b);
  return new Float32Array(u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength));
}
export const vektorAlsBlob = (v) => {
  const f = v instanceof Float32Array ? v : Float32Array.from(v);
  return new Uint8Array(f.buffer, f.byteOffset, f.byteLength);
};

export function trigrammWoerter(text) {
  return String(text || '').toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '')
    .split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2);
}

/** Trigramm-Vektor: findet Wortformen und Tippvarianten, keine Synonyme. */
export function trigrammVektor(text, dimension = LOKAL_DIMENSION) {
  const v = new Float32Array(dimension);
  const add = (stueck, gewicht) => {
    const h = createHash('md5').update(stueck).digest();
    const idx = h.readUInt32LE(0) % dimension;
    v[idx] += (h[4] & 1 ? -1 : 1) * gewicht;
  };
  for (const w of trigrammWoerter(text)) {
    const p = ` ${w} `;
    for (let i = 0; i + 3 <= p.length; i++) add(p.slice(i, i + 3), 1);
    add(`w:${w}`, 2);
  }
  return normieren(v);
}

export class LokalerEinbetter {
  constructor() { this.modell = LOKAL_MODELL; this.dimension = LOKAL_DIMENSION; this.lokal = true; }
  einleitung() { return ''; }
  async einbetten(texte) { return texte.map((t) => trigrammVektor(t, this.dimension)); }
  async einbettenFrage(text) { return trigrammVektor(text, this.dimension); }
  async verfuegbar() { return true; }
}

export const EINBETTUNGS_REZEPTE = {
  'qwen3-embedding': { frage: 'Instruct: Given a web search query, retrieve relevant passages that answer the query\nQuery: ', dokument: '' },
  'nomic-embed-text': { frage: 'search_query: ', dokument: 'search_document: ' },
  'mxbai-embed-large': { frage: 'Represent this sentence for searching relevant passages: ', dokument: '' },
  embeddinggemma: { frage: 'task: search result | query: ', dokument: 'title: none | text: ' },
};

export function rezeptFuer(modell) {
  const name = String(modell).toLowerCase();
  for (const [k, r] of Object.entries(EINBETTUNGS_REZEPTE)) if (name.startsWith(k)) return r;
  return { frage: '', dokument: '' };
}

export class OllamaEinbetter {
  constructor({ modell = 'qwen3-embedding:0.6b', client, url } = {}) {
    this.ollamaModell = modell;
    this.modell = `ollama:${modell}`;
    this.client = client || new OllamaClient({ url });
    this.rezept = rezeptFuer(modell);
    this.dimension = null;
    this.lokal = false;
  }
  einleitung() { return this.rezept.dokument; }
  async verfuegbar() { return this.client.verfuegbar(); }
  async einbetten(texte) {
    const r = await this.client.einbetten(this.ollamaModell, texte.map((t) => this.rezept.dokument + t));
    const v = r.map((x) => normieren(Float32Array.from(x)));
    if (v[0]) this.dimension = v[0].length;
    return v;
  }
  async einbettenFrage(text) {
    const [x] = await this.client.einbetten(this.ollamaModell, [this.rezept.frage + text]);
    const v = normieren(Float32Array.from(x));
    this.dimension = v.length;
    return v;
  }
}

/** Reciprocal Rank Fusion, k = 60. */
export function rrf(listen, k = 60) {
  const punkte = new Map(), treffer = new Map(), eintraege = new Map();
  for (const { name, eintraege: liste, gewicht = 1 } of listen) {
    (liste || []).forEach((e, i) => {
      punkte.set(e.id, (punkte.get(e.id) || 0) + gewicht / (k + i));
      if (!treffer.has(e.id)) treffer.set(e.id, new Set());
      treffer.get(e.id).add(name);
      if (!eintraege.has(e.id)) eintraege.set(e.id, e);
    });
  }
  return [...punkte.entries()].sort((a, b) => b[1] - a[1])
    .map(([id, p]) => ({ ...eintraege.get(id), punkte: p, treffer: [...treffer.get(id)] }));
}

export function dokumentText(e) {
  const tags = Array.isArray(e.tags) && e.tags.length ? `\n${e.tags.join(' ')}` : '';
  return `${e.titel}${tags}\n${e.inhalt || ''}`.slice(0, MAX_TEXT);
}

/** Einbetter nach Konfiguration; ist Ollama nicht erreichbar, läuft der Trigramm-Ersatz. */
export async function erstelleEinbetter(konfig = {}, { client } = {}) {
  if (konfig.einbetter !== 'ollama') return { einbetter: new LokalerEinbetter(), ersatzFuer: null };
  const ollama = new OllamaEinbetter({
    modell: konfig.einbettungsModell || 'qwen3-embedding:0.6b',
    client: client || new OllamaClient({ url: konfig.ollamaUrl, kontext: konfig.ki?.kontext, keepAlive: konfig.ki?.keepAlive }),
  });
  if (await ollama.verfuegbar()) return { einbetter: ollama, ersatzFuer: null };
  return { einbetter: new LokalerEinbetter(), ersatzFuer: ollama };
}

export class VektorSuche {
  constructor(gedaechtnis, einbetter = new LokalerEinbetter(), { ersatzFuer = null, netzmodell = null, konfig = {} } = {}) {
    this.g = gedaechtnis;
    this.einbetter = einbetter;
    this.ersatzFuer = ersatzFuer;
    this.netzmodell = netzmodell;
    this.konfig = konfig;
    this.index = new VektorIndex(gedaechtnis);
    this.letzterFehler = null;
    this.laeuft = null;
    this.#hashSpalteSichern();
  }

  #hashSpalteSichern() {
    const sp = this.g.db.prepare('PRAGMA table_info(vektoren)').all().map((s) => s.name);
    if (!sp.includes('text_hash')) {
      try { this.g.db.exec('ALTER TABLE vektoren ADD COLUMN text_hash TEXT'); }
      catch (e) { if (!/duplicate column/i.test(e.message)) throw e; }
    }
  }

  get modell() { return this.einbetter.modell; }

  /** Bettet neue und geänderte Einträge ein. Private nie. Einbetter wird am Anfang festgehalten. */
  async aktualisieren({ stapel = STAPEL, max = MAX_JE_LAUF } = {}) {
    if (this.laeuft) return this.laeuft;
    const einbetter = this.einbetter;
    const modell = einbetter.modell;
    this.laeuft = (async () => {
      const vorhanden = new Map(this.g.db.prepare('SELECT eintrag_id, text_hash FROM vektoren WHERE modell = ?').all(modell).map((r) => [r.eintrag_id, r.text_hash]));
      const einleitung = einbetter.einleitung();
      const offen = [];
      for (const r of this.g.db.prepare("SELECT id, titel, inhalt, tags FROM eintraege WHERE vertraulich != 'privat' ORDER BY geaendert_am DESC").iterate()) {
        const e = { id: r.id, titel: r.titel, inhalt: r.inhalt, tags: JSON.parse(r.tags || '[]') };
        const text = dokumentText(e);
        const hash = textHash(einleitung + text);
        if (vorhanden.get(r.id) === hash) continue;
        offen.push({ id: r.id, text, hash });
        if (offen.length >= max) break;
      }
      // Private, die noch Vektoren haben (z. B. nachträglich privat gesetzt), entfernen
      this.g.db.prepare(`DELETE FROM vektoren WHERE eintrag_id IN (SELECT id FROM eintraege WHERE vertraulich = 'privat')`).run();
      let neu = 0;
      const schreib = this.g.db.prepare(`INSERT INTO vektoren (eintrag_id, modell, dimension, vektor, stand, text_hash) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT (eintrag_id, modell) DO UPDATE SET dimension = excluded.dimension, vektor = excluded.vektor, stand = excluded.stand, text_hash = excluded.text_hash`);
      for (let i = 0; i < offen.length; i += stapel) {
        const teil = offen.slice(i, i + stapel);
        const vektoren = await einbetter.einbetten(teil.map((t) => t.text));
        this.g.transaktion(() => {
          teil.forEach((t, j) => {
            if (!this.g.holenRoh(t.id)) return; // inzwischen gelöscht
            schreib.run(t.id, modell, vektoren[j].length, vektorAlsBlob(vektoren[j]), jetzt(), t.hash);
            neu++;
          });
        });
      }
      return { modell, neu, offen: offen.length };
    })();
    try { return await this.laeuft; } finally { this.laeuft = null; }
  }

  async imHintergrund() {
    try { this.letzterFehler = null; return await this.aktualisieren(); }
    catch (e) { this.letzterFehler = e.message; return { fehler: e.message }; }
  }

  /** Schaltet auf Ollama um, sobald es erreichbar ist (60-s-Takt der App). */
  async nachverbinden() {
    if (!this.ersatzFuer) return false;
    if (!(await this.ersatzFuer.verfuegbar())) return false;
    this.einbetter = this.ersatzFuer;
    this.ersatzFuer = null;
    return true;
  }

  #vektorVon(id, modell = this.modell) {
    const r = this.g.db.prepare('SELECT vektor FROM vektoren WHERE eintrag_id = ? AND modell = ?').get(id, modell);
    return r ? vektorAusBlob(r.vektor) : null;
  }

  #nachbarn(vektor, { limit = 10, projekt, art, maxVertraulich = 'intern', ohne = [] } = {}) {
    const erlaubt = new Set(vertraulichErlaubt(maxVertraulich));
    const arten = art ? new Set([].concat(art)) : null;
    const ohneSet = new Set(ohne);
    const passt = (e) => e && erlaubt.has(e.vertraulich) && (!projekt || e.projekt === projekt) && (!arten || arten.has(e.art)) && !ohneSet.has(e.id);
    let kandidaten = this.index.suchen(this.modell, vektor, Math.max(limit * 10, 100));
    if (kandidaten) {
      const out = [];
      for (const k of kandidaten) {
        const e = this.g.holen(k.id);
        if (passt(e)) out.push({ ...e, aehnlichkeit: k.aehnlichkeit });
        if (out.length >= limit) break;
      }
      if (out.length >= limit || kandidaten.length < Math.max(limit * 10, 100)) return out;
    }
    // Rückfall: Kosinus in JavaScript
    kandidaten = [];
    for (const r of this.g.db.prepare('SELECT eintrag_id, vektor FROM vektoren WHERE modell = ?').iterate(this.modell)) {
      kandidaten.push({ id: r.eintrag_id, aehnlichkeit: kosinus(vektor, vektorAusBlob(r.vektor)) });
    }
    kandidaten.sort((a, b) => b.aehnlichkeit - a.aehnlichkeit);
    const out = [];
    for (const k of kandidaten) {
      const e = this.g.holen(k.id);
      if (passt(e)) out.push({ ...e, aehnlichkeit: k.aehnlichkeit });
      if (out.length >= limit) break;
    }
    return out;
  }

  async vektorSuche(frage, opts = {}) {
    const v = await this.einbetter.einbettenFrage(frage);
    return this.#nachbarn(v, opts);
  }

  /** RRF(volltext, phrase ≤ 3, vektor [+ Zusatzlisten]). Vektorfehler fallen auf Volltext zurück. */
  async hybrid(frage, { limit = 10, zusatz = [], ...opts } = {}) {
    const listen = await this.hybridListen(frage, { limit, ...opts });
    listen.push(...zusatz);
    return rrf(listen).slice(0, limit);
  }

  /** Die Einzellisten der Hybridsuche (für netzHybrid). */
  async hybridListen(frage, { limit = 10, ...opts } = {}) {
    const volltext = this.g.suchen(frage, { limit: limit * 2, ...opts });
    const listen = [{ name: 'volltext', eintraege: volltext }];
    const phrase = this.g.suchenPhrase(frage, { limit: PHRASE_HOECHSTENS + 1, ...opts });
    if (phrase.length && phrase.length <= PHRASE_HOECHSTENS) listen.push({ name: 'phrase', eintraege: phrase, gewicht: PHRASE_GEWICHT });
    try {
      const boden = this.einbetter.lokal ? MIN_AEHNLICHKEIT_LOKAL : 0;
      const vektor = (await this.vektorSuche(frage, { limit: limit * 2, ...opts })).filter((e) => e.aehnlichkeit > boden);
      listen.push({ name: 'vektor', eintraege: vektor });
      this.letzterFehler = null;
    } catch (e) { this.letzterFehler = e.message; }
    return listen;
  }

  async netzHybrid(frage, opts = {}) { return netzHybrid(this, frage, opts); }

  async aehnlicheZu(id, { limit = 5, ...opts } = {}) {
    const v = this.#vektorVon(id);
    if (!v) return [];
    return this.#nachbarn(v, { limit, ...opts, ohne: [id, ...(opts.ohne || [])] });
  }

  /**
   * Vorwissen: dauerhaft → kontext → fakt (je ≤ ein Viertel) → Rest aus netzHybrid.
   * Ohne interne Myzel-Aufgaben, Ungültiges und Verdichtetes.
   */
  async kontextFuer(aufgabe, { limit = 8, projekt, erlaubtPrivat = false, stichtag = new Date(), ohne = [] } = {}) {
    const maxVertraulich = erlaubtPrivat ? 'privat' : 'intern';
    const viertel = Math.ceil(limit / 4);
    const gewaehlt = new Map();
    const ohneSet = new Set(ohne);
    const geeignet = (e) => e && !ohneSet.has(e.id) && !gewaehlt.has(e.id)
      && !(e.art === 'aufgabe' && e.quelle === 'myzel')
      && !e.metadaten?.verdichtet_in
      && eintragGiltAm(e, stichtag)
      && (!projekt || e.projekt === projekt || e.metadaten?.relevanz === 'dauerhaft');
    const nimm = (liste, max) => {
      let n = 0;
      for (const e of liste) { if (n >= max || gewaehlt.size >= limit) break; if (geeignet(e)) { gewaehlt.set(e.id, { ...e, grund: e.grund || 'vorwissen' }); n++; } }
    };
    const erlaubt = vertraulichErlaubt(maxVertraulich);
    const platz = erlaubt.map(() => '?').join(',');
    const dauerhaft = this.g.db.prepare(`SELECT * FROM eintraege WHERE json_extract(metadaten, '$.relevanz') = 'dauerhaft' AND vertraulich IN (${platz}) ORDER BY geaendert_am DESC LIMIT 50`)
      .all(...erlaubt).map((r) => ({ ...this.g.zeile(r), grund: 'dauerhaft' }));
    nimm(dauerhaft, viertel);
    for (const art of ['kontext', 'fakt']) {
      const liste = this.g.db.prepare(`SELECT * FROM eintraege WHERE art = ? AND vertraulich IN (${platz}) ${projekt ? 'AND projekt = ?' : ''} ORDER BY geaendert_am DESC LIMIT 200`)
        .all(art, ...erlaubt, ...(projekt ? [projekt] : [])).map((r) => this.g.zeile(r))
        .map((e) => ({ ...e, relevanz: relevanzVon(this.g, e), grund: art }))
        .sort((a, b) => b.relevanz - a.relevanz);
      nimm(liste, viertel);
    }
    const rest = await netzHybrid(this, aufgabe, { limit: limit * 2, projekt, maxVertraulich, stichtag });
    nimm(rest.map((e) => ({ ...e, grund: e.treffer?.includes('netz') && e.treffer.length === 1 ? 'netz' : 'suche' })), limit);
    const out = [...gewaehlt.values()].slice(0, limit);
    abrufMerken(this.g, out.map((e) => e.id));
    return out;
  }

  status() {
    const z = (sql, ...a) => this.g.db.prepare(sql).get(...a).n;
    return {
      modell: this.modell,
      lokal: !!this.einbetter.lokal,
      ersatzFuer: this.ersatzFuer?.modell || null,
      vektoren: z('SELECT count(*) n FROM vektoren WHERE modell = ?', this.modell),
      eintraege: z("SELECT count(*) n FROM eintraege WHERE vertraulich != 'privat'"),
      modelle: this.g.db.prepare('SELECT modell, count(*) n, max(dimension) dimension FROM vektoren GROUP BY modell').all().map((r) => ({ ...r })),
      index: this.index.status(),
      fehler: this.letzterFehler,
    };
  }

  modellEntfernen(modell) {
    this.index.entfernen(modell);
    return this.g.db.prepare('DELETE FROM vektoren WHERE modell = ?').run(modell).changes;
  }
}
