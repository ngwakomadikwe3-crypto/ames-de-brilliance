# SPDX-License-Identifier: GPL-3.0-or-later
"""More of the house's necklaces and bracelets (the owner, 19 Dec 2026: "increase the number of watches, bracelets,
necklaces and accessories"), each a line of stones: every stone's setting is built by the order kit and passes the
casting checks size by size (ames_order/lines.py link_stone, cluster_drop). Every link is its own node (ames_link, its
place from the clasp), so the studio unclasps the piece and lays it flat.

  N4 The Golden Rivière     round stones in close collars, graduated all the way round the front
  N5 The Lariat             a fine oval chain, an oval stone at the throat and a long drop ending in an emerald cut
  N6 The Cluster Pendant    seven stones of mixed cuts gathered together on a fine chain
  N7 The Stations           nine round stones spaced along a fine chain
  B4 The Collar Line        round stones in close collars all round the wrist
  B7 The Oval Stations      five ovals lying along a bold oval-link chain

  python3 scripts/blender/create_house_lines.py <CODE> <out.glb>      (bpy module, JewelCraft)
"""
import json, math, sys
from pathlib import Path
import bpy
from mathutils import Matrix, Quaternion, Vector

HERE, TAU = Path(__file__).resolve().parent, math.tau
CODE, OUT = sys.argv[-2], sys.argv[-1]
sys.path.insert(0, str(HERE / 'order'))
import ames_order  # noqa: E402

DENSITY = 15.53
FINE, BOLD, TINY = (5.4, 3.4, .85), (11.0, 7.4, 1.9), (4.6, 3.0, .85)      # an oval link's length, width and wire (mm)
S = lambda cut, mm, join='ring': ('stone', cut, mm, join)
mirror = lambda centre, side: side[::-1] + [centre] + side
grad = lambda a, b, n, p=1.0: [round(a + (b - a) * (k / (n - 1)) ** p, 1) for k in range(n)]
PIECES = {
    'N4': dict(name='The Golden Rivière', kind='necklace', length=430, chain=FINE, front=mirror(S('ROUND', 7.2, 'knuckle'), [S('ROUND', mm, 'knuckle') for mm in grad(6.8, 3.0, 15, .9)]), ends=True),
    'N5': dict(name='The Lariat', kind='necklace', length=430, chain=FINE, front=mirror(S('OVAL', 8.0), [('link', TINY)]), drop='lariat'),
    'N6': dict(name='The Cluster Pendant', kind='necklace', length=440, chain=FINE, front=[], drop='cluster'),
    'N7': dict(name='The Stations', kind='necklace', length=450, chain=FINE, front=mirror(S('ROUND', 5.5), sum(([*[('link', FINE)] * 5, S('ROUND', mm)] for mm in (5.0, 4.5, 4.0, 3.6)), []))),
    'B4': dict(name='The Collar Line', kind='bracelet', length=178, chain=TINY, front=mirror(S('ROUND', 5.0, 'knuckle'), [S('ROUND', 5.0, 'knuckle')] * 12), ends=True),
    'B7': dict(name='The Oval Stations', kind='bracelet', length=182, chain=BOLD, front=mirror(S('OVAL', 9.0), [('link', BOLD), S('OVAL', 8.0), ('link', BOLD), S('OVAL', 7.0)])),
}
P = PIECES[CODE]
bpy.ops.wm.read_homefile(use_empty=True)

# ---- the settings, through the casting checks ------------------------------------------------------------------------
kept = {}
def setting(piece, cut, mm, join='ring'):
    key = (piece, cut, mm, join)
    if key in kept: return kept[key]
    spec = {'metal': 'White Gold 18K Pd', 'piece': piece, 'stone': {'cut': cut, 'stone': 'DIAMOND', 'size': mm}, 'join': join}
    for dm in (0, .1, -.1, .2):                                     # the lug's height, then a tenth of a millimetre on the
        for z in (-.95, -.9, -1.0, -.85, -1.05, -.8, -1.1):          # stone: the first that casts with no thin seam
            spec['stone']['size'] = round(mm + dm, 2); spec['lug_z'] = z; _, res, _, _ = ames_order.build_order({**spec, 'render': False})
            if res['pass']: break
        if res['pass']: break
    assert res['pass'], (key, res['errors'])
    weight = res['weight_chosen_g'] * DENSITY / 15.66
    b, _, _, _ = ames_order.build_order({**spec, 'render': True})
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(b.metal.evaluated_get(dg), depsgraph=dg); me.transform(b.metal.matrix_world)
    me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(38)); me.use_fake_user = True; me.name = f'Setting {cut} {mm}'
    gems = []
    for g in b.gems:
        gm = g.data.copy(); gm.use_fake_user = True; gems.append((g.name, gm, g.matrix_world.copy(), dict(g['gem'])))
    kept[key] = dict(metal=me, gems=gems, reach=getattr(b, 'reach', 0), hang=getattr(b, 'hang', 0), weight=weight)
    print('setting', cut, mm, join, 'passes the casting checks,', round(weight, 2), 'g', flush=True)
    return kept[key]


for f in P['front']:
    if f[0] == 'stone': setting('link_stone', *f[1:])
if P.get('drop') == 'lariat': tail = [setting('link_stone', 'ROUND', 3.4), setting('link_stone', 'ROUND', 4.2), setting('link_stone', 'EMERALD', 9.0)]
if P.get('drop') == 'cluster': tail = [setting('cluster_drop', 'OVAL', 9.0)]
metal = next(iter(kept.values()))['metal'].materials[0]
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
for c in list(bpy.data.collections): bpy.data.collections.remove(c)
scene = bpy.context.scene.collection
bpy.context.scene.unit_settings.scale_length = 1.0

# ---- the path, in the piece's glTF axes ------------------------------------------------------------------------------
data = json.load(open(HERE / 'templates' / f"{P['kind']}-path.json"))['links']
pts = [Vector(l['t']) for l in data]; qs = [Quaternion((l['r'][3], *l['r'][:3])) for l in data]
seg = [(pts[(i + 1) % len(pts)] - pts[i]).length for i in range(len(pts))]
C = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0))); QC = C.to_quaternion()


def link_mesh(L, W, w, around=64, sides=18):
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


links = {}
def link_of(size):
    if size not in links: links[size] = link_mesh(*size)
    return links[size]
pitch = lambda f: f[1][0] - 2 * f[1][2] if f[0] == 'link' else 2 * setting('link_stone', *f[1:])['reach']
chain = ('link', P['chain']); front = list(P['front'])
half = max(1 if P.get('ends') else 0, round((P['length'] - sum(pitch(f) for f in front)) / pitch(chain) / 2 - .5)); half += (half + (len(front) == 0)) % 2 if not front else 0
order = [chain] * (half + 1) + (front or [chain]) + [chain] * half          # link 0, the clasp, sits at the back
total = sum(pitch(f) for f in order); scale = total / sum(seg); centre = half + 1 + len(front or [1]) // 2


def place(s):
    t, i = (s / scale) % sum(seg), 0
    while t > seg[i]: t -= seg[i]; i = (i + 1) % len(seg)
    f, j = t / seg[i], (i + 1) % len(pts); q = qs[i].slerp(qs[j] if qs[i].dot(qs[j]) >= 0 else -qs[j], f)
    return pts[i].lerp(pts[j], f) * scale, q


root = bpy.data.objects.new('AMES piece (authored in mm)', None); scene.objects.link(root); root.scale = (.001,) * 3
grams, x, s, stones = 0.0, -total / 2, -pitch(order[0]) / 2, 0
# the bracelet path starts at the front (its clasp end is chosen here): turn it so link 0 is at the back
if P['kind'] == 'bracelet': s += total / 2 - 0
def add(name, me, parent, M=None, gem=None):
    o = bpy.data.objects.new(name, me); scene.objects.link(o); o.parent = parent
    if M is not None: o.matrix_local = M
    if gem is None: o['ames_optical_mode'] = 'conductor'
    else: o['gem'] = gem; o['ames_optical_mode'] = 'closed-dielectric-visual'; o['ames_gemstone_id'] = 'stone-diamond'
    return o
def put(k, name, parent, M, main):
    """One setting and its stones under `parent`, placed by M. main: its centre stone takes the centre colour."""
    global stones, grams
    add(f'{name} setting', k['metal'], parent, M); grams += k['weight']
    for gname, gm, Mg, tag in k['gems']:
        stones += 1; add('Centre stone accent' if main and gname.startswith('Centre') else f'Side stone {stones}', gm, parent, M @ Mg, gem=tag)


for i, f in enumerate(order):
    p = pitch(f); pos, q = place(s + p / 2); s += p
    e = bpy.data.objects.new(f"{P['kind'].title()} link {i}", None); scene.objects.link(e); e.parent = root
    e.location = C @ pos; e.rotation_mode = 'QUATERNION'; e.rotation_quaternion = QC @ q @ QC.inverted()
    e['ames_link'] = i; e['ames_flat_x'] = round(x + p / 2, 3); x += p
    if f[0] == 'stone':
        put(setting('link_stone', *f[1:]), f'Stone {i}', e, Matrix.Identity(4), i == centre and P.get('drop') != 'lariat')
    else:
        me, g = link_of(f[1]); grams += g; beside = [order[j][0] == 'stone' for j in (i - 1, (i + 1) % len(order))]
        turn = math.pi / 2 if any(beside) and f[1] != BOLD else math.pi / 4 * (1 if i % 2 else -1)
        o = add(f'Oval link {i}', me, e, Matrix.Translation((0, 0, -.95 if any(beside) else 0)) @ Matrix.Rotation(turn, 4, 'X'))
        if i == 0:
            L, W, w = f[1]; me = bpy.data.meshes.new('Hinge'); r = (W - w) / 2; R = hl = w * .5 + .28
            me.from_pydata([Vector((dx, r + R * math.cos(TAU * j / 24), R * math.sin(TAU * j / 24))) for dx in (-hl, hl) for j in range(24)], [],
                           [(j, (j + 1) % 24, 24 + (j + 1) % 24, 24 + j) for j in range(24)] + [tuple(range(24))[::-1], tuple(range(24, 48))])
            me.materials.append(metal); me.shade_smooth(); me.set_sharp_from_angle(angle=.7); add('Hinged link clasp', me, o)
    if i == centre and P.get('drop'):
        Q = e.rotation_quaternion; down = Q.inverted() @ Vector((0, 0, -1)); down = (down - Vector((1, 0, 0)) * down.x).normalized()
        toward = Q.inverted() @ Vector((0, -1, 0)); z = (toward - down * toward.dot(down)).normalized()      # tables to the viewer
        if P['drop'] == 'lariat':                                # links and stones hanging straight from the centre stone's edge
            at = down * 3.9 + Vector((0, 0, -.95)); d = 0.0
            run = [('link', TINY)] * 7 + [tail[0]] + [('link', TINY)] * 3 + [tail[1]] + [('link', TINY)] * 2 + [tail[2]]
            for n, k in enumerate(run):
                r = k['reach'] if isinstance(k, dict) else (k[1][0] - 2 * k[1][2]) / 2
                d += r; X = -down; M = Matrix.Translation(at + down * d) @ Matrix((X, z.cross(X), z)).transposed().to_4x4(); d += r
                if isinstance(k, dict): put(k, f'Drop {n}', e, M, k is tail[2])
                else:
                    me, g = link_of(k[1]); grams += g; add(f'Drop link {n}', me, e, M @ Matrix.Translation((0, 0, -.95)) @ Matrix.Rotation(math.pi / 2 if n % 2 == 0 else 0, 4, 'X'))
            me = bpy.data.meshes.new('Drop eye'); g = link_of((4.2, 3.4, .9))[0]; add('Drop eye', g, e, Matrix.Translation(down * 3.4 + Vector((0, 0, -.95))) @ Matrix((-down, z.cross(-down), z)).transposed().to_4x4())
        else:
            X = -down; M = Matrix.Translation(down * (tail[0]['hang'] + .2)) @ Matrix((-(z.cross(X)), X, z)).transposed().to_4x4()
            if M.to_3x3().determinant() < 0: M = Matrix.Translation(M.translation) @ Matrix((z.cross(X) * -1, X, z)).transposed().to_4x4()
            put(tail[0], 'Cluster', e, M, True)
wide = max([7.0] + [f[2] for f in front if f[0] == 'stone'])
root['ames_bracelet'] = {'kind': P['kind'], 'lay': 'hang' if P['kind'] == 'necklace' else 'lie', 'links': len(order), 'pitch': round(total / len(order), 3), 'length_mm': round(total, 1),
                         'width_mm': wide, 'drop_mm': wide / 2, 'clasp': 'hinged link', 'stones': stones, 'stone': 'Diamond'}
root['ames_design'] = {'code': CODE, 'name': P['name'], 'weight_g': round(grams, 2), 'stones': stones}
bpy.context.view_layer.update()
Path(OUT).parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_extras=True, export_yup=True, export_normals=True)
print('wrote', OUT, len(order), 'links', stones, 'stones', round(total, 1), 'mm', round(grams, 1), 'g')
