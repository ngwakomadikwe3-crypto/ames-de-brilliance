# SPDX-License-Identifier: GPL-3.0-or-later
"""Regression test: every example spec builds, passes every casting check, and exports a watertight one-piece STL;
resizing keeps the head; a batch of client orders all pass.   python3 test_order.py   (or blender -b --python ...)"""
import glob, json, os, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import bpy  # noqa: E402
import ames_order  # noqa: E402

out = tempfile.mkdtemp(prefix='ames-order-test-')
fails = []
for path in sorted(glob.glob(os.path.join(HERE, 'specs', '*.json'))):
    name = os.path.splitext(os.path.basename(path))[0]
    bpy.ops.wm.read_homefile(use_empty=True)
    b, res, files, text = ames_order.build_order(json.load(open(path)), out, name, preview=False)
    ok = res['pass'] and res['pieces'] == 1 and res['stl_open_edges'] == 0 and res['non_manifold_edges'] == 0
    print(f"{'ok  ' if ok else 'FAIL'} {name}: {res['weight_chosen_g']} g, min wall {res['min_wall_mm']} mm, {res['stones']} stones")
    if not ok:
        fails.append((name, res['errors']))
prong = set()
for size in ('H', 'N', 'V'):
    bpy.ops.wm.read_homefile(use_empty=True)
    spec = json.load(open(os.path.join(HERE, 'specs', 'solitaire.json'))); spec['size'] = size
    b, res, _, _ = ames_order.build_order(spec)
    prong.add(round(b.prong_d, 3))
    if not res['pass']:
        fails.append((f'solitaire {size}', res['errors']))
if len(prong) != 1:
    fails.append(('resize', f'prong diameter changed with size: {prong}'))
print('resize H/N/V: prongs', prong)
if fails:
    print('FAILED:', fails); sys.exit(1)
print('all ready for the caster')
