"""AMES necklaces, bracelets and bangles for Make it yours (the styles beside each Original), as real bench pieces.

  bracelet-tennis     four-claw basket links on a hidden box hinge                      round | princess | pear
  bracelet-prong      stones edge to edge, held by shared V-claws between them          round | princess | pear
  bracelet-bezel      each stone in a polished rub-over collet, collets jump-ringed     round | princess | pear
  bracelet-delicate   fine cable chain with bezel-set stations and a lobster clasp      round | princess | pear
  bangle-claw         a half-set row of four-claw stones along a D-profile bangle       round | princess | pear
  bangle-channel      stones channel-set in the top of a domed bangle                   round | princess | pear
  bangle-pave         three rows of pavé across the top of a wide bangle, millegrain edges
  bangle-fancy        a crossover cuff, a claw-set pear on each terminal, pavé shoulders
  necklace-prong      graduated four-claw riviera across the front, fine chain round the back
  necklace-rubover    a rub-over (bezel) tennis necklace, stone after stone all the way round
  necklace-bowtie     fine chain, a bow of four claw-set pears round a bezel-set centre stone
  necklace-illusion   fine chain, an illusion pendant: a diamond in a bright-cut star plate
  necklace-cluster    fine chain, a flower cluster pendant: centre stone, six petals, melee halo

Built link by link on the paths of the house tennis bracelet and pear-fringe necklace (templates/*-path.json): each
link is a node tagged ames_link (its place from the clasp), with its setting and stones as children, so the studio
can unclasp it, lay it flat with its ruler, and try it on, like the Originals. The root carries ames_bracelet.
Link frame (glTF): x along the chain, y the stones' tables, z across, drops toward -z. Main stones are tagged
ames_band_gem (the app sets them to a gemstone); metals are white gold (the app restyles them).

Run:  python scripts/blender/create_house_chains.py <style> <shape> <out.glb>      (bpy module)
"""
import json, math, struct, base64, sys
from pathlib import Path
import bpy
from mathutils import Matrix, Quaternion, Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import ames_jewel_kit as kit  # noqa: E402

STYLE, SHAPE, OUT = sys.argv[-3], sys.argv[-2], sys.argv[-1]
KIND = STYLE.split('-')[0]
bpy.ops.wm.read_factory_settings(use_empty=True)
TAU = math.tau
SCENE = bpy.context.scene.collection

def material(name, color, metallic, roughness):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Metallic'].default_value = metallic; b.inputs['Roughness'].default_value = roughness
    return m
METAL = material('White gold | polished', (0.86, 0.85, 0.82), 1, 0.06)
DIAMOND = material('Diamond | closed dielectric', (0.99, 1, 1), 0, 0.012)

# glTF <-> Blender: glTF (x, y, z) is Blender (x, -z, y). The exporter converts back.
C = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))
QC = C.to_quaternion()
def from_gltf(t, r):
    """Blender location and rotation of a node given its glTF translation and rotation (x, y, z, w)."""
    q = Quaternion((r[3], r[0], r[1], r[2]))
    return Vector(C @ Vector(t)), QC @ q @ QC.inverted()

def link(obj, parent=None):
    SCENE.objects.link(obj)
    if parent is not None: obj.parent = parent
    return obj

# ---- stones ------------------------------------------------------------------------------------------------------
OUTLINES = {'round': kit.superellipse_outline(power=2, ratio=1), 'princess': kit.superellipse_outline(power=11, ratio=1),
            'pear': kit.pear_outline()}
_stone_cache = {}
def stone_mesh(shape, width):
    """(mesh, info, length) of a stone `width` mm across, table +Z, centred on its outline, a pear pointing +X."""
    key = (shape, round(width, 3))
    if key not in _stone_cache:
        obj, info = kit.fancy_brilliant('Stone %s %.2f' % key, OUTLINES[shape], width / 2, DIAMOND)
        me = obj.data
        if shape == 'pear':          # point along +X, centred on its length
            tip = 2 * 1.55 - 1
            me.transform(Matrix.Translation((0, -(tip - 1) / 2 * width / 2, 0)))
            me.transform(Matrix.Rotation(-math.pi / 2, 4, 'Z'))
        length = width * (1.55 if shape == 'pear' else 1.0)
        bpy.data.objects.remove(obj)
        _stone_cache[key] = (me, info, length)
    return _stone_cache[key]

def place_stone(parent, shape, width, at=(0, 0, 0), rot=None, gem=True, name='Stone'):
    me, info, length = stone_mesh(shape, width)
    o = bpy.data.objects.new(name, me); link(o, parent); o.location = at
    if rot is not None: o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = rot
    o['ames_optical_mode'] = 'closed-dielectric-visual'; o['ames_gemstone_id'] = 'stone-diamond'
    if shape in ('round', 'pear'): o['ames_cut'] = shape
    if gem: o['ames_band_gem'] = True
    return o

def outline_angles(shape):
    """Claw positions round each outline (pear before turning: point toward +Y)."""
    if shape == 'round': return [math.radians(a) for a in (45, 135, 225, 315)], None
    if shape == 'princess': return [math.radians(a) for a in (45, 135, 225, 315)], None
    tip = math.radians(90)
    return [tip, math.radians(205), math.radians(335)], [tip]

def claws(name, shape, width, wire=None):
    """Claws and gallery for one stone, as one object (pear turned to point +X like its stone)."""
    _, info, _ = stone_mesh(shape, width)
    angles, wide = outline_angles(shape)
    parts = kit.claw_setting(name, OUTLINES[shape], width / 2, info, angles, METAL, wire=wire or max(.22, width * .1), wide=wide,
                             sides=14, rail_sides=10)
    for p in parts: link(p)
    obj = kit.join(parts, name)
    if shape == 'pear':
        tip = 2 * 1.55 - 1
        obj.data.transform(Matrix.Translation((0, -(tip - 1) / 2 * width / 2, 0)))
        obj.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'Z'))
    return obj, info

def mesh_obj(name, verts, faces, smooth=True):
    o = kit._object(name, verts, faces, METAL, smooth); link(o); return o

def collet(name, shape, width, info, wall=.32, lip=.12, height=None):
    """A rub-over (bezel) collet round a stone: polished wall, lip over the girdle, open beneath."""
    out = OUTLINES[shape]; hw = width / 2
    top = info['crown'] * .0 + .06 * hw + lip            # just over the girdle
    low = -(height if height is not None else info['depth'] * .82)
    rings = [(1.0 - lip / hw * .9, top + .05), (1.0, top + .12), (1.0 + wall / hw, top), (1.0 + wall / hw * 1.05, low * .3),
             (1.0 + wall / hw * .9, low), (0.86, low), (0.84, low * .55)]
    pts = out[::2]; n = len(pts); verts, faces = [], []
    for s, z in rings:
        for p in pts: verts.append((p.x * hw * s, p.y * hw * s, z))
    for r in range(len(rings) - 1):
        for i in range(n):
            a, b = r * n + i, r * n + (i + 1) % n
            faces.append((a, b, b + n, a + n))
    o = mesh_obj(name, verts, faces)
    if shape == 'pear':
        tip = 2 * 1.55 - 1
        o.data.transform(Matrix.Translation((0, -(tip - 1) / 2 * hw, 0)))
        o.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'Z'))
    return o

def tube(name, a, b, r, sides=12):
    return link(kit.sweep(name, [Vector(a), Vector(b)], r, METAL, sides=sides, round_start=True))

def oval_ring(name, centre, length, height, wire, axis_turn=0.0, sides=10, seg=28):
    """A cable-chain link: an oval ring along +X, its hole facing Z (axis_turn 90 deg: facing Y)."""
    pts = []
    for k in range(seg):
        t = TAU * k / seg
        p = Vector((length / 2 * math.cos(t), 0, height / 2 * math.sin(t)))
        if axis_turn: p = Matrix.Rotation(axis_turn, 3, 'X') @ p
        pts.append(Vector(centre) + p)
    return link(kit.sweep(name, pts, wire, METAL, sides=sides, closed=True))

def joined(name, objs):
    bpy.context.view_layer.update()          # placements made since the last update count
    return kit.join([o for o in objs if o is not None], name)

# ---- link prototypes (Blender link frame: x along the chain, Z the tables, Y across; drops toward +Y) ----------
def proto_tennis(shape, width):
    o, info = claws('Tennis claws', shape, width)
    L = stone_mesh(shape, width)[2]; pitch = L + .55
    d = info['depth']; side = width * .44
    parts = [o]
    for s in (-1, 1):   # the box beneath: two side walls and the hinge spine
        parts.append(tube('wall', (-L * .42, s * side, -d * .55), (L * .42, s * side, -d * .55), .26))
    parts.append(tube('spine', (-pitch / 2, 0, -d * .9), (pitch / 2, 0, -d * .9), .34))
    for s in (-1, 1): parts.append(tube('post', (s * L * .42, -side, -d * .55), (s * L * .42, side, -d * .55), .2))
    return joined('Tennis link setting', parts), info, pitch, [((0, 0, 0), None)]

def proto_prong(shape, width):
    L = stone_mesh(shape, width)[2]; pitch = L * 1.03
    _, info, _ = stone_mesh(shape, width); d = info['depth']; top = .06 * width / 2
    parts = []
    for x in (-pitch / 2, pitch / 2):       # shared V-claws between neighbours, both sides
        for s in (-1, 1):
            y = s * width * (.36 if shape == 'princess' else .3)
            path = kit.soften([(x, y * 1.15, -d * .7), (x, y * 1.12, -d * .1), (x, y * 1.06, top + .1), (x, y * .9, top + .32)])
            parts.append(link(kit.sweep('claw', path, lambda t: max(.17, width * .085) * (1 - .25 * t), METAL, sides=12,
                                        flatten=lambda t: (1 + 1.6 * max(0, (t - .55) / .45), 1), round_start=True)))
    for s in (-1, 1): parts.append(tube('rail', (-pitch / 2, s * width * .36, -d * .62), (pitch / 2, s * width * .36, -d * .62), .2))
    parts.append(tube('spine', (-pitch / 2, 0, -d * .92), (pitch / 2, 0, -d * .92), .3))
    return joined('Prong link setting', parts), info, pitch, [((0, 0, 0), None)]

def proto_bezel(shape, width):
    _, info, L = stone_mesh(shape, width)
    c = collet('Bezel collet', shape, width, info)
    pitch = L + .95
    parts = [c]
    for s in (-1, 1):   # jump rings to the next collet, low on each end
        parts.append(oval_ring('jump', (s * (L / 2 + .3), 0, -info['depth'] * .55), .9, .7, .14, axis_turn=math.pi / 2, sides=8))
    return joined('Bezel link setting', parts), info, pitch, [((0, 0, 0), None)]

def chain_run(x0, x1, wire=.17, ring=1.3, h=.8):
    """Cable chain from x0 to x1 (rings alternate a quarter turn)."""
    parts = []; step = ring * .78; n = max(1, int(round((x1 - x0) / step)))
    for k in range(n):
        x = x0 + (k + .5) * (x1 - x0) / n
        parts.append(oval_ring('cable', (x, 0, 0), ring, h, wire, axis_turn=(math.pi / 2 if k % 2 else 0), sides=8, seg=20))
    return parts

def proto_chain(pitch):
    # each run reaches a little past its own ends so neighbouring runs interlock on a curve (no gaps where it bends)
    return joined('Chain link', chain_run(-pitch / 2 - .35, pitch / 2 + .35)), None, pitch, []

def proto_station(shape, width, pitch):
    _, info, L = stone_mesh(shape, width)
    c = collet('Station collet', shape, width, info, wall=.26)
    parts = [c] + chain_run(-pitch / 2 - .35, -L / 2 - .2) + chain_run(L / 2 + .2, pitch / 2 + .35)
    return joined('Station link setting', parts), info, pitch, [((0, 0, 0), None)]

# ---- the path ------------------------------------------------------------------------------------------------------
def template(name):
    data = json.load(open(HERE / 'templates' / f'{name}-path.json'))['links']
    pts = [Vector(l['t']) for l in data]; qs = [Quaternion((l['r'][3], l['r'][0], l['r'][1], l['r'][2])) for l in data]
    return pts, qs

def resample(pts, qs, pitches):
    """Places (glTF position, rotation) along the closed template loop for links of the given pitches; the loop
    is scaled so the links fit it exactly."""
    n = len(pts); seg = [(pts[(i + 1) % n] - pts[i]).length for i in range(n)]
    total = sum(seg); want = sum(pitches); scale = want / total
    out = []; s = -pitches[0] / 2 / scale + seg[-1] / 2 * 0
    acc = 0.0
    for k, p in enumerate(pitches):
        target = (acc + p / 2) / scale + seg[n - 1] * 0   # arc length along the template
        acc += p
        t = target % total; i = 0
        while t > seg[i]: t -= seg[i]; i = (i + 1) % n
        f = t / seg[i]; j = (i + 1) % n
        pos = pts[i].lerp(pts[j], f) * scale
        q = qs[i].slerp(qs[j], f) if qs[i].dot(qs[j]) >= 0 else qs[i].slerp(-qs[j], f)
        out.append((pos, q))
    return out, scale

def build_chain(protos, order, info_extra, root):
    """order: list of prototype keys round the loop from the clasp. protos: key -> (setting, stone info, pitch, stones)."""
    path = 'bracelet' if KIND == 'bracelet' else 'necklace'
    pts, qs = template(path)
    pitches = [protos[k][2] for k in order]
    places, scale = resample(pts, qs, pitches)
    links = []
    for i, (k, (pos, q)) in enumerate(zip(order, places)):
        setting, info, pitch, stones = protos[k]
        e = bpy.data.objects.new('%s link %d' % ('Bracelet' if KIND == 'bracelet' else 'Necklace', i), None); link(e, root)
        loc, rot = from_gltf(pos, (q.x, q.y, q.z, q.w))
        e.location = loc; e.rotation_mode = 'QUATERNION'; e.rotation_quaternion = rot
        e['ames_link'] = i
        s = bpy.data.objects.new(setting.name + ' %d' % i, setting.data); link(s, e); s['ames_optical_mode'] = 'conductor'
        for at, rq in stones:
            place_stone(e, SHAPE_OF[k], WIDTH_OF[k], at, rq, name='Stone %d' % i)
        links.append(e)
    return links, sum(pitches)

SHAPE_OF, WIDTH_OF = {}, {}

def clasp_box(e, x, width, depth):
    """A box clasp with a figure-eight safety, at one end of a link (x: the link end)."""
    hw = width * .42
    parts = [tube('clasp body', (x - 2.2, 0, -depth * .5), (x + .2, 0, -depth * .5), hw)]
    parts.append(oval_ring('safety', (x - 1.1, -hw * 1.05, -depth * .5), 1.6, .9, .14, axis_turn=math.pi / 2))
    o = joined('Box clasp', parts); link(o, e); o['ames_optical_mode'] = 'conductor'

def clasp_lobster(e, x):
    parts = [oval_ring('lobster', (x - 2.4, 0, 0), 3.4, 2.0, .38, sides=10), oval_ring('spring ring', (x + .6, 0, 0), 1.3, 1.3, .2, axis_turn=math.pi / 2)]
    parts.append(tube('trigger', (x - 3.6, 0, .2), (x - 1.2, 0, .55), .2))
    o = joined('Lobster clasp', parts); link(o, e); o['ames_optical_mode'] = 'conductor'

# ---- bracelets and necklaces ------------------------------------------------------------------------------------
def chain_piece():
    shape = SHAPE if STYLE.startswith('bracelet') else 'round'
    root = bpy.data.objects.new('AMES piece (authored in mm)', None); link(root)
    protos, order, extra = {}, [], {}
    if KIND == 'bracelet':
        # each style its own scale, so they read apart at a glance: a fine classic tennis line, bold edge-to-edge claw
        # set stones, polished collets, and a fine chain with stations
        width = {'bracelet-tennis': 2.6, 'bracelet-prong': 3.6, 'bracelet-bezel': 3.0, 'bracelet-delicate': 2.3}[STYLE]
        if shape == 'princess': width *= .92
        if shape == 'pear': width *= .82
        length = 178.0
        if STYLE == 'bracelet-delicate':
            protos['chain'] = proto_chain(2.4)      # short runs: the chain follows the wrist's curve link by link
            protos['station'] = proto_station(shape, width, 7.0)
            n = 6; order = []
            for i in range(n): order += ['chain'] * 6 + ['station']
            while sum(protos[k][2] for k in order) < length - 3: order.append('chain')
            SHAPE_OF['station'], WIDTH_OF['station'] = shape, width
            clasp = 'lobster clasp'
        else:
            maker = {'bracelet-tennis': proto_tennis, 'bracelet-prong': proto_prong, 'bracelet-bezel': proto_bezel}[STYLE]
            protos['stone'] = maker(shape, width)
            SHAPE_OF['stone'], WIDTH_OF['stone'] = shape, width
            order = ['stone'] * int(round(length / protos['stone'][2]))
            clasp = 'box clasp with figure-eight safety'
        links, L = build_chain(protos, order, extra, root)
        depth = max(p[1]['depth'] for p in protos.values() if p[1]) if any(p[1] for p in protos.values()) else 1.0
        if clasp.startswith('box'): clasp_box(links[0], -protos[order[0]][2] / 2, width, depth)
        else: clasp_lobster(links[0], -protos[order[0]][2] / 2)
        stones = sum(1 for k in order if protos[k][3])
        root['ames_bracelet'] = {'links': len(links), 'pitch': round(L / len(links), 3), 'length_mm': round(L, 1), 'width_mm': round(width, 2),
                                 'clasp': clasp, 'stones': stones, 'stone': 'Diamond'}
        for e in links:
            k = order[links.index(e)]
            if 'flat_x' in extra: pass
        # links of different pitch say where they lie flat
        x = -L / 2
        for e, k in zip(links, order):
            p = protos[k][2]; e['ames_flat_x'] = round(x + p / 2, 3); x += p
        return root
    # necklaces: chain round the back, the design across the front
    root.scale = (.001, .001, .001)
    length = 419.0
    chain_pitch = 6.0
    protos['chain'] = proto_chain(chain_pitch)
    design = []
    drop = 3.0
    if STYLE == 'necklace-prong':
        sizes = [round(2.0 + 1.7 * math.cos((i / 40 - .5) * math.pi) ** 1.6, 1) for i in range(41)]
        for d in sizes:
            k = 'riviera %.1f' % d
            if k not in protos:
                protos[k] = proto_tennis('round', d); SHAPE_OF[k], WIDTH_OF[k] = 'round', d
            design.append(k)
        drop = 3.7
    elif STYLE == 'necklace-rubover':
        protos['collet'] = proto_bezel('round', 2.6); SHAPE_OF['collet'], WIDTH_OF['collet'] = 'round', 2.6
        n = int(round(length / protos['collet'][2]))
        order = ['collet'] * n
    else:
        protos['centre'] = proto_chain(chain_pitch); design = ['centre']
    if not order:
        back = length - sum(protos[k][2] for k in design)
        nb = int(round(back / chain_pitch)); half = nb // 2
        order = ['chain'] * (nb - half) + design + ['chain'] * half
    links, L = build_chain(protos, order, {}, root)
    clasp_lobster(links[0], -protos[order[0]][2] / 2)
    x = -L / 2
    for e, k in zip(links, order):
        p = protos[k][2]; e['ames_flat_x'] = round(x + p / 2, 3); x += p
    if STYLE in ('necklace-bowtie', 'necklace-illusion', 'necklace-cluster'):
        centre = links[order.index('centre')]
        drop = pendant(centre)
        focus(centre, 46.0)
    elif STYLE == 'necklace-prong':
        focus(links[order.index(design[0]) + len(design) // 2], 150.0)    # the largest, middle stone of the riviera
    stones = sum(1 for o in bpy.data.objects if o.get('ames_gemstone_id'))
    root['ames_bracelet'] = {'kind': 'necklace', 'lay': 'hang', 'links': len(links), 'pitch': round(L / len(links), 3), 'length_mm': round(L, 1),
                             'width_mm': 2.6 if STYLE == 'necklace-rubover' else 3.0, 'drop_mm': round(drop, 1),
                             'clasp': 'lobster clasp', 'stones': stones, 'stone': 'Diamond'}
    return root

def focus(link_obj, size_mm):
    """Where a viewer frames the piece: an empty at the middle of the design (its pendant and stones, below the
    link), size_mm across. The engine scales and centres on it rather than on the whole 42 cm chain."""
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in link_obj.children_recursive if o.type == 'MESH' for c in o.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    e = bpy.data.objects.new('Focus', None); link(e, link_obj.parent)
    e.matrix_world = Matrix.Translation((lo + hi) / 2)
    e.scale = (1, 1, 1)                     # in the root's millimetres, like everything else (size_mm reads as mm)
    e['ames_focus'] = size_mm
    return e

def bail(top_y, wire=.32):
    """A bail: an upright loop the chain runs through (hole facing the chain, along x), down to the pendant top."""
    yc, a, b = (top_y - .9) / 2, (top_y + .9) / 2, .95
    pts = [Vector((0, yc + a * math.cos(TAU * k / 40), b * math.sin(TAU * k / 40))) for k in range(40)]
    return link(kit.sweep('bail', pts, wire, METAL, sides=12, closed=True))

def millegrain_ring(name, centre, radius, z, grain=.13, gap=.36):
    n = max(12, int(TAU * radius / gap)); objs = []
    for k in range(n):
        a = TAU * k / n
        objs.append(link(kit.sphere('grain', grain, (centre.x + radius * math.cos(a), centre.y + radius * math.sin(a), z), METAL, segments=8, rings=5)))
    return objs

def pendant(centre):
    """A pendant hanging from the centre chain link: a bail, then the design (local: drops toward +Y, faces +Z)."""
    hinge = bpy.data.objects.new('Pendant', None); link(hinge, centre)
    hinge.location = (0, 0, 0); hinge['ames_dangle'] = {'hinge': 'pendant'}
    parts = []
    if STYLE == 'necklace-bowtie':
        top = 2.6; parts.append(bail(top))
        c = Vector((0, top + 4.1, .2))
        _, info_c, _ = stone_mesh('round', 3.4)
        col = collet('centre collet', 'round', 3.4, info_c, wall=.34); col.location = c; parts.append(col)
        place_stone(hinge, 'round', 3.4, tuple(c), name='Centre stone')
        parts += millegrain_ring('collet grain', c, 3.4 / 2 + .42, c.z + .2)
        for s in (-1, 1):
            for dy, ang in ((-1.25, 22), (1.25, -22)):
                pw = 2.5; reach = 3.4 / 2 + .34 + pw * 1.55 / 2 * .93     # tips just touch the collet
                at = (s * reach * math.cos(math.radians(ang)), c.y + dy * 1.0, 0)
                wing = [Vector((s * (3.4 / 2 + .3), c.y, -.55)), Vector((s * (reach + pw * .55), c.y + dy * 1.9, -.55)),
                        Vector((s * (reach + pw * .9), c.y, -.55))]
                parts.append(link(kit.sweep('wing frame', kit.soften(wing, 2), .2, METAL, sides=10, round_start=True)))
                rot = Quaternion((0, 0, 1), math.radians(180 if s > 0 else 0)) @ Quaternion((0, 0, 1), math.radians(ang * (-1 if s > 0 else 1)))
                cl, _ = claws('bow claws', 'pear', pw); cl.location = at; cl.rotation_mode = 'QUATERNION'; cl.rotation_quaternion = rot; parts.append(cl)
                place_stone(hinge, 'pear', pw, at, rot, name='Bow pear')
        parts.append(tube('knot', (-1.9, c.y, -.9), (1.9, c.y, -.9), .42))
        parts.append(tube('drop', (0, top - .1, -.4), (0, c.y - 2.0, -.4), .3))
        drop = c.y + 3.5
    elif STYLE == 'necklace-illusion':
        top = 2.6; parts.append(bail(top))
        st = 2.6; R = st * 1.05; c = Vector((0, top + R + .55, 0))
        # The illusion plate: a domed, bright-cut mirror round the stone, faceted like the crown of a larger diamond.
        facets = 16; inner = st / 2 * .92
        verts, faces = [], []
        rings = [(inner, .62), (inner + (R - inner) * .45, .48), (R, .16), (R, -.25), (inner * .9, -.25)]
        for ri, (rr, z) in enumerate(rings):
            for k in range(facets * 2):
                a = TAU * k / (facets * 2); bump = (.06 if k % 2 == 0 else -.03) if ri in (1,) else 0
                verts.append((c.x + rr * math.cos(a), c.y + rr * math.sin(a), z + bump))
        n = facets * 2
        for r in range(len(rings) - 1):
            for k in range(n):
                a_, b_ = r * n + k, r * n + (k + 1) % n
                faces.append((a_, b_, b_ + n, a_ + n))
        plate = mesh_obj('illusion plate', verts, faces, smooth=False); parts.append(plate)
        parts += millegrain_ring('plate grain', c, R + .05, .1, grain=.12, gap=.32)
        cl, info = claws('illusion claws', 'round', st); cl.location = c + Vector((0, 0, .5)); parts.append(cl)
        place_stone(hinge, 'round', st, tuple(c + Vector((0, 0, .5))), name='Illusion stone')
        drop = c.y + R
    else:   # cluster
        top = 2.6; parts.append(bail(top))
        cs, ps, ms = 3.0, 2.3, 1.1
        pr = (cs + ps) / 2 + .35; hr = pr + ps / 2 + ms / 2 + .32
        c = Vector((0, top + hr + ms / 2 + .2, 0))
        cl, info = claws('centre claws', 'round', cs); cl.location = c + Vector((0, 0, .35)); parts.append(cl)
        place_stone(hinge, 'round', cs, tuple(c + Vector((0, 0, .35))), name='Centre stone')
        for k in range(6):
            a = TAU * k / 6 + math.pi / 6; at = c + Vector((math.cos(a), math.sin(a), 0)) * pr
            cp, _ = claws('petal claws', 'round', ps); cp.location = at; parts.append(cp)
            place_stone(hinge, 'round', ps, tuple(at), name='Petal stone')
        n = int(TAU * hr / (ms * 1.18))
        rail = oval_ring('halo rail', tuple(c - Vector((0, 0, .55))), 2 * hr, 2 * hr, .3, axis_turn=math.pi / 2, sides=10, seg=64); parts.append(rail)
        for k in range(n):
            a = TAU * k / n; at = c + Vector((math.cos(a), math.sin(a), 0)) * hr + Vector((0, 0, -.05))
            rq = Vector((0, 0, 1)).rotation_difference(Vector((math.cos(a) * .3, math.sin(a) * .3, 1)).normalized())
            place_stone(hinge, 'round', ms, tuple(at), rq, gem=False, name='Halo stone')
            b = a + TAU / n / 2
            for rr in (hr - ms * .5, hr + ms * .5):
                parts.append(link(kit.sphere('halo bead', .14, (c.x + rr * math.cos(b), c.y + rr * math.sin(b), .1), METAL, segments=8, rings=5)))
        for k in range(6):     # a gallery joining the petals to the halo, under the stones
            a = TAU * k / 6
            parts.append(tube('gallery', tuple(c + Vector((math.cos(a), math.sin(a), 0)) * (cs / 2) - Vector((0, 0, 1.75))),
                              tuple(c + Vector((math.cos(a), math.sin(a), 0)) * hr - Vector((0, 0, .75))), .15))
        drop = c.y + hr + ms / 2
    o = joined('Pendant setting', parts); link(o, hinge); o['ames_optical_mode'] = 'conductor'
    return drop

# ---- bangles ----------------------------------------------------------------------------------------------------
def bangle_piece():
    """A rigid bangle round the z axis (oval 60 x 50 mm inside), top at +y, authored in mm (glTF axes)."""
    root = bpy.data.objects.new('AMES piece (authored in mm)', None); link(root)
    root.scale = (.001, .001, .001)
    # Laid on the table like the bracelets (an upright 60 mm oval overflows a phone's view), its set top toward the
    # viewer: authored round Blender y with the top at +z, turned a quarter about x.
    root.rotation_euler = (math.pi / 2, 0, 0)
    A, B = 30.0, 25.0                                     # inner semi-axes
    W = {'bangle-claw': 3.6, 'bangle-channel': 4.2, 'bangle-pave': 6.0, 'bangle-fancy': 3.4}[STYLE]
    T = 2.3
    shape = SHAPE if STYLE in ('bangle-claw', 'bangle-channel') else 'round'
    stone_w = {'bangle-claw': 2.8, 'bangle-channel': 2.6, 'bangle-pave': 1.45, 'bangle-fancy': 0}[STYLE]
    if shape == 'princess': stone_w *= .92
    if shape == 'pear': stone_w *= .8
    groove = STYLE == 'bangle-channel'
    _, info, slen = stone_mesh(shape, stone_w) if stone_w else (None, None, 0)
    G_DEPTH = info['depth'] * .2 + info['crown'] * .9 if groove else 0
    G_HALF = stone_w / 2 + .15 if groove else 0
    ARC = math.radians(150)
    crossing = STYLE == 'bangle-fancy'

    def frame(a):
        """Inner point, outward normal and tangent of the inner oval at angle a from the top (+y), toward +x."""
        p = Vector((A * math.sin(a), B * math.cos(a), 0))
        t = Vector((A * math.cos(a), -B * math.sin(a), 0)).normalized()
        n = Vector((t.y, -t.x, 0))
        if n.dot(p) < 0: n = -n
        return p, n, t

    def zshift(a):
        """The crossover: each end leans out of the band's plane as it passes the other at the top."""
        if not crossing: return 0.0
        lean = 2.7
        if a < math.radians(70): return -lean * kit_smooth(math.radians(70), a0, a)
        if a > TAU - math.radians(70): return lean * kit_smooth(TAU - math.radians(70), a1, a)
        return 0.0

    def height(a, z):
        u = z / (W / 2)
        h = T - .55 * u * u
        if groove:
            w = 1 - kit_smooth(ARC / 2 - .1, ARC / 2 + .08, abs(a))
            g = kit_smooth(G_HALF + .07, G_HALF - .07, abs(z))
            h -= G_DEPTH * g * w
        return h

    SEG, OUTN = 720, 40
    a0, a1 = (-math.pi, math.pi) if not crossing else (math.radians(-42), TAU + math.radians(42))
    count = SEG if not crossing else int(SEG * (a1 - a0) / TAU)
    verts, faces = [], []
    cor = .5
    def section(a):
        zi = W / 2 - cor; pts = []
        for i in range(9): z = -zi + 2 * zi * i / 8; pts.append((-.12 * (1 - (z / (W / 2)) ** 2), z))
        for i in range(1, 6): t = math.pi - math.pi / 2 * i / 5; pts.append((cor + cor * math.cos(t), zi + cor * math.sin(t)))
        he = height(a, zi)
        for i in range(0, 6): t = math.pi / 2 - math.pi / 2 * i / 5; pts.append((he - cor + cor * math.cos(t), zi + cor * math.sin(t)))
        for i in range(1, OUTN): z = zi - 2 * zi * i / OUTN; pts.append((height(a, z), z))
        for i in range(0, 6): t = -math.pi / 2 * i / 5; pts.append((he - cor + cor * math.cos(t), -zi + cor * math.sin(t)))
        for i in range(0, 5): t = -math.pi / 2 - math.pi / 2 * i / 5; pts.append((cor + cor * math.cos(t), -zi + cor * math.sin(t)))
        return pts
    m = len(section(0))
    for k in range(count + (1 if crossing else 0)):
        a = a0 + (a1 - a0) * k / (count if crossing else SEG)
        p, n, _ = frame(a); dz = zshift(a)
        for r, z in section(a):
            q = p + n * r; verts.append(tuple(C @ Vector((q.x, q.y, z + dz))))
    rows = count + (1 if crossing else 0)
    for k in range(rows - (1 if crossing else 0)):
        k2 = (k + 1) % rows
        for j in range(m):
            faces.append((k * m + j, k2 * m + j, k2 * m + (j + 1) % m, k * m + (j + 1) % m))
    if crossing:   # each terminal closes in a polished dome
        for end, flip, aa in ((0, False, a0), (rows - 1, True, a1)):
            p_, n_, t_ = frame(aa); dz = zshift(aa)
            centre = p_ + n_ * (T / 2); tip = t_ * (-1 if end == 0 else 1)
            ring = [end * m + j for j in range(m)]
            base = len(verts)
            for step in range(1, 7):
                f = step / 7; sc = math.cos(f * math.pi / 2)
                for j in range(m):
                    v = Vector(C.inverted() @ Vector(verts[ring[j]]))
                    q = Vector((centre.x, centre.y, dz)) + (v - Vector((centre.x, centre.y, dz))) * sc + tip * (math.sin(f * math.pi / 2) * 1.2)
                    verts.append(tuple(C @ q))
            prev = ring
            for step in range(6):
                cur = [base + step * m + j for j in range(m)]
                for j in range(m):
                    quad = (prev[j], prev[(j + 1) % m], cur[(j + 1) % m], cur[j])
                    faces.append(quad if flip else tuple(reversed(quad)))
                prev = cur
            capc = len(verts); verts.append(tuple(C @ (Vector((centre.x, centre.y, dz)) + tip * 1.2)))
            for j in range(m):
                tri = (prev[j], prev[(j + 1) % m], capc)
                faces.append(tri if flip else tuple(reversed(tri)))
    body = mesh_obj('Bangle', verts, faces); body.parent = root; body['ames_optical_mode'] = 'conductor'

    def surface(a, z, lift=0.0):
        p, n, t = frame(a); dz = zshift(a)
        h = height(a, z)
        q = p + n * (h + lift); return Vector((q.x, q.y, z + dz)), n, t

    def place(at_g, n_g, t_g, w, gem=True, with_claws=True, name='Stone'):
        """A stone (and its claws) at a glTF point, table along n, length along t."""
        xg, yg = t_g.normalized(), n_g.normalized(); zg = xg.cross(yg)
        Rg = Matrix((xg, yg, zg)).transposed()                    # link frame -> glTF
        Rb = C @ Rg @ Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))   # Blender link frame -> Blender
        loc = C @ at_g; rq = Rb.to_quaternion()
        place_stone(root_mm, shape if w == stone_w else 'round', w, loc, rq, gem=gem, name=name)
        if with_claws:
            cl, _ = claws_cache(shape if w == stone_w else 'round', w)
            o = bpy.data.objects.new('claws', cl.data); link(o, root_mm); o.location = loc; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = rq
    root_mm = root
    if STYLE == 'bangle-claw':
        _, info, L = stone_mesh(shape, stone_w); pitch = L + .45
        R = (A + B) / 2 + T; step = pitch / R; n = int(math.radians(140) / step) | 1
        for i in range(n):
            a = (i - (n - 1) / 2) * step
            at, nn, tt = surface(a, 0, info['depth'] * .55 + .05)
            place(at, nn, tt, stone_w)
    elif STYLE == 'bangle-channel':
        _, info, L = stone_mesh(shape, stone_w); pitch = L * 1.02
        R = (A + B) / 2 + T; step = pitch / R; n = int((ARC - math.radians(8)) / step) | 1
        for i in range(n):
            a = (i - (n - 1) / 2) * step
            at, nn, tt = surface(a, 0, .06 * stone_w / 2 + .02)
            place(at, nn, tt, stone_w, with_claws=False)
    elif STYLE == 'bangle-pave':
        recs = []; beads = []
        R = (A + B) / 2 + T
        for row, z in enumerate((-stone_w * 1.04, 0, stone_w * 1.04)):
            step = stone_w * 1.12 / R; off = step / 2 if row == 1 else 0
            n = int(math.radians(170) / step)
            for i in range(n):
                a = (i - (n - 1) / 2) * step + off
                at, nn, tt = surface(a, z, .02)
                q = Vector((0, 1, 0)).rotation_difference(nn)
                recs.append((at.x, at.y, at.z, q.x, q.y, q.z, q.w, stone_w))
                for zz in (z - stone_w * .52, z + stone_w * .52):
                    b, nb, _ = surface(a + step / 2, zz, .12); beads.append(b)
        carrier = kit.round_brilliant('Pavé · bangle', .5, DIAMOND); link(carrier, root)
        carrier['ames_optical_mode'] = 'closed-dielectric-visual'; carrier['ames_gemstone_id'] = 'stone-diamond'; carrier['ames_pave'] = True
        carrier['ames_band_gem'] = True        # all pavé: a gemstone choice sets the whole band
        carrier['ames_pave_layout'] = base64.b64encode(b''.join(struct.pack('<8f', *r) for r in recs)).decode()
        bead_objs = [kit.sphere('bead', .19, tuple(C @ b), METAL, segments=10, rings=6) for b in beads]
        for b in bead_objs: link(b)
        mg = joined('Shared claws', bead_objs); link(mg, root); mg['ames_optical_mode'] = 'conductor'
        for side in (-1, 1):   # millegrain along both edges
            edge = []
            for i in range(int(TAU * R / .45)):
                a = TAU * i / int(TAU * R / .45); b, nb, _ = surface(a, side * (W / 2 - .38), .04); edge.append(kit.sphere('mg', .15, tuple(C @ b), METAL, segments=8, rings=5))
            for b in edge: link(b)
            e = joined('Millegrain', edge); link(e, root)
    else:   # fancy crossover: a pear on each terminal, pavé shoulders
        for end, a in ((0, a0 + math.radians(7)), (1, a1 - math.radians(7))):
            at, nn, tt = surface(a, 0, 1.05)
            tt = -tt if end == 0 else tt
            # pear pointing toward the other end
            xg = (-tt if end == 0 else tt).normalized()
            pw = 4.8
            _, info, _ = stone_mesh('pear', pw)
            loc = at + nn * (info['depth'] * .5)
            yg = nn.normalized(); xg = (xg - yg * xg.dot(yg)).normalized(); zg = xg.cross(yg)
            Rg = Matrix((xg, yg, zg)).transposed(); Rb = C @ Rg @ Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))
            place_stone(root, 'pear', pw, C @ loc, Rb.to_quaternion(), name='Terminal pear')
            cl, _ = claws_cache('pear', pw)
            o = bpy.data.objects.new('pear claws', cl.data); link(o, root); o.location = C @ loc; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Rb.to_quaternion()
            for k in range(1, 7):     # pavé shoulders running back from the pear
                aa = a + (k * 1.6 / ((A + B) / 2 + T)) * (1 if end == 0 else -1)
                p2, n2, t2 = surface(aa, 0, .25)
                place(p2, n2, t2, 1.3, gem=False, with_claws=True, name='Shoulder stone')
    root['ames_design'] = {'style': STYLE, 'shape': shape, 'inner_mm': [60, 50], 'width_mm': W}
    return root

def kit_smooth(e0, e1, x):
    t = min(1, max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t)

_claw_cache = {}
def claws_cache(shape, w):
    k = (shape, round(w, 3))
    if k not in _claw_cache:
        o, info = claws('claws %s %.2f' % k, shape, w); _claw_cache[k] = (o, info)
        SCENE.objects.unlink(o) if o.name in SCENE.objects else None
    return _claw_cache[k]

root = bangle_piece() if KIND == 'bangle' else chain_piece()
import os
if os.environ.get('AMES_DEBUG_PART') == 'pendant':      # close-up checks: the pendant alone, at the origin
    pend = bpy.data.objects['Pendant']
    keep = {pend} | set(pend.children_recursive)
    pend.parent = root; pend.location = (0, 0, 0); pend.rotation_mode = 'QUATERNION'; pend.rotation_quaternion = (1, 0, 0, 0)
    for o in list(root.children_recursive):
        if o not in keep: bpy.data.objects.remove(o)
    if 'ames_bracelet' in root: del root['ames_bracelet']
# Drop the prototypes (only their meshes are used, by the linked copies).
for o in list(SCENE.objects):
    if o.parent is None and o is not root: bpy.data.objects.remove(o)
print(STYLE, SHAPE, 'objects', len(bpy.data.objects), 'stones', sum(1 for o in bpy.data.objects if o.get('ames_gemstone_id')),
      {k: v for k, v in root.items() if k == 'ames_bracelet'})
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_extras=True, export_apply=False, export_yup=True, use_selection=False)
print('wrote', OUT)
