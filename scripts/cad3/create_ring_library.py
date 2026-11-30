"""Build the AMES ring library for the app: every setting in every centre cut, as compact GLBs.

  public/ames-engine/ames-cad-rings/web/<setting>-<cut>.glb   (meshopt-compressed, metres, AMES conventions)
  public/ames-engine/ames-cad-rings/app/library-<setting>.json (carat, metal weights, sizes, file list)

Run:  python3 scripts/cad3/create_ring_library.py [--only halo] [--cuts round,oval]
The GLBs are committed (Vercel has no CAD kernel); scripts/build-cad-rings.mjs then dresses them in every stone.
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
import ames_cad as c  # noqa: E402
import ames_export as x  # noqa: E402

SETTINGS = {'solitaire': c.ring_solitaire, 'halo': c.ring_halo, 'cathedral': c.ring_cathedral, 'bezel': c.ring_bezel,
            'hiddenhalo': c.ring_hidden_halo, 'sixclaw': c.ring_six_claw, 'threestone': c.ring_three_stone,
            'trellis': c.ring_trellis, 'toietmoi': c.ring_toi_et_moi, 'tulip': c.ring_tulip, 'split': c.ring_split, 'vintage': c.ring_vintage}
ap = argparse.ArgumentParser()
ap.add_argument('--only', default=','.join(SETTINGS))
ap.add_argument('--cuts', default=','.join(c.CUTS))
ap.add_argument('--size', type=float, default=7)
a = ap.parse_args()
out = ROOT / 'public/ames-engine/ames-cad-rings'
(out / 'web').mkdir(parents=True, exist_ok=True); (out / 'app').mkdir(exist_ok=True)
for setting in a.only.split(','):
    lib_path = out / f'app/library-{setting}.json'      # one file per setting, so settings can build in parallel
    library = json.loads(lib_path.read_text()) if lib_path.exists() else {'size_us': a.size, 'rings': {}}
    for cut in a.cuts.split(','):
        p = SETTINGS[setting](size=a.size, cut=cut)
        slug = f'{setting}-{cut}'
        tmp = out / 'web' / (slug + '.raw.glb')
        x.write(p, out / 'web', slug + '.raw', step=False, stl=False, blend=False)
        dst = out / 'web' / (slug + '.glb')
        subprocess.run(['node', str(HERE / 'compact-glb.mjs'), str(tmp), str(dst)], check=True, cwd=ROOT)
        tmp.unlink()
        library['rings'][slug] = {**{k: v for k, v in p.info.items() if isinstance(v, (int, float, str))},
                                  'grams': {al: round(c.weight([s for _, s in p.metal], al), 2) for al in c.DENSITY},
                                  'glb': f'/ames-engine/ames-cad-rings/web/{slug}.glb', 'bytes': dst.stat().st_size}
        lib_path.write_text(json.dumps(library, indent=1))
        print('RING', slug, dst.stat().st_size, flush=True)
