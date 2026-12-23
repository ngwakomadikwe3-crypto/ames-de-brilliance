"""The watch dials' lettering as outlines (src/lib/dial-glyphs.json): Gillius ADF No2, the face the house watches are printed
in. Each glyph: its advance and closed contours, in units of the capital height. Run: python3 scripts/build-dial-glyphs.py"""
import json, os
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
f = TTFont('/usr/share/fonts/truetype/adf/GilliusADFNo2-Bold.otf'); gs = f.getGlyphSet(); cm = f.getBestCmap(); out = {}
def flat(ch):
    pen = DecomposingRecordingPen(gs); gs[cm[ord(ch)]].draw(pen); cs, c = [], []
    for op, a in pen.value:
        if op == 'moveTo': c = [a[0]]
        elif op == 'lineTo': c.append(a[0])
        elif op in ('curveTo', 'qCurveTo'):
            p0 = c[-1]; pts = [p0, *a]
            for i in range(1, 9):
                t = i / 8; q = [tuple(p) for p in pts]
                while len(q) > 1: q = [tuple(x + (y - x) * t for x, y in zip(m, n)) for m, n in zip(q, q[1:])]
                c.append(q[0])
        elif op in ('closePath', 'endPath'):
            if len(c) > 1 and c[0] == c[-1]: c = c[:-1]
            if len(c) > 2: cs.append(c)
            c = []
    return cs
cap = max(y for c in flat('H') for _, y in c)
for ch in '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ':
    out[ch] = [round(gs[cm[ord(ch)]].width / cap, 3), [[round(v / cap, 3) for p in c for v in p] for c in flat(ch)]]
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../src/lib/dial-glyphs.json'); json.dump(out, open(p, 'w'), separators=(',', ':')); print(os.path.getsize(p), 'bytes')
