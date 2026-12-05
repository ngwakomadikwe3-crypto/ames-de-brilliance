# SPDX-License-Identifier: GPL-3.0-or-later
"""AMES Order: custom-by-order jewellery templates on JewelCraft. Build a ring, pendant or stud from an order spec
(size, stone, prongs, metal), check it for casting, and export the STL and order sheet.

In Blender: Sidebar (N) > AMES Order. From a terminal: see order_build.py / order_batch.py."""

if 'bpy' in locals():
    import importlib
    for m in (rules, geom, jc, pieces, checks, export, ui):  # noqa: F821
        importlib.reload(m)
else:
    from . import rules, geom, jc, pieces, checks, export
    try:
        from . import ui
    except Exception:          # headless, or Blender without a UI
        ui = None

import bpy  # noqa: E402


def register():
    if ui:
        ui.register()


def unregister():
    if ui:
        ui.unregister()


def build_order(spec, out_dir=None, name='order', preview=True, studio=False):
    """Build, check and (if out_dir) export one order; studio=True adds a Cycles studio photo. Returns
    (build, checks, files, sheet text)."""
    b = pieces.build(spec)
    res = checks.run(b)
    files, text = ({}, '')
    if out_dir:
        files, text = export.export_order(b, res, out_dir, name, preview=preview, studio=studio)
    return b, res, files, text
