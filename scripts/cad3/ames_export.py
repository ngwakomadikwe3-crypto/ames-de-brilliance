"""Write an AMES CAD piece (ames_cad.Piece, millimetres) out for the app and for the workshop.

  GLB   metres, the node, material and extras conventions the AMES viewer, gemstone pipeline and AR read:
        stones carry ames_gemstone_id / ames_cut / ames_optical_mode = closed-dielectric-visual and a
        "Diamond | closed dielectric" material; metal parts are "Platinum tone | visual study", conductor.
        Facets stay flat; metal is smooth with its crisp edges kept.
  .blend  the same scene, for the AMES photo studio (scripts/blender/ames_photo_studio.py)
  STEP  the exact solids (mm), stones and metal as named parts
  STL   the metal only, one watertight body (mm), ready to print a casting pattern
"""
from __future__ import annotations

import math
from pathlib import Path

from build123d import Compound, export_step


def _tessellate(shape, tol, ang):
    """Triangles for every solid in the shape (a compound is meshed part by part)."""
    V, F = [], []
    for so in (shape.solids() or [shape]):
        t, a = tol, ang
        if so.bounding_box().diagonal < 1.0:      # beads and grains under a millimetre: a dozen facets read as round
            t, a = max(tol, .02), max(ang, .75)
        try:
            verts, tris = so.tessellate(t, a)
        except AttributeError:            # a face the mesher can't close at this tolerance: try coarser
            verts, tris = so.tessellate(t * 4, a * 2)
        o = len(V)
        V += [(v.X, v.Y, v.Z) for v in verts]
        F += [tuple(i + o for i in t) for t in tris]
    return V, F


def metal_stl(piece, path, tol=.01, ang=.15):
    """The metal as one watertight body: each exact part is meshed, then the meshes are united (manifold3d), which
    stays robust where a B-rep fuse of lofted claws and rails is slow to mesh. Returns the volume, mm³."""
    import numpy as np
    import manifold3d as m3
    parts = []
    for _, s in piece.metal:
        for so in s.solids():
            v, f = _tessellate(so, tol, ang)
            mesh = m3.Mesh(vert_properties=np.array(v, np.float32), tri_verts=np.array(f, np.uint32))
            mesh.merge()
            mf = m3.Manifold(mesh)
            if mf.status() != m3.Error.NoError:
                raise ValueError(f'part is not closed: {mf.status()}')
            parts.append(mf)
    body = m3.Manifold.batch_boolean(parts, m3.OpType.Add)
    m = body.to_mesh()
    V, F = np.asarray(m.vert_properties)[:, :3], np.asarray(m.tri_verts)
    tri = V[F]
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    rec = np.zeros(len(F), dtype=[('n', '<f4', 3), ('v', '<f4', (3, 3)), ('a', '<u2')])
    rec['n'] = n; rec['v'] = tri
    with open(path, 'wb') as fh:                       # binary STL, millimetres
        fh.write(b'AMES metal, mm'.ljust(80, b' ')); fh.write(np.uint32(len(F)).tobytes()); fh.write(rec.tobytes())
    return body.volume()


def to_blender(piece, *, gem_id='stone-diamond', metal_name='Platinum tone | visual study', tol=.025, ang=.3):
    """Build the piece as a Blender scene (metres). Returns (metal objects, stone objects)."""
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = 'METRIC'

    def material(name, colour, metallic, rough, transmission=0, ior=1.5):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        s = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        for k, v in {'Base Color': (*colour, 1), 'Metallic': metallic, 'Roughness': rough,
                     'Transmission Weight': transmission, 'IOR': ior}.items():
            s.inputs[k].default_value = v
        return m
    metal_mat = material(metal_name, (.83, .81, .78), 1, .08)
    stone_mat = material('Diamond | closed dielectric', (.99, .995, 1), 0, 0, 1, 2.417)

    def obj(name, solid, mat, flat, t, a):
        v, f = _tessellate(solid, t, a)
        me = bpy.data.meshes.new(name)
        me.from_pydata([(x * .001, y * .001, z * .001) for x, y, z in v], [], f)
        me.validate(); me.update()
        if not flat:
            me.shade_smooth()
            try:
                me.set_sharp_from_angle(angle=math.radians(34))
            except Exception:
                pass
        me.materials.append(mat)
        o = bpy.data.objects.new(name, me)
        sc.collection.objects.link(o)
        return o

    metal, stones, beads = [], [], {}
    for name, solid in piece.metal:
        if 'bead' in name.lower():
            # Beads (grains) are identical small spheres: one shared mesh placed many times keeps the GLB small.
            bb = solid.bounding_box()
            r = round(bb.size.X / 2, 3)
            if r not in beads:
                import bmesh
                me = bpy.data.meshes.new('Bead %.2f mm' % (2 * r))
                bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=r * .001)
                bm.to_mesh(me); bm.free(); me.shade_smooth(); me.materials.append(metal_mat)
                beads[r] = me
            o = bpy.data.objects.new(name, beads[r])
            o.location = (bb.center().X * .001, bb.center().Y * .001, bb.center().Z * .001)
            o['ames_optical_mode'] = 'conductor'
            sc.collection.objects.link(o)
            continue
        o = obj(name, solid, metal_mat, False, tol, ang)
        o['ames_optical_mode'] = 'conductor'
        metal.append(o)
    from mathutils import Matrix
    shared = {}
    for name, solid, cut in piece.stones:
        inst = piece.instances.get(name)
        if inst:
            proto, loc = inst
            if id(proto) not in shared:
                shared[id(proto)] = obj(name + ' proto', proto, stone_mat, True, tol * .5, .05)
                sc.collection.objects.unlink(shared[id(proto)])
            o = bpy.data.objects.new(name, shared[id(proto)].data)
            sc.collection.objects.link(o)
            t = loc.wrapped.Transformation()
            o.matrix_world = Matrix([[t.Value(r, 1), t.Value(r, 2), t.Value(r, 3), t.Value(r, 4) * .001] for r in (1, 2, 3)] + [[0, 0, 0, 1]])
        else:
            o = obj(name, solid, stone_mat, True, tol * .5, .05)
        o['ames_optical_mode'] = 'closed-dielectric-visual'
        o['ames_gemstone_id'] = gem_id
        o['ames_cut'] = cut
        stones.append(o)
    # Merge the metal into one mesh, as the studio pieces are: fewer draw calls in the app.
    if len(metal) > 1:
        bpy.ops.object.select_all(action='DESELECT')
        for o in metal:
            o.select_set(True)
        bpy.context.view_layer.objects.active = metal[0]
        bpy.ops.object.join()
        metal = [bpy.context.view_layer.objects.active]
        metal[0].name = 'Metal'
    for k, v in piece.info.items():
        if isinstance(v, (int, float, str)):
            sc['ames_' + k] = v
    return metal, stones


def write(piece, out_dir, slug, *, glb=True, blend=True, step=True, stl=True, gem_id='stone-diamond'):
    out = Path(out_dir); out.mkdir(parents=True, exist_ok=True)
    paths = {}
    if step:
        parts = [s for _, s in piece.metal] + [s for _, s, _ in piece.stones]
        for (name, s) in piece.metal:
            s.label = name
        for (name, s, _) in piece.stones:
            s.label = name
        export_step(Compound(children=parts), str(out / f'{slug}.step'))
        paths['step'] = out / f'{slug}.step'
    if stl:
        paths['stl'] = out / f'{slug}-metal.stl'
        piece.info['metal_volume_mm3'] = round(metal_stl(piece, paths['stl']), 2)
    if glb or blend:
        import bpy
        to_blender(piece, gem_id=gem_id)
        if blend:
            bpy.ops.wm.save_as_mainfile(filepath=str((out / f'{slug}.blend').resolve()))
            paths['blend'] = out / f'{slug}.blend'
        if glb:
            bpy.ops.object.select_all(action='SELECT')
            bpy.ops.export_scene.gltf(filepath=str((out / f'{slug}.glb').resolve()), export_format='GLB', use_selection=True,
                                      export_apply=True, export_extras=True, export_animations=False, export_cameras=False,
                                      export_lights=False)
            paths['glb'] = out / f'{slug}.glb'
    return paths
