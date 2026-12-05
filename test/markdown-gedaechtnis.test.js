import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as md from '../src/gedaechtnis/markdown-gedaechtnis.js';

const K = `## Beobachtungen

- [rolle] Entwickelt ein Projekt #projekt (seit 2026)
- Nutzt einen Laptop (seit 2024, bis 2026-11-30)

## Beziehungen

- entwickelt [[Projekt X]]
- arbeitet_mit [[Werkzeug Y]] (über MCP)
`;

test('Beobachtungen und Beziehungen lesen', () => {
  const b = md.beobachtungenLesen(K);
  assert.equal(b.length, 2);
  assert.equal(b[0].kategorie, 'rolle');
  assert.deepEqual(b[0].tags, ['projekt']);
  assert.deepEqual(b[1].zeit, { gueltig_ab: '2024', gueltig_bis: '2026-11-30' });
  const r = md.beziehungenLesen(K);
  assert.deepEqual(r.map((x) => [x.typ, x.ziel, x.kontext]), [['entwickelt', 'Projekt X', null], ['arbeitet_mit', 'Werkzeug Y', 'über MCP']]);
  assert.equal(md.beziehungenLesen('## Relations\n\n- knows [[A]]\n')[0].typ, 'knows');
});

test('Hinzufügen, Ersetzen, Beenden, Entfernen', () => {
  let k = md.beobachtungHinzufuegen('', 'Mag Tee');
  k = md.beziehungHinzufuegen(k, { typ: 'kennt', ziel: 'Anna' });
  k = md.beobachtungHinzufuegen(k, '[ort] Wohnt in Berlin');
  assert.ok(k.indexOf('Wohnt in Berlin') < k.indexOf('## Beziehungen'));
  const e = md.beobachtungErsetzen(k, 'Wohnt in Berlin', 'Wohnt in Hamburg', { datum: '2026-12-01' });
  assert.ok(e.gefunden);
  assert.match(e.text, /\[ort\] Wohnt in Berlin \(bis 2026-12-01\)/);
  assert.match(e.text, /\[ort\] Wohnt in Hamburg \(seit 2026-12-01\)/);
  const b = md.beziehungBeenden(e.text, { typ: 'kennt', ziel: 'Anna', datum: '2026-12-02' });
  assert.match(b.text, /kennt \[\[Anna\]\] \(bis 2026-12-02\)/);
  assert.equal(md.beobachtungenLesen(md.beobachtungEntfernen(b.text, 'Mag Tee')).length, 2);
});
