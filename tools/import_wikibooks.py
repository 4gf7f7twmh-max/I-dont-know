#!/usr/bin/env python3
"""Wandelt heruntergeladene Wikibooks-Kochbuchseiten (Wikitext) in Kochatlas-Daten um.

Aufruf:  python3 tools/import_wikibooks.py de_raw.json en_raw.json data/web
Eingabe: JSON-Objekte {Seitentitel: Wikitext}, erzeugt mit der MediaWiki-API (prop=revisions).
Ausgabe: data/web/index.js (Suchindex) und data/web/chunk-NN.js (Rezeptdetails).

Inhalte stehen unter CC BY-SA (Wikibooks). Jedes Rezept behält einen Link auf die Quellseite.
"""
import json, re, sys, os, html, math

# ---------------- Vorlagen mit Inhalt auflösen ----------------
FRAC = {('1', '2'): '½', ('1', '4'): '¼', ('3', '4'): '¾', ('1', '3'): '⅓', ('2', '3'): '⅔', ('1', '8'): '⅛'}
UNIT_TEXT = {'f': '°F', 'c': '°C', '°f': '°F', '°c': '°C', 'in': ' inch', 'inch': ' inch', 'oz': ' oz', 'floz': ' fl oz', 'usfloz': ' fl oz', 'fl oz': ' fl oz', 'lb': ' lb'}

def _unit(u):
    return UNIT_TEXT.get(u.strip().lower(), ' ' + u.strip())

def _template(m):
    """löst eine innerste Vorlage {{name|a|b}} in Text auf; unbekannte Vorlagen fallen weg"""
    parts = [p.strip() for p in m.group(1).split('|')]
    name = parts[0].lower()
    a = [p for p in parts[1:] if not re.match(r'^[a-z_ ]+=', p)]
    if name in ('convert', 'cvt') and len(a) >= 2:
        if len(a) >= 4 and a[1].lower() in ('-', '–', 'to', 'by', 'x', '×', 'and', 'or'):   # Bereich: {{convert|5|-|6|in|cm}}
            sep = {'-': '–', 'to': '–'}.get(a[1].lower(), a[1])
            return a[0] + (sep if sep == '–' else ' ' + sep + ' ') + a[2] + _unit(a[3])
        return a[0].replace('+', ' ') + _unit(a[1])
    if name.startswith('convert/3') and len(a) >= 6: return '%s x %s x %s%s' % (a[0], a[2], a[4], _unit(a[5]))
    if name == '#invoke:temperature' and len(a) >= 2: return a[1] + _unit(a[0])
    if name in ('fraction', 'frac', 'sfrac'):
        if len(a) == 3: return a[0] + FRAC.get((a[1], a[2]), ' %s/%s' % (a[1], a[2]))
        if len(a) == 2: return FRAC.get((a[0], a[1]), '%s/%s' % (a[0], a[1]))
    if name == 'cb' and a: return a[-1]
    if name == 'lang' and len(a) >= 2: return a[1]
    if name == 'w' and a: return a[-1]
    if name in ('g', 'kg'): return name
    if name == 'cups' and a: return a[0] + ' cups'
    if name == '1' and a: return a[0]
    if name == '!': return '|'
    return ''

def expand_templates(t):
    for _ in range(6):
        n = re.sub(r'\{\{([^{}]*)\}\}', _template, t)
        if n == t: break
        t = n
    return t

# ---------------- Wikitext bereinigen ----------------
def strip_templates(t):
    out, depth, i = [], 0, 0
    while i < len(t):
        if t.startswith('{{', i): depth += 1; i += 2; continue
        if depth and t.startswith('}}', i): depth -= 1; i += 2; continue
        if not depth: out.append(t[i])
        i += 1
    return ''.join(out)

def listentabelle(m):
    """Zutaten in Tabellenspalten („Für den Boden:“ | „Für die Füllung:“, darunter je eine Liste) werden Überschrift und Liste"""
    zeilen = re.split(r'^\s*\|-.*$', m.group(0), flags=re.M)
    if len(zeilen) != 2: return m.group(0)
    koepfe = re.findall(r"'{3}(.+?):?'{3}", zeilen[0]); listen = re.split(r'^\s*\|(?![}-]).*$', zeilen[1], flags=re.M)[1:]
    if len(koepfe) != len(listen) or not all(re.search(r'^\s*\*', x, re.M) for x in listen): return m.group(0)
    return '\n'.join('* %s:\n%s' % (k, re.sub(r'^\s*\*', '**', x.replace('|}', ''), flags=re.M).strip()) for k, x in zip(koepfe, listen) if not re.search(r'gerät', k, re.I)) + '\n'


def strip_tables(t):
    out, depth = [], 0; t = re.sub(r'^\{\|.*?^\|\}', listentabelle, t, flags=re.S | re.M)
    for line in t.split('\n'):
        s = line.strip()
        if s.startswith('{|'): depth += 1; continue
        if depth and s.startswith('|}'): depth -= 1; continue
        if not depth: out.append(line)
    return '\n'.join(out)

FILE_RE = re.compile(r'\[\[(?:Bild|Datei|File|Image|Kategorie|Category):[^\[\]]*(?:\[\[[^\]]*\]\][^\[\]]*)*\]\]', re.I)

def drop_blocks(t):
    """Blöcke ohne Rezepttext entfernen, bevor zeilenweise gelesen wird"""
    t = re.sub(r'<!--.*?-->', '', t, flags=re.S)
    t = re.sub(r'<ref[^>]*/>', '', t)
    t = re.sub(r'<ref[^>]*>.*?</ref>', '', t, flags=re.S)
    def gallery(m):
        out = []
        for l in m.group(1).split('\n'):
            c = re.match(r'\s*(?:File|Image|Datei|Bild):[^|]*\|(?:[a-z]+=[^|]*\|)?(.*)$', l.strip(), re.I)
            if c and c.group(1).strip(): out.append('\x01' + c.group(1).strip())
        return '\n' + '\n'.join(out) + '\n'
    t = re.sub(r'<gallery[^>]*>(.*?)</gallery>', gallery, t, flags=re.S | re.I)
    t = re.sub(r'__[A-Z]+__', '', t)
    return t

def clean_inline(s):
    s = re.sub(r'<ref[^>]*/>', '', s)
    s = re.sub(r'<ref[^>]*>.*?</ref>', '', s, flags=re.S)
    s = re.sub(r'<!--.*?-->', '', s, flags=re.S)
    s = FILE_RE.sub('', s)
    s = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]', r'\1', s)
    s = re.sub(r'\[https?://\S+\s+([^\]]+)\]', r'\1', s)
    s = re.sub(r'\[https?://\S+\]', '', s)
    s = re.sub(r"'{2,}", '', s)
    s = re.sub(r'<br\s*/?>', ' ', s, flags=re.I)
    s = re.sub(r'(?:(?<!\d)(\d+)\s*)?<sup>\s*(\d)\s*</sup>\s*[/⁄]\s*<sub>\s*(\d)\s*</sub>', lambda m: (m.group(1) or '') + FRAC.get((m.group(2), m.group(3)), ' %s/%s' % (m.group(2), m.group(3))), s, flags=re.I)
    s = re.sub(r'<[^>]+>', '', s)
    s = html.unescape(s)
    s = re.sub(r'\s+', ' ', s).strip(' :;-–')
    return s

# ---------------- Abschnitte ----------------
def sections(text):
    """Liefert [(ebene, überschrift, zeilen)]; Ebene 0 ist der Vorspann."""
    res, cur = [], (0, '', [])
    for line in text.split('\n'):
        m = re.match(r'^(={1,6})\s*([^=].*?)\s*\1\s*$', line)
        if m:
            res.append(cur); cur = (len(m.group(1)), clean_inline(m.group(2)), [])
        else:
            cur[2].append(line)
    res.append(cur)
    return res

LANG = {
    'de': dict(ing=r'zutat|teig$|füllung|fülle|belag|sauce|soße|marinade|glasur|guss|creme|streusel|dressing',
               steps=r'zubereitung|anleitung|herstellung|vorbereitung|rezept$|so geht|arbeitsschritte',
               tips=r'tipp|anmerk|hinweis|variant|variation|warnung|servier|beilage'),
    'en': dict(ing=r'ingredient',
               steps=r'procedure|method|direction|instruction|preparation|steps|making|assembly',
               tips=r'note|tip|variation|warning|serving'),
}

# Zeilen im Abschnitt Zubereitung, die kein Arbeitsschritt sind: Sprachverweise, Unterschriften, Reste von Vorlagen
KEIN_SCHRITT = re.compile(r'^(?:[a-z]{2,3}|simple|zh-[a-z-]+):\S|^(?:von|erfasst von|by):?\s\w+$|\(CES?T\)$|nur wo notwendig \(sonst löschen\)|^siehe auch in der wikipedia|^erfasst von$|^einzelnachweise$|^\(?aus (?:der )?wikipedia\b|benutzer(?:in)?:', re.I)
def step_text(c):
    c = re.sub(r'^(?:Schritt|Step)\s*\d+\s*(?:[:.)–-]\s*|$)', '', c, flags=re.I)
    return re.sub(r'^\d{1,2}\s?[.)]\s*(?=[^\W\d])', '', c).strip()
def gross(h):
    return h[:1].upper() + h[1:]
def step_head(h):
    h = re.sub(r'^(?:\d{1,2}[.)]\s*|(?:Schritt|Step)\s*\d+\s*(?:[:.)–-]\s*|$))', '', h, flags=re.I).strip(' :.-–')
    if re.match(r'(zubereitung|zutaten|ingredients?|preparation|procedures?|methods?|directions?|instructions?|steps?|einzelnachweise|references|recipe|cooking instructions|guten appetit!?|dazu|beachte|erfasst von)$', h, re.I) or len(h) > 70: return ''
    return gross(h)

KOPF_FEST = {                                                   # Überschriften, die auf der Seite als ganzer Satz stehen
    'Für eine etwas kleinere Menge Fladenbrot empfehlen sich folgende Mengen': 'Kleinere Menge',
    'In Genua gibt es eine Variante mit Bohnen und Kartoffeln. Dafür werden zusätzlich benötigt': 'Für die Genueser Variante zusätzlich',
    'Diese Zutaten sind für den Grundteig notwendig': 'Für den Grundteig', 'je Toast': 'Je Toast', 'wahlweise noch': 'Wahlweise noch', 'Außerdem': 'Außerdem',
    'For ~½ cup': 'For ~½ cup', 'For ~1¾ cup': 'For ~1¾ cup', 'Main Ingredients': 'Main ingredients', 'Zu gleichen Volumsteilen': 'Zu gleichen Teilen',
    'Depending on taste you can add any combination of the following': 'Optional', 'Use any of the following (to taste)': 'Any of these, to taste', 'Choose 1 or 2 of the following items': 'Choose 1 or 2',
}
KEIN_KOPF = re.compile(r'\b(?:person\w*|stücke?|portion\w*|people|servings?|benötig\w*|tipps?|zutaten|quantities|ingredients|\w*blech)\b(?![^(]*\))|^(?:zutaten|ingredients?|you |any )', re.I)


def ing_kopf(it, c):
    """Zeile ohne Listenzeichen im Zutatenabschnitt: Text der Zwischenüberschrift oder '' """
    t = c.strip(' :'); k = KOPF_FEST.get(re.sub(r'\s+', ' ', t))
    if k: return k
    m = re.fullmatch(r'\d\. (\w{4,20})', t)
    if m: return m.group(1)
    t = re.sub(r'^zutaten\s+(?=\w)', '', t, flags=re.I)
    if t.lower() in ('or', 'oder'): return gross(t)
    if len(t) > 46 or len(t) < 3 or re.search(r'\d', re.sub(r'\([^)]*\)', '', t)) or KEIN_KOPF.search(t) or re.search(r'[.!?]$|[–-] ', t): return ''
    fett = re.fullmatch(r"\s*'{2,5}[^']+'{2,5}\s*:?\s*", it)
    return gross(t) if re.search(r":\s*'*\s*$", it) or fett or re.match(r'(?:für|zum|zur) (?:die|den|das|dem|der)\b|for (?:the )?\w+$', t, re.I) else ''


def list_items(lines, unter=False, einzeln=False):
    """unter: ein Punkt mit Unterliste gilt als Zwischenüberschrift; einzeln: jede Zeile ohne Listenzeichen ist ein eigener Eintrag"""
    items, para = [], []
    for n, raw in enumerate(lines):
        l = raw.rstrip(); m = re.match(r'^\s*([*#:]+)\s*(.*)$', l); f = re.match(r'^\s*([*#:]+)', next((x for x in lines[n + 1:] if x.strip()), ''))
        if unter and m and f and len(f.group(1)) > len(m.group(1)) and re.fullmatch(r"(?:'''?)?[^:.'!?]{2,45}(?:'''?)?\s*:\s*(?:'''?)?|'''[^:.'!?]{2,45}'''", FILE_RE.sub('', m.group(2)).strip()):      # Punkt mit Unterliste: Zwischenüberschrift
            if para: items.append(('p', ' '.join(para))); para = []
            items.append(('li', '\x02' + clean_inline(m.group(2)))); continue
        if l.startswith('\x01'):                     # Bildunterschrift aus einer Galerie
            if para: items.append(('p', ' '.join(para))); para = []
            items.append(('bild', re.sub(r'^\s*(?:(?:Step|Schritt)\s*)?\d+[.:)]\s*', '', l[1:])))
        elif re.match(r'^;\s*[^:]{2,60}:?\s*$', l):   # Definitionsliste ohne Erklärung: Zwischenüberschrift
            if para: items.append(('p', ' '.join(para))); para = []
            items.append(('li', '\x02' + l[1:].strip(' :')))
        elif re.match(r'^\s*[*#:]+', l):
            if para: items.append(('p', ' '.join(para))); para = []
            items.append(('li', re.sub(r'^\s*[*#:]+\s*', '', l)))
        elif l.strip() == '':
            if para: items.append(('p', ' '.join(para))); para = []
        elif einzeln: items.append(('p', l.strip()))
        else:
            para.append(l.strip())
    if para: items.append(('p', ' '.join(para)))
    return items

ABK = re.compile(r'(?:\b(?:ca|bzw|evtl|ggf|max|mind|min|z\. ?B|u\. ?a|d\. ?h|o\. ?ä|usw|vgl|Std|Nr|approx|e\. ?g|i\. ?e|tsp|tbsp|oz|lbs?|vs|No)|\([^)]*[.!?])\. ?(?<= )', re.I)
def split_long(text, maxlen=260):
    if len(text) <= maxlen: return [text]
    sents = re.split(r'(?<=[.!?])\s+(?=[A-ZÄÖÜ0-9])', ABK.sub(lambda m: m.group(0).replace(' ', '\x03'), text)); sents = [x.replace('\x03', ' ') for x in sents]
    out, cur = [], ''
    for s in sents:
        if cur and len(cur) + len(s) > maxlen: out.append(cur.strip()); cur = s
        else: cur = (cur + ' ' + s).strip()
    if cur: out.append(cur.strip())
    return out

# ---------------- Metadaten ----------------
def param(text, *names):
    """Wert aus der Rezeptbox; eingebettete Vorlagen wie {{convert|…}} werden aufgelöst"""
    for n in names:
        m = re.search(r'\|\s*' + n + r'\s*=[ \t]*([^\n]*)', text, re.I)
        if not m: continue
        v = m.group(1)
        for _ in range(3):
            w = re.sub(r'\{\{([^{}]*)\}\}', _template, v)
            if w == v: break
            v = w
        v = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', v)
        v = clean_inline(re.split(r'\||\}\}', v)[0])
        if v: return v
    return ''

DUR = re.compile(r'(\d+(?:\.\d+)?)(?:\s*(?:-|–|—|to|bis)\s*(\d+(?:\.\d+)?))?\s*(tage?n?|days?|std|stunden?|hours?|hrs?|h\b|min(?:ute)?[ns]?)', re.I)

def minutes(s):
    """Zeitangabe in Minuten. „Total: …“ gewinnt, sonst zählen alle Teile zusammen; bei Spannen gilt der obere Wert."""
    if not s: return 0
    s = s.lower().replace(',', '.').replace('½', '.5').replace('¼', '.25').replace('¾', '.75')
    s = re.sub(r'(\d)\s+\.(\d)', r'\1.\2', s); s = re.sub(r'(^|[^\d])\.(\d)', r'\g<1>0.\2', s)
    s = re.sub(r'\b(an|one|eine?) (hour|stunde)', '1 hour', s)
    m = re.search(r'(?:total|gesamt|insgesamt)[^\d]{0,20}(\d.*)$', s, re.S)
    if m and DUR.search(m.group(1)): s = m.group(1)
    s = re.sub(r'\d+\s*min\w*\s*(?:to|-|–|bis)\s*(?=\d+(?:\.\d+)?\s*(?:h|std|stund))', '', s)       # „45 min to 1 hour“ -> 1 hour
    total = 0
    for a, b, u in DUR.findall(s):
        v = float(b or a); u = u.lower()
        total += v * (1440 if u[0] in 'td' else 60 if u[0] in 'hs' else 1)
    if not total:
        n = re.search(r'(\d+)', s)
        if n and int(n.group(1)) <= 300: total = int(n.group(1))
    return int(round(total))

ZAHLWORT = {'eine': 1, 'einen': 1, 'ein': 1, 'zwei': 2, 'drei': 3, 'vier': 4, 'fünf': 5, 'sechs': 6, 'acht': 8, 'zehn': 10, 'zwölf': 12}
def head_servings(h):
    """Portionen aus Überschriften wie „Zutaten für zwei Personen“ oder „Ingredients for 4 people“"""
    m = re.search(r'(?:für|for|pro)\s+(?:ca\. |etwa )?(\d+|%s)?(?:\s*(?:-|–|bis)\s*\d+)?\s*(?:person|portion|people|serving)' % '|'.join(ZAHLWORT), h.lower())
    if not m: return 0
    g = m.group(1)
    if g is None: return 1 if 'pro person' in h.lower() or 'pro portion' in h.lower() else 0
    return int(g) if g.isdigit() else ZAHLWORT[g]

DOZEN = re.compile(r'(\d+)(?:\s*(?:-|–|to)\s*(\d+))?\s*dozens?', re.I)
VOL = r'cups?|tbsp|tablespoons?|quarts?|pints?|gallons?|ml|cl|dl|l\b|lit(?:er|re)s?|g\b|grams?|kg|kilos?|oz|ounces?|lbs?|pounds?|fl\b|inch|cm|jars?|bottles?|flasks?|pot\b|pitcher'
# Stückzahl -> Stück je Person
PER = [(r'pancake|blini', 2), (r'slice|stück kuchen|wedge|muffin|cupcake|burger|slider|sandwich|bagel|pita|naan|roti|flat ?bread|scone|tart(?!let)|pastr|pie|cake(?!s of)|bowl|glass|ear|plate|pizza|donut|doughnut|brownie|square|bar\b|biscuit|bun|roll|empanada|pasty|burrito|calzone|patt', 1),
       (r'cr[eêè]pe|waffle|dosa|blini|taco|tortilla|fritter|croquette|bhaj|samosa|piece|bruschett|arepa|pupusa|tamale', 2),
       (r'', 4)]

def servings(s):
    """Portionen aus der Angabe „servings“; bei Spannen die Mitte"""
    s = (s or '').replace('½', '.5')
    m = re.search(r'(\d+)(?:\s*(?:-|–|—|to|or|bis)\s*(\d+))?\s*(?:servings?|people|persons?|personen|portion)', s, re.I) or re.search(r'(\d+)(?:\s*(?:-|–|—|to|or|bis)\s*(\d+))?(?!\s*(?:%s))' % VOL, s, re.I)
    if not m or re.match(r'\s*\d+\s*(?:%s)' % VOL, s, re.I) and not re.search(r'serving|people|person|portion', s, re.I): return 0
    a, b = int(m.group(1)), int(m.group(2) or m.group(1))
    v = round((a + b) / 2) if b >= a else a
    return v if 1 <= v <= 60 else 0

def pieces(s):
    """Stückzahl aus „yield“, z. B. „12 muffins“, „8 ea. 4-inch pancakes“, „3 dozen“; Mengen wie „2 cups“ zählen nicht"""
    s = re.sub(r'\([^)]*\)', ' ', s or '')
    s = re.sub(r'(?i)\b(about|makes|approximately|varies|ca|~|≈|\+)\b[.;]?|[~≈+]', ' ', s)
    d = DOZEN.search(s)
    if d: return 12 * int(d.group(2) or d.group(1)), s
    if re.search(r'dozen and a half', s): return 18, s
    if re.search(r'a dozen', s): return 12, s
    s2 = re.sub(r'(?:\d+\s*x\s*)?[\d.½¼¾⅓⅔]+\s*-?\s*(?:%s)' % VOL, ' ', s, flags=re.I)
    m = re.search(r'(?<![\d.⅓½¼¾⅔])(\d+)(?:\s*(?:-|–|to)\s*(\d+))?(?![\d.]*\s*[½¼¾⅓⅔])\s*(.*)$', s2)
    if not m: return 0, s
    if re.search(r'^\s*(?:%s)' % VOL, m.group(3), re.I): return 0, s
    a, b = int(m.group(1)), int(m.group(2) or m.group(1))
    return (round((a + b) / 2) if b >= a else a), m.group(3) or s

def portions(serv, yld, title):
    """(Personen, Stück) – 0, wenn die Quelle nichts angibt"""
    p = servings(serv)
    n, what = pieces(yld)
    if serv and not p: n2, w2 = pieces(serv); n, what = n or n2, what if n else w2
    if re.search(r'cookies|pieces|pcs|fritters|hallacas|\bcakes?\b|loa(?:f|ves)|disc', serv or '', re.I): n, what, p = p, serv, 0
    if re.search(r'serving|portion|people|person', yld or '', re.I) and n and not p: return n, 0
    if not p and n:
        k = next(v for rx, v in PER if re.search(rx, (what + ' ' + title).lower()))
        if re.search(r'\b(cake|pie|loaf|loaves|quiche|pizza|torte|shell|crust|reindling|tourte)s?\b', what.lower()) and n <= 3: return n * (8 if 'pie' in what or 'quiche' in what else 10 if 'loa' in what else 3 if 'pizza' in what else 12), 0
        p = max(1, round(n / k))
        return min(p, 60), n if n > 1 else 0
    return p, n if n > p else 0

# ---------------- Kategorien & Länder ----------------
CAT_RULES = [
    ('getraenke', r'getränk|cocktail|beverage|drink|smoothie|tea recipes|coffee'),
    ('saucen', r'sauce|soße|saucen|dip|dressing|condiment|marinade|chutney|relish|pesto|spice mix|gewürzmischung'),
    ('kuchen', r'kuchen|torte|cake|pie|tart|cheesecake|gebäck und kuchen'),
    ('brot', r'brot|brötchen|bread|\\bbuns?\\b|\\brolls?\\b|weihnachtsgebäck|plätzchen|cookie|biscuit|muffin|scone|pastry|pastries|gebäck|backen|baking'),
    ('dessert', r'dessert|pudding|eis$|ice cream|süßigkeit|candy|confection|sweet|mousse|custard|creme|fudge|obstgericht'),
    ('suppen', r'suppe|eintopf|soup|stew|chowder|broth|chili recipes'),
    ('salate', r'salat|salad'),
    ('fruehstueck', r'frühstück|breakfast|brunch|pancake|egg recipes|eier- und mehlspeisen'),
    ('fisch', r'fisch|meeresfr|fish|seafood|shellfish|shrimp|prawn|salmon|tuna'),
    ('pasta', r'nudel|pasta|noodle|spätzle'),
    ('fleisch', r'fleisch|geflügel|rind|schwein|lamm|wild|chicken|beef|pork|lamb|meat|poultry|turkey|duck|sausage|veal|goat|venison'),
    ('beilagen', r'beilage|side dish|kartoffel|potato|reis|rice'),
    ('snacks', r'vorspeise|snack|appetizer|starter|finger food|sandwich|tapas|hors'),
    ('veggie', r'vegetar|vegan|gemüse|vegetable|bohnen|tofu|zucchini|kürbis|brokkoli|kohl|aufläufe'),
]

MEAT = r'chicken|beef|pork|lamb\b|mutton|turkey|duck|veal|goat\b(?! cheese)|venison|bacon|\bham\b|sausage|rabbit|goose|ground meat|chorizo|prosciutto|pancetta|salami|pepperoni|meatball|steak|ribs\b|oxtail|tripe|liver\b|kidney(?! bean)|\bmeats?\b|\bhen\b|bison|kangaroo'
FISH = r'\bfish\b(?! sauce)|salmon|tuna|\bcod\b|shrimp|prawn|crab|lobster|mussel|clams?\b|oysters?\b(?! sauce)|squid|sardine|trout|haddock|mackerel|scallop|seafood|catfish|tilapia|herring|snapper|octopus|halibut|crayfish|crawfish|eel\b|barramundi'
# (Kochatlas-Kategorie, Muster für die Hauptkategorie der Quelle)
MAIN_RULES = [
    ('getraenke', r'beverage|smoothie|cocktail|\btea\b|coffee|milkshake|juice|punch|drink|getränk|milchshake|likör|bowle|\btee\b'),
    ('salate', r'\bsalad recipes|recipes for salad|salat'),
    ('saucen', r'sauce|spice mix|dressing|\bdip\b|marinade|condiment|chutney|salsa|relish|pesto|jam\b|gravy|butter recipes|vinegar|gewürz|füllung|syrup'),
    ('suppen', r'soup|stew|chowder|broth and stock|chili recipes|suppe|eintopf|eintöpfe'),
    ('kuchen', r'cake(?!d)|\bpie\b|pies\b|tart\b|cheesecake|cupcake|brownie|frosting|gebäck und kuchen|torte|kuchen'),
    ('fruehstueck', r'pancake|waffle|breakfast|porridge|\boat\b|cereal|\begg recipes|eier- und mehlspeisen|eierspeisen'),
    ('brot', r'bread|cookie|muffin|scone|biscuit|pastry|pastries|dough|\brolls?\b|bagel|cracker|gebäck|brötchen|\bbacken|weihnachtsgebäck'),
    ('dessert', r'dessert|confection|pudding|custard|meringue|ice cream|candy|fudge|frozen|sweet recipes|fruit recipes|apple recipes|\beis$|süßigkeit|nachtisch|obstgericht'),
    ('pasta', r'pasta|noodle|macaroni|lasagna|spaghetti|nudel|gnocchi'),
    ('fisch', r'fish|seafood|shrimp|salmon|tuna|sushi|crab|lobster|clam|fisch|squid'),
    ('fleisch', r'chicken|\bmeat|pork|beef|lamb|duck|turkey|sausage|hamburger|goat|veal|poultry|ham recipes|bacon|fleisch|geflügel|braten|wild'),
    ('beilagen', r'side dish|\brice\b|potato|dumpling|swallow|stuffing|plantain|\byam\b|grain|cassava|couscous|beilage|kartoffel|reisgericht|knödel|getreide|fufu'),
    ('snacks', r'appetizer|snack|sandwich|fritter|hors|tapas|vorspeise|pickle|popcorn|taco|burrito|quesadilla|wrap recipes|nachos'),
    ('veggie', r'vegetable|\bbean|vegan|vegetarian|tofu|eggplant|mushroom|cabbage|lentil|chickpea|\bpea\b|tomato|gemüse|bohnen|linsen|zucchini|brokkoli|kürbis|spargel|möhren|kohlrezept|zwiebelrezept|knoblauch'),
]
MIXED = re.compile(r'curry|casserole|pizza|main course|cheese recipes|dinner|fried recipes|aufl[aä]uf|käsegericht|hauptspeise|corn recipes|wok', re.I)

def _rule(txt, skip=()):
    for c, rx in MAIN_RULES:
        if c not in skip and re.search(rx, txt, re.I): return c
    return None

MEAT_DE = r'(?<!soja)(?<!frucht)fleisch(?!tomate|ige)|hähnchen|hühn|huhn|\bpute|\bente|gans\b|rinder|\brind\b|schwein|kalb|lamm|hack(?!en)|schinken|speck\b|wurst|würst|salami|gulasch|steak|kotelett|kaninchen|hirsch|\breh|leber'
FISH_DE = r'fisch|lachs|forelle|garnele|kabeljau|hering|krabbe|muschel|scampi|zander|karpfen|sardine|sardelle|dorsch|scholle|barsch|tintenfisch'
MEAT = MEAT + '|' + MEAT_DE
FISH = FISH + '|' + FISH_DE

def by_protein(title, ing, veg):
    """Hauptgericht nach Titel und den ersten Zutaten einordnen"""
    t = title.lower()
    head = ' | '.join(x for x in ing[:9] if not x.startswith('#')).lower()
    head = re.sub(r'[^|]*(\b(broth|stock|bouillon|sauce|fat|dripping)s?\b|brühe|fond\b|schmalz|soße)[^|]*', '', head)
    if re.search(FISH, t): return 'fisch'
    if re.search(MEAT, t) and not veg: return 'fleisch'
    if veg: return 'veggie'
    if re.search(MEAT, head): return 'fleisch'
    if re.search(FISH, re.sub(r'[^|]*(crayfish|crawfish)[^|]*', '', head)): return 'fisch'
    return 'veggie'

SWEET_BAKE = r'\b(cake|pie|torte|tart|tarte|cheesecake|gateau|gâteau|brownie|blondie|cobbler|crumble|strudel|cupcake|kuchen)s?\b'
BITES = r'pakod|pakora|bhaj|\bvada\b|samosa|spring rolls?|egg rolls?|lumpia|wonton|pot ?stickers?|gyoza|nuggets?|croquettes?|deviled eggs?|jalapeño poppers|onion rings|frühlingsrolle'
TYPES = r'(?:soup|stew|chowder|gumbo|chili|salad|bread|cake|pie|cookie|biscuit|muffin|scone|pancake|waffle|sauce|dressing|chutney|salsa|dip|marinade|smoothie|tea|lemonade|suppe|eintopf|salat|kuchen|torte|brot|soße)s?'

def title_type(title):
    """Art des Gerichts aus dem Titel, wenn er damit endet: „Beef Stew“, „Ekwang (Cameroonian Taro Leaf Stew)“"""
    parts = [re.sub(r'\([^)]*\)', '', title)] + re.findall(r'\(([^)]*)\)', title)
    for x in parts:
        x = re.sub(r'\s+[IVX]+\s*$', '', x.strip())
        if re.search(r'\b(in|with|and|mit|in der)\b.*\b(sauce|soße|salsa|dressing|marinade)', x, re.I): continue
        m = re.search(r'(?:^|[\s-]|(?<=[a-zäöü]))' + TYPES + r'$', x, re.I)
        if m:
            c = _rule(m.group(0), skip=('fleisch', 'fisch', 'veggie', 'beilagen', 'dessert'))
            if c: return c
    return None

HAND = {}
_hand = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'translations', 'kategorien.tsv')
if os.path.exists(_hand):
    for _l in open(_hand, encoding='utf8'):
        if '\t' in _l and not _l.startswith('#'): _n, _c = _l.rstrip('\n').split('\t'); HAND[_n] = _c

def guess_cat(cats, title, veg=0, main='', ing=()):
    """main = Hauptkategorie aus der Rezeptbox. Danach andere Kategorien der Seite, Titel, Zutaten."""
    if title in HAND: return HAND[title]
    tl = title.lower()
    if re.search(r'food colou?ring|\bfilling\b', tl): return 'saucen'
    if re.search(r'arroz con leche|rice pudding|milchreis|\bhal[wv]a|kheer|bar?fi\b|ladd?oo|laddu|gulab|rasmalai|payasam', tl) and not veg == 3: return 'dessert'
    general = [c for c in cats if not re.match(r'\s*(recipes using|recipes[ _]with|featured|pages|articles|cookbook|inexpensive|kid|holiday|boiled|baked|baking|pan fried|grilled|roasted|refrigerated|naturally|gluten|halal|kosher|kochbuch/ alle)', c, re.I)]
    if re.search(BITES, tl): return 'snacks'
    if re.search(r'\bsalad\b|salat\b', tl) and not re.search(r'sandwich|dressing|wrap|dessert', tl + ' ' + main.lower()): return 'salate'
    c = _rule(main) if main and not MIXED.search(main) else None
    if c == 'dessert' and re.search(SWEET_BAKE, tl): return 'kuchen'
    if c == 'beilagen':
        if re.search(MEAT, tl): return 'fleisch'
        if re.search(FISH, tl): return 'fisch'
        if re.search(r'biryani|biriyani|pilaf|pilau|pulao|jambalaya|paella|fried rice|risotto', tl): return by_protein(title, ing, veg)
    if c and not (c == 'veggie' and by_protein(title, ing, veg) != 'veggie'):
        if c == 'fruehstueck' and re.search(r'\begg recipes', main, re.I) and re.search(MEAT + '|curry|salad', title, re.I): return by_protein(title, ing, veg)
        return c
    t = title_type(title)
    if t: return t
    if main and MIXED.search(main): return by_protein(title, ing, veg)
    order = ('veggie', 'saucen')                     # „vegan“ sagt nichts über die Art des Gerichts, Gewürzmischungen sind oft nur Beiwerk
    found = _rule(' | '.join(general), skip=order)
    if found in ('beilagen', 'snacks', None) and not veg and not re.search(r'rice|reis|potato|kartoffel|sandwich', title, re.I):
        p = by_protein(title, ing, veg)
        if p != 'veggie': return p
    if found: return found
    return _rule(title) or _rule(' | '.join(general)) or by_protein(title, ing, veg)

COUNTRY = {
    # englische Adjektive / Ländernamen -> deutsch
    'afghan': 'Afghanistan', 'african': 'Afrika', 'albanian': 'Albanien', 'algerian': 'Algerien', 'american': 'USA', 'argentine': 'Argentinien',
    'argentinian': 'Argentinien', 'armenian': 'Armenien', 'australian': 'Australien', 'austrian': 'Österreich', 'azerbaijani': 'Aserbaidschan',
    'bangladeshi': 'Bangladesch', 'belgian': 'Belgien', 'bengali': 'Bangladesch', 'bolivian': 'Bolivien', 'bosnian': 'Bosnien', 'brazilian': 'Brasilien',
    'british': 'Großbritannien', 'bulgarian': 'Bulgarien', 'burmese': 'Myanmar', 'cajun': 'USA', 'cambodian': 'Kambodscha', 'cameroonian': 'Kamerun',
    'canadian': 'Kanada', 'caribbean': 'Karibik', 'chilean': 'Chile', 'chinese': 'China', 'colombian': 'Kolumbien', 'congolese': 'Kongo',
    'costa rican': 'Costa Rica', 'creole': 'USA', 'croatian': 'Kroatien', 'cuban': 'Kuba', 'czech': 'Tschechien', 'danish': 'Dänemark',
    'dominican': 'Dominikanische Republik', 'dutch': 'Niederlande', 'ecuadorian': 'Ecuador', 'egyptian': 'Ägypten', 'english': 'England',
    'eritrean': 'Eritrea', 'estonian': 'Estland', 'ethiopian': 'Äthiopien', 'filipino': 'Philippinen', 'finnish': 'Finnland', 'french': 'Frankreich',
    'georgian': 'Georgien', 'german': 'Deutschland', 'ghanaian': 'Ghana', 'greek': 'Griechenland', 'guatemalan': 'Guatemala', 'haitian': 'Haiti',
    'hawaiian': 'Hawaii', 'honduran': 'Honduras', 'hungarian': 'Ungarn', 'icelandic': 'Island', 'indian': 'Indien', 'indonesian': 'Indonesien',
    'iranian': 'Iran', 'persian': 'Iran', 'iraqi': 'Irak', 'irish': 'Irland', 'israeli': 'Israel', 'italian': 'Italien', 'jamaican': 'Jamaika',
    'japanese': 'Japan', 'jewish': 'Jüdische Küche', 'jordanian': 'Jordanien', 'kenyan': 'Kenia', 'korean': 'Korea', 'kurdish': 'Kurdistan',
    'laotian': 'Laos', 'latvian': 'Lettland', 'lebanese': 'Libanon', 'libyan': 'Libyen', 'lithuanian': 'Litauen', 'malaysian': 'Malaysia',
    'maltese': 'Malta', 'mexican': 'Mexiko', 'moroccan': 'Marokko', 'mongolian': 'Mongolei', 'nepali': 'Nepal', 'nepalese': 'Nepal',
    'new zealand': 'Neuseeland', 'nicaraguan': 'Nicaragua', 'nigerian': 'Nigeria', 'norwegian': 'Norwegen', 'pakistani': 'Pakistan',
    'palestinian': 'Palästina', 'panamanian': 'Panama', 'peruvian': 'Peru', 'polish': 'Polen', 'portuguese': 'Portugal', 'puerto rican': 'Puerto Rico',
    'romanian': 'Rumänien', 'russian': 'Russland', 'salvadoran': 'El Salvador', 'saudi': 'Saudi-Arabien', 'scottish': 'Schottland', 'senegalese': 'Senegal',
    'serbian': 'Serbien', 'singaporean': 'Singapur', 'slovak': 'Slowakei', 'slovenian': 'Slowenien', 'somali': 'Somalia', 'south african': 'Südafrika',
    'spanish': 'Spanien', 'sri lankan': 'Sri Lanka', 'sudanese': 'Sudan', 'swedish': 'Schweden', 'swiss': 'Schweiz', 'syrian': 'Syrien',
    'taiwanese': 'Taiwan', 'tanzanian': 'Tansania', 'thai': 'Thailand', 'tibetan': 'Tibet', 'trinidadian': 'Trinidad und Tobago', 'tunisian': 'Tunesien',
    'turkish': 'Türkei', 'ugandan': 'Uganda', 'ukrainian': 'Ukraine', 'uruguayan': 'Uruguay', 'uzbek': 'Usbekistan', 'venezuelan': 'Venezuela',
    'vietnamese': 'Vietnam', 'welsh': 'Wales', 'yemeni': 'Jemen', 'zimbabwean': 'Simbabwe', 'arab': 'Arabische Küche', 'middle eastern': 'Nahost',
    'mediterranean': 'Mittelmeer', 'scandinavian': 'Skandinavien', 'southern us': 'USA', 'tex-mex': 'Mexiko & USA', 'soul food': 'USA',
    'united states': 'USA', 'united kingdom': 'Großbritannien', 'india': 'Indien', 'china': 'China', 'japan': 'Japan', 'italy': 'Italien',
    'france': 'Frankreich', 'germany': 'Deutschland', 'spain': 'Spanien', 'mexico': 'Mexiko', 'thailand': 'Thailand', 'greece': 'Griechenland',
    'korea': 'Korea', 'vietnam': 'Vietnam', 'philippines': 'Philippinen', 'brazil': 'Brasilien', 'turkey': 'Türkei', 'russia': 'Russland',
    'poland': 'Polen', 'hungary': 'Ungarn', 'austria': 'Österreich', 'sweden': 'Schweden', 'norway': 'Norwegen', 'denmark': 'Dänemark',
    'finland': 'Finnland', 'iran': 'Iran', 'lebanon': 'Libanon', 'israel': 'Israel', 'morocco': 'Marokko', 'ethiopia': 'Äthiopien',
    'nigeria': 'Nigeria', 'indonesia': 'Indonesien', 'malaysia': 'Malaysia', 'pakistan': 'Pakistan', 'peru': 'Peru', 'argentina': 'Argentinien',
    'ireland': 'Irland', 'scotland': 'Schottland', 'portugal': 'Portugal', 'netherlands': 'Niederlande', 'belgium': 'Belgien', 'switzerland': 'Schweiz',
    'canada': 'Kanada', 'australia': 'Australien', 'cuba': 'Kuba', 'jamaica': 'Jamaika', 'egypt': 'Ägypten', 'ukraine': 'Ukraine', 'romania': 'Rumänien',
}
DE_KUECHE = {
    'deutsche': 'Deutschland', 'italienische': 'Italien', 'asiatische': 'Asien', 'indische': 'Indien', 'böhmische': 'Tschechien', 'schwedische': 'Schweden',
    'norddeutsche': 'Deutschland', 'schottische': 'Schottland', 'mexikanische': 'Mexiko', 'schwäbische': 'Deutschland', 'schweizer': 'Schweiz',
    'österreichische': 'Österreich', 'französische': 'Frankreich', 'griechische': 'Griechenland', 'türkische': 'Türkei', 'chinesische': 'China',
    'japanische': 'Japan', 'thailändische': 'Thailand', 'spanische': 'Spanien', 'russische': 'Russland', 'polnische': 'Polen', 'ungarische': 'Ungarn',
    'bayerische': 'Deutschland', 'fränkische': 'Deutschland', 'sächsische': 'Deutschland', 'badische': 'Deutschland', 'pfälzer': 'Deutschland',
    'westfälische': 'Deutschland', 'thüringer': 'Deutschland', 'berliner': 'Deutschland', 'hessische': 'Deutschland', 'rheinische': 'Deutschland',
    'amerikanische': 'USA', 'englische': 'England', 'britische': 'Großbritannien', 'irische': 'Irland', 'arabische': 'Arabische Küche',
    'afrikanische': 'Afrika', 'persische': 'Iran', 'libanesische': 'Libanon', 'koreanische': 'Korea', 'vietnamesische': 'Vietnam',
    'portugiesische': 'Portugal', 'niederländische': 'Niederlande', 'dänische': 'Dänemark', 'norwegische': 'Norwegen', 'finnische': 'Finnland',
    'brasilianische': 'Brasilien', 'jüdische': 'Jüdische Küche', 'kroatische': 'Kroatien', 'serbische': 'Serbien', 'marokkanische': 'Marokko',
    'karibische': 'Karibik', 'mediterrane': 'Mittelmeer', 'tschechische': 'Tschechien', 'belgische': 'Belgien', 'indonesische': 'Indonesien',
}

def guess_country_en(cats, text):
    m = re.search(r'Cuisine of (?:the )?([A-Z][\w ]+?)\s*[|\]]', text)
    if m and m.group(1).lower() in COUNTRY: return COUNTRY[m.group(1).lower()]
    for c in cats:
        if c.lower().startswith('recipes using'): continue
        cl = c.lower().replace(' recipes', '').replace(' cuisine', '').strip()
        if cl in COUNTRY: return COUNTRY[cl]
    return ''

def guess_country_de(cats):
    for c in cats:
        m = re.match(r'(.+?)\s+Küche', c.strip())
        if m and m.group(1).lower() in DE_KUECHE: return DE_KUECHE[m.group(1).lower()]
    return ''

# ---------------- Rezept parsen ----------------
SIG = re.compile(r'^(erfasst (von|am)|erfaßt|--|autor\b|quelle|source|from:|submitted by|contributed by|kategorie|rezept (von|aus)\b|gefunden (in|bei)|\*+$|=+$)', re.I)
CREDIT = re.compile(r'(erfasst von|erfaßt von|post von|gepostet|newsgroup|usenet|mealmaster|:?z\d+\)|meal-master)', re.I)
SKIP_ING = re.compile(r'^(siehe|see also|für \d+ personen?:?$|zutaten:?$|ingredients:?$)', re.I)
PORTION_LINE = re.compile(r'^(?:zutaten )?(?:für|for|serves|makes|reicht für|ergibt)\s+(?:ca\.?|etwa|about)?\s*(\d+|%s)(?:\s*(?:-|–|bis|to)\s*\d+)?\s*(?:person\w*|portion\w*|people|servings?)?\s*[:.]?$' % '|'.join(ZAHLWORT), re.I)

def cut_sentence(t, n=420):
    """kürzt an einem Satzende"""
    if len(t) <= n: return t
    k = max(t.rfind(x, 0, n) for x in ('. ', '! ', '? '))
    return t[:k + 1] if k > 80 else t[:t.rfind(' ', 0, n)] + ' …'

def lead(lines, title):
    """erste Absätze des Vorspanns, ohne Navigationszeilen"""
    paras = []
    for k, p in list_items(lines):
        if k != 'p': continue
        c = clean_inline(p)
        if c.startswith('|') or c.count('|') > 1: continue
        c = re.sub(r'^(?:Cookbook(?:\s*\|)?|Kochbuch)\s*', '', c)
        if len(c) > 25 and c.count(' ') > 2 and not re.match(r'(Datei|File|Bild|Image):', c): paras.append(c)
    return cut_sentence(' '.join(paras[:2])) if paras else ''

def parse(title, text, lang):
    if re.search(r'^#(weiterleitung|redirect)', text.strip(), re.I): return None
    raw = re.sub(r'_(?=[^\[\]]*\]\])', ' ', text)
    cats = [c.strip().lstrip('_ ') for c in re.findall(r'\[\[(?:Kategorie|Category):(?:Kochbuch/\s*)?([^\]|\n]+)', raw)]
    main = param(re.sub(r'<!--.*?-->', '', raw, flags=re.S), 'Category', 'Kategorie')
    main = re.sub(r'^(Kochbuch/\s*)', '', main)
    if '=' in main or '{' in main or (lang == 'en' and not re.search(r'recipes|beverage|dishes|soups|salads', main, re.I)): main = ''
    L = LANG[lang]
    meta_portions = param(raw, 'Portionen', 'servings')
    meta_yield = param(raw, 'yield') if lang == 'en' else ''
    meta_time = param(raw, 'Zubereitungszeit', 'Zeit bis Servierung', 'time')
    meta_diff = param(raw, 'Schwierigkeitsgrad', 'difficulty')
    meta_veg = param(raw, 'Vegetarisch')
    img = ''
    m = re.search(r'\|\s*(?:Bild|Image)\s*=\s*(?:\[\[(?:Image|File|Bild|Datei):)?([^|\]\n]+\.(?:jpe?g|png|webp))', raw, re.I)
    if m: img = m.group(1).strip()
    if lang == 'de':
        tm = re.search(r'Rezeptmenge für:\s*\n\|\s*([^\n]+)', raw); meta_portions = meta_portions or (tm.group(1) if tm else '')
        tz = re.search(r'Zeitbedarf:\s*\n\|\s*([^\n]+)', raw); meta_time = meta_time or (tz.group(1) if tz else '')
        dz = re.search(r'\[\[Bild:(\d)v5', raw); meta_diff = meta_diff or (dz.group(1) if dz else '')
    body = drop_blocks(raw)
    body = re.sub(r'\{\{\s*(?:recipe|ingredient|technique)\s*\}\}[^\n]*', '', body, flags=re.I)   # Navigationszeile
    body = strip_tables(strip_templates(expand_templates(body)))
    secs = sections(body)
    ing, steps, tips, desc, persons, bild = [], [], [], '', 0, []
    mode, seen_body, ober, fertig = None, False, 9, 0
    for lvl, head, lines in secs:
        h = head.lower()
        if lvl and re.match(r'(zutaten|ingredients)\b', h):    # Seite mit mehreren Rezepten: das erste übernehmen, zu dem es eine Zubereitung gibt
            if len([x for x in ing if x[0] != '#']) > 1 and ober < lvl and mode != 'tips' and not fertig:
                if any(x[0] != '#' for x in steps): fertig = ober
                else: ing = []
            ober = 9
        elif lvl: ober = min(ober, lvl)
        if fertig and (lvl > fertig or not re.search(L['tips'], h)): mode = None; continue
        if lvl == 0 or (lvl == 1 and not seen_body and mode is None and not re.search(L['ing'], h)):
            desc = desc or lead(lines, title)
            continue
        seen_body = True
        sub = None
        if lvl <= 2:
            mode = 'ing' if re.search(L['ing'], h) and (not re.search(L['steps'], h) or re.match(r'zutaten für ', h)) else 'steps' if re.search(L['steps'], h) else 'tips' if re.search(L['tips'], h) else None
        else:
            if mode is None:
                if re.search(L['ing'], h): mode = 'ing'
                elif re.search(L['steps'], h): mode = 'steps'
            elif lang == 'de' and mode == 'steps' and re.match(r'zutaten\b(?!.*(?:vorbereit|misch|schneid|verarbeit|wiegen))', h): mode = 'ing'      # „== Grundrezept ==“ mit eigenen Unterabschnitten
            elif lang == 'de' and mode == 'ing' and re.match(r'zubereitung\b', h): mode = 'steps'
            sub = head
        if mode == 'ing':
            persons = persons or head_servings(h)
            if h.startswith('bezug'): continue                       # Bezugsquellen
            if lvl > 2 and head and not re.match(r'(zutaten|ingredients)$', h): ing.append('#' + head)
            elif lvl <= 2 and re.search(r'für (die|den|das) ', h): ing.append('#' + gross(re.sub(r'^zutaten\s*', '', head, flags=re.I).strip()))
            elif lang == 'de' and lvl <= 2 and not re.search(r'^zutaten|bezug|(?:grund|der )zutaten', h) and len(head) < 40: ing.append('#' + gross(head.strip(' :')))
            elif lang == 'de' and re.match(r'zutaten\b.*\(([A-ZÄÖÜ][a-zäöüß -]{2,30})\)$', head, re.I) and not re.search(r'person|portion|stück|optional', h): ing.append('#' + gross(re.search(r'\(([^)]*)\)$', head).group(1)))
            for k, it in list_items(lines, lang == 'de', True):
                c = clean_inline(it.lstrip('\x02'))
                if it.startswith('\x02'):
                    if c and not SIG.match(c): ing.append('#' + gross(re.sub(r'^zutaten\s+(?=für)', '', c, flags=re.I)))
                    continue
                pm = PORTION_LINE.match(c)
                if pm:
                    g = pm.group(1).lower(); persons = persons or (int(g) if g.isdigit() else ZAHLWORT.get(g, 0)); continue
                if not c or len(c) > 220 or SKIP_ING.match(c) or SIG.match(c): continue
                if k == 'li': ing.append(c)
                elif ing_kopf(it, c):
                    kopf = ing_kopf(it, c)
                    if not (ing and ing[-1][0] == '#') or ing[-1].startswith('#Und '): ing.append('#' + kopf)
                    elif kopf != 'Optional': ing[-1] += ': ' + kopf[0].lower() + kopf[1:]
        elif mode == 'steps':
            tipp = sub and re.match(r'(tipps?|tips?|notes?|hinweise?|anmerkungen?|storage|lagerung)$', h)     # Tipps als Unterabschnitt der Zubereitung
            if sub and not tipp:
                x = step_head(head)
                if x: steps.append('#' + x)
            for k, it in list_items(lines, lang == 'de'):
                kopf = it.startswith('\x02'); it = it.lstrip('\x02')
                c = step_text(clean_inline(it))
                if len(c) < 3 or SIG.match(c) or CREDIT.search(c) or KEIN_SCHRITT.search(c): continue
                if k == 'bild': bild.append(c); continue
                if tipp:
                    if 15 < len(c) < 500 and len(tips) < 8: tips.append(c)
                    continue
                if re.match(r"\s*(?:'''[^']{2,60}'''|\*\*[^*]+\*\*)\s*:?\s*$", it) or kopf:        # ganze Zeile fett: Zwischenüberschrift
                    x = step_head(c)
                    if x: steps.append('#' + x)
                    continue
                steps.extend(split_long(c))
        elif mode == 'tips':
            for k, it in list_items(lines):
                c = clean_inline(it.lstrip('\x02'))
                if k == 'bild' or SIG.match(c) or CREDIT.search(c) or KEIN_SCHRITT.search(c): continue
                if 15 < len(c) < 500 and len(tips) < 8: tips.append(c)
    ing = [x for x in ing if x != '#']
    if len([x for x in steps if x[0] != '#']) < 2 and len(bild) > 2: steps = steps + bild        # Anleitung nur als Bilderfolge
    # leere Gruppenüberschriften entfernen
    leer = lambda L: [x for i, x in enumerate(L) if not (x.startswith('#') and (i + 1 == len(L) or L[i + 1].startswith('#')))]
    ing, steps = leer(ing), leer(steps[:70])
    real_ing = [x for x in ing if not x.startswith('#')]
    if len(real_ing) < 2 or not any(x[0] != '#' for x in steps): return None
    name = re.sub(r'^(Kochbuch/\s*|Cookbook:)', '', title).strip()
    if '/' in name: return None
    if desc and desc[0].islower(): desc = name + ' ' + desc
    country = guess_country_de(cats) if lang == 'de' else guess_country_en(cats, raw)
    catlow = ' '.join(cats).lower()
    v = 2 if ('vegan' in catlow or meta_veg.lower().startswith('vegan')) else 1 if ('vegetar' in catlow or meta_veg.lower().startswith('ja')) else 0
    cat = guess_cat(cats, name, v, main, real_ing)
    try: d = max(1, min(3, round(int(re.search(r'\d', meta_diff).group(0)) * 3 / 5 + 0.2)))
    except Exception: d = 2
    t = minutes(meta_time)
    pp, stk = portions(meta_portions, meta_yield, name)
    pp = pp or persons
    url = ('https://de.wikibooks.org/wiki/' if lang == 'de' else 'https://en.wikibooks.org/wiki/') + title.replace(' ', '_')
    return {'n': name, 'c': cat, 'k': country, 'p': pp or 4, 'pe': 0 if pp else 1, 'y': stk, 't': t, 'd': d, 'v': v, 'l': lang,
            'g': ing[:80], 's': steps, 'x': tips, 'desc': desc, 'img': img, 'u': url, 'main': main}

DEV_RX = [
    ('a', r'air ?fryer|heißluftfritteuse'), ('d', r'pressure cooker|instant pot|schnellkochtopf|dampfdrucktopf'),
    ('s', r'slow cooker|crock ?pot|schongarer'), ('m', r'microwave|mikrowelle'), ('g', r'\bgrill|barbecue|bbq'),
    ('o', r'\boven|\bbake|baking|roast|broil|backofen|\bofen|backen|überbacken|gratin'),
    ('h', r'\bpan\b|\bpot\b|skillet|saucepan|\bwok|\bboil|simmer|\bfry|fried|saut|stove|over (low|medium|high) heat|pfanne|topf|kochen|braten|köcheln|dünsten|erhitzen|aufkochen|rösten'),
]
def devices(steps):
    t = ' '.join(steps).lower()
    found = ''.join(k for k, rx in DEV_RX if re.search(rx, t))
    return found or 'k'

def main():
    out_dir = sys.argv[3]
    os.makedirs(out_dir, exist_ok=True)
    recipes = []
    for path, lang in ((sys.argv[1], 'de'), (sys.argv[2], 'en')):
        data = json.load(open(path))
        for title in sorted(data):
            r = parse(title, data[title], lang)
            if r: recipes.append(r)
    # Dubletten nach Name/Sprache entfernen
    seen, uniq = set(), []
    for r in recipes:
        key = (r['l'], r['n'].lower())
        if key in seen: continue
        seen.add(key); uniq.append(r)
    CH = 250
    index = []
    for i, r in enumerate(uniq):
        r.pop('main', None)
        r['i'] = 'wb-%s-%d' % (r['l'], i)
        index.append([r['i'], r['n'], r['c'], r['k'], r['v'], r['t'], r['l'], i // CH, 1 if r['img'] else 0, devices(r['s'])])
    for f in os.listdir(out_dir):
        if f.startswith('chunk-') or f == 'index.js': os.remove(os.path.join(out_dir, f))
    for ci in range(math.ceil(len(uniq) / CH)):
        part = uniq[ci * CH:(ci + 1) * CH]
        with open(os.path.join(out_dir, 'chunk-%02d.js' % ci), 'w') as fh:
            fh.write('/* Wikibooks-Rezepte, Lizenz CC BY-SA. Automatisch erzeugt von tools/import_wikibooks.py */\n')
            fh.write('KA_WEB_CHUNK(%d,' % ci + json.dumps(part, ensure_ascii=False, separators=(',', ':')) + ');\n')
    with open(os.path.join(out_dir, 'index.js'), 'w') as fh:
        fh.write('/* Suchindex: [id, name, kategorie, land, vegetarisch, minuten, sprache, chunk, hatBild, geraete]. Erzeugt von tools/import_wikibooks.py */\n')
        fh.write('window.KA_WEB_INDEX=' + json.dumps(index, ensure_ascii=False, separators=(',', ':')) + ';\n')
    by = {}
    for r in uniq: by[(r['l'], r['c'])] = by.get((r['l'], r['c']), 0) + 1
    print('rezepte', len(uniq), 'de', sum(1 for r in uniq if r['l'] == 'de'), 'en', sum(1 for r in uniq if r['l'] == 'en'))
    print(sorted(by.items()))

if __name__ == '__main__':
    main()
