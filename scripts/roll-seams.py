"""The Watch Roll's stitch line round its flap (Dec 2026: "stitches should go along the connections, as it should be
stitched"). Leather goods are stitched a fixed distance in from each panel's edge (about 3 mm on small goods: a wing
divider scores the line, the iron punches along it). This takes the flap's outer skin, unrolled flat (x along the roll,
arc round it, mm), one panel at a time (the flap, the snap tab sewn over it), joins each panel's triangles into its
outline and returns the line `inset` mm inside every edge.

  python3 scripts/roll-seams.py in.json out.json      in: {"panels": [[[[x, arc] x3], ...], ...], "inset": 3}
"""
import json, sys
from shapely.geometry import Polygon
from shapely.ops import unary_union

src = json.load(open(sys.argv[1]))
out = []
for tris_in in src['panels']:
    tris = [Polygon(t).buffer(0.02) for t in tris_in if Polygon(t).area > 1e-6]
    panel = unary_union(tris).buffer(0.1).buffer(-0.1)
    panel = max(getattr(panel, 'geoms', [panel]), key=lambda g: g.area)        # the panel itself (drop specks)
    panel = Polygon(panel.exterior)                                             # a panel has no holes
    line = panel.buffer(-src['inset'], join_style=1, quad_segs=12)
    rings = [[[round(x, 3), round(y, 3)] for x, y in g.exterior.coords] for g in getattr(line, 'geoms', [line]) if not g.is_empty]
    out.append({'outline': [[round(x, 3), round(y, 3)] for x, y in panel.exterior.coords], 'rings': rings})
    print('panel', f'{panel.area:.0f} mm2', [round(Polygon(r).length) for r in rings], 'mm of stitching')
json.dump({'panels': out}, open(sys.argv[2], 'w'))
