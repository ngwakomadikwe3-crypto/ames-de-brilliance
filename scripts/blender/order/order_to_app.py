# SPDX-License-Identifier: GPL-3.0-or-later
"""The order templates as made-to-order designs in the app: builds each example spec in white gold with a diamond
centre (the app recolours both live: ?metal= and ?gem=&gems=accent) and exports the app's GLB contract: the metal
and stones under a root 'AMES piece (authored in mm)' scaled 1/1000, stones tagged closed-dielectric with a gemstone
id, the centre stone's node named '... accent' so the Make it yours stone choice reaches it.

  python3 scripts/blender/order/order_to_app.py <out_dir>        (bpy module)
Writes <out_dir>/<CODE>/<CODE>-<slug>.glb for R1-R5, N3 and E3.
"""
import json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import bpy  # noqa: E402
import ames_order  # noqa: E402

DESIGNS = {   # code: (spec, file slug, design name)
    'R1': ('solitaire', 'solitaire-ring', 'The Solitaire'),
    'R2': ('halo', 'halo-ring', 'The Halo'),
    'R3': ('pave_band', 'pave-band', 'The Pavé Band'),
    'R4': ('band', 'wedding-band', 'The Wedding Band'),
    'R5': ('signet', 'signet-ring', 'The Signet'),
    'N3': ('pendant', 'solitaire-charm', 'The Solitaire Charm'),
    'E3': ('stud', 'solitaire-stud', 'The Solitaire Stud'),
}
out_root = sys.argv[-1]
for code, (spec_name, slug, title) in DESIGNS.items():
    bpy.ops.wm.read_homefile(use_empty=True)
    spec = json.load(open(os.path.join(HERE, 'specs', spec_name + '.json')))
    spec['metal'] = 'White Gold 18K Pd'
    if 'stone' in spec:
        spec['stone']['stone'] = 'DIAMOND'
    for k in ('engrave', 'engraving'):          # the sample initials: customers choose their own
        spec.pop(k, None)
        if isinstance(spec.get('signet'), dict): spec['signet'].pop(k, None)
    b, res, _, _ = ames_order.build_order(spec)
    if not res['pass']:
        raise SystemExit(f'{code}: {res["errors"]}')
    # bake the metal's Boolean stack into one mesh first: its operands are separate objects, and scaling the piece
    # to metres afterwards would pull them out of place
    dg = bpy.context.evaluated_depsgraph_get()
    baked = bpy.data.meshes.new_from_object(b.metal.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    b.metal.modifiers.clear(); b.metal.data = baked
    root = bpy.data.objects.new('AMES piece (authored in mm)', None)
    bpy.context.scene.collection.objects.link(root)
    keep = [b.metal] + [g for g in b.gems if g.name in bpy.data.objects]
    for o in keep:
        mw = o.matrix_world.copy(); o.parent = root; o.matrix_world = mw
    b.metal.name = f'{title} metal'
    for g in keep[1:]:
        g['ames_optical_mode'] = 'closed-dielectric-visual'
        g['ames_gemstone_id'] = g.get('ames_gemstone_id', 'stone-diamond')
        if g.name.startswith('Centre stone'):
            g.name = 'Centre stone accent'
    root['ames_design'] = {'code': code, 'name': title, 'template': spec_name, 'size': spec.get('size', ''),
                           'weight_g': res['weight_chosen_g'], 'stones': res['stones']}
    if code == 'E3':                            # the stud is built table-up: stand it upright, table to the viewer (-Y)
        import math
        root.rotation_euler = (math.pi / 2, 0, 0)
    root.scale = (.001, .001, .001)
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT')
    for o in [root] + keep:
        o.select_set(True)
    d = os.path.join(out_root, code); os.makedirs(d, exist_ok=True)
    path = os.path.join(d, f'{code}-{slug}.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_extras=True, export_apply=True, export_yup=True,
                              use_selection=True)
    print('wrote', code, path, os.path.getsize(path), 'bytes', res['stones'], 'stones', flush=True)
