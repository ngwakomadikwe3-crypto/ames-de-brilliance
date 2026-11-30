"""Build the AMES ring settings and write GLB (app), .blend (photo studio), STEP and STL (workshop).

Run:  python3 scripts/cad3/create_rings.py [out_dir] [--size 7] [--only solitaire,halo,cathedral]
Needs: pip install build123d manifold3d bpy   (see requirements.txt)
"""
import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ames_cad as c  # noqa: E402
import ames_export as x  # noqa: E402

RINGS = {'solitaire': c.ring_solitaire, 'halo': c.ring_halo, 'cathedral': c.ring_cathedral}
ap = argparse.ArgumentParser()
ap.add_argument('out', nargs='?', default='.ames-cad/rings')
ap.add_argument('--size', type=float, default=7)
ap.add_argument('--only', default=','.join(RINGS))
a = ap.parse_args()
for slug in a.only.split(','):
    p = RINGS[slug](size=a.size)
    paths = x.write(p, a.out, f'ring-{slug}-us{a.size:g}')
    grams = {alloy: round(c.weight([s for _, s in p.metal], alloy), 2) for alloy in c.DENSITY}
    print(json.dumps({'ring': slug, **p.info, 'grams': grams, 'files': {k: str(v) for k, v in paths.items()}}), flush=True)
