# SPDX-License-Identifier: GPL-3.0-or-later
"""Kids and Seniors, each a range of its own (owner, 22 Dec 2026: "it keeps taking from other jewelry; I want it
totally different and fit for the demography and its market").

One template, `motif`: a small sculpted picture, its parts softly puffed (every edge rolled, nothing to scratch), its
stones flush or in a smooth bezel, worn as whatever the piece is: a pendant, a stud, a ring, an open bangle, a brooch,
a lever-back earring or a cufflink. The pictures are flowers, a butterfly, a star, a bolt, a family tree, a cross.
Same conventions and casting checks as young_and_golden.py; built face up (+Z), its top toward +Y."""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.geometry import delaunay_2d_cdt
from shapely.geometry import LineString, Point, Polygon
from shapely import affinity

from . import geom
from .rules import uk_to_inner_diameter
from .young_and_golden import _ease, _probe, bezel_at, flush_at, smooth, sphere, sweep_var

TAU = math.tau


def puff(name, coll, poly, t, dome=0.0, z0=0.0, edge=None):
    """A cushion of metal over any outline: its underside flat at z0, its rim rolled round, its face rising in a soft
    dome from the rim to the middle. Returns height(x, y), the face's z there (where a stone is sunk)."""
    deep = max(Point(p).distance(poly.exterior) for p in _grid(poly, .2)); e = min(edge or t / 2, t / 2, .8 * deep); reach = max(0.3, deep - e)   # a slim part rolls no wider than itself
    def rise(d):
        rim = math.sqrt(max(0.0, 1 - (1 - min(d / e, 1)) ** 2))
        return rim, dome * (1 - (1 - min(1.0, max(0.0, d - e) / reach)) ** 2)
    # the rolled rim in even rings, each point drawn straight in from the one outside it; the face inside them as a fine net
    STEPS = 7; ext = poly.exterior; n = max(48, int(ext.length / .2)); rim = [ext.interpolate(ext.length * i / n) for i in range(n)]
    rings, depth = [[(p.x, p.y) for p in rim]], [0.0]
    for k in range(1, STEPS + 1):
        d = e * (1 - math.cos(math.pi / 2 * k / STEPS)); q = poly.buffer(-d, quad_segs=16); q = max(getattr(q, 'geoms', [q]), key=lambda g: g.area)
        rings.append([(c.x, c.y) for c in (q.exterior.interpolate(q.exterior.project(Point(p))) for p in rings[-1])]); depth.append(d)
        r = rings[-1]                                       # at a corner many points draw in to one: make them exactly one
        for i in range(1, n):
            if math.dist(r[i], r[i - 1]) < .03: r[i] = r[i - 1]
        for i in range(n - 1, 0, -1):
            if math.dist(r[i], r[0]) < .03: r[i] = r[0]
            else: break
    last = Polygon(rings[-1]).buffer(0); last = max(getattr(last, 'geoms', [last]), key=lambda g: g.area); core = last.buffer(-.16)
    own = {}; slot = [own.setdefault(p, len(own)) for p in rings[-1]]; m = len(own)
    net = [Vector(p) for p in own] + [Vector(p) for p in _grid(last, .3) if core.contains(Point(p))]
    co, _, tris, origin, _, _ = delaunay_2d_cdt(net, [(slot[i], slot[(i + 1) % n]) for i in range(n) if slot[i] != slot[(i + 1) % n]], [], 1, 1e-6)
    verts, faces = [], []
    def side(top):
        z = (lambda d: (lambda r, h: z0 + t - e + e * r + h)(*rise(d))) if top else (lambda d: z0 + e - e * rise(d)[0])
        base = len(verts)
        for ring, d in zip(rings[:-1], depth): verts.extend(Vector((x, y, z(d))) for x, y in ring)
        inner = len(verts); verts.extend(Vector((c.x, c.y, z(max(depth[-1], ext.distance(Point(c.x, c.y)))))) for c in co)
        at = {}
        for i, o in enumerate(origin):
            for j in o:
                if j < m: at[j] = inner + i
        for i in range(n):
            j = (i + 1) % n
            for k in range(STEPS):
                p, q = base + k * n + i, base + k * n + j
                u, w = (base + (k + 1) * n + i, base + (k + 1) * n + j) if k < STEPS - 1 else (at[slot[i]], at[slot[j]])
                f = (p, q, w, u) if u != w else (p, q, w)
                faces.append(f if top else f[::-1])
        for f in tris: faces.append(tuple(inner + i for i in f) if top else tuple(inner + i for i in reversed(f)))
        return base
    up, down = side(True), side(False)
    faces += [(down + i, down + (i + 1) % n, up + (i + 1) % n, up + i) for i in range(n)]
    ob = geom.mesh_object(name, verts, faces, coll)
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free()
    def height(x, y):
        r, h = rise(poly.exterior.distance(Point(x, y))); return z0 + t - e + e * r + h
    return height


def _grid(poly, s):
    x0, y0, x1, y1 = poly.bounds; out = []
    for j in range(int((y1 - y0) / (s * .866)) + 2):
        for i in range(int((x1 - x0) / s) + 2):
            x, y = x0 + (i + (j % 2) * .5) * s, y0 + j * s * .866
            if poly.contains(Point(x, y)): out.append((x, y))
    return out


def ell(cx, cy, a, b, deg=0.0):
    return affinity.translate(affinity.rotate(affinity.scale(Point(0, 0).buffer(1, quad_segs=24), a, b), deg, origin=(0, 0)), cx, cy)


def soft(poly, r):
    """Corners rounded, inside and out, by r."""
    return poly.buffer(-r, quad_segs=12).buffer(2 * r, quad_segs=12).buffer(-r, quad_segs=12)


def star(R, r, n=5, round_=.5):
    return soft(Polygon([((R if k % 2 == 0 else r) * math.cos(math.pi / 2 + math.pi * k / n), (R if k % 2 == 0 else r) * math.sin(math.pi / 2 + math.pi * k / n)) for k in range(2 * n)]), round_)


# --- the pictures: each lays its parts in b.c_parts and gives its stones as (name, x, y, z, size, how) -----------------
def _petals(b, s, n, t, long, wide, at, dome, start=90.0, z0=0.0, tag='Petal'):
    for k in range(n):
        a = math.radians(start + 360 * k / n)
        puff(f'{tag} {k + 1}', b.c_parts, ell(math.cos(a) * at * s, math.sin(a) * at * s, long * s, wide * s, math.degrees(a)), t, dome, z0)


def daisy(b, s, t):
    """Eight round petals, one stone in the middle."""
    _petals(b, s, 8, t, .32, .235, .66, .25 * t)
    h = puff('Heart of the flower', b.c_parts, Point(0, 0).buffer(.44 * s, quad_segs=24), t * 1.1, .1)
    return [('Centre stone', 0, 0, h(0, 0) - .5, b.spec['stone']['size'], 'bezel')], .93 * s


def marula(b, s, t):
    """The marula's blossom: five broad petals over five narrow ones, a stone in the heart and one on each petal."""
    _petals(b, s, 5, t * .8, .40, .20, .60, .2, start=54, tag='Under petal')
    _petals(b, s, 5, t, .36, .30, .56, .35, z0=.45, tag='Petal')
    puff('Heart of the flower', b.c_parts, Point(0, 0).buffer(.30 * s, quad_segs=24), t + .7, .1)
    out = [('Centre stone', 0, 0, t + .35, b.spec['stone']['size'], 'bezel')]
    for k in range(5):
        a = math.radians(90 + 72 * k); r = .62 * s
        out.append((f'Petal stone {k + 1} accent', r * math.cos(a), r * math.sin(a), t + .45 + .3, b.spec['stone']['size'] * .55, 'flush'))
    return out, .92 * s


def butterfly(b, s, t):
    """Four wings and a slim body; a stone in each upper wing."""
    hs = []
    for m in (1, -1):
        hs.append(puff(f'Upper wing {m}', b.c_parts, soft(ell(m * .50 * s, .30 * s, .54 * s, .36 * s, m * 38), .3), t, .3))
        puff(f'Lower wing {m}', b.c_parts, soft(ell(m * .36 * s, -.34 * s, .38 * s, .27 * s, -m * 42), .3), t, .25)
    puff('Body', b.c_parts, ell(0, -.02 * s, .115 * s, .62 * s), t * 1.35, .1)
    x, y = .58 * s, .37 * s; z = hs[0](x, y); st = b.spec['stone']['size']
    return [('Centre stone', x, y, z, st, 'flush'), ('Wing stone accent', -x, y, z, st, 'flush')], .56 * s


def star_one(b, s, t):
    h = puff('Star', b.c_parts, star(s, .52 * s, round_=.09 * s), t, .28 * t)
    return [('Centre stone', 0, 0, h(0, 0), b.spec['stone']['size'], 'flush')], .9 * s


def bolt(b, s, t):
    """A lightning bolt, blunt at every corner."""
    p = [(.46, 1.0), (-.08, 1.0), (-.52, -.14), (-.08, -.14), (-.30, -1.0), (.56, .24), (.12, .24)]
    h = puff('Bolt', b.c_parts, soft(Polygon([(x * s, y * s) for x, y in p]), .10 * s), t, .2)
    return [('Centre stone', 0, .05 * s, h(0, .05 * s), b.spec['stone']['size'], 'flush')], .97 * s


def hexagon(b, s, t):
    """Two stepped hexagons, a boy's first real ring."""
    hx = lambda r: soft(Polygon([(r * math.cos(TAU * k / 6), r * math.sin(TAU * k / 6)) for k in range(6)]), .10 * s)
    puff('Hexagon', b.c_parts, hx(s), t, 0, edge=.35)
    h = puff('Hexagon step', b.c_parts, hx(.74 * s), t + .55, .12, edge=.35)
    return [('Centre stone', 0, 0, h(0, 0), b.spec['stone']['size'], 'flush')], .84 * s


def family_tree(b, s, t):
    """A tree in relief on a round disc, a stone in its crown for each child or grandchild."""
    puff('Disc', b.c_parts, Point(0, 0).buffer(s, quad_segs=40), t, 0, edge=.6)
    rim = [Vector((.93 * s * math.cos(TAU * k / 160), .93 * s * math.sin(TAU * k / 160), t)) for k in range(160)]
    geom.sweep('Rim', b.c_parts, rim, 1.0, closed=True, sides=20)
    tips = [(-.60, .16), (-.36, .50), (0, .64), (.36, .50), (.60, .16)]
    for k, (x, y) in enumerate(tips):                       # trunk and boughs, each one sweep from the roots to its tip
        path = smooth([Vector((.03 * s * (k - 2), -.70 * s, t - .2)), Vector((.02 * s * (k - 2), -.30 * s, t)), Vector((x * .42 * s, (y * .45 - .06) * s, t + .1)), Vector((x * .92 * s, y * .92 * s, t))], 10)
        sweep_var(f'Bough {k + 1}', b.c_parts, path, lambda u: .85 - .32 * u, lambda u: .75 - .2 * u, lambda p: Vector((0, 0, 1)), sides=24)
    for m in (-1, 1):                                       # its roots
        path = smooth([Vector((0, -.50 * s, t - .1)), Vector((m * .14 * s, -.64 * s, t - .1)), Vector((m * .34 * s, -.72 * s, t - .15))], 10)
        sweep_var(f'Root {m}', b.c_parts, path, lambda u: .75 - .25 * u, lambda u: .65 - .2 * u, lambda p: Vector((0, 0, 1)), sides=24)
    st = b.spec['stone']['size']
    return [('Centre stone' if k == 2 else f'Family stone {k + 1} accent', x * s, y * s, t - .25, st, 'bezel') for k, (x, y) in enumerate(tips)], .98 * s


def cross(b, s, t):
    """A plain cross with softly flared arms and one stone at its heart."""
    w, W, a = .17, .23, .62                                 # half-width at the heart and at the ends; the arms' reach
    p = [(-w, w), (-W, 1), (W, 1), (w, w), (a, W), (a, -W), (w, -w), (W, -1.25), (-W, -1.25), (-w, -w), (-a, -W), (-a, W)]
    p = [(x * s, y * s) for x, y in p]
    h = puff('Cross', b.c_parts, soft(Polygon(p), .06 * s), t, .25)
    return [('Centre stone', 0, 0, h(0, 0), b.spec['stone']['size'], 'flush')], .97 * s


def crest(b, s, t):
    """A small shield with a raised border and three stones down it."""
    p = [(-.80, .92), (0, 1.0), (.80, .92), (.80, .05), (.52, -.60), (0, -1.05), (-.52, -.60), (-.80, .05)]
    sh = soft(Polygon([(x * s, y * s) for x, y in p]), .14 * s)
    puff('Crest border', b.c_parts, sh, t, 0, edge=.45)
    h = puff('Crest field', b.c_parts, sh.buffer(-.17 * s), t + .55, .12, edge=.4)
    st = b.spec['stone']['size']
    return [('Centre stone', 0, .02 * s, h(0, .02 * s), st, 'flush'), ('Crest stone 2 accent', 0, .50 * s, h(0, .5 * s), st * .8, 'flush'), ('Crest stone 3 accent', 0, -.44 * s, h(0, -.44 * s), st * .8, 'flush')], .96 * s


def initials(b, s, t):
    """A round face left plain for initials, one stone low at its edge."""
    puff('Face', b.c_parts, Point(0, 0).buffer(s, quad_segs=40), t, 0, edge=.45)
    h = puff('Raised face', b.c_parts, Point(0, 0).buffer(.84 * s, quad_segs=40), t + .5, .15, edge=.35)
    return [('Centre stone', 0, -.56 * s, h(0, -.56 * s), b.spec['stone']['size'], 'flush')], .9 * s


PICTURES = {'daisy': daisy, 'marula': marula, 'butterfly': butterfly, 'star': star_one, 'bolt': bolt, 'hexagon': hexagon, 'tree': family_tree,
            'cross': cross, 'crest': crest, 'initials': initials}


# --- how it is worn --------------------------------------------------------------------------------------------------
def motif(b):
    m = b.spec['motif']; s, t = float(m['r']), float(m.get('t', 1.9)); mount = m['mount']
    stones, top = PICTURES[m['picture']](b, s, t)
    M = Matrix.Identity(4)
    if mount == 'ring':
        b.inner_d = uk_to_inner_diameter(b.spec['size']); w, th = m.get('shank', [2.6, 1.7])
        b.shank(width=[w, w * 1.45], thickness=[th, th + .2])
        M = Matrix.Translation((0, 0, b.inner_d / 2 + th + .2 - .55))
    elif mount == 'bangle':
        inner = float(m.get('inner', 44.0)); w, th = m.get('band', [3.4, 2.2]); R = inner / 2 + th / 2
        half = math.asin(float(m.get('gap', 20.0)) / 2 / R); a0, a1 = math.pi + half, TAU + math.pi - half
        path = [Vector((R * math.sin(a0 + (a1 - a0) * i / 240), 0, R * math.cos(a0 + (a1 - a0) * i / 240))) for i in range(241)]
        sweep_var('Bangle', b.c_parts, path, lambda u: w / 2 * _ease(u, .035), lambda u: th / 2 * _ease(u, .035), lambda p: Vector((p.x, 0, p.z)))
        M = Matrix.Translation((0, 0, R + th / 2 - .55))
        b.notes.append(f'open bangle {inner:.0f} mm inside: eases on, closes a little to fit; the ends are rounded')
    if mount in ('ring', 'bangle'):                         # the picture is set on the band
        for o in b.c_parts.objects:
            if o.name.split('.')[0] not in ('Shank', 'Bangle') and not o.name.lower().startswith('shank'):
                o.matrix_world = M @ o.matrix_world
    deep = float(m.get('hole', 6.0))
    for name, x, y, z, size, how in stones:
        st = {**b.spec['stone'], 'size': size}; at = M @ Matrix.Translation((x, y, z))
        if how == 'bezel': bezel_at(b, st, at, name, foot=float(m.get('foot', .7)))
        else: flush_at(b, st, at, name, hole_depth=deep if mount == 'pendant' or 'hole' in m else _probe(st)[1] + .4)
    mid = t / 2
    if mount == 'pendant':
        bi, wire = float(m.get('bail_inner', 2.6)), float(m.get('wire', 1.1))
        geom.ring_wire('Bail', b.c_parts, Vector((float(m.get('bail_x', 0)), top + bi / 2 + wire / 2 - .5, mid)), bi / 2 + wire / 2, wire, normal=Vector((1, 0, 0)))
        b.notes.append("sold on a chain of the customer's length")
    elif mount == 'stud':
        post = bpy.data.collections.get('Post') or geom.collection('Post', b.root)
        geom.cylinder('Post (solder, do not cast)', post, Vector((0, 0, .3)), Vector((0, 0, -10.0)), .8)
        b.notes.append('screw-back post: 0.8 mm threaded hard wire, soldered to the back')
    elif mount == 'brooch':
        L = float(m.get('pin', 8.5))
        for x in (-L, L):
            geom.cylinder(f'Pin post {x}', b.c_parts, Vector((x, 0, .9)), Vector((x, 0, -2.2)), 2.0)
        geom.cylinder('Pin', b.c_parts, Vector((-L - .9, 0, -2.0)), Vector((L + 1.3, 0, -2.0)), .95)
        b.notes.append('the pin turns on a hinge and locks in a safety catch in production; shown closed')
    elif mount == 'lever':                                  # the ear wire and its lever, as the Lever-back Drop's
        k = Vector((0, top + .5, mid)); at = lambda y, z: Vector((0, top + y, mid - z))
        sphere('Lever-back knuckle', b.c_parts, k, 1.2)
        geom.sweep('Ear wire', b.c_parts, smooth([k, at(6, .4), at(11, 1.5), at(13, 5.5), at(10, 9), at(4, 9.6), at(.5, 9.2)], 12), .5, sides=20)
        lp = smooth([k, at(-1.7, 4.5), at(-1.9, 7.6), at(-1.05, 8.9)], 12)
        sweep_var('Lever', b.c_parts, lp, lambda u: .62, lambda u: .56, lambda p: Vector((1, 0, 0))); sphere('Lever tip', b.c_parts, lp[-1], .7)
        b.notes.append('lever-back: the lever is a separate spring part in production; shown closed')
    elif mount == 'cufflink':
        geom.cylinder('Post', b.c_parts, Vector((0, 0, .6)), Vector((0, 0, -9.0)), 2.6)
        bar = smooth([Vector((x, 0, z)) for x, z in ((-6.5, -9.4), (-3, -9.9), (0, -10), (3, -9.9), (6.5, -9.4))], 10)
        sweep_var('Whale-back toggle', b.c_parts, bar, lambda u: 1.5 * _ease(u, .12), lambda u: 1.2 * _ease(u, .12), lambda p: Vector((0, 0, 1)))
        b.notes.append('whale-back toggle: swivels on a pin in production; shown closed')
    if mount != 'ring': b.inner_d = None
    b.sprue_at = Vector((0, -s * .8, 0)) if mount not in ('ring', 'bangle') else Vector((0, 0, -(b.inner_d or 44) / 2 - 1))
    return b.combine()


def jubilee(b):
    """The Jubilee Ring: a broad, low band with a row of seven stones sunk along it, largest in the middle, one for
    each decade or each milestone: nothing stands above the metal."""
    w = float(b.spec.get('band', 6.4)); b.shank(width=[w * .62, w], thickness=[1.9, 2.3])
    r = b.inner_d / 2 + 2.3; big = b.spec['stone']['size']; sizes = [big * f for f in (.62, .74, .88, 1, .88, .74, .62)]
    count = int(b.spec.get('count', 7)); sizes = sizes[(7 - count) // 2:(7 + count) // 2 + 1][:count]
    gap = .75; xs = [0.0]
    for p, q in zip(sizes, sizes[1:]): xs.append(xs[-1] + (p + q) / 2 + gap)
    mid = xs[count // 2]
    for k, (x, sz) in enumerate(zip(xs, sizes)):
        a = (x - mid) / r; n = Vector((math.sin(a), 0, math.cos(a))); rr = geom.shank_surface(b.inner_d, b.shank_t, abs(math.degrees(a))) if hasattr(geom, 'shank_surface') else r
        st = {**b.spec['stone'], 'size': round(sz, 2)}
        flush_at(b, st, geom.frame_from(n * rr, n), 'Centre stone' if k == count // 2 else f'Jubilee stone {k + 1} accent')
    return b.combine()


TEMPLATES = {'motif': motif, 'jubilee': jubilee}
