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
        # pavé on the sloping top, only where it is outside the case
        for u in (0.22, 0.5, 0.78):
            for k in range(10):
                x = -8.55 + 1.9 * k
                a = Vector((x, sy * yc, z_hi)); b = M @ Vector((x, sgn * half_pitch, link_half_height))
                p = a + (b - a) * u
                if abs(p.y) < wall_y(abs(x)) + 0.9: continue
                d = (b - a).normalized(); n = d.cross(Vector((1, 0, 0))).normalized()
                if n.z + 0.3 * sy * n.y < 0: n = -n
                stones.append(h['pave_record'](tuple(p - n * 0.15), tuple(n), 1.45))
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
