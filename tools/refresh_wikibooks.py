#!/usr/bin/env python3
"""Liest die Wikibooks-Rezepte neu ein, ohne IDs, Fotos oder Übersetzungen zu verlieren.

  python3 tools/refresh_wikibooks.py CACHE --laden    Wikitext aller verwendeten Seiten nach CACHE/de.json und CACHE/en.json holen
  python3 tools/refresh_wikibooks.py CACHE            Wikitext neu auswerten und in data/web übernehmen

Übernommen werden Kategorie, Land, Portionen, Zeit, Schwierigkeit, Ernährungsform, Geräte und Zutaten (englische Zutaten
übersetzt translate_en.py). Der englische Originaltext liegt danach nach ID geordnet in tools/translations/en_src.json.gz.
Zubereitung, Beschreibung und Tipps englischer Rezepte bleiben stehen, bis translate_llm.py eine Übersetzung einträgt.
Danach laufen lassen: node tools/compute_prices.js && node tools/compact_index.js && node tools/build_search.js && node tools/release.js
"""
import collections, concurrent.futures as cf, gzip, json, os, re, sys, time, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import import_wikibooks as wb
import translate_en as te
from diet import diet
import kategorie
import lektorat, translate_llm as llm

WEB = os.path.join(HERE, '..', 'data', 'web')
SRC = os.path.join(HERE, 'translations', 'en_src.json.gz')
UA = 'KochatlasImageMatcher/1.0 (recipe app; low-volume batch)'

# Nicht im Familienkochbuch: leere Vorlagen, Rezepte mit Cannabis, geschützte Tiere, Hund, Plazenta, reine Technikseite
# Portionen und Stückzahl aus dem Fließtext der Seite („für 18 Stück“), die der Parser nicht zuordnet: ID → (Portionen, Stück oder 0)
MENGE = {'wb-de-27': (18, 18), 'wb-de-160': (12, 0), 'wb-de-190': (8, 8), 'wb-de-195': (16, 16), 'wb-de-212': (10, 40), 'wb-de-215': (4, 0), 'wb-de-248': (2, 0), 'wb-de-333': (6, 12), 'wb-de-349': (25, 25),
         'wb-de-350': (9, 36), 'wb-de-358': (15, 15), 'wb-de-409': (12, 24), 'wb-de-414': (16, 0), 'wb-de-451': (4, 0), 'wb-de-461': (10, 10), 'wb-de-462': (5, 20), 'wb-de-498': (12, 12), 'wb-de-511': (18, 18),
         'wb-de-515': (20, 20), 'wb-de-551': (10, 0), 'wb-de-579': (4, 0), 'wb-de-582': (3, 0), 'wb-de-608': (8, 15), 'wb-de-633': (5, 0), 'wb-de-641': (9, 35)}
RAUS = {'wb-de-311', 'wb-de-450', 'wb-de-606', 'wb-en-1160', 'wb-en-2600', 'wb-en-3758', 'wb-en-2062', 'wb-en-2052', 'wb-en-979',
        'wb-en-3620', 'wb-en-2270', 'wb-en-3436', 'wb-en-3188', 'wb-en-3189', 'wb-en-3812', 'wb-en-3694', 'wb-en-714'}
# Heute übliche Namen; Tippfehler und Kleinschreibung aus der Quelle stehen in translations/namen_de.tsv
NAME = {'wb-de-371': 'Schokohupf mit Schlagobers', 'wb-de-599': 'Vegetarisches Paprikaschnitzel'}
NAMEN_DE = dict(z.rstrip('\n').split('\t') for z in open(os.path.join(HERE, 'translations', 'namen_de.tsv'), encoding='utf8') if '\t' in z)

# ---------------- Zeit schätzen, wenn die Quelle keine nennt ----------------
DUR = re.compile(r'(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|—|to|bis|or|oder)\s*(\d+(?:[.,]\d+)?))?\s*(?:more |weitere |additional )?(days?|tage?n?|hours?|hrs?\.?|stunden?|std\.?|h\b|minutes?|mins?\b\.?|minuten?|min\b\.?)', re.I)
WORTE = {'half an hour': 30, 'an hour': 60, 'one hour': 60, 'two hours': 120, 'overnight': 600, 'over night': 600, 'über nacht': 600,
         'halbe stunde': 30, 'eine stunde': 60, 'a few minutes': 4, 'several minutes': 6, 'einige minuten': 4, 'several hours': 240, 'zwei stunden': 120, 'few hours': 180}
SCHNELL = {'getraenke', 'fruehstueck', 'salate', 'saucen', 'snacks'}


def guess_time(r):
    """Minuten aus den Zeitangaben der Schritte plus Handgriffe. An 1.683 Rezepten mit bekannter Zeit geeicht: Median trifft, 60 % liegen im Bereich ×/÷ 1,67."""
    s, schritte = 0, [x for x in r['s'] if x[0] != '#']
    for x in schritte:
        y = x.lower()
        for m in DUR.finditer(y):
            if re.search(r'(keeps?|store|lasts?|up to|haltbar|hält|aufbewahr)[^.]{0,40}$', y[:m.start()]): continue
            a = float(m.group(1).replace(',', '.')); b = float(m.group(2).replace(',', '.')) if m.group(2) else a
            v = (a + b) / 2 * {'d': 1440, 't': 1440, 'h': 60, 's': 60}.get(m.group(3)[0], 1)
            s += v * (2 if re.search(r'^\s*(per side|on each side|each side|pro seite)', y[m.end():]) else 1)
        s += next((v for k, v in WORTE.items() if k in y), 0)
    n = sum(1 for g in r['g'] if g[0] != '#')
    t = max(5, .7 * min(s, 2880) + 1.2 * n + 1.2 * len(schritte) + 4) / (1.25 if r['c'] in SCHNELL else 1)
    step = 5 if t <= 60 else 15 if t <= 180 else 30 if t <= 480 else 60
    return max(5, int(round(t / step)) * step)


# ---------------- deutsche Zutatenzeilen vereinheitlichen ----------------
DE_UNITS = [(r'(?:gr\.?|gramm)', 'g'), (r'(?:kilogramm|kilo)', 'kg'), (r'(?:liter|ltr\.?|lt\.)', 'l'), (r'milliliter', 'ml'),
            (r'(?:e[sß]s?l[oö]ffel|e[sß]s?l\.?)', 'EL'), (r'(?:teel[oö]ffel|teel\.?)', 'TL'), (r'(?:messerspitzen?|ms\.)', 'Msp.'), (r'(?:päck\.|pkg\.?|pck|päckch\.)', 'Pck.')]
BRUCH = {'1/2': '½', '1/4': '¼', '3/4': '¾', '1/3': '⅓', '2/3': '⅔', '1/8': '⅛'}


ALT = [(r'\bNuß', 'Nuss'), (r'nuß\b', 'nuss'), (r'nuß(?=mehl|creme|öl|kern)', 'nuss'), (r'\bNußnugat', 'Nussnugat'), (r'\bGuß\b', 'Guss'), (r'guß\b', 'guss'), (r'\bEßl', 'Essl'), (r'\bSpeisestaerke', 'Speisestärke'),
       (r'\bWorcester Sauce', 'Worcestersauce'), (r'\b[Cc]reme [Ff]ra[iî]che', 'Crème fraîche'), (r'\bPepperoni\b', 'Peperoni'), (r'\bMagarine', 'Margarine'), (r'\bMozarella', 'Mozzarella'), (r'\bSoya-?[Ss]au?[cs]?ce\b', 'Sojasauce'), (r'Hühnerbrühe-Powder', 'Hühnerbrühpulver'), (r'all-purpose-Mehl', 'Mehl'),
       (r'\bKnoblauchezehe', 'Knoblauchzehe'), (r'\bmittgroße', 'mittelgroße'), (r'^[\d⅓¼½/]+ cups? (.*) \((\d+) ?g\)$', r'\2 g \1'), (r'^4 cups Wasser$', '950 ml Wasser'), (r'\bTablespoons?\b', 'EL'), (r'\bn\. ?B\.', 'nach Belieben')]


def gross(x):
    '''Großer Anfangsbuchstabe, außer bei Mengenwörtern, die wie eine Zahl gelesen werden („etwas Salz“, „eine Prise“).'''
    return x if re.match(r'(?:ca|etwa|circa|etwas|evtl|eventuell|ein|eine|einen|einer|eines|einige|zwei|drei|vier|halbe|halber|knapp|gut|je|pro|nach|ggf|optional|wenig|viel|div|diverse|reichlich|nochmal|weitere|ausreichend|zum|zur|für|g|kg|ml|l)\b', x) else x[:1].upper() + x[1:]


# Alte Rechtschreibung und Schreibweise in deutschen Fließtexten
SZ = re.compile(r'\b([Dd]a|[Mm]u|[Mm]ü|[Pp]a|[Ll]ä|[Ll]a|[Nn]a|[Bb]i|[Gg]ewi|[Vv]erla|[Üü]berla|[Ee]|[Ff]a|[Gg]epre|[Pp]re|[Aa]npa|[Vv]erge|[Ff]ri|[Ii]|[Mm]i|[Aa]ufpa)ß(?=(?:t|te|ten|test|chen|lich|löffel\w*|bar\w*|sen)?\b)')
WORTE_DE = [(r'\b(\w*(?:Nu|Gu|Schu|Schlu|Imbi|Bi|Genu|Flu|Übergu|Absch?lu))ß\b', r'\1ss'), (r'\bNuß', 'Nuss'), (r'\bEß', 'Ess'), (r'\bSoya', 'Soja'), (r'\beinrühen\b', 'einrühren'), (r'\bserviert erden\b', 'serviert werden'), (r'\bCrumpets with prunes and cream\.', 'Crumpets schmecken auch mit Pflaumen und Sahne.')]


# Schritte, die in Wahrheit Zwischenüberschriften sind, und Zeilen ohne Inhalt
KOPF_DE = set('''Der Teig|Die Äpfel|Braten|Biskuitteig|Füllung|Farfalle|Käsesauce|Für den gegrillten Spargel|Für die Tomaten-Salsa|Optional|Fondant|Creme|Teig|Soße Bolognese|Béchamelsoße|Lasagne|Vorbereitung der Auberginen|
Braten der Auberginen|Beigabe der Tomaten und Gewürze|Zugabe des Käses|Die Béchamelsauce|Das Zusammenfügen in der Form|Für den Keks|Für die Schlagsahne|Montage|Varianten|Kuchenboden|Kuchenbelag|Streusel|Backen|Aprikosen|Währenddessen'''.replace('\n', '').split('|'))
LEER_DE = re.compile(r'(?:guten appetit|et voil[àa]|genießen sie ihr essen|fertig|originalrezept|lasst? es (?:euch|dir) schmecken)[^\w]*$', re.I)


def schritte_de(L):
    return ['#' + x if x.rstrip(':') in KOPF_DE else '#Gleichzeitig' if x == 'GLEICHZEITIG' else x for x in L if not LEER_DE.match(x)]


VERWEIS = re.compile(r'(?:Dänisches |Schwedisches )?Rezept: Kochbuch/.*$|\s*,?\s*siehe auch Kochbuch/ (?:saurer Linseneintopf|Eierpfannkuchen)|\s*Siehe dazu den Wikipedia-Artikel \W\w+\W\.|\s*Eine ausführliche Beschreibung des Begriffes finden Sie bei Wikipedia\.?|\s*(?:[;:]-?\)|😊)|\s*Guten Appetit!$')
WEG_DE = re.compile(r'^Kochbuch/|\[\[|https?://|für eine kurze Einleitung mit|findet man im Rezept .* in diesem Kochbuch')


def text_de(x):
    if not x or x.startswith('#'): return x
    x = VERWEIS.sub('', x)
    if not x.strip() or WEG_DE.search(x): return ''
    for a, b in WORTE_DE: x = re.sub(a, b, x)
    x = SZ.sub(r'\1ss', x); x = re.sub(r'\b([Ll])äß(?=t\b)', r'\1äss', x)
    x = re.sub(r'([\d½¼¾⅓⅔])\s*(?:-|–)\s*(?=[\d½¼¾⅓⅔])', r'\1–', x)
    x = re.sub(r'(\d)\s*[°º](?:\s*C\b|\s*Grad(?: C(?:elsius)?)?\b)?(?!\s*(?:F\b|gedreht|dreh|wend))', r'\1 °C', x); x = re.sub(r'(\d)\s*(?:Grad(?: C(?:elsius)?)?|C°)(?!\w|\s*(?:gedreht|dreh|wend))', r'\1 °C', x)
    x = re.sub(r'(\d)\s*(?:[Mm]in\b\.?|[Mm]ins\b|[Mm]inuten\b)', r'\1 Minuten', x); x = re.sub(r'\b1 Minuten\b', '1 Minute', x); x = re.sub(r'(\d)\s*[Ss]td\b\.?', r'\1 Stunden', x); x = re.sub(r'(?<![\d,.–])1 Stunden\b', '1 Stunde', x)
    x = re.sub(r'(\d)(g|kg|ml|cl|dl|cm|mm)\b(?!-)', r'\1 \2', x); x = re.sub(r'„([^“"]{1,80})"', r'„\1“', x); x = re.sub(r'"([^"]{1,140})"', r'„\1“', x)
    x = re.sub(r'(?<![\d/])(?:(\d+)\s+)?(1/2|1/4|3/4|1/3|2/3|1/8)(?![\d/])(?! ?[lL]iter-)', lambda m: (m.group(1) or '') + BRUCH[m.group(2)], x)
    x = ML.sub(lambda m: LOEFFEL[m.group(1)] + ' ' + m.group(2), x)
    x = re.sub(r'(?<=[a-zäöüß]),(?=[A-Za-zÄÖÜäöü])', ', ', x); x = re.sub(r'(?<=[a-zäöüß]{3})([.!])(?=[A-ZÄÖÜ])', r'\1 ', x)
    x = re.sub(r'\s+([,;.!?)])', r'\1', x); x = re.sub(r'\(\s+', '(', x); x = re.sub(r'\s+', ' ', x).strip()
    return x[:1].upper() + x[1:]


LOEFFEL = {'5': '1 TL', '10': '2 TL', '15': '1 EL', '30': '2 EL'}
ML = re.compile(r'(?<![\d,–.])(5|10|15|30) ?m[lL] (?=(Zimt|Backpulver|Vanilleextrakt|Salz|Natron)\b)(?:Zimt|Backpulver|Vanilleextrakt|Salz|Natron)')


def clean_de(x):
    if x.startswith('#'): return x
    if re.match(r'(?:g|kg|ml|EL|TL|l|Pck\.?) ?= ?[A-Z]|[….]+$', x): return ''        # Erklärung der Abkürzungen
    if re.fullmatch(r'\(?(?:optional|wahlweise|nach Belieben)\)?:?', x, re.I): return '#' + x.strip('():').capitalize()
    x = re.sub(r'\bÖL\b', 'Öl', x)
    x = re.sub(r'^Zutat \d+\s*:\s*', '', x)
    for a, b in ALT: x = re.sub(a, b, x)
    x = re.sub(r'(?<![\d/])3/8(?=\s*l)', '⅜', x)
    x = ML.sub(lambda m: LOEFFEL[m.group(1)] + ' ' + m.group(2), x)
    x = re.sub(r'([½¼¾⅓⅔⅛])\s*-\s*(?=[\d½¼¾⅓⅔⅛])', r'\1–', x); x = re.sub(r'(?<![\d.])(\d)\.(\d)(?=\s*(?:-|–|bis)\s*\d+(?:[.,]\d)?\s*(?:g|kg|l|ml|dl|cl|EL|TL)\b)', r'\1,\2', x)
    x = re.sub(r'\bEi\(er\)', 'Eier', x); x = re.sub(r'\bSt\. Vollei\b', 'Eier', x)
    x = re.sub(r'(\d)(g|kg|ml|cl|dl|EL|TL)\b(?!-)', r'\1 \2', x); x = re.sub(r'(\d) ?(g|ml)-(?=[A-Z])', r'\1-\2-', x); x = re.sub(r'^z\. ?B\.', 'Zum Beispiel', x)
    x = re.sub(r'\bEl\b\.?|\bEL\.|\bEssl\.', 'EL', x); x = re.sub(r'\bTl\b\.?|\bTL\.|\bTeel\.', 'TL', x)
    x = re.sub(r'\s+([,;.)])', r'\1', x); x = re.sub(r'\(\s+', '(', x); x = re.sub(r'(?<=[a-zäöüß]),(?=[A-Za-zÄÖÜäöü])', ', ', x); x = re.sub(r'[,;:]$', '', x.strip())
    if len(x) < 60 and re.search(r'(?:[a-zäöüß]{5}|Salz|Mehl|Zimt|Reis|Käse|Hefe|Wein|Eier|\))\.$', x): x = x[:-1]
    x = re.sub(r'(?<![\d/])(?:(\d+)\s+)?(1/2|1/4|3/4|1/3|2/3|1/8)(?![\d/])', lambda m: (m.group(1) or '') + BRUCH[m.group(2)], x)
    x = re.sub(r'^(\d+)\s*(g|ml|kg|EL|TL)\s*(?:-|–|bis)\s*(?=\d+\s*\2\b)', r'\1–', x)
    x = re.sub(r'(\d)\s*-\s*(?=\d)', r'\1–', x); x = re.sub(r'^([\d½¼¾⅓⅔⅛,]+) bis (?=[\d½¼¾⅓⅔⅛]+ )', r'\1–', x)
    x = re.sub(r'^(\d+(?:,\d+)?)\s*dag\b', lambda m: str(round(float(m.group(1).replace(',', '.')) * 10)) + ' g', x)
    x = re.sub(r'^([\d½¼¾⅓⅔⅛,– ]*[\d½¼¾⅓⅔⅛])\s*(L|mL|Ml|P\.|kl\.|mittelgr\.|gr\.(?=\s[A-ZÄÖÜ]\w+n\b))(?=\s)', lambda m: m.group(1) + ' ' + {'L': 'l', 'mL': 'ml', 'Ml': 'ml', 'P.': 'Pck.', 'kl.': 'kleine', 'mittelgr.': 'mittelgroße'}.get(m.group(2), 'g'), x)
    x = re.sub(r'(\d)\.(?=\d{1,2}\s*(?:g|kg|l|ml|EL|TL|liter)\b)', r'\1,', x, flags=re.I)
    for rx, u in DE_UNITS:
        x = re.sub(r'^((?:ca\.?|etwa|circa)?\s*[\d½¼¾⅓⅔⅛][\d½¼¾⅓⅔⅛.,–\s]*(?:bis\s+[\d½¼¾⅓⅔⅛,]+\s*)?(?:gestr(?:ichene?r?|\.)?\s+|gehäufte?r?\s+|geh\.\s+)?)' + rx + r'(?=\s|$|,)', lambda m: m.group(1).rstrip() + ' ' + u, x, flags=re.I)
    x = re.sub(r'^((?:ca\.?|etwa)?\s*[\d½¼¾⅓⅔⅛,–]+)(g|kg|ml|l|EL|TL)(?=\s|$)', r'\1 \2', x)
    return gross(re.sub(r'\s+', ' ', x).strip())


def _zutaten_regeln():
    alle, eigene = [], {}
    for l in open(os.path.join(HERE, 'translations', 'zutaten_de.tsv'), encoding='utf8'):
        p = l.rstrip('\n').split('\t')
        if l.startswith('#') or len(p) < 2: continue
        if p[0] == '*': alle.append((re.compile(p[1]), p[2] if len(p) > 2 else ''))
        else: eigene[p[0], p[1]] = p[2] if len(p) > 2 else ''
    return alle, eigene


def _ersatz(b):
    """Ersatztext mit \\u und \\l für einen großen oder kleinen Anfangsbuchstaben der folgenden Gruppe"""
    return lambda m: re.sub(r'\\([ul])\\(\d)|\\g<(\d)>|\\(\d)', lambda k: (lambda t: t[:1].upper() + t[1:] if k.group(1) == 'u' else t[:1].lower() + t[1:] if k.group(1) == 'l' else t)(m.group(int(k.group(2) or k.group(3) or k.group(4))) or ''), b)


BENUTZT = set()


def zutaten_de(i, L, regeln=_zutaten_regeln()):
    out = []
    for x in (clean_de(x) for x in L):
        for rx, b in regeln[0]: x = rx.sub(_ersatz(b), x)
        x = re.sub(r'\s+', ' ', x).strip(); x = '#' + gross(x[1:].strip()) if x.startswith('#') else x
        if x.startswith('#'): x = '#' + x[1:2].upper() + x[2:]
        if (i, x) in regeln[1]: BENUTZT.add((i, x)); out += [y for y in regeln[1][i, x].split(' | ') if y]
        elif x: out.append(x)
    return out


# ---------------- Laden ----------------
def title_of(u):
    return urllib.parse.unquote(u.split('/wiki/', 1)[1]).replace('_', ' ')


def fetch(cache, recs):
    os.makedirs(cache, exist_ok=True)
    by = {'de': {}, 'en': {}}
    for r in recs: by[r['l']][title_of(r['u'])] = r['i']

    def get(lang, titles):
        data = urllib.parse.urlencode({'action': 'query', 'prop': 'revisions', 'rvprop': 'content|ids|timestamp', 'rvslots': 'main', 'format': 'json',
                                       'formatversion': '2', 'redirects': '1', 'titles': '|'.join(titles)}).encode()
        for a in range(6):
            try:
                req = urllib.request.Request('https://%s.wikibooks.org/w/api.php' % lang, data=data, headers={'User-Agent': UA})
                return json.load(urllib.request.urlopen(req, timeout=60))
            except Exception as e:
                err = e; time.sleep(2 * (a + 1))
        raise err
    for lang in by:
        ts = sorted(by[lang]); res = {}
        with cf.ThreadPoolExecutor(3) as ex:
            for j in ex.map(lambda p: get(lang, p), [ts[i:i + 50] for i in range(0, len(ts), 50)]):
                back = {x['to']: x['from'] for x in j['query'].get('redirects', [])}
                norm = {x['to']: x['from'] for x in j['query'].get('normalized', [])}
                for p in j['query']['pages']:
                    src = back.get(p['title'], p['title']); src = norm.get(src, src)
                    rev = (p.get('revisions') or [None])[0]
                    res[src] = rev and {'title': p['title'], 'text': rev['slots']['main']['content'], 'rev': rev['revid'], 'id': by[lang].get(src) or by[lang].get(p['title'])}
        json.dump(res, open(os.path.join(cache, lang + '.json'), 'w', encoding='utf8'), ensure_ascii=False)
        print(lang, len(res), 'Seiten, nicht mehr vorhanden:', [t for t in ts if not res.get(t)])


# ---------------- Übernehmen ----------------
def read_index():
    s = open(os.path.join(WEB, 'index.js'), encoding='utf8').read()
    m = re.match(r'^(.*?KA_WEB_INDEX\s*=\s*)(\[.*\])(\s*;?\s*)$', s, re.S)
    return m.group(1), json.loads(m.group(2)), m.group(3)


def dump(x):
    return json.dumps(x, ensure_ascii=False, separators=(',', ':'))


def main():
    cache = sys.argv[1]
    files = te.chunk_files(); chunks = {f: te.read_chunk(f) for f in files}
    recs = [r for f in files for r in chunks[f][1]]
    if '--laden' in sys.argv: return fetch(cache, recs)
    neu = {}
    for lang in ('de', 'en'):
        for title, p in json.load(open(os.path.join(cache, lang + '.json'), encoding='utf8')).items():
            r = p and wb.parse(title, p['text'], lang)
            if r: neu[p['id']] = r
    src = json.load(gzip.open(SRC, 'rt', encoding='utf8')) if os.path.exists(SRC) else {}
    old = {}
    alt = os.path.join(HERE, 'translations', 'en_texts.json.gz')           # früheres Format, nach Chunk und Position geordnet
    if os.path.exists(alt):
        o = json.load(gzip.open(alt, 'rt', encoding='utf8'))
        for f in files:
            for i, r in enumerate(chunks[f][1]):
                if '%s:%d' % (f, i) in o: old[r['i']] = o['%s:%d' % (f, i)]
    T = {k: te.load(k + '.tsv') for k in ('names', 'cores', 'preps', 'heads')}; miss = {k: set() for k in T}
    head, index, tail = read_index(); ix = {e[0]: e for e in index}
    C = collections.Counter(); de_src = {}
    for f in files:
        out = []
        for r in chunks[f][1]:
            i = r['i']; e = ix.get(i); q = neu.get(i)
            if i in RAUS: C['ausgeblendet'] += 1; continue
            if r['l'] == 'en':
                k = old.get(i, {})
                s = src.get(i) or {'n': r.get('on', r['n']), 'g': r.get('og', r['g']), 's': k.get('s', []), 'x': k.get('x', []), 'desc': k.get('desc') or ''}
                if q: s = {'n': s['n'], 'g': q['g'], 's': q['s'], 'x': q['x'], 'desc': q['desc'] or ''}
                src[i] = s
                de = llm.deutsch(i, s)                      # None, solange das Sprachmodell noch nicht alle Zeilen übersetzt hat
                if de: r['s'], r['x'], r['desc'] = de; C['neu übersetzt'] += 1
                r['g'] = ['#Optional' if x.strip().lower() == 'optional' else te.translate_line(x, T, miss) for x in s['g']]
                base = s
            else:
                if q: r.update({x: q[x] for x in ('s', 'x', 'desc')}); r['g'] = zutaten_de(i, q['g'])
                r['s'] = schritte_de([y for y in map(text_de, r['s']) if y]); r['x'] = [y for y in map(text_de, r.get('x') or []) if y]; r['desc'] = text_de(r.get('desc') or '')
                name = NAMEN_DE.get(r['n'], r['n'][:1].upper() + r['n'][1:])
                if re.sub(r'\W', '', r['desc']).lower() in (re.sub(r'\W', '', name).lower(), re.sub(r'\W', '', r['n']).lower()): r['desc'] = ''        # wiederholt nur den Namen
                de_src[i] = {'n': name, 'g': r['g'], 's': r['s'], 'x': r['x'], 'desc': r['desc']}; base = dict(r)
                r['s'], r['x'], r['desc'] = lektorat.deutsch(i, de_src[i]); C['überarbeitet'] += r['s'] != base['s']
            r.pop('og', None)
            if i in NAME: r['n'] = NAME[i]
            if r['l'] == 'de': r['n'] = NAMEN_DE.get(r['n'], r['n'][:1].upper() + r['n'][1:])
            if q:
                for x in ('c', 'k', 'p', 't', 'd'): r[x] = q[x]
                r['pe'], r['y'] = q['pe'], q['y']; r.pop('te', None)
            if i in MENGE: r['p'], y = MENGE[i]; r['pe'], r['y'] = 0, y or r['y']
            r['v'] = diet(base['g'] if r['l'] == 'en' else r['g'], base.get('n', r['n']) if r['l'] == 'en' else r['n'], q['v'] if q else 0)
            r['c'] = kategorie.fix(i, r['n'], r['c'], r['v'])
            C['Ernährung %d' % r['v']] += 1
            if r.get('te') or not r['t']:
                r['t'], r['te'] = guess_time({'s': base['s'], 'g': base['g'], 'c': r['c']}), 1; C['Zeit geschätzt'] += 1
            for x in ('pe', 'y', 'te'):
                if not r.get(x): r.pop(x, None)
            if r.get('pe'): C['ohne Portionsangabe'] += 1
            for x in ('img', 'desc', 'k'):
                if not r.get(x): r.pop(x, None)
            if not r.get('x'): r.pop('x', None)
            e[1], e[2], e[3], e[4], e[5], e[9] = r['n'], r['c'], r.get('k', ''), r['v'], -r['t'] if r.get('te') else r['t'], wb.devices(base['s'])
            out.append(r)
        open(os.path.join(WEB, f), 'w', encoding='utf8').write(chunks[f][0] + dump(out) + chunks[f][2])
    index = [e for e in index if e[0] not in RAUS]
    open(os.path.join(WEB, 'index.js'), 'w', encoding='utf8').write(head + dump(index) + tail)
    with gzip.GzipFile(lektorat.SRC, 'wb', mtime=0) as fh: fh.write(json.dumps({i: s for i, s in sorted(de_src.items()) if i not in RAUS}, ensure_ascii=False).encode('utf8'))
    with gzip.GzipFile(SRC, 'wb', mtime=0) as fh: fh.write(json.dumps({i: s for i, s in sorted(src.items()) if i not in RAUS}, ensure_ascii=False).encode('utf8'))
    print('Zutatenregeln ohne Treffer:', [k for k in _zutaten_regeln()[1] if k not in BENUTZT])
    print(len(index), 'Rezepte,', dict(C)); print('fehlende Übersetzungen:', {k: len(v) for k, v in miss.items()})


if __name__ == '__main__':
    main()
