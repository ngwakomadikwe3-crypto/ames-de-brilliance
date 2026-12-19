# SPDX-License-Identifier: GPL-3.0-or-later
"""The Bold Chain (N3, 19 Dec 2026): a solid chain of long oval links, fullest at the front and easing to the clasp,
which is one of the links itself, hinged. Every link is its own node (ames_link, its place from the clasp), so the
studio unclasps it, lays it flat and tries it on as it does the house's other necklaces.

Neighbouring links lean either way by 45 degrees, as they do when a chain lies on the collarbone, and each pair
touches inside metal to inside metal: the distance between two links is half of one's opening plus half of the other's.

  python3 scripts/blender/create_bold_chain.py <out.glb>      (bpy module)
"""
import json, math, sys
from pathlib import Path
import bpy
from mathutils import Matrix, Quaternion, Vector

HERE, OUT, TAU = Path(__file__).resolve().parent, sys.argv[-1], math.tau
LENGTH = 450.0                                                   # 45 cm, worn at the collarbone
FRONT, BACK = (19.0, 12.0, 3.0), (9.4, 6.4, 1.6)                # a link's length, width and wire, in mm
DENSITY = 15.53                                                  # 18 ct yellow gold, g/cm3
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene.collection
metal = bpy.data.materials.new('White gold | polished'); metal.use_nodes = True
bsdf = metal.node_tree.nodes['Principled BSDF']
for k, v in {'Base Color': (.86, .85, .82, 1), 'Metallic': 1, 'Roughness': .06}.items():
    bsdf.inputs[k].default_value = v

data = json.load(open(HERE / 'templates' / 'necklace-path.json'))['links']
pts = [Vector(l['t']) for l in data]; qs = [Quaternion((l['r'][3], *l['r'][:3])) for l in data]
seg = [(pts[(i + 1) % len(pts)] - pts[i]).length for i in range(len(pts))]
C = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0))); QC = C.to_quaternion()      # glTF axes to Blender's


def size(i, n):
    f = round((0.5 - 0.5 * math.cos(TAU * i / n)) ** 2.0 * 10) / 10          # ten steps: links of a size share a mesh
    return tuple(b + (a - b) * f for a, b in zip(FRONT, BACK))


n = 30                                                           # an even count, so the leaning links alternate all round
while sum(size(i, n)[0] - 2 * size(i, n)[2] for i in range(n)) < LENGTH:
    n += 2
pitches = [size(i, n)[0] - 2 * size(i, n)[2] for i in range(n)]; total = sum(pitches); scale = total / sum(seg)


def place(s):
    t, i = (s / scale) % sum(seg), 0
    while t > seg[i]:
        t -= seg[i]; i = (i + 1) % len(seg)
    f, j = t / seg[i], (i + 1) % len(pts)
    q = qs[i].slerp(qs[j] if qs[i].dot(qs[j]) >= 0 else -qs[j], f)
    return pts[i].lerp(pts[j], f) * scale, q


def link_mesh(L, W, w, around=72, sides=24):
    """A long oval link (a stadium drawn with soft shoulders) of round wire, lying in the link's x-y plane."""
    r, half = (W - w) / 2, (L - W) / 2; verts, faces = [], []
    loop = []
    for k in range(around):                                      # evenly along the two straights and the two ends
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
        k2 = (k + 1) % around
        faces += [(k * sides + j, k2 * sides + j, k2 * sides + (j + 1) % sides, k * sides + (j + 1) % sides) for j in range(sides)]
    me = bpy.data.meshes.new(f'Oval link {L:.1f}'); me.from_pydata(verts, [], faces); me.validate(); me.shade_smooth(); me.materials.append(metal)
    return me, (4 * half + TAU * r) * math.pi * (w / 2) ** 2


root = bpy.data.objects.new('AMES piece (authored in mm)', None); scene.objects.link(root); root.scale = (.001,) * 3
meshes, volume, x, s = {}, 0.0, -total / 2, 0.0
for i in range(n):
    L, W, w = size(i, n); key = round(L, 2)
    if key not in meshes: meshes[key] = link_mesh(L, W, w)
    volume += meshes[key][1]; p = pitches[i]
    pos, q = place(s + p / 2); s += p
    e = bpy.data.objects.new(f'Necklace link {i}', None); scene.objects.link(e); e.parent = root
    e.location = C @ pos; e.rotation_mode = 'QUATERNION'; e.rotation_quaternion = QC @ q @ QC.inverted()
    e['ames_link'] = i; e['ames_flat_x'] = round(x + p / 2, 3); x += p
    o = bpy.data.objects.new(f'Bold link {i}', meshes[key][0]); scene.objects.link(o); o.parent = e; o['ames_optical_mode'] = 'conductor'
    o.rotation_euler = (math.pi / 4 if i % 2 else -math.pi / 4, 0, 0)
    if i == 0:                                                   # the clasp: this link opens on a small hinge
        me = bpy.data.meshes.new('Hinge'); r = (W - w) / 2; R, hl = w * .5 + .35, w * .5 + .35
        v = [Vector((dx, r + R * math.cos(TAU * j / 24), R * math.sin(TAU * j / 24))) for dx in (-hl, hl) for j in range(24)]
        me.from_pydata(v, [], [(j, (j + 1) % 24, 24 + (j + 1) % 24, 24 + j) for j in range(24)] + [tuple(range(24))[::-1], tuple(range(24, 48))])
        me.materials.append(metal); me.shade_smooth(); me.set_sharp_from_angle(angle=.7)
        h = bpy.data.objects.new('Hinged link clasp', me); scene.objects.link(h); h.parent = o; h['ames_optical_mode'] = 'conductor'
grams = volume * DENSITY / 1000
root['ames_bracelet'] = {'kind': 'necklace', 'lay': 'hang', 'links': n, 'pitch': round(total / n, 3), 'length_mm': round(total, 1),
                         'width_mm': FRONT[1], 'drop_mm': FRONT[1] / 2, 'clasp': 'hinged link', 'stones': 0}
root['ames_design'] = {'code': 'N3', 'name': 'The Bold Chain', 'weight_g': round(grams, 2), 'stones': 0}
bpy.context.view_layer.update()
Path(OUT).parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_extras=True, export_yup=True, export_normals=True)
print('wrote', OUT, n, 'links', round(total, 1), 'mm', round(grams, 1), 'g')
