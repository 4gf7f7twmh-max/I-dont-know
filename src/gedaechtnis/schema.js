// Schema des gemeinsamen Gedächtnisses.
// Migrationen nur hinten anhängen, nie ändern. Index i hebt auf Version i+1.

export const ARTEN = ['kontext', 'ergebnis', 'recherche', 'aufgabe', 'fakt', 'notiz'];
export const BEZIEHUNGEN = ['beantwortet', 'basiert_auf', 'gehoert_zu', 'widerspricht', 'ersetzt', 'verwandt',
  'verlinkt', 'eingebettet', 'thematisch', 'semantisch', 'projekt', 'zeitlich'];
export const HERKUNFT = ['mensch', 'myzel', 'ki', 'automatisch', 'import', 'datei'];
export const VERKNUEPFUNG_STATUS = ['aktiv', 'vorschlag', 'abgelehnt'];
export const AUS_TEXT = 'aus-text';            // grund für Verknüpfungen, die aus Links im Text abgeleitet sind
export const VERTRAULICHKEIT = ['oeffentlich', 'intern', 'privat'];
export const STATUS = ['offen', 'laeuft', 'erledigt', 'fehlgeschlagen'];

export const MIGRATIONEN = [
  // Version 1: Grundschema
  `
CREATE TABLE eintraege (
  id            TEXT PRIMARY KEY,
  art           TEXT NOT NULL CHECK (art IN ('kontext','ergebnis','recherche','aufgabe','fakt','notiz')),
  titel         TEXT NOT NULL,
  inhalt        TEXT NOT NULL DEFAULT '',
  projekt       TEXT NOT NULL DEFAULT 'allgemein',
  tags          TEXT NOT NULL DEFAULT '[]',
  quelle        TEXT NOT NULL DEFAULT 'mensch',
  vertraulich   TEXT NOT NULL DEFAULT 'intern' CHECK (vertraulich IN ('oeffentlich','intern','privat')),
  status        TEXT CHECK (status IS NULL OR status IN ('offen','laeuft','erledigt','fehlgeschlagen')),
  metadaten     TEXT NOT NULL DEFAULT '{}',
  erstellt_am   TEXT NOT NULL,
  geaendert_am  TEXT NOT NULL
);
CREATE INDEX idx_eintraege_projekt ON eintraege (projekt, erstellt_am);
CREATE INDEX idx_eintraege_art ON eintraege (art, erstellt_am);

CREATE TABLE verknuepfungen (
  von_id       TEXT NOT NULL REFERENCES eintraege(id) ON DELETE CASCADE,
  zu_id        TEXT NOT NULL REFERENCES eintraege(id) ON DELETE CASCADE,
  beziehung    TEXT NOT NULL CHECK (beziehung IN ('beantwortet','basiert_auf','gehoert_zu','widerspricht','ersetzt','verwandt')),
  erstellt_am  TEXT NOT NULL,
  PRIMARY KEY (von_id, zu_id, beziehung)
);
CREATE INDEX idx_verkn_zu ON verknuepfungen (zu_id);

CREATE VIRTUAL TABLE eintraege_fts USING fts5(
  titel, inhalt, tags,
  content='eintraege', content_rowid='rowid',
  tokenize='unicode61 remove_diacritics 2'
);
CREATE TRIGGER eintraege_ai AFTER INSERT ON eintraege BEGIN
  INSERT INTO eintraege_fts(rowid, titel, inhalt, tags) VALUES (new.rowid, new.titel, new.inhalt, new.tags);
END;
CREATE TRIGGER eintraege_ad AFTER DELETE ON eintraege BEGIN
  INSERT INTO eintraege_fts(eintraege_fts, rowid, titel, inhalt, tags) VALUES ('delete', old.rowid, old.titel, old.inhalt, old.tags);
END;
CREATE TRIGGER eintraege_au AFTER UPDATE ON eintraege BEGIN
  INSERT INTO eintraege_fts(eintraege_fts, rowid, titel, inhalt, tags) VALUES ('delete', old.rowid, old.titel, old.inhalt, old.tags);
  INSERT INTO eintraege_fts(rowid, titel, inhalt, tags) VALUES (new.rowid, new.titel, new.inhalt, new.tags);
END;

CREATE TABLE agent_nutzung (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  agent        TEXT NOT NULL,
  aufgabe_id   TEXT,
  erfolg       INTEGER NOT NULL,
  dauer_ms     INTEGER NOT NULL DEFAULT 0,
  fehler       TEXT,
  zeitpunkt    TEXT NOT NULL
);
CREATE INDEX idx_nutzung_agent ON agent_nutzung (agent, zeitpunkt);
`,
  // Version 2: Vektorsuche, Sperren nach Limits, schnelle Import-Prüfung
  `
CREATE TABLE vektoren (
  eintrag_id   TEXT NOT NULL REFERENCES eintraege(id) ON DELETE CASCADE,
  modell       TEXT NOT NULL,
  dimension    INTEGER NOT NULL,
  vektor       BLOB NOT NULL,
  stand        TEXT NOT NULL,
  PRIMARY KEY (eintrag_id, modell)
);
CREATE TABLE agent_sperren (
  agent        TEXT PRIMARY KEY,
  bis          TEXT NOT NULL,
  grund        TEXT,
  gesetzt_am   TEXT NOT NULL
);
CREATE INDEX idx_eintraege_import ON eintraege (json_extract(metadaten, '$.import_id'));
`,
  // Version 3: Wissensnetz (Notizen, Links, Versionen, Änderungsprotokoll, Geräte, Sync)
  `
CREATE TABLE verknuepfungen_neu (
  von_id       TEXT NOT NULL REFERENCES eintraege(id) ON DELETE CASCADE,
  zu_id        TEXT NOT NULL REFERENCES eintraege(id) ON DELETE CASCADE,
  beziehung    TEXT NOT NULL CHECK (beziehung IN ('beantwortet','basiert_auf','gehoert_zu','widerspricht','ersetzt','verwandt',
                                                  'verlinkt','eingebettet','thematisch','semantisch','projekt','zeitlich')),
  erstellt_am  TEXT NOT NULL,
  herkunft     TEXT NOT NULL DEFAULT 'myzel' CHECK (herkunft IN ('mensch','myzel','ki','automatisch','import','datei')),
  status       TEXT NOT NULL DEFAULT 'aktiv' CHECK (status IN ('aktiv','vorschlag','abgelehnt')),
  grund        TEXT,
  staerke      REAL,
  PRIMARY KEY (von_id, zu_id, beziehung)
);
INSERT INTO verknuepfungen_neu (von_id, zu_id, beziehung, erstellt_am) SELECT von_id, zu_id, beziehung, erstellt_am FROM verknuepfungen;
DROP TABLE verknuepfungen;
ALTER TABLE verknuepfungen_neu RENAME TO verknuepfungen;
CREATE INDEX idx_verkn_zu ON verknuepfungen (zu_id);

ALTER TABLE eintraege ADD COLUMN rev TEXT;
UPDATE eintraege SET rev = lower(hex(randomblob(8)));

CREATE TABLE notizen (
  eintrag_id    TEXT PRIMARY KEY REFERENCES eintraege(id) ON DELETE CASCADE,
  pfad          TEXT NOT NULL,
  pfad_klein    TEXT NOT NULL UNIQUE,
  aliase        TEXT NOT NULL DEFAULT '[]',
  eigenschaften TEXT NOT NULL DEFAULT '{}',
  hash          TEXT NOT NULL,
  version       INTEGER NOT NULL DEFAULT 1,
  datei_mtime   REAL
);
CREATE TABLE links (
  von_id      TEXT NOT NULL REFERENCES eintraege(id) ON DELETE CASCADE,
  ziel        TEXT NOT NULL,
  ziel_klein  TEXT NOT NULL,
  ziel_id     TEXT,
  anker       TEXT,
  alias       TEXT,
  art         TEXT NOT NULL,
  property    TEXT,
  zeile       INTEGER
);
CREATE INDEX idx_links_von ON links (von_id);
CREATE INDEX idx_links_ziel ON links (ziel_klein);
CREATE INDEX idx_links_zielid ON links (ziel_id);
CREATE TABLE versionen (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  eintrag_id    TEXT NOT NULL,
  version       INTEGER NOT NULL,
  rev           TEXT NOT NULL,
  pfad          TEXT,
  text          TEXT NOT NULL,
  hash          TEXT NOT NULL,
  herkunft      TEXT NOT NULL,
  quelle        TEXT,
  aenderung_id  TEXT,
  geraet        TEXT,
  grund         TEXT,
  zeit          TEXT NOT NULL
);
CREATE INDEX idx_versionen ON versionen (eintrag_id, version);
CREATE INDEX idx_versionen_rev ON versionen (rev);
CREATE TABLE aenderungen (
  seq           INTEGER PRIMARY KEY AUTOINCREMENT,
  aenderung_id  TEXT NOT NULL UNIQUE,
  objekt        TEXT NOT NULL,
  schluessel    TEXT NOT NULL,
  typ           TEXT NOT NULL,
  basis_rev     TEXT,
  rev           TEXT,
  daten         TEXT,
  geraet        TEXT NOT NULL,
  herkunft      TEXT,
  zeit          TEXT NOT NULL,
  zustand       TEXT NOT NULL DEFAULT 'lokal'
);
CREATE INDEX idx_aenderungen_zustand ON aenderungen (zustand, seq);
CREATE INDEX idx_aenderungen_schluessel ON aenderungen (schluessel, seq);
CREATE TABLE konflikte (
  id            TEXT PRIMARY KEY,
  eintrag_id    TEXT NOT NULL,
  titel         TEXT,
  aenderung_id  TEXT,
  geraet        TEXT,
  basis_rev     TEXT,
  server_rev    TEXT,
  server_text   TEXT,
  geraet_text   TEXT,
  basis_text    TEXT,
  status        TEXT NOT NULL DEFAULT 'offen',
  loesung       TEXT,
  erstellt_am   TEXT NOT NULL,
  geloest_am    TEXT
);
CREATE TABLE geraete (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  token_hash    TEXT NOT NULL UNIQUE,
  rechte        TEXT NOT NULL DEFAULT '["lesen","schreiben","ki"]',
  erstellt_am   TEXT NOT NULL,
  zuletzt       TEXT,
  gesperrt      INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE einstellungen (
  schluessel    TEXT PRIMARY KEY,
  wert          TEXT NOT NULL
);
CREATE TABLE vorschlaege (
  id            TEXT PRIMARY KEY,
  art           TEXT NOT NULL,
  daten         TEXT NOT NULL,
  quelle        TEXT,
  status        TEXT NOT NULL DEFAULT 'offen',
  erstellt_am   TEXT NOT NULL
);
`,
  // Version 4: Intelligentes Gedächtnis (Phase 4)
  `
CREATE TABLE notiz_paare (
  a_id           TEXT NOT NULL REFERENCES eintraege(id) ON DELETE CASCADE,
  b_id           TEXT NOT NULL REFERENCES eintraege(id) ON DELETE CASCADE,
  art            TEXT NOT NULL CHECK (art IN ('bezug','doppelt')),
  aehnlichkeit   REAL NOT NULL,
  modell         TEXT NOT NULL,
  grund          TEXT,
  status         TEXT NOT NULL DEFAULT 'offen' CHECK (status IN ('offen','angenommen','abgelehnt')),
  erstellt_am    TEXT NOT NULL,
  entschieden_am TEXT,
  PRIMARY KEY (a_id, b_id, art),
  CHECK (a_id < b_id)
);
CREATE INDEX idx_notiz_paare_status ON notiz_paare (art, status);
CREATE INDEX idx_notiz_paare_b ON notiz_paare (b_id);
CREATE TABLE pflege_laeufe (
  id             TEXT PRIMARY KEY,
  art            TEXT NOT NULL,
  beschreibung   TEXT NOT NULL DEFAULT '',
  herkunft       TEXT NOT NULL,
  schritte       TEXT NOT NULL DEFAULT '[]',
  status         TEXT NOT NULL DEFAULT 'ausgefuehrt' CHECK (status IN ('ausgefuehrt','rueckgaengig','teilweise')),
  erstellt_am    TEXT NOT NULL,
  rueckgaengig_am TEXT
);
CREATE INDEX idx_pflege_laeufe_zeit ON pflege_laeufe (erstellt_am);
`,
  // Version 5: Versionen für Canvas
  `
CREATE TABLE canvas_reihen (
  id            TEXT PRIMARY KEY,
  pfad          TEXT NOT NULL,
  pfad_klein    TEXT,
  erstellt_am   TEXT NOT NULL,
  geloescht_am  TEXT
);
CREATE UNIQUE INDEX idx_canvas_reihen_pfad ON canvas_reihen (pfad_klein) WHERE pfad_klein IS NOT NULL;
CREATE TABLE canvas_versionen (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reihe         TEXT NOT NULL REFERENCES canvas_reihen(id) ON DELETE CASCADE,
  nummer        INTEGER NOT NULL,
  pfad          TEXT NOT NULL,
  text          TEXT NOT NULL,
  hash          TEXT NOT NULL,
  herkunft      TEXT NOT NULL CHECK (herkunft IN ('mensch','ki','regel','datei')),
  quelle        TEXT,
  grund         TEXT,
  geraet        TEXT,
  sammeln       INTEGER NOT NULL DEFAULT 0,
  knoten        INTEGER,
  kanten        INTEGER,
  erstellt_am   TEXT NOT NULL,
  zeit          TEXT NOT NULL
);
CREATE INDEX idx_canvas_versionen ON canvas_versionen (reihe, id);
`,
  // Version 6: Cluster-Hierarchie des Netzes (Bereich → Thema → Eintrag), abgeleitet, nur auf diesem Gerät
  `
CREATE TABLE cluster (
  id            TEXT PRIMARY KEY,
  ebene         TEXT NOT NULL CHECK (ebene IN ('bereich','thema')),
  eltern        TEXT,
  name          TEXT NOT NULL,
  oberbegriff   TEXT,
  begriffe      TEXT NOT NULL DEFAULT '[]',
  farbton       INTEGER,
  anzahl        INTEGER NOT NULL,
  reihe         INTEGER NOT NULL
);
CREATE INDEX idx_cluster_eltern ON cluster (eltern);
CREATE TABLE cluster_mitglieder (
  eintrag       TEXT PRIMARY KEY,
  thema         TEXT NOT NULL,
  bereich       TEXT NOT NULL,
  reihe         INTEGER NOT NULL
);
CREATE INDEX idx_cluster_mitglieder_thema ON cluster_mitglieder (thema);
`,
];

export const SCHEMA_VERSION = MIGRATIONEN.length;
