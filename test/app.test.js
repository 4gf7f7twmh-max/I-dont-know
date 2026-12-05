import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { starteMyzel } from '../src/app.js';
import { AttrappeAdapter } from '../src/agenten/weitere-adapter.js';
import { vollsicherungen, vollsicherungVormerken } from '../src/sicherheit/vollsicherung.js';
import { tempHome } from './hilfen/temp.js';

const ohneKi = { verfuegbar: async () => false, modelle: async () => [], erzeugen: async () => { throw new Error('aus'); }, einbetten: async () => { throw new Error('aus'); } };

test('starteMyzel baut alle Teile, Frage über Attrappe, Notiz im Vault, Vollsicherung, schliessen', async () => {
  const t = tempHome();
  try {
    const env = { MYZEL_HOME: t.home };
    const attrappe = new AttrappeAdapter('attrappe', { antwort: 'Die Polhöhe entspricht dem Breitengrad des Standorts.' });
    const konfig = { agenten: { claude: null, gemini: null, 'codex:konto1': null, agy: null, ollama: null, 'myzel-ki': null, manuell: null } };
    const m = await starteMyzel({ env, konfig, werkzeuge: { ollamaClient: ohneKi }, agentenErsatz: { attrappe } });
    for (const teil of ['gedaechtnis', 'vektor', 'adapter', 'kern', 'notizen', 'canvasse', 'basen', 'organisation', 'ki', 'pflege', 'notizpflege', 'sicherung', 'hierarchie']) assert.ok(m[teil], teil);
    assert.equal(m.rolle, 'einzeln');
    assert.ok(existsSync(join(t.home, 'schluessel')));
    const r = await m.kern.frage({ aufgabe: 'Wie stelle ich die Polhöhe am Teleskop ein?', agent: 'attrappe' });
    assert.equal(r.agent, 'attrappe');
    assert.match(r.ergebnis.titel, /Antwort von attrappe/);
    writeFileSync(join(m.konfig.vault.ordner, 'Von außen.md'), 'In Obsidian geschrieben.');
    m.notizen.abgleichen();
    assert.equal(m.notizen.liste().map((n) => n.titel).includes('Von außen'), true);
    const v = await m.vollsicherungWennFaellig();
    assert.ok(v.id);
    assert.equal(await m.vollsicherungWennFaellig(), null);
    await m.vektorTakt();
    vollsicherungVormerken(t.home, v.id);
    m.notizen.anlegen({ titel: 'Nach der Sicherung', koerper: 'weg nach dem Einspielen' });
    const m2 = await m.neustart();
    assert.match(m2.meldungen.join(), /eingespielt/);
    assert.ok(!m2.notizen.liste().some((n) => n.titel === 'Nach der Sicherung'));
    assert.ok(m2.notizen.liste().some((n) => n.titel === 'Von außen'));
    assert.equal(vollsicherungen(t.home).length, 1);
    m2.hintergrundStarten();
    await m2.schliessen();
    await m2.schliessen();
  } finally { t.aufraeumen(); }
});
