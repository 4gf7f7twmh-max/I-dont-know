#!/usr/bin/env python3
"""Trägt von Hand ausgesuchte Fotos bei den Wikibooks-Rezepten ein (Quelle: tools/fotos_hand.tsv).

Jede Zeile der Liste: Kennung TAB Art TAB Datei auf Wikimedia Commons TAB Fotograf TAB Lizenz TAB Pfad
Art: c = Foto genau dieses Gerichts, a = Foto eines ähnlichen Gerichts, r = Foto von der Rezeptseite,
     - = kein Foto (entfernt ein falsches).
Fotograf, Lizenz und Pfad dürfen fehlen, dann holt das Skript sie aus den Commons-Metadaten und schreibt sie in die Liste.

Aufruf: python3 tools/fotos_hand.py            Angaben holen und eintragen
        python3 tools/fotos_hand.py --angaben  nur die Angaben holen und in die Liste schreiben
        python3 tools/fotos_hand.py --offline  nur eintragen, was schon vollständig ist
Danach laufen compact_index.js, build_search.js und release.js.
"""
import json, os, re, sys, time, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from match_images import api, chunks, strip_html          # noqa: E402
from fix_small_images import clean_artist                 # noqa: E402

LISTE, WEB = os.path.join(HERE, 'fotos_hand.tsv'), os.path.join(HERE, '..', 'data', 'web')
KOPF = '# Kennung\tArt (c dieses Gericht, a ähnliches Gericht, r Rezeptseite, - kein Foto)\tDatei\tFotograf\tLizenz\tPfad\n'


WIKI = r'(?:(?:at|on|in der) (?:the )?(?:\w+ Wiki\w*|(?:en|de|zh|ms|ml|fr)\.wiki\w*|Wikipedia auf \w+|wts wiki\w*))'
NAMEN = {"Flickr user: [2] , retouched by AM": 'unbekannt (Flickr), bearbeitet von AM', 'https://www.lieferheld.de': 'lieferheld.de', 'Rainer Z ...': 'Rainer Zenz', 'Eckhard Polesny ( ? Metzecki at de.wikipedia )': 'Eckhard Polesny',
         'Robert Kindermann aka RobertK . User RobertK on de.wikipedia': 'Robert Kindermann', 'Greg Tally - User: (WT-shared) WineCountryInn at wts wikivoy': 'Greg Tally', 'Halil S. Mucaram Halil marx07': 'Halil S. Mucaram',
         'Food Stories from UK - www.helengraves.co.uk': 'Food Stories (helengraves.co.uk)', 'Fotographen: Thomas Högner Maximilian Högner': 'Thomas Högner, Maximilian Högner'}


def fotografen():
    """Datei -> Name, wo die Commons-Metadaten keinen Fotografen nennen (tools/fotografen.tsv, von der Dateiseite abgelesen)"""
    return dict(l.rstrip('\n').split('\t') for l in open(os.path.join(HERE, 'fotografen.tsv'), encoding='utf8') if '\t' in l and not l.startswith('#'))


def name_rein(a):
    """Fotografenangabe ohne die Standardtexte, die Wikimedia mitliefert („No machine-readable author provided …“)"""
    a = re.sub(r'\s*\d\d:\d\d, \d.*$', '', re.sub(r'\s+', ' ', a).strip())                             # Datum einer Unterschrift
    a = re.sub(r'\s*\((?:Original text:|Transf).*$', '', a); a = NAMEN.get(a, a)
    a = re.sub(r'^(?:File:)?[^:]{3,80}\.(?:jpe?g|png) : ', '', a, flags=re.I)
    m = re.match(r'No machine-readable author provided\. (.+?)(?:~\w*.*| assumed.*| assum?.*| ass?$| a$)?$', a)
    if m: a = m.group(1)
    wiki = '(Wikibooks)' if re.search(r'wikibooks', a, re.I) else '(Wikipedia)'
    a = re.sub(r'^(?:The )?original uploader was (.+?)(?: ' + WIKI + r'.*| at \w+ Wik\w*.*)$', r'\1 ' + wiki, a, flags=re.I)
    a = re.sub(r'^Tourismus Salzburg - .*', 'Tourismus Salzburg', a); a = re.sub(r'\s+(?:The )?original uploader was .*$|, Original uploader: .*$', '', a, flags=re.I)
    m = re.match(r'https?://(?:www\.)?flickr\.com/photos/([^/]+)/?$', a) or re.match(r'(\S+) at https?://www\.flickr\.com/', a) or re.match(r'Flickr(?:\.com)? user:? "?([\w ]+?)"?$', a) or re.match(r'(.+?)(?: ,|) \(?a flickr user\)?$', a) or re.match(r'User \w+ \((\w+)\) on Flickr$', a)
    if m: a = m.group(1) + ' (Flickr)'
    a = re.sub(r'^http://rezeptewiki\.org/wiki/Benutzer:(\w+)$', lambda m: m.group(1).replace('_', ' ') + ' (RezepteWiki)', a)
    if re.match(r'https?://|(?:Anonymous )?Unknown (?:author|photo)|own work$|Die Autorenschaft wurde nicht', a, re.I): return 'unbekannt'
    a = re.sub(r"^(?:'{3}|\|\|)\s*|\s*'{3}$", '', a); a = re.sub(r'\s*\|\|.*$', '', a)
    a = re.sub(r'^(?:Photo(?:graph)?(?:er)?(?: taken)?(?: by|:)?|This image was taken by|This file is a work by|Original description was: I,|Wikipedian) (?=\S)', '', a)
    a = re.sub(r' (?:took this photo.*|for those who dont know.*|This work was made by.*|conversion to jpg.*|%u.*|Photo portfolio|\(gallery\)|- Infos über .*)$', '', a)
    m = re.match(r'(?:me|myself|MyName) \(\s*(?:w:User:)?(.+?)\s*\)$', a)
    if m: a = m.group(1)
    a = re.sub(r'\s*\(\s*(?:talk|contribs|gallery|Uploads|bla|talk · contribs|talk ; Flickr|\+/-)\s*\)', '', a)
    a = re.sub(r'^(?:(?:[a-z]{1,2}|B|w:en):)*(?:User|Benutzer|user):|^[a-z]{2}:(?=\S)', '', a); a = re.sub(r'^(?:User|Editor) "?([^"]+?)"? (?=' + WIKI + ')', r'\1 ', a); a = re.sub(r'(?<=- )User: ', '', a)
    a = re.sub(r'\s+' + WIKI + r'(?: \.)?', ' ' + wiki, a)
    a = re.sub(r'\b(?:cropped|shifted|edited|reprocessed|modified|retouched) by:? ?', 'bearbeitet von ', a); a = re.sub(r'\boriginal photographed by\b', 'Originalfoto von', a)
    a = re.sub(r'\(\s+', '(', a); a = re.sub(r'\s+([),;])', r'\1', a); a = re.sub(r'^— ', '', a)
    m = re.match(r'^(.+?) \(=? ?\1\)$', a)
    a = m.group(1) if m else a
    if a.count('(') > a.count(')'): a = re.sub(r'\s*\([^()]*$', '', a)
    a = re.sub(r'(?<= )(\S*[a-zäöü)]{3})\s*\.$|\s+\.$', r'\1', a).strip(' ;,-')
    return a or 'unbekannt'


def lesen():
    out = {}
    for l in open(LISTE, encoding='utf8'):
        if l.startswith('#') or not l.strip(): continue
        p = (l.rstrip('\n').split('\t') + [''] * 5)[:6]
        out[p[0]] = p[1:]
    return out


def schreiben(L):
    nr = lambda i: (i.split('-')[1], int(i.split('-')[2]))
    with open(LISTE, 'w', encoding='utf8') as fh:
        fh.write(KOPF)
        for i in sorted(L, key=nr): fh.write('\t'.join([i] + L[i]).rstrip('\t') + '\n')


def pfad(ordner, name, breite):
    """Pfad der Vorschau; Namen über 160 Byte kürzt Wikimedia in der Vorschau zu thumbnail.jpg"""
    q = urllib.parse.quote(name, safe='')
    return '%s/%s/%dpx-%s' % (ordner, q, breite, q if len(name.encode()) <= 160 else 'thumbnail.' + name.rsplit('.', 1)[-1])


def angaben(dateien, fertig=lambda out: None):
    """Datei -> (Fotograf, Lizenz, Pfad der größten Vorschau, die Wikimedia ausliefert); fertig() läuft nach jeder Anfrage"""
    out = {}
    for part in chunks(sorted(set(dateien)), 50):
        d = api('commons.wikimedia.org', {'action': 'query', 'titles': '|'.join('File:' + f for f in part), 'prop': 'imageinfo',
                                          'iiprop': 'extmetadata|url|size', 'iiextmetadatafilter': 'Artist|LicenseShortName|Credit'})
        q = d.get('query', {}); norm = {n['to']: n['from'] for n in q.get('normalized', [])}
        for pg in q.get('pages', []):
            ii = (pg.get('imageinfo') or [None])[0]
            if not ii: continue
            md = ii.get('extmetadata') or {}; wert = lambda k: strip_html((md.get(k) or {}).get('value', ''))
            lic = wert('LicenseShortName')
            m = re.match(r'https://upload\.wikimedia\.org/wikipedia/commons/(\w/\w\w)/(.+)$', ii.get('url', '').split('?')[0])
            if not lic or re.search(r'fair use|non-free', lic, re.I) or not m: continue
            breite = next((s for s in (960, 500, 330, 250) if ii['width'] > s), 0)
            if not breite: continue
            out[norm.get(pg['title'], pg['title'])[5:]] = (clean_artist(wert('Artist') or wert('Credit') or 'unbekannt'), lic, pfad(m.group(1), urllib.parse.unquote(m.group(2)), breite))
        fertig(out); print('Angaben', len(out), flush=True); time.sleep(6)
    return out


def main():
    L = lesen(); offen = [v[1] for v in L.values() if v[0] != '-' and not v[4]]
    if offen and '--offline' not in sys.argv:
        def merken(A):
            for v in L.values():
                if v[0] != '-' and not v[4] and v[1] in A: v[2:] = A[v[1]]
            schreiben(L)
        angaben(offen, merken)
    fehlt = [i for i, v in L.items() if v[0] != '-' and not v[4]]
    if '--angaben' in sys.argv: print(len(L), 'Einträge, ohne Angaben:', len(fehlt), fehlt[:40]); return
    dump = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':')); da = {}; n = 0; H = fotografen()

    def name(im):
        a = name_rein(im[1]); return H.get(im[3], a) if a == 'unbekannt' else a
    for f in sorted(x for x in os.listdir(WEB) if x.startswith('chunk-')):
        p = os.path.join(WEB, f); s = open(p, encoding='utf8').read(); b = s.index('KA_WEB_CHUNK('); k = s.index(',', b); R = json.loads(s[k + 1:s.rindex(')')])
        for r in R:
            v = L.get(r['i'])
            if v and v[0] == '-': n += r.pop('im', None) is not None
            elif v and v[4]:
                im = [v[4], v[2], v[3], v[1], v[0]]; n += r.get('im') != im; r['im'] = im
            if r.get('im'): r['im'][1] = name(r['im']); da[r['i']] = r['im']
        open(p, 'w', encoding='utf8').write(s[:k + 1] + dump(R) + s[s.rindex(')'):])
    p = os.path.join(WEB, 'index.js'); s = open(p, encoding='utf8').read(); a = s.index('[', s.index('KA_WEB_INDEX')); e = s.rindex(']') + 1; I = json.loads(s[a:e])
    for x in I:
        im = da.get(x[0]); x[8] = 1 if im else 0; x[10] = [im[0], im[3], im[4]] if im else 0
    open(p, 'w', encoding='utf8').write(s[:a] + dump(I) + s[e:])
    p = os.path.join(WEB, '..', 'images.js'); s = open(p, encoding='utf8').read(); a = s.index('{', s.index('KA_IMG')); e = s.rindex('}') + 1; E = json.loads(s[a:e])   # eigene Rezepte
    for im in E.values(): im[1] = name(im)
    if E != json.loads(s[a:e]): open(p, 'w', encoding='utf8').write(s[:a] + dump(E) + s[e:])
    print(len(L), 'Einträge,', n, 'geändert,', len(da), 'Rezepte mit Foto; ohne Angaben:', fehlt[:40])


if __name__ == '__main__':
    main()
