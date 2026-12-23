# Baut die Videotext-Schrift des Spiels aus 5x9-Punktmustern (eigene Zeichnung).
# Aufruf: python3 tools/makefont.py fonts/videotext.woff2   (braucht fonttools und brotli)
import sys
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

# Je Zeichen bis zu neun Zeilen, eine Stelle zur Basis 32 pro Zeile (fünf Punkte breit)
G = {
 'A':'4ahhvhh','B':'uhhuhhu','C':'ehggghe','D':'uhhhhhu','E':'vgguggv','F':'vgguggg','G':'ehggjhf','H':'hhhvhhh','I':'e44444e','J':'11111he','K':'hikokih','L':'ggggggv','M':'hrllhhh','N':'hhpljhh','O':'ehhhhhe','P':'uhhuggg','Q':'ehhhlid','R':'uhhukih','S':'ehge1he','T':'v444444','U':'hhhhhhe','V':'hhhaa44','W':'hhhllla','X':'hha4ahh','Y':'hha4444','Z':'v1248gv',
 'Ä':'04ahvhh','Ö':'0ehhhhe','Ü':'0hhhhhe',   # die Punkte kommen unten dazu, einen halben Punkt höher als alles andere
 'a':'00e1fhf','b':'gguhhhu','c':'00fgggf','d':'11fhhhf','e':'00ehvge','f':'244e444','g':'00fhhhf1e','h':'gguhhhh','i':'40c444e','j':'404444448','k':'889aca9','l':'c44444e','m':'00qllll','n':'00uhhhh','o':'00ehhhe','p':'00uhhhugg','q':'00fhhhf11','r':'00bc888','s':'00fge1u','t':'44e4442','u':'00hhhhf','v':'00hhaa4','w':'00hhlla','x':'00ha4ah','y':'00hhhhf1e','z':'00v248v',
 'ä':'a0e1fhf','ö':'a0ehhhe','ü':'a0hhhhf','ß':'ehhmhhm','é':'24ehvge',
 '0':'4ahhha4','1':'4c4444e','2':'eh168gv','3':'v1261he','4':'26aiv22','5':'vgu11he','6':'68guhhe','7':'v124888','8':'ehhehhe','9':'ehhf12c',
 ' ':'0','.':'0000004',',':'000000448','!':'4444404','?':'eh24404',':':'0040004',';':'004000448','-':'000e','–':'000v','+':'044v44','*':'0le4el','/':'11248gg','%':'op248j3','&':'8kk8lid','(':'2488842',')':'8422248','=':'00v0v','"':'aaa',"'":'444','„':'000000aak','“':'5aa','”':'aak','’':'448','<':'248g842','>':'8421248','#':'aavavaa','§':'egehe1e','@':'ehnlnge','_':'00000000v','[':'f88888f',']':'u22222u','°':'ciic','€':'69s8s96','·':'0004','…':'000000l','→':'042v24','←':'048v84','↑':'04el44','↓':'044le4','▲':'044eevv','▼':'0vvee44','×':'0ha4ah','†':'44v4444','■':'vvvvvvv','²':'c248e','|':'444444444','^':'4ah','~':'008l2',
}
W, H, PX, PY = 12, 20, 60, 50   # Zelle in Halbpunkten, Größe eines Halbpunkts in Einheiten

def cells(code):
    rows = [int(c, 32) for c in code] + [0] * 9
    on = lambda x, y: 0 <= x < 5 and 0 <= y < 9 and bool(rows[y] >> (4 - x) & 1)
    s = set()
    for y in range(9):
        for x in range(5):
            if on(x, y): s |= {(2*x+i, 2*y+j) for i in (0, 1) for j in (0, 1)}
    for y in range(8):   # Schrägen runden, wie es die Dekoderchips im Fernseher machen
        for x in range(4):
            a, b, c, d = on(x, y), on(x+1, y), on(x, y+1), on(x+1, y+1)
            if a and d and not b and not c: s |= {(2*x+2, 2*y+1), (2*x+1, 2*y+2)}
            if b and c and not a and not d: s |= {(2*x+1, 2*y+1), (2*x+2, 2*y+2)}
    return {(x + 2, y + 1) for x, y in s}

def outline(px):
    e = {}
    for x, y in px:   # gerichtete Kanten, innere heben sich auf
        for a, b in (((x, y), (x+1, y)), ((x+1, y), (x+1, y+1)), ((x+1, y+1), (x, y+1)), ((x, y+1), (x, y))):
            if (b, a) in e: del e[(b, a)]
            else: e[(a, b)] = 1
    nxt = {}
    for a, b in e: nxt.setdefault(a, []).append(b)
    loops = []
    while nxt:
        s = next(iter(nxt)); p, q, L = None, s, []
        while True:
            L.append(q); c = nxt[q]
            if len(c) > 1 and p: d = (q[0]-p[0], q[1]-p[1]); c.sort(key=lambda t: (t[0]-q[0]) * -d[1] + (t[1]-q[1]) * d[0]); n = c.pop(-1)
            else: n = c.pop()
            if not c: del nxt[q]
            p, q = q, n
            if q == s: break
        loops.append([L[i] for i in range(len(L)) if (L[i][0]-L[i-1][0], L[i][1]-L[i-1][1]) != (L[(i+1) % len(L)][0]-L[i][0], L[(i+1) % len(L)][1]-L[i][1])])
    return loops

def glyph(px):
    pen = TTGlyphPen(None)
    for L in outline(px):
        pts = [(x * PX, 850 - y * PY) for x, y in L]; pen.moveTo(pts[0]); [pen.lineTo(p) for p in pts[1:]]; pen.closePath()
    return pen.glyph()

names, cmap, gl = ['.notdef'], {}, {'.notdef': glyph({(x, y) for x in range(2, 11) for y in range(1, 15)})}
def add(ch, px): n = 'u%04X' % ch; names.append(n); cmap[ch] = n; gl[n] = glyph(px)
for ch, code in G.items(): add(ord(ch), cells(code) | ({(x, y) for x in (4, 5, 8, 9) for y in (0, 1)} if ch in 'ÄÖÜ' else set()))
add(0xA0, set())
YS = [(0, 6), (6, 14), (14, 20)]
for m in range(64):   # Blockgrafik: 2x3 Felder, Bit 0 oben links bis Bit 5 unten rechts
    add(0xE000 + m, {(x, y) for b in range(6) if m >> b & 1 for x in range(b % 2 * 6, b % 2 * 6 + 6) for y in range(*YS[b // 2])})
fb = FontBuilder(1000, isTTF=True); fb.setupGlyphOrder(names); fb.setupCharacterMap(cmap); fb.setupGlyf(gl)
[g.recalcBounds(fb.font['glyf']) for g in gl.values()]; fb.setupHorizontalMetrics({n: (W * PX, getattr(gl[n], 'xMin', 0) or 0) for n in names})   # linker Rand muss zum Umriss passen, sonst rutschen schmale Zeichen nach links
fb.setupHorizontalHeader(ascent=850, descent=-150)
fb.setupNameTable({'familyName': 'Kurssturz Videotext', 'styleName': 'Regular'}); fb.setupOS2(sTypoAscender=850, sTypoDescender=-150, usWinAscent=850, usWinDescent=150, xAvgCharWidth=W * PX); fb.setupPost(isFixedPitch=1)
fb.font.flavor = 'woff2'; fb.save(sys.argv[1]); print(len(names), 'Zeichen')
