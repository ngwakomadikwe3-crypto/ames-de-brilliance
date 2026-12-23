# SPDX-License-Identifier: GPL-3.0-or-later
"""Thin bridge to JewelCraft (https://github.com/mrachinskiy/jewelcraft, GPL-3.0): its gems, prongs and seat cutters,
with JewelCraft's own presets, run from code. JewelCraft sets prong and cutter sizes in its operators' invoke (the UI
step); here the same preset functions are called directly, then the caster rules are applied on top.

Gems stay real JewelCraft gems (ob["gem"] = {"cut", "stone"}), so JewelCraft's Design Report, spacing overlay and
weighting all work on a piece built by these templates.
"""

import importlib
from types import SimpleNamespace

import addon_utils
import bpy
from mathutils import Matrix, Vector

_PKG = None


def ensure() -> str:
    """Enable JewelCraft (installed as an extension or a legacy add-on) and return its module name."""
    global _PKG
    if _PKG and hasattr(bpy.ops.object, 'jewelcraft_gem_add'):
        return _PKG                     # (a factory reset between batch orders switches add-ons off: re-enable then)
    for name in ('bl_ext.user_default.jewelcraft', 'bl_ext.blender_org.jewelcraft', 'jewelcraft'):
        try:
            addon_utils.enable(name, default_set=True)
            importlib.import_module(name)
            if hasattr(bpy.ops.object, 'jewelcraft_gem_add'):
                _PKG = name
                return name
        except Exception:
            continue
    raise RuntimeError('JewelCraft is not installed. Install it from Preferences > Get Extensions (search "JewelCraft"), '
                       'or from the zip in this folder, then run again.')


def _select_only(objs, active):
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = active


def _new_objects(before):
    return [o for o in bpy.data.objects if o.name not in before]


def gem(cut='ROUND', stone='DIAMOND', size=6.5, width=None, matrix=None, collection=None, name=None):
    """A JewelCraft gem. size = length (mm) for fancy cuts, along local Y; width (local X) defaults by JewelCraft's cut
    ratio. Origin: girdle centre, table along local +Z."""
    ensure()
    bpy.ops.object.jewelcraft_gem_add(cut=cut, stone=stone, size=size)
    ob = bpy.context.object
    if width:                                   # fancy cuts: JewelCraft's length runs along local Y, the width along X
        w = gem_dims(ob).x
        if w > 0:
            ob.scale.x *= width / w
    if name:
        ob.name = name
    if matrix is not None:
        s = ob.scale.copy()
        ob.matrix_world = matrix @ Matrix.Diagonal((s.x, s.y, s.z, 1.0))
    if collection is not None:
        for c in list(ob.users_collection):
            c.objects.unlink(ob)
        collection.objects.link(ob)
    return ob


def gem_dims(ob) -> Vector:
    """(length, width, depth) of a gem in mm, from its scaled mesh."""
    s = ob.scale
    xs = [v.co.x for v in ob.data.vertices]; ys = [v.co.y for v in ob.data.vertices]; zs = [v.co.z for v in ob.data.vertices]
    return Vector(((max(xs) - min(xs)) * s.x, (max(ys) - min(ys)) * s.y, (max(zs) - min(zs)) * s.z))


def gem_z(ob):
    """(crown height above girdle, pavilion depth below girdle) in mm."""
    zs = [v.co.z for v in ob.data.vertices]
    return max(zs) * ob.scale.z, -min(zs) * ob.scale.z


def _shape(cut):
    gemlib = importlib.import_module(ensure() + '.lib.gemlib')
    try:
        return gemlib.CUTS[cut].shape
    except KeyError:
        return gemlib.SHAPE_ROUND


def prongs(gem_ob, rules, number=4, diameter=None, z1=None, z2=None, position_deg=None, intersection=None, diameter_scale=1.0,
           bump_scale=0.5, taper=0.0, collection=None, alignment=None, z1_scale=1.0):
    """Claw prongs around one gem: JewelCraft's presets (which place corner prongs on square-ish cuts with their own
    intersection), then the caster's minimum diameter and tip height. position/intersection override the preset only
    when given (round and oval stones)."""
    pkg = ensure()
    presets = importlib.import_module(pkg + '.operators.add_prongs.prongs_presets')
    dims = gem_dims(gem_ob)
    cut = gem_ob['gem']['cut']
    ns = SimpleNamespace()
    presets.init_presets(ns, dims.copy(), cut, _shape(cut))
    if number is not None:                      # None: keep JewelCraft's layout for this cut
        # a mirrored layout (JewelCraft's presets for pear, marquise, oval...) places `number` claws on each side:
        # the order's count is the whole stone's (Dec 2026: six claws on a marquise came out as twelve)
        if getattr(ns, 'use_symmetry', False):
            if number % 2:
                ns.use_symmetry = False
                ns.number = number
            else:
                ns.number = number // 2
        else:
            ns.number = number
    ns.diameter = max(diameter or ns.diameter, rules.prong_diameter(min(dims.x, dims.y))) * diameter_scale
    ns.z1 = max(z1 if z1 is not None else ns.z1, rules.prong_tip_min)
    if z2 is not None:
        ns.z2 = z2
    import math
    if position_deg is not None:
        ns.position = math.radians(position_deg)
    if intersection is not None:
        ns.intersection = intersection
    ns.bump_scale = bump_scale
    if alignment is not None:
        ns.alignment = math.radians(alignment)  # inward lean of each claw (render geometry: claws already set)
    ns.z1 *= z1_scale
    ns.taper = taper
    before = set(bpy.data.objects.keys())
    _select_only([gem_ob], gem_ob)
    props = {k: getattr(ns, k) for k in ('number', 'diameter', 'z1', 'z2', 'position', 'intersection', 'alignment',
                                          'use_symmetry', 'symmetry_pivot', 'bump_scale', 'taper', 'detalization') if hasattr(ns, k)}
    bpy.ops.object.jewelcraft_prongs_add(**props)
    new = _new_objects(before)
    _relink(new, collection)
    return new, props


def beads(gems, rules, collection=None, render=False):
    """JewelCraft auto prongs: shared beads between melee, raised to the caster's minimum bead size. render: the beads
    as they look once the setter has pushed them over the stones, smaller and lower (Rohrbach's set pave), not the
    full cast balls that read as ball bearings between the stones."""
    asset = importlib.import_module(ensure() + '.lib.asset')
    # a band set all the way round has stones exactly opposite each other, which JewelCraft divides by zero on when it
    # looks for neighbours: such a pair is measured from their girdles on one side, and is far too distant to share a bead
    if not getattr(asset.nearest_coords, 'ames', False):
        plain = asset.nearest_coords
        def nearest_coords(rad1, rad2, mat1, mat2):
            try:
                return plain(rad1, rad2, mat1, mat2)
            except ZeroDivisionError:
                return mat1 @ Vector((rad1, 0.0, 0.0)), mat2 @ Vector((rad2, 0.0, 0.0))
        nearest_coords.ames = True
        asset.nearest_coords = nearest_coords
    before = set(bpy.data.objects.keys())
    _select_only(gems, gems[0])
    bpy.ops.object.jewelcraft_prongs_auto_add()
    new = _new_objects(before)
    for b in new:
        if b.type != 'MESH':
            continue
        d = max(b.dimensions.x, b.dimensions.y)
        if 0 < d < rules.bead_min:
            k = rules.bead_min / d
            b.scale = (b.scale.x * k, b.scale.y * k, b.scale.z * k)
        if render:
            b.scale = (b.scale.x * 0.78, b.scale.y * 0.78, b.scale.z * 0.7)
    _relink(new, collection)
    return new


def cutters(gems, rules, hole=True, collection=None, seat_depth=None, hole_depth=None, straight_top=False):
    """JewelCraft seat cutters for each gem (JewelCraft presets from the first gem's size), girdle opened by the
    caster's seat clearance so the setter has room."""
    pkg = ensure()
    presets = importlib.import_module(pkg + '.operators.add_cutter.cutter_presets')
    g0 = gems[0]
    dims = gem_dims(g0)
    dim = lambda: SimpleNamespace(x=0.0, y=0.0, z1=0.0, z2=0.0)
    ns = SimpleNamespace(handle_dim=dim(), girdle_dim=dim(), hole_dim=dim())
    ns.cut = g0['gem']['cut']
    ns.shape = _shape(ns.cut)
    presets.init_presets(ns, dims.copy())
    ns.use_hole = hole
    if hole and hole_depth is not None:
        ns.hole_dim.z2 = hole_depth            # e.g. right through a pavé shank, instead of stopping just short of it
    if seat_depth is not None:
        ns.seat_depth = seat_depth
    if straight_top:                           # a bezel: no flared opening above the girdle (the caller cuts a straight one)
        ns.use_handle = False
    # open the girdle by the caster's clearance (girdle_dim x/y: extra radius around the girdle, mm)
    ns.girdle_dim.x = max(ns.girdle_dim.x, rules.seat_clearance)
    ns.girdle_dim.y = max(ns.girdle_dim.y, rules.seat_clearance)
    before = set(bpy.data.objects.keys())
    _select_only(gems, g0)
    allowed = set(bpy.ops.object.jewelcraft_cutter_add.get_rna_type().properties.keys())
    props = {}
    for k, v in ns.__dict__.items():
        if k not in allowed:
            continue
        props[k] = dict(v.__dict__) if isinstance(v, SimpleNamespace) else v
    bpy.ops.object.jewelcraft_cutter_add(**props)
    new = _new_objects(before)
    _relink(new, collection)
    return new


def _relink(objs, collection):
    if collection is None:
        return
    for o in objs:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        collection.objects.link(o)
