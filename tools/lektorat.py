#!/usr/bin/env python3
"""Bringt Zubereitung, Tipps und Beschreibung der deutschen Wikibooks-Rezepte in einheitliches, fehlerfreies Deutsch.

Die Texte stammen von vielen Autoren: Tippfehler, mal „du“, mal „Sie“, mal „man nehme“. Dasselbe Sprachmodell wie in translate_llm.py
(Gemma 4 E4B, lokal mit llama.cpp) überarbeitet jede Zeile. Eine Zeile wird nur übernommen, wenn alle Zahlen gleich geblieben sind und
fast alle Wörter des Originals noch vorkommen, sonst bleibt der alte Text stehen.

Aufruf wie bei translate_llm.py:
  python3 tools/lektorat.py auftraege ORDNER · llm_stapel … · python3 tools/lektorat.py sammeln ORDNER · python3 tools/lektorat.py pruefen · … zeilen DATEI
Eingesetzt wird die Fassung von refresh_wikibooks.py; der unveränderte Text steht in tools/translations/de_src.json.gz.
"""
import collections, glob, gzip, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import translate_llm as tl          # noqa: E402

SRC, ZIEL = (os.path.join(tl.TR, x) for x in ('de_src.json.gz', 'de_lektorat.jsonl.gz'))

SYSTEM = '''Du bist Lektor in einem Kochbuchverlag. Du bekommst ein deutsches Rezept, das Hobbyköche geschrieben haben, und bringst jede Zeile in klares, fehlerfreies Deutsch.
Regeln:
- Rechtschreibung, Grammatik und Zeichensetzung berichtigen, Abkürzungen im Satz ausschreiben („ca.“ darf bleiben).
- Zubereitungsschritte im Infinitiv formulieren („Die Butter mit dem Zucker schaumig rühren.“). Niemals „Sie“, „du“, „man nehme“ oder Passiv („wird gerührt“), wenn der Infinitiv geht.
- Den Inhalt nicht ändern: nichts weglassen, nichts hinzufügen, nichts erklären. Zutaten, Mengen, Zahlen, Zeiten und Temperaturen genau so übernehmen. Regionale Wörter und Gerichtnamen stehen lassen.
- Zeilen mit B sind die Beschreibung, Zeilen mit T sind Tipps: dort ganze, sachliche Sätze ohne Anrede.
- Ist eine Zeile schon in Ordnung, unverändert wiederholen.
- Ausgabe: dieselben Zeilen mit denselben Kennungen, sonst nichts.'''
BEISPIEL = ('''Rezept: Kartoffelauflauf
Zutaten: Kartoffeln, Zwiebeln, Speck, Sahne, Eier, Käse, Salz, Muskat
B| Kartoffelauflauf ist ein leckeres gericht das jedem schmeckt, und man kann ihn prima vorbereiten.
1| Kartoffeln schälen, und in dünne Scheiben schneiden
2| Man brate den Speck und die Zwiebeln in einer Pfanne an. Vorsicht: es spritzt!
3| Schichten Sie die Kartoffeln in eine gefettete Form und geben Sie den Speck darüber.
4| Die Eier werden mit der Sahne verquierlt, mit Salz und Muskat gewürzt und über die Kartoffeln gegossen. Käse drauf.
5| Ca. 45 min bei 180 °C backen, bis er schön braun ist. Wenn du magst kannst du noch Petersilie drüber streuen.
T1| Dazu passt ein grüner Salat
T2| Ihr könnt auch Süßkartoffeln nehmen, dann ist die Garzeit etwas kürzer!''', '''B| Kartoffelauflauf ist ein leckeres Gericht, das jedem schmeckt und sich prima vorbereiten lässt.
1| Die Kartoffeln schälen und in dünne Scheiben schneiden.
2| Den Speck und die Zwiebeln in einer Pfanne anbraten. Vorsicht, es spritzt.
3| Die Kartoffeln in eine gefettete Form schichten und den Speck darübergeben.
4| Die Eier mit der Sahne verquirlen, mit Salz und Muskat würzen und über die Kartoffeln gießen. Den Käse darauf verteilen.
5| Ca. 45 Minuten bei 180 °C backen, bis der Auflauf schön braun ist. Nach Belieben noch Petersilie darüberstreuen.
T1| Dazu passt ein grüner Salat.
T2| Mit Süßkartoffeln ist die Garzeit etwas kürzer.''')


def vorspann():
    return '<|turn>system\n' + SYSTEM + '<turn|>\n<|turn>user\n' + BEISPIEL[0] + '<turn|>\n<|turn>model\n' + BEISPIEL[1] + '<turn|>\n'


def zeilen(r):
    out = [('B', r['desc'])] if r.get('desc') else []
    return out + [(str(n + 1), x) for n, x in enumerate(r['s']) if not x.startswith('#')] + [('T%d' % (n + 1), x) for n, x in enumerate(r.get('x') or []) if not x.startswith('#')]


def quelle():
    return json.load(gzip.open(SRC, 'rt', encoding='utf8'))


def fertig():
    return {j['i']: j['t'] for j in map(json.loads, gzip.open(ZIEL, 'rt', encoding='utf8'))} if os.path.exists(ZIEL) else {}


def auftraege(ordner, nur=()):
    src, da = quelle(), fertig(); os.makedirs(ordner, exist_ok=True); J = collections.defaultdict(list)
    for i, r in src.items():
        L = zeilen(r)
        if nur and i not in nur or not L or all(tl.summe(t) in da.get(i, {}) for _, t in L): continue
        n = sum(len(t) for _, t in L)
        frage = 'Rezept: %s\nZutaten: %s\n' % (r['n'], tl.zutaten(r['g'])) + '\n'.join('%s| %s' % x for x in L)
        J['kurz' if n <= 1500 and len(L) <= 26 else 'lang'].append({'id': i, 'p': '<|turn>user\n' + frage + '<turn|>\n<|turn>model\n', 'a': L[0][0] + '|', 'max': int(n / 2.4 + len(L) * 5 + 80)})
    open(os.path.join(ordner, 'vorspann_de.txt'), 'w', encoding='utf8').write(vorspann())
    for k in ('kurz', 'lang'):
        with open(os.path.join(ordner, 'auftrag_de_%s.jsonl' % k), 'w', encoding='utf8') as fh:
            for j in J[k]: fh.write(json.dumps(j, ensure_ascii=False) + '\n')
    print({k: len(v) for k, v in J.items()})


def sammeln(ordner):
    src, da = quelle(), fertig(); C = collections.Counter()
    for f in sorted(glob.glob(os.path.join(ordner, 'antwort_de_*.jsonl'))):
        for z in open(f, encoding='utf8'):
            try: j = json.loads(z)
            except ValueError: continue
            if j['id'] not in src: continue
            q = zeilen(src[j['id']]); L = [tl.ZEILE.match(x) for x in j['r'].split('\n') if x.strip()]
            if j['e'] == 'ok' and all(L) and [m.group(1) for m in L] == [k for k, _ in q] and all(m.group(2).strip() for m in L):
                da.setdefault(j['id'], {}).update({tl.summe(t): m.group(2).strip() for (_, t), m in zip(q, L)}); C['übernommen'] += 1
            else: C['unvollständig'] += 1; print('unvollständig:', j['id'], j['e'], len(L), len(q))
    with gzip.GzipFile(ZIEL, 'wb', mtime=0) as fh:
        for i in sorted(da):
            S = {tl.summe(t) for _, t in zeilen(src[i])} if i in src else ()
            t = {k: v for k, v in da[i].items() if k in S}
            if t: fh.write((json.dumps({'i': i, 't': t}, ensure_ascii=False) + '\n').encode('utf8'))
    print(dict(C))


# ---------------- Prüfung ----------------
UML = str.maketrans({'ä': 'a', 'ö': 'o', 'ü': 'u', 'ß': 's'})
FUELL = set('dabei damit danach dann dazu eines einem einen einer etwas nach noch oder sich sind und wird werden wurde kann können konnen sollte sollten soll sollen muss mussen lassen lasst haben alles diese dieser dieses diesen diesem nicht auch aber wenn mehr sehr schon mann ihre ihren deine sowie jetzt immer kommt kommen nehmen nimmt gibt geben stellen legen machen macht minuten minute stunden stunde gramm grad celsius circa etwa zirka eventuell bitte ganz wichtig nachdem wahrend inzwischen anschliesend anschliessend zuerst zunachst zum zur belieben moglich'.split())


def stamm(t):
    return {w[:5] for w in re.findall(r'[a-z]{4,}', t.lower().translate(UML).replace('ss', 's')) if w not in FUELL}


def fehler(alt, neu, k):
    out = []
    a, b = tl.zahlen(alt), tl.zahlen(neu); fehlt, dazu = a - b, b - a
    for z, rx in tl.DEUTSCHZAHL:
        if fehlt.get(z) and re.search(rx, neu, re.I): del fehlt[z]
        if dazu.get(z) and re.search(rx, alt, re.I): del dazu[z]
    if fehlt or dazu: out.append('Zahl %s → %s' % (' '.join(fehlt), ' '.join(dazu)))
    if len(alt) > 25 and not 0.55 < len(neu) / len(alt) < 1.7: out.append('Länge %.2f' % (len(neu) / len(alt)))
    A, B = stamm(alt), stamm(neu); teil = ' '.join(re.findall(r'[a-z]+', neu.lower().translate(UML).replace('ss', 's'))); ganz = ' '.join(re.findall(r'[a-z]+', alt.lower().translate(UML).replace('ss', 's')))
    weg = sorted(w for w in A - B if w not in teil); neue = sorted(w for w in B - A if w not in ganz)
    if len(weg) > max(1, 0.3 * len(A)): out.append('weg: ' + ' '.join(weg))
    if len(neue) > max(2, 0.35 * len(B)): out.append('neu: ' + ' '.join(neue))
    if re.search(r'\b(\w{4,}(?: \w+){2,5})\W+\1\b', neu) and not re.search(r'\b(\w{4,}(?: \w+){2,5})\W+\1\b', alt): out.append('Wiederholung')
    return out


_D = None


def zeile(i, k, alt, neu):
    """überarbeitete Zeile oder der alte Text, wenn sie die Prüfung nicht besteht; korrekturen.tsv geht vor"""
    K = tl.korrekturen(); eigene = K.get(i + '/' + k, []) + K.get(i, [])
    for a, b in eigene:
        if a == '=': return b
    t = tl.glatt(neu, '.' if k[0] != 'T' or len(neu.split()) > 3 else '', k) if neu else alt
    if neu and t and fehler(alt, t, k) and not any(a == 'ok' for a, _ in eigene): t = alt
    for a, b in K.get('*', []): t = re.sub(a, b, t)
    for a, b in eigene: t = t.replace(a, b) if a != 'ok' else t
    return t


def deutsch(i, r):
    """(Schritte, Tipps, Beschreibung) überarbeitet; Zeilen ohne Überarbeitung bleiben, wie sie sind. „ | “ in korrekturen.tsv trennt mehrere Schritte."""
    global _D
    if _D is None: _D = fertig()
    d = _D.get(i, {}); f = lambda k, x: x if x.startswith('#') else zeile(i, k, x, d.get(tl.summe(x)))
    return [z for y in (f(str(n + 1), x) for n, x in enumerate(r['s'])) if y for z in y.split(' | ')], [y for y in (f('T%d' % (n + 1), x) for n, x in enumerate(r.get('x') or [])) if y], f('B', r['desc']) if r.get('desc') else ''


def main():
    a = sys.argv[1:]
    if a[:1] == ['auftraege']: auftraege(a[1], a[2:])
    elif a[:1] == ['sammeln']: sammeln(a[1])
    elif a[:1] in (['pruefen'], ['zeilen']):
        src, da, n = quelle(), fertig(), 0; fh = open(a[1], 'w', encoding='utf8') if a[0] == 'zeilen' else None
        for i in sorted(da, key=lambda x: int(x.split('-')[2])):
            for k, t in zeilen(src.get(i, {'s': []})):
                neu = da[i].get(tl.summe(t))
                if fh: fh.write('%s/%s\t%s\t%s\n' % (i, k, zeile(i, k, t, neu), t)); continue
                f = fehler(t, tl.glatt(neu, '.', k), k) if neu else []
                if f: n += 1; print('%s/%s  %s\n   %s\n   %s' % (i, k, '; '.join(f), t, neu))
        if not fh: print(n, 'Zeilen nicht übernommen')
    else: print(__doc__)


if __name__ == '__main__':
    main()
