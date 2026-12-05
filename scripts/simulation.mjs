#!/usr/bin/env node
// Simulation der Agentenwahl: viele Aufgaben aus allen Kategorien laufen durch den Router,
// einmal mit Lastausgleich (weniger Aufrufe im Fenster zuerst), einmal nur nach Rang.
// Keine echten CLIs: verfuegbar() wird für die automatischen Agenten auf „ja“ gesetzt, nichts wird aufgerufen.
//   node scripts/simulation.mjs [--anzahl 300] [--json]
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { starteMyzel } from '../src/app.js';
import { waehleAgenten } from '../src/kern/router.js';

const args = process.argv.slice(2);
const anzahl = Number(args[args.indexOf('--anzahl') + 1]) || 300;
const alsJson = args.includes('--json');

const AUFGABEN = {
  recherche: ['Recherchiere die aktuellen Preise für Wärmepumpen', 'Finde heraus, wer 2024 den Preis gewonnen hat', 'Was kostet ein Bahnticket nach Hamburg?', 'Suche nach Studien zu Schlaf und Gedächtnis'],
  code: ['Schreib eine Funktion in Python, die CSV einliest', 'Warum wirft mein SQL-Query einen Fehler?', 'Refactor diese JavaScript-Klasse', 'Erstelle ein Bash-Skript für Backups'],
  text: ['Formuliere eine freundliche E-Mail an den Vermieter', 'Fasse diesen Artikel zusammen', 'Übersetze den Text ins Englische', 'Korrigiere die Rechtschreibung in meinem Anschreiben'],
  analyse: ['Analysiere die Vor- und Nachteile von Leasing', 'Soll ich das Angebot annehmen? Bewerte die Risiken', 'Erkläre, warum der Umsatz sinkt', 'Plane eine Strategie für den Umzug'],
  allgemein: ['Hallo, wie geht es dir?', 'Gib mir eine Idee fürs Abendessen', 'Was ist ein gutes Buch für den Urlaub?', 'Nenne drei Hobbys für Winterabende'],
};

const home = mkdtempSync(join(tmpdir(), 'myzel-simulation-'));
const ohneKi = { verfuegbar: async () => false, modelle: async () => [], erzeugen: async () => { throw new Error('aus'); }, einbetten: async () => { throw new Error('aus'); } };
const m = await starteMyzel({ env: { MYZEL_HOME: home }, werkzeuge: { ollamaClient: ohneKi } });
try {
  for (const a of m.adapter.values()) if (a.automatisch && a.aktiv) a.verfuegbar = async () => true;
  const kategorien = Object.keys(AUFGABEN);
  const mit = {}, ohne = {}, proKategorie = {};
  const jetzt = new Date();
  for (let i = 0; i < anzahl; i++) {
    const kat = kategorien[i % kategorien.length];
    const aufgabe = AUFGABEN[kat][Math.floor(i / kategorien.length) % AUFGABEN[kat].length];
    const liste = await waehleAgenten({ adapter: m.adapter, g: m.gedaechtnis, konfig: m.konfig }, { aufgabe, jetzt });
    if (!liste.length) continue;
    const gewaehlt = liste[0].name;
    const nurRang = [...liste].sort((x, y) => Math.floor(x.punkte) - Math.floor(y.punkte) || x.rang - y.rang)[0].name;
    mit[gewaehlt] = (mit[gewaehlt] || 0) + 1;
    ohne[nurRang] = (ohne[nurRang] || 0) + 1;
    (proKategorie[liste.kategorie] ||= {})[gewaehlt] = (proKategorie[liste.kategorie]?.[gewaehlt] || 0) + 1;
    m.gedaechtnis.nutzungProtokollieren({ agent: gewaehlt, erfolg: true, dauer_ms: 1000 });
  }
  const prozent = (o) => Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, Math.round((v / anzahl) * 100)]));
  const ergebnis = { anzahl, ohneAusgleich: prozent(ohne), mitAusgleich: prozent(mit), proKategorie };
  if (alsJson) console.log(JSON.stringify(ergebnis, null, 2));
  else {
    console.log(`${anzahl} Aufgaben, gleichmäßig über ${kategorien.join(', ')}\n`);
    console.log('Nur nach Rang (ohne Ausgleich), Anteil in %:');
    for (const [k, v] of Object.entries(ergebnis.ohneAusgleich)) console.log(`  ${k.padEnd(14)} ${String(v).padStart(3)}`);
    console.log('\nMit Ausgleich (weniger Aufrufe im Fenster zuerst), Anteil in %:');
    for (const [k, v] of Object.entries(ergebnis.mitAusgleich)) console.log(`  ${k.padEnd(14)} ${String(v).padStart(3)}`);
    console.log('\nJe Kategorie (Anzahl):');
    for (const [k, v] of Object.entries(proKategorie)) console.log(`  ${k.padEnd(10)} ${Object.entries(v).map(([a, n]) => `${a} ${n}`).join(', ')}`);
  }
} finally {
  await m.schliessen();
  rmSync(home, { recursive: true, force: true });
}
