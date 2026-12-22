"""Rechnet US-Maße in englischen Rezepttexten in metrische Maße um, bevor übersetzt wird.

  from units_us import metric
  metric('Bake at 350°F in a 9 x 13-inch pan')  ->  'Bake at 175 °C in a 23 x 33 cm pan'

Steht das metrische Maß schon in Klammern daneben, gewinnt es. Selbsttest: python3 tools/units_us.py
"""
import re

FR = {'½': .5, '¼': .25, '¾': .75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': .125, '⅜': .375, '⅝': .625, '⅞': .875, '⅙': 1 / 6, '⅕': .2}
F = '½¼¾⅓⅔⅛⅜⅝⅞⅙⅕'
NUM = r'(?:\d+(?:\.\d+)?(?:\s?[%s]|\s+\d/\d\b)?|[%s]|\d/\d\b|(?<![A-Za-z])\.\d+)' % (F, F)
SEP = r'\s?(?:-|–|—|to|or|and)\s?'
RNG = r'(?P<a>%s)(?:%s(?P<b>%s))?' % (NUM, SEP, NUM)
ABOUT = r'(?:about|approx\.?|approximately|around|roughly|or|~|≈|ca\.?)?\s*'


def val(s):
    s = s.strip(); t = 0.0
    for c in F:
        if c in s: t += FR[c]; s = s.replace(c, '')
    m = re.search(r'(\d)/(\d)', s)
    if m: t += int(m.group(1)) / int(m.group(2)); s = s[:m.start()] + s[m.end():]
    s = s.strip()
    return t + (float(s) if s else 0)


def n(x):
    """kurze Zahl mit Punkt (das Komma kommt bei der Übersetzung)"""
    return ('%.1f' % x).rstrip('0').rstrip('.')


def cm(x):
    c = x * 2.54
    if c < 0.45: return None if c <= 0 else ('mm', max(1, round(c * 10)))
    if c < 1: return ('cm', 0.5 if c < 0.8 else 1)
    if c < 1.4: return ('cm', 1)
    if c < 3: return ('cm', round(c * 2) / 2)
    return ('cm', round(c))


def length(a, b=None):
    x, y = cm(val(a)), cm(val(b)) if b else None
    if x is None: return a
    if y and x[0] != y[0]: x = ('cm', 0.5)
    return (n(x[1]) + ('–' + n(y[1]) if y and y[1] != x[1] else '')) + ' ' + (y or x)[0]


def f2c(v):
    c = (v - 32) / 1.8
    return int(round(c / 5) * 5) if v >= 250 else int(round(c))


def grams(g):
    if g >= 1000: return n(round(g / 50) * 50 / 1000) + ' kg'
    if g >= 100: return '%d g' % (round(g / 25) * 25 if g > 150 else round(g / 5) * 5)
    return '%d g' % max(5, round(g / 5) * 5) if g >= 5 else '%s g' % n(g)


def rng(m, f, unit):
    """Spanne umrechnen, f liefert einen Text mit Einheit"""
    a = f(val(m.group('a')))
    if not m.group('b'): return a
    b = f(val(m.group('b')))
    if a.split()[-1] == b.split()[-1]: a = a.rsplit(' ', 1)[0]
    return a + '–' + b if a != b.rsplit(' ', 1)[0] else b


def liters(l):
    if l < 0.9: return '%d ml' % (round(l * 1000 / 25) * 25)
    return n(round(l * 2) / 2 if l >= 1.5 else round(l * 4) / 4) + ' l'


DF = r'\s?(?:°|º|˚|degrees?|deg\.?)\s?F(?:ahrenheit)?\b|(?<=\d)\s?F\b(?!\w)|\s?Fahrenheit\b'
DC = r'\s?(?:°|º|˚|degrees?|deg\.?)\s?C(?:elsius|entigrade)?\b|(?<=\d)\s?C\b(?!\w)|\s?Celsius\b'
D2 = r'(\d+)(?:%s)?(?:\s?(?:-|–|to|or)\s?(\d+))?' % (DF + '|' + DC)
GAS = r'(?:\s*[(/,;]?\s*(?:or\s+)?gas\s*(?:mark|no\.?|number)?\s*[\d½¼]+(?:\s?[-–]\s?\d+)?)'


def keep(fn):
    """Schließende Klammer nur verschlucken, wenn die öffnende auch im Treffer liegt"""
    def f(m):
        r = m.expand(fn) if isinstance(fn, str) else fn(m); z = m.group(0)
        return r + ')' if z.rstrip().endswith(')') and '(' not in z and not r.endswith(')') else r
    return f


GASC = {'1': 140, '2': 150, '3': 165, '4': 180, '5': 190, '6': 200, '7': 220, '8': 230, '9': 245}
WORDS = {'one': '1', 'two': '2', 'three': '3', 'four': '4', 'five': '5', 'six': '6'}


def _temp(m):
    a, b = int(m.group(1)), m.group(2)
    return '%d%s °C' % (f2c(a), '–%d' % f2c(int(b)) if b and f2c(int(b)) != f2c(a) else '')


def _bare(m):
    """„350 degrees“ oder „165°“ ohne Einheit: ab 120 Grad ist in US-Rezepten Fahrenheit gemeint"""
    a = int(m.group(1)); b = m.group(2)
    if a < 120 or (a == 180 and re.search(r'(?:turn|rotat|flip)', m.string[max(0, m.start() - 40):m.start()], re.I)): return m.group(0)
    return '%d%s °C' % (f2c(a), '–%d' % f2c(int(b)) if b else '')


def _group(m):
    """„350°F (180°C / Gas Mark 4)“, „200°C (180°C fan)“: eine Celsius-Angabe, dazu höchstens Umluft oder ein Stichwort"""
    a, unit, inner = m.group(1), m.group(2), m.group(3)
    if not re.search(r'%s|%s|gas\s?(?:mark)?\s?\d|\bGM \d' % (DF, DC), inner, re.I): return m.group(0)
    fan = re.search(r'(\d+)(?:%s)\s?(?:fan|convection)[^/,;]*' % DC, inner, re.I)
    if fan: inner = inner.replace(fan.group(0), ' ')
    if re.fullmatch(DC, unit, re.I): base = a
    else:
        c = re.search(r'(\d+(?:\s?(?:-|–|to)\s?\d+)?)(?:%s)' % DC, inner, re.I)
        base = c.group(1) if c else '–'.join(str(f2c(int(x))) for x in re.findall(r'\d+', a))
    rest = re.sub(r'~?\s?\d+(?:\s?(?:-|–|to)\s?\d+)?(?:%s|%s)|gas\s?(?:mark|no\.?)?\s?[\d½]+(?:[-–]\d+)?|\bGM \d' % (DF, DC), ' ', inner, flags=re.I)
    rest = re.sub(r'^\s*(?:[/,;~]|or\b|\s)+|(?:[/,;~]|\bor\b|\s)+$', '', re.sub(r'\s+', ' ', rest)).strip()
    extra = ', '.join(x for x in (('fan oven: %s °C' % fan.group(1)) if fan else '', rest if re.search(r'[a-z]{3}', rest, re.I) else '') if x)
    return re.sub(r'\s?(?:-|–|to)\s?', '–', base) + ' °C' + (' (%s)' % extra if extra else '')


MET = r'(?:\d+(?:[.,]\d+)?|%s)(?:\s?(?:-|–|x|×|to|by)\s?\d+(?:[.,]\d+)?)*' % NUM
RULES = [
    (r'&deg;', '°'), (r'&frac12;', '½'), (r'&nbsp;', ' '), (r'[”“″]|\'\'', '"'),
    (r'\b(one|two|three|four|five|six)(?=[ -](?:quarts?|gallons?|pints?|pounds?|ounces?|inch(?:es)?|feet)\b)', lambda m: WORDS[m.group(1).lower()]),
    # Temperaturen
    (r'(\d+)(?:%s)\s?(and|to|–|-)\s?(\d+)(?:%s)\s?\((\d+)(?:%s)\s?(?:and|to|–|-)\s?(\d+)(?:%s)\)' % (DF, DF, DC, DC), lambda m: '%s%s°C' % (m.group(4) + (' °C and ' if m.group(2) == 'and' else '–') + m.group(5), ' ')),
    (r'(\d+(?:\s?(?:-|–|to)\s?\d+)?)(%s|%s)\s?\(([^()]*)\)' % (DF, DC), _group),
    (r'(\d+)(\s?(?:-|–|to)\s?\d+)?(?:%s)\s?[(/,]?\s?%s(\d+(?:\s?(?:-|–|to)\s?\d+)?)(?:%s)(?:\s?\))?' % (DF, ABOUT, DC), lambda m: '%s °C' % m.group(3).replace(' ', '').replace('to', '–')),
    (r'(\d+(?:\s?(?:-|–|to)\s?\d+)?)(?:%s)\s?[(/,]?\s?%s\d+(?:\s?(?:-|–|to)\s?\d+)?(?:%s)(?:\s?\))?' % (DC, ABOUT, DF), lambda m: '%s °C' % m.group(1).replace(' ', '').replace('to', '–')),
    (r'(\d+)(?:%s)?(?:\s?(?:-|–|to|or)\s?(\d+))?(?:%s)' % (DF, DF), _temp),
    (r'(\d+(?:\s?[-–]\s?\d+)?)(?:%s)' % DC, r'\1 °C'),
    (r'(\d{3})(?:\s?(?:-|–|to)\s?(\d{3}))?\s?(?:°|º|˚|degrees?\b)(?!\s?(?:C\b|angle))', _bare),
    (r'(°C)' + GAS + r'\)?', r'\1'), (GAS + r'\s*\((\d+ °C)[^)]*\)', r' \1'), (r'\((?:%s)\)' % GAS.strip(), ''), (r'(\d °C)(?:\s(?:or|/)\s?\1)+', r'\1'),
    (r'(\d+ °C)\s*[(/]\s*\d+ °C\s*\)?', r'\1'),
    (r'\bgas mark (\d)\b', lambda m: '%d °C' % GASC.get(m.group(1), 180)), (r'°C(?=[A-Za-z])', '°C '),
    (r'\bcm(?=to\b)', 'cm '), (r'"\s?inch', ' inch'), (r'(%s) in \((%s cm)\)' % (NUM, MET), r'\2'), (r'-US-gallon', ' gallon'),
    # Zoll und Fuß
    (r'(%s)\s?(?:"|-?\s?inch(?:es)?|in\.)?\s?(?:x|×|by)\s?(%s)\s?(?:"|-?\s?inch(?:es)?|in\.)?\s?(?:x|×|by)\s?(%s)\s?-?\s?(?:"|inch(?:es)?\b|in\.)(?:\s?\(\s?(%s\s?cm)[^)]*\))?' % (NUM, NUM, NUM, MET),
     lambda m: m.group(4) or ' x '.join(length(m.group(i)).replace(' cm', '') for i in (1, 2, 3)) + ' cm'),
    (r'(%s)\s?(?:"|-?\s?inch(?:es)?|in\.)?\s?(?:x|×|by)\s?(%s)\s?-?\s?(?:"|inch(?:es)?\b|in\.)(?:\s?\(\s?(%s\s?cm)[^)]*\))?' % (NUM, NUM, MET),
     lambda m: m.group(3) or length(m.group(1)).replace(' cm', '') + ' x ' + length(m.group(2)).replace(' cm', '') + ' cm'),
    (r'%s\s?-?\s?(?:"(?!\w)|inch(?:es)?\b|in\.(?=\s[a-z(]))\s?[(/]\s?%s(%s\s?[cm]m)\s?\)?' % (RNG, ABOUT, MET), lambda m: m.group(3)),
    (r'(%s\s?[cm]m)\s?[(/]\s?%s%s\s?-?\s?(?:"|inch(?:es)?\b|in\b\.?)\s?\)?' % (MET, ABOUT, RNG.replace('?P<a>', '?:').replace('?P<b>', '?:')), r'\1'),
    (r'%s\s?-?\s?(?:"(?=[\s,.;)]|$)|inch(?:es)?\b)' % RNG, lambda m: length(m.group('a'), m.group('b'))),
    (r'\bhalf(?:[ -]an?)?[ -]inch\b', '1 cm'), (r'\bquarter(?:[ -]of an)?[ -]inch\b', '0.5 cm'), (r'\b(?:an|one|1)[ -]inch\b', '2.5 cm'), (r'\btwo[ -]inch(?:es)?\b', '5 cm'),
    (r'\b(a few|several|a couple(?: of)?) inches\b', r'\1 centimeters'), (r'\binches\b', 'centimeters'),
    (r'%s\s?-?\s?(?:feet|foot|ft\.?)\b(?:\s?\(\s?(%s\s?c?m)\s?\))?' % (RNG, MET), lambda m: m.group(3) or rng(m, lambda x: n(round(x * .305, 1)) + ' m' if x >= 3 else '%d cm' % (round(x * 30.5 / 5) * 5), '')),
    # Gewicht: metrisches Maß in Klammern gewinnt
    (r'%s\s?-?\s?(?:pounds?|lbs?|ounces?|oz)\b\.?\s?[(/]\s?%s(%s\s?(?:kg|g|grams?|ml|kilos?))\s?\)?' % (RNG, ABOUT, MET), lambda m: m.group(3)),
    (r'(%s\s?(?:kg|g|grams?|ml))\s?[(/]\s?%s%s\s?-?\s?(?:pounds?|lbs?|ounces?|oz)\b\.?\s?\)?' % (MET, ABOUT, RNG.replace('?P<a>', '?:').replace('?P<b>', '?:')), r'\1'),
    (r'%s\s?-?\s?(?:fl\.?|fluid)\s?(?:oz|ounces?)\b\.?' % RNG, lambda m: rng(m, lambda x: '%d ml' % (round(x * 30 / 5) * 5), '')),
    (r'%s\s?-?\s?(?:pounds?|lbs?)\b\.?' % RNG, lambda m: rng(m, lambda x: grams(x * 453.6), '')),
    (r'%s\s?-?\s?(?:ounces?|oz)\b\.?' % RNG, lambda m: rng(m, lambda x: grams(x * 28.35), '')),
    (r'\bhalf a pound\b', '225 g'), (r'\ba quarter(?: of a)? pound\b', '115 g'), (r'\ban ounce of (?=[A-Z]|water|liqueur|liquor|juice)', '30 ml of '), (r'\ban ounce\b', '30 g'), (r'\ba few ounces\b', '100 g'),
    # Hohlmaße
    (r'\b(?:(?:a|one|1)\s)?gallon[- ]?size[d]?\b|\b(?:a |one |1[ -]?)gallon(?=[^.]{0,12}\bbag)', 'large'), (r'\b(?:(?:a|one|1)\s)?quart[- ]?size[d]?\b', 'medium'),
    (r'%s\s?-?\s?(?:gallons?|quarts?|qts?|pints?)\b\.?\s?[(/]\s?%s(%s\s?-?\s?(?:l|L|liters?|litres?|ml)\b)\s?\)?' % (RNG, ABOUT, MET), lambda m: m.group(3)),
    (r'(%s\s?-?\s?(?:l|L|liters?|litres?|ml)\b)\s?[(/]\s?%s%s\s?-?\s?(?:gallons?|quarts?|qts?|pints?)\b\.?\s?\)?' % (MET, ABOUT, RNG.replace('?P<a>', '?:').replace('?P<b>', '?:')), r'\1'),
    (r'%s\s?-?\s?gallons?\b' % RNG, lambda m: rng(m, lambda x: liters(x * 3.785), '')),
    (r'%s\s?-?\s?(?:quarts?|qts?)\b\.?' % RNG, lambda m: rng(m, lambda x: liters(x * .946), '')),
    (r'%s\s?-?\s?pints?\b' % RNG, lambda m: rng(m, lambda x: liters(x * .473), '')),
    (r'\bper pint\b', 'per 500 ml'), (r'\bper quart\b', 'per liter'), (r'\bper gallon\b', 'per 4 l'), (r'\bper pound\b', 'per 500 g'), (r'\bcm inch\b', 'cm'), (r'\bseveral quarts\b', 'several liters'), (r'\ba quart\b', '1 l'), (r'\ba pint\b', '500 ml'), (r'\ba gallon\b', '4 l'),
    (r'\b(?:the )?(?:remaining )?half (?:a )?stick(?: of)?(?: the)? butter\b', '55 g butter'), (r'\b(?:a|one|1) stick(?: of)? butter\b', '115 g butter'), (r'\bremaining stick of butter\b', 'remaining 115 g butter'),
    (r'%s sticks?(?: of)?(?: (?:cold|softened|unsalted|salted|melted))? butter\b' % RNG, lambda m: rng(m, lambda x: '%d g' % (round(x * 113 / 5) * 5), '') + ' butter'),
    (r'\(\s*\)', ''), (r'\s+([,.;:)])', r'\1'), (r'\s{2,}', ' '),
]
RULES = [(re.compile(a, re.I), keep(b)) for a, b in RULES]


def metric(t):
    for rx, fn in RULES: t = rx.sub(fn, t)
    return t.strip()


TESTS = [
    ('Preheat the oven to 375°F.', 'Preheat the oven to 190 °C.'),
    ('Bake at 350°F (180°C) for 40 minutes.', 'Bake at 180 °C for 40 minutes.'),
    ('Bake at 180°C/350°F/gas mark 4.', 'Bake at 180 °C.'),
    ('Bake for 20 minutes at 350°F (Gas Mark 4).', 'Bake for 20 minutes at 175 °C.'),
    ('Bake at 350 degrees for 1 hour.', 'Bake at 175 °C for 1 hour.'),
    ('until interior temperature reaches 165°', 'until interior temperature reaches 74 °C'),
    ('then rotate 90° and cook', 'then rotate 90° and cook'),
    ('on a 45 degree angle', 'on a 45 degree angle'),
    ('a 9 x 13-inch pan', 'a 23 x 33 cm pan'), ('an 8 x 8 x 2 inch pan', 'an 20 x 20 x 5 cm pan'),
    ('Pat dough ½-inch thick', 'Pat dough 1 cm thick'), ('at least 1½ inch (4 cm) deep', 'at least 4 cm deep'),
    ('roll to 1/4–1/2 inch thick', 'roll to 0.5–1 cm thick'), ('about ¾ inches (2 cm).', 'about 2 cm.'),
    ('⅛ inch', '3 mm'), ('a 9" pie plate', 'a 23 cm pie plate'), ('fill with 0.5 inch water', 'fill with 1 cm water'),
    ('Heat 4½ pounds charcoal', 'Heat 2 kg charcoal'), ('½ oz (15 g) pieces', '15 g pieces'), ('Pound pork with meat mallet', 'Pound pork with meat mallet'),
    ('Grease a 1½ quart (1½ liter) baking dish.', 'Grease a 1½ liter baking dish.'), ('In a 1½-quart casserole', 'In a 1.5 l casserole'),
    ('3 gallons (12 litres) water', '12 litres water'), ('a gallon-size zip-top bag', 'large zip-top bag'), ('half stick of butter', '55 g butter'),
    ('Bring 2 pints of water', 'Bring 1 l of water'), ('325 to 350°F', '165–175 °C'), ('within 20 feet of', 'within 6.1 m of'), ('about 1 foot (30 cm) of', 'about 30 cm of'),
    ('in a hot oven (450°F / 230°C) until', 'in a hot oven (230 °C) until'), ('⅛ cup (15 g / 0.53 oz) of', '⅛ cup (15 g) of'), ('oven at gas mark 2 (150°C or 300°F). Insert', 'oven at 150 °C. Insert'),
    ('Bake at 320°F (160°C; gas mark 3) or until', 'Bake at 160 °C or until'), ('Preheat the oven to 200°C (180°C fan).', 'Preheat the oven to 200 °C (fan oven: 180 °C).'),
    ('between 325°F and 400°F (160°C and 205°C).', 'between 160 °C and 205 °C.'), ('reaches 310°F (155°C/hard crack stage) or', 'reaches 155 °C (hard crack stage) or'),
    ('Preheat the oven to 180°C (160°C convection / 350°F / gas mark 4).', 'Preheat the oven to 180 °C (fan oven: 160 °C).'), ('a 20 cm (9 inch) dish', 'a 20 cm dish'),
    ('a two-quart saucepan', 'a 2 l saucepan'), ('oven to gas mark 4.', 'oven to 180 °C.'), ('Bake 1 hour 30 minutes at 160 C.', 'Bake 1 hour 30 minutes at 160 °C.'),
]
if __name__ == '__main__':
    bad = [(a, metric(a), b) for a, b in TESTS if metric(a) != b]
    for x in bad: print('FEHLER %r -> %r, erwartet %r' % x)
    print(len(TESTS) - len(bad), 'von', len(TESTS), 'Umrechnungen richtig')
    raise SystemExit(1 if bad else 0)
