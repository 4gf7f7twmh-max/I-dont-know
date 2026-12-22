#!/usr/bin/env python3
"""Kategorie nach deutschem Namen und Ernährungsform nachbessern (die Vorlage der Quelle passt oft nicht).

Reihenfolge: HAND (nach ID), dann die erste passende Regel, dann Widersprüche zwischen Kategorie und Ernährungsform.
"""
import re

# Kategorie → Nummern der Rezepte (ohne „wb-en-“, deutsche mit „de-“). Von Hand nach Name und Zutaten entschieden.
_GRUPPEN = {
    'beilagen': 'de-219 4101 679 754 781 911 931 1018 1042 1075 1156 1243 1255 1320 1522 1551 1759 1769 1792 1806 1934 2630 2662 2830 2869 2889 2922 2944 2982 3011 3124 3128 '
        '3173 3202 3226 3239 3260 3507 3570 3806 3830 3896 4189 4190 4193 4255 4298 4329 4330',
    'brot': 'de-38 2707 de-511 de-547 1105 1432 1493 1494 1673 1674 1956 1957 1958 2100 2724 2807 2813 2942 3192 3282 3367 3502',
    'dessert': 'de-72 de-83 de-104 de-105 de-469 744 915 1084 1155 1363 1370 1395 1406 1585 1985 2366 2372 2392 2405 2425 2428 2443 2515 3295 3401 3402 3510 3645 3720 '
        '3899 4013 4018 4086 4145 4247 4269 4334',
    'fisch': 'de-270 997 1995 3037 3170 3642 3837 4095 4276',
    'fleisch': 'de-115 de-269 de-271 de-335 de-398 de-512 de-562 820 883 977 1015 1040 1120 1290 1655 1672 1752 1772 1849 1857 1909 1910 2045 2115 2352 2407 2414 '
        '2684 2747 2847 3028 3144 3164 3187 3216 3399 3625 3737 3849 3933 4029 4134 4235 4246 4341 4342',
    'fruehstueck': 'de-349 de-383 de-416 de-551 de-557 1007 1056 1072 2193 2454 2746 2904 2919 3038 3461 3644 3673',
    'getraenke': 'de-530 2260 3121',
    'kuchen': 'de-10 de-492 de-498 735 875 1077 1193 1235 1250 1397 1539 1542 1578 1579 1732 1817 2475 2510 2522 2775 2791 2792 3071 3280 3310 3364 3505 3506 4266 '
        '4270',
    'pasta': 'de-215 1293 1302 1413 2557 2584 3030 3083',
    'salate': '3460',
    'saucen': 'de-307 de-468 de-518 de-596 746 813 925 972 1145 1186 1339 1398 1424 1816 1834 2195 2200 2202 2232 2244 2245 2246 2247 2355 2793 2800 2970 2994 3160 '
        '3167 3168 3293 3407 3467 3468 3477 3536 3632 3793 3808 3831 4020 4240 4333 4343',
    'snacks': 'de-45 de-56 de-63 de-64 de-70 de-169 de-478 de-486 de-574 677 764 828 963 975 1026 1049 1147 1206 1222 1234 1237 1310 1360 1519 1545 1612 1633 1654 '
        '1741 1771 1848 1876 1880 1895 2015 2031 2033 2084 2203 2354 2402 2450 2462 2592 2756 2805 2821 2877 2880 2915 2946 2981 2985 3062 3181 3194 3305 3316 '
        '3589 3610 3772 3817 4034 4094 4120 4187 4244 4268 4294',
    'suppen': 'de-44 1112 1283 2274 3132 3169 3525 3725 4106 4197',
    'veggie': 'de-543 de-575 693 694 798 1166 1744 1798 1853 1901 2017 2531 2532 2656 2687 2949 3064 3162 3163 3165 3236 3244 3251 3254 3511 3661 3693 3775 3822 3913 '
        '4123 4125 4127 4320',
}
HAND = {'wb-' + (x if x.startswith('de-') else 'en-' + x): c for c, ids in _GRUPPEN.items() for x in ids.split()}

REGELN = [
    ('fruehstueck', r'pfannkuchen|pancake|\bwaffeln?\b|\bcrêpes?\b|omelett|rührei\b|frittata|müsli\b|granola|porridge|pikelets|french toast', r'berliner|flammkuchen|torte|kartoffel|zucchini|herzhaft|stroopwafel|rolex|reis nach|röllchen|nudel|backmischung|auflauf|dosa|sandwich|pommes|frühlingszwiebel|scallion|soße|suppe'),
    ('suppen', r'suppe\b|\bsuppe|eintopf\b|chowder|borschtsch|gazpacho|minestrone|gumbo', r'für suppe|suppengrün|suppenklöß|einlage|gewürz|brühwürfel|suppennudel|auflauf|teigplatten für|suppenbasis'),
    ('pasta', r'spaghetti(?!soße|kürbis|squash)|lasagne|makkaroni(?!salat)|kässpätzle|\bspätzle|tagliatelle|fettuccine|\bpenne\b|linguine|tortellini|tortelloni|\bnudeln mit|mit nudeln|-nudeln\b|nudelauflauf|gnocchi', r'salat|suppe|für ravioli|kotelett|saltimbocca|schoko|gewürz|soße für|kürbis|rosto-soße'),
    ('saucen', r'(?<!mit )(?:konfitüre|marmelade|relish|ketchup|\bchutney|salatsoße|dressing|vinaigrette|currypaste|mayonnaise|\bpesto)(?:$| \()|(?<!in )(?<!mit )\b\w*(?:dip)\b(?:$| \()', r' mit |kuchen|torte|rolle|kekse|sandwich|brot|salat mit|in \w+dressing|huhn|hähnchen|fisch'),
    ('kuchen', r'muffins?\b|cupcakes?\b|\bbrownies?\b', r'mais|english|speck|käse|kräuter|herzhaft'),
    ('brot', r'^zimtsterne|makronen(?:$| \()|vanillekipferl|lebkuchen(?:$| \()|lebkuchenkekse|nussecken|bethmännchen|^spritzgebäck|^shortbread|spekulatius|springerle|engelsaugen|snickerdoodles|kekse? [IV]+$|kekse ohne|teigplätzchen', r'ohne backen|schoko-makronen|torte|kokospyramiden'),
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
