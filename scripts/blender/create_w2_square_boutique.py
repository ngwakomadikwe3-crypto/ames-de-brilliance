"""W2 The Square Boutique: square iced watch, built in Blender with ames_jewel_kit to the house standard.

Design (from the W2 references): a polished superellipse case whose bezel carries a braided frame (two twisting
strands with a stone on every crest) inside which two rows of pave step down to a full pave dial with black Roman
numerals; three rows of stones down every case flank, a stone-set fluted crown ringed with melee and a halo where it
meets the case; solid paved end links into the same iced bracelet as W1, with its brushed deployant clasp; and a
screw-down case back (polished notched ring, brushed centre, engraved).

Conventions as W1 (see create_w1_classic_pave.py): mm under a 0.001 root, dial +Z, 12 at +Y, ames_watch_hand hands,
pave layouts on 'Pave .' carriers, accent material on the bracelet centre stones, case group 'Watch head'.

Run:  python scripts/blender/create_w2_square_boutique.py <out.glb>      (bpy module)
"""
import base64, math, struct, sys
from pathlib import Path
import bpy, bmesh
from mathutils import Matrix, Quaternion, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ames_jewel_kit as kit  # noqa: E402
import ames_watch_parts as parts  # noqa: E402

OUT = sys.argv[-1]
# AMES_WATCH=iced builds the house's AMES iced watch from the same case and parts: a taller rectangle (ASP), a white
# lacquer dial, pink sapphire flanks and crown, and an all-pavé bracelet in pink, white and yellow rows.
VARIANT = __import__('os').environ.get('AMES_WATCH', '')
# rect / slim: the Gemstones catalogue's rectangles, white like W2 (a gemstone takes the centre stones, ?gem=)
ICED = VARIANT in ('iced', 'rect', 'slim')
GEMMED = VARIANT in ('rect', 'slim')
# the made-to-order watches of Dec 2026 ("increase the number of watches"), each its own case shape, bezel and markers:
#   n: the case outline's exponent (2 an ellipse, 6 the square); asp: height over width; lug: where the bracelet starts
NEW = {'oval': dict(code='W3', name='The Oval', n=2.0, asp=1.22, lug=.74, bezel='brilliants', numerals='roman', dial='white'),
       'cushion': dict(code='W4', name='The Emerald Cushion', n=3.2, asp=1.0, lug=.66, bezel='baguettes', numerals='sticks', dial='white'),
       'deco': dict(code='W5', name='The Deco', n=9.0, asp=1.36, lug=.9, bezel='ends', numerals='roman', dial='white'),
       # for older eyes and for a child learning the time (22 Dec 2026): a plain polished bezel, big Arabic figures, broad
       # hands, nothing iced on the dial; the first watch also carries the minutes, 5 to 60, round its rim
       'easy': dict(code='S18', name='The Easy-Read Watch', n=2.0, asp=1.0, lug=.58, bezel='plain', numerals='arabic', dial='white', size=4.5),
       'first': dict(code='K17', name='The First Watch', n=3.2, asp=1.0, lug=.66, bezel='plain', numerals='arabic', dial='white', size=3.1, minutes=True),
       'snow': dict(code='W6', name='The Snow', n=2.0, asp=1.0, lug=.58, bezel='snow', numerals='sticks', dial='pave')}.get(VARIANT)
ASP = NEW['asp'] if NEW else 1.3 if VARIANT == 'slim' else 1.14 if ICED else 1.0
PINK, YELLOW = 'house-pink-sapphire', 'house-yellow-sapphire'
bpy.ops.wm.read_factory_settings(use_empty=True)
TAU = math.tau

# glTF frame (x right, y up, z toward the viewer) -> Blender (x, -z, y); the exporter converts back.
def g2b(v): return Vector((v[0], -v[2], v[1]))
def b2g(v): return (v[0], v[2], -v[1])

# --- materials -----------------------------------------------------------------------------------------------------
def material(name, color, metallic, roughness, alpha=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Metallic'].default_value = metallic; b.inputs['Roughness'].default_value = roughness
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha; m.blend_method = 'BLEND' if hasattr(m, 'blend_method') else None
    return m
POLISHED = material('White gold | visual study', (0.86, 0.85, 0.82), 1, 0.08)
SATIN = material('Brushed white gold | satin bracelet', (0.84, 0.83, 0.8), 1, 0.36)
DIAMOND = material('Diamond | closed dielectric', (0.99, 1, 1), 0, 0.012)
ACCENT = material('Accent diamond | closed dielectric', (0.99, 1, 1), 0, 0.012)
DIALBASE = material('White lacquer dial', (0.93, 0.93, 0.91), 0, 0.28)   # every house watch has the white lacquer dial (Dec 2026)
LACQUER = material('Black lacquer | dial print', (0.01, 0.01, 0.012), 0, 0.22)
DATEDISC = material('Date disc | white lacquer', (0.92, 0.92, 0.9), 0, 0.3)
GLASS = material('Watch glass', (0, 0, 0), 0, 0.02)
ENGRAVE = material('Engraving | satin recess', (0.42, 0.42, 0.41), 1, 0.55)        # engraved lettering and grip notches read as cuts                   # as the house glass: the viewers make it clear (ames_glass)

root = bpy.data.objects.new('AMES piece (authored in mm)', None); bpy.context.scene.collection.objects.link(root)
root.scale = (0.001, 0.001, 0.001)
head = bpy.data.objects.new('Watch head', None); bpy.context.scene.collection.objects.link(head); head.parent = root

def add(name, verts_b, faces, mat, parent=root, smooth=True, props=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts_b], [], faces); me.validate(); me.update()
    for p in me.polygons: p.use_smooth = smooth
    if mat: me.materials.append(mat)
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o.parent = parent
    for k, v in (props or {}).items(): o[k] = v
    return o

def from_bm(name, bm, mat, parent=root, smooth=True, props=None):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = smooth
    if mat: me.materials.append(mat)
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o.parent = parent
    for k, v in (props or {}).items(): o[k] = v
    return o

def merge(objs, name, parent=root, props=None):
    """Join kit objects (in Blender coordinates) into one mesh object."""
    bm = bmesh.new()
    for o in objs:
        me = o.data.copy(); me.transform(o.matrix_basis); bm.from_mesh(me); bpy.data.meshes.remove(me)
    mat = objs[0].data.materials[0] if objs[0].data.materials else None
    out = from_bm(name, bm, mat, parent, smooth=False, props=props)
    for o in objs: bpy.data.objects.remove(o)
    return out

def orient(obj, pos_g, normal_g, spin=0.0):
    """Place a kit object (table along Blender +Z) at a glTF position with its table facing a glTF direction."""
    n = g2b(normal_g).normalized()
    q = Vector((0, 0, 1)).rotation_difference(n) @ Quaternion((0, 0, 1), spin)
    obj.matrix_basis = Matrix.Translation(g2b(pos_g)) @ q.to_matrix().to_4x4()
    return obj

def revolve(name, profile, mat, segments=192, parent=head, smooth=True, cap_top=False, cap_bottom=False, flip=False):
    """Surface of revolution about the glTF z axis (the dial axis) from (r, z) points, bottom to top."""
    verts, faces = [], []
    for r, z in profile:
        for k in range(segments):
            a = TAU * k / segments; verts.append(g2b((r * math.cos(a), r * math.sin(a), z)))
    n = len(profile)
    for i in range(n - 1):
        for k in range(segments):
            a, b = i * segments + k, i * segments + (k + 1) % segments
            faces.append((a + segments, b + segments, b, a) if flip else (a, b, b + segments, a + segments))
    if cap_top: verts.append(g2b((0, 0, profile[-1][1]))); c = len(verts) - 1; faces += [((n - 1) * segments + k, (n - 1) * segments + (k + 1) % segments, c) for k in range(segments)]
    if cap_bottom: verts.append(g2b((0, 0, profile[0][1]))); c = len(verts) - 1; faces += [((k + 1) % segments, k, c) for k in range(segments)]
    return add(name, verts, faces, mat, parent, smooth)

def rounded_box(size, bevel, M_g):
    """bmesh rounded box of size (sx, sy, sz) in its own frame, mapped by a glTF 4x4 (columns: x, y, z axes, origin)."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect='EDGES', profile=0.5)
    for v in bm.verts:
        p = M_g @ Vector((v.co.x, v.co.y, v.co.z)); v.co = g2b(p)
    return bm

def pave_carrier(name, records, parent, extra=None):
    """A 'Pavé ·' node: one small stone mesh plus the layout of every stone, in the parent's glTF coordinates."""
    data = b''.join(struct.pack('<8f', *r) for r in records)
    s = kit.round_brilliant(name + ' stone', 0.5, DIAMOND); bpy.context.scene.collection.objects.link(s)
    s.parent = parent
    s.name = name
    for k, v in {'ames_optical_mode': 'closed-dielectric-visual', 'ames_gemstone_id': 'stone-diamond', 'ames_pave': True,
                 'ames_pave_layout': base64.b64encode(data).decode()}.items(): s[k] = v
    for k, v in (extra or {}).items(): s[k] = v
    gem = (extra or {}).get('ames_gemstone_id', '')
    if gem.startswith('house-'):                     # coloured pavé: its own material, given its colour after export
        s.data.materials.clear(); s.data.materials.append(bpy.data.materials.get(gem) or material(gem, (0.99, 1, 1), 0, 0.012))
    return s

def pave_record(pos_g, normal_g, diameter):
    n = Vector(normal_g).normalized(); q = Vector((0, 1, 0)).rotation_difference(n)   # stone table is +Y
    return (pos_g[0], pos_g[1], pos_g[2], q.x, q.y, q.z, q.w, diameter)

# --- squircle geometry (the square case is a superellipse, exponent N) ----------------------------------------------
N = NEW['n'] if NEW else 6.0
def sq(a, h):
    c, s = math.cos(a), math.sin(a)
    return (h * math.copysign(abs(c) ** (2 / N), c), ASP * h * math.copysign(abs(s) ** (2 / N), s))
def sq_normal(x, y):
    nx, ny = math.copysign(abs(x) ** (N - 1), x), math.copysign(abs(y / ASP) ** (N - 1), y) / ASP; l = math.hypot(nx, ny) or 1
    return nx / l, ny / l
def sq_radius(a, h):
    return h / (abs(math.cos(a)) ** N + abs(math.sin(a) / ASP) ** N) ** (1 / N)
def inside_sq(x, y, h): return (abs(x) / h) ** N + (abs(y) / (ASP * h)) ** N < 1
def loft(name, profile, mat, segments=256, parent=head, smooth=True, flip=False):
    """Like revolve, but round a superellipse: profile is (half-size h, z), bottom to top."""
    verts, faces = [], []
    for h, z in profile:
        for k in range(segments):
            x, y = sq(TAU * k / segments, h); verts.append(g2b((x, y, z)))
    for i in range(len(profile) - 1):
        for k in range(segments):
            a, b = i * segments + k, i * segments + (k + 1) % segments
            faces.append((a + segments, b + segments, b, a) if flip else (a, b, b + segments, a + segments))
    return add(name, verts, faces, mat, parent, smooth)
def along(h, spacing, phase=0.0):
    """Points spaced evenly by arc length round the superellipse of half-size h: (x, y, nx, ny, u)."""
    dense = [sq(TAU * k / 4000, h) for k in range(4001)]
    if N >= 6:                                           # a squarer case: walked by true angle, so no side is left with a gap
        dense = [(sq_radius(TAU * k / 4000, h) * math.cos(TAU * k / 4000), sq_radius(TAU * k / 4000, h) * math.sin(TAU * k / 4000)) for k in range(4001)]
    acc = [0.0]
    for k in range(4000): acc.append(acc[-1] + math.dist(dense[k], dense[k + 1]))
    total = acc[-1]; n = max(1, round(total / spacing)); out, j = [], 0
    for m in range(n):
        target = (m + phase) / n * total
        while acc[j + 1] < target: j += 1
        x, y = dense[j]; nx, ny = sq_normal(x, y); out.append((x, y, nx, ny, j / 4000 * TAU))
    return out

# --- the case ---------------------------------------------------------------------------------------------------
H = 18.0
loft('Case and lugs', [(14.5, 0.0), (16.6, 0.3), (17.5, 1.0), (18.0, 2.2), (18.05, 7.2), (17.9, 8.2), (17.5, 8.8), (17.0, 9.0)], POLISHED)
# screw-down case back: a brushed domed round centre in a polished stepped square ring (notches and engraving below)
revolve('Case back', [(0.0, -0.9), (6.0, -0.87), (10.0, -0.78), (12.4, -0.6)], POLISHED)   # bright polished white gold
revolve('Case back ring', [(12.4, -0.6), (13.0, -0.55), (13.2, -0.34), (13.9, -0.25)], POLISHED)
loft('Case back frame', [(13.9, -0.25), (14.5, 0.0)], POLISHED)
_cv, _cf, _n = [], [], 256                                    # flat polished plate from the round ring to the square frame
for k in range(_n):
    a = TAU * k / _n; x, y = sq(a, 13.9); _cv += [g2b((13.9 * math.cos(a), 13.9 * math.sin(a), -0.25)), g2b((x, y, -0.25))]
_cf = [(2 * k, 2 * ((k + 1) % _n), 2 * ((k + 1) % _n) + 1, 2 * k + 1) for k in range(_n)]
add('Case back plate', _cv, _cf, POLISHED, head, smooth=False)
loft('Bezel', [(12.85, 8.6), (12.9, 9.6), (13.2, 10.2), (15.6, 10.5), (16.9, 10.3), (17.4, 9.6), (17.2, 8.8)], POLISHED)

# braided frame: two polished strands twisting round each other along the bezel's outer edge, a stone on every crest
HB, ZB, K, AMP = 16.25, 10.95, 26, 0.5
strands, braid_stones = [], []
for i in range(0 if NEW else 2):
    # walked by true length round the case (19 Dec 2026): by angle alone the twists bunched in the corners and ran flat at 12, 3, 6 and 9
    walk = [(x, y, nx, ny) for x, y, nx, ny, _ in along(HB, .06, 0)]; pts = []
    for k, (x, y, nx, ny) in enumerate(walk[::3]):
        ph = K * TAU * (3 * k / len(walk)) + i * math.pi
        d, z = AMP * math.cos(ph), ZB + AMP * math.sin(ph)
        pts.append(g2b((x + nx * d, y + ny * d, z)))
    o = kit.sweep(f'braid strand {i}', pts, 0.62, POLISHED, sides=10, closed=True)
    if o.name not in bpy.context.scene.collection.objects: bpy.context.scene.collection.objects.link(o)
    strands.append(o)
    for m in range(K):                                           # crest of this strand: ph = pi/2 + 2 pi m
        x, y = walk[round((math.pi / 2 + TAU * m - i * math.pi) / K / TAU * len(walk)) % len(walk)][:2]
        braid_stones.append(pave_record((x, y, ZB + AMP + 0.55), (0, 0, 1), 1.05))
if strands: merge(strands, 'Braided frame', head)
if braid_stones: pave_carrier('Pavé · braid', braid_stones, head, None if ICED else {'ames_band_gem': True})

def step_cut(name, w, l, mat):
    """An emerald cut w by l mm, table along +Z, its length along +Y: cropped corners, three steps above and below."""
    c = .24 * w; verts, faces = [], []
    rings = [(.66, .155), (.84, .10), (1.0, .03), (1.0, -.03), (.78, -.24), (.50, -.41), (.16, -.53)]
    for k, z in rings:
        ix = w / 2 * (1 - k); hw, hl, cc = w / 2 - ix, l / 2 - ix, c * k                  # every step drawn in by the same amount
        verts += [Vector(q) for q in ((hw, -hl + cc, z * w), (hw, hl - cc, z * w), (hw - cc, hl, z * w), (-hw + cc, hl, z * w), (-hw, hl - cc, z * w), (-hw, -hl + cc, z * w), (-hw + cc, -hl, z * w), (hw - cc, -hl, z * w))]
    for i in range(len(rings) - 1):
        faces += [((i + 1) * 8 + k, (i + 1) * 8 + (k + 1) % 8, i * 8 + (k + 1) % 8, i * 8 + k) for k in range(8)]
    faces += [tuple(range(8)), tuple((len(rings) - 1) * 8 + k for k in range(7, -1, -1))]
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.validate(); me.materials.append(mat)
    for p_ in me.polygons: p_.use_smooth = False
    return me
def main_stone(o, name, cut=None):
    o.parent = head; o['ames_gemstone_id'] = 'stone-diamond'; o['ames_band_gem'] = True; o.name = name
    if cut: o['ames_cut'] = cut
bezel_main = 0
if NEW and NEW['bezel'] == 'brilliants':           # large round stones on shared prongs, round the oval
    prongs = []
    for k, (x, y, nx, ny, _) in enumerate(along(15.15, 3.42, .5)):
        st = kit.round_brilliant(f'bezel {k}', 1.56, ACCENT); bpy.context.scene.collection.objects.link(st)
        orient(st, (x, y, 10.95), (nx * .12, ny * .12, 1), spin=k * .3); main_stone(st, f'Accent bezel stone {k + 1}', 'round'); bezel_main += 1
    for x, y, nx, ny, _ in along(15.15, 3.42, 1.0):
        for d in (-1.25, 1.25):
            pr = kit.sphere('prong', .36, g2b((x + nx * d, y + ny * d, 11.0)), POLISHED, segments=12, rings=8)
            if pr.name not in bpy.context.scene.collection.objects: bpy.context.scene.collection.objects.link(pr)
            prongs.append(pr)
    merge(prongs, 'Bezel prongs', head)
if NEW and NEW['bezel'] in ('baguettes', 'ends'):   # emerald cuts side by side between two polished rails, pointing to the dial
    me = step_cut('Emerald cut', 2.5, 3.1, ACCENT)
    for x, y, nx, ny, _ in along(15.1, 2.66, .5):
        if NEW['bezel'] == 'ends' and abs(ny) < .8: continue                              # the Deco: across the top and the foot only
        st = bpy.data.objects.new('stone', me); bpy.context.scene.collection.objects.link(st); bezel_main += 1
        X, Y, Z = Vector((ny, -nx, 0)), Vector((nx, ny, 0)), Vector((0, 0, 1)); st.matrix_basis = Matrix.Translation(g2b((x, y, 10.75))) @ Matrix([g2b(X), g2b(Y), g2b(Z)]).transposed().to_4x4()
        main_stone(st, f'Accent bezel stone {bezel_main}')
    for nm, hh in (('inner', 13.35), ('outer', 16.85)):
        o = kit.sweep(f'Bezel rail {nm}', [g2b((*sq(TAU * k / 360, hh), 10.72)) for k in range(360)], .34, POLISHED, sides=12, closed=True)
        if o.name not in bpy.context.scene.collection.objects: bpy.context.scene.collection.objects.link(o)
        o.parent = head

# inner pavé band on the bezel slope, two rows
band = []
rows_in = {None: ((13.75, 10.33, 0.0), (14.95, 10.47, 0.5)), 'brilliants': (), 'baguettes': (), 'ends': ((13.95, 10.40, 0.0), (15.05, 10.52, 0.5), (16.15, 10.46, 0.0)),
           'plain': (),
           'snow': ((13.75, 10.36, 0.0), (14.85, 10.50, 0.5), (15.95, 10.48, 0.0))}[NEW['bezel'] if NEW else None]
for h, z, ph in rows_in:
    for x, y, nx, ny, _ in along(h, 1.1, ph):
        if NEW and NEW['bezel'] == 'ends' and abs(ny) >= .8: continue                     # the emerald cuts lie there
        band.append(pave_record((x, y, z), (-nx * 0.12, -ny * 0.12, 1), 1.0))
if band: pave_carrier('Pavé · bezel', band, head)

# iced flanks: three rows down every side, clear of the crown
CROWN_Z = 4.9
flank = []
PLAIN = bool(NEW) and NEW['bezel'] == 'plain'
for row, z in enumerate(() if PLAIN else (3.2, 4.9, 6.6)):
    for x, y, nx, ny, _ in along(18.06, 1.38, 0.5 * row):
        if x > 0 and abs(y) < 3.4 and abs(z - CROWN_Z) < 3.0: continue
        if abs(x) < 11.0 and abs(y) > (13.6 if N < 4 else 15) * ASP: continue                                # the end links at 12 and 6
        flank.append(pave_record((x + nx * 0.08, y + ny * 0.08, z), (nx, ny, 0), 1.28))
if flank: pave_carrier('Pavé · case side', flank, head, {'ames_gemstone_id': PINK} if ICED and not GEMMED else None)

# --- the dial --------------------------------------------------------------------------------------------------
Z_DIAL = 9.35                                          # just under the crystal: no deep well round the dial
loft('Dial', [(0.0, Z_DIAL), (12.9, Z_DIAL)], DIALBASE, flip=True)
NUMERALS = {12: 'XII', 1: 'I', 2: 'II', 3: 'III', 4: 'IIII', 5: 'V', 6: 'VI', 7: 'VII', 8: 'VIII', 9: 'IX', 10: 'X', 11: 'XI'}
def text_mesh(body, size, extrude):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = body; cu.size = size; cu.extrude = extrude; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
    ob = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(ob)
    dg = bpy.context.evaluated_depsgraph_get(); ev = ob.evaluated_get(dg); me = ev.to_mesh()
    verts = [v.co.copy() for v in me.vertices]; faces = [tuple(p.vertices) for p in me.polygons]
    ev.to_mesh_clear(); bpy.data.objects.remove(ob); bpy.data.curves.remove(cu)
    return verts, faces
nv, nf, centres = [], [], []
ARABIC = bool(NEW) and NEW['numerals'] == 'arabic'
if ARABIC: NUMERALS = {h: str(h) for h in range(1, 13)}
if NEW and NEW['numerals'] == 'sticks':              # polished batons, doubled at 12
    for hour in range(1, 13):
        a = math.pi / 2 - TAU * hour / 12; rr = sq_radius(a, 10.5) - .2; long = 2.9 if hour % 3 == 0 else 2.1
        for off in ((-.62, .62) if hour == 12 else (0,)):
            M_ = Matrix.Translation((rr * math.cos(a) - off * math.sin(a), rr * math.sin(a) + off * math.cos(a), Z_DIAL + .34)) @ Matrix.Rotation(a, 4, 'Z')
            from_bm(f'Dial baton {hour}{off}', rounded_box((long, .62, .44), .12, M_), POLISHED, head)
        centres.append((rr * math.cos(a), rr * math.sin(a), 1.85 if hour % 3 == 0 else 1.55))
    NUMERALS = {}
for hour, label in NUMERALS.items():
    a = math.pi / 2 - TAU * hour / 12
    r = sq_radius(a, 10.6) - (0.6 if hour % 3 else 0)
    if ARABIC: r = sq_radius(a, 8.0 if NEW.get('minutes') else 9.35)
    verts, faces = text_mesh(label, NEW['size'] if ARABIC else 2.0, 0.12)
    if ARABIC: verts = [Vector((v.x + d, v.y, v.z)) for v in verts for d in (0,)]
    rot = 0 if ARABIC else a - math.pi / 2; c, s = math.cos(rot), math.sin(rot); cx, cy = r * math.cos(a), r * math.sin(a)
    centres.append((cx, cy, 0.75 + 0.3 * len(label)))
    base = len(nv)
    for v in verts:
        nv.append(g2b((v.x * c - v.y * s + cx, v.x * s + v.y * c + cy, Z_DIAL + 0.28 + v.z)))
    nf += [tuple(i + base for i in f) for f in faces]
if NEW and NEW.get('minutes'):
    for hour in range(1, 13):
        a = math.pi / 2 - TAU * hour / 12; rr = sq_radius(a, 11.2); verts, faces = text_mesh(str(hour * 5), 1.15, .08); base = len(nv)
        nv += [g2b((v.x + rr * math.cos(a), v.y + rr * math.sin(a), Z_DIAL + .28 + v.z)) for v in verts]; nf += [tuple(i + base for i in f) for f in faces]
if nv: add('Dial numerals', nv, nf, LACQUER, head, smooth=False)
loft('Dial chapter ring', [(12.2, Z_DIAL + 0.1), (12.35, Z_DIAL + 0.32), (12.6, Z_DIAL + 0.32), (12.75, Z_DIAL + 0.1)], POLISHED)
dial_stones = []
pitch = 0.96
for j in range(-30, 31):
    for i in range(-30, 31):
        x = i * pitch + (j % 2) * pitch / 2; y = j * pitch * 0.866
        if not inside_sq(x, y, 11.75) or math.hypot(x, y) < 2.3: continue
        if any(math.hypot(x - cx, y - cy) < rr for cx, cy, rr in centres): continue
        if abs(x) < 3.6 and (4.0 < y < 8.2 or -6.2 < y < -4.5): continue          # the AMES and GABORONE cartouches
        if NEW and NEW['dial'] == 'pave': dial_stones.append(pave_record((x, y, Z_DIAL + 0.32), (0, 0, 1), 0.84))   # the iced dial is white lacquer
if dial_stones: pave_carrier('Pavé · dial', dial_stones, head)
revolve('Dial boss', [(2.2, Z_DIAL), (2.2, Z_DIAL + 0.25), (1.5, Z_DIAL + 0.4)], POLISHED, segments=64, cap_top=True)

# --- hands ---------------------------------------------------------------------------------------------------------
def hand_pivot(name, hand):
    """An empty at the dial centre that the viewer turns to the time; the hand's mesh hangs under it, so file
    compression (which moves a mesh node's origin) can never move the pivot off the centre."""
    pv = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(pv); pv.parent = head; pv['ames_watch_hand'] = hand
    return pv
def dauphine(name, length, width, tail, z, hand):
    verts = [g2b((0, length, z + 0.05)), g2b((width / 2, length * 0.18, z)), g2b((0, -tail, z + 0.05)), g2b((-width / 2, length * 0.18, z)),
             g2b((0, length * 0.18, z + 0.32)), g2b((0, length * 0.18, z - 0.12))]
    faces = [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (1, 0, 5), (2, 1, 5), (3, 2, 5), (0, 3, 5)]
    return add(name + ' mesh', verts, faces, POLISHED, hand_pivot(name, hand), smooth=False)
HH = dict(g2b=g2b, add=add, head=head, POLISHED=POLISHED, LACQUER=LACQUER)
WIDE = 1.85 if PLAIN else 1
parts.two_tone_hand(HH, 'Hour hand', 5.6 if PLAIN else 6.8, 1.7 * WIDE, 1.4, Z_DIAL + 0.5, 'hour')
parts.two_tone_hand(HH, 'Minute hand', 9.4 if PLAIN else 10.2, 1.45 * WIDE, 1.8, Z_DIAL + 0.75, 'minute')
sec = kit.sweep('Second hand', [g2b((0, -3.0, Z_DIAL + 1.0)), g2b((0, 10.6, Z_DIAL + 1.0))], 0.11, POLISHED, sides=6)
if sec.name not in bpy.context.scene.collection.objects: bpy.context.scene.collection.objects.link(sec)
sec.name = 'Second hand needle'; sec.parent = hand_pivot('Second hand', 'second')
cap = kit.sphere('Hand cap', 0.85, g2b((0, 0, Z_DIAL + 1.0)), POLISHED, segments=24, rings=10, scale=(1, 1, 0.4))
if cap.name not in bpy.context.scene.collection.objects: bpy.context.scene.collection.objects.link(cap)
cap.parent = head

# --- crystal and crown ---------------------------------------------------------------------------------------------
glass = loft('Watch glass', [(0.0, 10.8), (8.0, 10.75), (12.95, 10.55)], GLASS, flip=True)
glass['ames_glass'] = 'over-stones'
crown_v, crown_f, seg = [], [], 48
for x0, rr in [(17.8, 1.9), (18.6, 2.1), (18.9, 2.5), (21.4, 2.5), (21.75, 2.3), (21.9, 1.8)]:
    for k in range(seg):
        a = TAU * k / seg; crown_v.append(g2b((x0, rr * math.cos(a), CROWN_Z + rr * math.sin(a))))
for i in range(5):
    for k in range(seg): crown_f.append((i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k))
add('Crown', crown_v, crown_f, POLISHED, head, smooth=True)
cs = kit.round_brilliant('Crown diamond', 1.3, DIAMOND); bpy.context.scene.collection.objects.link(cs)
orient(cs, (21.95, 0, CROWN_Z), (1, 0, 0)); cs.parent = head; cs['ames_gemstone_id'] = 'stone-diamond'; cs['ames_cut'] = 'round'; cs['ames_band_gem'] = True
crown_pave = []
for ring, x0 in enumerate(() if PLAIN else (19.55, 20.75)):                          # two rings of melee round the crown barrel
    for k in range(18):
        a = TAU * (k + 0.5 * ring) / 18
        crown_pave.append(pave_record((x0, 2.55 * math.cos(a), CROWN_Z + 2.55 * math.sin(a)), (0, math.cos(a), math.sin(a)), 1.02))
for k in range(0 if PLAIN else 14):                                                 # and a halo on the case side round the crown tube
    a = TAU * k / 14
    crown_pave.append(pave_record((18.12, 3.05 * math.cos(a), CROWN_Z + 3.05 * math.sin(a)), (1, 0, 0), 1.0))
if crown_pave: pave_carrier('Pavé · crown', crown_pave, head, {'ames_gemstone_id': PINK} if ICED and not GEMMED else None)

H = dict(g2b=g2b, from_bm=from_bm, rounded_box=rounded_box, pave_record=pave_record, text_mesh=text_mesh, add=add,
         POLISHED=POLISHED, SATIN=SATIN, ENGRAVE=ENGRAVE, LACQUER=LACQUER, ACCENT=ACCENT, head=head, root=root, kit=kit, orient=orient, merge=merge)
# the house mark: AMES on a black lacquer cartouche below 12, GABORONE above 6
parts.house_mark(H, 3.6 if PLAIN else 5.6, Z_DIAL + 0.05, size=1.35, sub='GABORONE  ·  AUTOMATIC' if not PLAIN else 'GABORONE', sub_y=-3.6 if PLAIN else -6.2, name_mat=LACQUER)   # printed on white, every variant

# --- the wrist loop: end links and bracelet ------------------------------------------------------------------------------
# Inside of the bracelet: an ellipse in the glTF y-z plane through the case back (z = 0) at 12 o'clock's foot.
A, B = 31.0, 24.0                                     # half height and half depth of the wrist opening
def loop_point(t, out=0.0):
    """Point on the wrist loop (t = 0 under the case), pushed `out` mm outward, with its tangent and outward normal."""
    y, z = A * math.sin(t), -B + B * math.cos(t)
    ty, tz = A * math.cos(t), -B * math.sin(t); tl = math.hypot(ty, tz); ty, tz = ty / tl, tz / tl
    ny, nz = tz * -1, ty                             # outward normal (rotate the tangent)
    if ny * y + nz * (z + B) < 0: ny, nz = -ny, -nz
    return Vector((0, y + ny * out, z + nz * out)), Vector((0, ty, tz)), Vector((0, ny, nz))
def arc_param(length_mm, start):
    t, acc, dt = start, 0.0, 0.0005
    while acc < length_mm: p0, _, _ = loop_point(t); p1, _, _ = loop_point(t + dt); acc += (p1 - p0).length; t += dt
    return t

T_LUG = NEW['lug'] if NEW else 0.86 if VARIANT == 'slim' else 0.75 if ICED else 0.66                                          # the bracelet starts close under the case edge: a short end link

# the bracelet: tapering from the case to the clasp, thin crisp links (ames_watch_parts.bracelet)
GEM_OF = {'pink': PINK, 'yellow': YELLOW, 'white': None, 'feature': None}
carrier = lambda name, recs, parent, colour: pave_carrier(name, recs, parent, {'ames_gemstone_id': GEM_OF[colour]} if GEM_OF[colour] else {'ames_band_gem': True} if colour == 'feature' else None)
if GEMMED:   # all white; the centre columns are the main stones a gemstone takes
    BR = parts.bracelet(H, loop_point, arc_param, T_LUG, colour_of=lambda i, side: 'feature' if side == 0 else 'white', centre='pave', pave_carrier=carrier)
elif ICED:   # every row pavé, the rows in turn pink, white and yellow, as the house's iced watch
    BR = parts.bracelet(H, loop_point, arc_param, T_LUG, colour_of=lambda i, side: ('pink', 'white', 'yellow')[i % 3], centre='pave', pave_carrier=carrier)
else:
    BR = parts.bracelet(H, loop_point, arc_param, T_LUG, pave_carrier=carrier)
rows, accent_stones, link_stones = BR['rows'], BR['accents'], [None] * sum(BR['stones'].values())

# solid end links: the case flows straight into the bracelet (no open lugs), paved on top
def row_frame(tm):
    c, tan, nrm = loop_point(tm, BR['link_half_height'])
    return Matrix(((1, tan.x, nrm.x, c.x), (0, tan.y, nrm.y, c.y), (0, tan.z, nrm.z, c.z), (0, 0, 0, 1)))
end_stones = parts.end_links(H, lambda x: ASP * max(0.0, 18.0 ** N - abs(x) ** N) ** (1 / N), [(row_frame(rows[0]), -1), (row_frame(rows[-1]), 1)], (6.9 - 0.45) / 2,
                           width=20.1 * BR['width_at'](rows[0]), link_half_height=BR['link_half_height'],
                           carry=[(BR['links'][0], BR['frames'][0]), (BR['links'][-2], BR['frames'][-1])])
for _k, (_link, _recs) in enumerate(end_stones): pave_carrier(f'Pavé · end link {_k + 1}', _recs, _link, {'ames_gemstone_id': PINK} if ICED and not GEMMED else None)
end_stones = [r for _, recs in end_stones for r in recs]

# the case back's engraving and grip notches
parts.screw_back_engraving(H, 'HOUSEofAMES  ·  MADE TO ORDER  ·  SAPPHIRE CRYSTAL  ·  5 ATM  ·  ', 'HOUSEofAMES', 'AMES ICED  ·  GABORONE' if VARIANT == 'iced' else 'AMES  ·  GABORONE' if GEMMED else f"{NEW['code']}  ·  {NEW['name'].upper()}" if NEW else 'W2  ·  THE SQUARE BOUTIQUE',
                           10.75, -0.76, -0.9, 12.75, -0.32)
root['ames_design'] = {'code': NEW['code'] if NEW else VARIANT.upper() or 'W2', 'name': NEW['name'] if NEW else {'iced': 'AMES iced watch', 'rect': 'AMES rectangle', 'slim': 'AMES slim rectangle'}.get(VARIANT, 'The Square Boutique'), 'case_mm': [36.1, round(36.1 * ASP, 1)], 'bracelet_rows': len(rows),
                       'stones': {'bezel': bezel_main, 'bracelet_centre': len(accent_stones), 'pave': len(braid_stones) + len(band) + len(flank) + len(dial_stones) + len(crown_pave) + len(end_stones) + len(link_stones), 'crown': 1}}
print('rows', len(rows), 'pave braid/band/flank/dial/crown', len(braid_stones), len(band), len(flank), len(dial_stones), len(crown_pave), 'end/links', len(end_stones), len(link_stones), 'accent', len(accent_stones))

for o in bpy.data.objects:                                  # every authored stone: the studio gem renderer
    if o.get('ames_gemstone_id') and not o.get('ames_pave'): o['ames_optical_mode'] = 'closed-dielectric-visual'
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_extras=True, export_apply=True, export_yup=True, use_selection=False)
print('wrote', OUT)
