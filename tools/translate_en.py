#!/usr/bin/env python3
"""Übersetzt Namen und Zutaten der englischen Wikibooks-Rezepte ins Deutsche.

Die Übersetzungen liegen als Tabellen (englisch TAB deutsch) in tools/translations/:
  names.tsv   Rezeptnamen
  cores.tsv   Zutaten ohne Menge und Einheit, kleingeschrieben ("freshly grated parmesan cheese")
  preps.tsv   Zusätze nach dem Komma und Klammertexte ("finely chopped", "(optional)")
  heads.tsv   Zwischenüberschriften in Zutatenlisten ("#Brownie")
Mengen und Einheiten übersetzt das Skript selbst, Unzen, Pfund und US-Hohlmaße rechnet es in Gramm und Milliliter um.

  python3 tools/translate_en.py --fehlend DIR   schreibt fehlende Einträge nach DIR/missing_*.txt
  python3 tools/translate_en.py                 übersetzt Chunks und Index

Der Originalname bleibt im Feld 'on' (für die Suche und die Foto-Werkzeuge), die Originalzutaten im Feld 'og'.
Das Skript startet immer von den Originalen und kann beliebig oft laufen.
"""
import json, os, re, sys
from fractions import Fraction

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
WEB = os.path.join(ROOT, 'data', 'web')
TR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'translations')

FRAC = {'½': '1/2', '¼': '1/4', '¾': '3/4', '⅓': '1/3', '⅔': '2/3', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8'}
QTY = re.compile(r'^\s*((?:\d+(?:[.,]\d+)?|[½¼¾⅓⅔⅛⅜⅝⅞])(?:\s*(?:\d+/\d+|[½¼¾⅓⅔⅛⅜⅝⅞]))?(?:/\d+)?'
                 r'(?:\s*(?:-|–|to|or)\s*(?:\d+(?:[.,]\d+)?|[½¼¾⅓⅔⅛⅜⅝⅞])(?:\s*(?:\d+/\d+|[½¼¾⅓⅔⅛⅜⅝⅞]))?(?:/\d+)?)?)\s*(?:x\s+)?')

# Einheit: (Muster, deutsch Einzahl, deutsch Mehrzahl, Umrechnung (Faktor, Zieleinheit) oder None)
UNITS = [
    (r'(?:us\s+)?(?:fl\.?|fluid)\s?(?:oz|ounces?)\.?', '', '', (30, 'ml')),
    (r'(?:us |u\.s\. |metric )?cups?|c\.', 'Tasse', 'Tassen', None),
    (r'(?-i:T)\.?', 'EL', 'EL', None),             # T = Esslöffel, t = Teelöffel (nur genaue Schreibung)
    (r'(?-i:t)\.?', 'TL', 'TL', None),
    (r'(?:us |metric )?tablespoons?|tbsps?\.?|tbs\.?|tbl\.?', 'EL', 'EL', None),
    (r'(?:us |metric )?teaspoons?|tsps?\.?', 'TL', 'TL', None),
    (r'ounces?|oz\.?', '', '', (28.35, 'g')),
    (r'pounds?|lbs?\.?', '', '', (453.6, 'g')),
    (r'(?:us )?quarts?|qts?\.?', '', '', (946, 'ml')),
    (r'(?:us )?pints?|pts?\.?', '', '', (473, 'ml')),
    (r'(?:us )?gallons?|gal\.?', '', '', (3785, 'ml')),
    (r'sticks?', '', '', (113, 'g')),          # US-Butterstange
    (r'inch(?:es)?|in\.', '', '', (2.5, 'cm')),
    (r'kilograms?|kilos?|kg', 'kg', 'kg', None),
    (r'grams?|grammes?|g', 'g', 'g', None),
    (r'millilit(?:er|re)s?|ml|mL', 'ml', 'ml', None),
    (r'centilit(?:er|re)s?|cl', 'cl', 'cl', None),
    (r'decilit(?:er|re)s?|dl', 'dl', 'dl', None),
    (r'lit(?:er|re)s?|l|L', 'l', 'l', None),
    (r'centimet(?:er|re)s?|cm', 'cm', 'cm', None),
    (r'pinch(?:es)?', 'Prise', 'Prisen', None),
    (r'dash(?:es)?', 'Spritzer', 'Spritzer', None),
    (r'cloves?', 'Zehe', 'Zehen', None),
    (r'cans?|tins?', 'Dose', 'Dosen', None),
    (r'packages?|pkgs?\.?|packets?|packs?', 'Packung', 'Packungen', None),
    (r'slices?', 'Scheibe', 'Scheiben', None),
    (r'pieces?|pcs?\.?', 'Stück', 'Stück', None),
    (r'bunch(?:es)?', 'Bund', 'Bund', None),
    (r'sprigs?', 'Zweig', 'Zweige', None),
    (r'handfuls?', 'Handvoll', 'Handvoll', None),
    (r'heads?', 'Kopf', 'Köpfe', None),
    (r'stalks?', 'Stange', 'Stangen', None),
    (r'jars?', 'Glas', 'Gläser', None),
    (r'bottles?', 'Flasche', 'Flaschen', None),
    (r'envelopes?|sachets?', 'Tütchen', 'Tütchen', None),
    (r'containers?|tubs?', 'Becher', 'Becher', None),
    (r'drops?', 'Tropfen', 'Tropfen', None),
    (r'leaves|leaf', 'Blatt', 'Blätter', None),
    (r'ea\.?|each', '', '', 'drop'),
]
UNIT_RE = [(re.compile(r'^-?(?:%s)(?=[\s,(]|$)\.?\s*(?:of\s+)?' % p, re.I), s, pl, cv) for p, s, pl, cv in UNITS]
METRIC_IN_PAREN = re.compile(r'(\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?)\s*(g|kg|ml|l|cl|dl|grams?|grammes?|kilograms?|kilos?|millilit(?:er|re)s?|lit(?:er|re)s?)\b', re.I)
US_ONLY = re.compile(r'(?:(?:about|approx\.?|approximately|each|total|ea\.?|fl\.?|oz\.?|ounces?|lbs?\.?|pounds?|inch(?:es)?|in\.|cups?|c\.|tbsp\.?|tsp\.?|tablespoons?|teaspoons?|sticks?|pints?|quarts?)\s*)+', re.I)
TASTE = re.compile(r'\s+(or\s+to\s+taste|to\s+taste|as\s+needed|as\s+required)$', re.I)


# Eine US-Tasse (240 ml) in Gramm, übliche Küchenwerte für die englische Zutat; 'ml' = flüssig, None = Tasse stehen lassen.
# Der erste Treffer gilt, deshalb stehen genaue Bezeichnungen vor allgemeinen.
CUP = [(re.compile(rx), w) for rx, w in [
    (r'\bice\b(?! ?cream| ?water)|wood|chips? for|mesquite|hickory|petals|tortilla|cracker(?!s? crumbs)|cereal|flakes?\b(?!.*coconut)|\brubs?\b|seasoning|marinade|stuffing|filling|frosting|\bicing\b(?! sugar)|whipped|cool whip|milk powder|(?:powdered|dry|dried) (?:\w+ )?milk|powdered butter|buttermilk powder|mix\b|tea leaves|coffee beans|ground coffee|instant coffee|leaves|leaf\b|sprigs?|kosher|coarse (?:sea )?salt', None),
    (r'bouillon (?:cube|powder)|(?:stock|bouillon) (?:cube|powder)', None),
    (r'\b(?:broth|stock|bouillon|consomm[ée]|dashi)\b', 'ml'),
    (r'egg whites?|egg yolks?|beaten eggs?|liquid egg', 240),
    (r'(?:peanut|almond|cashew|nut|groundnut|sunflower) ?(?:butter|paste)|tahini|nutella', 255),
    (r'cream cheese|mascarpone|neufch[âa]tel|philadelphia', 230),
    (r'cream of (?:mushroom|chicken|celery|coconut)|condensed (?:cream|soup)', 'ml'),
    (r'cream of (?:tartar|wheat)', None),
    (r'ice cream|sherbet|sorbet', 135),
    (r'sour cream|cr[èe]me fra[iî]che|smetana', 230),
    (r'ricotta|cottage cheese|quark|fromage blanc|curd cheese', 235),
    (r'yogh?urt|curds?\b|labneh|kefir cheese', 240),
    (r'mayonnaise|\bmayo\b|miracle whip|aioli', 225),
    (r'cocoa butter', 215),
    (r'coconut (?:milk|water|cream|oil)|(?:almond|soy|oat|rice|cashew|hemp) ?milk', 'ml'),
    (r'buttermilk|half-and-half|half and half|\bmilk\b|\bcream\b|creamer|kefir', 'ml'),
    (r'shortening|crisco', 190),
    (r'\bghee\b|\blard\b|\bsuet\b|tallow|dripping', 205),
    (r'\bbutter\b(?! ?(?:beans?|lettuce|nut))|margarine', 225),
    (r'(?:tomato|curry|miso|chil[ie]|chilli|sesame|harissa|date|tamarind|bean|pepper) ?(?:paste|bean paste)|\bmiso\b|gochujang|doenjang', 260),
    (r'hummus|pesto|guacamole|refried beans', 240),
    (r'apple ?sauce|pumpkin pur[ée]e|canned pumpkin|mashed (?:pumpkin|squash)', 245),
    (r'mustard(?! (?:powder|seeds?|greens?))(?<!dry mustard)(?<!dried mustard)(?<!ground mustard)', 250),
    (r'\b(?:sauce|ketchup|catsup|salsa|dressing|vinaigrette|passata|gravy|sofrito)\b|tomato pur[ée]e|pur[ée]ed tomatoes', 'ml'),
    (r'\bhoney\b(?! beans?)|molasses|treacle', 340),
    (r'\bjam\b|\bjell(?:y|ies)\b|preserves?\b|marmalade|chutney', 320),
    (r'^(?:(?:white|granulated|caster|superfine) )*sugar or\b', 200),
    (r'\b(?:water|juices?|wines?|vinegars?|cider|beer|ale|stout|lager|vodka|rum|brandy|cognac|tequila|bourbon|whisk(?:e)?y|sherry|port|marsala|vermouth|sake|mirin|liqueur|schnapps|gin|champagne|prosecco|sauvignon|riesling|burgundy|coffee|espresso|tea|syrup|nectar|soda|cola|coke|lemonade|ginger ale|sprite|oils?|brine|liquid|aguardiente|cacha[çc]a|triple sec|grenadine|lye)\b(?! (?:beans?|chestnuts?|leaves|powder|crackers?|cress|leaf))', 'ml'),
    (r'(?:confectioner\'?s?\'?|powdered|icing|10x|glaz(?:e|ing)) ?sugar|sugar, powdered', 120),
    (r'brown sugar|muscovado|demerara|turbinado|jaggery|piloncillo|palm sugar|panela|cane sugar', 210),
    (r'\bsugar\b(?! (?:snap|peas?|substitute|cubes?))|splenda|erythritol|xylitol', 200),
    (r'almond (?:flour|meal)|ground almonds?|ground (?:nuts|hazelnuts|walnuts|pecans)', 100),
    (r'cake flour|pastry flour', 115),
    (r'rice flour|rice powder', 155),
    (r'corn ?(?:starch|flour)|potato (?:starch|flour)|arrowroot|tapioca (?:starch|flour)|cassava starch|\bstarch\b|custard powder', 125),
    (r'corn ?meal|polenta|maize (?:meal|flour)|\bgrits\b', 155),
    (r'masa (?:harina|flour)|masa\b', 115),
    (r'semolina|\bsooji\b|\bsuji\b|\brava\b', 165),
    (r'(?:chickpea|gram|garbanzo|urad|lentil) flour|\bbesan\b', 105),
    (r'rye flour|oat flour', 105),
    (r'\bflour\b', 125),
    (r'\b(?:cooked|leftover|steamed|boiled|day-old) (?:[\w-]+ ){0,4}rice|\brice\b.*\bcooked\b', 160),
    (r'\brice\b(?! (?:noodles?|paper|cakes?|krispies|cereal))', 190),
    (r'steel.?cut oats', 170),
    (r'\boats?\b|oatmeal(?! cookies?)', 90),
    (r'couscous|quinoa', 175),
    (r'bulg[ua]r|cracked wheat', 150),
    (r'\bbarley\b|\bmillet\b|buckwheat groats|\bfarro\b|spelt berries|wheat berries', 190),
    (r'wheat germ', 115),
    (r'\bbran\b', 60),
    (r'(?:fresh|soft) (?:white )?bread ?crumbs|panko', 55),
    (r'bread ?crumbs|dry crumbs|matzo meal', 110),
    (r'(?:graham|cracker|biscuit|cookie|wafer|oreo)s? crumbs|crushed (?:graham|crackers|cookies)', 100),
    (r'(?:green|string|runner|french|wax) beans?|haricots? verts?', 110),
    (r'bean ?sprouts?', 100),
    (r'\b(?:cooked|canned|drained|boiled|tinned) (?:[\w-]+ ){0,3}(?:beans?|chickpeas?|garbanzos?|lentils?|peas)|(?:beans?|chickpeas?|lentils?).*\b(?:cooked|canned|drained)\b', 170),
    (r'\b(?:lentils?|dh?all?|daal|masoor|moong|mung|toor|chana|urad)\b', 190),
    (r'(?:dried|dry|raw|split|uncooked) (?:[\w-]+ ){0,3}(?:beans?|chickpeas?|peas|garbanzos?)', 190),
    (r'sugar snap|snow peas|mange', 65),
    (r'(?:black-?eyed|pigeon) peas', 170),
    (r'\bpeas\b', 140),
    (r'sliced almonds?|flaked almonds?|almond flakes', 90),
    (r'(?:chopped|slivered|crushed|split) (?:\w+ )?almonds?', 115),
    (r'\balmonds?\b(?! extract)', 140),
    (r'\b(?:walnuts?|pecans?|pecan pieces)\b', 110),
    (r'hazelnuts?|filberts?|pine ?nuts?|macadamias?|cashews?|cashew nuts?|pistachios?|sunflower seeds?|pumpkin seeds?|pepitas|poppy ?seeds?|brazil nuts?', 135),
    (r'peanuts?|groundnuts?|sesame seeds?', 145),
    (r'\bnuts\b', 120),
    (r'chocolate (?:chips?|chunks|morsels|pieces|callets)|(?:chopped|grated) (?:[\w-]+ )?chocolate|butterscotch chips|(?:white|dark|milk|semi-?sweet|bittersweet) chocolate', 170),
    (r'\bcocoa\b|cacao powder', 85),
    (r'mini(?:ature)? marshmallows?|\bmarshmallows?\b', 50),
    (r'dried cranberries|craisins|dried cherries|dried blueberries', 120),
    (r'raisins?|sultanas?|currants?|\bdates\b|dried figs?', 150),
    (r'dried apricots?|prunes|dried plums', 150),
    (r'coconut', 85),
    (r'parmesan|parmigiano|romano|pecorino|asiago|grana padano|cotija', 100),
    (r'\bfeta\b|blue cheese|gorgonzola|roquefort|goat.?s? cheese|ch[èe]vre|queso fresco|paneer|stilton', 135),
    (r'cheese|cheddar|mozzarella|monterr?ey|gruy[èe]re|emmental(?:er)?|gouda|provolone|\bcolby\b|havarti|fontina', 115),
    (r'(?:green|spring) onions?|scallions?|\bchives?\b', 60),
    (r'(?:french|crispy) fried onions?|fried onions?', 60),
    (r'\bonions?\b(?! (?:powder|soup|flakes?|salt|rings?))|shallots?', 150),
    (r'\bleeks?\b', 90),
    (r'\bcelery\b(?! (?:seeds?|salt|powder))|celeriac', 105),
    (r'(?:grated|shredded|julienned?) (?:\w+ )?carrots?', 105),
    (r'\bcarrots?\b', 130),
    (r'(?:bell|sweet|green|red|yellow|orange|roasted red) peppers?\b(?! (?:flakes?|powder|paste|sauce|corns?))|capsicums?|pimientos?|pimentos?', 150),
    (r'sun-?dried tomatoes', 55),
    (r'(?:cherry|grape|plum) tomatoes', 150),
    (r'\btomatoes\b|\btomato\b(?! (?:powder|soup|paste|juice|sauce))|tomatillos?', 180),
    (r'mushrooms?\b(?! (?:soup|powder|broth))|champignons?|shiitake|cremini|portobello', 75),
    (r'sauerkraut|kimchi', 140), (r'\bcabbage\b|coleslaw|slaw', 80),
    (r'broccoli', 90), (r'cauliflower', 105), (r'cucumbers?', 130), (r'zucchini|courgettes?', 125),
    (r'egg ?plants?|aubergines?', 85), (r'\bokra\b', 100), (r'asparagus', 135), (r'\brhubarb\b', 120), (r'\bbeets?\b|beetroot', 150),
    (r'mashed (?:sweet )?potato(?:es)?', 210), (r'sweet potato(?:es)?|\byams?\b', 135), (r'potato(?:es)?\b(?! (?:chips|flakes|starch))', 150),
    (r'pumpkin|(?:butternut|acorn|winter|summer) squash|\bsquash\b', 125),
    (r'hominy|\bcorn\b(?! (?:chips?|syrup|tortillas?|flakes|bread|husks?))|sweet ?corn', 155),
    (r'\bolives\b', 140), (r'artichoke hearts?', 170), (r'grated cassava|\bcassava\b|\byuca\b', 200),
    (r'mashed (?:ripe )?bananas?|bananas?,? mashed', 230), (r'\bbananas?\b(?! (?:ketchup|leaf|leaves|chips))|plantains?', 150),
    (r'dried apples?', 85), (r'\bapples?\b(?! (?:butter|cider|juice|pie))', 120), (r'blueberries|blackberries|cherries|grapes|mulberries', 150),
    (r'strawberries', 155), (r'raspberries', 125), (r'cranberries', 100), (r'\b(?:pine ?apples?|mango(?:e?s)?|papaya|peach(?:es)?|nectarines?|apricots?|pears?|plums?|melon|watermelon)\b', 160),
    (r'avocados?', 150), (r'\bberries\b', 145),
    (r'ground (?:beef|pork|turkey|chicken|lamb|meat)|minced (?:beef|pork|lamb|meat)|sausage meat', 225),
    (r'\b(?:cooked|shredded|diced|chopped|cubed|leftover) (?:[\w-]+ ){0,3}(?:chicken|turkey|beef|pork|ham|meat|duck|lamb)\b|\bham\b', 140),
    (r'\bchicken\b(?! (?:livers?|bones?|powder))', 140), (r'shrimps?|prawns?|crab ?meat|lobster|crayfish(?! powder)|\btuna\b|\bsalmon\b', 140),
    (r'\bcooked (?:[\w-]+ )?(?:pasta|macaroni|noodles|spaghetti)', 140), (r'macaroni|\bpenne\b|\bpasta\b(?! sauce)|rotini|fusilli|\borzo\b', 110),
    (r'\btofu\b', 250), (r'(?:table |sea |fine )?\bsalt\b$', 290),
]]


def num(q):
    """Erste Zahl einer Mengenangabe als Fraction, sonst None."""
    q = q.strip()
    for k, v in FRAC.items(): q = q.replace(k, ' ' + v)
    q = re.split(r'\s*(?:-|–|to|or)\s*', q)[0].strip().replace(',', '.')
    try:
        return sum(Fraction(p) for p in q.split())
    except (ValueError, ZeroDivisionError):
        return None


def num_range(q):
    """(von, bis) einer Mengenangabe; bis = None, wenn keine Spanne dasteht."""
    parts = re.split(r'\s*(?:-|–|\bto\b|\bor\b)\s*', q.strip())
    lo = num(q)
    hi = num(parts[1]) if len(parts) == 2 and parts[1] else None
    return (lo, hi) if lo is not None and hi is not None and hi > lo else (lo, None)


def metric_qty(q, factor, unit):
    """Menge in Gramm oder Milliliter, Spannen bleiben Spannen: ('3–4', 453.6, 'g') -> ('1,35–1,8', 'kg')"""
    lo, hi = num_range(q) if q else (Fraction(1), None)
    a, ua = nice(float(lo) * factor, unit)
    if hi is None: return a, ua
    b, ub = nice(float(hi) * factor, unit)
    if ua == ub: return a + '–' + b, ub
    return ('%g' % (float(a) / 1000)).replace('.', ',') + '–' + b, ub    # 900 g bis 1,35 kg -> 0,9–1,35 kg


def cup_weight(core):
    for rx, w in CUP:
        if rx.search(core): return w
    return None


def nice(x, unit):
    """Küchenübliche Rundung: 453,6 g -> 450 g, 226,8 g -> 225 g, 1360 g -> 1,35 kg"""
    if unit in ('g', 'ml'):
        if x >= 975:
            return ('%g' % (round(x / 50) * 50 / 1000)).replace('.', ','), 'kg' if unit == 'g' else 'l'
        if x < 12: return '%d' % max(1, round(x)), unit
        v = next((r for step, tol in ((50, .012), (25, .005)) for r in [round(x / step) * step] if r and abs(r - x) <= tol * x), None)
        if v is None: step = 5 if x < 250 else 10; v = max(step if x > 0 else 0, int(x / step + .5) * step)
        return '%d' % v, unit
    return ('%g' % round(x, 1)).replace('.', ','), unit


def small_unit(m):
    """0,95 l -> 950 ml, 1,2 dl -> 120 ml"""
    g = re.fullmatch(r'(\d+(?:,\d+)?)(?:\s*[-–]\s*(\d+(?:,\d+)?))? (l|kg|dl)', m)
    if not g: return m
    f = {'l': 1000, 'kg': 1000, 'dl': 100}[g.group(3)]
    v = [float(x.replace(',', '.')) for x in g.groups()[:2] if x]
    if g.group(3) != 'dl' and max(v) >= 1 or max(v) * f >= 1000: return m
    return '–'.join('%g' % round(x * f) for x in v) + (' g' if g.group(3) == 'kg' else ' ml')


def split_outside(s, sep=','):
    out, depth, cur = [], 0, ''
    for ch in s:
        if ch == '(': depth += 1
        elif ch == ')': depth = max(0, depth - 1)
        if ch == sep and depth == 0: out.append(cur); cur = ''
        else: cur += ch
    out.append(cur)
    return [p.strip() for p in out]


def parse(line):
    """-> dict(q, unit, conv, paren[], core, preps[]) oder {'head': text}"""
    if line.startswith('#'): return {'head': line[1:].strip()}
    s = re.sub(r'\bboneless,\s*skinless\b', 'boneless skinless', line.strip(), flags=re.I)
    s = re.sub(r'\bskinless,\s*boneless\b', 'skinless boneless', s, flags=re.I)
    s = re.sub(r'^([\d½¼¾⅓⅔⅛./ ]+)\s*(lbs?|pounds?|oz|ounces?|cups?|g|kg|ml)\.?\s*(-|–|to)\s*(?=[\d½¼¾⅓⅔⅛./ ]+\s*\2)', r'\1\3', s, flags=re.I)   # 2 lb–3 lb -> 2–3 lb
    m = QTY.match(s)
    q = m.group(1).strip() if m else ''
    s = s[m.end():] if m else s
    parens = []
    pm = re.match(r'^\(([^()]*)\)\s*', s) if q else None
    if pm: parens.append(pm.group(1).strip()); s = s[pm.end():]
    unit = None
    for rx, sg, pl, cv in UNIT_RE:
        um = rx.match(s)
        if um and (q or cv is None and sg in ('Prise', 'Spritzer', 'Handvoll')):
            unit = (sg, pl, cv); s = s[um.end():]; break
    def grab(mm): parens.append(mm.group(1).strip()); return ' '
    head, *rest = split_outside(s)
    head = re.sub(r'\(([^()]*)\)', grab, head)
    head = re.sub(r'\s+', ' ', head).strip()
    preps = [p for p in rest if p]
    tm = TASTE.search(head)
    if tm: head = head[:tm.start()].strip(); preps.insert(0, tm.group(1).lower())
    head = re.sub(r'^of\s+', '', head)
    return {'q': q, 'unit': unit, 'paren': parens, 'core': head, 'preps': preps}


ABOUT = re.compile(r'^\s*(?:about|approx\.?|approximately|roughly|around|ca\.?|circa|~|≈)\s*', re.I)


def paren_metric(p):
    """Metrische Angabe aus einer Klammer, wenn die Klammer sonst nichts enthält ("(about 1.5 kg)" -> "1,5 kg")."""
    m = METRIC_IN_PAREN.search(p)
    if not m: return None
    v, u = re.sub(r'(\d),(?=\d{3}\b)', r'\1', m.group(1)).replace('.', ','), m.group(2).lower()
    if len(u) > 2: u = 'g' if u[0] == 'g' else 'kg' if u[0] == 'k' else 'ml' if u[0] == 'm' else 'l'
    if '/' in p or 'oz' in p.lower() or ABOUT.sub('', p).strip() == m.group(0).strip(): return small_unit(v + ' ' + u)
    return None


def load(name):
    d = {}
    path = os.path.join(TR, name)
    if os.path.exists(path):
        for ln in open(path, encoding='utf8'):
            ln = ln.rstrip('\n')
            if '\t' in ln and not ln.startswith('# '):
                a, b = ln.split('\t', 1); d[a] = b
    return d


_ZEILEN = None


def translate_line(line, T, miss):
    global _ZEILEN
    if _ZEILEN is None: _ZEILEN = load('zeilen.tsv')           # ganze Zeilen von Hand, wo der Aufbau zu verschachtelt ist
    if line in _ZEILEN: return _ZEILEN[line]
    p = parse(line)
    if 'head' in p:
        de = T['heads'].get(p['head'])
        if de is None: miss['heads'].add(p['head']); return line
        return '#' + de
    core_key = p['core'].lower()
    core = T['cores'].get(core_key)
    if core is None:
        if core_key: miss['cores'].add(core_key)
        core = p['core']
    out_q, extra = p['q'], []
    metric = None
    for par in p['paren']:
        mm = paren_metric(par)
        if mm and metric is None: metric = mm; continue
        if US_ONLY.fullmatch(re.sub(r'[\d\s.,/½¼¾⅓⅔⅛⅜⅝⅞+~≈–-]+', ' ', par).strip() or 'x'):
            um = re.search(r'(\d+(?:[.,]\d+)?(?:\s*[½¼¾⅓⅔⅛])?|[½¼¾⅓⅔⅛])(?:\s*(?:-|–|to)\s*(\d+(?:[.,]\d+)?(?:\s*[½¼¾⅓⅔⅛])?))?\s*-?\s*(oz|ounces?|lbs?|pounds?)\b', par, re.I)
            if um and metric is None and not (p['unit'] and (p['unit'][2] not in (None, 'drop') or p['unit'][0] in ('g', 'kg', 'ml', 'l', 'cl', 'dl'))) and num(um.group(1)) is not None:
                f = 28.35 if um.group(3).lower().startswith('o') else 453.6
                v, u = nice(float(num(um.group(1))) * f, 'g')
                if um.group(2) and num(um.group(2)) is not None:       # Spanne: 12–16 ounces -> 340–450 g
                    v2, u2 = nice(float(num(um.group(2))) * f, 'g')
                    metric = v + ('–' if u == u2 else ' ' + u + ' bis ') + v2 + ' ' + u2
                else: metric = v + ' ' + u
            continue                               # nur US-Maße in der Klammer
        de = T['preps'].get('(' + par.lower() + ')')
        if de is None: miss['preps'].add('(' + par.lower() + ')'); de = par
        if '(' in de: de = re.sub(r'\s*\(([^()]*)\)', r', \1', de)    # keine Klammer in der Klammer
        if de: extra.append('(' + de + ')')
    unit_txt = ''
    if p['unit'] and p['unit'][2] == (113, 'g') and not re.search(r'butter|margarine|oleo|shortening|cream cheese', core_key):
        p['unit'] = ('Stange', 'Stangen', None)                  # „1 stick cinnamon“ ist keine Butterstange
    if p['unit'] and p['unit'][2] and p['unit'][2] != 'drop' and p['unit'][2][1] == 'ml' and p['unit'][2][0] >= 400 and not metric:
        w = cup_weight(core_key)                                 # „1 pint cherry tomatoes“: Gramm statt Milliliter
        if w and w != 'ml' and num(p['q'] or '1') is not None: metric_only = metric_qty(p['q'] or '1', p['unit'][2][0] / 240 * w, 'g'); out_q, p['unit'], unit_txt = metric_only[0], None, metric_only[1]
    if p['unit']:
        sg, pl, cv = p['unit']
        if cv == 'drop':
            if metric: extra.insert(0, '(' + metric + ')'); metric = None
        elif cv and metric and cv[1] != 'cm':
            out_q, unit_txt, metric = metric, '', None       # Gramm/Milliliter aus der Klammer statt US-Maß
        elif cv:
            n = num(p['q']) if p['q'] else Fraction(1)
            if n is None: unit_txt = sg or {'g': 'Unzen', 'ml': 'fl oz', 'cm': 'Zoll'}[cv[1]]
            else: out_q, unit_txt = metric_qty(p['q'], cv[0], cv[1])
        else:
            n = num(p['q']) if p['q'] else None
            unit_txt = sg if (n is not None and n <= 1 and not re.search(r'[-–]|to|or', p['q'])) else pl
    if p['unit'] and p['unit'][0] == 'Tasse':
        w = cup_weight(core_key)
        n = num(p['q']) if p['q'] else None
        if metric and not (metric.endswith((' ml', ' l')) and w != 'ml'): out_q, unit_txt, metric = metric, '', None
        elif w and n is not None: metric = None; out_q, unit_txt = metric_qty(p['q'], 240 if w == 'ml' else w, 'ml' if w == 'ml' else 'g')
        elif metric: metric = None                                     # „1 Tasse (240 ml) Basilikum“: Milliliter helfen hier nicht
        if unit_txt.startswith('Tasse') and n is not None and n <= Fraction(1, 2) and num_range(p['q'])[1] is None:
            el = round(float(n) * 16); out_q, unit_txt = str(el), 'EL'       # ¼ Tasse = 4 EL
    if metric and p['unit'] and p['unit'][0] in ('EL', 'TL') and metric.endswith(' ml'): metric = None
    out_q, unit_txt = spoons(out_q, unit_txt, core_key)
    if metric: extra.insert(0, '(' + metric + ')')
    preps = []
    for pr in p['preps']:
        de = T['preps'].get(pr.lower())
        if de is None: miss['preps'].add(pr.lower()); de = pr
        if de: preps.append(de)
    out_q = re.sub(r'(\d)\.(\d)', r'\1,\2', out_q or '')
    out_q = re.sub(r'\s+or\s+', ' oder ', re.sub(r'\s+to\s+', ' bis ', out_q))
    for k, v in FRAC.items():
        out_q = re.sub(r'(\d)' + k, r'\1 ' + k, out_q)
    txt = ' '.join(x for x in [out_q, unit_txt, ' '.join(extra) if extra and not core else '', core] if x)
    if extra and core: txt += ' ' + ' '.join(extra)
    if preps: txt += ', ' + ', '.join(preps)
    txt = re.sub(r'(\d(?:,\d+)? ?[mc]m[^()]*\)) \(\d+(?:,\d+)? ?[mc]m\)', r'\1', re.sub(r'\s+', ' ', txt).strip())
    txt = re.sub(r'(, [a-zäöü][^,()]*), oder (?=\d|eine? |[A-ZÄÖÜ])', r'\1,, oder ', txt)      # „1 Huhn, zerlegt, oder 8 Schenkel“: Komma bleibt
    txt = re.sub(r'(?<!,),(?= (?:oder|und|bzw\.) )', '', txt).replace(',,', ',')
    txt = txt.replace('entkernt, entkernt', 'entkernt')
    txt = re.sub(r'^([\d,½¼¾⅓⅔⅛ –]+ (?:ml|g)) [\d,½¼¾⅓⅔⅛]+ (?:ml|g)(?= )', r'\1', txt)      # „¾ cup 250 ml oil“: eine Menge genügt
    return glatt(merge_parens(re.sub(r'(?<=\d)\.(?=\d+ ?(?:ml|l|cl|dl|g|kg|cm|mm|%)\b)', ',', txt)), p)


BRUCH = {'1/2': '½', '1/3': '⅓', '2/3': '⅔', '1/4': '¼', '3/4': '¾', '1/5': '⅕', '1/6': '⅙', '1/8': '⅛'}
# Mehrzahl, wenn das englische Original nach einer Zahl in der Einzahl steht („3 large onion“)
MEHRZAHL = {**{x: x + 'n' for x in 'Zwiebel Schalotte Gurke Möhre Kartoffel Tomate Zitrone Limette Orange Banane Chilischote Paprikaschote Knoblauchzehe Aubergine Dattel Olive Pflaume Feige Kochbanane Okraschote'.split()},
            **{x: x + 's' for x in 'Chili Jalapeño Avocado Hähnchenfilet Chapati Durian'.split()}, **{x: x + 'e' for x in 'Volumenteil Fladenbrot Wels Räucherfisch'.split()}, 'Kürbis': 'Kürbisse', 'Blumenkohl': 'Blumenkohlköpfe',
            'Kokosnuss': 'Kokosnüsse', 'Kerzennuss': 'Kerzennüsse', 'Lorbeerblatt': 'Lorbeerblätter', 'Knoblauchknolle': 'Knoblauchknollen', 'Fisch': 'Fische', 'Apfel': 'Äpfel', 'Portion': 'Portionen', 'Dose': 'Dosen'}
EINZAHL = {b: a for a, b in MEHRZAHL.items() if b not in ('Fische', 'Dosen')}


def hoch_zahl(z):
    return max([float(x.replace(',', '.')) for x in re.findall(r'\d+(?:,\d+)?', z)] or [0])


def stamm(w):
    return re.sub(r'(?:en|n|e|s)$', '', fold(w))


def glatt(txt, p):
    """Beugung nach der Zahl, doppelte Wörter und Mengenreste in einer übersetzten Zutat"""
    q, unit = p.get('q') or '', p.get('unit')
    if unit and unit[0] == 'Zehe' and not p['core']: txt = re.sub(r'\bZehe(n?)\b', r'Gewürznelke\1', txt, count=1)      # „4 cloves“ ohne Knoblauch
    txt = re.sub(r'(?<![\d/])(\d/\d)(?![\d/])', lambda m: BRUCH.get(m.group(1), m.group(1)), txt)
    txt = re.sub(r'^1 (?=eine? )', '', txt); txt = re.sub(r'^([2-9]|\d\d) ein Dutzend\b', r'\1 Dutzend', txt)
    txt = re.sub(r'\b(Dosen?|Becher|Packung(?:en)?|Beutel|Glas|Stück) \1\b', r'\1', txt)
    txt = re.sub(r'\bKoriander \(Koriander(?:grün|blätter)\)', 'Koriander', txt)
    txt = re.sub(r'\b([A-ZÄÖÜ][\wäöüß-]{3,}) \((\1\w{3,})\)', r'\2', txt)                                       # Kardamom (Kardamomkapseln)
    if re.match(r'[\d–]+ g Dose ', txt): txt = merge_parens(re.sub(r'^([\d–]+ g) Dose ([^,(]+?)(?= \(|,|$)', r'1 Dose \2 (\1)', txt)); q = '1'      # 400 g Dose Tomaten
    def klammer(m):                                                                                     # Aubergine (Aubergine), Mohn (Mohn, Khus Khus)
        vor = {stamm(w) for w in re.findall(r'[\w-]+', txt[:m.start()])}; teile = m.group(1).split(', ')
        rest = [t for t in teile if re.search(r'\d', t) or not all(stamm(w) in vor for w in re.findall(r'[\w-]+', t))]
        return ' (' + ', '.join(rest) + ')' if rest else ''
    vorher = txt; txt = re.sub(r' \(([^()]*)\)', klammer, txt)
    if txt != vorher: txt = re.sub(r'(\([^(),]*), (oder|und) (?=[^(),]*\))', r'\1 \2 ', txt)                         # (Savoiardi, oder Biskuit)
    z = num_range(q) if q else None; hoch = max([x for x in (z or ()) if x is not None] or [0])
    m = re.match(r'^([\d,½¼¾⅓⅔⅛⅕⅙ –-]+(?:oder \d+ )?)((?:[a-zäöüß-]+ )*)([A-ZÄÖÜ][\wÄÖÜäöüßñé-]*)', txt)
    if m:
        zahl, adj, nomen = m.groups(); teil = nomen.split('-')[-1]; vorn = nomen[:len(nomen) - len(teil)]
        if re.match(r'(?:g|kg|ml|l|cl|dl|cm|mm) ', adj):                                                  # 300 g Zwiebel -> 300 g Zwiebeln
            if teil != 'Dose' and MEHRZAHL.get(teil) == teil + 'n' and (adj.startswith('kg ') or hoch_zahl(zahl) >= 100): teil += 'n'
        elif 'mehr ' in adj or 'aus ' in adj: pass
        elif hoch > 1:
            adj = re.sub(r'\b(?!oder |über |unter |immer |lieber )([a-zäöüß-]{3,})(?:er|es)(?= )', r'\1e', adj)
            if teil in MEHRZAHL: teil = MEHRZAHL[teil]
        elif 0 < hoch <= 1 and teil in EINZAHL and not re.search(r'[½¼¾⅓⅔⅛]', zahl): teil = EINZAHL[teil]
        txt = zahl + adj + vorn + teil + txt[m.end():]
        if teil.endswith('n'): txt = re.sub(r'\boder Schalotte\b', 'oder Schalotten', txt)
    return txt


def spoons(q, unit, core):
    """Feste Zutaten in Milliliter: 5 ml Salz -> 1 TL, 30 ml Zucker -> 2 EL, 120 ml Mandeln -> 60 g"""
    w = cup_weight(core)
    m = re.fullmatch(r'(\d+(?:[.,]\d+)?|[½¼¾])(?:[–-](\d+(?:[.,]\d+)?))? (ml|l)', ((q or '') + ' ' + unit).strip())
    small = re.search(r'extract|essence|flavou?ring|vanilla', core)
    if not m or (w == 'ml' and not small): return q, unit
    f = 1000 if m.group(3) == 'l' else 1
    v = [float(num(x)) * f for x in m.groups()[:2] if x]
    if v[-1] <= 60:
        for n, name in ((15, 'EL'), (5, 'TL')):
            if all(x % n == 0 for x in v) and v[-1] / n <= 5: return '–'.join(str(int(x / n)) for x in v), name
        if len(v) == 1 and v[0] < 5: return {1: '¼', 2: '½', 2.5: '½', 3: '½', 4: '¾'}.get(v[0], '1'), 'TL' if v[0] >= 1 else 'Prise'
        if len(v) == 1 and v[0] in (7.5, 12.5): return {7.5: '1½', 12.5: '2½'}[v[0]], 'TL'
    if isinstance(w, (int, float)) and v[0] >= 20:
        return metric_qty('–'.join(('%g' % x) for x in v), w / 240, 'g')
    return q, unit


def merge_parens(txt):
    """Dahi (indischer Joghurt) (Joghurt) -> Dahi (indischer Joghurt); Eier (Größe M) (100 g) -> Eier (Größe M, 100 g)"""
    while True:
        m = re.search(r'\(([^()]*)\) \(([^()]*)\)', txt)
        if not m: return txt
        have = fold(txt[:m.end(1)]); parts = [m.group(1)]
        for x in m.group(2).split(', '):
            new = [w for w in re.findall(r'\w+', fold(x)) if len(w) > 2 or w.isdigit()]
            if not (new and all(w in have for w in new)): parts.append(x)
        both = ', '.join(parts)
        txt = txt[:m.start()] + '(' + both + ')' + txt[m.end():]


def fold(t):
    return t.lower().replace('ä', 'a').replace('ö', 'o').replace('ü', 'u').replace('ß', 'ss')


def chunk_files():
    return sorted(f for f in os.listdir(WEB) if f.startswith('chunk-'))


def read_chunk(f):
    s = open(os.path.join(WEB, f), encoding='utf8').read()
    m = re.match(r'^(.*?KA_WEB_CHUNK\(\s*\d+\s*,\s*)(\[.*\])(\s*\)\s*;?\s*)$', s, re.S)
    return m.group(1), json.loads(m.group(2)), m.group(3)


def main():
    T = {k: load(k + '.tsv') for k in ('names', 'cores', 'preps', 'heads')}
    miss = {k: set() for k in T}
    dump = sys.argv[2] if len(sys.argv) > 2 and sys.argv[1] == '--fehlend' else None
    names = {}
    for f in chunk_files():
        pre, recs, post = read_chunk(f)
        for r in recs:
            if r.get('l') != 'en': continue
            on = r.get('on', r['n']); og = r.get('og', r['g'])
            de = T['names'].get(on)
            if de is None: miss['names'].add(on); de = on
            gl = [translate_line(x, T, miss) for x in og]
            names[r['i']] = de
            if dump: continue
            r['on'], r['og'] = on, og
            r['n'], r['g'] = de, gl
            if r['n'] == on: r.pop('on')
            if r['g'] == og: r.pop('og')
        if not dump:
            open(os.path.join(WEB, f), 'w', encoding='utf8').write(pre + json.dumps(recs, ensure_ascii=False, separators=(',', ':')) + post)
    if dump:
        for k, v in miss.items():
            open(os.path.join(dump, 'missing_%s.txt' % k), 'w', encoding='utf8').write('\n'.join(sorted(v)) + ('\n' if v else ''))
        print('fehlend:', {k: len(v) for k, v in miss.items()})
        return
    p = os.path.join(WEB, 'index.js')
    s = open(p, encoding='utf8').read()
    m = re.match(r'^(.*?KA_WEB_INDEX\s*=\s*)(\[.*\])(\s*;?\s*)$', s, re.S)
    idx = json.loads(m.group(2))
    for e in idx:
        if e[0] in names:
            if len(e) < 12: e.extend([0] * (12 - len(e)))
            orig = e[11] or e[1]
            e[1] = names[e[0]]
            e[11] = orig if orig != e[1] else 0
    open(p, 'w', encoding='utf8').write(m.group(1) + json.dumps(idx, ensure_ascii=False, separators=(',', ':')) + m.group(3))
    print('übersetzt:', len(names), 'Rezepte | noch fehlend:', {k: len(v) for k, v in miss.items()})


if __name__ == '__main__':
    main()
