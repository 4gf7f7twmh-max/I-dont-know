#!/usr/bin/env python3
"""Ernährungsform eines Rezepts aus den Zutaten ableiten.

  0 unklar (z. B. Brühe ohne Angabe, Gelatine, Worcestershiresoße), 1 vegetarisch, 2 vegan, 3 mit Fleisch, 4 mit Fisch

Vorsichtig gerechnet: Vegetarisch nur, wenn keine Zutat auf Fleisch, Fisch oder Schlachtnebenprodukte hinweist,
vegan nur, wenn auch nichts dabei ist, was üblicherweise Ei, Milch oder Honig enthält.
"""
import re

MEAT = re.compile(r'''chicken(?! ?(?:of the woods|less))|\bbeef|\bbeef-|\bpork|\blambs?\b|mutton|turkey|\bduck|\bveal\b|\bgoats?\b(?!.{0,3}(?: cheese| milk| yogh?urt| butter))|venison|\bbacon|\bhams?\b|gammon|hamburger(?! buns?)|\bhamhock
 |sausage|rabbit|\bhare\b|\bgoose\b|\bgeese\b|chorizo|prosciutto|pancetta|guanciale|salam[ie]|pepperoni(?! pepper)|mortadella|capicola|\bcoppa\b|bresaola|speck\b|lardons?|meat ?balls?|steaks?\b(?! (?:sauce|seasoning|tomato))|mignon|\bfillets?\b(?! of)|rib-?eye|t-?bone|porterhouse|\bpigs?\b|\bhogs?\b|\broasts?\b$|short ?ribs?|spare ?ribs?|\bribs?\b(?! (?:of )?celery)(?<!celery rib)(?<!celery ribs)
 |ox ?tail|\btripe|\blivers?\b|\bkidneys?\b(?! ?beans?)|\bgiblets|gizzard|sweetbread|\btongue\b|trotter|\bknuckles?\b|\bshanks?\b|brisket|sirloin|tenderloin|\bchuck\b|ground round|(?<!fruit )\bmince\b|minced meat|\bmeats?\b(?<!coconut meat)(?<!crab meat)(?<!walnut meat)(?<!nut meat)(?<!walnut meats)(?<!nut meats)(?<!nutmeats)(?! ?(?:less|substitute|alternative|analogue))
 |\bhens?\b|\bbison\b|(?<!cow or )buffalo(?!berr| (?:sauce|milk|mozzarella|wing sauce))|kangaroo|crocodile|alligator|ostrich|\belk\b|moose|reindeer|\bboar\b|pheasant|quail(?!.? eggs?)|partridge|pigeon(?! peas?)|squab|grouse|\bfrogs?\b|snails?|escargots?|periwinkles?|iguana|turtle|\bdog meat|opossum|armadillo|squirrel|bushmeat
 |hot ?dogs?(?! buns?)|\bdogs?\b(?! (?:buns?|rolls?))|frankfurters?(?! (?:apfel|grüne|kranz))|wieners?|bratwurst|\bwurst|kielbasa|andouille|(?<!in )(?<!um )bologna|pastrami|\bspam\b|jerky|biltong|haggis|chicharr[oó]n|crackling|pork rinds?|p[aâ]t[ée]\b|foie gras|\bsuet|\blard\b|schmaltz|tallow|drippings?|bone marrow|marrow ?bones?|\bbones?\b(?!less)|\bblood\b(?! orange)|\bshaki\b|ponmo|\bpomo\b|cow ?(?:foot|feet|skin|leg)|longaniza|linguica|linguiça|sucuk|soujouk|merguez|tasso|\bcapon|poultry(?! seasoning)|cornish (?:game )?hens?|mopane|caterpillar|flying ants|crickets?\b|grubs?\b|\bfatback|hocks?\b|ox ?feet|calf.?s|calves|carcass|forcemeat|\bfowls?\b|corned|cold cuts|lunch ?meat|roast(?:ed)? (?:beef|pork|joint)|bockwurst|weisswurst|knackwurst|knockwurst
 |fleisch(?!tomate|ig|los)(?<!fruchtfleisch)(?<!sojafleisch)(?<!kürbisfleisch)(?<!kokosfleisch)(?<!tomatenfleisch)(?<!melonenfleisch)|hähnchen|hühn|huhn|\bpute|truthahn|\bente(?!r)|entenbrust|gans\b|gänse(?!blümchen)|\brind(?:er|fleisch|s\w|-)|\b(?:vom|halb) rind\b|schwein|\bkalb|\blamm|hammel|\bhack(?!en|t|messer)|\bgehacktes(?= (?:vom|halb|rind|schwein)|[,(]|$)|\bmett\b|(?<!palat)schinken|speck\b|wurst|würst|salami|gulasch|kotelett|kaninchen|\bhase\b|hasen(?!nuss|nüsse)(?<!haseln)|hirsch(?!horn)|\breh(?!ydr)|\bleber|(?<!see)zunge\b|kutteln|kasseler|eisbein|haxe|\bknochen|griebe|fasan|wachtel(?!eier|n?eier)|wildschwein|blutwurst|bündnerfleisch|landjäger|cabanossi|krakauer|leberkäse|frikadelle|markknochen|suppenhuhn'''.replace('\n ', ''), re.I)
FISH = re.compile(r'''\bfish\b(?! ?(?:less|mint))|sweetfish|\bfish |fishballs?|salmon|\btuna|\bcod\b|codfish|bacalao|bacalhau|\bshrimp|\bprawns?|\bcrabs?\b|crab ?meat|crabmeat|surimi|lobster|mussels?|\bclams?\b|oysters?\b(?! ?(?:mushrooms?|plant))|squid|calamari|cuttlefish|sardines?|trout|haddock|mackerel|scallops?|sea ?food|catfish|tilapia|herring|kippers?|snapper|octopus|halibut|cray ?fish|crawfish|crawdad|\beels?\b|barramundi|anchov|\bbass\b|\bcarp\b|\bperch\b|\bpike\b|sole fillets?|flounder|monkfish|swordfish|\bshark|sturgeon|caviar|\broe\b|bonito|katsuobushi|\bdashi\b|bagoong|nam pla|nuoc mam|nước mắm|shellfish|whitefish|grouper|mahi|walleye|abalone|conch|sea urchin|sprats?|pollock|pollack|\bhake\b|whiting|turbot|smelts?|stockfish|terasi|belacan|trassi|shutki|\bilish|\brohu\b|tarama|milkfish|bangus|galunggong|mullet|croaker|sea bream|gefilte|eulachon|tobiko|masago|ikura|unagi|haddie
 |fisch|lachs|forelle|garnele|kabeljau|hering|krabbe|muschel(?!nudel)|scampi|zander|karpfen|sardine|sardelle|anchovi|dorsch|scholle|barsch|tintenfisch|matjes|makrele|seelachs|heilbutt|\baal\b|rollmops|hummer|austern(?!pilz|seitling|so)|meeresfrüchte|kaviar|schillerlocke|seeteufel|calamar|shrimps'''.replace('\n ', ''), re.I)
UNSURE = re.compile(r'''\b(?:broth|stock|bouillon|consomm[ée])\b(?<!vegetable broth)(?<!vegetable stock)(?<!mushroom broth)(?<!mushroom stock)|(?:stock|bouillon|seasoning|maggi|knorr|soup) cubes?|gelatine?\b|jell-?o\b|aspic|marshmallow|gummy|worcester|oyster sauce|\bxo sauce|hoisin|\bgravy\b|cream of (?:chicken|celery|mushroom)|soup mix|onion soup|rennet|demi-?glace|kimchi|\bramen\b.*packet|refried beans|\bfat\b(?!.?free)|sauce mix|mincemeat|animal shortening|isinglass|baked beans
 |(?<!butter)(?<!pflanzen)(?<!enten)(?<!gänse)schmalz(?! ?\(pflanz)|brühe(?<!gemüsebrühe)|brühwürfel|\bfond\b|\bjus\b|gelatine|worcester|bratensaft|bratensoße|bratfett|maggi|suppenwürze|soßenpulver|austernso|(?<!pflanzen)(?<!kokos)(?<!frittier)(?<!back)fett\b(?! i\. tr)|\bsülze|tütensuppe|zwiebelsuppe'''.replace('\n ', ''), re.I)
VEG_OK = re.compile(r'''\bvegane?[nrsm]? [\w-]+|(?:chicken|beef|meat|fish) or vegetable (?:broth|stock|bouillon)|vegetable(?: broth)? or (?:chicken|beef|meat|fish) (?:broth|stock|bouillon)|(?:hühner|rinder|fleisch)-? oder gemüse(?:brühe|fond)|gemüse-? oder (?:hühner|rinder|fleisch)(?:brühe|fond)|\bveg(?:etable|an|etarian|gie|etal)?s?\b[ -]{0,2}(?:(?!and\b|or\b|with\b|und\b|oder\b)\w+[ -]){0,2}(?:broth|stock|bouillon|sausage|bacon|burger|meat|mince|suet|gelatine?|marshmallow|chicken|beef|ham|shortening|lard|oyster sauce|worcestershire)|tofurk|\btvp\b|meatless|(?:soy|soya|mock|faux|imitation|vegan|vegetarian|plant-based|textured) (?:\w+ )?(?:meat|protein|mince|sausage|bacon|chicken|beef|duck|ham|chorizo|crab|fish)|beyond meat|impossible|seitan|meat substitute|egg ?plant|chicken of the woods|beef ?steak (?:tomato|mushroom)|beefsteak|duck sauce|coconut meats?|walnut meats?|nut ?meats?|oyster mushrooms?|goats? (?:cheese|milk)|kidney beans?|hen of the woods|fish mint|celery ribs?|ribs? (?:of )?(?:celery|rhubarb|chard)|duck eggs?|quail'?s? eggs?|goose eggs?|hens?.? eggs?|goose ?berr|chicken eggs?|crab ?apples?|buffalo (?:mozzarella|sauce|milk)|turkish|turkey (?:tail|red)|ham(?:burger)? buns?|steak (?:sauce|seasoning|fries)|poultry seasoning|chicken (?:spice|seasoning)|\b(?:for|to serve with|to accompany)\b.*$|liverwort|cream of coconut|blood orange|vegetable (?:broth|stock)|gemüsebrühe|fleischtomate|austernpilz|lammkraut|hühnerei|wachteleier|entenei|kidney-?bohne|kidney- oder|\bfett \((?:margarine|butter)[^)]*\)|veget\w+|sojaschnetzel|räuchertofu|hasel'''.replace('\n ', ''), re.I)
ANIMAL = re.compile(r'''\beggs?\b(?!.?(?: replacer| substitute|less| ?plant))|egg ?(?:whites?|yolks?|wash|nog)|\bmilks?\b|milk ?powder|butter(?!nut|bean| bean| lettuce|scotch|cup)|\bghee\b|\bcreams?\b|creamer|crème|creme|half[ -]and[ -]half|yogh?urt|\bcurds?\b|cheeses?\b|cheddar|mozzarella|parmesan|parmigiano|pecorino|romano|\bfeta\b|ricotta|mascarpone|gruy[eè]re|emmental|gouda|\bbrie\b|camembert|gorgonzola|roquefort|stilton|halloumi|paneer|provolone|havarti|velveeta|monterr?ey|\bcotija|queso|quark|\bwhey\b|custard|pudding|ice cream|gelato|\bhoney\b|mayonnaise|\bmayo\b|aioli|ranch|caesar|kefir|labneh|ghee|dulce de leche|nutella|chocolate(?! ?(?:syrup|liqueur))|toffee|caramel|cake|brioche|croissant|challah|cookies?|biscuits?|crackers?|graham|puff pastry|pie (?:crust|shell|dough)|pastry (?:dough|shell|case)|noodles?|\bpasta\b|ravioli|tortellini|wonton|lasagn|bread(?!fruit|th|ed|nut)|\bbuns?\b|\brolls?\b|pancake|waffle|muffin|bisquick|baking mix|cake mix|frosting|pesto|tzatziki|meringue|lady ?fingers|sponge|whipped topping|cool whip|dressing|beeswax|royal jelly|khoya|khoa|mawa|dahi|ladyfinger|baileys|irish cream|advocaat|egg|bagel|pita|naan|doughnut
 |\bei\b|\beier|eigelb|eiweiß|eiklar|milch(?<!kokosmilch)(?<!mandelmilch)(?<!sojamilch)(?<!hafermilch)|butter|sahne|rahm|schmand|crème|joghurt|quark|käse|molke|honig|mayonnaise|\bmayo\b|nudel|spätzle|pasta|spaghetti|makkaroni|blätterteig|biskuit|keks|schokolade|kuvertüre|nougat|marzipan\w*rohmasse.*ei|brötchen|\bbrot|toast|pudding|eis\b|topfen|obers|löffelbiskuit|zwieback|parmesan|mozzarella|emmentaler|gouda|feta|mascarpone|ricotta'''.replace('\n ', ''), re.I)
PLANT_OK = re.compile(r'''(?:coconut|almond|soy|soya|oat|rice|cashew|hemp|nut|plant)[ -]?(?:based )?(?:milk|cream|yogh?urt|butter)|(?:peanut|almond|cashew|nut|cocoa|cacao|apple|sunflower seed|shea|pumpkin)[ -]?butter|cream of (?:tartar|coconut|wheat)|vegan \w+|dairy[ -]free \w+|non-?dairy \w+|egg ?(?:replacer|substitute|less)|butter ?(?:nut|bean|cup)|butter beans?|rice noodles?|glass noodles?|cellophane noodles?|bean thread|soba|corn ?bread|bread flour|bread ?fruit|strong bread|pasta water|pasta sauce|tomato pasta|rice crackers?|flat ?bread|\bpita|rice paper|spring roll wrappers?|roll(?:ed)? oats|cocoa|milk thistle|cream sherry|italian dressing|vinaigrette|eggplants?|kokosmilch|mandelmilch|sojamilch|hafermilch|reismilch|kakaobutter|erdnussbutter|mandelmus|butternut|butterbohne|reisnudel|glasnudel|haferdrink|sojadrink|sojajoghurt|margarine'''.replace('\n ', ''), re.I)


TEIL = re.compile(r'fillets?|steaks?|bones?|meats?|tenderloins?|livers?', re.I)                        # Teilstücke, die es vom Fleisch und vom Fisch gibt
FISCHNAME = re.compile(r'pompano|flathead|kingfish|branzino|wolffish|\bling\b|basa\b|tilefish|rockfish', re.I)


def kind(line):
    """Einordnung einer Zutatenzeile: 'f' Fleisch, 'i' Fisch, 'u' unklar, 't' tierisch, 'p' pflanzlich"""
    t = VEG_OK.sub(' ', line)
    if re.search(r'\bbeans?\b', t, re.I): t = re.sub(r'\bkidneys?\b', ' ', t, flags=re.I)                 # „beans (kidney or black)“
    fleisch = {m.group(0).lower() for m in MEAT.finditer(t)}
    if fleisch and all(TEIL.fullmatch(x) for x in fleisch) and (FISH.search(t) or FISCHNAME.search(t)): return 'i'      # „salmon fillets“, „lobster meat“
    if fleisch: return 'f'                            # auch Hühnerbrühe und Schmalz sind nicht vegetarisch
    if FISH.search(t): return 'i'
    if UNSURE.search(t): return 'u'
    return 't' if ANIMAL.search(PLANT_OK.sub(' ', line)) else 'p'


SICHER = re.compile(r'\beggs?\b|\bmilk\b|\bbutter(?:milk)?\b|\bghee\b|\bcream\b|\bcheeses?\b|cheddar|mozzarella|parmesan|\bfeta\b|ricotta|yogh?urt|\bhoney\b|mayonnaise|\beier?\b|eigelb|eiweiß\b|(?<![a-z])milch\b|sahne|joghurt|quark\b|käse|honig|butterschmalz', re.I)      # sicher vom Tier
NICHT_VEGETARISCH = re.compile(r'gelatine?|\bworcester|oyster sauce|austernsauce|aspic|marshmallow', re.I)      # hebt auch die Angabe „vegetarisch“ der Quelle auf
HAND = {'Tortilla Española': 1, 'Sojamilch': 2, 'Paprikawurst': 2,    # Liste möglicher Beilagen, das Grundrezept ist vegetarisch; Wurst aus Glutenmehl
        'Chikanda (Zambian Orchid Sausage)': 2, 'Egg Roast': 1, 'Meringata di Frutta in Coppa (Meringue with Fruit and Cream)': 1,
        'Fried Rice': 1, 'Frito Pie (Baked)': 3, 'Frito Pie (No-bake)': 3, 'Nasi Goreng (Indonesian Fried Rice)': 3, 'Indonesian-style Fried Rice': 3,
        'Meatballs (Vegetarian)': 1, 'Tempura': 0, 'Toast': 1, 'Mushroom Barley Bean Soup': 0, 'Poultry Shake': 0, 'Meat Masala': 0}
MISCHUNG = re.compile(r'seasoning|spice|rub\b|marinade|sauce|gravy|glaze|gewürz|soße', re.I)             # Titel nennt nur, wozu die Mischung passt: keine Angabe
OPTIONAL = re.compile(r'\boptional|nach belieben|to serve|for serving|as (?:an )?accompaniment|zum servieren|wahlweise|toppings?\b|if desired|falls gewünscht|^(?:evtl|eventuell)\b|^con ', re.I)
WAHL = re.compile(r'optional|auswahl|möglichkeit|vorschl[aä]g|nach (?:wahl|belieben)|suggest|toppings?\b|^(?:zum )?servieren$|to serve|for serving|^füllungen oder belag$', re.I)          # Überschrift: alles darunter ist nur ein Vorschlag
EXAMPLES = re.compile(r'\((?:e\.? ?g\.?|such as|like|z\. ?B\.?|zum beispiel|etwa)[^)]*\)', re.I)


def diet(ing, title='', given=0):
    """given = Angabe der Quelle (1 vegetarisch, 2 vegan), gilt nur, solange die Zutaten nicht widersprechen."""
    if title in HAND: return HAND[title]
    main, soft, wahl = set(), set(), False
    for x in ing:
        if x.startswith('#'): wahl = bool(WAHL.search(x[1:])); continue
        x = EXAMPLES.sub(' ', x)
        for a in re.findall(r'\((?:or|oder) ([^)]*)\)', x): soft.add(kind(a))                            # „shortening (or lard)“
        x = re.sub(r'\((?:or|oder) [^)]*\)', ' ', x)
        if wahl or OPTIONAL.search(x): soft.add(kind(x)); continue
        alt = [a for a in re.split(r'\s(?:or|oder)\s', re.sub(r'\([^)]*\)', ' ', VEG_OK.sub(lambda m: re.sub(r' (or|oder) ', ' / ', m.group(0)), x))) if a.strip()]
        ks = [kind(a) for a in alt] or [kind(x)]
        main.add(kind(x) if len(ks) < 2 else ks[0]); soft.update(ks[1:])      # „Butter oder Schmalz“: das Erstgenannte zählt
    if given and not main & {'f', 'i'}:
        erst = [re.split(r'\s(?:or|oder)\s|, ', re.sub(r'\([^)]*\)', ' ', x))[0] for x in ing if x[0] != '#' and not OPTIONAL.search(x)]
        if any(NICHT_VEGETARISCH.search(VEG_OK.sub(' ', x)) for x in erst): return 0
        tier = [x for x in erst if SICHER.search(PLANT_OK.sub(' ', x)) and not re.search(r'ersatz|replacer|substitute|vegi|vegan|\bsoy', x, re.I)]
        return 1 if given == 2 and tier and not re.search(r'\(vegan', title, re.I) else given
    if 'f' in main: return 3
    if 'i' in main: return 4
    veg_title = re.search(r'vegan|veget|veggie|meatless|mock|faux|tofu|seitan|imitation|fleischlos|kichererb', title, re.I)
    tk = 'p' if veg_title else kind(title)
    if tk in 'fi': return 0 if MISCHUNG.search(title) or tk == 'f' and 'u' in main else 3 if tk == 'f' else 4
    if 'u' in main or soft & {'f', 'i', 'u'} or re.search(r'sushi|nigiri|sashimi', title, re.I): return 0
    return 1 if 't' in main | soft else 2
