# SPDX-License-Identifier: GPL-3.0-or-later
"""Build one order from a JSON spec: piece, checks, casting STL, preview GLB, order sheet, .blend.

    blender -b --python order_build.py -- specs/solitaire.json out/ [order-name] [--photo]
    python3 order_build.py specs/solitaire.json out/ [order-name] [--photo]   (with the bpy module)

--photo adds order-photo.png: a studio photograph (Cycles, polished metal, refracting stones; a minute or two).

Exit code 0 = ready for the caster, 2 = checks failed (files are still written so you can look)."""

import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import bpy  # noqa: E402

import ames_order  # noqa: E402

PHOTO = False


def args():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    global PHOTO
    PHOTO = '--photo' in a
    a = [x for x in a if x != '--photo']
    if len(a) < 2:
        sys.exit(__doc__)
    return a[0], a[1], (a[2] if len(a) > 2 else os.path.splitext(os.path.basename(a[0]))[0])


def main():
    spec_path, out_dir, name = args()
    with open(spec_path) as f:
        spec = json.load(f)
    bpy.ops.wm.read_homefile(use_empty=True)   # empty scene, keeps add-ons (JewelCraft) enabled
    b, res, files, text = ames_order.build_order(spec, out_dir, name, studio=PHOTO)
    print(text)
    print('files:', ', '.join(os.path.basename(p) for p in files.values()))
    sys.exit(0 if res['pass'] else 2)


if __name__ == '__main__':
    main()
