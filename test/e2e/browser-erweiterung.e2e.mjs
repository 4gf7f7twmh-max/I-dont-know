// Ende-zu-Ende mit echter Chrome-Erweiterung: Chromium lädt erweiterung/, eine nachgestellte ChatGPT-Seite
// (per page.route, kein Netz) wird vom Inhaltsskript gelesen und landet über den Hintergrund in Myzel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { starteMyzel } from '../../src/app.js';
import { starteWeb } from '../../src/web/server.js';
import { tempHome } from '../hilfen/temp.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ERW = fileURLToPath(new URL('../../erweiterung', import.meta.url));
const ohneKi = { verfuegbar: async () => false, modelle: async () => [], erzeugen: async () => { throw new Error('aus'); }, einbetten: async () => { throw new Error('aus'); } };

const SEITE = `<!DOCTYPE html><html><head><title>Sauerteig | ChatGPT</title></head><body><main>
<div data-message-author-role="user">Wie lange gärt Sauerteig?</div>
<div data-message-author-role="assistant">Etwa zwölf Stunden bei Raumtemperatur.</div>
</main></body></html>`;

test('Erweiterung speichert ein ChatGPT-Gespräch automatisch in Myzel', async () => {
  const profil = mkdtempSync(join(tmpdir(), 'myzel-chrome-'));
  const kontext = await chromium.launchPersistentContext(profil, {
    channel: 'chromium', headless: true,
    args: [`--disable-extensions-except=${ERW}`, `--load-extension=${ERW}`],
  });
  const t = tempHome();
  const m = await starteMyzel({ env: { MYZEL_HOME: t.home }, werkzeuge: { ollamaClient: ohneKi } });
  const w = await starteWeb(m, { port: 0 });
  try {
    let [sw] = kontext.serviceWorkers();
    sw ||= await kontext.waitForEvent('serviceworker', { timeout: 15000 });
    await sw.evaluate(({ adresse, schluessel }) => chrome.storage.local.set({ adresse, schluessel, automatisch: true }), { adresse: w.url, schluessel: w.schluessel });

    // Optionen-Seite: Verbindung prüfen klappt mit echter Herkunft chrome-extension://…
    const id = new URL(sw.url()).host;
    const optionen = await kontext.newPage();
    await optionen.goto(`chrome-extension://${id}/optionen.html`);
    await optionen.click('#pruefen');
    await optionen.waitForFunction(() => document.querySelector('#stand').textContent.startsWith('Verbunden'), null, { timeout: 10000 });

    const seite = await kontext.newPage();
    await seite.route('https://chatgpt.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: SEITE }));
    await seite.goto('https://chatgpt.com/c/e2e-123');

    const finde = () => m.gedaechtnis.db.prepare("SELECT id FROM eintraege WHERE json_extract(metadaten, '$.import_id') = 'chatgpt:e2e-123'").get();
    const ende = Date.now() + 20000;
    while (!finde() && Date.now() < ende) await new Promise((ok) => setTimeout(ok, 250));
    const e = m.gedaechtnis.holen(finde()?.id);
    assert.ok(e, 'Gespräch kam nicht in Myzel an');
    assert.equal(e.titel, 'Sauerteig');
    assert.match(e.inhalt, /zwölf Stunden/);
    assert.equal(e.quelle, 'chatgpt');
  } finally {
    await kontext.close();
    await w.schliessen(); await m.schliessen(); t.aufraeumen();
    rmSync(profil, { recursive: true, force: true });
  }
});
