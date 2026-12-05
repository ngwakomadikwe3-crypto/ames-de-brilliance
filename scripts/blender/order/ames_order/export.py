# SPDX-License-Identifier: GPL-3.0-or-later
"""Exports for one order: the casting STL (metal only, millimetres), a separate STL for parts that are soldered not
cast (stud posts), a GLB with stones for previews / the app, and an order sheet (JSON + text) for the caster."""

import json
import os

import bpy


def _select(objs):
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for o in objs:
        o.hide_set(False)
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def stl(objs, path):
    _select(objs)
    bpy.ops.wm.stl_export(filepath=path, export_selected_objects=True, apply_modifiers=True,
                          global_scale=1.0, use_scene_unit=False, ascii_format=False)
    return path


def glb(objs, path):
    _select(objs)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True)
    return path


def order_sheet(build, checks, out_dir, name):
    s = build.spec
    sheet = {
        'order': name, 'piece': s['piece'], 'metal': s['metal'],
        'ring_size_uk_sa': s.get('size') if build.inner_d else None,
        'inner_diameter_mm': round(build.inner_d, 2) if build.inner_d else None,
        'stone': s.get('stone') if s['piece'] not in ('band', 'signet') else None,
        'checks': checks,
        'caster_rules': build.rules.as_dict(),
        'sprue_hint': (f'sprue at {tuple(round(x, 1) for x in build.sprue_at)} mm (6 o\'clock / back): keep sprues off prongs and seats'
                       if build.sprue_at is not None else None),
        'spec': s,
    }
    with open(os.path.join(out_dir, f'{name}.json'), 'w') as f:
        json.dump(sheet, f, indent=2, default=str)
    lines = [f'{name}: {s["piece"]} in {s["metal"]}']
    if build.inner_d:
        lines.append(f'Ring size {s["size"]} (UK/SA)  inner diameter {build.inner_d:.2f} mm')
    lines += [
        f'Volume {checks["volume_mm3"]} mm3  ·  {s["metal"]}: {checks["weight_chosen_g"]} g (before sprue and finishing loss)  ·  resin {checks["resin_g"]} g',
        f'Stones: {checks["stones"]} ({checks["carats"]} ct)',
        f'Watertight: {"yes" if not checks["non_manifold_edges"] else "NO"} (STL file re-read: {checks.get("stl_open_edges", "?")} open edges, '
        f'{checks.get("stl_triangles", "?")} triangles)  ·  one piece: {"yes" if checks.get("pieces", 1) == 1 else "NO"}  ·  '
        f'thinnest wall sampled {checks["min_wall_mm"]} mm' + (f'  ·  culet to finger {checks["culet_to_finger_mm"]} mm' if checks.get('culet_to_finger_mm') is not None else ''),
        'RESULT: ' + ('READY for the caster' if checks['pass'] else 'FIX BEFORE SENDING'),
    ]
    for e in checks['errors']:
        lines.append('  ERROR   ' + e)
    for w in checks['warnings']:
        lines.append('  check   ' + w)
    for n in checks['notes']:
        lines.append('  note    ' + n)
    lines.append('Units: millimetres. Do not pre-scale for shrinkage unless the caster asks; they compensate in their process.')
    with open(os.path.join(out_dir, f'{name}.txt'), 'w') as f:
        f.write('\n'.join(lines) + '\n')
    return '\n'.join(lines)


def studio_script():
    """The AMES photo studio (Cycles), next to this package or in the AMES repo."""
    here = os.path.dirname(os.path.abspath(__file__))
    for c in (os.path.join(here, '..', 'ames_photo_studio.py'), os.path.join(here, '..', '..', 'ames_photo_studio.py'),
              os.path.join(here, 'ames_photo_studio.py')):
        if os.path.exists(c):
            return os.path.abspath(c)
    return None


def photo(blend, out_png, res=1000, spp=128):
    """A studio photograph of the order (polished metal, refracting stones, studio lights) in its own Blender process."""
    import subprocess, sys
    script = studio_script()
    if not script:
        return None
    if bpy.app.binary_path and os.path.basename(bpy.app.binary_path).lower().startswith('blender'):
        cmd = [bpy.app.binary_path, '-b', '--factory-startup', '--python', script, '--', blend, out_png]
    else:
        cmd = [sys.executable, script, blend, out_png]
    cmd += ['--mm', '--res', str(res), '--spp', str(spp)]
    r = subprocess.run(cmd, capture_output=True, text=True)
    return out_png if r.returncode == 0 and os.path.exists(out_png) else None


def export_order(build, checks, out_dir, name, preview=True, studio=False):
    from .checks import clean_mesh, repair_mesh, stl_watertight
    os.makedirs(out_dir, exist_ok=True)
    me, _ = clean_mesh(build.metal, triangulate=True)  # evaluated metal, Boolean fragments removed, split cleanly
    cast = bpy.data.objects.new(f'{name} cast', me); cast.matrix_world = build.metal.matrix_world.copy()
    build.c_out.objects.link(cast)
    files = {'stl': stl([cast], os.path.join(out_dir, f'{name}-cast.stl'))}
    bad, tris = stl_watertight(files['stl'])             # verify the file itself, as the caster's slicer will read it
    if bad:                                              # let Blender's exporter split the faces instead
        raw, _ = clean_mesh(build.metal, triangulate=False)
        cast.data = raw
        stl([cast], files['stl'])
        bad, tris = stl_watertight(files['stl'])
        cast.data = me; bpy.data.meshes.remove(raw)
    if bad:                                              # one repair pass (weld, fill pinholes), then verify again
        repair_mesh(me)
        stl([cast], files['stl'])
        bad, tris = stl_watertight(files['stl'])
        if not bad:
            checks['notes'].append('STL repaired on export (welded coincident points / filled pinholes) and re-verified')
    bpy.data.objects.remove(cast); bpy.data.meshes.remove(me)
    checks['stl_triangles'] = tris
    checks['stl_open_edges'] = bad
    if bad:
        checks['errors'].append(f'the exported STL has {bad} open edges: run Mesh > Clean Up > Make Manifold or rebuild')
        checks['pass'] = False
    post = bpy.data.collections.get('Post')
    if post and post.all_objects:
        files['post_stl'] = stl(list(post.all_objects), os.path.join(out_dir, f'{name}-post-solder.stl'))
    if preview:
        files['glb'] = glb([build.metal] + [g for g in build.gems if g.name in bpy.data.objects], os.path.join(out_dir, f'{name}-preview.glb'))
    text = order_sheet(build, checks, out_dir, name)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, f'{name}.blend'))
    files['blend'] = os.path.join(out_dir, f'{name}.blend')
    if studio:
        scene = _photo_blend(build, out_dir, name)
        shot = photo(scene, os.path.join(out_dir, f'{name}-photo.png'))
        for tmp in (scene, os.path.join(out_dir, f'.{name}-photo.blend'), scene + '1', os.path.join(out_dir, f'.{name}-photo.blend1')):
            if os.path.exists(tmp):
                os.remove(tmp)                     # the studio's working files
        if shot:
            files['photo'] = shot
    return files, text


def _photo_blend(build, out_dir, name):
    """A small .blend with just the finished metal and the stones (no Boolean parts or cutters) for the studio."""
    from .checks import clean_mesh
    path = os.path.join(out_dir, f'.{name}-photo.blend')
    me, _ = clean_mesh(build.metal)
    me.materials.clear()
    for m in build.metal.data.materials:
        me.materials.append(m)
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(f'{name} metal', me); ob.matrix_world = build.metal.matrix_world.copy()
    ob['ames_optical_mode'] = 'conductor'
    keep = {ob} | {g for g in build.gems if g.name in bpy.data.objects}
    bpy.context.scene.collection.objects.link(ob)
    data = set(keep)
    bpy.data.libraries.write(path, data, fake_user=True)
    bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
    # libraries.write stores datablocks; build a scene file the studio can open
    import subprocess, sys
    return _scene_from_library(path, out_dir, name)


def _scene_from_library(lib, out_dir, name):
    path = os.path.join(out_dir, f'.{name}-studio.blend')
    code = ("import bpy;bpy.ops.wm.read_homefile(use_empty=True);"
            f"\nwith bpy.data.libraries.load({lib!r}) as (src, dst): dst.objects = src.objects"
            "\nfor o in dst.objects: bpy.context.scene.collection.objects.link(o)"
            "\nu=bpy.context.scene.unit_settings;u.system='METRIC';u.scale_length=0.001;u.length_unit='MILLIMETERS'"
            f"\nbpy.ops.wm.save_as_mainfile(filepath={path!r})")
    import subprocess, sys
    if bpy.app.binary_path and os.path.basename(bpy.app.binary_path).lower().startswith('blender'):
        subprocess.run([bpy.app.binary_path, '-b', '--factory-startup', '--python-expr', code], capture_output=True)
    else:
        subprocess.run([sys.executable, '-c', code], capture_output=True)
    return path
