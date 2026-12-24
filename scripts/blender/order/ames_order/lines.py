# SPDX-License-Identifier: GPL-3.0-or-later
"""More of the house's made-to-order pieces (the owner, 19 Dec 2026: "increase the number of watches, bracelets,
necklaces and accessories"), every one built round its stones, on the helpers of moderns.py.

  duo_bangle       The Toi et Moi Bangle     an open bangle, an emerald cut and an oval meeting at the top
  horizon_bangle   The Horizon Bangle        a hinged oval bangle, emerald cuts lying sideways across its front
  starburst        The Starburst Brooch      a round stone, eight tapering rays set with graduated stones, a pin behind
  tie_bar          The Tie Bar               a slim polished bar, an emerald cut between two rounds, a sprung clip
  hair_pin         The Hair Pin              a two-tined pin, its crest a graduated row of stones
  monogram_cufflink  The Monogram Cufflinks an eight-sided face for initials over a row of five stones
  bag_charm        The Night Sky Charm       a domed disc scattered with stones on a ring that opens
  link_stone       one stone of a chain      (scripts/blender/create_house_lines.py): any cut, joined by rings or close knuckles
  cluster_drop     the Cluster Pendant's seven stones, with its ring
"""
import math
import random

from mathutils import Matrix, Vector

from . import geom
from .moderns import _hull, frame_on, wall_at
from .young_and_golden import _ease, _oval, _probe, flush_at, plate, smooth, sweep_var

TAU = math.tau


def _st(cut, size):
    return {'cut': cut, 'stone': 'DIAMOND', 'size': size}


def duo_bangle(b):
    c = b.spec.get('bangle', {}); rx, rz = float(c.get('inner_w', 60)) / 2 + 1.5, float(c.get('inner_h', 50)) / 2 + 1.5
    at = lambda a, y=0.0: Vector((rx * math.sin(a), y, rz * math.cos(a)))
    up = lambda a: Vector((math.sin(a) / rx, 0, math.cos(a) / rz)).normalized()
    ends = (('Centre stone', 'EMERALD', 8.0, 1), ('Side stone 1', 'OVAL', 8.0, -1)); open_at = .115
    n, path = 200, []
    for i in range(n + 1):
        u = i / n; a = open_at + (TAU - 2 * open_at) * u
        near = max(0.0, 1 - min(u, 1 - u) / .09); y = 4.0 * (1 if u < .5 else -1) * near * near * (3 - 2 * near)    # the ends pass each other
        path.append(at(a, y))
    thin = lambda u: 1.5 + .55 * max(0.0, 1 - min(u, 1 - u) / .25) ** 2
    sweep_var('Bangle', b.c_parts, path, thin, thin, lambda p: Vector((p.x / rx ** 2, 0, p.z / rz ** 2)).normalized(), sides=48)
    for name, cut, size, s in ends:
        st = _st(cut, size); _, pav, _ = _probe(st); a = s * open_at * .72; p, z = at(a, 4.0 * s), up(a)
        M = geom.frame_from(p + z * (1.9 + .55), z, y_hint=Vector((0, 1, 0))) @ Matrix.Rotation(math.radians(90), 4, 'Z')
        wall_at(b, st, M, name, foot=3.2, wall=.9, turn=False, slim=.1, floor=2.3)
    b.inner_d = None; b.sprue_at = Vector((0, 0, -rz))
    b.notes.append('open bangle: the ends spring apart to pass the wrist')
    return b.combine()


def horizon_bangle(b):
    c = b.spec.get('bangle', {}); rx, rz = float(c.get('inner_w', 60)) / 2, float(c.get('inner_h', 50)) / 2
    N, M = 320, 64; wide = lambda a: 2.5 + 1.5 * ((1 + math.cos(a)) / 2) ** 1.4; thick = lambda a: 2.0 + .7 * ((1 + math.cos(a)) / 2) ** 1.4

    def surface(a, y, out=True):
        p = Vector((rx * math.sin(a), 0, rz * math.cos(a))); n = Vector((p.x / rx ** 2, 0, p.z / rz ** 2)).normalized()
        e = math.sqrt(max(0.0, 1 - min(1.0, abs(y) / wide(a)) ** 4)); t = thick(a) / 2
        return p + n * (t + (t * e if out else -t * e)) + Vector((0, y, 0))
    verts, faces = [], []
    for i in range(N):
        a = TAU * i / N
        for j in range(M):
            q = TAU * j / M; y = wide(a) * math.copysign(abs(math.cos(q)) ** .8, math.cos(q)); verts.append(surface(a, y, math.sin(q) >= 0))
    for i in range(N):
        k = (i + 1) % N; faces += [(i * M + j, i * M + (j + 1) % M, k * M + (j + 1) % M, k * M + j) for j in range(M)]
    geom.mesh_object('Bangle', verts, faces, b.c_parts)
    size = lambda a: round(3.8 + 2.8 * max(0.0, math.cos(a * 1.25)) ** 1.5, 2)
    row = [0.0]
    for _ in range(6):
        a = v = row[-1]
        while (surface(v, 0) - surface(a, 0)).length < (size(a) + size(v)) / 2 + 1.35:
            v += .0005
        row.append(v)
    for k, a in enumerate(sorted([-v for v in row[1:]] + row)):
        st = _st('EMERALD', size(a)); _, pav, _ = _probe(st); p = surface(a, 0); z = (p - surface(a, 0, False)).normalized()
        rise = max(.35, pav + .75 - thick(a))
        wall_at(b, st, geom.frame_from(p + z * rise, z, y_hint=Vector((0, 1, 0))), 'Centre stone' if a == 0 else f'Side stone {k + 1}',
                foot=rise + .9, wall=.8, floor=rise + thick(a) - .8)
    b.inner_d = None; b.sprue_at = Vector((0, 0, -rz - 2))
    b.notes.append('opens on a side hinge with a tongue clasp and a safety catch in production; shown closed')
    return b.combine()


def starburst(b):
    c = _st('ROUND', 7.0); _, pav, _ = _probe(c)
    plate('Hub', b.c_parts, _oval(5.6, 5.6), 2.2)
    wall_at(b, c, Matrix.Translation((0, 0, 3.4)), 'Centre stone', foot=2.4, wall=1.0, floor=3.4 - .45)
    k = 0
    for i in range(16):
        a = TAU * i / 16 + math.pi / 2; long = i % 2 == 0; L = 19.0 if i % 4 == 0 else 16.0 if long else 11.5
        d = Vector((math.cos(a), math.sin(a), 0)); w = 1.75 if long else 1.2
        path = [d * (3.5 + (L - 3.5) * s / 24) + Vector((0, 0, 1.1)) for s in range(25)]
        sweep_var(f'Ray {i + 1}', b.c_parts, path, lambda u, w=w: (w * (1 - u) ** .8 + .55) * _ease(u, .02) if u > .5 else w * (1 - u) ** .8 + .55, lambda u: 1.1 - .45 * u, lambda p: Vector((0, 0, 1)), sides=32)
        if long:
            for size, r in ((3.0, 7.9), (2.3, 11.7), *(((1.7, 14.6),) if i % 4 == 0 else ())):
                k += 1; st = _st('ROUND', size); _, pv, _ = _probe(st)
                wall_at(b, st, Matrix.Translation(d * r + Vector((0, 0, 1.85 + .12 * size))), f'Side stone {k}', foot=1.5 + .12 * size, wall=.7, floor=max(pv + .1, 1.1))
    # the pin: a hinge block, the pin itself and its catch, behind the long level rays
    for x in (-8.5, 8.5):
        geom.cylinder(f'Pin post {x}', b.c_parts, Vector((x, 0, .9)), Vector((x, 0, -2.2)), 2.0)
    geom.cylinder('Pin', b.c_parts, Vector((-9.4, 0, -2.0)), Vector((9.8, 0, -2.0)), .95)
    b.sprue_at = Vector((0, 0, -1)); b.notes.append('the pin turns on a hinge and locks in a safety catch in production; shown closed')
    return b.combine()


def tie_bar(b):
    L, w = 54.0, 6.4
    plate('Bar', b.c_parts, _oval(L / 2, w / 2, 9.0), 1.7)
    c = _st('EMERALD', 7.0); at = lambda x, z: Matrix.Translation((x, 0, z))
    wall_at(b, c, at(0, 3.2), 'Centre stone', foot=2.8, wall=.85, floor=2.35)
    for s in (1, -1):
        for k, (size, x) in enumerate(((3.2, 7.4), (2.4, 11.3))):
            st = _st('ROUND', size); pv = _probe(st)[1]
            wall_at(b, st, at(s * x, 2.0 + .1 * size), f'Side stone {(k + 1) * s}', foot=1.6 + .1 * size, wall=.7, floor=min(pv + .15, 1.2 + .1 * size))
    spring = smooth([Vector((-L / 2 + 2.2, 0, .7)), Vector((-L / 2 + .2, 0, -.4)), Vector((-L / 2 - .1, 0, -1.9)), Vector((-L / 2 + 1.8, 0, -3.2)), Vector((-L / 2 + 8, 0, -3.1)),
                     Vector((0, 0, -2.5)), Vector((13, 0, -1.9)), Vector((18, 0, -1.6)), Vector((22, 0, -2.5))], 12)
    bend = Vector((-L / 2 + 1.9, 0, -1.2))                                # round the bend the strip's face turns with it
    face = lambda p: (p - bend).normalized() if p.x < bend.x else Vector((0, 0, 1 if p.z > bend.z and p.x < 0 else -1))
    sweep_var('Spring clip', b.c_parts, spring, lambda u: 2.1 * _ease(u, .03) + .3, lambda u: .55, face, sides=32)
    b.sprue_at = Vector((-L / 2, 0, -2)); b.notes.append('the clip is a separate spring in production; shown closed')
    return b.combine()


def hair_pin(b):
    R, H = 9.0, 62.0                                                     # half the pin's width, its length
    right = [Vector((R * math.sin(t), R * .72 * math.cos(t), 0)) for t in [math.pi / 2 * k / 14 for k in range(15)]]
    right += [Vector((R + .35 * math.sin(math.pi * 3 * s), -H * s, .9 * math.sin(math.pi * 2 * s))) for s in [k / 40 for k in range(1, 41)]]
    path = [Vector((-p.x, p.y, p.z)) for p in right[:0:-1]] + right
    sweep_var('Tines', b.c_parts, path, lambda u: 1.0 - .28 * abs(2 * u - 1) ** 3, lambda u: 1.0 - .28 * abs(2 * u - 1) ** 3, lambda p: Vector((0, 0, 1)), sides=32)
    for s in (0, -1):
        geom_end = path[s]; from .young_and_golden import sphere
        sphere(f'Tip {s}', b.c_parts, geom_end, .85)
    sizes = [5.6, 4.6, 3.7, 2.9]; rc = R + 2.2; ang = [0.0]                # the crest: stones following the arch
    for i in range(3):
        u = v = ang[-1]; on = lambda t: Vector((rc * math.sin(t), rc * .8 * math.cos(t)))
        while (on(v) - on(u)).length < (sizes[i] + sizes[i + 1]) / 2 + 1.5:
            v += .002
        ang.append(v)
    k = 0
    crest = [Vector((rc * math.sin(t), rc * .8 * math.cos(t), -.2)) for t in [-ang[-1] - .06 + (2 * ang[-1] + .12) * q / 60 for q in range(61)]]
    sweep_var('Crest rail', b.c_parts, crest, lambda u: 1.5, lambda u: .9, lambda p: Vector((0, 0, 1)), sides=28)
    geom.cylinder('Crest stem', b.c_parts, Vector((0, R * .72 - .4, 0)), Vector((0, rc * .8, 0)), 2.6)
    for s in (1, -1):
        t = ang[-1]; geom.cylinder(f'Crest foot {s}', b.c_parts, Vector((s * rc * math.sin(t), rc * .8 * math.cos(t), -.2)), Vector((s * R * .985, -.8, 0)), 1.8)
        for i, size in enumerate(sizes):
            if i == 0 and s < 0:
                continue
            st = _st('ROUND', size); pv = _probe(st)[1]; k += i > 0
            wall_at(b, st, Matrix.Translation((s * rc * math.sin(ang[i]), rc * .8 * math.cos(ang[i]), .75 + .3 * size)), 'Centre stone' if i == 0 else f'Side stone {k}',
                    foot=max(.95 + .3 * size, pv + 1.0), wall=.8, floor=pv + .15)
    b.sprue_at = Vector((0, R, -1))
    return b.combine()


def bag_charm(b):
    t, dome, rd = 2.5, .9, 12.5
    plate('Disc', b.c_parts, _oval(rd, rd), t, dome)
    top = lambda x, y: t + dome * max(0.0, 1 - (x * x + y * y) / rd ** 2)
    c = _st('ROUND', 5.0); pv = _probe(c)[1]
    wall_at(b, c, Matrix.Translation((0, 0, t + dome + .35)), 'Centre stone', foot=1.4, wall=.95, floor=pv + .25)
    rnd, stars = random.Random(11), []
    for size, want in ((2.3, 6), (1.8, 8), (1.4, 12)):
        for _ in range(6000):
            if not want:
                break
            a, r = rnd.uniform(0, TAU), rnd.uniform(5.2, rd - 1.5 - size / 2); p = Vector((r * math.cos(a), r * math.sin(a), 0))
            if any((p - q).xy.length < (size + s) / 2 + .8 for q, s in stars):
                continue
            stars.append((p, size)); want -= 1; p.z = top(p.x, p.y); n = Vector((2 * dome * p.x / rd ** 2, 2 * dome * p.y / rd ** 2, 1)).normalized()
            flush_at(b, _st('ROUND', size), geom.frame_from(p, n), f'Star {len(stars)}', hole_depth=size * .43 + .25)
    geom.ring_wire('Bail', b.c_parts, Vector((0, rd + 1.6, t / 2)), 2.6, 1.6)
    geom.ring_wire('Link', b.c_parts, Vector((0, rd + 6.6, t / 2)), 3.1, 1.6, normal=Vector((1, 0, 0)))
    geom.ring_wire('Ring', b.c_parts, Vector((0, rd + 21.0, t / 2)), 12.0, 2.8)
    geom.cylinder('Hinge', b.c_parts, Vector((-12.0, rd + 21.0 - 1.9, t / 2)), Vector((-12.0, rd + 21.0 + 1.9, t / 2)), 3.8)
    geom.cylinder('Catch', b.c_parts, Vector((12.0, rd + 21.0 - 1.5, t / 2)), Vector((12.0, rd + 21.0 + 1.5, t / 2)), 3.6)
    b.sprue_at = Vector((0, -rd, 1)); b.notes.append('the links move and the ring opens on its hinge in production; shown closed and hanging')
    return b.combine()


def link_stone(b):
    """One stone of a chain, its length along the chain (X), its table up."""
    st = b.spec['stone']; _, pav, _ = _probe(st); kn = b.spec.get('join') == 'knuckle'
    hx, _ = wall_at(b, st, Matrix.Identity(4), 'Centre stone', foot=max(1.4, .8 * pav + .55), wall=float(b.spec.get('wall', .8)), turn=True, slim=.15)
    z = float(b.spec.get('lug_z', -.95))
    for s in (1, -1):
        geom.cylinder(f'Lug {s}', b.c_parts, Vector((s * (hx - .42), 0, z)), Vector((s * (hx + (.3 if kn else .5)), 0, z)), 1.3 if kn else 1.0, sides=32)
        if not kn:
            geom.ring_wire(f'Ring {s}', b.c_parts, Vector((s * (hx + 1.35), 0, z)), 1.0, .9)
    b.reach = hx + .12 if kn else hx + 1.35 + 1.0 - .45
    b.sprue_at = Vector((0, 0, -2))
    return b.combine()


def cluster_drop(b):
    """The Cluster's stones gathered as a pendant, face up (+Z), its ring at +Y."""
    import bpy
    from shapely.affinity import rotate, translate
    from shapely.geometry import Polygon
    from . import jc
    nest = [('Centre stone', 'OVAL', 9.0, None, 0), ('Side stone 1', 'EMERALD', 5.4, (200, 225), 40), ('Side stone 2', 'ROUND', 4.6, (-45, 0), 0), ('Side stone 3', 'ROUND', 3.8, (130, 180), 0),
            ('Side stone 4', 'ROUND', 3.2, (20, 70), 0), ('Side stone 5', 'ROUND', 3.0, (250, 290), 0), ('Side stone 6', 'ROUND', 2.6, (300, 345), 0)]
    placed = []
    for name, cut, size, arc, deg in nest:
        g = jc.gem(cut, 'DIAMOND', size); hull = _hull([(v.co.x * g.scale.x, v.co.y * g.scale.y) for v in g.data.vertices]); bpy.data.objects.remove(g)
        shape = rotate(Polygon(hull), deg, origin=(0, 0)); x = y = 0.0
        if placed:
            best = (99.0, 0, 0)
            for way in range(arc[0], arc[1] + 1, 3):
                c, s, d = math.cos(math.radians(way)), math.sin(math.radians(way)), 2.0
                while min(translate(shape, c * d, s * d).distance(q) for q in placed) < 1.5:
                    d += .04
                best = min(best, (d, c * d, s * d))
            _, x, y = best
        placed.append(translate(shape, x, y))
        wall_at(b, _st(cut, size), Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.radians(deg), 4, 'Z'), name, foot=2.7, wall=.85, turn=False, slim=0.0)
    top = max(p.bounds[3] for p in placed[:1]) + .85
    geom.cylinder('Bail stem', b.c_parts, Vector((0, top - .5, -.9)), Vector((0, top + .8, -.9)), 1.4)
    geom.ring_wire('Bail', b.c_parts, Vector((0, top + 2.0, -.9)), 1.6, 1.2, normal=Vector((1, 0, 0)))
    b.hang = top + 2.0 + 1.6 - .6
    b.sprue_at = Vector((0, 0, -2))
    return b.combine()


def monogram_cufflink(b):
    """The Monogram Cufflinks (24 Dec 2026): an eight-sided face, long like an emerald cut, its bevelled frame round a
    raised plain field for initials, and five graduated stones sunk in a row along its lower edge."""
    from shapely.geometry import Polygon
    from .generations import puff
    W, H, c = 8.4, 7.0, 2.7
    face = Polygon([(-W + c, -H), (W - c, -H), (W, -H + c), (W, H - c), (W - c, H), (-W + c, H), (-W, H - c), (-W, -H + c)])
    puff('Frame', b.c_parts, face, 1.9, 0, edge=.32)
    top = puff('Field', b.c_parts, face.buffer(-1.0, join_style=2), 2.45, .10, edge=.24)
    y = -4.0
    for x, size, name in ((0, 2.1, 'Centre stone'), (2.55, 1.8, 'Side stone 1'), (-2.55, 1.8, 'Side stone -1'), (4.75, 1.5, 'Side stone 2'), (-4.75, 1.5, 'Side stone -2')):
        st = _st('ROUND', size); flush_at(b, st, Matrix.Translation((x, y, top(x, y))), name, hole_depth=_probe(st)[1] + .4)
    geom.cylinder('Post', b.c_parts, Vector((0, 0, .6)), Vector((0, 0, -9.0)), 2.6)
    bar = smooth([Vector((x, 0, z)) for x, z in ((-6.5, -9.4), (-3, -9.9), (0, -10), (3, -9.9), (6.5, -9.4))], 10)
    sweep_var('Whale-back toggle', b.c_parts, bar, lambda u: 1.5 * _ease(u, .12), lambda u: 1.2 * _ease(u, .12), lambda p: Vector((0, 0, 1)))
    b.sprue_at = Vector((0, 0, -11.0)); b.notes.append('whale-back toggle: swivels on a pin in production; shown closed')
    return b.combine()


TEMPLATES = {'monogram_cufflink': monogram_cufflink, 'duo_bangle': duo_bangle, 'horizon_bangle': horizon_bangle, 'starburst': starburst, 'tie_bar': tie_bar, 'hair_pin': hair_pin, 'bag_charm': bag_charm,
             'link_stone': link_stone, 'cluster_drop': cluster_drop}
