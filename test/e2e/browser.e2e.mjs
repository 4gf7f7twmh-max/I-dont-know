// Ende-zu-Ende im echten Browser: Seite lädt ohne Konsolenfehler, Fragen-Reiter liefert die Antwort der Attrappe,
// alle Reiter lassen sich öffnen, Notiz anlegen und speichern, Netz zeichnet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { starteMyzel } from '../../src/app.js';
import { starteWeb } from '../../src/web/server.js';
import { AttrappeAdapter } from '../../src/agenten/weitere-adapter.js';
import { tempHome } from '../hilfen/temp.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ohneKi = { verfuegbar: async () => false, modelle: async () => [], erzeugen: async () => { throw new Error('aus'); }, einbetten: async () => { throw new Error('aus'); } };

async function aufbau() {
  // Browser zuerst: fehlt Chromium, scheitert der Test, bevor Myzel und der Web-Dienst offen sind.
  const browser = await chromium.launch();
  const t = tempHome();
  const attrappe = new AttrappeAdapter('attrappe', { antwort: 'Die Antwort der Attrappe lautet 42.' });
  const m = await starteMyzel({ env: { MYZEL_HOME: t.home }, werkzeuge: { ollamaClient: ohneKi }, agentenErsatz: { attrappe } });
  m.gedaechtnis.speichern({ art: 'fakt', titel: 'Hauptstadt', inhalt: 'Berlin ist die Hauptstadt.', quelle: 'test' });
  m.notizen.anlegen({ titel: 'Erste Notiz', koerper: 'Siehe [[Zweite Notiz]] und #tag', herkunft: 'mensch' });
  m.notizen.anlegen({ titel: 'Zweite Notiz', koerper: 'Inhalt', herkunft: 'mensch' });
  const w = await starteWeb(m, { port: 0 });
  const seite = await browser.newPage();
  const fehler = [];
  seite.on('console', (n) => { if (n.type() === 'error') fehler.push(n.text()); });
  seite.on('pageerror', (e) => fehler.push(String(e)));
  return { m, w, seite, fehler, ende: async () => { await browser.close(); await w.schliessen(); await w.zustand.myzel.schliessen(); t.aufraeumen(); } };
}

test('Seite lädt ohne Konsolenfehler, alle Reiter öffnen sich', async () => {
  const { w, seite, fehler, ende } = await aufbau();
  try {
    await seite.goto(`${w.url}/`);
    await seite.waitForFunction(() => document.querySelector('#netz-hinweis')?.textContent.includes('Einträge'));
    for (const name of ['fragen', 'notizen', 'graph', 'canvas', 'ansichten', 'gedaechtnis', 'agenten', 'pflege', 'erweiterungen', 'einstellungen', 'netz']) {
      await seite.click(`#reiter button[data-ansicht="${name}"]`);
      await seite.waitForTimeout(250);
      assert.ok(await seite.isVisible(`#ansicht-${name}`), name);
    }
    await seite.waitForTimeout(300);
    assert.deepEqual(fehler, []);
  } finally { await ende(); }
});

test('Fragen-Reiter liefert die Antwort der Attrappe', async () => {
  const { w, seite, fehler, ende } = await aufbau();
  try {
    await seite.goto(`${w.url}/#fragen`);
    await seite.waitForSelector('#frage-agent option[value="attrappe"]', { state: 'attached' });
    await seite.selectOption('#frage-agent', 'attrappe');
    await seite.fill('#frage-text', 'Wie lautet die Antwort?');
    await seite.click('#frage-senden');
    await seite.waitForFunction(() => document.querySelector('#fragen-verlauf')?.textContent.includes('Attrappe lautet 42'), null, { timeout: 15000 });
    assert.deepEqual(fehler, []);
  } finally { await ende(); }
});

test('Notiz öffnen, bearbeiten, speichern; Tastenkürzel wechseln Reiter', async () => {
  const { w, m, seite, fehler, ende } = await aufbau();
  try {
    await seite.goto(`${w.url}/#notizen`);
    await seite.click('#notiz-baum li:has-text("Erste Notiz")');
    await seite.waitForFunction(() => document.querySelector('#notiz-vorschau a.wikilink'));
    await seite.click('#notiz-editor .cm-content');
    await seite.keyboard.press('ControlOrMeta+End');
    await seite.keyboard.type('\nNeue Zeile aus dem Browser');
    await seite.keyboard.press('ControlOrMeta+s');
    await seite.waitForFunction(() => document.querySelector('#notiz-stand').textContent.startsWith('gespeichert'));
    const n = m.notizen.lesen('Erste Notiz');
    assert.match(n.text, /Neue Zeile aus dem Browser/);
    await seite.keyboard.press('ControlOrMeta+4');
    assert.ok(await seite.isVisible('#ansicht-graph'));
    assert.deepEqual(fehler, []);
  } finally { await ende(); }
});
