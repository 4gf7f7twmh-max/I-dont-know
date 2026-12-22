#!/usr/bin/env python3
"""Übersetzt Zubereitung, Beschreibung und Tipps der englischen Wikibooks-Rezepte mit einem Sprachmodell ins Deutsche.

Modell: Gemma 4 E4B von Google (Apache 2.0), quantisierte Fassung (QAT, Q4_0) aus Googles eigener Ablage, lokal mit llama.cpp.
Die App selbst braucht dafür nichts, die Übersetzung steht danach fest in den Datenpaketen.

Aufruf:
  python3 tools/translate_llm.py auftraege ORDNER   schreibt vorspann.txt und auftrag_*.jsonl für alle Rezepte ohne Übersetzung
  llm_stapel MODELL.gguf vorspann.txt auftrag_….jsonl antwort_….jsonl 32 4 1200 1300      (tools/llm_stapel.cpp; kurz: 32 Folgen, lang: 10 4 6000 5500)
  python3 tools/translate_llm.py sammeln ORDNER     übernimmt vollständige Antworten nach tools/translations/de_llm.jsonl.gz
  python3 tools/translate_llm.py pruefen            meldet verdächtige Zeilen (Zahlen, englische Reste, Länge)
  python3 tools/translate_llm.py zeilen DATEI       alle fertigen deutschen Zeilen als TSV, zum Beispiel für LanguageTool

Eingesetzt wird die Übersetzung von refresh_wikibooks.py. de_llm.jsonl.gz enthält die Antworten des Modells unverändert, je Rezept
{"i": Kennung, "t": {Prüfsumme der englischen Zeile: deutsche Zeile}}. Ändert sich der englische Text, passt die Prüfsumme nicht mehr und das
Rezept kommt beim nächsten „auftraege“ wieder auf die Liste. Regeln (glatt) und tools/translations/korrekturen.tsv wirken erst beim Einsetzen.
"""
import collections, glob, gzip, hashlib, json, os, random, re, sys

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import translate_en as te          # noqa: E402
from units_us import metric        # noqa: E402

TR = os.path.join(HERE, 'translations')
SRC, ZIEL, KORR = (os.path.join(TR, x) for x in ('en_src.json.gz', 'de_llm.jsonl.gz', 'korrekturen.tsv'))

SYSTEM = '''Du bist Kochbuchlektor und übersetzt Rezepte aus dem Englischen in natürliches, fehlerfreies Deutsch, wie es in einem deutschen Kochbuch steht.
Regeln:
- Zubereitungsschritte im Infinitiv formulieren („Den Backofen auf 180 °C vorheizen.“, „Die Zwiebeln fein würfeln und in der Butter glasig dünsten.“). Niemals „Sie“, „du“, „Ihr“ oder „man sollte“, auch nicht in Tipps.
- Jede Zeile vollständig und sinngemäß übersetzen, nichts weglassen, nichts hinzufügen, nichts erklären. Zahlen, Zeiten und Temperaturen exakt übernehmen.
- Übliche deutsche Küchenbegriffe verwenden: baking sheet = Backblech, baking pan/dish = Backform oder Auflaufform, skillet/frying pan = Pfanne, saucepan = Topf, broiler = Backofengrill, line with foil = mit Alufolie auslegen, cooking spray = Backtrennspray, parchment paper = Backpapier, wire rack = Kuchengitter, all-purpose flour = Mehl, baking powder = Backpulver, baking soda = Natron, cornstarch = Speisestärke, confectioners' sugar = Puderzucker, heavy cream = Sahne, shortening = Pflanzenfett, broth/stock = Brühe, scallions/green onions = Frühlingszwiebeln, cilantro = Koriandergrün, ground beef = Rinderhackfleisch, cornmeal = Maisgrieß, cup = Tasse, tablespoon = EL, teaspoon = TL, toss = schwenken oder vermengen, fold in = unterheben, cream butter and sugar = Butter und Zucker schaumig schlagen, simmer = köcheln lassen, dredge = wenden, set aside = beiseitestellen, season to taste = abschmecken, toothpick comes out clean = an einem hineingesteckten Holzstäbchen bleibt kein Teig kleben.
- Zutaten so nennen wie in der deutschen Zutatenliste.
- Fremdsprachige Gerichtnamen bleiben stehen. Keine englischen Wörter übrig lassen, für die es ein deutsches Wort gibt.
- Zeilen mit B sind die Beschreibung, Zeilen mit T sind Tipps: dort in ganzen, natürlichen Sätzen.
- Ausgabe: dieselben Zeilen mit denselben Kennungen, sonst nichts.'''
BEISPIEL = ('''Rezept: Brathähnchen mit Zitrone (Lemon Roast Chicken)
Zutaten: Hähnchen, weiche Butter, Zitrone, Knoblauchzehen, Hühnerbrühe, Salz, Pfeffer
B| Roast chicken is a Sunday classic that needs little work.
1| Preheat the oven to 200 °C and line a roasting pan with foil.
2| Pat the chicken dry, rub it all over with the butter, and season generously with salt and pepper.
3| Stuff the cavity with the halved lemon and garlic, then roast for 1 hour 15 minutes, or until a meat thermometer inserted into the thickest part of the thigh reads 74 °C.
4| Transfer to a cutting board and let rest 10 minutes. Meanwhile, deglaze the pan with the stock and cook until reduced by half.
5| Carve and serve with the pan juices.
T1| Leftovers keep in the fridge for up to 3 days.
T2| Please note that you should not use sweet mayonnaise if you make a salad from the leftovers.''', '''B| Brathähnchen ist ein Sonntagsklassiker, der wenig Arbeit macht.
1| Den Backofen auf 200 °C vorheizen und einen Bräter mit Alufolie auslegen.
2| Das Hähnchen trocken tupfen, rundherum mit der Butter einreiben und kräftig mit Salz und Pfeffer würzen.
3| Die halbierte Zitrone und den Knoblauch in die Bauchhöhle füllen, dann 1 Stunde 15 Minuten braten, bis ein Fleischthermometer an der dicksten Stelle des Schenkels 74 °C anzeigt.
4| Auf ein Schneidebrett legen und 10 Minuten ruhen lassen. Inzwischen den Bratensatz mit der Brühe ablöschen und auf die Hälfte einkochen.
5| Tranchieren und mit dem Bratensaft servieren.
T1| Reste halten sich im Kühlschrank bis zu 3 Tage.
T2| Für einen Salat aus den Resten keine süße Mayonnaise verwenden.''')


def vorspann():
    return '<|turn>system\n' + SYSTEM + '<turn|>\n<|turn>user\n' + BEISPIEL[0] + '<turn|>\n<|turn>model\n' + BEISPIEL[1] + '<turn|>\n'


# ---------------- Quelltext ----------------
SPRACHLINK = re.compile(r'^\s*Cookbook:\S+\s*$|^\s*[a-z]{2,3}(?:-[a-z]+)?:\S')
FREMD = re.compile(r'[\u0400-\u04ff\u0590-\u08ff\u0980-\u0fff\u3040-\u9fff\uac00-\ud7af]')


def muell(t):
    """Verweise auf andere Wikibooks und Texte überwiegend in fremder Schrift"""
    return bool(SPRACHLINK.search(t)) or len(FREMD.findall(t)) > 0.3 * len(t.replace(' ', ''))


def englisch(t):
    """so geht die Zeile ans Modell: ohne Bildreste, mit metrischen Maßen"""
    t = re.sub(r'(?:File|Image):[^|]*?\.(?:jpe?g|png|gif|svg|webp)\|?', ' ', t, flags=re.I)
    return metric(re.sub(r'\s+', ' ', re.sub(r'\bCookbook:', '', t)).strip())


def zeilen(r):
    """[(Kennung, englischer Text)]: B Beschreibung, 1… Schritte, T1… Tipps; Zwischenüberschriften stehen in heads.tsv"""
    out = [('B', englisch(r['desc']))] if r.get('desc') and not muell(r['desc']) else []
    out += [(str(n + 1), englisch(x)) for n, x in enumerate(r['s']) if not x.startswith('#') and not muell(x)]
    return out + [('T%d' % (n + 1), englisch(x)) for n, x in enumerate(r['x']) if not x.startswith('#') and not muell(x)]


def summe(t):
    return hashlib.sha1(t.encode('utf8')).hexdigest()[:10]


MASS = (r'(?:g|kg|ml|cl|dl|l|EL|TL|Tassen?|Prisen?|Dosen?|Zehen?|Stücke?|Bund|Pck\.?|Päckchen|Packung(?:en)?|Scheiben?|große[rsn]?|kleine[rsn]?|mittelgroße[rsn]?|Spritzer|Schuss|'
        r'Handvoll|Gläser|Glas|Würfel|Stangen?|Zweige?|Blatt|Blätter|cm|etwa|ca\.)')


def zutaten(g):
    out = []
    for x in g:
        if x.startswith('#'): continue
        x = re.sub(r'\([^)]*\)', '', x); x = re.sub(r'^(?:[\d½¼¾⅓⅔⅛⅜.,/–\-\sx×]|(?:' + MASS + r')\b\.?)+', '', x).strip()
        x = re.split(r',| oder |;|:', x)[0].strip()
        if x and x.lower() not in [o.lower() for o in out]: out.append(x)
    return ', '.join(out)[:420]


def quelle():
    return json.load(gzip.open(SRC, 'rt', encoding='utf8'))


def fertig():
    if not os.path.exists(ZIEL): return {}
    return {j['i']: j['t'] for j in map(json.loads, gzip.open(ZIEL, 'rt', encoding='utf8'))}


def auftraege(ordner):
    src, da = quelle(), fertig(); os.makedirs(ordner, exist_ok=True)
    rec = {r['i']: r for f in te.chunk_files() for r in te.read_chunk(f)[1]}
    idx = json.loads(re.search(r'=\s*(\[.*\]);?\s*$', open(os.path.join(HERE, '..', 'data', 'web', 'index.js'), encoding='utf8').read(), re.S).group(1))
    foto, guete = {e[0] for e in idx if e[10]}, {e[0]: e[13] for e in idx}
    offen = [i for i, s in src.items() if i in rec and any(summe(t) not in da.get(i, {}) for _, t in zeilen(s))]
    random.Random(42).shuffle(offen); offen.sort(key=lambda i: -guete.get(i, 0)); J = collections.defaultdict(list)   # die Rezepte zuerst, die in den Listen oben stehen
    for i in offen:
        L = zeilen(src[i]); n = sum(len(t) for _, t in L)
        frage = 'Rezept: %s (%s)\nZutaten: %s\n' % (rec[i]['n'], src[i]['n'], zutaten(rec[i]['g'])) + '\n'.join('%s| %s' % x for x in L)
        J['%d_%s' % (1 if i in foto else 2, 'kurz' if n <= 1500 and len(L) <= 26 else 'lang')].append(
            {'id': i, 'p': '<|turn>user\n' + frage + '<turn|>\n<|turn>model\n', 'a': L[0][0] + '|', 'max': int(n / 2.6 + len(L) * 4 + 60)})
    open(os.path.join(ordner, 'vorspann.txt'), 'w', encoding='utf8').write(vorspann())
    for k in ('1_kurz', '1_lang', '2_kurz', '2_lang'):
        with open(os.path.join(ordner, 'auftrag_%s.jsonl' % k), 'w', encoding='utf8') as fh:
            for j in J[k]: fh.write(json.dumps(j, ensure_ascii=False) + '\n')
    print(len(offen), 'Rezepte offen', {k: len(v) for k, v in sorted(J.items())})


ZEILE = re.compile(r'(B|\d+|T\d+)\|\s*(.*)$')


def sammeln(ordner):
    """Antworten den englischen Zeilen zuordnen; unvollständige Antworten bleiben offen"""
    src, da = quelle(), fertig(); C = collections.Counter(); frage = {}
    for f in sorted(glob.glob(os.path.join(ordner, 'auftrag_*.jsonl')) + glob.glob(os.path.join(ordner, 'job_*.jsonl'))):
        for z in open(f, encoding='utf8'):
            j = json.loads(z); q = j['p'].split('<|turn>user\n')[1].split('<turn|>')[0].split('\n')[2:]
            frage.setdefault(j['id'], []).append([m.groups() for m in map(ZEILE.match, q) if m])
    for f in sorted(glob.glob(os.path.join(ordner, 'antwort_*.jsonl')) + glob.glob(os.path.join(ordner, 'llm_*.jsonl'))):
        for z in open(f, encoding='utf8'):
            try: j = json.loads(z)
            except ValueError: continue                                          # abgebrochene letzte Zeile
            i = j['id']
            if i not in src: C['nicht mehr vorhanden'] += 1; continue
            L = [ZEILE.match(x) for x in j['r'].split('\n') if x.strip()]
            for q in frage.get(i, []):
                if j['e'] == 'ok' and all(L) and [m.group(1) for m in L] == [k for k, _ in q] and all(m.group(2).strip() for m in L):
                    da.setdefault(i, {}).update({summe(e): m.group(2).strip() for (_, e), m in zip(q, L)}); C['übernommen'] += 1; break
            else: C['unvollständig'] += 1; print('unvollständig:', i, j['e'])
    for i in list(da):                                                           # nur behalten, was noch gebraucht wird
        S = {summe(t) for _, t in zeilen(src[i])} if i in src else ()
        da[i] = {k: v for k, v in da[i].items() if k in S}
        if not da[i]: del da[i]
    with gzip.GzipFile(ZIEL, 'wb', mtime=0) as fh:
        for i in sorted(da): fh.write((json.dumps({'i': i, 't': da[i]}, ensure_ascii=False) + '\n').encode('utf8'))
    voll = sum(all(summe(t) in da.get(i, {}) for _, t in zeilen(s)) for i, s in src.items())
    print(dict(C), '·', voll, 'von', len(src), 'Rezepten vollständig übersetzt')


# ---------------- Nachbearbeitung ----------------
GEFAESS = r'(?:[A-ZÄÖÜ][a-zäöüß]*(?:schüssel|topf|töpfchen|form|formen|pfanne|dose|beutel|glas|gläser|bräter|kasserolle|blech|krug|behälter|kanne)|Schüssel|Topf|Form|Pfanne|Dose|Beutel|Glas|Gläser|Bräter|Kasserolle|Krug|Kanne|Behälter|Dutch Oven)'
SCHLUSS = r'(?:(?:Einfach |Dann |Und )?(?:[Gg]enie(?:ß|ss)en|Guten Appetit|Viel Spaß(?: beim \w+)?|Lasst? es (?:dir|euch|Ihnen)? ?schmecken|Bon [Aa]pp[ée]tit))[^\w]*'
REGELN = [(re.compile(a), b) for a, b in [
    (r'\s+', ' '), (r'[*_]{1,3}(?=\S)|(?<=\S)[*_]{1,3}', ''),
    (r'(\d)\s?mL\b', r'\1 ml'), (r'(\d)\s?L\b', r'\1 l'), (r'(\d)(ml|cl|dl|g|kg|cm|mm|EL|TL)\b(?!-)', r'\1 \2'), (r'(\d)\s*°\s*C\b', r'\1 °C'), (r'\bcirca\b', 'etwa'),
    (r'(\d)\s*[xX×]\s*(?=\d)', r'\1 x '), (r'(?<=\d)\.(?=\d{1,2}\s?(?:cm|mm|ml|cl|dl|l|kg|g|EL|TL|Tassen?|Liter|Stunden?|Minuten?)\b)', ','),
    (r'(?<![\d\-–.,/])(\d+(?:,\d+)?|[½¼¾⅓⅔⅛]) ?- ?(\d+(?:,\d+)?|[½¼¾⅓⅔⅛])(?![\d\-–/]|,\d| ?-)', r'\1–\2'),
    (r'(?<![\d–x] )(?<![\d,–])(\d+(?:,\d+)?) (l|ml|cm|g|kg)[ -](' + GEFAESS + r')\b', r'\1-\2-\3'),
    (r'(\d+(?:,\d+)? x \d+(?:,\d+)?(?: x \d+(?:,\d+)?)?) cm (' + GEFAESS + r')\b', r'\2 (\1 cm)'),
    (r'\bHalbfett(?:-?[Mm]ilch|-?[Ss]ahne)?\b', 'Kaffeesahne'), (r'\bHalf[- ](?:and|&)[- ][Hh]alf\b', 'Kaffeesahne'),
    (r'\btoastieren\b', 'toasten'), (r'\btoastiert', 'getoastet'), (r'\btoastige', 'getoastete'), (r'\bangetoastet', 'getoastet'), (r'\bablöscht\b', 'abgelöscht'), (r'\b([Kk])nusig', r'\1nusprig'),
    (r'\bSeller\b', 'Sellerie'), (r'\bUngarzt', 'Ungegart'), (r'\b([Kk])lumpentbildung', r'\1lumpenbildung'), (r'\bKängurfleisch', 'Kängurufleisch'), (r'\bzerzupf', 'zerpflück'),
    (r'\bzu (um|ein|aus|ab|an|auf|unter|zu|vor|durch|über|weg|nach|bei|mit|her|hin|hinein|heraus)(rühren|legen|geben|gießen|schneiden|drücken|kochen|streichen|fügen|bereiten|backen|decken|tropfen|heizen|mengen|heben)\b', r'\1zu\2'),
    (r'\b([Dd]as|[Ee]in) Toast\b(?!brot)', lambda m: {'das': 'den Toast', 'Das': 'Der Toast', 'ein': 'ein Toast', 'Ein': 'Ein Toast'}[m.group(1)]),
    (r'\b([Ee])in eingeführter? Holz', r'\1in hineingestecktes Holz'), (r'\büber (weißen|gekochten|heißen|gedämpften|braunen) Reis servieren', lambda m: 'auf ' + m.group(1)[:-1] + 'm Reis servieren'),
    (r'\büber Reis servieren', 'auf Reis servieren'), (r'\bÜber Reis servieren', 'Auf Reis servieren'), (r'\bdie Hitze aus(?:schalten|machen)', 'den Herd ausschalten'), (r'\bDie Hitze aus(?:schalten|machen)', 'Den Herd ausschalten'),
    (r'\bvon der (?:Hitze|Herdplatte|Flamme) nehmen', 'vom Herd nehmen'), (r'\bVon der (?:Hitze|Herdplatte|Flamme) nehmen', 'Vom Herd nehmen'), (r'\bvon der Hitze genommen', 'vom Herd genommen'),
    (r'\b([Dd])ie Hitze auf hoch (?:stellen|erhöhen|drehen|schalten)', r'\1ie Hitze hochstellen'), (r'\b([Dd])ie Hitze auf (?:mittel|mittlere Stufe)(?:hoch)? (stellen|reduzieren|erhöhen|senken)', r'\1ie Hitze auf mittlere Stufe \2'),
    (r'\b([Dd])ie Hitze auf niedrig (stellen|reduzieren|senken)', r'\1ie Hitze auf kleine Stufe \2'), (r'\b(Minuten?|Stunden?|Sekunden)( (?:lang )?\w+en) oder bis (?!zu\b|\d)', r'\1\2, bis '), (r'\bkleine(n?) Stückchen\b', r'kleine\1 Stücke'),
    (r'\b([Dd])ie ((?:\w+en )?)Eiweiß\b', r'\1ie \2Eiweiße'), (r'\b([Dd])ie ((?:\w+en )?)Eigelb\b', r'\1ie \2Eigelbe'), (r'\bden ((?:\w+en )?)Eigelb\b', r'den \1Eigelben'), (r'\bden ((?:\w+en )?)Eiweiß\b', r'den \1Eiweißen'),
    (r'"([^"]{1,160})"', r'„\1“'), (r'“([^“”„]{1,160})”', r'„\1“'), (r'„([^“”„"]{1,160})["”]', r'„\1“'), (r"(?<=\w)['`´](?=s\b)", '’'),
    (r'\s+([,;.!?)])', r'\1'), (r'\(\s+', '('), (r'([.!?])\1+(?!\.)', r'\1'), (r',,+', ','),
]]
# „Food Processor“ bleibt oft stehen; mit dem Wort wechselt auch das Geschlecht
FP = r'[Ff]ood[ -]?[Pp]ro\w*s+ors?\b(?:-Schüssel)?'
MIXER = r'((?:Stand|Hochleistungs|Stab)?[Mm]ixer|Blender|Mörser|Pürierstab)'
KUECHE = [(re.compile(a), b) for a, b in [
    (r'\b([Ii])m ' + MIXER + r' oder ' + FP, r'\1m \2 oder in der Küchenmaschine'), (r'\beinem ' + MIXER + r' oder ' + FP, r'einem \1 oder einer Küchenmaschine'),
    (r'\bdem ' + MIXER + r' oder ' + FP, r'dem \1 oder der Küchenmaschine'), (r'\b(einen|ein) ' + MIXER + r' oder ' + FP, r'\1 \2 oder eine Küchenmaschine'), (r'\b(den|der) ' + MIXER + r' oder ' + FP, r'\1 \2 oder die Küchenmaschine'),
    (r'\b([Ii])m (?:\w+en )?' + FP, r'\1n der Küchenmaschine'), (r'\b([Vv])om ' + FP, r'\1on der Küchenmaschine'), (r'\b([Zz])um ' + FP, r'\1ur Küchenmaschine'),
    (r'\b([Ee])ine[ms] ((?:\w+en )?)' + FP, r'\1iner \2Küchenmaschine'), (r'\b([Ee])inen (\w+)en ' + FP, r'\1ine \2e Küchenmaschine'), (r'\b([Ee])in(?:en)? ' + FP, r'\1ine Küchenmaschine'),
    (r'\b(?:dem|des) ' + FP, 'der Küchenmaschine'), (r'\bDen ' + FP, 'Die Küchenmaschine'), (r'\bden ' + FP, 'die Küchenmaschine'), (r'\b([Dd])er ' + FP, r'\1ie Küchenmaschine'),
    (FP, 'Küchenmaschine'),
]]
SIE = re.compile(r'(^|[.!?:]\s+)Sie (?=(?:in|im|ins|mit|durch|auf|aus|an|am|bei|für|gut|dann|unter|über|nach|vor|von|vorsichtig|leicht|sofort|zu|zum|zur|ohne|gründlich|fein|grob|warm|kalt|heiß|gleichmäßig|langsam|erneut|wieder|nicht|etwa|\d)\b)([a-zäöü\d])')


def striche(t):
    """Gedankenstriche auflösen: eingeschobene Teile in Klammern oder Kommas, sonst Doppelpunkt oder Komma"""
    out = []
    for s in re.split(r'(?<=[.!?])\s+(?=[A-ZÄÖÜ„(])', t):
        s = re.sub(r'(?<=\S)\s*[—―]\s*(?=\S)|\s+[–-]{1,2}\s+(?=\S)', ' – ', s)
        n = s.count(' – ')
        if n == 2:
            a, b, c = s.split(' – '); s = a + (' (' + b.strip(' ,') + ') ' + c if re.search(r',| und .* und ', b) or c[:1] in ',.;' else ', ' + b + ', ' + c); s = re.sub(r'\) ([,.;:!?])', r')\1', s); s = re.sub(r', ([,.;:])', r'\1', s)
        elif n:
            T = s.split(' – '); s = T[0]
            for b in T[1:]:
                if re.match(r'(?:er|sie|es|dies|das|man|diese|dieser|dieses) (?:ist|sind|war|hat|haben|wird|werden|kann|können|soll|sollte|sollten|muss|müssen|lässt|lassen|schmeckt|passt|macht|gibt|braucht)\b', b): s += '. ' + b[:1].upper() + b[1:]; continue
                s += (': ' if re.match(r'[A-ZÄÖÜ„\d]', b) or re.search(r', [^,]+ (?:und|oder) ', b) and ':' not in s else ', ') + b
        out.append(s)
    return ' '.join(out)


def glatt(de, en='', kennung='1'):
    """Schreibweise vereinheitlichen und wiederkehrende Fehler des Modells beheben; leeres Ergebnis: Zeile entfällt"""
    t = de
    for rx, b in REGELN + KUECHE: t = rx.sub(b, t)
    if kennung != 'B' or re.search(SCHLUSS + '$', t): t = re.sub(r'(?:^|(?<=[.!?…])\s+|[,;:]?\s+und\s+(?=[Gg]enie))' + SCHLUSS + r'$', '', t)
    if kennung != 'B': t = SIE.sub(lambda m: m.group(1) + m.group(2).upper(), t)
    t = striche(t).strip(' ,;:')
    if t and t[-1] not in '.!?…:)“': t += ':' if en[-1:] == ':' else '.' if en[-1:] in tuple('.!?') or len(t.split()) > 7 else ''
    return t[:1].upper() + t[1:]


_K = _D = _H = None


def korrekturen():
    """korrekturen.tsv: Kennung TAB falsch TAB richtig; Kennung ist ein Rezept, eine Zeile (wb-en-12/3, dann auch „=“ für die ganze Zeile) oder * für alle"""
    global _K
    if _K is None:
        _K = collections.defaultdict(list)
        if os.path.exists(KORR):
            for z in open(KORR, encoding='utf8'):
                p = z.rstrip('\n').split('\t')
                if len(p) in (2, 3) and not z.startswith('#'): _K[p[0]].append((p[1], p[2] if len(p) == 3 else ''))
    return _K


def fassen(i, de, en, k):
    K = korrekturen(); eigene = K.get(i + '/' + k, []) + K.get(i, [])
    for a, b in eigene:
        if a == '=': return b
        if a != 'ok': de = de.replace(a, b)
    t = glatt(de, en, k)
    for a, b in K.get('*', []): t = re.sub(a, b, t)
    for a, b in eigene: t = t.replace(a, b) if a != 'ok' and a not in b else t
    return t


def deutsch(i, s):
    """(Schritte, Tipps, Beschreibung) für den englischen Quelltext s, oder None, solange noch Zeilen fehlen"""
    global _D, _H
    if _D is None: _D, _H = fertig(), te.load('heads.tsv')
    d = _D.get(i)
    if not d: return None
    out = {'s': [], 'x': [], 'desc': ''}
    for fld in ('s', 'x'):
        for n, x in enumerate(s[fld]):
            if x.startswith('#'): out[fld].append('#' + _H.get(x[1:], x[1:])); continue
            if muell(x): continue
            e = englisch(x); t = d.get(summe(e))
            if t is None: return None
            t = fassen(i, t, e, str(n + 1) if fld == 's' else 'T%d' % (n + 1))
            if t: out[fld].append(t)
    if s.get('desc') and not muell(s['desc']):
        e = englisch(s['desc']); t = d.get(summe(e))
        if t is None: return None
        out['desc'] = fassen(i, t, e, 'B')
    while out['s'] and out['s'][-1].startswith('#'): out['s'].pop()                # Überschrift ohne Schritt
    return (out['s'], out['x'], out['desc']) if any(not x.startswith('#') for x in out['s']) else None


# ---------------- Prüfung ----------------
ENGL = re.compile(r"\b(?:the|and|with|until|or|of|for|to|from|your|you|this|that|into|over|add|heat|cook|are|cups?|tbsp|tsp|lbs?|oz|inch(?:es)?|bowl|baking|sauce pan|skillet|stir|bake|boil)\b")
ZAHL = re.compile(r'\d+(?:[.,]\d+)?|[½¼¾⅓⅔⅛⅜⅝⅞]')
WORTZAHL = dict(zip('one two three four five six seven eight nine ten twelve half quarter third'.split(), '1 2 3 4 5 6 7 8 9 10 12 ½ ¼ ⅓'.split()))
DEUTSCHZAHL = [('1', r'\bein(?:e|en|er|em|es|mal)?\b|\berste'), ('2', r'\b(?:zwei|beide|zweite|doppelt)'), ('3', r'\bdr(?:ei|itte)'), ('4', r'\bvier'), ('5', r'\bfünf'), ('6', r'\bsechs'), ('7', r'\bsieb'), ('8', r'\bacht'), ('9', r'\bneun'), ('10', r'\bzehn'), ('12', r'\bzwölf|\bDutzend'),
               ('½', r'\b(?:halb|Hälfte|anderthalb)'), ('⅓', r'Drittel'), ('⅔', r'Drittel'), ('¼', r'\bViertel'), ('¾', r'dreiviertel|drei Viertel'), ('⅛', r'\bAchtel')]


def zahlen(t):
    return collections.Counter(x.replace(',', '.').lstrip('0') for x in ZAHL.findall(re.sub(r'(?<=\d)[.,](?=\d{3}\b)', '', t)))


def fehler(en, de, k):
    out = []
    fehlt = zahlen(en) - zahlen(de); neu = zahlen(de) - zahlen(en)
    for z, rx in DEUTSCHZAHL:
        if fehlt.get(z) and re.search(rx, de, re.I): del fehlt[z]
    if fehlt: out.append('Zahl fehlt: ' + ' '.join(fehlt))
    for z in list(neu):
        if any(WORTZAHL.get(w) == z for w in re.findall(r'[a-z]+', en.lower())): del neu[z]
    if neu: out.append('Zahl neu: ' + ' '.join(neu))
    if len(en) > 25 and not 0.55 < len(de) / len(en) < 2.1: out.append('Länge %.2f' % (len(de) / len(en)))
    r = ENGL.findall(re.sub(r'„[^“]*“|\([^)]*\)', '', de))
    if len(r) > 1 or r and k != 'B': out.append('englisch: ' + ' '.join(r))
    if FREMD.search(de) and not FREMD.search(en): out.append('fremde Schrift')
    if re.search(r'\b(\w{4,}(?: \w+){2,5})\W+\1\b', de): out.append('Wiederholung')
    return out


def alle():
    src, da = quelle(), fertig()
    for i in sorted(da):
        for k, e in zeilen(src.get(i, {'s': [], 'x': []})):
            if summe(e) in da[i]: yield i, k, e, fassen(i, da[i][summe(e)], e, k)


def main():
    a = sys.argv[1:]
    if a[:1] == ['auftraege']: auftraege(a[1])
    elif a[:1] == ['sammeln']: sammeln(a[1])
    elif a[:1] == ['zeilen']:
        with open(a[1], 'w', encoding='utf8') as fh:
            for i, k, e, d in alle(): fh.write('%s/%s\t%s\t%s\n' % (i, k, d, e))
    elif a[:1] == ['pruefen']:
        n = 0
        for i, k, e, d in alle():
            f = fehler(e, d, k) if d else []
            if f: n += 1; print('%s/%s  %s\n   %s\n   %s' % (i, k, '; '.join(f), e, d))
        print(n, 'verdächtige Zeilen')
    else: print(__doc__)


if __name__ == '__main__':
    main()
