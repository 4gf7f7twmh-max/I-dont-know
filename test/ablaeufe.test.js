import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Gedaechtnis } from '../src/gedaechtnis/store.js';
import { Orchestrator } from '../src/kern/orchestrator.js';
import { zerlegen, rat, leseSchritte, MAX_SCHRITTE } from '../src/kern/ablaeufe.js';
import { AttrappeAdapter } from '../src/agenten/weitere-adapter.js';
import { standardKonfiguration } from '../src/konfiguration.js';

test('leseSchritte: JSON, Grenze, ungültig', () => {
  assert.equal(leseSchritte('Hier: {"schritte":[{"titel":"A","aufgabe":"a"},{"titel":"B","aufgabe":"b"}]}').length, 2);
  assert.equal(leseSchritte(JSON.stringify({ schritte: Array.from({ length: 9 }, (_, i) => ({ aufgabe: `s${i}` })) })).length, MAX_SCHRITTE);
  assert.equal(leseSchritte('kein json'), null);
});

test('Zerlegen: Planer → Schritte nacheinander → Zusammenfassung; Teilaufgaben gehoert_zu', async () => {
  const g = new Gedaechtnis(':memory:');
  const a = new AttrappeAdapter('claude', { typ: 'attrappe', inAutomatik: true, antwort: async ({ prompt }) => {
    if (prompt.includes('Zerlege die folgende Aufgabe')) return '{"schritte":[{"titel":"Sammeln","aufgabe":"Sammle Fakten","rolle":"rechercheur"},{"titel":"Schreiben","aufgabe":"Schreibe Text","rolle":"autor"}]}';
    if (prompt.includes('Führe die Ergebnisse')) return 'Zusammengefasst.';
    return prompt.includes('Bisherige Ergebnisse') ? 'Text fertig' : 'Fakten gesammelt';
  } });
  const k = standardKonfiguration('/h');
  for (const r of Object.values(k.rollen)) r.agent = 'claude';
  const o = new Orchestrator({ g, adapter: new Map([['claude', a]]), konfig: k });
  const r = await zerlegen(o, { aufgabe: 'Schreibe einen Bericht über Moore' });
  assert.equal(r.schritte.length, 2);
  assert.equal(r.text, 'Zusammengefasst.');
  const teile = g.db.prepare("SELECT count(*) n FROM verknuepfungen WHERE zu_id = ? AND beziehung = 'gehoert_zu'").get(r.aufgabe.id).n;
  assert.ok(teile >= 3);
  assert.equal(r.aufgabe.status, 'erledigt');
  g.schliessen();
});

test('Rat: verschiedene Anbieter, Widersprüche als Verknüpfung', async () => {
  const g = new Gedaechtnis(':memory:');
  const x = new AttrappeAdapter('x', { typ: 'attrappe', inAutomatik: true, antwort: 'Antwort X: 42' });
  const y = new AttrappeAdapter('y', { typ: 'attrappe', inAutomatik: true, antwort: 'Antwort Y: 43' });
  const richter = new AttrappeAdapter('richter', { typ: 'attrappe', inAutomatik: true, antwort: '{"antwort":"Eher 42","widersprueche":[{"a":"x","b":"y","punkt":"Zahl"}]}' });
  const o = new Orchestrator({ g, adapter: new Map([['x', x], ['y', y], ['richter', richter]]), konfig: { rollen: {} } });
  const r = await rat(o, { aufgabe: 'Was ist die Antwort auf alles?', agenten: ['x', 'y'], richter: 'richter' });
  assert.equal(r.text, 'Eher 42');
  const ax = r.antworten.find((a) => a.agent === 'x').id;
  const ay = r.antworten.find((a) => a.agent === 'y').id;
  assert.equal(g.verknuepfung(ax, ay, 'widerspricht').grund, 'Zahl');
  g.schliessen();
});
