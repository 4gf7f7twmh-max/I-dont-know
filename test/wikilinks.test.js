import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, setzeFrontmatterFeld, trenneFrontmatter, zielKlein, ersetzeLinkZiel, maskiereCode } from '../src/wissen/markdown.js';

test('Links aller Arten', () => {
  const p = parse(`---
tags: [a, "#b"]
aliases: Kurz
autor: "[[Max]]"
---
Siehe [[Ziel]], [[Ziel|Alias]], [[Ziel#Überschrift]], [[Ziel#^block]] und ![[Einbettung]].
Bild ![[foto.png]] und [Text](Ziel.md) und [L](Ordner/Ziel%20mit%20Leerzeichen.md) und [Web](https://x.de).
`);
  const arten = p.links.map((l) => `${l.art}:${l.ziel}${l.anker ? '#' + l.anker : ''}${l.alias ? '|' + l.alias : ''}`);
  assert.deepEqual(arten, [
    'link:Ziel', 'link:Ziel|Alias', 'link:Ziel#Überschrift', 'link:Ziel#^block', 'einbettung:Einbettung', 'anhang:foto.png',
    'markdown:Ziel.md|Text', 'markdown:Ordner/Ziel mit Leerzeichen.md|L', 'property:Max',
  ]);
  assert.equal(p.links.at(-1).property, 'autor');
  assert.deepEqual(p.aliase, ['Kurz']);
  assert.deepEqual(p.tags.slice(0, 2), ['a', 'b']);
});

test('Tags: verschachtelt, nicht in Code, nicht rein numerisch; Block-IDs', () => {
  const p = parse('Text #tag und #verschachtelt/tag aber nicht #123\n`#code` und\n```\n#nein [[Nein]]\n```\n%%#kommentar [[K]]%%\nZeile ^abc123\n## Überschrift');
  assert.deepEqual(p.tags, ['tag', 'verschachtelt/tag']);
  assert.equal(p.links.length, 0);
  assert.deepEqual(p.blockIds.map((b) => b.id), ['abc123']);
});

test('Frontmatter-Feld setzen lässt den Rest unberührt', () => {
  const t = '---\n# Kommentar\ntitel: X\n---\nKörper';
  const n = setzeFrontmatterFeld(t, 'myzel-id', 'e_1');
  assert.match(n, /# Kommentar/);
  assert.equal(trenneFrontmatter(n).frontmatter['myzel-id'], 'e_1');
  assert.equal(trenneFrontmatter(n).koerper, 'Körper');
  assert.equal(setzeFrontmatterFeld('Nur Text', 'a', 1), '---\na: 1\n---\nNur Text');
});

test('zielKlein und Link ersetzen', () => {
  assert.equal(zielKlein('Ordner/Ziel%20X.md'), 'ordner/ziel x');
  assert.equal(ersetzeLinkZiel('a [[Alt]] b [[alt|A]] `[[Alt]]`', 'Alt', 'Neu'), 'a [[Neu]] b [[Neu|A]] `[[Alt]]`');
  assert.equal(maskiereCode('a `b` c').length, 7);
});
