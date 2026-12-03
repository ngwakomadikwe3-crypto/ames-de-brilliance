"""Watch parts shared by the house design watches (W1, W2): the solid end links that join the case to the bracelet,
a screw-down case back with engraving, and a deployant clasp cover.

Each builder takes `h`, the calling script's helpers and materials (glTF frame: dial +Z, 12 o'clock at +Y, mm):
  g2b, from_bm, rounded_box, pave_record, text_mesh, add,
  POLISHED, SATIN, ENGRAVE (materials), head (the 'Watch head' object).
"""
import math
import bmesh
from mathutils import Matrix, Vector

TAU = math.tau


def end_links(h, wall_y, rows_frames, half_pitch, width=20.1, z_lo=0.6, z_hi=7.0, link_half_height=1.65):
    """One solid end link at 12 and one at 6: the hull of a rounded section inside the case wall and the near face of
    the first / last bracelet row, as wide as the bracelet. Its top carries three rows of pavé where it shows outside
    the case. Returns the pavé records (glTF, in the head's frame).

    wall_y(x): the case wall's y at x (positive half). rows_frames: [(M, sign)] for the 12 o'clock row (sign -1: its
    face toward the case is local -y) and the 6 o'clock row (sign +1)."""
    g2b = h['g2b']
    hw = width / 2
    yc = wall_y(hw) - 0.35                                    # the case-side section sits just inside the wall
    bm, stones = bmesh.new(), []
    for (M, sgn), sy in zip(rows_frames, (1, -1)):
        pts = []
        def rounded(cx, cz, ax, az, r, emit):
            for k in range(24):                               # a rounded rectangle, 6 points per corner
                q = k // 6; a = (q + (k % 6) / 5) * TAU / 4
                ox = (ax - r) * (1 if q in (0, 3) else -1); oz = (az - r) * (1 if q in (0, 1) else -1)
                emit(cx + ox + r * math.cos(a), cz + oz + r * math.sin(a))
        rounded(0, (z_lo + z_hi) / 2, hw, (z_hi - z_lo) / 2, 1.2, lambda x, z: pts.append(Vector((x, sy * yc, z))))
        rounded(0, 0, hw, link_half_height, 0.6, lambda x, z: pts.append(M @ Vector((x, sgn * half_pitch, z))))
        vs = [bm.verts.new(g2b(p)) for p in pts]
        hull = bmesh.ops.convex_hull(bm, input=vs)
        bmesh.ops.delete(bm, geom=[g for g in hull['geom_interior'] + hull['geom_unused'] if isinstance(g, bmesh.types.BMVert)], context='VERTS')
        # pavé on the sloping top, only where it is outside the case: a full field, stone beside stone
        span = (M @ Vector((0, sgn * half_pitch, link_half_height)) - Vector((0, sy * yc, z_hi))).length
        rows = max(4, int(span / 1.42)); cols = max(6, int((width - 1.6) / 1.52))
        for r in range(rows):
            u = (r + 0.5) / rows
            for k in range(cols):
                x = (k - (cols - 1) / 2) * 1.52 + (0.38 if r % 2 else 0)
                if abs(x) > hw - 0.9: continue
                a = Vector((x, sy * yc, z_hi)); b = M @ Vector((x, sgn * half_pitch, link_half_height))
                p = a + (b - a) * u
                if abs(p.y) < wall_y(abs(x)) - 1.6: continue          # only stones deep inside the case are left out
                d = (b - a).normalized(); n = d.cross(Vector((1, 0, 0))).normalized()
                if n.z + 0.3 * sy * n.y < 0: n = -n
                stones.append(h['pave_record'](tuple(p - n * 0.15), tuple(n), 1.4))
    h['from_bm']('End links', bm, h['SATIN'], h['head'], smooth=False)
    return stones


def _glyphs(h, text, size, extrude=0.05):
    """Per character: (verts, faces, advance)."""
    out = []
    for ch in text:
        if ch == ' ':
            out.append(([], [], size * 0.38)); continue
        v, f = h['text_mesh'](ch, size, extrude)
        xs = [p.x for p in v] or [0]
        w = max(xs) - min(xs); cx = (max(xs) + min(xs)) / 2
        out.append(([Vector((p.x - cx, p.y, p.z)) for p in v], f, w))
    return out


def engrave_ring(h, text, radius, z, size, mat):
    """Text round a circle on the case back, reading clockwise from the top as seen from behind, tops outward."""
    g2b = h['g2b']; glyphs = _glyphs(h, text, size)
    total = sum(w for _, _, w in glyphs); gap = max(0.0, (TAU * radius - total) / len(glyphs))
    nv, nf, s = [], [], 0.0
    for verts, faces, w in glyphs:
        theta = math.pi / 2 - (s + w / 2) / radius; s += w + gap   # back view: clockwise from the top
        if not verts: continue
        rot = theta - math.pi / 2; c, si = math.cos(rot), math.sin(rot); X0, Y0 = radius * math.cos(theta), radius * math.sin(theta)
        base = len(nv)
        for p in verts:
            X = p.x * c - p.y * si + X0; Y = p.x * si + p.y * c + Y0
            nv.append(g2b((-X, Y, z - p.z)))                     # back view X is glTF -x; engraving faces -z
        nf += [tuple(i + base for i in f) for f in faces]
    return nv, nf


def engrave_line(h, text, y, z, size):
    g2b = h['g2b']; glyphs = _glyphs(h, text, size)
    total = sum(w for _, _, w in glyphs) + 0.08 * size * (len(glyphs) - 1)
    nv, nf, X = [], [], -total / 2
    for verts, faces, w in glyphs:
        base = len(nv)
        for p in verts: nv.append(g2b((-(X + w / 2 + p.x), y + p.y, z - p.z)))
        nf += [tuple(i + base for i in f) for f in faces]
        X += w + 0.08 * size
    return nv, nf


def screw_back_engraving(h, ring_text, title, subtitle, ring_radius, ring_z, centre_z, notch_radius, notch_z):
    """The engraving and grip notches of a screw-down case back (the surfaces themselves come from the caller)."""
    nv, nf = engrave_ring(h, ring_text, ring_radius, ring_z, 0.82, h['ENGRAVE'])
    for text, y, size in ((title, 1.15, 1.55), (subtitle, -1.35, 0.95)):
        v, f = engrave_line(h, text, y, centre_z, size)
        base = len(nv); nv += v; nf += [tuple(i + base for i in ff) for ff in f]
    h['add']('Case back engraving', nv, nf, h['ENGRAVE'], h['head'], smooth=False)
    bm = bmesh.new()                                           # twelve grip notches round the ring
    for k in range(12):
        a = TAU * (k + 0.5) / 12
        M = Matrix(((math.cos(a), -math.sin(a), 0, notch_radius * math.cos(a)), (math.sin(a), math.cos(a), 0, notch_radius * math.sin(a)), (0, 0, 1, notch_z), (0, 0, 0, 1)))
        part = h['rounded_box']((1.35, 1.0, 0.24), 0.08, M)
        me = __import__('bpy').data.meshes.new('n'); part.to_mesh(me); part.free(); bm.from_mesh(me); __import__('bpy').data.meshes.remove(me)
    h['from_bm']('Case back notches', bm, h['ENGRAVE'], h['head'], smooth=False)


def clasp_cover(h, M, width, length, thickness):
    """The deployant clasp row: a brushed cover, polished push buttons each side and the house name engraved on top.
    M: the row's frame (x across the bracelet, y along it, z outward). Returns bmesh parts to merge with the links."""
    parts = [h['rounded_box']((width, length, thickness), 0.5, M)]
    buttons = bmesh.new()
    for sx in (-1, 1):
        b = h['rounded_box']((0.9, length * 0.42, thickness * 0.55), 0.3, M @ Matrix.Translation((sx * (width / 2 + 0.3), 0, 0)))
        me = __import__('bpy').data.meshes.new('b'); b.to_mesh(me); b.free(); buttons.from_mesh(me); __import__('bpy').data.meshes.remove(me)
    h['from_bm']('Clasp push buttons', buttons, h['POLISHED'], h['root'], smooth=True)
    glyphs = _glyphs(h, 'HOUSEofAMES', 1.35)
    total = sum(w for _, _, w in glyphs) + 0.1 * (len(glyphs) - 1)
    nv, nf, X = [], [], -total / 2
    for verts, faces, w in glyphs:
        base = len(nv)
        for p in verts: nv.append(h['g2b'](tuple(M @ Vector((-(X + w / 2 + p.x), -p.y, thickness / 2 + p.z)))))   # upright seen from behind, 12 up
        nf += [tuple(i + base for i in f) for f in faces]
        X += w + 0.1
    h['add']('Clasp engraving', nv, nf, h['ENGRAVE'], h['root'], smooth=False)
    return parts


# --- the bracelet ------------------------------------------------------------------------------------------------------
def crisp_box(h, size, bevel, M, segments=3):
    """A link: a box with small, round-profiled edges (a fine bracelet, not a soft block), mapped by a glTF 4x4."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=segments, affect='EDGES', profile=0.5)
    for v in bm.verts:
        crown = 0.18 * size[2] * max(0.0, 1 - (2 * v.co.x / size[0]) ** 2) if v.co.z > 0 else 0.0   # a gently domed top
        v.co = h['g2b'](M @ Vector((v.co.x, v.co.y, v.co.z + crown)))
    return bm


def bracelet(h, loop_point, arc_param, t_lug, pitch=6.9, taper=0.18, colour_of=None, centre='stone'):
    """The house iced bracelet, closed round the wrist: per row a centre link (one large stone in four prongs, or pavé)
    between two pavé side links, tapering from the case (20 mm) to the deployant clasp (about 16.4 mm), in thin links
    (2.6 mm centre, 2.35 mm sides) with crisp domed tops and brushed undersides. colour_of(row, side) names the pavé
    colour of a side link ('white' by default). Builds the links, prongs and accent stones; returns
    {'rows', 'width_at', 'stones': {colour: [records]}, 'accents': [...], 'clasp_frame'}."""
    kit, g2b, pave_record = h['kit'], h['g2b'], h['pave_record']
    HC, HS = 2.6, 2.35
    width_at = lambda t: 1 - taper * math.sin(t / 2) ** 2           # 1 at the case, 1 - taper at the clasp
    rows, t = [], t_lug
    while True:
        t_next = arc_param(pitch, t)
        if t_next > TAU - t_lug - 0.02: break
        rows.append((t + t_next) / 2); t = t_next
    back = min(range(len(rows)), key=lambda i: abs(rows[i] - math.pi))
    links, prongs, accents, stones, clasp_frame = [], [], [], {}, None
    for i, tm in enumerate(rows):
        f = width_at(tm)
        c, tan, nrm = loop_point(tm, HC / 2)
        M = Matrix(((1, tan.x, nrm.x, c.x), (0, tan.y, nrm.y, c.y), (0, tan.z, nrm.z, c.z), (0, 0, 0, 1)))
        if i == back:                                               # deployant clasp: brushed cover, push buttons, engraved
            clasp_frame = M; links.extend(clasp_cover(h, M, 20.0 * f, pitch - 0.4, HC)); continue
        links.append(crisp_box(h, (7.0 * f, pitch - 0.22, HC), 0.42, M))
        # underneath, the row is one solid brushed link (as on a real bracelet): the wrist sees seams only between rows
        links.append(crisp_box(h, (20.0 * f - 0.6, pitch - 0.22, 0.9), 0.3, M @ Matrix.Translation((0, 0, -HC / 2 + 0.45))))
        for sx in (-1, 1):
            links.append(crisp_box(h, (6.2 * f, pitch - 0.22, HS), 0.4, M @ Matrix.Translation((sx * 6.75 * f, 0, -(HC - HS) / 2))))
            key = colour_of(i, sx) if colour_of else 'white'
            for cx in (-2.19, -0.73, 0.73, 2.19):
                for cy in (-2.19, -0.73, 0.73, 2.19):
                    p = M @ Vector((sx * 6.75 * f + cx * f, cy, HS - HC / 2 + 0.1)); n = (M.to_3x3() @ Vector((0, 0, 1))).normalized()
                    stones.setdefault(key, []).append(pave_record(tuple(p), tuple(n), 1.3 * f))
        n = (M.to_3x3() @ Vector((0, 0, 1))).normalized()
        if centre == 'stone':
            s = kit.round_brilliant(f'accent {i}', 1.7, h['ACCENT']); __import__('bpy').context.scene.collection.objects.link(s)
            h['orient'](s, tuple(M @ Vector((0, 0, HC / 2 + 0.32))), tuple(n), spin=i * 0.4)
            s.parent = h['root']; s['ames_gemstone_id'] = 'stone-diamond'; s['ames_cut'] = 'round'; s.name = f'Accent stone {i + 1}'; accents.append(s)
            for px in (-1, 1):
                for py in (-1, 1):
                    pr = kit.sphere(f'link prong {i}{px}{py}', 0.36, g2b(tuple(M @ Vector((px * 1.52, py * 1.52, HC / 2 + 0.42)))), h['POLISHED'], segments=10, rings=6)
                    if pr.name not in __import__('bpy').context.scene.collection.objects: __import__('bpy').context.scene.collection.objects.link(pr)
                    prongs.append(pr)
        else:                                                       # a pavé centre link: three columns
            key = colour_of(i, 0) if colour_of else 'white'
            for cx in (-1.75, 0.0, 1.75):
                for cy in (-2.25, -0.75, 0.75, 2.25):
                    stones.setdefault(key, []).append(pave_record(tuple(M @ Vector((cx * f, cy, HC / 2 + 0.1))), tuple(n), 1.42 * f))
    bm = bmesh.new()
    for lb in links:
        me = __import__('bpy').data.meshes.new('tmp'); lb.to_mesh(me); lb.free(); bm.from_mesh(me); __import__('bpy').data.meshes.remove(me)
    h['from_bm']('Bracelet links', bm, h['SATIN'], h['root'], smooth=True)
    if prongs: h['merge'](prongs, 'Bracelet prongs', h['root'])
    return {'rows': rows, 'width_at': width_at, 'stones': stones, 'accents': accents, 'clasp_frame': clasp_frame, 'link_half_height': HC / 2}


# --- the dial: the house mark and the date ------------------------------------------------------------------------------
def house_mark(h, y, z, size=1.45, sub='GABORONE', sub_y=None, ink=None, plaque=None, name_mat=None):
    """The house's name on the dial: a small diamond mark over AMES in applied polished letters, and a line of print
    (sub) lower down. ink: the print colour (default black lacquer). plaque: a material for a small lacquered
    cartouche behind each, so the name reads on a pavé dial."""
    g2b = h['g2b']; ink = ink or h['LACQUER']
    def line(text, cy, sz, mat, raised, name):
        glyphs = _glyphs(h, text, sz, extrude=raised)
        total = sum(w for _, _, w in glyphs) + 0.16 * sz * (len(glyphs) - 1)
        nv, nf, X = [], [], -total / 2
        for verts, faces, w in glyphs:
            base = len(nv)
            for p in verts: nv.append(g2b((X + w / 2 + p.x, cy + p.y, z + 0.16 + p.z)))
            nf += [tuple(i + base for i in f) for f in faces]
            X += w + 0.16 * sz
        if plaque:
            pb = h['rounded_box']((total + sz * 0.9, sz * 1.45, 0.14), 0.06, Matrix.Translation((0, cy, z + 0.08)))
            h['from_bm'](name + ' cartouche', pb, plaque, h['head'], smooth=False)
        h['add'](name, nv, nf, mat, h['head'], smooth=False)
    line('AMES', y, size, name_mat or h['POLISHED'], 0.12, 'Dial name AMES')
    # the mark: a brilliant's outline (table, crown, pavilion to a point) in polished wire above the name
    w, top = size * 1.15, y + size * 1.35
    outline = [(-w / 2, top), (-w * 0.28, top + size * 0.32), (w * 0.28, top + size * 0.32), (w / 2, top), (0, top - size * 0.62)]
    mark = h['kit'].sweep('Dial mark', [g2b((x, yy, z + 0.22)) for x, yy in outline], 0.07, name_mat or h['POLISHED'], sides=6, closed=True)
    if mark.name not in __import__('bpy').context.scene.collection.objects: __import__('bpy').context.scene.collection.objects.link(mark)
    mark.parent = h['head']
    if sub: line(sub, sub_y if sub_y is not None else -y, size * 0.46, ink if not plaque else h['POLISHED'], 0.03, 'Dial print ' + sub.lower())


def date_wheel(h, x, y, z, size, mat):
    """The date in its window, always today's: all 31 numbers on one wheel; the viewers show only today's
    (each 'Date n' carries ames_date_digit = n, the wheel ames_watch_date)."""
    bpy = __import__('bpy')
    wheel = bpy.data.objects.new('Date wheel', None); bpy.context.scene.collection.objects.link(wheel); wheel.parent = h['head']; wheel['ames_watch_date'] = True
    for n in range(1, 32):
        v, f = h['text_mesh'](str(n), size, 0.04)
        o = h['add'](f'Date {n}', [h['g2b']((p.x + x, p.y + y - 0.02, z + p.z)) for p in v], f, mat, wheel, smooth=False)
        o['ames_date_digit'] = n
    return wheel


def two_tone_hand(h, name, length, width, tail, z, hand):
    """A faceted dauphine hand: one half polished, the other black lacquer, so it reads on pavé, white or dark dials
    alike. The pivot (an empty at the dial centre, ames_watch_hand) is what the viewers turn to the time."""
    bpy, g2b = __import__('bpy'), h['g2b']
    pv = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(pv); pv.parent = h['head']; pv['ames_watch_hand'] = hand
    tip, right, tl, left = (0, length, z + 0.05), (width / 2, length * 0.18, z), (0, -tail, z + 0.05), (-width / 2, length * 0.18, z)
    ridge, under = (0, length * 0.18, z + 0.3), (0, length * 0.18, z - 0.12)
    verts = [g2b(p) for p in (tip, right, tl, left, ridge, under)]
    h['add'](name + ' steel', verts, [(2, 3, 4), (3, 0, 4), (1, 0, 5), (2, 1, 5), (3, 2, 5), (0, 3, 5)], h['POLISHED'], pv, smooth=False)   # (not 'mesh': the studio would paint it navy)
    h['add'](name + ' lacquer', [g2b(p) for p in (tip, right, tl, ridge)], [(0, 1, 3), (1, 2, 3)], h['LACQUER'], pv, smooth=False)
    return pv
