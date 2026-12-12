"""Stitched leather letters for the Watch Roll (Dec 2026: AMES, and a customer's initials or name, from the owner's
reference: chunky letters cut from leather, padded so each one puffs up like a little cushion, with a row of stitching
running round every letter just inside its edge).

Each letter is a heavy typeface's glyph swollen outward with round corners (a cut-leather patch: no sharp points), laid
out with its own spacing so letters never touch. The padding is a pillow: a short cut edge, then a rounded rise to a
soft crown. Writes, in millimetres, flat (u across the roll, v up the lid, n off the leather):
  mesh      the padded letters, as a triangle mesh (points [u, v, n], triangle indices)
  stitches  the stitch rows, as closed paths of [u, v, n] (n: the padding's height there, so the cord sits on it)

  python3 scripts/roll-monogram.py AMES 12 out.json      (text, cap height in mm)
"""
import json, math, sys
import numpy as np
from matplotlib.font_manager import FontProperties
from matplotlib.textpath import TextPath
from matplotlib.tri import Triangulation
from shapely import affinity
from shapely.geometry import Point, Polygon
from shapely.ops import unary_union
from shapely.prepared import prep

text, cap, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
OUTSET = cap * 0.045       # how far each glyph swells: a thin rounded margin, the counters stay open (0.6 mm at 13 mm)
INSET = cap * 0.075        # the stitch row's distance in from each patch's edge (1 mm at 13 mm)
GAP = cap * 0.07           # space between neighbouring patches
EDGE = 0.45                # the leather's cut edge, standing straight up from the roll, mm
CROWN = cap * 0.15         # how far the padding rises above the cut edge (2 mm at 13 mm)
FALL = cap * 0.13          # the width of the rounded shoulder from the edge to the crown
font = FontProperties(fname='/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf')


def glyph(ch):
    """One character as a shapely shape (even-odd: outer contours hold their holes), font units."""
    rings = [Polygon(p).buffer(0) for p in TextPath((0, 0), ch, size=100, prop=font).to_polygons() if len(p) > 3]
    shapes = []
    for r in sorted(rings, key=lambda r: -r.area):
        inside = [s for s in shapes if s.contains(r.representative_point())]
        if inside and len(inside) % 2 == 1:
            host = inside[-1]; shapes[shapes.index(host)] = host.difference(r)
        else:
            shapes.append(r)
    return unary_union(shapes)


k = cap / TextPath((0, 0), 'H', size=100, prop=font).get_extents().height
pieces, x = [], 0.0
for ch in text:
    if ch == ' ':
        x += cap * 0.45; continue
    g = glyph(ch)
    if g.is_empty:
        continue
    g = affinity.scale(g, k, k, origin=(0, 0))
    g = g.buffer(OUTSET, join_style=1, quad_segs=10)              # the patch: the letter swollen, every corner rounded
    minx, miny, maxx, maxy = g.bounds
    pieces.append(affinity.translate(g, x - minx, 0)); x += (maxx - minx) + GAP
shape = unary_union(pieces)
minx, miny, maxx, maxy = shape.bounds
shape = affinity.translate(shape, -(minx + maxx) / 2, -(miny + maxy) / 2)


def height(d):
    """The padding's height at distance d (mm) in from the patch's edge: the cut edge, then a round shoulder."""
    t = min(d / FALL, 1.0)
    return EDGE + CROWN * math.sqrt(1 - (1 - t) ** 2)


def ring_points(ring, step):
    L = ring.length; n = max(10, int(L / step))
    return [ring.interpolate(L * i / n) for i in range(n)]


P, I, stitches = [], [], []
for g in getattr(shape, 'geoms', [shape]):
    pg, outline = prep(g), g.boundary
    pts = []
    for d in (0.0, 0.2, 0.5, 0.9, 1.4):                      # rows following the edge, densest at the shoulder
        inner = g.buffer(-d, join_style=1, quad_segs=10) if d else g
        for ig in getattr(inner, 'geoms', [inner]):
            if ig.is_empty: continue
            for ring in [ig.exterior] + list(ig.interiors):
                pts += ring_points(ring, 0.35 if d == 0 else 0.4)
    gx0, gy0, gx1, gy1 = g.bounds
    for gy in np.arange(gy0, gy1, 0.5):                             # the crown: a grid well inside the edge
        for gx in np.arange(gx0, gx1, 0.5):
            q = Point(gx + (0.25 if int(round(gy / 0.5)) % 2 else 0), gy)
            if pg.contains(q) and outline.distance(q) > 1.9: pts.append(q)
    xy = np.array([[p.x, p.y] for p in pts])
    tri = Triangulation(xy[:, 0], xy[:, 1])
    base = len(P)
    for p in xy:
        P.append([round(p[0], 3), round(p[1], 3), round(height(outline.distance(Point(p[0], p[1]))), 3)])
    for t in tri.triangles:                                         # keep the triangles inside the letter
        c = xy[t].mean(axis=0)
        if pg.contains(Point(c[0], c[1])):
            I += [base + int(t[0]), base + int(t[1]), base + int(t[2])]
    for ring in [g.exterior] + list(g.interiors):                   # the cut edge: a wall from just under the roll up
        rp = ring_points(ring, 0.35); b0 = len(P); n = len(rp)
        for p in rp: P.append([round(p.x, 3), round(p.y, 3), -0.15])
        for p in rp: P.append([round(p.x, 3), round(p.y, 3), EDGE])
        for i in range(n):
            j = (i + 1) % n
            I += [b0 + i, b0 + j, b0 + n + i, b0 + j, b0 + n + j, b0 + n + i]
    inner = g.buffer(-INSET, join_style=1, quad_segs=10)
    h = height(INSET)
    for ig in getattr(inner, 'geoms', [inner]):
        if ig.is_empty or ig.area < 1.0: continue
        for ring in [ig.exterior] + [r for r in ig.interiors if Polygon(r).area > 1.2]:
            stitches.append([[round(x, 3), round(y, 3), round(h, 3)] for x, y in ring.coords])

json.dump({'text': text, 'cap': cap, 'width': round(maxx - minx, 2), 'height': round(maxy - miny, 2),
           'mesh': {'P': P, 'I': I}, 'stitches': stitches}, open(out, 'w'))
print(text, f'{maxx - minx:.1f} x {maxy - miny:.1f} mm', len(P), 'points', len(I) // 3, 'triangles', len(stitches), 'stitch rows')
