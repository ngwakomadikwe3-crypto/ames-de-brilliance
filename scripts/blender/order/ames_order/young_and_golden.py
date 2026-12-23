# SPDX-License-Identifier: GPL-3.0-or-later
"""AMES for children and for older wearers (Dec 2026): eight new templates, built from scratch on the order kit.

Children: nothing to snag or scratch (no claws, rounded ends and edges), small light stones, pieces that grow.
  kids_stud      The Little Star Studs   a small stone in a bezel, low and smooth, on a pad and post (screw backs)
  kids_bangle    The First Bangle        an open bangle with ball ends that eases on, one bezel stone at the front
  kids_heart     The Little Heart        a heart stone in round-tipped claws on a closed bail, with a fine chain
  kids_ring      The Growing Ring        an open bypass ring that eases up a size, a bezel stone on each end
Older wearers: easy to put on, comfortable, settings that lie low and never catch on knitwear.
  comfort_band   The Comfort Band        a wide comfort-fit band, three stones flush-set into the metal
  easy_cuff      The Easy Cuff           an open cuff, no clasp to work: it slides on from the side; five flush stones
  leverback      The Lever-back Drop     a bezel drop on a lever-back that clicks shut (easier than a butterfly back)
  family_ring    The Family Ring         five bezel stones in a row, one for each child or grandchild
Then (Dec 2026) each audience split, every kind of jewellery for each: girls and boys, women and men.
  disc_pendant   a round or shield disc on a bail, softly domed, its stones flush (a boy's tag, a man's medallion,
                 a woman's family pendant with three stones)
  dome_stud      a small polished dome on a screw-back post, one stone flush at its crown (a boy's stud)
  cufflink       a domed face with a flush stone on a post and a whale-back toggle (a man's pair)
  kids_bangle and easy_cuff take a flat profile, a flush stone and a stone count, for the boys' and men's versions.

Same conventions as pieces.py: millimetres, ring centre at the origin with the finger along Y and the head up +Z;
parts in b.c_parts are united, b.c_cut subtracted, every build goes through the casting checks.
"""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector

from . import geom, jc
from .rules import uk_to_inner_diameter

TAU = math.tau


def _probe(st):
    g = jc.gem(st.get('cut', 'ROUND'), st.get('stone', 'DIAMOND'), float(st.get('size', 3.0)), st.get('width'))
    crown, pav = jc.gem_z(g); dims = jc.gem_dims(g); bpy.data.objects.remove(g)
    return crown, pav, dims


def _moved(ob, M):
    ob.matrix_world = M @ ob.matrix_world
    return ob


def bezel_at(b, st, M, name, foot=1.0, wall=None):
    """A bezel setting built upright (girdle up the local +Z) and placed by M: the stone, its cup with a light opening
    underneath, the seat and the opening above the girdle. Its foot reaches `foot` mm below local z 0, to sit in the
    metal it grows from. Returns the cup's outer radius."""
    r = b.rules
    crown, pav, dims = _probe(st)
    girdle_z = pav + 0.3
    g = jc.gem(st.get('cut', 'ROUND'), st.get('stone', 'DIAMOND'), float(st.get('size', 3.0)), st.get('width'),
               matrix=M @ Matrix.Translation((0, 0, girdle_z)), collection=b.c_gems, name=name)
    b.gems.append(g)
    a, bb = dims.x / 2, dims.y / 2
    fin = bool(b.spec.get('render'))
    ring = b.spec['piece'] in ('kids_ring', 'family_ring', 'night_sky', 'cluster') or (b.spec.get('motif') or {}).get('mount') == 'ring'   # the rings the audit rebuilt; every other piece keeps the cup it has in the app
    wall = wall or r.bezel_wall if not ring else (min(0.55, 0.3 + 0.05 * float(st.get('size', 3.0))) if fin else wall) or wall or r.bezel_wall   # finished: thinned as the setter pushes it over
    lip = (0.2 if ring else r.bezel_lip_set) if fin else r.bezel_lip_cast
    z0, z1 = -foot, girdle_z + lip
    R_out = bb + r.seat_clearance + wall
    if ring:
        # a small tulip cup, not a length of tube; cast with a full straight lip, finished with a fine burnished edge
        H = girdle_z - z0
        out = [(R_out * (0.66 + 0.34 * math.sin(math.pi / 2 * min(1.0, i / 10)) ** 1.1), z0 + (H - 0.2) * i / 10) for i in range(11)]
        sec = [(bb * 0.42, z0)] + out + [(R_out, girdle_z), (R_out - (0.04 if fin else 0), z1 - 0.08), (R_out - (0.12 if fin else 0.08), z1), (bb * 0.42, z1)]
        _moved(geom.lathe(f'{name} bezel', b.c_parts, sec, n=96, rx_scale=a / bb), M)
    else:
        _moved(geom.band_ring(f'{name} bezel', b.c_parts, Vector((0, 0, 0)), bb * 0.42, R_out, z0, z1, rx_scale=a / bb, edge=0.25,
                              taper=min(0.5, wall * 0.5)), M)
    jc.cutters([g], r, hole=False, collection=b.c_cut, straight_top=True)
    seat = max(0.01 * dims.y, r.seat_clearance)
    op = geom.cylinder(f'{name} opening', b.c_cut, Vector((0, 0, girdle_z - 0.02)), Vector((0, 0, z1 + 1.0)), 2 * (bb + seat), sides=96)
    op.scale.x = (a + seat) / (bb + seat)
    _moved(op, M)
    return R_out


def flush_at(b, st, M, name, hole_depth=6.0):
    """A flush (gypsy) setting: the stone sunk into the metal, its table just below the surface (local z 0, surface
    normal +Z), the metal burnished round the girdle. Nothing stands proud to catch on clothes."""
    r = b.rules
    crown, pav, dims = _probe(st)
    girdle_z = -(crown + 0.08)                       # the table 0.08 mm under the surface
    g = jc.gem(st.get('cut', 'ROUND'), st.get('stone', 'DIAMOND'), float(st.get('size', 2.0)), st.get('width'),
               matrix=M @ Matrix.Translation((0, 0, girdle_z)), collection=b.c_gems, name=name)
    b.gems.append(g)
    jc.cutters([g], r, hole=True, collection=b.c_cut, hole_depth=hole_depth)
    # the opening: a little smaller than the girdle (the burnished lip holds the stone), widening in a bright-cut cone
    rr = dims.y / 2
    z0, z1 = girdle_z + 0.05, 0.6
    path = [Vector((0, 0, z0 + (z1 - z0) * i / 8)) for i in range(9)]
    flare = lambda u: rr * 0.9 + 0.75 * (z1 - z0) * u               # a true cone: the lip thickens away from the stone
    cone = sweep_var(f'{name} burnish', b.c_cut, path, flare, flare, lambda p: Vector((1, 0, 0)), sides=48)
    _moved(cone, M)
    # the lip over the girdle is a knife edge by design: the setter cuts the seat and burnishes the lip down after
    # casting (as melee seat edges are, which the checks already treat so for stones up to 2.5 mm)
    c = (M @ Matrix.Translation((0, 0, girdle_z))).translation.copy()
    b.soft_zones.append((lambda q, c=c, rad=rr + 0.5: (q - c).length < rad, 'the flush settings\' lips (seat cut and burnished by the setter after casting)'))
    b.notes.append(f'{name}: flush set, table {0.08:.2f} mm under the surface')


def sphere(name, coll, c, rad):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=20, radius=rad)
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); coll.objects.link(ob)
    for p in me.polygons:
        p.use_smooth = True
    ob.location = c
    return ob


def sweep_var(name, coll, path, rw, rt, up_fn, sides=40):
    """A band along `path` whose section is an ellipse: rw(u) across (the width) and rt(u) along up_fn(p) (the
    thickness direction), u 0..1. Ends taper to rounded tips when rw and rt fall toward 0 there."""
    n = len(path); verts, faces = [], []
    for i, p in enumerate(path):
        u = i / (n - 1)
        t = (path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized()
        up = up_fn(p); up = (up - t * up.dot(t)).normalized(); side = t.cross(up)
        for j in range(sides):
            a = TAU * j / sides
            verts.append(p + up * (math.cos(a) * rt(u)) + side * (math.sin(a) * rw(u)))
    for i in range(n - 1):
        for j in range(sides):
            j2 = (j + 1) % sides
            faces.append((i * sides + j, i * sides + j2, (i + 1) * sides + j2, (i + 1) * sides + j))
    verts.append(path[0]); c0 = len(verts) - 1; verts.append(path[-1]); c1 = len(verts) - 1
    for j in range(sides):
        j2 = (j + 1) % sides
        faces.append((j2, j, c0)); faces.append(((n - 1) * sides + j, (n - 1) * sides + j2, c1))
    return geom.mesh_object(name, verts, faces, coll)


def plate(name, coll, outline, t, dome=0.0, n=160, m=10, rings=8):
    """A plate lying on z=0 with its face at z=t: an outline(a, inset) -> (x, y) closed shape, every edge rolled round
    (a half-round of radius t/2: nothing to catch), the face rising in a soft dome of `dome` mm to its centre."""
    e = t / 2; verts, faces, loops = [], [], []
    def ring(inset, z):
        loops.append(len(verts)); verts.extend(Vector((*outline(TAU * i / n, inset), z)) for i in range(n))
    for k in range(m + 1):                                   # the rolled edge, from the back round to the face
        ph = -math.pi / 2 + math.pi * k / m
        ring(e - e * math.cos(ph), e + e * math.sin(ph))
    x0, y0 = outline(0, 0); x1, y1 = outline(math.pi / 2, 0)
    reach = min(math.hypot(x0, y0), math.hypot(x1, y1)) - e      # how far the face runs in to its centre
    for j in range(1, rings):
        f = j / rings; ring(e + reach * f * 0.98, t + dome * (1 - (1 - f) ** 2))
    for a, b2 in zip(loops, loops[1:]):
        for i in range(n):
            i2 = (i + 1) % n; faces.append((a + i, a + i2, b2 + i2, b2 + i))
    verts.append(Vector((0, 0, t + dome))); top = len(verts) - 1
    verts.append(Vector((0, 0, 0))); bot = len(verts) - 1
    last, first = loops[-1], loops[0]
    for i in range(n):
        i2 = (i + 1) % n; faces.append((last + i, last + i2, top)); faces.append((first + i2, first + i, bot))
    return geom.mesh_object(name, verts, faces, coll)


def _oval(rx, ry, e=2.0):
    """An oval (e=2) or a softened square (e>2, a superellipse) outline for plate()."""
    def outline(a, inset):
        c, s_ = math.cos(a), math.sin(a)
        k = 2.0 / e
        return (rx - inset) * math.copysign(abs(c) ** k, c), (ry - inset) * math.copysign(abs(s_) ** k, s_)
    return outline


def _shield(w, h):
    """A shield: square shoulders, sides curving to a rounded point at the bottom (-Y)."""
    def outline(a, inset):
        c, s_ = math.cos(a), math.sin(a)
        if s_ >= 0:                                   # the top half: a softened square
            x, y = (w / 2) * math.copysign(abs(c) ** 0.5, c), (h * 0.42) * s_ ** 0.5
        else:                                         # the bottom half narrows to its point
            x, y = (w / 2) * math.copysign(abs(c) ** 0.8, c) * (0.35 + 0.65 * (1 - abs(s_))), -(h * 0.58) * abs(s_)
        L = math.hypot(x, y) or 1
        return x * (1 - inset / L), y * (1 - inset / L)
    return outline


def smooth(points, per=10):
    """A Catmull-Rom curve through the points (wires bend smoothly: a sharp corner pinches a swept tube)."""
    P = [points[0]] + list(points) + [points[-1]]; out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for s in range(per):
            t = s / per; t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(points[-1])
    return out


def _ease(u, k=0.06):
    """1 along the piece, easing to a rounded tip in the last k of each end."""
    e = min(u, 1 - u) / k
    return 1.0 if e >= 1 else math.sqrt(max(0.0, 1 - (1 - e) ** 2)) * 0.75 + 0.25


# ---- children -----------------------------------------------------------------------------------------------------
def kids_stud(b):
    """The Little Star Studs: a 3 mm stone in a smooth bezel (no claws to catch a jumper or a curl), on a pad; the
    post is a separate hard wire, soldered (for screw backs)."""
    st = b.spec['stone']
    R = bezel_at(b, st, Matrix.Identity(4), 'Centre stone', foot=0.35)     # a shallow cup: delicate, not a tube
    geom.cylinder('Solder pad', b.c_parts, Vector((0, 0, 0.1)), Vector((0, 0, -0.6)), R * 1.1)
    post = bpy.data.collections.get('Post') or geom.collection('Post', b.root)
    geom.cylinder('Post (solder, do not cast)', post, Vector((0, 0, -0.4)), Vector((0, 0, -10.0)), 0.8)
    b.notes.append('screw-back post: 0.8 mm threaded hard wire, soldered to the pad')
    b.sprue_at = Vector((0, 0, -0.6))
    return b.combine()


def kids_bangle(b):
    """The First Bangle: an open bangle (a 20 mm gap) that eases over a small hand and closes a little to fit, ball
    ends so nothing scratches, and one stone in a bezel at the front. Its plane is XZ, the wrist along Y."""
    kb = b.spec.get('bangle', {})
    flat = kb.get('profile') == 'flat'                   # the boys' bangle: a flat, wider band, the stone flush
    inner = float(kb.get('inner', 44.0)); w, t = (4.6, 2.2) if flat else (3.2, 2.4)
    R = inner / 2 + t / 2
    gap = float(kb.get('gap', 20.0)); half = math.asin(min(.95, gap / 2 / R))
    a0, a1 = math.pi + half, TAU + math.pi - half        # from beside the gap (bottom), round over the top, back
    path = [Vector((R * math.sin(a0 + (a1 - a0) * i / 240), 0, R * math.cos(a0 + (a1 - a0) * i / 240))) for i in range(241)]
    if flat:                                             # rounded tips instead of balls: smooth to a small hand
        sweep_var('Bangle', b.c_parts, path, lambda u: w / 2 * _ease(u, .04), lambda u: t / 2 * _ease(u, .04), lambda p: Vector((p.x, 0, p.z)))
        flush_at(b, b.spec['stone'], Matrix.Translation(Vector((0, 0, R + t / 2))), 'Centre stone')
    else:
        sweep_var('Bangle', b.c_parts, path, lambda u: w / 2, lambda u: t / 2, lambda p: Vector((p.x, 0, p.z)))
        for end in (path[0], path[-1]):                  # ball ends
            sphere('Ball end', b.c_parts, end, 2.0)
        top = Vector((0, 0, R + t / 2 - 0.35))
        bezel_at(b, b.spec['stone'], Matrix.Translation(top), 'Centre stone', foot=1.2)
    b.inner_d = None
    b.sprue_at = Vector((0, 0, -R))
    b.notes.append(f'open bangle {inner:.0f} mm inside, {gap:.0f} mm gap: eases on, closes a little to fit')
    return b.combine()


def _outline(st, n=180):
    """The stone's girdle outline as a radius per angle round its centre (a heart is star-shaped from its centre)."""
    g = jc.gem(st.get('cut', 'ROUND'), st.get('stone', 'DIAMOND'), float(st.get('size', 3.0)), st.get('width'))
    pts = [g.matrix_world @ v.co for v in g.data.vertices]   # JewelCraft keeps a unit mesh and scales the object
    bpy.data.objects.remove(g); bpy.context.view_layer.update()
    band = pts                                         # seen from above, the widest outline is the girdle's
    cx = (min(p.x for p in band) + max(p.x for p in band)) / 2; cy = sum(p.y for p in band) / len(band)
    out = []
    for i in range(n):
        a = TAU * i / n; d = Vector((math.cos(a), math.sin(a), 0))
        best = 0.0
        for p in band:
            q = Vector((p.x - cx, p.y - cy, 0))
            if q.length < 1e-6:
                continue
            if q.normalized().dot(d) > math.cos(TAU / n * 1.6):
                best = max(best, q.length)
        out.append(best)
    for i in range(n):                                     # fill any angle no vertex fell in
        if out[i] == 0.0:
            out[i] = max(out[i - 1], out[(i + 1) % n])
    return out, (cx, cy)


def _offset(rad, centre, d):
    """The outline grown by d mm all round (a true offset, so the wall is as thick at a heart's notch as on its lobes),
    sampled back as a radius per angle from the same centre."""
    from shapely.geometry import LineString, Point, Polygon
    n = len(rad); cx, cy = centre
    poly = Polygon([(cx + rad[i] * math.cos(TAU * i / n), cy + rad[i] * math.sin(TAU * i / n)) for i in range(n)]).buffer(d, quad_segs=16)
    ring = poly.exterior; out = []
    for i in range(n):
        a = TAU * i / n
        hit = ring.intersection(LineString([(cx, cy), (cx + 30 * math.cos(a), cy + 30 * math.sin(a))]))
        pts = [hit] if hit.geom_type == 'Point' else list(getattr(hit, 'geoms', []))
        out.append(min(Point(cx, cy).distance(q) for q in pts) if pts else rad[i] + d)
    return out


def shaped_bezel_at(b, st, M, name, foot=0.8):
    """A closed-back bezel for any shape (a heart, a pear), its wall following the stone's outline at an even
    thickness: the back protects the stone (a child's piece), with a pin hole to clean through."""
    r = b.rules
    crown, pav, dims = _probe(st)
    girdle_z = pav + 0.3
    g = jc.gem(st.get('cut', 'ROUND'), st.get('stone', 'DIAMOND'), float(st.get('size', 3.0)), st.get('width'),
               matrix=M @ Matrix.Translation((0, 0, girdle_z)), collection=b.c_gems, name=name)
    b.gems.append(g)
    rad, (cx, cy) = _outline(st); n = len(rad)
    wall = r.bezel_wall + 0.35   # sturdier than a round bezel: a shaped stone's seat cuts a little wider than its girdle
    lip = r.bezel_lip_set if b.spec.get('render') else r.bezel_lip_cast
    z0, z1 = -foot, girdle_z + lip
    cut = jc.cutters([g], r, hole=False, collection=b.c_cut, straight_top=True)
    Mi = M.inverted(); seat_rad = list(rad)
    for o in cut:                                     # the seat as JewelCraft cut it: the opening and wall follow it
        for v in o.data.vertices:
            q = Mi @ (o.matrix_world @ v.co)
            if girdle_z - 0.4 < q.z < girdle_z + 1.6:
                d = Vector((q.x - cx, q.y - cy, 0)); L = d.length
                if L > 1e-6:
                    k = int(round((math.atan2(d.y, d.x) % TAU) / TAU * n)) % n
                    for j in (k - 1, k, k + 1):
                        seat_rad[j % n] = max(seat_rad[j % n], L)
    opening = _offset(seat_rad, (cx, cy), 0.02)
    outer = _offset(seat_rad, (cx, cy), wall)
    # a solid cup, closed at the back: the outside slims a little toward the back; the seat and the opening are cut
    verts, faces = [], []
    for i in range(n):
        a = TAU * i / n; c, s_ = math.cos(a), math.sin(a)
        verts.append(Vector((cx + c * (outer[i] - 0.35), cy + s_ * (outer[i] - 0.35), z0)))
        verts.append(Vector((cx + c * outer[i], cy + s_ * outer[i], z1)))
    verts += [Vector((cx, cy, z0)), Vector((cx, cy, z1))]
    cb, ct = len(verts) - 2, len(verts) - 1
    for i in range(n):
        i2 = (i + 1) % n
        faces.append((i * 2, i2 * 2, i2 * 2 + 1, i * 2 + 1))
        faces.append((i2 * 2, i * 2, cb)); faces.append((i * 2 + 1, i2 * 2 + 1, ct))
    _moved(geom.mesh_object(f'{name} bezel', verts, faces, b.c_parts), M)
    ov, of = [], []
    for i in range(n):
        a = TAU * i / n; c, s_ = math.cos(a), math.sin(a)
        for z in (girdle_z - 0.02, z1 + 1.0):
            ov.append(Vector((cx + c * opening[i], cy + s_ * opening[i], z)))
    for i in range(n):
        i2 = (i + 1) % n
        of.append((i * 2, i2 * 2, i2 * 2 + 1, i * 2 + 1))
    ov += [Vector((cx, cy, girdle_z - 0.02)), Vector((cx, cy, z1 + 1.0))]
    for i in range(n):
        i2 = (i + 1) % n
        of.append((i2 * 2, i * 2, len(ov) - 2)); of.append((i * 2 + 1, i2 * 2 + 1, len(ov) - 1))
    _moved(geom.mesh_object(f'{name} opening', ov, of, b.c_cut), M)
    return max(outer)


def kids_heart(b):
    """The Little Heart: a heart stone in a smooth bezel (no claws: nothing for a small hand to catch), facing the
    front (-Y), a closed bail on top, and a fine chain. The chain is shown with the piece; the casting is the pendant."""
    st = b.spec['stone']; pd = b.spec['pendant']
    M = geom.frame_from(Vector((0, 0, 0)), Vector((0, -1, 0)), Vector((0, 0, 1)))
    R = shaped_bezel_at(b, st, M, 'Centre stone')
    # the highest point of the bezel, where the bail rises
    bez = next(o for o in b.c_parts.objects if o.name.startswith('Centre stone bezel'))
    centre_line = [(bez.matrix_world @ v.co) for v in bez.data.vertices]
    zt = max(q.z for q in centre_line if abs(q.x) < 0.25)   # on the centre line: a heart's top dips between its lobes
    wire = max(float(pd.get('wire', 1.0)), b.rules.min_wall + 0.2); inner = float(pd.get('bail_inner', 2.4))
    loop_r = inner / 2 + wire / 2
    c = Vector((0, 0.15, zt + loop_r - 0.15))
    geom.ring_wire('Bail', b.c_parts, c, loop_r, wire, normal=Vector((1, 0, 0)))
    b.sprue_at = Vector((0, 1.0, 0))
    m = b.combine()
    chain = bpy.data.collections.get('Chain') or geom.collection('Chain', b.root)
    top = c.z + loop_r
    loop = [Vector((22 * math.sin(TAU * i / 220), 0.15, top - 0.5 + 32 * (1 - math.cos(TAU * i / 220)))) for i in range(220)]
    geom.sweep('Fine chain', chain, loop, 0.4, closed=True, sides=16)
    b.extras = [o for o in chain.objects]
    b.notes.append(f'bail opening {inner} mm: for a fine chain up to about {inner - 0.6:.1f} mm')
    return m


def kids_ring(b):
    """The Growing Ring: an open bypass ring for a small finger: the band goes round once and its two ends pass each
    other at the top, side by side, each ending in a small bezel stone. Opens a size as the finger grows."""
    b.inner_d = geom_inner = uk_to_inner_diameter(b.spec['size'])
    t = 1.7; R = geom_inner / 2 + t / 2
    a0, a1 = math.radians(-28), math.radians(388)          # past the top on each side
    def at(a):
        f = (a - a0) / (a1 - a0)
        return Vector((R * math.sin(a), -1.55 + 3.1 * f, R * math.cos(a)))
    path = [at(a0 + (a1 - a0) * i / 260) for i in range(261)]
    sweep_var('Bypass band', b.c_parts, path, lambda u: 0.95 * _ease(u, .03), lambda u: t / 2 * _ease(u, .03), lambda p: Vector((p.x, 0, p.z)))
    for k, (a, nm) in enumerate(((a0 + .04, 'Centre stone'), (a1 - .04, 'Second stone accent'))):
        p = at(a); out = Vector((math.sin(a), 0, math.cos(a)))
        bezel_at(b, b.spec['stone'], geom.frame_from(p + out * (t / 2 - 0.3), out), nm, foot=1.0)
    b.sprue_at = Vector((0, 0, -R - t / 2))
    b.notes.append('open bypass band: eases open about one size; not a sizing substitute for a growing child')
    return b.combine()


# ---- older wearers ------------------------------------------------------------------------------------------------
def comfort_band(b):
    """The Comfort Band: a wide, softly domed comfort-fit band (5.5 mm) with three stones flush-set across the top:
    nothing to catch, easy to slide over a knuckle."""
    b.shank(width=[5.5, 5.5], thickness=[2.1, 2.1])      # thick enough that the culets stay clear of the finger
    r_top = b.inner_d / 2 + 2.1
    for k, deg in enumerate((-14, 0, 14)):
        a = math.radians(deg); n = Vector((math.sin(a), 0, math.cos(a)))
        flush_at(b, b.spec['stone'], geom.frame_from(n * r_top, n), 'Centre stone' if k == 1 else f'Side stone {k + 1} accent')
    return b.combine()


def easy_cuff(b):
    """The Easy Cuff: an open cuff with no clasp to work: it slides on from the side over the narrow of the wrist.
    8 mm wide, softly domed, the ends rounded; five stones flush-set along the top."""
    cf = b.spec.get('cuff', {})
    rx, rz = float(cf.get('inner_w', 62.0)) / 2 + 1.1, float(cf.get('inner_h', 50.0)) / 2 + 1.1   # an oval wrist
    gap = float(cf.get('gap', 26.0)); hw, ht = float(cf.get('width', 8.0)) / 2, float(cf.get('thickness', 2.2)) / 2
    count, pitch = int(cf.get('stones', 5)), float(cf.get('pitch', 4.2))
    half = math.asin(min(.95, gap / 2 / rx))
    a0, a1 = math.pi + half, TAU + math.pi - half
    path = [Vector((rx * math.sin(a0 + (a1 - a0) * i / 300), 0, rz * math.cos(a0 + (a1 - a0) * i / 300))) for i in range(301)]
    sweep_var('Cuff', b.c_parts, path, lambda u: hw * _ease(u, .05), lambda u: ht * _ease(u, .05), lambda p: Vector((p.x / rx ** 2, 0, p.z / rz ** 2)))
    mid = (count - 1) / 2
    for k in range(count):
        x = (k - mid) * pitch; z = rz * math.sqrt(max(0.0, 1 - (x / rx) ** 2))
        n = Vector((x / rx ** 2, 0, z / rz ** 2)).normalized()
        flush_at(b, b.spec['stone'], geom.frame_from(Vector((x, 0, z)) + n * ht, n), 'Centre stone' if k == int(mid) else f'Cuff stone {k + 1} accent')
    b.inner_d = None
    b.sprue_at = Vector((0, 0, -rz))
    b.notes.append('open cuff, no clasp: slides on from the side; the ends are rounded')
    return b.combine()


def leverback(b):
    """The Lever-back Drop: a round stone in a bezel, facing the wearer's front (-Y), hanging from a lever-back: the
    ear wire rises, arcs back and down behind the ear, and a hinged lever swings up to click over its end."""
    st = b.spec['stone']
    crown, pav, dims = _probe(st)
    R = bezel_at(b, st, geom.frame_from(Vector((0, 0, 0)), Vector((0, -1, 0)), Vector((0, 0, 1))), 'Centre stone', foot=0.6)
    top = R + 0.2
    # one solid knuckle on top of the bezel: the ear wire and the lever both spring from it (the hinge is inside it)
    knuckle = Vector((0, 0.1, top + 0.1))   # sunk into the bezel's wall, not resting on it
    sphere('Lever-back knuckle', b.c_parts, knuckle, 1.35)
    w = 0.5
    wire = [knuckle, Vector((0, 0.4, top + 6)), Vector((0, 1.5, top + 11)), Vector((0, 5.5, top + 13)),
            Vector((0, 9.0, top + 10)), Vector((0, 9.6, top + 4)), Vector((0, 9.2, top + 0.5))]
    pts = smooth(wire, 12)
    geom.sweep('Ear wire', b.c_parts, pts, w, sides=20)
    lever = [knuckle, Vector((0, 4.5, top - 1.7)), Vector((0, 7.6, top - 1.9)), Vector((0, 8.9, top - 1.05))]   # closed: its tip stops just under the wire's end (a separate spring part)
    lp = smooth(lever, 12)
    sweep_var('Lever', b.c_parts, lp, lambda u: 0.62, lambda u: 0.56, lambda p: Vector((1, 0, 0)))
    sphere('Lever tip', b.c_parts, lp[-1], 0.7)        # a rounded tip, nothing to catch the ear
    b.sprue_at = Vector((0, pav + 0.9, 0))
    b.notes.append('lever-back: the lever is a separate spring part in production; shown closed')
    return b.combine()


def family_ring(b):
    """The Family Ring: five small stones in low bezels across the top of a 3.2 mm band, one for each child or
    grandchild (each in their birthstone, chosen with the house)."""
    b.shank(width=[4.2, 4.6], thickness=[1.8, 2.0])      # as wide as the bezels, so none overhangs the band
    r_top = geom.shank_surface(b.inner_d, b.shank_t, 0.0)
    step = math.degrees((float(b.spec['stone'].get('size', 2.2)) + 0.75) / r_top)   # girdle gap ≈ 0.75 mm: bezels touch, stones don't
    for k, deg in enumerate((-2 * step, -step, 0, step, 2 * step)):
        a = math.radians(deg); n = Vector((math.sin(a), 0, math.cos(a)))   # the row runs along the band, over the top
        bezel_at(b, b.spec['stone'], geom.frame_from(n * (r_top - 0.35), n), 'Centre stone' if k == 2 else f'Family stone {k + 1} accent', foot=0.9)
    return b.combine()


# ---- boys and men ------------------------------------------------------------------------------------------------
def disc_pendant(b):
    """A disc on a bail: round (a medallion) or a shield (a boy's tag), its edge rolled, its face softly domed, its
    stones flush (one at the centre, or a row across it). Built face up (+Z), the bail at +Y; the app stands it up."""
    d = b.spec.get('disc', {})
    t, dome = float(d.get('t', 2.2)), float(d.get('dome', 0.35))
    outline = _shield(float(d.get('w', 12.0)), float(d.get('h', 14.0))) if d.get('shape') == 'shield' else _oval(float(d.get('d', 14.0)) / 2, float(d.get('d', 14.0)) / 2)
    plate('Disc', b.c_parts, outline, t, dome)
    st = b.spec['stone']; count, pitch = int(d.get('stones', 1)), float(d.get('pitch', 3.4))
    mid = (count - 1) / 2
    for k in range(count):
        x = (k - mid) * pitch; f = 1 - min(1.0, abs(x) / max(outline(0, 0)[0] - t / 2, 1))
        z = t + dome * (1 - (1 - f) ** 2)
        flush_at(b, st, Matrix.Translation(Vector((x, 0, z))), 'Centre stone' if k == int(mid) else f'Pendant stone {k + 1} accent')
    top_y = outline(math.pi / 2, 0)[1]
    bi, wire = float(d.get('bail_inner', 2.6)), float(d.get('wire', 1.1))
    geom.ring_wire('Bail', b.c_parts, Vector((0, top_y + bi / 2 + wire / 2 - 0.5, t / 2)), bi / 2 + wire / 2, wire, normal=Vector((1, 0, 0)))
    b.sprue_at = Vector((0, -top_y * 0.8, 0))
    b.notes.append('sold on a chain of the customer\'s length; the bail takes a chain up to 2.2 mm')
    return b.combine()


def dome_stud(b):
    """A small polished dome on a screw-back post, one stone flush at its crown: smooth all over, nothing to catch."""
    d = b.spec.get('dome', {}); dia, t, dome = float(d.get('d', 5.5)), float(d.get('t', 1.4)), float(d.get('dome', 0.9))
    plate('Dome', b.c_parts, _oval(dia / 2, dia / 2), t, dome)
    flush_at(b, b.spec['stone'], Matrix.Translation(Vector((0, 0, t + dome))), 'Centre stone')
    post = bpy.data.collections.get('Post') or geom.collection('Post', b.root)
    geom.cylinder('Post (solder, do not cast)', post, Vector((0, 0, 0.3)), Vector((0, 0, -10.0)), 0.8)
    b.notes.append('screw-back post: 0.8 mm threaded hard wire, soldered to the back')
    b.sprue_at = Vector((0, 0, 0))
    return b.combine()


def cufflink(b):
    """A cufflink: a softly domed face (an oval or a cushion) with a flush stone, on a post with a whale-back toggle
    that turns to pass through the cuff. Built face up (+Z); the toggle's swivel is a separate part in production."""
    c = b.spec.get('cufflink', {}); w, h, t, dome = float(c.get('w', 15.0)), float(c.get('h', 12.0)), float(c.get('t', 2.4)), float(c.get('dome', 0.5))
    plate('Face', b.c_parts, _oval(w / 2, h / 2, 3.2 if c.get('shape') == 'cushion' else 2.0), t, dome)
    # the light hole stops just past the culet: a drilled-through hole would hollow the post into a thin tube
    flush_at(b, b.spec['stone'], Matrix.Translation(Vector((0, 0, t + dome))), 'Centre stone', hole_depth=_probe(b.spec['stone'])[1] + 0.4)
    geom.cylinder('Post', b.c_parts, Vector((0, 0, 0.6)), Vector((0, 0, -9.0)), 2.6)
    bar = smooth([Vector((-6.5, 0, -9.4)), Vector((-3, 0, -9.9)), Vector((0, 0, -10.0)), Vector((3, 0, -9.9)), Vector((6.5, 0, -9.4))], 10)
    sweep_var('Whale-back toggle', b.c_parts, bar, lambda u: 1.5 * _ease(u, .12), lambda u: 1.2 * _ease(u, .12), lambda p: Vector((0, 0, 1)))
    b.sprue_at = Vector((0, 0, -11.0))
    b.notes.append('whale-back toggle: swivels on a pin in production; shown closed')
    return b.combine()


TEMPLATES = {'kids_stud': kids_stud, 'kids_bangle': kids_bangle, 'kids_heart': kids_heart, 'kids_ring': kids_ring,
             'comfort_band': comfort_band, 'easy_cuff': easy_cuff, 'leverback': leverback, 'family_ring': family_ring,
             'disc_pendant': disc_pendant, 'dome_stud': dome_stud, 'cufflink': cufflink}
