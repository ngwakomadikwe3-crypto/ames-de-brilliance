# SPDX-License-Identifier: GPL-3.0-or-later
"""Geometry helpers in millimetres. Ring convention: the finger axis is Y, 12 o'clock (the head) is +Z, the wearer
looks along -Y. Every profile is defined in absolute mm, so a ring is resized by changing the circle it is swept
around, never by scaling: prongs, seats and walls keep their sizes at every finger size."""

import math

import bmesh
import bpy
from mathutils import Matrix, Vector

TAU = math.tau


def setup_scene_mm(scene=None):
    """Metric, 1 Blender unit = 1 mm, grams. JewelCraft and the STL/print tools read these."""
    sc = scene or bpy.context.scene
    u = sc.unit_settings
    u.system = 'METRIC'
    u.scale_length = 0.001
    u.length_unit = 'MILLIMETERS'
    u.mass_unit = 'GRAMS'
    sc['ames_units'] = 'mm'
    # sensible viewport clipping for mm-scale work
    for area in getattr(bpy.context.screen, 'areas', []) or []:
        if area.type == 'VIEW_3D':
            for sp in area.spaces:
                if sp.type == 'VIEW_3D':
                    sp.clip_start, sp.clip_end = 0.01, 10000


def collection(name, parent=None, clear=False):
    c = bpy.data.collections.get(name)
    if c is None:
        c = bpy.data.collections.new(name)
        (parent or bpy.context.scene.collection).children.link(c)
    elif clear:
        for o in list(c.all_objects):
            bpy.data.objects.remove(o, do_unlink=True)
        for ch in list(c.children):
            bpy.data.collections.remove(ch)
    return c


def mesh_object(name, verts, faces, coll, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.validate()
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


# --- ring shank -----------------------------------------------------------------------------------------------------
def fillet_polygon(pts, radius, min_turn_deg=25.0, n=4, at=None):
    """Round every corner of a closed 2D polygon that turns by more than min_turn_deg, with a quadratic arc cut back
    by up to `radius` along each edge: polished edges instead of knife corners, sizes otherwise unchanged."""
    out = []
    k = len(pts)
    for i in range(k):
        a, b, c = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % k])
        u, v = a - b, c - b
        if u.length < 1e-9 or v.length < 1e-9:
            continue
        turn = math.degrees(math.pi - u.angle(v))
        if (at is not None and i not in at) or (at is None and turn < min_turn_deg):
            out.append(tuple(b)); continue
        t = min(radius, u.length * 0.45, v.length * 0.45)
        p0, p2 = b + u.normalized() * t, b + v.normalized() * t
        for j in range(n + 1):
            s_ = j / n
            q = p0 * (1 - s_) ** 2 + b * (2 * (1 - s_) * s_) + p2 * s_ * s_
            out.append((q.x, q.y))
    return out


# style: (outer edge height as a share of t, inner edge rise as a share of t, outer shape)
PROFILES = {
    'comfort': (0.68, 0.22, 'court'),  # court: a low crown with defined shoulders, gently domed inside (slides over the
                                       # knuckle). A full half-round dome read as a soft plastic tube in the studio light
    'd':       (0.45, 0.0, 'dome'),    # classic D: flat inside, domed outside
    'flat':    (0.9, 0.06, 'dome'),    # flat court-free band with softened edges
    'knife':   (0.4, 0.15, 'peak'),    # knife edge: a ridge along the top
}


def shank_profile(style, w, t, n=40):
    """Closed cross-section [(r, y)] in mm, counter-clockwise; r = 0 is the innermost finger surface (at y = 0), so the
    inner diameter stays exact whatever the style. The outline is built from y, never scaled with the ring."""
    edge_o, edge_i, shape = PROFILES.get(style, PROFILES['comfort'])
    to, ti = edge_o * t, edge_i * t
    half = n // 2
    outer, inner = [], []
    for i in range(half + 1):
        q = math.cos(math.pi * i / half)                        # 1 .. -1, dense near the edges
        y = q * w / 2
        x = abs(2 * y / w)
        if shape == 'peak':
            ro = to + (t - to) * (1 - x) ** 1.2
        elif shape == 'court':                                  # a superellipse: flatter crown, shoulders that turn
            ro = to + (t - to) * max(0.0, 1 - x ** 2.6) ** (1 / 2.6)   # crisply into the sides
        else:
            ro = to + (t - to) * math.sqrt(max(0.0, 1 - x * x))
        ri = ti * (1 - math.sqrt(max(0.0, 1 - x * x)))
        outer.append((ro, y))
        inner.append((ri, -y))
    pts = outer + inner                                           # top from +y to -y, then the inside back to +y
    # polished edges, not knife corners: always the same four corners, so every section of a tapering shank has the
    # same number of points
    corners = {0, half, half + 1, len(pts) - 1}
    return fillet_polygon(pts, min(0.22 if shape == 'court' else 0.35, 0.18 * t, 0.12 * w), at=corners)


def shank(name, coll, inner_d, style='comfort', width=(2.2, 2.6), thickness=(1.6, 2.0), segments=288, prof_n=40):
    """A ring shank. width/thickness: (at 6 o'clock, at 12 o'clock) in mm, eased between with a cosine, so a solitaire
    can rise toward its head. Returns the object; its inner surface at the innermost point is exactly inner_d."""
    r = inner_d / 2
    verts, faces = [], []
    for k in range(segments):
        a = TAU * k / segments                       # 0 at 12 o'clock
        f = (1 + math.cos(a)) / 2                    # 1 at the top, 0 at the bottom
        w = width[0] + (width[1] - width[0]) * f
        t = thickness[0] + (thickness[1] - thickness[0]) * f
        d = Vector((math.sin(a), 0, math.cos(a)))
        for rr, y in shank_profile(style, w, t, prof_n):
            verts.append(d * (r + rr) + Vector((0, y, 0)))
    m = len(shank_profile(style, width[0], thickness[0], prof_n))
    for k in range(segments):
        k2 = (k + 1) % segments
        for j in range(m):
            j2 = (j + 1) % m
            faces.append((k * m + j, k * m + j2, k2 * m + j2, k2 * m + j))
    ob = mesh_object(name, verts, faces, coll)
    ob['ames_inner_d'] = inner_d
    return ob


def shank_surface(inner_d, thickness, a):
    """Outer surface radius (from the ring centre) at angle a for a shank built with the same thickness pair."""
    f = (1 + math.cos(a)) / 2
    return inner_d / 2 + thickness[0] + (thickness[1] - thickness[0]) * f


# --- wires, rings, posts --------------------------------------------------------------------------------------------
def sweep(name, coll, path, radius, closed=False, sides=32, caps=True, radius_up=None, up=None):
    """A wire of `radius` along `path` (list of Vectors). radius_up: a different radius toward the path's normal
    (for a flat-oval section, e.g. a low, wide base ring); the normal starts as world +Z where it can."""
    n = len(path)
    verts, faces = [], []
    prev_n = None
    for i, p in enumerate(path):
        if closed:
            t = (path[(i + 1) % n] - path[i - 1]).normalized()
        else:
            t = (path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized()
        if prev_n is None:
            a = (up.normalized() if up is not None and abs(t.dot(up.normalized())) < 0.9 else
                 (Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))))
            nrm = (a - t * a.dot(t)).normalized()
        else:
            nrm = (prev_n - t * prev_n.dot(t)).normalized()
        prev_n = nrm
        b = t.cross(nrm)
        ru = radius if radius_up is None else radius_up
        for j in range(sides):
            u = TAU * j / sides
            verts.append(p + nrm * (math.cos(u) * ru) + b * (math.sin(u) * radius))
    rings = n if closed else n - 1
    for i in range(rings):
        i2 = (i + 1) % n
        for j in range(sides):
            j2 = (j + 1) % sides
            faces.append((i * sides + j, i * sides + j2, i2 * sides + j2, i2 * sides + j))
    if not closed and caps:
        verts.append(path[0]); c0 = len(verts) - 1
        verts.append(path[-1]); c1 = len(verts) - 1
        for j in range(sides):
            j2 = (j + 1) % sides
            faces.append((j2, j, c0))
            faces.append(((n - 1) * sides + j, (n - 1) * sides + j2, c1))
    return mesh_object(name, verts, faces, coll)


def taper_sweep(name, coll, path, side, up_r=None, up=None, sides=22, round_end=True):
    """A forged-looking bar: the section (side x up_r, mm) changes along the path, and the end closes in a small dome
    (a claw's tip) instead of a flat cut. side/up_r: one radius per path point."""
    up_r = list(up_r or side); side = list(side); path = list(path)
    if round_end:                                         # the dome: rings that shrink along a quarter circle
        t = (path[-1] - path[-2]).normalized(); p, a, b = path[-1], side[-1], up_r[-1]
        for k in range(1, 6):
            q = math.pi / 2 * k / 6
            path.append(p + t * (min(a, b) * math.sin(q))); side.append(a * math.cos(q)); up_r.append(b * math.cos(q))
        path.append(p + t * min(a, b) * 0.995); side.append(a * 0.08); up_r.append(b * 0.08)
    n = len(path); verts, faces = [], []; prev = None
    for i, p in enumerate(path):
        t = (path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized()
        if prev is None:
            a = up.normalized() if up is not None and abs(t.dot(up.normalized())) < 0.95 else (Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0)))
        else:
            a = prev
        nrm = (a - t * a.dot(t)).normalized(); prev = nrm; bi = t.cross(nrm)
        for j in range(sides):
            u = TAU * j / sides
            verts.append(p + nrm * (math.cos(u) * up_r[i]) + bi * (math.sin(u) * side[i]))
    for i in range(n - 1):
        for j in range(sides):
            j2 = (j + 1) % sides
            faces.append((i * sides + j, i * sides + j2, (i + 1) * sides + j2, (i + 1) * sides + j))
    faces.append(tuple(range(sides - 1, -1, -1))); faces.append(tuple((n - 1) * sides + j for j in range(sides)))
    return mesh_object(name, verts, faces, coll)


def circle_path(center, radius, normal=Vector((0, 0, 1)), n=160, rx=None, ry=None):
    normal = normal.normalized()
    a = Vector((1, 0, 0)) if abs(normal.x) < 0.9 else Vector((0, 1, 0))
    u = (a - normal * a.dot(normal)).normalized(); v = normal.cross(u)
    rx = rx or radius; ry = ry or radius
    return [center + u * (rx * math.cos(TAU * i / n)) + v * (ry * math.sin(TAU * i / n)) for i in range(n)]


def ring_wire(name, coll, center, radius, wire_d, normal=Vector((0, 0, 1)), rx=None, ry=None):
    return sweep(name, coll, circle_path(center, radius, normal, rx=rx, ry=ry), wire_d / 2, closed=True)


def cylinder(name, coll, p0, p1, d, sides=24):
    return sweep(name, coll, [p0, p1], d / 2, closed=False, sides=sides)


def band_ring(name, coll, center, r_in, r_out, z0, z1, n=192, rx_scale=1.0, edge=0.22, taper=0.0):
    """A frame ring around +Z (halos, bezels): a rectangular section with polished, rounded edges. taper: how much
    narrower the outside is at the bottom than at the top (a bezel cup that slims toward the band)."""
    sec = fillet_polygon([(r_in, z0), (r_out - taper, z0), (r_out, z1), (r_in, z1)], min(edge, (r_out - r_in - taper) * 0.3, (z1 - z0) * 0.3), n=5)
    m = len(sec)
    verts, faces = [], []
    for i in range(n):
        a = TAU * i / n
        c, s = math.cos(a), math.sin(a)
        for rr, z in sec:
            verts.append(center + Vector((c * rr * rx_scale, s * rr, z)))
    for i in range(n):
        i2 = (i + 1) % n
        for j in range(m):
            j2 = (j + 1) % m
            faces.append((i * m + j, i * m + j2, i2 * m + j2, i2 * m + j))
    return mesh_object(name, verts, faces, coll, smooth=True)


def lathe(name, coll, section, n=160, rx_scale=1.0):
    """A closed (r, z) outline turned round +Z."""
    m = len(section); verts, faces = [], []
    for i in range(n):
        c, s = math.cos(TAU * i / n), math.sin(TAU * i / n)
        verts += [Vector((c * r * rx_scale, s * r, z)) for r, z in section]
    for i in range(n):
        i2 = (i + 1) % n
        for j in range(m):
            j2 = (j + 1) % m
            faces.append((i * m + j, i * m + j2, i2 * m + j2, i2 * m + j))
    return mesh_object(name, verts, faces, coll)


def frame_from(origin, z_axis, y_hint=Vector((0, 1, 0))):
    """A 4x4 matrix at origin whose local +Z is z_axis and whose local +Y leans toward y_hint."""
    z = z_axis.normalized()
    y = y_hint - z * y_hint.dot(z)
    if y.length < 1e-6:
        y = Vector((0, 0, 1)) - z * z.z
        if y.length < 1e-6:
            y = Vector((0, 1, 0)) - z * z.y
    y.normalize(); x = y.cross(z)
    m = Matrix((x, y, z)).transposed().to_4x4()
    m.translation = origin
    return m
