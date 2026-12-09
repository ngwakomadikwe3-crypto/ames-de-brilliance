# SPDX-License-Identifier: GPL-3.0-or-later
"""Pre-flight checks before an STL goes to the caster: watertight (manifold), no self-intersections, wall thickness,
culet clearance, stone spacing, and the metal weight in every alloy. Same checks as Blender's 3D-Print Toolbox
(manifold, intersections, thickness), run from code so they can gate a batch; the Toolbox is still worth a visual look."""

import math

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from .rules import METALS, RESIN_DENSITY


def drop_fragments(bm, min_volume=1e-3):
    """Remove zero-volume fragments the Boolean solver can leave where two surfaces touch (a few flat points, no
    metal). Returns how many were removed. Real loose parts have volume and are kept, so the one-piece check sees them."""
    seen, doomed, removed = set(), [], 0
    for v in bm.verts:                       # collect every fragment first: deleting renumbers the mesh
        if v in seen:
            continue
        st, group = [v], []
        seen.add(v)
        while st:
            x = st.pop(); group.append(x)
            for e in x.link_edges:
                y = e.other_vert(x)
                if y not in seen:
                    seen.add(y); st.append(y)
        if len(group) >= 200:
            continue
        faces = {f for x in group for f in x.link_faces}
        vol = abs(sum(f.verts[0].co.dot(f.verts[i].co.cross(f.verts[i + 1].co)) for f in faces for i in range(1, len(f.verts) - 1)) / 6.0)
        if vol < min_volume:
            doomed += group; removed += 1
    if doomed:
        bmesh.ops.delete(bm, geom=doomed, context='VERTS')
    bm.verts.index_update(); bm.verts.ensure_lookup_table()
    return removed


def _stl_ready(bm):
    """Watertight in triangles, and no two points that a 32-bit STL would store as one."""
    import struct
    if any(not e.is_manifold for e in bm.edges):
        return False
    seen = set()
    for v in bm.verts:
        k = struct.pack('<3f', *v.co)
        if k in seen:
            return False
        seen.add(k)
    return True


def clean_mesh(ob, triangulate=False):
    """The evaluated metal, zero-volume fragments removed, as a new mesh datablock (for checks and STL export).
    triangulate: split into triangles here for the STL. Boolean output can hold edges a millionth of a mm long, which
    a 32-bit STL cannot store; they are collapsed (edge collapse keeps the mesh watertight, unlike welding nearby
    points). The smallest collapse length that gives a watertight, collision-free triangle mesh is used."""
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    base = bmesh.new(); base.from_mesh(ev.to_mesh()); ev.to_mesh_clear()
    n = drop_fragments(base)
    me = bpy.data.meshes.new(ob.name + ' (clean)')
    if not triangulate:
        base.to_mesh(me); base.free()
        return me, n
    chosen = None
    attempts = [(t, 'BEAUTY') for t in (0.0, 1e-5, 1e-4, 'dissolve', 1e-6, 3e-5, 3e-4, 1e-3)] + \
               [(t, 'EAR_CLIP') for t in (0.0, 1e-5, 1e-4)]
    for thr, method in attempts:
        bm = base.copy()
        if thr == 'dissolve':
            bmesh.ops.triangulate(bm, faces=bm.faces, quad_method='BEAUTY', ngon_method='BEAUTY')
            bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
        elif thr:
            for _ in range(3):
                short = [e for e in bm.edges if e.calc_length() < thr]
                if not short:
                    break
                bmesh.ops.collapse(bm, edges=short, uvs=False)
        bmesh.ops.triangulate(bm, faces=bm.faces, quad_method='BEAUTY' if method == 'BEAUTY' else 'FIXED', ngon_method=method)
        drop_fragments(bm)
        if _stl_ready(bm):
            chosen = bm
            break
        if chosen is None:
            chosen = bm                         # keep the first attempt if none is perfect; the STL check reports it
        else:
            bm.free()
    chosen.to_mesh(me)
    chosen.free(); base.free()
    return me, n


def evaluated_bmesh(ob, triangulate=False):
    """The final metal as a bmesh in world mm. Watertightness is judged on the real faces; ray tests use a
    triangulated copy with zero-area slivers (from splitting long Boolean n-gons) dissolved first."""
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me = ev.to_mesh()
    bm = bmesh.new(); bm.from_mesh(me)
    bm.transform(ob.matrix_world)
    ev.to_mesh_clear()
    drop_fragments(bm)
    if triangulate:
        bmesh.ops.triangulate(bm, faces=bm.faces, quad_method='BEAUTY', ngon_method='BEAUTY')
        bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-5)
        bmesh.ops.triangulate(bm, faces=bm.faces, quad_method='BEAUTY', ngon_method='BEAUTY')
    bm.normal_update()
    bm.faces.ensure_lookup_table(); bm.verts.ensure_lookup_table(); bm.edges.ensure_lookup_table()
    return bm


def _gem_gap(a, b):
    """Closest distance between two stones' surfaces (mm); negative-ish (0) when they overlap."""
    def tree(o):
        mw = o.matrix_world
        return BVHTree.FromPolygons([mw @ v.co for v in o.data.vertices], [tuple(f.vertices) for f in o.data.polygons])
    ta, tb = tree(a), tree(b)
    if ta.overlap(tb):
        return 0.0
    best = 1e9
    for src, tree in ((a, tb), (b, ta)):
        mw = src.matrix_world
        for v in src.data.vertices:
            hit = tree.find_nearest(mw @ v.co)
            if hit[0] is not None:
                best = min(best, hit[3])
    return best


def run(build, samples=6000):
    rules = build.rules
    bm = evaluated_bmesh(build.metal)
    res = {'pass': True, 'errors': [], 'warnings': [], 'notes': list(build.notes)}

    # watertight
    non_manifold = [e for e in bm.edges if not e.is_manifold]
    boundary = [e for e in bm.edges if e.is_boundary]
    res['non_manifold_edges'] = len(non_manifold)
    res['open_edges'] = len(boundary)
    if non_manifold or boundary:
        res['errors'].append(f'not watertight: {len(non_manifold)} non-manifold edges ({len(boundary)} open)')

    # one solid: every part must be attached (a floating bail link or post casts as a loose bit)
    bm.verts.ensure_lookup_table()
    seen, shells = set(), 0
    for v in bm.verts:
        if v.index in seen:
            continue
        shells += 1; st = [v]; seen.add(v.index)
        while st:
            x = st.pop()
            for e in x.link_edges:
                y = e.other_vert(x)
                if y.index not in seen:
                    seen.add(y.index); st.append(y)
    res['pieces'] = shells
    if shells > 1:
        res['errors'].append(f'{shells} separate pieces: a part is not attached (it would cast loose)')
    vol = abs(bm.calc_volume(signed=True))
    bm.free()
    bm = evaluated_bmesh(build.metal, triangulate=True)
    res['volume_mm3'] = round(vol, 2)
    if vol <= 0:
        res['errors'].append('zero volume: the Boolean failed')

    # self-intersections (a clean Exact union has none)
    tree = BVHTree.FromBMesh(bm, epsilon=0.0)
    pairs = tree.overlap(tree)
    inter = 0
    for a, b in pairs:
        if a == b:
            continue
        fa, fb = bm.faces[a], bm.faces[b]
        if {v.index for v in fa.verts} & {v.index for v in fb.verts}:
            continue
        inter += 1
    res['self_intersections'] = inter // 2
    if inter:
        res['warnings'].append(f'{inter // 2} intersecting face pairs: re-run the union or check overlapping parts')

    # wall thickness: rays inward from face centres; the distance to the opposite wall is the local thickness
    faces = list(bm.faces)
    step = max(1, len(faces) // samples)
    thin, hard, mins, seat_edges, soft = 0, 0, [], 0, {}
    # metal between neighbouring seats of bead-set melee is knife-edged by design (the beads hold the stones):
    # thin spots within reach of a small stone's girdle are reported as seat edges, not casting failures
    small = [(g.matrix_world.translation.copy(), max(g.dimensions.x, g.dimensions.y) / 2) for g in build.gems
             if g.name in bpy.data.objects and max(g.dimensions.x, g.dimensions.y) <= 2.5]
    near_seat = lambda p: any((p - c).length < rad + 0.45 for c, rad in small)
    for f in faces[::step]:
        if f.calc_area() < 1e-6:
            continue
        c = f.calc_center_median(); n = f.normal
        hit = tree.ray_cast(c - n * 1e-3, -n, 50.0)
        if hit[0] is None:
            continue
        if hit[2] is not None and hit[2] != f.index and {v.index for v in bm.faces[hit[2]].verts} & {v.index for v in f.verts}:
            continue                                         # a neighbouring sliver, not the opposite wall
        t = hit[3] + 1e-3
        if t < rules.min_wall and near_seat(c):
            seat_edges += 1
            continue
        if t < rules.min_wall:
            zone = next((label for test, label in build.soft_zones if test(c)), None)
            if zone:
                soft[zone] = soft.get(zone, 0) + 1
                continue
        mins.append((t, c.copy()))
        if t < rules.min_wall_hard:
            hard += 1
        elif t < rules.min_wall:
            thin += 1
    mins.sort(key=lambda x: x[0])
    res['min_wall_mm'] = round(mins[0][0], 3) if mins else None
    res['thin_samples'] = thin
    res['too_thin_samples'] = hard
    res['seat_edge_samples'] = seat_edges
    for label, k in soft.items():
        res['notes'].append(f'{k} sampled thin spots at {label}')
    res['thin_at'] = [{'mm': round(t, 2), 'at': [round(x, 1) for x in p]} for t, p in mins[:8] if t < rules.min_wall]
    if seat_edges:
        res['notes'].append(f'{seat_edges} sampled knife edges between melee seats (normal for bead setting; the setter cleans them)')
    if hard:
        res['errors'].append(f'{hard} sampled spots under {rules.min_wall_hard} mm: these will not fill in casting '
                             f'(thinnest {mins[0][0]:.2f} mm near {tuple(round(x, 1) for x in mins[0][1])})')
    if thin:
        where = ', '.join(str(tuple(round(x, 1) for x in p)) for t, p in mins[:3])
        res['warnings'].append(f'{thin} sampled spots between {rules.min_wall_hard} and {rules.min_wall} mm, thinnest at {where} '
                               '(prong tips are expected here; check anything structural)')

    # culet clearance and stone spacing
    gems = [g for g in build.gems if g.name in bpy.data.objects]
    if build.inner_d:
        r = build.inner_d / 2
        worst = None
        for g in gems:
            zmin = min((g.matrix_world @ v.co).length for v in g.data.vertices)
            gap = zmin - r
            worst = gap if worst is None else min(worst, gap)
        res['culet_to_finger_mm'] = round(worst, 3) if worst is not None else None
        if worst is not None and worst < rules.culet_to_finger:
            res['errors'].append(f'a stone sits {worst:.2f} mm from the finger (minimum {rules.culet_to_finger} mm)')
    close = 0
    centres = [(g.matrix_world.translation.copy(), max(g.dimensions.x, g.dimensions.y) / 2) for g in gems]
    for i in range(len(centres)):
        for j in range(i + 1, len(centres)):
            (p, ra), (q, rb) = centres[i], centres[j]
            if (p - q).length - ra - rb < rules.gem_spacing - 0.02 and _gem_gap(gems[i], gems[j]) < rules.gem_spacing - 0.02:
                close += 1          # the round-girdle estimate says close: measured on the real stones (a hidden halo's
                                    # melee sit under the centre's pavilion, near its centre but clear of it)
    res['stones'] = len(gems)
    res['stones_too_close'] = close
    if close:
        res['errors'].append(f'{close} stone pairs closer than {rules.gem_spacing} mm girdle to girdle')

    # weights
    res['weight_g'] = {m: round(vol * d / 1000.0, 2) for m, d in METALS.items()}
    res['resin_g'] = round(vol * RESIN_DENSITY / 1000.0, 2)
    res['weight_chosen_g'] = res['weight_g'].get(rules.metal)
    res['carats'] = round(sum(_carat(g) for g in gems), 3)
    res['pass'] = not res['errors']
    bm.free()
    return res


def _carat(g):
    try:
        import importlib
        from . import jc
        gemlib = importlib.import_module(jc.ensure() + '.lib.gemlib')
        d = g.dimensions
        return gemlib.ct_calc(g['gem']['stone'], g['gem']['cut'], (d.x, d.y, d.z))
    except Exception:
        return 0.0


def repair_mesh(me):
    """Last-resort repair before export when the re-read STL shows open edges: weld coincident points, fill tiny holes,
    re-split cleanly."""
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-5)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=8)
    bmesh.ops.triangulate(bm, faces=bm.faces, quad_method='BEAUTY', ngon_method='BEAUTY')
    drop_fragments(bm)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()


def stl_watertight(path):
    """Read a binary STL back and count edges not shared by exactly two triangles (exact positions, as a slicer sees
    them). 0 = the file the caster receives is watertight."""
    import struct
    from collections import Counter
    data = open(path, 'rb').read()
    n = struct.unpack('<I', data[80:84])[0]
    idx, edges = {}, Counter()
    for i in range(n):
        o = 84 + i * 50
        ids = [idx.setdefault(struct.unpack('<3f', data[o + 12 + j * 12:o + 24 + j * 12]), len(idx)) for j in range(3)]
        for a, b in ((0, 1), (1, 2), (2, 0)):
            edges[(min(ids[a], ids[b]), max(ids[a], ids[b]))] += 1
    return sum(1 for c in edges.values() if c != 2), n
