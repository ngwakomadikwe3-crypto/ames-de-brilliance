# SPDX-License-Identifier: GPL-3.0-or-later
"""The children's and older wearers' designs (Dec 2026) as made-to-order designs in the app, built from scratch with
the templates in ames_order/young_and_golden.py. Same contract as order_to_app.py: white gold and diamonds (the app
recolours both live), metal and stones under 'AMES piece (authored in mm)' scaled 1/1000, the stones' nodes named
'... accent' so the stone choice reaches them. The casting build must pass every check before the app's version
(claws and bezels shown as set) is exported.

  python3 scripts/blender/order/young_and_golden_to_app.py [CODE ...]      (bpy module)
"""
import copy, json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import bpy  # noqa: E402
import ames_order  # noqa: E402

D = lambda **k: {'metal': 'White Gold 18K Pd', **k}   # noqa: E731
DESIGNS = {   # code: (slug, title, spec, how the piece faces the viewer in the app)
    'K1': ('little-star-studs', 'The Little Star Studs', D(piece='kids_stud', stone={'cut': 'ROUND', 'stone': 'DIAMOND', 'size': 3.0}), 'stud'),
    'K2': ('first-bangle', 'The First Bangle', D(piece='kids_bangle', stone={'cut': 'ROUND', 'stone': 'DIAMOND', 'size': 2.5}, bangle={'inner': 44.0, 'gap': 20.0}), 'bangle'),
    'K3': ('little-heart', 'The Little Heart', D(piece='kids_heart', stone={'cut': 'HEART', 'stone': 'DIAMOND', 'size': 6.0}, prongs={'count': 3, 'tip': 'claw'},
                                                 pendant={'bail_inner': 2.4, 'wire': 1.0}), 'pendant'),
    'K4': ('growing-ring', 'The Growing Ring', D(piece='kids_ring', size='E', stone={'cut': 'ROUND', 'stone': 'DIAMOND', 'size': 2.5}), 'ring'),
    'S1': ('comfort-band', 'The Comfort Band', D(piece='comfort_band', size='N', stone={'cut': 'ROUND', 'stone': 'DIAMOND', 'size': 2.2}), 'ring'),
    'S2': ('easy-cuff', 'The Easy Cuff', D(piece='easy_cuff', stone={'cut': 'ROUND', 'stone': 'DIAMOND', 'size': 2.0}), 'bangle'),
    'S3': ('leverback-drop', 'The Lever-back Drop', D(piece='leverback', stone={'cut': 'ROUND', 'stone': 'DIAMOND', 'size': 5.5}), 'drop'),
    'S4': ('family-ring', 'The Family Ring', D(piece='family_ring', size='N', stone={'cut': 'ROUND', 'stone': 'DIAMOND', 'size': 2.6}), 'ring'),
    # boys and men, and the women's pendant (Dec 2026: every kind of jewellery for girls and boys, women and men)
    'K5': ('first-signet', 'The First Signet', D(piece='signet', size='E', stone={'cut': 'ROUND', 'stone': 'DIAMOND', 'size': 2.5},
                                               signet={'face': 'oval', 'length': 9.0, 'width': 7.5, 'height': 1.5, 'hollow': False, 'flare': 0.6, 'engrave': '', 'stones': {'centre': 2.5, 'halo': 0}},
                                               shank={'style': 'comfort', 'width': [2.2, 5.0], 'thickness': [1.5, 1.9]}), 'ring'),
    'K6': ('explorer-bangle', 'The Explorer Bangle', D(piece='kids_bangle', stone={'cut': 'ROUND', 'stone': 'DIAMOND', 'size': 2.5}, bangle={'inner': 46.0, 'gap': 20.0, 'profile': 'flat'}), 'bangle'),
    'K7': ('little-shield', 'The Little Shield', D(piece='disc_pendant', stone={'cut': 'ROUND', 'stone': 'DIAMOND', 'size': 2.5},
                                                 disc={'shape': 'shield', 'w': 11.0, 'h': 13.0, 't': 2.0, 'dome': 0.3, 'bail_inner': 2.4, 'wire': 1.0}), 'stud'),
    'K8': ('little-dome-studs', 'The Little Dome Studs', D(piece='dome_stud', stone={'cut': 'ROUND', 'stone': 'DIAMOND', 'size': 2.2}, dome={'d': 5.0, 't': 1.3, 'dome': 0.9}), 'stud'),
    'S5': ('gentlemans-signet', "The Gentleman's Signet", D(piece='signet', size='T', stone={'cut': 'ROUND', 'stone': 'DIAMOND', 'size': 3.5},
                                                          signet={'face': 'cushion', 'length': 14.0, 'width': 13.0, 'height': 2.4, 'hollow': False, 'flare': 1.0, 'engrave': '', 'stones': {'centre': 3.5, 'halo': 0}},
                                                          shank={'style': 'comfort', 'width': [3.5, 8.0], 'thickness': [2.0, 2.4]}), 'ring'),
    'S6': ('gentlemans-cuff', "The Gentleman's Cuff", D(piece='easy_cuff', stone={'cut': 'ROUND', 'stone': 'DIAMOND', 'size': 3.0},
                                                      cuff={'inner_w': 68.0, 'inner_h': 54.0, 'gap': 28.0, 'width': 10.0, 'thickness': 2.1, 'stones': 1}), 'bangle'),
    'S7': ('medallion', 'The Medallion', D(piece='disc_pendant', stone={'cut': 'ROUND', 'stone': 'DIAMOND', 'size': 3.5},
                                         disc={'d': 20.0, 't': 2.8, 'dome': 0.5, 'bail_inner': 3.2, 'wire': 1.3}), 'stud'),
    'S8': ('cufflinks', 'The Cufflinks', D(piece='cufflink', stone={'cut': 'ROUND', 'stone': 'DIAMOND', 'size': 3.0}, cufflink={'w': 15.0, 'h': 12.0, 'shape': 'cushion'}), 'stud'),
    'S9': ('family-pendant', 'The Family Pendant', D(piece='disc_pendant', stone={'cut': 'ROUND', 'stone': 'DIAMOND', 'size': 2.6},
                                                   disc={'d': 16.0, 't': 2.4, 'dome': 0.35, 'stones': 3, 'pitch': 3.6, 'bail_inner': 2.6, 'wire': 1.1}), 'stud'),
}
FINISHING = ('sampled spots under',)


def export(code, title, spec, facing, path):
    cast = copy.deepcopy(spec); cast['render'] = False
    bpy.ops.wm.read_homefile(use_empty=True)
    _, res, _, _ = ames_order.build_order(cast)
    if not res['pass']:
        return None, res['errors']
    cast_res = res
    app = copy.deepcopy(spec); app['render'] = True
    bpy.ops.wm.read_homefile(use_empty=True)
    b, res, _, _ = ames_order.build_order(app)
    other = [e for e in res['errors'] if not any(f in e for f in FINISHING)]
    if other:
        return None, other
    res = {**res, 'weight_chosen_g': cast_res['weight_chosen_g'], 'notes': cast_res.get('notes', [])}
    dg = bpy.context.evaluated_depsgraph_get()
    baked = bpy.data.meshes.new_from_object(b.metal.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    b.metal.modifiers.clear(); b.metal.data = baked
    baked.shade_smooth(); baked.set_sharp_from_angle(angle=math.radians(38))
    root = bpy.data.objects.new('AMES piece (authored in mm)', None)
    bpy.context.scene.collection.objects.link(root)
    extras = [o for o in getattr(b, 'extras', []) if o.name in bpy.data.objects]   # e.g. the heart's chain
    for o in extras:
        o.data.shade_smooth()
    keep = [b.metal] + [g for g in b.gems if g.name in bpy.data.objects] + extras
    for o in keep:
        mw = o.matrix_world.copy(); o.parent = root; o.matrix_world = mw
    b.metal.name = f'{title} metal'
    for o in extras:
        o.name = f'{title} chain'; o['ames_optical_mode'] = 'conductor'
        if b.metal.data.materials:
            o.data.materials.clear(); o.data.materials.append(b.metal.data.materials[0])
    for g in b.gems:
        if g.name not in bpy.data.objects:
            continue
        g['ames_optical_mode'] = 'closed-dielectric-visual'
        g['ames_gemstone_id'] = g.get('ames_gemstone_id', 'stone-diamond')
        if not g.name.endswith('accent') and not (spec.get('two_colours') and not g.name.startswith('Centre stone')):
            g.name = g.name.split('.')[0] + ' accent'           # every stone takes the stone choice
    root['ames_design'] = {'code': code, 'name': title, 'weight_g': res['weight_chosen_g'], 'stones': res['stones']}
    if facing == 'stud':                    # built table-up: stand it upright, the stone to the viewer (-Y)
        root.rotation_euler = (math.pi / 2, 0, 0)
    elif facing == 'bangle':                # the house bangle's axis (the wrist) runs across the view
        root.rotation_euler = (0, 0, math.pi / 2)
    elif facing == 'bangle_front':          # the front of a set bangle turned to the viewer, a little from the side
        root.rotation_euler = (math.radians(62), 0, math.radians(24))
    elif facing == 'hoop':                  # as a hoop sits on the ear: its full front to the viewer, turned a little out
        root.rotation_euler = (0, 0, math.radians(-58))
    root.scale = (.001, .001, .001)
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT')
    for o in [root] + keep:
        o.select_set(True)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_extras=True, export_apply=True, export_yup=True,
                              use_selection=True, export_normals=True)
    return res, None


def run(designs, report_name, only=()):
    repo = os.path.abspath(os.path.join(HERE, '../../..'))
    report_path = os.path.join(HERE, report_name)
    report = json.load(open(report_path)) if os.path.exists(report_path) else {}   # a partial run keeps the others' results
    for code, (slug, title, spec, facing) in designs.items():
        if only and code not in only:
            continue
        url = f'/atelier/designs/{code}/{code}-{slug}.glb'
        try:
            res, err = export(code, title, spec, facing, os.path.join(repo, 'public' + url))
        except Exception as e:
            import traceback; traceback.print_exc()
            res, err = None, [str(e).splitlines()[-1][:200]]
        if err:
            print('FAIL', code, err, flush=True); report[code] = {'errors': err}; continue
        report[code] = {'glb': url, 'weight_g': round(res['weight_chosen_g'], 2), 'stones': res['stones'], 'notes': res.get('notes', [])}
        print('wrote', code, url, res['stones'], 'stones', round(res['weight_chosen_g'], 2), 'g', flush=True)
    json.dump(report, open(report_path, 'w'), indent=1)


if __name__ == '__main__':
    run(DESIGNS, 'young_and_golden-report.json', [a for a in sys.argv[1:] if a in DESIGNS])
