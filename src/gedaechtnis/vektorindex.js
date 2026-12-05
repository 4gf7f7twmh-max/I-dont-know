// sqlite-vec: ein vec0-Index je Modell (Kosinus), Abgleich vor jeder Suche, Rückfall auf JS-Kosinus.
// Keine Trigger von vektoren auf den Index: ein Prozess ohne Erweiterung bekäme sonst „no such module: vec0“.

const META = `CREATE TABLE IF NOT EXISTS vektor_indizes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  modell TEXT UNIQUE,
  tabelle TEXT UNIQUE,
  dimension INTEGER,
  metrik TEXT,
  anzahl INTEGER DEFAULT 0,
  letzter_stand TEXT,
  aufgebaut_am TEXT
)`;

const blob = (f32) => new Uint8Array(f32.buffer, f32.byteOffset, f32.byteLength);

export class VektorIndex {
  constructor(gedaechtnis) {
    this.g = gedaechtnis;
    this.aktiv = !!gedaechtnis.sqliteVecGeladen;
    gedaechtnis.db.exec(META);
  }

  #meta(modell) { return this.g.db.prepare('SELECT * FROM vektor_indizes WHERE modell = ?').get(modell); }

  #anlegen(modell, dimension) {
    let m = this.#meta(modell);
    if (m && m.dimension !== dimension) { this.entfernen(modell); m = null; }
    if (!m) {
      this.g.db.prepare('INSERT INTO vektor_indizes (modell, dimension, metrik, anzahl) VALUES (?, ?, ?, 0)').run(modell, dimension, 'cosine');
      m = this.#meta(modell);
      const tabelle = `vektor_index_${m.id}`;
      this.g.db.prepare('UPDATE vektor_indizes SET tabelle = ? WHERE id = ?').run(tabelle, m.id);
      this.g.db.exec(`CREATE VIRTUAL TABLE IF NOT EXISTS ${tabelle} USING vec0(eintrag_id text primary key, embedding float[${dimension}] distance_metric=cosine)`);
      m = this.#meta(modell);
    }
    return m;
  }

  /** Bringt den Index eines Modells auf den Stand der Tabelle vektoren. */
  abgleichen(modell) {
    if (!this.aktiv) return null;
    const info = this.g.db.prepare('SELECT count(*) n, max(stand) s, max(dimension) d FROM vektoren WHERE modell = ?').get(modell);
    if (!info.n) return null;
    let m = this.#meta(modell);
    if (m && m.anzahl === info.n && m.letzter_stand === info.s && m.dimension === info.d) return m;
    return this.g.transaktion(() => {
      m = this.#anlegen(modell, info.d);
      const t = m.tabelle;
      // Verwaiste entfernen
      this.g.db.prepare(`DELETE FROM ${t} WHERE eintrag_id NOT IN (SELECT eintrag_id FROM vektoren WHERE modell = ?)`).run(modell);
      const neu = m.letzter_stand
        ? this.g.db.prepare('SELECT eintrag_id, vektor, dimension FROM vektoren WHERE modell = ? AND stand >= ?').all(modell, m.letzter_stand)
        : this.g.db.prepare('SELECT eintrag_id, vektor, dimension FROM vektoren WHERE modell = ?').all(modell);
      const del = this.g.db.prepare(`DELETE FROM ${t} WHERE eintrag_id = ?`);
      const ins = this.g.db.prepare(`INSERT INTO ${t} (eintrag_id, embedding) VALUES (?, ?)`);
      for (const r of neu) {
        if (r.dimension !== m.dimension) continue;
        del.run(r.eintrag_id);
        ins.run(r.eintrag_id, r.vektor);
      }
      const anzahl = this.g.db.prepare(`SELECT count(*) n FROM ${t}`).get().n;
      if (anzahl !== info.n) {
        // Zählung passt nicht (z. B. Stand gleich, aber ersetzt): ganz neu aufbauen
        this.g.db.exec(`DELETE FROM ${t}`);
        for (const r of this.g.db.prepare('SELECT eintrag_id, vektor, dimension FROM vektoren WHERE modell = ?').all(modell)) {
          if (r.dimension === m.dimension) ins.run(r.eintrag_id, r.vektor);
        }
      }
      this.g.db.prepare('UPDATE vektor_indizes SET anzahl = ?, letzter_stand = ?, aufgebaut_am = ? WHERE id = ?')
        .run(info.n, info.s, new Date().toISOString(), m.id);
      return this.#meta(modell);
    });
  }

  /** k nächste Nachbarn; null, wenn kein Index verfügbar ist. */
  suchen(modell, vektor, k = 50) {
    if (!this.aktiv) return null;
    const m = this.abgleichen(modell);
    if (!m || m.dimension !== vektor.length) return null;
    return this.g.db.prepare(`SELECT eintrag_id, distance FROM ${m.tabelle} WHERE embedding MATCH ? AND k = ? ORDER BY distance`)
      .all(blob(vektor instanceof Float32Array ? vektor : Float32Array.from(vektor)), k)
      .map((r) => ({ id: r.eintrag_id, aehnlichkeit: 1 - r.distance }));
  }

  entfernen(modell) {
    const m = this.#meta(modell);
    if (!m) return;
    if (this.aktiv && m.tabelle) this.g.db.exec(`DROP TABLE IF EXISTS ${m.tabelle}`);
    this.g.db.prepare('DELETE FROM vektor_indizes WHERE id = ?').run(m.id);
  }

  status() {
    return { aktiv: this.aktiv, fehler: this.g.sqliteVecFehler, indizes: this.g.db.prepare('SELECT modell, dimension, anzahl, aufgebaut_am FROM vektor_indizes').all().map((r) => ({ ...r })) };
  }
}
