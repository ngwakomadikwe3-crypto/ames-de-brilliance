# SPDX-License-Identifier: GPL-3.0-or-later
"""The new house designs, second edition (the owner, 19 Dec 2026: "only add jewelry that can have stones, redo the
jewelry again, search the internet, look for the best designs"). Every piece is built round its stones. The direction
comes from the 2027 trend reports (stones turned east-west, clusters, sculptural domed gold, bezels, graduated hoops,
gem-covered cuffs, close collars, colour); the designs are the house's own.

  horizon       five emerald cuts lying sideways, graduated, following the band
  night_sky     a domed gold ring, one stone at the crown and small ones scattered over it like stars
  cluster       six stones of mixed cuts gathered together, each in its own collar
  river_cuff    an open cuff with a river of graduated stones crossing it on the slant
  grad_hoop     sculpted hoops, a line of stones growing toward the front
  long_drop     a round, a smaller round and a long emerald cut, one below another
  station       one link of the Horizon Necklace (scripts/blender/create_horizon_necklace.py)

Same conventions as pieces.py: millimetres, the finger or wrist along Y, the head up +Z; every build goes through the
casting checks. "Centre stone" takes the centre colour, every other stone the side colour.
"""
import math
import random

from mathutils import Matrix, Vector

from . import geom, jc
from .rules import uk_to_inner_diameter
from .young_and_golden import _moved, _probe, bezel_at, flush_at, sweep_var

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

    def on(a, y):
        """The outside of the band at angle a (from the top) and y across it."""
        f = ((1 + math.cos(a)) / 2) ** power; w, t = width[0] + (width[1] - width[0]) * f, thickness[0] + (thickness[1] - thickness[0]) * f
        sec = sorted((yy, rr) for rr, yy in geom.shank_profile(style, w, t, prof_n)[:prof_n // 2 + 1])
        rr = next((r0 + (r1 - r0) * (y - y0) / max(1e-9, y1 - y0) for (y0, r0), (y1, r1) in zip(sec, sec[1:]) if y0 <= y <= y1), t)
        return Vector((math.sin(a) * (r + rr), y, math.cos(a) * (r + rr)))
    b.on_shank = on
    return r + thickness[1]


def frame_on(surface, u, v, du=.01, dv=.05, along=None):
    """A frame standing on a surface(u, v): +Z out of it, +X along u (or a given direction)."""
    p = surface(u, v); x = surface(u + du, v) - surface(u - du, v); y = surface(u, v + dv) - surface(u, v - dv)
    z = x.cross(y).normalized()
    if z.dot(p) < 0:
        z.negate()
    return geom.frame_from(p, z, y_hint=z.cross(along or x))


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


def _inset(poly, d):
    """A convex outline drawn in by d, cleaned of edges too short to matter."""
    from shapely.geometry import Polygon
    q = Polygon(poly).simplify(.02).buffer(-d, join_style='mitre').convex_hull.simplify(.02)
    pts = list(q.exterior.coords)[:-1]
    return pts if q.exterior.is_ccw else pts[::-1]


def wall_at(b, st, M, name, foot, wall=0.85, turn=True, slim=0.0, floor=None):
    """Any cut in a polished wall of one even thickness, its girdle at M's origin, its table along M's +Z, its length
    along M's +X (turn) or +Y. The cup reaches `foot` mm below the girdle, slimming by `slim`, and is open underneath
    for light, unless `floor` gives the depth its pocket stops at. Returns the wall's outside half length and half width."""
    r = b.rules; T = M @ Matrix.Rotation(math.pi / 2 if turn else 0.0, 4, 'Z')
    g = jc.gem(st.get('cut', 'EMERALD'), st.get('stone', 'DIAMOND'), float(st['size']), st.get('width'), matrix=T, collection=b.c_gems, name=name)
    b.gems.append(g); _, pav = jc.gem_z(g); sx, sy = g.scale.x, g.scale.y
    hull = _hull([(v.co.x * sx, v.co.y * sy) for v in g.data.vertices]); hb = min(max(x for x, _ in hull), max(y for _, y in hull))
    inset = 0.45 * hb; core = _inset(hull, inset)
    lip = r.bezel_lip_set if b.spec.get('render') else r.bezel_lip_cast
    out, e = inset + r.seat_clearance + wall, 0.16
    body = [(out - slim - 2 * e, -foot), (out - slim - .6 * e, -foot + .3 * e), (out - slim, -foot + e), (out, -min(foot * .5, .9)),
            (out, lip - e), (out - .3 * e, lip - .35 * e), (out - e, lip)]
    _moved(offset_rings(f'{name} wall', b.c_parts, core, body, closed_loop=False), T)
    clear = inset + .05 + .05 * hb; hole = .03
    seat = [(hole + .5, -foot - .9), (hole, -foot + .25), (hole, -.8 * pav), (clear, -.1), (clear, lip + 1)] if foot > .8 * pav + .3 else \
           [(hole, -foot - .9), (hole, -.8 * pav), (clear, -.1), (clear, lip + 1)]
    if floor:
        seat = [(hole, -floor), (hole, -min(.8 * pav, floor - .1)), (clear, -.1), (clear, lip + 1)]
    _moved(offset_rings(f'{name} seat', b.c_cut, core, seat, closed_loop=False), T)
    xs, ys = max(x for x, _ in hull) + wall + .05, max(y for _, y in hull) + wall + .05
    return (ys, xs) if turn else (xs, ys)


def horizon(b):
    """The Horizon: five emerald cuts turned sideways, largest in the middle, each lying along the curve of the band."""
    r_top = swelling_shank(b, (3.0, 7.6), (1.7, 2.9), 1.6)
    sizes = b.spec.get('sizes', [3.6, 5.0, 7.4, 5.0, 3.6]); a = [0.0] * 5
    half = lambda s: s / 2 + .80
    for i, j in ((2, 3), (3, 4)):
        a[j] = a[i] + (half(sizes[i]) + half(sizes[j]) - .35) / (r_top - .4); a[4 - j] = -a[j]
    for k in (2, 1, 3, 0, 4):
        st = {**b.spec['stone'], 'cut': 'EMERALD', 'size': sizes[k]}; _, pav, _ = _probe(st)
        p = b.on_shank(a[k], 0.0); n = Vector((p.x, 0, p.z)).normalized()
        rise = max(.35, b.inner_d / 2 + .65 + pav - p.length)                          # the culet stays clear of the finger
        M = geom.frame_from(p + n * rise, n, y_hint=Vector((0, 1, 0)))
        wall_at(b, st, M, 'Centre stone' if k == 2 else f'Side stone {k + 1}', foot=rise + 1.1, wall=.85,
                floor=p.length + rise - b.inner_d / 2 - .95)                          # a closed back: smooth on the finger
    return b.combine()


def night_sky(b):
    """The Night Sky: one stone in a heavy collar at the crown of a domed band, and small stones of three sizes set flush
    over the gold round it, thinning out down the shoulders like stars."""
    r_top = swelling_shank(b, (3.6, 12.4), (1.8, 3.7), 1.5)
    st = b.spec['stone']; _, pav, _ = _probe(st)
    R = bezel_at(b, st, Matrix.Translation((0, 0, r_top - pav + 0.1)), 'Centre stone', foot=0.0, wall=.75)
    if not b.spec.get('render'):                       # the stars are placed by the finished collar, so the casting has the same sky
        R += min(.55, .3 + .05 * float(st.get('size', 3.0))) - .75
    rnd, stars = random.Random(7), []
    for size, want in ((2.3, 6), (1.8, 10), (1.3, 22)):
        for _ in range(4000):
            if want == 0:
                break
            a = rnd.uniform(-1.25, 1.25); f = ((1 + math.cos(a)) / 2) ** 1.5; y = rnd.uniform(-1, 1) * max(0.0, (3.6 + 8.8 * f) / 2 - size / 2 - 1.15)
            p = b.on_shank(a, y)
            if math.hypot(p.x, p.y) < R + size / 2 + .55 or any((p - q).length < (size + s) / 2 + .75 for q, s in stars):
                continue
            stars.append((p, size)); want -= 1
            M = frame_on(b.on_shank, a, y)
            flush_at(b, {'cut': 'ROUND', 'stone': 'DIAMOND', 'size': size}, M, f'Star {len(stars)}', hole_depth=size * .43 + .25)
    return b.combine()


def cluster(b):
    """The Cluster: an oval, an emerald cut and four rounds gathered off centre on a plain band, every stone in its own
    polished collar, the collars touching."""
    r_top = swelling_shank(b, (2.6, 4.2), (1.7, 2.1), 1.3)
    from shapely.geometry import Polygon
    from shapely.affinity import rotate, translate
    # name, cut, size, the arc it may leave the centre in, its own turn; each settles where it lies closest, its collar
    # against the others', so the stones nest with no gaps between them
    nest = [('Centre stone', 'OVAL', 8.0, None, 35), ('Side stone 1', 'EMERALD', 5.0, (150, 178), -14), ('Side stone 2', 'ROUND', 4.4, (330, 355), 0),
            ('Side stone 3', 'ROUND', 3.6, (200, 290), 0), ('Side stone 4', 'ROUND', 3.2, (-20, 115), 0), ('Side stone 5', 'ROUND', 2.6, (0, 359), 0), ('Side stone 6', 'ROUND', 2.2, (0, 359), 0)]
    placed = []; fin = bool(b.spec.get('render')); near = 1.06   # neighbouring collars run into each other
    import bpy
    for name, cut, size, arc, deg in nest:
        wide = size * .75 if cut == 'OVAL' else None; st = {'cut': cut, 'stone': 'DIAMOND', 'size': size, 'width': wide}; g = jc.gem(cut, 'DIAMOND', size, wide); hull = _hull([(v.co.x * g.scale.x, v.co.y * g.scale.y) for v in g.data.vertices])
        bpy.data.objects.remove(g); shape = rotate(Polygon(hull), deg, origin=(0, 0)); x = y = 0.0
        if placed:
            best = None
            for way in range(arc[0], arc[1] + 1, 3):
                c, s_, d = math.cos(math.radians(way)), math.sin(math.radians(way)), 2.0
                while min(translate(shape, c * d, s_ * d).distance(q) for q in placed) < near:
                    d += .04
                best = min(best or (99,), (d, c * d, s_ * d))
            _, x, y = best
        placed.append(translate(shape, x, y))
        M = Matrix.Translation((x, y, r_top + 2.1)) @ Matrix.Rotation(math.radians(deg), 4, 'Z')
        wall_at(b, st, M, name, foot=3.2 if name == 'Centre stone' else 2.0, wall=.55 if fin else .85, turn=False, slim=(.0 if name == 'Centre stone' else .45),
                floor=2.3 if name == 'Centre stone' else None)
    return b.combine()


def river_cuff(b):
    """The River Cuff: an open cuff, broad in front and slim at the ends, crossed on the slant by a river of round
    stones that swells to the middle. No clasp."""
    c = b.spec.get('cuff', {}); rx, rz = float(c.get('inner_w', 60.0)) / 2, float(c.get('inner_h', 48.0)) / 2
    gap, broad, slim, t = float(c.get('gap', 26.0)), float(c.get('broad', 22.0)), float(c.get('slim', 8.0)), float(c.get('thickness', 1.5))
    half = math.asin(min(.95, gap / 2 / rx)); a0, a1 = math.pi + half, TAU + math.pi - half
    wide = lambda u: (slim + (broad - slim) * math.sin(math.pi * min(1, max(0, u))) ** 1.6) / 2

    def surface(u, y):
        a = a0 + (a1 - a0) * u; p = Vector((rx * math.sin(a), 0, rz * math.cos(a))); n = Vector((p.x / rx ** 2, 0, p.z / rz ** 2)).normalized()
        s = min(1.0, abs(y) / wide(u)); return p + n * (t * .5 + t * .5 * math.sqrt(max(0.0, 1 - s ** 5))) + Vector((0, y, 0))
    N, M = 240, 72; verts, faces = [], []
    for i in range(N + 1):
        u = i / N; k = min(u, 1 - u) / .07; tip = 1.0 if k >= 1 else math.sqrt(max(0.0, 1 - (1 - k) ** 2)) * .8 + .2
        a = a0 + (a1 - a0) * u; p = Vector((rx * math.sin(a), 0, rz * math.cos(a))); n = Vector((p.x / rx ** 2, 0, p.z / rz ** 2)).normalized()
        for j in range(M):
            th = TAU * j / M; s = math.cos(th); e = math.sqrt(max(0.0, 1 - abs(s) ** (5 if math.sin(th) >= 0 else 9)))
            verts.append(p + n * (t / 2 + math.copysign(e * t / 2, math.sin(th))) + Vector((0, s * wide(u) * tip, 0)))
    for i in range(N):
        faces += [(i * M + j, i * M + (j + 1) % M, (i + 1) * M + (j + 1) % M, (i + 1) * M + j) for j in range(M)]
    faces += [tuple(range(M))[::-1], tuple(N * M + j for j in range(M))]
    geom.mesh_object('Cuff', verts, faces, b.c_parts)
    # the river: sizes follow its swell, each collar touching the next
    size = lambda u: 2.3 + 3.2 * max(0.0, math.cos(math.pi * (u - .5) / .72)) ** 1.5
    course = lambda u: 13.5 * (u - .5) / .33 * .72
    us, u = [.5], .5
    while True:
        s0, v = size(u), u
        while (surface(v, course(v)) - surface(u, course(u))).length < (s0 + size(v)) / 2 + .95:
            v += .0005
        u = v
        if u > .82:
            break
        us.append(u)
    us = sorted(us + [1 - u for u in us[1:]])
    for k, u in enumerate(us):
        st = {'cut': 'ROUND', 'stone': 'DIAMOND', 'size': round(size(u), 2)}; _, pav, _ = _probe(st)
        F = frame_on(surface, u, course(u))
        up = max(.35, pav + .3 - t)                                                    # the culet never reaches the wrist
        bezel_at(b, st, F @ Matrix.Translation((0, 0, up - pav - .3)), 'Centre stone' if abs(u - .5) < 1e-6 else f'River stone {k + 1}',
                 foot=min(0.0, t - .5 - (pav + .3 - up)) if pav + .3 - up > t - .5 else 0.0, wall=.8)
    b.inner_d = None; b.sprue_at = Vector((0, 0, -rz))
    b.notes.append('open cuff, no clasp: slides on from the side; the ends are rounded')

    def rolled(q):                                                  # only the last 0.9 mm of the edge
        a = math.atan2(q.x / rx, q.z / rz) % TAU; a = a if a >= a0 else a + TAU; u = min(1.0, max(0.0, (a - a0) / (a1 - a0)))
        return abs(q.y) > wide(u) - .9 or min(u, 1 - u) < .012
    b.soft_zones.append((rolled, 'the cuff\'s rolled edges (rounded, by design)'))
    return b.combine()


def grad_hoop(b):
    """The Graduated Hoops: a sculpted hoop, fullest at the front, with a line of stones that grows with it; a fine wire
    hinges behind the lobe. Its plane is XZ, the ear at +Z."""
    h = b.spec.get('hoop', {}); R, w, t, fine = float(h.get('r', 9.0)), float(h.get('width', 7.4)) / 2, float(h.get('thickness', 3.5)) / 2, 0.75
    gap, lean, n = math.radians(26), math.radians(20), 360
    at = lambda a, rad=R: Vector((rad * math.sin(a), 0, rad * math.cos(a)))
    ang = lambda u: gap / 2 + (TAU - gap) * u
    full = lambda u: max(0.0, math.cos((ang(u) - math.pi + lean) / 2)) ** 2.0

    def tip(u):
        k = min(u, 1 - u) * (TAU - gap) * R / 1.1
        return .62 if k <= 0 else 1.0 if k >= 1 else .62 + .38 * math.sqrt(1 - (1 - k) ** 2)
    thick = lambda u: (fine + (t - fine) * full(u)) * tip(u)
    sweep_var('Hoop', b.c_parts, [at(ang(i / n)) for i in range(n + 1)], lambda u: (fine + (w - fine) * full(u)) * tip(u), thick, lambda p: p.normalized(), sides=56)
    geom.sweep('Ear wire', b.c_parts, [at(-gap / 2 - .14 + (gap + .28) * i / 16) for i in range(17)], 0.45, sides=20)
    size = lambda u: round(1.4 + 2.4 * full(u), 2)
    peak = (math.pi - lean - gap / 2) / (TAU - gap); us = [peak]
    for step in (1, -1):
        u = peak
        while True:
            v = u
            while abs(v - u) * (TAU - gap) * (R + thick(u)) < (size(u) + size(v)) / 2 + .95:
                v += step * .0005
            u = v
            if size(u) < 1.75 or not .06 < u < .9:
                break
            us.append(u)
    for k, u in enumerate(sorted(us)):
        st = {'cut': 'ROUND', 'stone': 'DIAMOND', 'size': size(u)}; _, pav, _ = _probe(st); a = ang(u)
        o = at(a, R + thick(u) + .12 - pav - .3)
        bezel_at(b, st, geom.frame_from(o, at(a, 1.0)), 'Centre stone' if u == peak else f'Hoop stone {k + 1}', foot=0.0, wall=.8)
    b.sprue_at = at(math.pi, R + t)
    b.notes.append('ear wire: a separate hard wire on a hinge in production; shown closed')
    return b.combine()


def long_drop(b):
    """The Long Drop: a round at the ear, a smaller round, then a long emerald cut, each in its own polished wall, hung
    close so they move as one line. Built face up (+Z), the ear at +Y."""
    e = b.spec['stone']; tops = [('Side stone 1', 'ROUND', 4.5), ('Side stone 2', 'ROUND', 2.8)]
    y = 0.0; last = None
    for name, cut, size in tops + [('Centre stone', 'EMERALD', float(e['size']))]:
        half = size / 2 + .9
        if last is not None:
            y -= last + half + .9
            geom.sweep(f'{name} hinge', b.c_parts, [Vector((0, y + half - .35, -.55)), Vector((0, y + half + 1.25, -.55))], .55, sides=24)
        st = {'cut': cut, 'stone': 'DIAMOND', 'size': size}; _, pav, _ = _probe(st)
        wall_at(b, st, Matrix.Translation((0, y, 0)), name, foot=max(1.5, .8 * pav + .55), wall=.85, turn=False, slim=.2,
                floor=max(1.5, .8 * pav + .55) if last is None else None)
        if last is None:
            geom.cylinder('Post plate', b.c_parts, Vector((0, 0, -2.0)), Vector((0, 0, -2.9)), 4.2, sides=48)
            geom.cylinder('Post', b.c_parts, Vector((0, 0, -2.4)), Vector((0, 0, -11.5)), .9)
        last = half
    b.sprue_at = Vector((0, y, -2))
    b.notes.append('the two joints are small hinges in production; shown hanging straight')
    return b.combine()


def station(b):
    """One link of the Horizon Necklace: an emerald cut lying along the chain in its wall, a ring at each end."""
    st = b.spec['stone']; _, pav, _ = _probe(st)
    hx, _ = wall_at(b, st, Matrix.Identity(4), 'Centre stone', foot=max(1.5, .8 * pav + .55), wall=.85, turn=True, slim=.2)
    for s in (1, -1):                                                # a short lug carries each ring clear of the wall
        geom.cylinder(f'Lug {s}', b.c_parts, Vector((s * (hx - .42), 0, -.9)), Vector((s * (hx + .55), 0, -.9)), 1.0, sides=32)
        geom.ring_wire(f'Ring {s}', b.c_parts, Vector((s * (hx + 1.45), 0, -.9)), 1.05, .95)
    b.reach = hx + 1.45 + 1.05 - .475                                # where the next link pulls
    b.sprue_at = Vector((0, 0, -2))
    return b.combine()


TEMPLATES = {'horizon': horizon, 'night_sky': night_sky, 'cluster': cluster, 'river_cuff': river_cuff, 'grad_hoop': grad_hoop, 'long_drop': long_drop, 'station': station}
