#!/usr/bin/env python3
"""Kategorie nach deutschem Namen und Ernährungsform nachbessern (die Vorlage der Quelle passt oft nicht).

Reihenfolge: HAND (nach ID), dann die erste passende Regel, dann Widersprüche zwischen Kategorie und Ernährungsform.
"""
import re

HAND = {'wb-de-63': 'snacks', 'wb-de-215': 'pasta', 'wb-de-307': 'saucen', 'wb-de-511': 'brot', 'wb-de-547': 'brot', 'wb-de-38': 'brot', 'wb-de-562': 'fleisch',
        'wb-de-574': 'snacks', 'wb-de-349': 'fruehstueck', 'wb-de-383': 'fruehstueck', 'wb-de-416': 'fruehstueck',
        'wb-en-677': 'snacks', 'wb-en-883': 'fleisch', 'wb-en-931': 'beilagen', 'wb-en-997': 'fisch', 'wb-en-1040': 'fleisch', 'wb-en-1075': 'beilagen', 'wb-en-1120': 'fleisch',
        'wb-en-1255': 'beilagen', 'wb-en-1320': 'beilagen', 'wb-en-1759': 'beilagen', 'wb-en-1792': 'beilagen', 'wb-en-1857': 'fleisch', 'wb-en-1901': 'fleisch', 'wb-en-2352': 'fleisch',
        'wb-en-2630': 'beilagen', 'wb-en-2756': 'snacks', 'wb-en-2869': 'beilagen', 'wb-en-2889': 'beilagen', 'wb-en-2922': 'beilagen', 'wb-en-3169': 'suppen', 'wb-en-3239': 'beilagen',
        'wb-en-3536': 'saucen', 'wb-en-3806': 'beilagen', 'wb-en-4101': 'beilagen', 'wb-en-4270': 'kuchen', 'wb-en-1360': 'snacks', 'wb-en-1769': 'beilagen', 'wb-en-3720': 'dessert',
        'wb-en-1145': 'saucen', 'wb-en-1834': 'saucen', 'wb-en-2791': 'kuchen', 'wb-en-2792': 'kuchen', 'wb-en-4266': 'kuchen', 'wb-en-2100': 'brot', 'wb-en-2724': 'brot', 'wb-en-2807': 'brot',
        'wb-en-3502': 'brot', 'wb-en-1494': 'brot', 'wb-en-1493': 'brot', 'wb-en-2033': 'snacks', 'wb-en-2031': 'snacks', 'wb-en-3083': 'pasta', 'wb-en-2584': 'pasta', 
        'wb-en-1732': 'kuchen', 'wb-en-3121': 'getraenke', 'wb-en-2904': 'fruehstueck', 'wb-en-2981': 'snacks',
        'wb-en-1147': 'snacks', 'wb-en-1166': 'veggie', 'wb-en-4034': 'snacks', 'wb-en-1026': 'snacks', 'wb-en-4086': 'dessert', 'wb-en-1112': 'suppen', 'wb-en-1672': 'fleisch',
        'wb-en-3725': 'suppen', 'wb-en-4106': 'suppen', 'wb-en-4197': 'suppen', 'wb-en-3132': 'suppen', 'wb-en-2274': 'suppen', 'wb-en-1283': 'suppen'}

REGELN = [
    ('fruehstueck', r'pfannkuchen|pancake|\bwaffeln?\b|\bcrêpes?\b|omelett|rührei\b|frittata|müsli\b|granola|porridge|pikelets|french toast', r'berliner|flammkuchen|torte|kartoffel|zucchini|herzhaft|stroopwafel|rolex|reis nach|röllchen|nudel|backmischung|auflauf|dosa|sandwich|pommes|frühlingszwiebel|scallion|soße|suppe'),
    ('suppen', r'suppe\b|\bsuppe|eintopf\b|chowder|borschtsch|gazpacho|minestrone|gumbo', r'für suppe|suppengrün|suppenklöß|einlage|gewürz|brühwürfel|suppennudel|auflauf|teigplatten für|suppenbasis'),
    ('pasta', r'spaghetti(?!soße|kürbis|squash)|lasagne|makkaroni(?!salat)|kässpätzle|\bspätzle|tagliatelle|fettuccine|\bpenne\b|linguine|tortellini|tortelloni|\bnudeln mit|mit nudeln|-nudeln\b|nudelauflauf|gnocchi', r'salat|suppe|für ravioli|kotelett|saltimbocca|schoko|gewürz|soße für|kürbis|rosto-soße'),
    ('saucen', r'(?<!mit )(?:konfitüre|marmelade|relish|ketchup|\bchutney|salatsoße|dressing|vinaigrette|currypaste|mayonnaise|\bpesto)(?:$| \()|(?<!in )(?<!mit )\b\w*(?:dip)\b(?:$| \()', r' mit |kuchen|torte|rolle|kekse|sandwich|brot|salat mit|in \w+dressing|huhn|hähnchen|fisch'),
    ('brot', r'fladenbrot|(?<!stachel)brötchen(?:$| \()|kekse?(?:$| \()|cookies', r'gefüllt|mit |käsebrot|sirup|frittiertes brot|rolex|torte|pudding|speiseeis|pizza'),
]


def fix(i, name, c, v):
    """i = ID, name = deutscher Name, c = Kategorie der Quelle, v = Ernährungsform (diet.py)"""
    if i in HAND: return HAND[i]
    for cat, ja, nein in REGELN:
        if re.search(ja, name, re.I) and not re.search(nein, name, re.I):
            c = cat; break
    if c == 'veggie' and v in (3, 4):
        if re.search(r'risotto|reis|pila[wu]|bohnen|linsen|püree|kartoffel|brei', name, re.I): return 'beilagen'
        if re.search(r'curry-?paste|soße|sambal', name, re.I): return 'saucen'
        if re.search(r'suppe|eintopf', name, re.I): return 'suppen'
        return 'fisch' if v == 4 else 'fleisch'
    if c in ('fleisch', 'fisch') and v in (1, 2): return 'veggie'
    return c
