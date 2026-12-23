# SPDX-License-Identifier: GPL-3.0-or-later
"""True surfaces on the finished metal (23 Dec 2026). Joining the parts of a ring cuts their meshes into slivers where
they meet, and normals averaged over slivers shade as small dark spikes at every shoulder and claw. Here each face takes
the normals of the part it came from (a band is shaded as that band, a shoulder as that shoulder), so polish runs clean
up to the line where two parts meet; and where a shoulder runs into the band, the last third of a millimetre is shaded as
one surface, as a goldsmith files the joint away. Only shading changes: not one point of the ring moves. Signets are left out:
their one swept form has no joints to file, and this shading nicked the edge of the face (seen side by side, 23 Dec 2026)."""
import math
import re
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.interpolate import poly_3d_calc

SHARP = math.radians(38)
FILED = re.compile(r'shank|cathedral|shoulder|signet|bypass', re.I)   # the parts whose joints are filed smooth
REACH = 0.34                                                           # mm


def keep_part_normals(b, baked):
    if b.spec.get('piece') == 'signet':
        baked.shade_smooth(); baked.set_sharp_from_angle(angle=SHARP)
        return 0, len(baked.polygons)
    """b: the built piece (its parts and cutters still in c_parts, c_cut); baked: the joined mesh, in the same space."""
    pts, tris, corner = [], [], []
    sources = [(name, sign) for coll, sign in ((b.c_parts, 1.0), (b.c_cut, -1.0)) for name in [o.name for o in list(coll.all_objects) if o.type == 'MESH']]
    span = {}
    for name, sign in sources:                     # by name: making meshes moves Blender's own lists about
        o = bpy.data.objects[name]; me = o.data.copy(); me.transform(o.matrix_world); me.shade_smooth(); me.set_sharp_from_angle(angle=SHARP)
        if o.matrix_world.determinant() < 0:
            me.flip_normals()
        me.calc_loop_triangles(); base = len(pts); pts += [v.co.copy() for v in me.vertices]
        nor = [Vector(n.vector) for n in me.corner_normals]; first = len(tris)
        for t in me.loop_triangles:
            if t.area < 1e-9:
                continue
            tris.append(tuple(base + i for i in t.vertices)); corner.append([nor[l] * sign for l in t.loops])
        bpy.data.meshes.remove(me); span[name] = (first, len(tris))
    tree = BVHTree.FromPolygons(pts, tris)
    filed = []                                         # each filed part's own surface: (tree, its triangles' corner normals, points)
    for name, sign in sources:
        if sign < 0 or not FILED.search(name):
            continue
        a, z = span[name]
        filed.append((BVHTree.FromPolygons(pts, tris[a:z]), a))
    baked.shade_smooth(); baked.set_sharp_from_angle(angle=SHARP)
    out = [Vector(n.vector) for n in baked.corner_normals]; mw = b.metal.matrix_world; r3 = mw.to_3x3(); back = r3.inverted(); found = 0
    lengths = [(span[name][0], span[name][1] - span[name][0]) for name, sign in sources if sign > 0 and FILED.search(name)]
    def at(i, q):
        t = [pts[k] for k in tris[i]]; w = [min(1.0, max(0.0, x)) for x in poly_3d_calc(t, q)]; s = sum(w) or 1.0
        return sum((corner[i][k] * (w[k] / s) for k in range(3)), Vector())
    for p in baked.polygons:
        c = mw @ p.center; n = (r3 @ p.normal).normalized(); best = None
        for loc, _, i, d in tree.find_nearest_range(c, 0.03):
            m = (corner[i][0] + corner[i][1] + corner[i][2]).normalized(); score = d + 0.05 * (1 - m.dot(n))
            if m.dot(n) > 0.8 and (best is None or score < best[0]):
                best = (score, i)
        if best is None:
            continue
        found += 1; tri = [pts[k] for k in tris[best[1]]]
        for l in p.loop_indices:
            q = mw @ baked.vertices[baked.loops[l].vertex_index].co
            # the corner's own place on that part: its nearest triangle facing the same way
            pick = best[1]; near = None
            for loc, _, i, d in tree.find_nearest_range(q, 0.02):
                m = (corner[i][0] + corner[i][1] + corner[i][2]).normalized()
                a = (corner[best[1]][0] + corner[best[1]][1] + corner[best[1]][2]).normalized()
                if m.dot(a) > 0.8 and (near is None or d < near):
                    near, pick = d, i
            v = at(pick, q)
            # the flat sides of the band stay flat: only what faces out from the finger is filed (the ring's axis is Y)
            if len(filed) > 1 and abs(v.normalized().y) < 0.85 and any(a <= best[1] < a + n_ for a, n_ in lengths):
                own = v.normalized(); mix = Vector()
                for tr, a in filed:                    # how near each filed part's surface is, and which way it faces there
                    loc, _, i, d = tr.find_nearest(q, REACH)
                    if i is None:
                        continue
                    o_ = at(a + i, loc).normalized()
                    under = (q - loc).dot(own)         # a part's end buried in the band has no say in how the band shines
                    d = min(REACH, d + 1.5 * max(0.0, under - 0.05))
                    if o_.dot(own) > 0.25:
                        mix += o_ * (1 - d / REACH) ** 2
                if mix.length > 0.2:
                    v = mix
            if v.length > 0.2:
                v = (back @ v).normalized()
                if v.dot(p.normal) > 0.3:
                    out[l] = v
    baked.normals_split_custom_set([tuple(v) for v in out])
    return found, len(baked.polygons)
