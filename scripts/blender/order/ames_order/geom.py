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
# style: (outer edge height as a share of t, inner edge rise as a share of t, outer shape)
PROFILES = {
    'comfort': (0.55, 0.22, 'dome'),   # domed outside, gently domed inside (slides over the knuckle)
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
        else:
            ro = to + (t - to) * math.sqrt(max(0.0, 1 - x * x))
        ri = ti * (1 - math.sqrt(max(0.0, 1 - x * x)))
        outer.append((ro, y))
        inner.append((ri, -y))
    pts = outer + inner                                           # top from +y to -y, then the inside back to +y
    return pts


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
def sweep(name, coll, path, radius, closed=False, sides=20, caps=True):
    """A round wire of `radius` along `path` (list of Vectors)."""
    n = len(path)
    verts, faces = [], []
    prev_n = None
    for i, p in enumerate(path):
        if closed:
            t = (path[(i + 1) % n] - path[i - 1]).normalized()
        else:
            t = (path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized()
        if prev_n is None:
            a = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
            nrm = (a - t * a.dot(t)).normalized()
        else:
            nrm = (prev_n - t * prev_n.dot(t)).normalized()
        prev_n = nrm
        b = t.cross(nrm)
        for j in range(sides):
            u = TAU * j / sides
            verts.append(p + (nrm * math.cos(u) + b * math.sin(u)) * radius)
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


def circle_path(center, radius, normal=Vector((0, 0, 1)), n=96, rx=None, ry=None):
    normal = normal.normalized()
    a = Vector((1, 0, 0)) if abs(normal.x) < 0.9 else Vector((0, 1, 0))
    u = (a - normal * a.dot(normal)).normalized(); v = normal.cross(u)
    rx = rx or radius; ry = ry or radius
    return [center + u * (rx * math.cos(TAU * i / n)) + v * (ry * math.sin(TAU * i / n)) for i in range(n)]


def ring_wire(name, coll, center, radius, wire_d, normal=Vector((0, 0, 1)), rx=None, ry=None):
    return sweep(name, coll, circle_path(center, radius, normal, rx=rx, ry=ry), wire_d / 2, closed=True)


def cylinder(name, coll, p0, p1, d, sides=24):
    return sweep(name, coll, [p0, p1], d / 2, closed=False, sides=sides)


def band_ring(name, coll, center, r_in, r_out, z0, z1, n=128, rx_scale=1.0):
    """A flat frame ring (rectangular section) around +Z: halos and bezels."""
    verts, faces = [], []
    for i in range(n):
        a = TAU * i / n
        c, s = math.cos(a), math.sin(a)
        for rr, z in ((r_in, z0), (r_out, z0), (r_out, z1), (r_in, z1)):
            verts.append(center + Vector((c * rr * rx_scale, s * rr, z)))
    for i in range(n):
        i2 = (i + 1) % n
        for j in range(4):
            j2 = (j + 1) % 4
            faces.append((i * 4 + j, i * 4 + j2, i2 * 4 + j2, i2 * 4 + j))
    return mesh_object(name, verts, faces, coll, smooth=False)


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
