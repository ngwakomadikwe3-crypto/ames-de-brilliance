# SPDX-License-Identifier: GPL-3.0-or-later
"""Sidebar panel (View3D > N > AMES Order): fill in the order, Build, read the checks, Export for the caster."""

import json
import os

import bpy
from bpy.props import BoolProperty, EnumProperty, FloatProperty, IntProperty, PointerProperty, StringProperty
from bpy.types import Operator, Panel, PropertyGroup

from . import checks, export, pieces
from .rules import METALS

PIECES = [('solitaire', 'Solitaire ring', ''), ('halo', 'Halo ring', ''), ('pave_band', 'Pavé band', ''),
          ('band', 'Plain band', ''), ('signet', 'Signet ring', ''), ('pendant', 'Pendant', ''), ('stud', 'Stud earring', '')]
# JewelCraft's own cut and stone ids (lib/gemlib.py)
CUTS = [(c, c.title().replace('_', ' '), '') for c in ('ROUND', 'OVAL', 'CUSHION', 'PEAR', 'MARQUISE', 'PRINCESS', 'BAGUETTE', 'SQUARE',
                                                       'EMERALD', 'ASSCHER', 'RADIANT', 'OCTAGON', 'HEART', 'TRILLION')]
STONES = [(s, s.title().replace('_', ' '), '') for s in ('DIAMOND', 'SAPPHIRE', 'RUBY', 'EMERALD', 'TANZANITE', 'MORGANITE', 'AQUAMARINE',
                                                         'AMETHYST', 'CITRINE', 'GARNET', 'PERIDOT', 'SPINEL', 'TOPAZ', 'TOURMALINE',
                                                         'ALEXANDRITE', 'ZIRCON', 'CUBIC_ZIRCONIA', 'QUARTZ')]
SIZES = [(f'{l}{h}', f'{l}{h}', '') for l in 'FGHIJKLMNOPQRSTUVWXYZ' for h in ('', ' 1/2')] + [('Z+1', 'Z+1', ''), ('Z+2', 'Z+2', ''), ('Z+3', 'Z+3', '')]
PROFILES = [('comfort', 'Comfort', ''), ('d', 'D shape', ''), ('flat', 'Flat', ''), ('knife', 'Knife edge', '')]


class AMES_Order(PropertyGroup):
    piece: EnumProperty(name='Piece', items=PIECES)
    size: EnumProperty(name='Ring size (UK/SA)', items=SIZES, default='N')
    metal: EnumProperty(name='Metal', items=[(m, m, '') for m in METALS], default='Yellow Gold 18K')
    cut: EnumProperty(name='Cut', items=CUTS)
    stone: EnumProperty(name='Stone', items=STONES)
    stone_size: FloatProperty(name='Stone size', default=6.5, min=1.0, max=20.0, unit='LENGTH', precision=2)
    stone_width: FloatProperty(name='Width (fancy cuts, 0 = standard)', default=0.0, min=0.0, max=20.0, unit='LENGTH')
    prongs: IntProperty(name='Prongs', default=4, min=3, max=8)
    tip: EnumProperty(name='Prong tips', items=[('claw', 'Claw', ''), ('round', 'Round', '')])
    profile: EnumProperty(name='Shank profile', items=PROFILES)
    width_bottom: FloatProperty(name='Width at 6', default=2.0, min=1.0, max=12.0, unit='LENGTH')
    width_top: FloatProperty(name='Width at 12', default=2.4, min=1.0, max=16.0, unit='LENGTH')
    thick_bottom: FloatProperty(name='Thickness at 6', default=1.5, min=0.8, max=5.0, unit='LENGTH')
    thick_top: FloatProperty(name='Thickness at 12', default=1.8, min=0.8, max=5.0, unit='LENGTH')
    melee: FloatProperty(name='Melee size', default=1.3, min=0.8, max=3.0, unit='LENGTH')
    pave_arc: FloatProperty(name='Pavé arc (°)', default=120.0, min=20.0, max=360.0)
    pave_shoulders: BoolProperty(name='Pavé shoulders (halo)', default=False)
    signet_face: EnumProperty(name='Face', items=[('oval', 'Oval', ''), ('round', 'Round', ''), ('cushion', 'Cushion', '')])
    signet_length: FloatProperty(name='Face length', default=14.0, min=6.0, max=25.0, unit='LENGTH')
    signet_width: FloatProperty(name='Face width', default=12.0, min=6.0, max=25.0, unit='LENGTH')
    signet_hollow: BoolProperty(name='Hollow back', default=True)
    engrave: StringProperty(name='Engraving', default='')
    bail_inner: FloatProperty(name='Bail opening', default=3.0, min=1.5, max=8.0, unit='LENGTH')
    out_dir: StringProperty(name='Export folder', subtype='DIR_PATH', default='//orders/')
    order_name: StringProperty(name='Order', default='order-001')
    studio: BoolProperty(name='Studio photo', default=False, description='Also render a studio photograph (Cycles, takes a few minutes)')
    result: StringProperty(default='')

    def spec(self):
        return {
            'piece': self.piece, 'size': self.size, 'metal': self.metal,
            'stone': {'cut': self.cut, 'stone': self.stone, 'size': self.stone_size, **({'width': self.stone_width} if self.stone_width else {})},
            'prongs': {'count': self.prongs, 'tip': self.tip},
            'shank': {'style': self.profile, 'width': [self.width_bottom, self.width_top], 'thickness': [self.thick_bottom, self.thick_top]},
            'halo': {'melee': self.melee}, 'pave': {'melee': self.melee, 'arc_deg': self.pave_arc}, 'pave_shoulders': self.pave_shoulders,
            'signet': {'face': self.signet_face, 'length': self.signet_length, 'width': self.signet_width, 'height': 2.4,
                       'hollow': self.signet_hollow, 'engrave': self.engrave},
            'pendant': {'bail_inner': self.bail_inner, 'wire': 1.1},
        }


_last = {}


class AMES_OT_build(Operator):
    bl_idname = 'ames_order.build'
    bl_label = 'Build piece'
    bl_description = 'Rebuild the piece from the order (the spec is the template: change it and build again)'
    bl_options = {'REGISTER', 'UNDO'}

    def execute(self, context):
        o = context.scene.ames_order
        try:
            b = pieces.build(o.spec())
            res = checks.run(b)
        except Exception as e:
            self.report({'ERROR'}, str(e)); return {'CANCELLED'}
        _last['build'], _last['checks'] = b, res
        o.result = json.dumps({k: res[k] for k in ('pass', 'errors', 'warnings', 'notes', 'weight_chosen_g', 'volume_mm3', 'min_wall_mm', 'carats', 'stones')})
        self.report({'INFO'} if res['pass'] else {'WARNING'}, 'Ready for the caster' if res['pass'] else 'Fix before sending: see the panel')
        return {'FINISHED'}


class AMES_OT_export(Operator):
    bl_idname = 'ames_order.export'
    bl_label = 'Export for caster'
    bl_description = 'Casting STL (mm), preview GLB, order sheet and a .blend of this order'

    def execute(self, context):
        o = context.scene.ames_order
        if 'build' not in _last:
            bpy.ops.ames_order.build()
        b, res = _last['build'], checks.run(_last['build'])
        out = bpy.path.abspath(o.out_dir)
        files, text = export.export_order(b, res, out, o.order_name, studio=o.studio)
        self.report({'INFO'}, f'Exported {len(files)} files to {out}')
        return {'FINISHED'}


class AMES_PT_order(Panel):
    bl_label = 'AMES Order'
    bl_space_type = 'VIEW_3D'
    bl_region_type = 'UI'
    bl_category = 'AMES Order'

    def draw(self, context):
        o = context.scene.ames_order
        L = self.layout
        L.prop(o, 'piece'); L.prop(o, 'metal')
        ring = o.piece not in ('pendant', 'stud')
        if ring:
            L.prop(o, 'size')
        if o.piece in ('solitaire', 'halo', 'pendant', 'stud'):
            box = L.box(); box.label(text='Stone and prongs')
            box.prop(o, 'cut'); box.prop(o, 'stone'); box.prop(o, 'stone_size'); box.prop(o, 'stone_width')
            box.prop(o, 'prongs'); box.prop(o, 'tip')
        if o.piece in ('halo', 'pave_band'):
            box = L.box(); box.label(text='Melee')
            box.prop(o, 'melee'); box.prop(o, 'pave_arc')
            if o.piece == 'halo':
                box.prop(o, 'pave_shoulders')
        if ring:
            box = L.box(); box.label(text='Shank (mm, never scaled with size)')
            box.prop(o, 'profile'); r = box.row(); r.prop(o, 'width_bottom'); r.prop(o, 'width_top')
            r = box.row(); r.prop(o, 'thick_bottom'); r.prop(o, 'thick_top')
        if o.piece == 'signet':
            box = L.box(); box.prop(o, 'signet_face'); box.prop(o, 'signet_length'); box.prop(o, 'signet_width')
            box.prop(o, 'signet_hollow'); box.prop(o, 'engrave')
        if o.piece == 'pendant':
            L.prop(o, 'bail_inner')
        L.operator('ames_order.build', icon='MOD_BUILD')
        if o.result:
            r = json.loads(o.result)
            box = L.box()
            box.label(text='READY for the caster' if r['pass'] else 'FIX BEFORE SENDING', icon='CHECKMARK' if r['pass'] else 'ERROR')
            box.label(text=f"{r['weight_chosen_g']} g {o.metal} · {r['volume_mm3']} mm³ · thinnest {r['min_wall_mm']} mm")
            if r['stones']:
                box.label(text=f"{r['stones']} stones · {r['carats']} ct")
            for e in r['errors']:
                box.label(text=e, icon='CANCEL')
            for w in r['warnings']:
                box.label(text=w[:90], icon='INFO')
        L.separator()
        L.prop(o, 'order_name'); L.prop(o, 'out_dir')
        L.prop(o, 'studio')
        L.operator('ames_order.export', icon='EXPORT')


CLASSES = (AMES_Order, AMES_OT_build, AMES_OT_export, AMES_PT_order)


def register():
    for c in CLASSES:
        bpy.utils.register_class(c)
    bpy.types.Scene.ames_order = PointerProperty(type=AMES_Order)


def unregister():
    del bpy.types.Scene.ames_order
    for c in reversed(CLASSES):
        bpy.utils.unregister_class(c)
