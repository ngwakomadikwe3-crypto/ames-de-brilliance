"""AMES wedding bands: the Ring style choices of Make it yours, as real bench pieces (replacing the browser-made
stand-ins). One band per style and width:

  women-diamond-set   half-eternity: round diamonds across the top half in a polished groove, shared claws between
                      them; one row up to 3 mm, two staggered rows at 4 and 5 mm
  women-vintage       millegrain edges all round, bead-set diamonds across the front in a raised millegrain border,
                      a hand-engraved leaf scroll over the rest of the band
  women-gemstone      a channel of gemstones alternating with diamonds across the top, held by polished channel walls
  men-diamond-set     flat court band, brushed body between polished bevelled edges, seven flush-set diamonds, each
                      in a burnished bright-cut rim
  men-gemstone        as the men's diamond band: a larger flush-set gemstone in the centre between four diamonds

Conventions as the pavé solitaire (the Original ring): authored in mm under a 0.001 root, the band round the glTF z
axis with the top of the ring at +y; women's 17.4 mm inside (as the solitaire), men's 19.8 mm. Every stone is a true
57-facet brilliant laid out on 'Pavé ·' carriers. Gemstone carriers are tagged ames_band_gem so the app can set the
stone (sapphire by default). Metals are named white gold (the app's metal choice restyles them: gold, rose gold,
palladium, black zirconium); the brushed body is named satin so it keeps its grain.

Run:  python scripts/blender/create_wedding_bands.py <style> <width_mm> <out.glb>      (bpy module)
"""
import base64, math, struct, sys
from pathlib import Path
import bpy, bmesh
from mathutils import Quaternion, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ames_jewel_kit as kit  # noqa: E402

STYLE, W, OUT = sys.argv[-3], float(sys.argv[-2]), sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
TAU = math.tau
MEN = STYLE.startswith('men')

def g2b(v): return Vector((v[0], -v[2], v[1]))           # glTF (x, y, z) -> Blender; the exporter converts back

def material(name, color, metallic, roughness):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Metallic'].default_value = metallic; b.inputs['Roughness'].default_value = roughness
    return m
POLISHED = material('White gold | polished band', (0.86, 0.85, 0.82), 1, 0.06)
SATIN = material('Brushed white gold | satin band', (0.84, 0.83, 0.8), 1, 0.46)
DIAMOND = material('Diamond | closed dielectric', (0.99, 1, 1), 0, 0.012)
GEM = material('Gemstone | closed dielectric', (0.1, 0.25, 0.75), 0, 0.012)

root = bpy.data.objects.new('AMES band (authored in mm)', None); bpy.context.scene.collection.objects.link(root)
root.scale = (0.001, 0.001, 0.001)

def add(name, verts_g, faces, mat, smooth=True, props=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(g2b(v)) for v in verts_g], [], faces); me.validate(); me.update()
    for p in me.polygons: p.use_smooth = smooth
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o.parent = root
    for k, v in (props or {}).items(): o[k] = v
    return o

def pave(name, records, mat, gem_id, extra=None):
    """A 'Pavé ·' carrier: one brilliant and the layout (position, orientation, diameter) of every stone."""
    s = kit.round_brilliant(name, 0.5, mat); bpy.context.scene.collection.objects.link(s); s.parent = root
    s['ames_optical_mode'] = 'closed-dielectric-visual'; s['ames_gemstone_id'] = gem_id; s['ames_pave'] = True
    s['ames_pave_layout'] = base64.b64encode(b''.join(struct.pack('<8f', *r) for r in records)).decode()
    for k, v in (extra or {}).items(): s[k] = v
    return s

def record(pos, normal, diameter, spin=0.0):
    n = Vector(normal).normalized(); q = Vector((0, 1, 0)).rotation_difference(n) @ Quaternion((0, 1, 0), spin)
    return (pos[0], pos[1], pos[2], q.x, q.y, q.z, q.w, diameter)

def beads(name, centres, radius, mat, seg=10, rings=6):
    """Many small polished spheres (claws, millegrain) as one mesh. centres: glTF points."""
    verts, faces = [], []
    for c in centres:
        o = len(verts)
        verts.append((c[0], c[1] + radius, c[2]))
        for i in range(1, rings):
            th = math.pi * i / rings
            for k in range(seg):
                ph = TAU * k / seg
                verts.append((c[0] + radius * math.sin(th) * math.cos(ph), c[1] + radius * math.cos(th), c[2] + radius * math.sin(th) * math.sin(ph)))
        verts.append((c[0], c[1] - radius, c[2]))
        top, bot = o, o + 1 + seg * (rings - 1)
        for k in range(seg): faces.append((top, o + 1 + (k + 1) % seg, o + 1 + k))
        for i in range(rings - 2):
            a, b = o + 1 + i * seg, o + 1 + (i + 1) * seg
            for k in range(seg): faces.append((a + k, a + (k + 1) % seg, b + (k + 1) % seg, b + k))
        last = o + 1 + (rings - 2) * seg
        for k in range(seg): faces.append((last + k, last + (k + 1) % seg, bot))
    return add(name, verts, faces, mat)

def torus_ring(name, centre, normal, radius, tube, mat, seg=40, sides=10):
    """A small torus (a bright-cut rim or a millegrain cup) lying on the band surface, axis along normal."""
    n = Vector(normal).normalized(); a = n.orthogonal().normalized(); b = n.cross(a)
    verts, faces = [], []
    for i in range(seg):
        t = TAU * i / seg; d = a * math.cos(t) + b * math.sin(t)
        for j in range(sides):
            s = TAU * j / sides; p = Vector(centre) + d * (radius + tube * math.cos(s)) + n * (tube * math.sin(s))
            verts.append(tuple(p))
    for i in range(seg):
        for j in range(sides):
            faces.append((i * sides + j, i * sides + (j + 1) % sides, ((i + 1) % seg) * sides + (j + 1) % sides, ((i + 1) % seg) * sides + j))
    return verts, faces

# --- band geometry ----------------------------------------------------------------------------------------------
R_IN = 9.9 if MEN else 8.68            # inside radius (men's 19.8 mm, women's 17.4 mm as the solitaire)
D = 2.0 if MEN else 1.7                # depth at the top of the band
COMFORT = 0.18                         # comfort-fit inner bulge
CORNER = min(0.42, W * 0.16)
ARC = math.radians(150 if STYLE == 'women-diamond-set' else 140)     # the set part, centred on the top (+y)

def smoothstep(e0, e1, x):
    t = min(1, max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t)

def set_weight(a):
    """1 across the set part of the band (a = angle from the top), easing to 0 beyond it."""
    return 1 - smoothstep(ARC / 2 - math.radians(4), ARC / 2 + math.radians(6), abs(a))

# Stone layouts (size per width), decided before the surface so the groove fits them.
if STYLE == 'women-diamond-set':
    rows = 1 if W <= 3 else 2                     # 5 mm: two rows of larger stones (three rows were too heavy to render on modest phones)
    STONE = min(2.2, W * 0.62) if rows == 1 else (W - 0.9) / rows * 1.02
elif STYLE == 'women-vintage':
    rows, STONE = 1, min(1.7, W * 0.5)
elif STYLE == 'women-gemstone':
    rows, STONE = 1, min(2.3, W * 0.64)
else:
    rows, STONE = 1, min(2.1, W * 0.42)
GROOVE_HALF = (STONE * rows * 0.5 + 0.12) if STYLE in ('women-diamond-set', 'women-gemstone') else 0
GROOVE_DEPTH = STONE * (0.18 if STYLE == 'women-diamond-set' else 0.28)

def engraving(a, z):
    """Vintage: a running leaf scroll cut 0.05 mm deep (0 outside the cuts, 1 in them)."""
    if STYLE != 'women-vintage': return 0.0
    s = R_IN * a                                        # arc length along the band (mm)
    half = W / 2 - 0.62                                 # inside the millegrain
    if half <= 0.25: return 0.0
    wave = half * 0.62 * math.sin(s * TAU / 4.2)          # the stem
    cut = smoothstep(0.09, 0.04, abs(z - wave))
    for k in range(-1, 2):                              # leaves off the stem, alternating sides
        s0 = (math.floor(s / 2.1) + k) * 2.1 + 1.05
        side = 1 if int(math.floor(s / 2.1) + k) % 2 else -1
        u = (s - s0) / 0.9
        if abs(u) < 1:
            stem = half * 0.62 * math.sin(s0 * TAU / 4.2)
            leaf = stem + side * (0.42 * half) * (1 - u * u) * (1 + u) * 0.6
            cut = max(cut, smoothstep(0.085, 0.035, abs(z - leaf)) * (1 - abs(u)) ** 0.3)
    return min(1, cut)

def outer_height(a, z):
    """Radial height of the outer surface above R_IN at angle a (from the top) and axial z."""
    u = z / (W / 2)
    if MEN:   # flat court: nearly flat top, polished bevel at each edge
        h = D - 0.12 * u * u
    else:
        h = D - 0.28 * u * u
    w = set_weight(a)
    if GROOVE_HALF:
        g = smoothstep(GROOVE_HALF + 0.06, GROOVE_HALF - 0.06, abs(z))
        h -= GROOVE_DEPTH * g * w
    h -= 0.07 * engraving(a, z) * (1 - w)
    return h

SEG = 1440 if STYLE == 'women-vintage' else 540
OUTER_N = 64 if STYLE == 'women-vintage' else 44

def section(a):
    """(radial, z) loop round the band section at angle a, starting on the inner face."""
    pts = []
    zi = W / 2 - CORNER
    for i in range(11):                                   # inner face, comfort fit
        z = -zi + 2 * zi * i / 10; pts.append((-COMFORT * (1 - (z / (W / 2)) ** 2), z))
    for i in range(1, 6):                                 # inner corner (+z)
        t = math.pi - (math.pi / 2) * i / 5; pts.append((CORNER + CORNER * math.cos(t), zi + CORNER * math.sin(t)))
    he = outer_height(a, W / 2 - CORNER)
    for i in range(1, 4):                                 # band edge
        pts.append((CORNER + (he - 2 * CORNER) * i / 4, W / 2))
    for i in range(0, 6):                                 # outer corner (+z)
        t = math.pi / 2 - (math.pi / 2) * i / 5; pts.append((he - CORNER + CORNER * math.cos(t), zi + CORNER * math.sin(t)))
    for i in range(1, OUTER_N):                           # outer face, +z to -z
        z = zi - 2 * zi * i / OUTER_N; pts.append((outer_height(a, z), z))
    for i in range(0, 6):                                 # outer corner (-z)
        t = -(math.pi / 2) * i / 5; pts.append((he - CORNER + CORNER * math.cos(t), -zi + CORNER * math.sin(t)))
    for i in range(1, 4):                                 # band edge
        pts.append((he - CORNER - (he - 2 * CORNER) * i / 4, -W / 2))
    for i in range(0, 5):                                 # inner corner (-z)
        t = -math.pi / 2 - (math.pi / 2) * i / 5; pts.append((CORNER + CORNER * math.cos(t), -zi + CORNER * math.sin(t)))
    return pts

def band_point(a, r, z):
    """glTF point: a measured from the top of the ring (+y), toward +x."""
    rr = R_IN + r; return (rr * math.sin(a), rr * math.cos(a), z)

verts, faces = [], []
sec0 = section(0); m = len(sec0)
for k in range(SEG):
    a = TAU * k / SEG - math.pi
    for r, z in section(a): verts.append(band_point(a, r, z))
for k in range(SEG):
    for j in range(m):
        p, q = k * m + j, k * m + (j + 1) % m
        r_, s_ = ((k + 1) % SEG) * m + (j + 1) % m, ((k + 1) % SEG) * m + j
        faces.append((p, s_, r_, q))
if MEN:
    # brushed body; the polished bevelled edges are their own thin bands over the corners
    add('Wedding band', verts, faces, SATIN)
    for side in (1, -1):
        ring_v, ring_f = [], []
        prof = [(outer_height(0, side * (W / 2 - CORNER)) - CORNER * (1 - math.cos(t)), side * (W / 2 - CORNER + CORNER * math.sin(t)))
                for t in [i * math.pi / 2 / 6 for i in range(7)]]
        for k in range(SEG):
            a = TAU * k / SEG
            for r, z in prof: ring_v.append(band_point(a, r + 0.012, z))
        n = len(prof)
        for k in range(SEG):
            for j in range(n - 1):
                p, q = k * n + j, k * n + j + 1
                r_, s_ = ((k + 1) % SEG) * n + j + 1, ((k + 1) % SEG) * n + j
                faces_ = (p, q, r_, s_) if side > 0 else (p, s_, r_, q)
                ring_f.append(faces_)
        add('Polished edge ' + ('front' if side > 0 else 'back'), ring_v, ring_f, POLISHED)
else:
    add('Wedding band', verts, faces, POLISHED)

def surface(a, z, lift=0.0):
    """Point on the outer surface and its outward normal (glTF)."""
    e = 1e-3
    h = outer_height(a, z)
    p = Vector(band_point(a, h + lift, z))
    pa = Vector(band_point(a + e, outer_height(a + e, z), z)); pz = Vector(band_point(a, outer_height(a, z + e), z + e))
    n = (pa - p).cross(pz - p).normalized()
    if n.dot(Vector((math.sin(a), math.cos(a), 0))) < 0: n = -n
    return tuple(p), tuple(n)

def stone_angles(spacing, radius, arc):
    step = spacing / radius; count = int(arc / step) + 1
    if count % 2 == 0: count -= 1
    return [(i - (count - 1) / 2) * step for i in range(count)]

diamonds, gems, claws, extra_v, extra_f = [], [], [], [], []
def add_torus(*args):
    v, f = torus_ring("rim", *args)
    o = len(extra_v); extra_v.extend(v); extra_f.extend(tuple(i + o for i in face) for face in f)

if STYLE == 'women-diamond-set':
    floor = D - GROOVE_DEPTH
    pitch = STONE * 1.08
    zs = [0.0] if rows == 1 else [(-0.5 + i) * STONE * 1.0 for i in range(rows)]
    for ri, z in enumerate(zs):
        offset = (pitch / 2) / (R_IN + floor) if rows > 1 and ri % 2 else 0
        for a in stone_angles(pitch, R_IN + floor, ARC - math.radians(8)):
            a += offset
            if abs(a) > ARC / 2 - math.radians(5): continue
            n = (math.sin(a), math.cos(a), 0)
            girdle = R_IN + floor + STONE * 0.08
            diamonds.append(record((girdle * math.sin(a), girdle * math.cos(a), z), n, STONE))
            # shared claws: at the half-pitch, on both sides of the row (and between rows)
            for side in (-1, 1):
                ac = a + side * (pitch / 2) / (R_IN + floor)
                for zc in (z - STONE * 0.46, z + STONE * 0.46):
                    rc = R_IN + floor + STONE * 0.1
                    claws.append((rc * math.sin(ac), rc * math.cos(ac), zc))
    claws = list({(round(c[0], 3), round(c[1], 3), round(c[2], 3)): c for c in claws}.values())
    beads('Shared claws', claws, STONE * 0.125, POLISHED)

elif STYLE == 'women-gemstone':
    floor = D - GROOVE_DEPTH
    angles = stone_angles(STONE * 1.02, R_IN + floor, ARC - math.radians(6))
    mid = len(angles) // 2
    for i, a in enumerate(angles):
        n = (math.sin(a), math.cos(a), 0); girdle = R_IN + floor + STONE * 0.06
        (gems if (i - mid) % 2 == 0 else diamonds).append(record((girdle * math.sin(a), girdle * math.cos(a), 0), n, STONE))

elif STYLE == 'women-vintage':
    # millegrain round both edges, all the way round
    mg = []
    for side in (1, -1):
        z = side * (W / 2 - 0.34)
        count = int(TAU * (R_IN + D) / 0.42)
        for k in range(count):
            a = TAU * k / count; p, n = surface(a, z)
            mg.append(tuple(Vector(p) + Vector(n) * 0.02))
    beads('Millegrain', mg, 0.17, POLISHED, seg=8, rings=5)
    # bead-set diamonds across the front, each in a raised millegrain cup
    cup = []
    for a in stone_angles(STONE * 1.55, R_IN + D, ARC - math.radians(10)):
        p, n = surface(a, 0); seat = Vector(p) + Vector(n) * (STONE * 0.06)
        diamonds.append(record(tuple(seat), n, STONE))
        add_torus(tuple(Vector(p) + Vector(n) * 0.05), n, STONE * 0.58, 0.11, POLISHED)
        for k in range(14):                              # the cup's millegrain
            t = TAU * k / 14; nn = Vector(n); u = nn.orthogonal().normalized(); v = nn.cross(u)
            cup.append(tuple(Vector(p) + nn * 0.16 + (u * math.cos(t) + v * math.sin(t)) * STONE * 0.74))
        for t in (TAU / 8, 3 * TAU / 8, 5 * TAU / 8, 7 * TAU / 8):   # four grains raised over the girdle as beads
            nn = Vector(n); u = nn.orthogonal().normalized(); v = nn.cross(u)
            cup.append(tuple(seat + nn * (STONE * 0.1) + (u * math.cos(t) + v * math.sin(t)) * STONE * 0.5))
    beads('Cup millegrain', cup, 0.1, POLISHED, seg=8, rings=5)

else:   # men's: flush (gypsy) setting, each stone in a burnished bright-cut rim
    count = 7 if STYLE == 'men-diamond-set' else 5          # the same count at every width; spacing grows with the stones
    step = STONE * 1.75 / (R_IN + D)
    angles = [(i - (count - 1) / 2) * step for i in range(count)]
    mid = len(angles) // 2
    for i, a in enumerate(angles):
        big = STYLE == 'men-gemstone' and i == mid
        d = STONE * (1.22 if big else 1.0) if STYLE == 'men-gemstone' else STONE
        if STYLE == 'men-gemstone' and not big: d = STONE * 0.86
        p, n = surface(a, 0); seat = Vector(p) - Vector(n) * (d * 0.02)
        (gems if big else diamonds).append(record(tuple(seat), n, d))
        add_torus(tuple(Vector(p) + Vector(n) * 0.015), n, d * 0.53, 0.07, POLISHED)

if extra_v: add('Bright-cut rims' if MEN else 'Millegrain cups', extra_v, extra_f, POLISHED)
if diamonds: pave('Pavé · band diamonds', diamonds, DIAMOND, 'stone-diamond')
if gems: pave('Pavé · band gemstones', gems, GEM, 'stone-sapphire', {'ames_band_gem': True})

root['ames_design'] = {'code': 'WB', 'style': STYLE, 'width_mm': W, 'inner_diameter_mm': round(2 * R_IN, 1),
                       'stones': {'diamonds': len(diamonds), 'gemstones': len(gems)}}
print(STYLE, W, 'diamonds', len(diamonds), 'gems', len(gems))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_extras=True, export_apply=True, export_yup=True, use_selection=False)
print('wrote', OUT)
