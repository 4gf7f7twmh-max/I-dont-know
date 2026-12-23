# Mehrere Bilder auf einen Bogen: bogen.py ziel.png spalten breite bild1.png bild2.png ...
import sys
from PIL import Image
ziel, c, w, fs = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
ims = [Image.open(f).convert('RGB') for f in fs]
if not ims: sys.exit('keine Bilder')
h = int(w * ims[0].height / ims[0].width); r = (len(ims) + c - 1) // c
W = Image.new('RGB', (c * w, r * h))
for i, m in enumerate(ims): W.paste(m.resize((w, h), Image.LANCZOS), ((i % c) * w, (i // c) * h))
W.save(ziel)
