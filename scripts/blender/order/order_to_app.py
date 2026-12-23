# SPDX-License-Identifier: GPL-3.0-or-later
"""The order templates as made-to-order designs in the app.

Each design is built in white gold with diamonds (the app recolours both live: ?metal= and ?gem=&gems=accent) and
exported to the app's GLB contract: metal and stones under a root 'AMES piece (authored in mm)' scaled 1/1000, stones
tagged closed-dielectric with a gemstone id, the centre stone's node named '... accent' so the stone choice reaches it.

The choices that change the piece's shape (cut, claws, pavé coverage, width, face) are built as variants, one GLB each,
listed in src/lib/design-variants.json; the app swaps the model as the client chooses. Every variant passes the same
casting checks as an order; one that fails is left out and the app keeps the default model for that choice.

  python3 scripts/blender/order/order_to_app.py <repo_root> [CODE ...]      (bpy module)
"""
import copy, itertools, json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import bpy  # noqa: E402
import ames_order  # noqa: E402
from part_normals import keep_part_normals  # noqa: E402

CUTS = {'Round': 'ROUND', 'Oval': 'OVAL', 'Cushion': 'CUSHION', 'Princess': 'PRINCESS', 'Emerald': 'EMERALD', 'Pear': 'PEAR', 'Marquise': 'MARQUISE'}
CUT_SIZE = {'ROUND': 6.5, 'OVAL': 8.0, 'CUSHION': 6.0, 'PRINCESS': 5.5, 'EMERALD': 7.0, 'PEAR': 8.0, 'MARQUISE': 10.0}   # ~1 ct each

OVAL = 0.75

def set_cut(spec, cut, scale=1.0):
    spec['stone']['cut'] = CUTS[cut]; spec['stone']['size'] = round(CUT_SIZE[CUTS[cut]] * scale, 2)
    spec['stone'].pop('width', None)
    if CUTS[cut] == 'OVAL':                # a true oval, 4:3 (1 ct is 8 x 6 mm); JewelCraft's own is nearly round
        spec['stone']['width'] = round(spec['stone']['size'] * OVAL, 2)

# code: (spec, slug, title, default choice, {option key: {choice: spec edit}})
DESIGNS = {
    'R1': ('solitaire', 'solitaire-ring', 'The Solitaire', {'cut': 'Round', 'prongs': 'Four', 'count': 'One stone'}, {
        # pear and marquise heads (and six claws on square cuts) come out of JewelCraft's presets with crowded claws
        'cut': {c: (lambda s, c=c: set_cut(s, c)) for c in ('Round', 'Oval', 'Cushion', 'Princess', 'Emerald')},
        'prongs': {'Four': lambda s: s['prongs'].update(count=4), 'Six': lambda s: s['prongs'].update(count=6 if s['stone']['cut'] in ('ROUND', 'OVAL') else 4)},
        'count': {'One stone': lambda s: None, 'With pavé shoulders': lambda s: (s.update(pave_shoulders=True, pave={'melee': 1.2, 'arc_deg': 190}), s['shank'].update(width=[2.6, 2.6], thickness=[1.7, 1.9]))},
    }),
    'R2': ('halo', 'halo-ring', 'The Halo', {'cut': 'Round', 'count': 'Halo only'}, {
        # the halo is a circle of melee: it frames round, cushion and princess centres; long cuts need a shaped halo
        'cut': {c: (lambda s, c=c: set_cut(s, c, 0.8)) for c in ('Round', 'Cushion', 'Princess')},
        'count': {'Halo only': lambda s: None, 'Halo and pavé shoulders': lambda s: (s.update(pave_shoulders=True, pave={'melee': 1.2, 'arc_deg': 200}), s['shank'].update(width=[2.6, 2.6], thickness=[1.7, 1.9]))},
    }),
    'R3': ('pave_band', 'pave-band', 'The Pavé Band', {'pave': '15, across the top', 'width': '3 mm'}, {
        # the number of stones: 1.3 mm melee across 120 degrees, 180 degrees, or all round (an eternity)
        'pave': {'15, across the top': lambda s: s['pave'].update(arc_deg=120), '23, half way round': lambda s: s['pave'].update(arc_deg=180),
                 '43, all the way round': lambda s: (s['pave'].update(arc_deg=360), s['shank'].update(thickness=[1.9, 1.9]))},
        'width': {w: (lambda s, v=float(w.split()[0]): s['shank'].update(width=[v, v])) for w in ('2.5 mm', '3 mm', '4 mm')},
    }),
    'R4': ('band', 'wedding-band', 'The Wedding Band', {'width': '4 mm', 'count': 'None'}, {
        'width': {w: (lambda s, v=float(w.split()[0]): s['shank'].update(width=[v, v])) for w in ('3 mm', '4 mm', '5 mm', '6 mm')},
        'count': {'None': lambda s: None, 'Five': lambda s: s.update(row={'melee': 1.5, 'arc_deg': 40}),
                  'Nine': lambda s: s.update(row={'melee': 1.5, 'arc_deg': 78})},
    }),
    'R5': ('signet', 'signet-ring', 'The Signet', {'face': 'Oval', 'count': 'Centre and halo'}, {
        'face': {'Oval': lambda s: s['signet'].update(face='oval', length=14.0, width=12.0),
                 'Round': lambda s: s['signet'].update(face='round', length=12.5, width=12.5),
                 'Cushion': lambda s: s['signet'].update(face='cushion', length=12.5, width=12.5)},
        'count': {'Centre and halo': lambda s: None, 'Centre stone only': lambda s: s['signet']['stones'].update(halo=0)},
    }),
    'R6': ('bezel', 'bezel-ring', 'The Bezel', {'count': 'One stone'}, {
        # Rohrbach's bezel: a wall of metal all round a round centre stone, reaching below the culet
        'count': {'One stone': lambda s: None, 'With pavé shoulders': lambda s: (s.update(pave_shoulders=True, pave={'melee': 1.2, 'arc_deg': 190}), s['shank'].update(width=[2.6, 2.6], thickness=[1.7, 1.9]))},
    }),
    'R7': ('three_stone', 'trilogy-ring', 'The Trilogy', {'cut': 'Round', 'count': 'Three stones'}, {
        # Rohrbach's row of settings: three heads across the band, each landing on it where it sits
        'cut': {c: (lambda s, c=c: set_cut(s, c, 0.85)) for c in ('Round', 'Oval', 'Cushion')},
        'count': {'Three stones': lambda s: None, 'With pavé shoulders': lambda s: (s.update(pave_shoulders=True, pave={'melee': 1.2, 'arc_deg': 210}), s['shank'].update(width=[2.6, 2.6], thickness=[1.7, 1.9]))},
    }),
    'R8': ('toi_et_moi', 'toi-et-moi-ring', 'The Toi et Moi', {'pair': 'Round and round', 'count': 'Two stones'}, {
        'pair': {'Round and round': lambda s: s.update(toi_et_moi={'second': {'cut': 'ROUND', 'size': s['stone']['size']}}),
                 'Oval and oval': lambda s: (set_cut(s, 'Oval', 0.8), s.update(toi_et_moi={'second': {'cut': 'OVAL', 'size': s['stone']['size'], 'width': s['stone']['width']}})),
                 'Round and oval': lambda s: s.update(toi_et_moi={'second': {'cut': 'OVAL', 'size': round(CUT_SIZE['OVAL'] * 0.8, 2), 'width': round(CUT_SIZE['OVAL'] * 0.8 * OVAL, 2)}})},
        'count': {'Two stones': lambda s: None, 'With pavé shoulders': lambda s: (s.update(pave_shoulders=True, pave={'melee': 1.2, 'arc_deg': 210}), s['shank'].update(width=[2.6, 2.6], thickness=[1.7, 1.9]))},
    }),
    'R9': ('hidden_halo', 'hidden-halo-ring', 'The Hidden Halo', {'count': 'Hidden halo'}, {
        'count': {'Hidden halo': lambda s: None, 'With pavé shoulders': lambda s: (s.update(pave_shoulders=True, pave={'melee': 1.2, 'arc_deg': 190}), s['shank'].update(width=[2.6, 2.6], thickness=[1.7, 1.9]))},
    }),
    'R10': ('split_solitaire', 'split-band-ring', 'The Split Band', {'cut': 'Round'}, {
        # an oval's long claws land too near the opening between the arms: round and cushion only
        'cut': {c: (lambda s, c=c: set_cut(s, c)) for c in ('Round', 'Cushion')},
    }),
    'E3': ('stud', 'solitaire-stud', 'The Solitaire Stud', {}, {}),
}

def app_spec(code, spec_name):
    spec = json.load(open(os.path.join(HERE, 'specs', spec_name + '.json')))
    spec['metal'] = 'White Gold 18K Pd'
    spec['render'] = True                   # render geometry: claws shown set over the stone (the casting file keeps them straight)
    if 'stone' in spec:
        spec['stone']['stone'] = 'DIAMOND'
    if code in ('R1', 'R2', 'R6'):
        spec['cathedral'] = True              # cathedral shoulders (RhinoArtisan's Advanced Cathedral)
    if code == 'R7':
        spec['stone']['size'] = round(CUT_SIZE['ROUND'] * 0.85, 2)
    if code == 'R8':
        spec['stone']['size'] = round(CUT_SIZE['ROUND'] * 0.8, 2)
    if code == 'R3':
        spec['pave']['melee'] = 1.3
        spec['shank'].update(thickness=[1.85, 2.0])
    if code == 'R5':                        # the diamond signet: a centre stone in a halo of melee, set in a solid face
        spec['signet'].update(stones={'centre': 6.0, 'halo': 1.4}, hollow=False, flare=1.0, height=2.2)
        spec['signet'].pop('engrave', None)
        spec['shank'].update(width=[3.0, 7.0], thickness=[1.8, 2.4])
    return spec

FINISHING = ('sampled spots under',)       # thin spots that only the render geometry's finishing cuts make

def export(code, title, spec, path):
    # 1. the casting version (straight claws, no bright-cut): it must pass every check, as an order would
    cast = copy.deepcopy(spec); cast['render'] = False
    bpy.ops.wm.read_homefile(use_empty=True)
    _, res, _, _ = ames_order.build_order(cast)
    if not res['pass']:
        return None, res['errors']
    cast_res = res
    # 2. the render version for the app (claws set over the stone, bright-cut pavé, as RhinoArtisan's render mode):
    #    the same piece, finished; only the thin spots its finishing cuts leave are allowed
    bpy.ops.wm.read_homefile(use_empty=True)
    b, res, _, _ = ames_order.build_order(spec)
    other = [e for e in res['errors'] if not any(f in e for f in FINISHING)]
    if other:
        return None, other
    res = {**res, 'weight_chosen_g': cast_res['weight_chosen_g']}
    # bake the metal's Boolean stack into one mesh first: its operands are separate objects, and scaling the piece
    # to metres afterwards would pull them out of place
    dg = bpy.context.evaluated_depsgraph_get()
    baked = bpy.data.meshes.new_from_object(b.metal.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    b.metal.modifiers.clear(); b.metal.data = baked
    # polished metal reads smooth: soft normals across curved surfaces, crisp edges where the design has them
    if code in ('R1', 'R2', 'R6'):          # raised shoulders: their joints with the band are filed smooth
        keep_part_normals(b, baked)
    else:
        baked.shade_smooth(); baked.set_sharp_from_angle(angle=math.radians(38))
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
    root['ames_design'] = {'code': code, 'name': title, 'weight_g': res['weight_chosen_g'], 'stones': res['stones']}
    if code == 'E3':                        # the stud is built table-up: stand it upright, table to the viewer (-Y)
        root.rotation_euler = (math.pi / 2, 0, 0)
    root.scale = (.001, .001, .001)
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT')
    for o in [root] + keep:
        o.select_set(True)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_extras=True, export_apply=True, export_yup=True,
                              use_selection=True, export_normals=True)
    return res, None

repo = sys.argv[1] if len(sys.argv) > 1 and os.path.isdir(sys.argv[1]) else os.path.abspath(os.path.join(HERE, '../../..'))
only = [a for a in sys.argv[2:] if a in DESIGNS]
manifest_path = os.path.join(repo, 'src/lib/design-variants.json')
manifest = json.load(open(manifest_path)) if os.path.exists(manifest_path) else {}
for code, (spec_name, slug, title, default, axes) in DESIGNS.items():
    if only and code not in only:
        continue
    base = f'/atelier/designs/{code}/{code}-{slug}.glb'
    keys = list(axes)
    entry = {'keys': keys, 'files': {}}
    combos = list(itertools.product(*[list(axes[k]) for k in keys])) if keys else [()]
    for combo in combos:
        spec = app_spec(code, spec_name)
        for k, c in zip(keys, combo):
            axes[k][c](spec)
        is_default = all(default.get(k) == c for k, c in zip(keys, combo))
        url = base if is_default else f'/atelier/designs/{code}/{code}-{slug}-' + '-'.join(c.lower().replace(' ', '').replace('é', 'e').replace('.', '').replace(',', '-') for c in combo) + '.glb'
        paved = code == 'R3' or (code == 'R6' and spec.get('pave_shoulders')) or spec.get('pave_shoulders') or (code == 'R4' and spec.get('row'))
        tries = [None, [1.7, 1.9], [1.75, 1.95], [1.9, 2.05]] if paved else [None, [1.55, 1.85], [1.6, 1.9]]   # nearby thicknesses
        for t in tries:
            attempt = copy.deepcopy(spec)
            if t:
                attempt['shank']['thickness'] = t
            try:
                res, err = export(code, title, attempt, os.path.join(repo, 'public' + url))
            except Exception as e:                      # JewelCraft can fail on an exact geometry: try the next
                res, err = None, [str(e).splitlines()[-1][:120]]
            if not err:
                break
        label = '|'.join(combo) or 'default'
        if err:
            print('skip', code, label, err, flush=True); continue
        if keys:
            entry['files'][label] = url
        print('wrote', code, label, url, res['stones'], 'stones', round(res['weight_chosen_g'], 2), 'g', flush=True)
    if keys:
        manifest[code] = entry
latest = json.load(open(manifest_path)) if os.path.exists(manifest_path) else {}   # another build may have written meanwhile
latest.update({c: manifest[c] for c in DESIGNS if c in manifest and (not only or c in only)})
json.dump(latest, open(manifest_path, 'w'), indent=1, ensure_ascii=False)
print('manifest', manifest_path, flush=True)
