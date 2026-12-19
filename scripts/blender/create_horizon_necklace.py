# SPDX-License-Identifier: GPL-3.0-or-later
"""The Horizon Necklace (N3, 19 Dec 2026): emerald cuts lying sideways along the collarbone, largest at the centre, each
in its own wall (the order kit's `station`, put through the casting checks size by size), joined by small oval links and
carried round the back on a solid oval-link chain. One of the links is the clasp. Every link is its own node (ames_link,
its place from the clasp), so the studio unclasps it and lays it flat as it does the house's other necklaces.

  python3 scripts/blender/create_horizon_necklace.py <out.glb>      (bpy module, JewelCraft)
"""
import json, math, sys
from pathlib import Path
import bpy
from mathutils import Matrix, Quaternion, Vector

HERE, OUT, TAU = Path(__file__).resolve().parent, sys.argv[-1], math.tau
sys.path.insert(0, str(HERE / 'order'))
import ames_order  # noqa: E402
from ames_order import moderns, geom  # noqa: E402,F401

LENGTH, DENSITY = 440.0, 15.53                                   # mm; 18 ct yellow gold, g/cm3
STONES = [8.8, 8.0, 7.0, 6.0, 5.0, 4.2]                          # the centre stone's length, then outward on each side
LINK, SMALL = (9.0, 6.0, 1.5), (5.6, 3.7, .95)                   # a link's length, width and wire
bpy.ops.wm.read_homefile(use_empty=True)

kept = {}
for mm in STONES:
    spec = {'metal': 'White Gold 18K Pd', 'piece': 'station', 'stone': {'cut': 'EMERALD', 'stone': 'DIAMOND', 'size': mm}}
    _, res, _, _ = ames_order.build_order({**spec, 'render': False})
    assert res['pass'], (mm, res['errors'])
    weight = res['weight_chosen_g'] * DENSITY / 15.66
    b, _, _, _ = ames_order.build_order({**spec, 'render': True})
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(b.metal.evaluated_get(dg), depsgraph=dg); me.transform(b.metal.matrix_world)
    me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(38)); me.use_fake_user = True; me.name = f'Station {mm}'
    g = b.gems[0]; gem = g.data.copy(); gem.use_fake_user = True; gem.name = f'Emerald cut {mm}'
    kept[mm] = dict(metal=me, gem=gem, M=g.matrix_world.copy(), reach=b.reach, weight=weight, tag=dict(g['gem']))
    print('station', mm, 'mm passes the casting checks,', round(weight, 2), 'g', flush=True)
metal = kept[STONES[0]]['metal'].materials[0]
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
for c in list(bpy.data.collections): bpy.data.collections.remove(c)
scene = bpy.context.scene.collection
bpy.context.scene.unit_settings.scale_length = 1.0

data = json.load(open(HERE / 'templates' / 'necklace-path.json'))['links']
pts = [Vector(l['t']) for l in data]; qs = [Quaternion((l['r'][3], *l['r'][:3])) for l in data]
seg = [(pts[(i + 1) % len(pts)] - pts[i]).length for i in range(len(pts))]
C = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0))); QC = C.to_quaternion()


def link_mesh(L, W, w, around=72, sides=20):
    r, half = (W - w) / 2, (L - W) / 2; loop, verts, faces = [], [], []
    for k in range(around):
        s = k / around * (4 * half + TAU * r)
        if s < 2 * half: loop.append((Vector((half - s, r, 0)), Vector((0, 1, 0))))
        elif s < 2 * half + math.pi * r:
            a = math.pi / 2 + (s - 2 * half) / r; loop.append((Vector((-half + r * math.cos(a), r * math.sin(a), 0)), Vector((math.cos(a), math.sin(a), 0))))
        elif s < 4 * half + math.pi * r: loop.append((Vector((-half + s - 2 * half - math.pi * r, -r, 0)), Vector((0, -1, 0))))
        else:
            a = -math.pi / 2 + (s - 4 * half - math.pi * r) / r; loop.append((Vector((half + r * math.cos(a), r * math.sin(a), 0)), Vector((math.cos(a), math.sin(a), 0))))
    for p, out in loop:
        verts += [p + (out * math.cos(TAU * j / sides) + Vector((0, 0, math.sin(TAU * j / sides)))) * (w / 2) for j in range(sides)]
    for k in range(around):
        k2 = (k + 1) % around; faces += [(k * sides + j, k2 * sides + j, k2 * sides + (j + 1) % sides, k * sides + (j + 1) % sides) for j in range(sides)]
    me = bpy.data.meshes.new(f'Oval link {L:.1f}'); me.from_pydata(verts, [], faces); me.shade_smooth(); me.materials.append(metal)
    return me, (4 * half + TAU * r) * math.pi * (w / 2) ** 2 * DENSITY / 1000


chain, small = link_mesh(*LINK), link_mesh(*SMALL)
front = []
for mm in STONES[:0:-1] + STONES: front += [('small', None), ('stone', mm)]
front.append(('small', None))
pitch = lambda kind, mm: LINK[0] - 2 * LINK[2] if kind == 'chain' else SMALL[0] - 2 * SMALL[2] if kind == 'small' else 2 * kept[mm]['reach']
half = round((LENGTH - sum(pitch(*f) for f in front)) / pitch('chain', None) / 2)
order = [('chain', None)] * (half + 1) + front + [('chain', None)] * half        # link 0 sits at the nape
total = sum(pitch(*k) for k in order); scale = total / sum(seg)


def place(s):
    t, i = (s / scale) % sum(seg), 0
    while t > seg[i]: t -= seg[i]; i = (i + 1) % len(seg)
    f, j = t / seg[i], (i + 1) % len(pts); q = qs[i].slerp(qs[j] if qs[i].dot(qs[j]) >= 0 else -qs[j], f)
    return pts[i].lerp(pts[j], f) * scale, q


root = bpy.data.objects.new('AMES piece (authored in mm)', None); scene.objects.link(root); root.scale = (.001,) * 3
grams, x, s, stones = 0.0, -total / 2, -pitch(*order[0]) / 2, 0
for i, (kind, mm) in enumerate(order):
    p = pitch(kind, mm); pos, q = place(s + p / 2); s += p
    e = bpy.data.objects.new(f'Necklace link {i}', None); scene.objects.link(e); e.parent = root
    e.location = C @ pos; e.rotation_mode = 'QUATERNION'; e.rotation_quaternion = QC @ q @ QC.inverted()
    e['ames_link'] = i; e['ames_flat_x'] = round(x + p / 2, 3); x += p
    me = chain[0] if kind == 'chain' else small[0] if kind == 'small' else kept[mm]['metal']
    o = bpy.data.objects.new(f'{kind} metal {i}', me); scene.objects.link(o); o.parent = e; o['ames_optical_mode'] = 'conductor'
    if kind == 'stone':
        k = kept[mm]; stones += 1; grams += k['weight']
        g = bpy.data.objects.new('Centre stone accent' if mm == STONES[0] else f'Side stone {stones}', k['gem']); scene.objects.link(g); g.parent = e; g.matrix_local = k['M']
        g['gem'] = k['tag']; g['ames_optical_mode'] = 'closed-dielectric-visual'; g['ames_gemstone_id'] = 'stone-diamond'
        o.location.z = g.location.z = 0
    else:
        grams += (chain if kind == 'chain' else small)[1]
        o.rotation_euler = (math.pi / 2 if kind == 'small' else (math.pi / 4 if i % 2 else -math.pi / 4), 0, 0)
        if kind == 'small': o.location.z = -.7                  # the stations' rings sit a little behind the stones
    if i == 0:
        L, W, w = LINK; me = bpy.data.meshes.new('Hinge'); r = (W - w) / 2; R = hl = w * .5 + .3
        me.from_pydata([Vector((dx, r + R * math.cos(TAU * j / 24), R * math.sin(TAU * j / 24))) for dx in (-hl, hl) for j in range(24)], [],
                       [(j, (j + 1) % 24, 24 + (j + 1) % 24, 24 + j) for j in range(24)] + [tuple(range(24))[::-1], tuple(range(24, 48))])
        me.materials.append(metal); me.shade_smooth(); me.set_sharp_from_angle(angle=.7)
        h = bpy.data.objects.new('Hinged link clasp', me); scene.objects.link(h); h.parent = o; h['ames_optical_mode'] = 'conductor'
root['ames_bracelet'] = {'kind': 'necklace', 'lay': 'hang', 'links': len(order), 'pitch': round(total / len(order), 3), 'length_mm': round(total, 1),
                         'width_mm': 8.0, 'drop_mm': 4.0, 'clasp': 'hinged link', 'stones': stones, 'stone': 'Diamond'}
root['ames_design'] = {'code': 'N3', 'name': 'The Horizon Necklace', 'weight_g': round(grams, 2), 'stones': stones}
bpy.context.view_layer.update()
Path(OUT).parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_extras=True, export_yup=True, export_normals=True)
print('wrote', OUT, len(order), 'links', stones, 'stones', round(total, 1), 'mm', round(grams, 1), 'g')
