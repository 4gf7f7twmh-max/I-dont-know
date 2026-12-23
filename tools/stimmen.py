"""Nimmt alle Sätze des Spiels mit Supertonic 3 auf (Sprachmodell, laeuft auf dem Prozessor).
python tools/stimmen.py aufnahme <texte.json> <ordner> <teil> <von> [mitschrift.txt ...]
python tools/stimmen.py packen   <texte.json> <ordner> <ziel>  [mitschrift.txt ...]
texte.json kommt aus tools/texte.mjs, die Mitschriften aus einem automatischen Durchlauf (je Zeile [Rolle, Hoehe, alt, weiblich, Kapitel, Satz])."""
import json, os, re, subprocess, sys
# Rolle: (Stimmen mit Anteil, Groesse, Tempo, Klang). Groesse unter 1 macht die Stimme tiefer und schwerer.
ALT, RAUH, FUNK, PA, TV = 'alt', 'rauh', 'funk', 'pa', 'tv'
ROLLEN = {
    'raffke-m': ({'M4': 1}, 1.0, 1.06, ''), 'raffke-f': ({'F5': 1}, 1.0, 1.06, ''), 'erna': ({'F3': 1}, 1.05, .88, ALT), 'stempel': ({'F1': 1}, .95, .93, ''), 'nadja': ({'F4': 1}, 1.0, 1.06, ''), 'geier': ({'F5': .6, 'F3': .4}, .9, .82, ALT),
    'aas': ({'M5': 1}, .97, .88, ALT), 'manni': ({'M2': 1}, .87, .97, RAUH), 'didi': ({'M1': 1}, 1.07, 1.14, ''), 'rabatz': ({'M3': 1}, 1.05, 1.1, RAUH), 'hai': ({'M5': .5, 'M3': .5}, .9, .96, ''), 'brueller': ({'M1': .6, 'M4': .4}, 1.06, 1.16, TV), 'dunst': ({'M1': .5, 'M2': .5}, 1.13, 1.12, ''),
    'prakt': ({'M1': .7, 'M3': .3}, 1.15, 1.1, ''), 'prakt-f': ({'F2': 1}, 1.05, 1.1, ''), 'torben': ({'M1': .5, 'M4': .5}, 1.12, 1.0, ''), 'stimme': ({'F1': .5, 'F2': .5}, 1.0, .98, PA), 'boehm': ({'M3': .5, 'M4': .5}, 1.03, 1.05, ''), 'gewissen': ({'M3': 1}, 1.1, .9, ''),
    'krause': ({'M3': .6, 'M2': .4}, 1.02, .96, FUNK), 'zahnarzt': ({'M5': .7, 'M1': .3}, 1.0, 1.1, FUNK), 'lehrerin': ({'F1': 1}, 1.03, 1.06, FUNK), 'pfarrer': ({'M2': 1}, .96, .9, FUNK), 'bauer': ({'M2': .6, 'M3': .4}, .9, .82, FUNK), 'azubi': ({'M1': 1}, 1.13, 1.22, FUNK), 'witwe': ({'F3': .6, 'F1': .4}, .98, .84, FUNK), 'general': ({'M5': 1}, .93, 1.08, FUNK), 'steuerberater': ({'M4': .7, 'M2': .3}, .98, .9, FUNK),
    'm0': ({'M3': 1}, 1.0, .97, RAUH), 'm1': ({'M1': .6, 'M5': .4}, .97, 1.12, RAUH), 'm2': ({'M2': 1}, .93, 1.0, RAUH), 'w0': ({'F2': 1}, 1.0, .96, RAUH), 'alt-m': ({'M2': .5, 'M5': .5}, 1.04, .95, ALT), 'alt-w': ({'F3': .7, 'F2': .3}, 1.07, .95, ALT),
}
NAMEN = {'mb': 'manni', 'rb': 'rabatz', 'hb': 'hai', 'be0': 'm1', 'm1': 'm2', 'bu': 'boehm', 'op': 'boehm', 'off': 'raffke', 'em': 'nadja'}
def fnv(s):  # wie in src/core/audio.js, ueber UTF-16
    h = 2166136261
    b = s.encode('utf-16-le')
    for i in range(0, len(b), 2): h = ((h ^ (b[i] | b[i + 1] << 8)) * 16777619) & 0xffffffff
    return format(h, 'x')
def liste(texte, mit):
    D = json.load(open(texte, encoding='utf-8')); D['weich'] = 0; J = {}
    def neu(bank, rolle, t, g):
        if D['weich']:  # höfliche Zweitfassung: eigenes Paket, unveränderte Sätze liegen schon im Hauptpaket
            if (bank, fnv(t), rolle) in J: return
            bank = 'w'
        if t and re.search(r'[a-zA-ZäöüÄÖÜ]', t): J.setdefault((bank, fnv(t), rolle), (t, g))
    def rolle(w, p, fem, t, ch):
        a, _, name = w.partition(':'); a = NAMEN.get(a, a)
        if a == 'prakt' or 'raktikant' in name: a = 'torben' if '23' in name else ('prakt-f' if ch == 5 else 'prakt')
        if a in ROLLEN: return [(a, 2)]
        if a in ('ruf', 'alle'): return [('m0', 0), ('m2', 0), ('w0', 1)] + ([('raffke-m', 0), ('raffke-f', 1)] if a == 'alle' else [])
        if a == 'raffke': return [('raffke-m', 0), ('raffke-f', 1)]
        n = name.lower()
        for k in ROLLEN:
            if len(k) > 3 and k in n: return [(k, 2)]
        if 'öhm' in n: return [('boehm', 2)]
        return [('gewissen', 2)] if 'ewissen' in n else [('w0' if fem or p > 1.3 else 'm1', 2)]
    for x in D['aus']:
        ch = int(x['d'][1]) if re.match(r'k\d$', x['d']) else 0
        for r, g in rolle(x['w'], 1, 0, x['t'], ch): neu('w' if x.get('weich') else f's{ch}' if ch else 'ruf', r, x['t'], g)
    for D['weich'], k, c in [*((0, *q) for q in D['CALLS'].items()), *((1, *q) for q in D.get('CALLSW', {}).items())]:
        for t in [c['open'], c['win'], c['lose']] + [z for r in c['rounds'] for z in [r[0]] + [a[3] for a in r[1]]]: neu('tel', k, t, 2)
        for t in [c['pitch']] + [a[0] for r in c['rounds'] for a in r[1]]:
            for r, g in (('raffke-m', 0), ('raffke-f', 1)): neu('tel', r, t, g)
    def rufe(typ, t):
        for r, g in ((('alt-m', 0), ('alt-w', 1)) if typ == 'rentner' else (('m0', 0), ('m2', 0), ('w0', 1))): neu('ruf', r, t, g)
    def durch(typ, v):
        if isinstance(v, str): rufe(typ, v)
        elif isinstance(v, list): [durch(typ, x) for x in v]
        elif isinstance(v, dict): [durch(typ, x) for x in v.values()]
    for D['weich'], typ, v in [*((0, *q) for q in D['BARKS'].items()), *((1, *q) for q in D.get('BARKSW', {}).items())]: durch(typ, v)
    D['weich'] = 0
    fest = {(b, h) for b, h, _ in J}
    for f in mit:
        for z in open(f, encoding='utf-8'):
            try: w, p, alt, fem, ch, t = json.loads(z)
            except ValueError: continue
            h = fnv(t)
            if any((b, h) in fest for b in (f's{ch}', 'tel', 'ruf')): continue
            if w: 
                for r, g in rolle(w, p, 0, t, ch): neu(f's{ch}', r, t, g)
            elif p in (1, 1.0, 1.35): neu('ruf', 'raffke-m', t, 0); neu('ruf', 'raffke-f', t, 1)
            else:
                chef = {.72: 'hai', .8: 'aas', 1.18: 'stempel', .62: 'manni', 1.72: 'erna', .88: 'rabatz'}.get(p)
                neu('ruf', chef, t, 2) if chef else rufe('rentner' if alt else '', t)
    return J
def sprich(t):  # Schreibweise fuer die Sprachausgabe
    from num2words import num2words
    t = re.sub(r'^Macht Und', 'Macht eine Menge. Und', t).lstrip(' ,.?!:')  # Saetze, aus denen ein wechselnder Betrag gestrichen ist
    t = t.replace('&', 'und').replace('%', ' Prozent').replace('a. D.', 'außer Dienst').replace('z. B.', 'zum Beispiel').replace('Dr.', 'Doktor').replace('Prof.', 'Professor').replace('Nr.', 'Nummer').replace('56k', '56 Kah'); t = re.sub(r'\bDM\b', 'Mark', t); t = re.sub(r'(?<=\d)\.(?=\d{3})', '', t)
    z = lambda m: num2words(int(m[1]), lang='de') + ' Komma ' + ' '.join(num2words(int(c), lang='de') for c in m[2]); t = re.sub(r'(\d+),(\d+)', z, t)
    t = re.sub(r'\d+', lambda m: num2words(int(m[0]), lang='de', to='year' if 1100 <= int(m[0]) <= 1999 else 'cardinal'), t)
    t = re.sub(r'\b[A-ZÄÖÜ]{3,}\b', lambda m: m[0] if m[0] in ('LKW', 'PKW', 'USA', 'DDR', 'VIP', 'FKK', 'UKW', 'SMS', 'TÜV', 'ABC') else m[0].capitalize(), t); t = re.sub(r'\b(DU|SIE|ICH|IHR|DER|DIE|DAS|WAS|WER|WO|JA|NEIN|MEIN|DA|ALLE|ALS|IST|IN|EIN|UND|AUS|DEM|DEN|ICH|MIR|NIE|ZU)\b', lambda m: m[0].lower(), t)
    t = re.sub(r'[„“”»«"‚‘()*]', '', t).replace('…', ', ').replace('–', ', ').replace('’', "'"); t = re.sub(r"[^\w\s.,!?;:'\-]", ' ', t); return re.sub(r'\s*\.\.\.\s*', ', ', t).strip(' ,') or t
def klang(k, art, laut):
    F = [f'asetrate={int(44100 * k)}', 'aresample=24000']
    if art == ALT: F += ['vibrato=f=5.6:d=0.22', 'tremolo=f=5.2:d=0.18', 'highpass=f=130', 'equalizer=f=2600:t=q:w=1:g=2']
    if art == FUNK: F += ['highpass=f=380', 'lowpass=f=3300', 'volume=7dB', 'asoftclip=type=tanh', 'equalizer=f=1500:t=q:w=1:g=4', 'volume=-4dB']
    elif art == PA: F += ['highpass=f=420', 'lowpass=f=4200', 'aecho=0.8:0.5:60|115:0.3|0.18', 'volume=9dB', 'asoftclip=type=tanh']
    else: F += ['highpass=f=75', 'equalizer=f=220:t=q:w=1:g=-1.5', 'equalizer=f=3800:t=q:w=1.2:g=2.5']
    if art in (RAUH, TV) or laut: F += ['volume=6dB', 'asoftclip=type=atan', 'volume=-3dB']
    return ','.join(F + ['acompressor=threshold=0.12:ratio=3.2:attack=6:release=110:makeup=2', 'alimiter=limit=0.92:attack=2:release=40'])
def aufnahme(texte, ziel, teil, von, mit):
    import numpy as np; from supertonic import TTS; from supertonic.core import Style
    os.makedirs(ziel, exist_ok=True); T = TTS(auto_download=True, intra_op_num_threads=2); G = {}; J = liste(texte, mit); n = 0
    def stil(M):
        k = str(M)
        if k not in G:
            S = [(T.get_voice_style(voice_name=v), a) for v, a in M.items()]; G[k] = S[0][0] if len(S) == 1 else Style(sum(np.asarray(s.ttl) * a for s, a in S).astype('float32'), sum(np.asarray(s.dp) * a for s, a in S).astype('float32'))
        return G[k]
    for i, ((bank, h, r), (t, g)) in enumerate(J.items()):
        f = f'{ziel}/{h}-{r}.mp3'
        if i % von != teil or os.path.exists(f): continue
        M, k, tempo, art = ROLLEN[r]; laut = '!' in t and (len(re.findall(r'[A-ZÄÖÜ]', t)) > len(t) * .3 or t.count('!') > 1); kk = k * (1.035 if '!' in t else 1)
        w = np.asarray(T.synthesize(sprich(t), voice_style=stil(M), lang='de', speed=min(1.9, 1.05 * tempo * (1.05 if '!' in t else 1) / kk), total_steps=8 if bank != 'ruf' else 6)[0]).squeeze().astype('float32')
        a = np.abs(w); m = np.flatnonzero(a > a.max() * .025); w = w[max(0, m[0] - 900): m[-1] + 3000]; w = w * min(.11 / (np.sqrt((w[np.abs(w) > .02] ** 2).mean()) + 1e-6), .9 / (np.abs(w).max() + 1e-6)); w[-1200:] *= np.linspace(1, 0, 1200)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', '44100', '-ac', '1', '-i', '-', '-af', klang(kk, art, laut), '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '40k', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', f + '.neu'], input=w.tobytes(), check=True); os.replace(f + '.neu', f); n += 1
        if n % 50 == 0: print(teil, n, i, len(J), flush=True)
    print('Teil', teil, 'fertig,', n, 'neu, Liste', len(J), flush=True)
def packen(texte, quelle, ziel, mit):
    J = liste(texte, mit); B, D, fehlt = {}, {}, 0; os.makedirs(ziel, exist_ok=True)
    for (bank, h, r), (t, g) in J.items():
        f = f'{quelle}/{h}-{r}.mp3'
        if not os.path.exists(f): fehlt += 1; continue
        d = open(f, 'rb').read(); b = B.setdefault(bank, bytearray()); D.setdefault(bank, {}).setdefault(h, []).append([len(b), len(d), round(len(d) / 5), g]); b += d
    for k, b in B.items(): open(f'{ziel}/{k}.mp3', 'wb').write(b)
    json.dump(D, open(f'{ziel}/index.json', 'w'), separators=(',', ':')); print('gepackt', {k: f'{len(b) / 1e6:.1f} MB' for k, b in B.items()}, 'fehlt', fehlt, 'Minuten', round(sum(map(len, B.values())) / 5000 / 60, 1))
if __name__ == '__main__':
    a = sys.argv
    if a[1] == 'aufnahme': aufnahme(a[2], a[3], int(a[4]), int(a[5]), a[6:])
    elif a[1] == 'packen': packen(a[2], a[3], a[4], a[5:])
    else: J = liste(a[2], a[3:]); z = {}; [z.__setitem__(r, z.get(r, 0) + 1) for _, _, r in J]; print(len(J), sum(len(t) for t, _ in J.values()), z)
