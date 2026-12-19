# SPDX-License-Identifier: GPL-3.0-or-later
"""The new house designs (the owner, 19 Dec 2026: "build the best new designs"): current fine jewellery, built from
scratch on the order kit.

  east_west     The East West      an emerald cut turned along the finger's width, in a full bezel that flows out of the band
  dome_ring     The Dome           a bold domed ring that swells to the top, one stone in a heavy polished collar
  ridge_cuff    The Ridge Cuff     an open cuff, broad at the front, one soft ridge running across it from edge to edge
  dome_hoop     The Dome Hoops     hoops that swell at the front and taper to the ear, a fine wire closing the gap

Same conventions as pieces.py: millimetres, the finger or wrist along Y, the head up +Z; every build goes through the
casting checks. The Bold Chain, a linked necklace, is made by scripts/blender/create_bold_chain.py.
"""
import math

from mathutils import Matrix, Vector

from . import geom, jc
from .rules import uk_to_inner_diameter
from .young_and_golden import _moved, _probe, bezel_at, sweep_var

TAU = math.tau


def swelling_shank(b, width, thickness, power, style='comfort', segments=288, prof_n=48):
    """A shank that gathers its metal at the top: slim under the hand, swelling late (power > 1) toward 12 o'clock."""
    b.inner_d = uk_to_inner_diameter(b.spec['size']); r = b.inner_d / 2
    b.shank_w, b.shank_t = list(width), list(thickness)
    verts, faces, m = [], [], None
    for k in range(segments):
        a = TAU * k / segments; f = ((1 + math.cos(a)) / 2) ** power
        sec = geom.shank_profile(style, width[0] + (width[1] - width[0]) * f, thickness[0] + (thickness[1] - thickness[0]) * f, prof_n)
        m = len(sec); d = Vector((math.sin(a), 0, math.cos(a)))
        verts += [d * (r + rr) + Vector((0, y, 0)) for rr, y in sec]
    for k in range(segments):
        k2 = (k + 1) % segments
        faces += [(k * m + j, k * m + (j + 1) % m, k2 * m + (j + 1) % m, k2 * m + j) for j in range(m)]
    ob = geom.mesh_object('Shank', verts, faces, b.c_parts); ob['ames_inner_d'] = b.inner_d
    b.sprue_at = Vector((0, 0, -r - thickness[0]))
    return r + thickness[1]


def _hull(points):
    pts = sorted({(round(x, 4), round(y, 4)) for x, y in points})
    def half(seq):
        out = []
        for p in seq:
            while len(out) > 1 and (out[-1][0] - out[-2][0]) * (p[1] - out[-2][1]) - (out[-1][1] - out[-2][1]) * (p[0] - out[-2][0]) <= 1e-9:
                out.pop()
            out.append(p)
        return out[:-1]
    return half(pts) + half(pts[::-1])


def offset_rings(name, coll, core, sections, fan=9, closed_loop=True):
    """A wall round a convex outline: `core` is the outline drawn in, `sections` the wall's section [(offset from the
    core, z)]. Corners are rounded by the offset itself, so the wall is the same thickness all the way round.
    closed_loop: the section closes on itself (a wall); otherwise its two ends are capped (a solid plug)."""
    n = len(core); pts = []
    for i, p in enumerate(core):
        q0, q1 = core[i - 1], core[(i + 1) % n]
        a0 = math.atan2(-(p[0] - q0[0]), p[1] - q0[1]); a1 = math.atan2(-(q1[0] - p[0]), q1[1] - p[1])
        d = (a1 - a0) % TAU
        pts += [(p, a0 + d * k / (fan - 1)) for k in range(fan)]
    m, s = len(pts), len(sections)
    verts = [Vector((p[0] + math.cos(a) * off, p[1] + math.sin(a) * off, z)) for off, z in sections for p, a in pts]
    faces = [(j * m + i, j * m + (i + 1) % m, ((j + 1) % s) * m + (i + 1) % m, ((j + 1) % s) * m + i)
             for j in range(s if closed_loop else s - 1) for i in range(m)]
    if not closed_loop:
        faces += [tuple(range(m))[::-1], tuple((s - 1) * m + i for i in range(m))]
    return geom.mesh_object(name, verts, faces, coll)


def east_west(b):
    """The East West: the emerald cut lies across the finger, low, its girdle wrapped in a polished wall of one even
    thickness; the band broadens to meet it, so ring and setting read as one piece of metal."""
    r = b.rules; st = b.spec['stone']
    r_top = swelling_shank(b, (3.2, 8.6), (1.7, 3.1), 2.0)
    crown, pav, _ = _probe(st)
    girdle = max(r_top + 0.3, b.inner_d / 2 + 0.75 + pav)          # as low as the culet's clearance allows
    turn = Matrix.Translation((0, 0, girdle)) @ Matrix.Rotation(math.pi / 2, 4, 'Z')      # its length along the band's line
    g = jc.gem(st['cut'], st['stone'], float(st['size']), st.get('width'), matrix=turn, collection=b.c_gems, name='Centre stone')
    b.gems.append(g)
    hull = _hull([(p.x, p.y) for p in (g.matrix_world @ v.co for v in g.data.vertices)])
    inset = 1.2; core = _inset(hull, inset)
    lip = r.bezel_lip_set if b.spec.get('render') else r.bezel_lip_cast
    wall = 1.0; z0, z1 = r_top - 1.9, girdle + lip
    out = inset + r.seat_clearance + wall
    sec = geom.fillet_polygon([(0.35, z0), (out + 0.5, z0), (out, z1), (0.35, z1)], 0.38, n=8)   # eases out into the band
    offset_rings('Bezel', b.c_parts, core, sec)
    # the seat: straight above the girdle, drawing in under it to a ledge the stone bears on. Then a smaller opening
    # through to the finger for light, easing open there so its edge is never sharp or too thin to cast
    clear, floor = inset + 0.12, girdle - 2.0                       # (the rounded corners still clear the stone's)
    offset_rings('Seat', b.c_cut, core, [(0.35, floor), (0.35, girdle - 1.7), (clear, girdle - 0.12), (clear, z1 + 1.0)], closed_loop=False)
    r_in = b.inner_d / 2; light = [(1.5, -0.6), (1.5, 0.6), (-1.5, 0.6), (-1.5, -0.6)]
    offset_rings('Light opening', b.c_cut, light, [(1.75, r_in - 2.2), (0.8, r_in + 0.5), (0.8, floor + 0.2)], closed_loop=False)
    b.notes.append(f'east-west bezel: {wall:.2f} mm wall all round, {lip:.2f} mm lip above the girdle')
    return b.combine()


def _inset(poly, d):
    """A convex outline drawn in by d (its edges moved in, then met again)."""
    n = len(poly); lines = []
    for i in range(n):
        (x0, y0), (x1, y1) = poly[i], poly[(i + 1) % n]; L = math.hypot(x1 - x0, y1 - y0)
        nx, ny = -(y1 - y0) / L, (x1 - x0) / L
        if L > 0.05:
            lines.append((x0 + nx * d, y0 + ny * d, (x1 - x0) / L, (y1 - y0) / L))
    out = []
    for i in range(len(lines)):
        x0, y0, ax, ay = lines[i - 1]; x1, y1, bx, by = lines[i]; den = ax * by - ay * bx
        if abs(den) < 1e-6:
            continue
        t = ((x1 - x0) * by - (y1 - y0) * bx) / den
        out.append((x0 + ax * t, y0 + ay * t))
    return out


def dome_ring(b):
    """The Dome: a bold, generous ring. The band swells into a smooth dome and the stone sits down in it, inside a
    heavy rounded collar; nothing stands up to catch."""
    r_top = swelling_shank(b, (3.4, 11.0), (1.7, 3.7), 1.8)
    crown, pav, _ = _probe(b.spec['stone'])
    bezel_at(b, b.spec['stone'], Matrix.Translation((0, 0, r_top - pav + 0.1)), 'Centre stone', foot=0.0, wall=1.35)
    return b.combine()


def ridge_cuff(b):
    """The Ridge Cuff: open at the back, no clasp. Broad across the front and slim at the ends; one ridge runs across
    it on the slant, from one edge to the other, so the light breaks along a single line."""
    c = b.spec.get('cuff', {})
    rx, rz = float(c.get('inner_w', 60.0)) / 2, float(c.get('inner_h', 48.0)) / 2
    gap, broad, slim = float(c.get('gap', 26.0)), float(c.get('broad', 24.0)), float(c.get('slim', 9.0))
    base, ridge = float(c.get('thickness', 1.35)), float(c.get('ridge', 1.5))
    half = math.asin(min(.95, gap / 2 / rx)); a0, a1 = math.pi + half, TAU + math.pi - half
    N, M = 240, 96; verts, faces = [], []
    for i in range(N + 1):
        u = i / N; a = a0 + (a1 - a0) * u
        p = Vector((rx * math.sin(a), 0, rz * math.cos(a))); n = Vector((p.x / rx ** 2, 0, p.z / rz ** 2)).normalized()
        front = math.sin(math.pi * u) ** 1.6; k = min(u, 1 - u) / .07
        tip = 1.0 if k >= 1 else math.sqrt(max(0.0, 1 - (1 - k) ** 2)) * .8 + .2          # rounded ends
        hw = (slim + (broad - slim) * front) / 2 * tip; s0 = 1.7 * (u - .5) / .5           # where the ridge crosses
        s0 = max(-.96, min(.96, s0))
        for j in range(M):                                          # the outside is sampled to the ridge and on from it,
            H = M // 2; q = H // 2                                  # so its crest is one clean line of points
            if j < q:
                s = s0 + (1 - s0) * math.cos(math.pi / 2 * j / q)
            elif j < H:
                s = s0 - (1 + s0) * math.sin(math.pi / 2 * (j - q) / q)
            else:
                s = -math.cos(math.pi * (j - H) / H)
            e = math.sqrt(max(0.0, 1 - abs(s) ** 9))
            if j < H:
                d = (s - s0) / (1 - s0) if s > s0 else (s0 - s) / (1 + s0)      # hollow flanks either side of the crest
                h = base / 2 + e * (base / 2 + ridge * front * (1 - d) ** 1.7)
            else:
                h = base / 2 - e * base / 2                                       # smooth against the wrist
            verts.append(p + n * h + Vector((0, s * hw, 0)))
    for i in range(N):
        faces += [(i * M + j, i * M + (j + 1) % M, (i + 1) * M + (j + 1) % M, (i + 1) * M + j) for j in range(M)]
    faces += [tuple(range(M))[::-1], tuple(N * M + j for j in range(M))]
    geom.mesh_object('Cuff', verts, faces, b.c_parts)
    b.inner_d = None; b.sprue_at = Vector((0, 0, -rz))
    b.notes.append('open cuff, no clasp: slides on from the side; the ends are rounded')
    def rolled(q):                                                  # only the last 0.9 mm: the rest must stand the check
        a = math.atan2(q.x / rx, q.z / rz) % TAU; a = a if a >= a0 else a + TAU
        u = min(1.0, max(0.0, (a - a0) / (a1 - a0)))
        return abs(q.y) > (slim + (broad - slim) * math.sin(math.pi * u) ** 1.6) / 2 - 0.9 or min(u, 1 - u) < .012
    b.soft_zones.append((rolled, 'the cuff\'s rolled edges (rounded, by design)'))
    return b.combine()


def dome_hoop(b):
    """The Dome Hoops: a hoop that is fullest at the front and tapers to the ear, closed by a fine wire that hinges
    behind the lobe. Its plane is XZ, the ear at +Z, the fullness toward +X and below."""
    h = b.spec.get('hoop', {})
    R, w, t, fine = float(h.get('r', 8.2)), float(h.get('width', 7.2)) / 2, float(h.get('thickness', 3.8)) / 2, 0.75
    gap = math.radians(26); lean = math.radians(20)                 # the gap at the top; the fullness leans to the front
    n = 360
    def at(a, rad=R):
        return Vector((rad * math.sin(a), 0, rad * math.cos(a)))
    path = [at(gap / 2 + (TAU - gap) * i / n) for i in range(n + 1)]
    full = lambda u: max(0.0, math.cos((gap / 2 + (TAU - gap) * u - math.pi + lean) / 2)) ** 2.4
    def tip(u):                                                     # each end rounds in to the wire it meets
        k = min(u, 1 - u) * n * ((TAU - gap) * R / n) / 1.1
        return .62 if k <= 0 else 1.0 if k >= 1 else .62 + .38 * math.sqrt(1 - (1 - k) ** 2)
    sweep_var('Hoop', b.c_parts, path, lambda u: (fine + (w - fine) * full(u)) * tip(u), lambda u: (fine + (t - fine) * full(u)) * tip(u), lambda p: p.normalized(), sides=56)
    geom.sweep('Ear wire', b.c_parts, [at(-gap / 2 - .14 + (gap + .28) * i / 16) for i in range(17)], 0.45, sides=20)
    b.sprue_at = at(math.pi, R + t)
    b.notes.append('ear wire: a separate hard wire on a hinge in production; shown closed')
    return b.combine()


TEMPLATES = {'east_west': east_west, 'dome_ring': dome_ring, 'ridge_cuff': ridge_cuff, 'dome_hoop': dome_hoop}
