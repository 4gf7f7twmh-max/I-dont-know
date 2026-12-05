#!/usr/bin/env node
// Misst die Suchqualität (MRR@10, Treffer@5) an einer KOPIE der Datenbank. Fragen entstehen aus der Netzstruktur:
//   „antwort“: Titel einer Aufgabe → eines der Ergebnisse, die sie beantworten (Kante beantwortet)
//   „notiz“:   ein Satz, der nur in einer Notiz vorkommt → diese Notiz
// Verglichen werden Volltext, Hybrid und Netz; --phrase zeigt Hybrid/Netz zusätzlich ohne Phrasenliste,
// --raster probiert die Obergrenze der Phrasentreffer 1 bis 3.
//   node scripts/netzsuche-bewertung.mjs [--db <pfad>] [--beispiel] [--phrase] [--raster] [--max 60]
import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { Gedaechtnis } from '../src/gedaechtnis/store.js';
import { Netzmodell } from '../src/gedaechtnis/netzmodell.js';
import { VektorSuche, erstelleEinbetter } from '../src/gedaechtnis/vektoren.js';
import { ladeKonfiguration } from '../src/konfiguration.js';

const args = process.argv.slice(2);
const wert = (n, s) => (args.includes(n) ? args[args.indexOf(n) + 1] : s);
const MAX = Number(wert('--max', 60));
const temp = mkdtempSync(join(tmpdir(), 'myzel-bewertung-'));
const kopie = join(temp, 'kopie.db');

function satzPruefen(s) { return s.length >= 40 && s.length <= 220 && !/[[\]|#`]/.test(s); }

async function beispielDaten(g) {
  const themen = [
    ['Sauerteig', 'Der Sauerteig braucht zwölf Stunden bei Zimmertemperatur, bevor er ins Mehl kommt.'],
    ['Fahrradkette', 'Eine gelängte Kette erkennt man mit einer Kettenlehre ab etwa einem halben Prozent Längung.'],
    ['SQLite WAL', 'Im WAL-Modus können Leser weiterlesen, während ein einzelner Schreiber Änderungen anhängt.'],
    ['Tomaten', 'Tomaten werden erst nach den Eisheiligen ins Freiland gesetzt, sonst drohen Frostschäden.'],
    ['Zinseszins', 'Bei fünf Prozent Zins verdoppelt sich ein Betrag nach ungefähr vierzehn Jahren.'],
    ['Backup', 'Eine Sicherung zählt erst, wenn ihre Wiederherstellung einmal geprobt wurde.'],
  ];
  for (const [titel, satz] of themen) {
    const frage = g.speichern({ art: 'aufgabe', titel: `Wie funktioniert ${titel}?`, inhalt: `Frage zu ${titel}`, quelle: 'beispiel' });
    const antwort = g.speichern({ art: 'ergebnis', titel: `${titel}: Antwort`, inhalt: `${satz} Weitere Hinweise zu ${titel} folgen.`, quelle: 'beispiel' });
    g.verknuepfen(antwort.id, frage.id, 'beantwortet', { herkunft: 'ki' });
    g.speichern({ art: 'notiz', titel: `${titel} Notiz`, inhalt: `# ${titel}\n\nMeine eigene Erfahrung mit ${titel} habe ich hier in einem längeren Satz festgehalten.\n\nEigene Gedanken dazu.`, quelle: 'beispiel' });
    for (let i = 0; i < 4; i++) g.speichern({ art: 'kontext', titel: `${titel} Kontext ${i}`, inhalt: `Allgemeines über ${titel}, Variante ${i}.`, quelle: 'beispiel' });
  }
}

function fragenErzeugen(g) {
  const fragen = [];
  for (const r of g.db.prepare(`SELECT a.titel AS frage, v.von_id AS antwort FROM verknuepfungen v JOIN eintraege a ON a.id = v.zu_id
      WHERE v.beziehung = 'beantwortet' AND v.status = 'aktiv' AND a.vertraulich != 'privat' ORDER BY v.erstellt_am DESC LIMIT ?`).iterate(MAX)) {
    const vorhanden = fragen.find((f) => f.art === 'antwort' && f.frage === r.frage);
    if (vorhanden) vorhanden.richtig.add(r.antwort); else fragen.push({ art: 'antwort', frage: r.frage, richtig: new Set([r.antwort]) });
  }
  let n = 0;
  for (const e of g.db.prepare("SELECT id, inhalt FROM eintraege WHERE art = 'notiz' AND vertraulich != 'privat' ORDER BY geaendert_am DESC").iterate()) {
    if (n >= MAX) break;
    const saetze = String(e.inhalt).replace(/^---[\s\S]*?---/, '').split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(satzPruefen);
    for (const s of saetze) {
      if (g.db.prepare('SELECT count(*) n FROM eintraege WHERE inhalt LIKE ? AND vertraulich != \'privat\'').get(`%${s}%`).n !== 1) continue;
      fragen.push({ art: 'notiz', frage: s, richtig: new Set([e.id]) });
      n++;
      break;
    }
  }
  return fragen;
}

async function messen(fragen, suche) {
  const erg = {};
  for (const art of ['antwort', 'notiz']) {
    const liste = fragen.filter((f) => f.art === art);
    let mrr = 0, bei5 = 0;
    for (const f of liste) {
      const treffer = (await suche(f.frage)).slice(0, 10).map((t) => t.id);
      const rang = treffer.findIndex((id) => f.richtig.has(id));
      if (rang >= 0) { mrr += 1 / (rang + 1); if (rang < 5) bei5++; }
    }
    erg[art] = liste.length ? { mrr: mrr / liste.length, bei5: bei5 / liste.length, n: liste.length } : null;
  }
  return erg;
}

try {
  let quelle = wert('--db', null);
  if (args.includes('--beispiel')) quelle = null;
  else quelle ||= join(process.env.MYZEL_HOME || join(homedir(), '.myzel'), 'myzel.db');
  if (quelle) {
    if (!existsSync(quelle)) throw new Error(`Datenbank ${quelle} nicht gefunden (--db <pfad> oder --beispiel)`);
    const q = new DatabaseSync(quelle, { readOnly: true });
    q.exec(`VACUUM INTO '${kopie.replace(/'/g, "''")}'`);
    q.close();
  }
  const g = new Gedaechtnis(quelle ? kopie : join(temp, 'beispiel.db'), { env: { ...process.env, MYZEL_HOME: temp } });
  if (!quelle) await beispielDaten(g);
  const konfig = ladeKonfiguration({ env: { ...process.env, MYZEL_HOME: process.env.MYZEL_HOME || join(homedir(), '.myzel') } });
  const { einbetter, ersatzFuer } = await erstelleEinbetter(konfig);
  const vektor = new VektorSuche(g, einbetter, { ersatzFuer, netzmodell: new Netzmodell(g), konfig });
  await vektor.imHintergrund().catch((e) => console.error(`Vektoren: ${e.message}`));

  const fragen = fragenErzeugen(g);
  console.log(`Quelle: ${quelle ? `${quelle} (Kopie)` : 'Beispieldaten'} · Einbetter ${vektor.modell}${ersatzFuer ? ` (Ersatz für ${ersatzFuer.modell})` : ''}`);
  console.log(`${fragen.filter((f) => f.art === 'antwort').length} „antwort“-Fragen, ${fragen.filter((f) => f.art === 'notiz').length} „notiz“-Fragen\n`);
  if (!fragen.length) throw new Error('Keine Fragen ableitbar (keine beantwortet-Kanten und keine eindeutigen Sätze)');

  const opts = { limit: 10 };
  const originalPhrase = g.suchenPhrase.bind(g);
  const ohnePhrase = () => { g.suchenPhrase = () => []; };
  // Mehr als drei Phrasentreffer → hybridListen lässt die Phrasenliste weg; so lässt sich die Obergrenze verkleinern.
  const mitPhrase = (hoechstens = 3) => { g.suchenPhrase = (f, o) => { const r = originalPhrase(f, o); return r.length <= hoechstens ? r : new Array(4).fill({}); }; };
  const verfahren = [['Volltext', () => g.suchen.bind(g), null], ['Hybrid', () => (f) => vektor.hybrid(f, opts), 3], ['Netz', () => (f) => vektor.netzHybrid(f, opts), 3]];
  const zeilen = [];
  for (const [name, fn, ph] of verfahren) {
    if (ph) mitPhrase(ph);
    zeilen.push([ph ? `${name} mit Phrase` : name, await messen(fragen, fn())]);
    if (ph && args.includes('--phrase')) { ohnePhrase(); zeilen.push([`${name} ohne Phrase`, await messen(fragen, fn())]); }
    if (ph && args.includes('--raster')) for (const h of [1, 2]) { mitPhrase(h); zeilen.push([`${name} Phrase ≤ ${h}`, await messen(fragen, fn())]); }
    g.suchenPhrase = originalPhrase;
  }
  const z = (x) => (x == null ? '   –  ' : x.toFixed(3).replace('.', ','));
  console.log(`${'Verfahren'.padEnd(24)} antwort MRR  antwort @5   notiz MRR  notiz @5`);
  for (const [name, e] of zeilen) console.log(`${name.padEnd(24)} ${z(e.antwort?.mrr).padStart(11)}  ${z(e.antwort?.bei5).padStart(10)}  ${z(e.notiz?.mrr).padStart(10)}  ${z(e.notiz?.bei5).padStart(8)}`);
  g.db.close();
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  rmSync(temp, { recursive: true, force: true });
}
