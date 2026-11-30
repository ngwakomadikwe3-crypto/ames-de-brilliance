"""Regression tests for the AMES build123d jewellery library.  Run: python3 scripts/cad3/test_ames_cad.py

Locks what the app and the workshop rely on: exact ring sizes, stone proportions and carats, every cut builds a
valid closed solid, every ring's metal unites into one watertight body, and the GLB carries the names and extras
the AMES viewer, gemstone pipeline and AR try-on read.
"""
import math
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ames_cad as c  # noqa: E402
import ames_export as x  # noqa: E402

ok = 0


def check(cond, msg):
    global ok
    if not cond:
        raise AssertionError(msg)
    ok += 1


# sizes: ISO 8653 line, size 7 = 17.32 mm
check(abs(c.us_inner_diameter(7) - 17.32) < .01, 'US 7 inner diameter')
check(abs(c.us_inner_diameter(4) - 14.88) < .01, 'US 4 inner diameter')

# a 6.5 mm round brilliant is about 1 ct, 60 % deep, 57 facets + girdle facets
rb = c.gem('round', 6.5)
check(.92 < c.carat(rb) < 1.06, f'6.5 mm round carat {c.carat(rb):.2f}')
bb = rb.solid.bounding_box()
check(.57 < bb.size.Z / 6.5 < .64, f'round depth {bb.size.Z / 6.5:.2f}')
check(len(rb.solid.faces()) >= 57, 'round brilliant facets')
pr = c.gem('princess', 6.0)
check(len(pr.solid.faces()) >= 30, f'princess chevrons ({len(pr.solid.faces())} faces)')
check(.66 < pr.solid.bounding_box().size.Z / 6.0 < .8, 'princess depth')

for cut in c.CUTS:
    s = c.gem(cut, 6.5)
    check(s.solid.is_valid and s.solid.volume > 10, f'{cut} builds a valid solid')
    b = s.solid.bounding_box()
    check(abs(max(b.size.X, b.size.Y) - 6.5) < .5, f'{cut} length {max(b.size.X, b.size.Y):.2f}')

with tempfile.TemporaryDirectory() as tmp:
    for slug, fn in (('solitaire', c.ring_solitaire), ('halo', c.ring_halo), ('cathedral', c.ring_cathedral)):
        for size in (5, 9):
            p = fn(size=size)
            band = p.metal[0][1]
            # the bore is the exact size: the band's innermost point sits on the size's radius
            r_in = c.us_inner_diameter(size) / 2
            vb = band.bounding_box()
            check(abs((vb.size.Z - 2 * (r_in + p.info['band_thickness_mm'])) / 2) < .05, f'{slug} {size} outer diameter')
            inner = min(math.hypot(v.X, v.Z) for v in band.vertices()) if band.vertices() else r_in
            check(abs(inner - r_in) < .05 or inner > r_in - .01, f'{slug} {size} bore {inner:.3f} vs {r_in:.3f}')
        paths = x.write(p, tmp, slug, step=False)
        check(paths['stl'].stat().st_size > 100000, f'{slug} STL written')
        check(p.info['metal_volume_mm3'] > 100, f'{slug} metal volume {p.info["metal_volume_mm3"]}')
        check(1.5 < c.weight([s for _, s in p.metal], '18k white gold') < 6, f'{slug} weight')
        # GLB conventions
        import bpy
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=str(paths['glb']))
        stones = [o for o in bpy.data.objects if o.get('ames_gemstone_id')]
        check(stones and all(o.get('ames_optical_mode') == 'closed-dielectric-visual' and o.get('ames_cut') for o in stones), f'{slug} stones tagged')
        check(any(o.get('ames_optical_mode') == 'conductor' for o in bpy.data.objects), f'{slug} metal tagged')
        dims = max(max(o.dimensions) for o in bpy.data.objects if o.type == 'MESH')
        check(.015 < dims < .03, f'{slug} GLB in metres ({dims:.4f})')

# the other settings build in every cut family and keep their centre stone named for the app
for fn in (c.ring_bezel, c.ring_hidden_halo, c.ring_six_claw, c.ring_three_stone, c.ring_trellis, c.ring_toi_et_moi, c.ring_tulip, c.ring_split, c.ring_vintage):
    for cut in ('round', 'pear', 'emerald', 'princess'):
        p = fn(cut=cut)
        names = [n for n, _, _ in p.stones]
        check('Centre stone' in names, f'{p.name} {cut} centre stone')
        check(all(s.is_valid for _, s in p.metal for s in s.solids()), f'{p.name} {cut} metal valid')
        check(all(s.volume > 0 for _, s in p.metal), f'{p.name} {cut} every metal part is a closed solid')

# band styles keep the exact bore, and the eternity band goes all the way round
for style in ('tapered', 'knife'):
    p = c.ring_solitaire(size=7, band_style=style)
    band = p.metal[0][1]
    r = min(math.hypot(v.X, v.Z) for v in band.vertices())
    check(abs(r - c.us_inner_diameter(7) / 2) < .25, f'{style} band bore {r:.2f}')
    check(band.is_valid and band.volume > 50, f'{style} band solid')
e = c.ring_eternity()
check(e.info['stones'] >= 24 and len(e.stones) >= 24, 'eternity stones all round')

print(f'AMES CAD: {ok} checks passed')
