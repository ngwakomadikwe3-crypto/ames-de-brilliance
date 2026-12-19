# SPDX-License-Identifier: GPL-3.0-or-later
"""The new house designs (19 Dec 2026) as made-to-order designs in the app: same contract, checks and export as
young_and_golden_to_app.py, with the templates in ames_order/moderns.py.

  python3 scripts/blender/order/moderns_to_app.py [CODE ...]      (bpy module, JewelCraft)
Then: node scripts/pack-design-glb.mjs <in> <out> for each, and node scripts/pair-earrings.mjs --mirror for E4.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from young_and_golden_to_app import D, run  # noqa: E402

DESIGNS = {
    'R11': ('east-west-ring', 'The East West', D(piece='east_west', size='N', stone={'cut': 'EMERALD', 'stone': 'DIAMOND', 'size': 8.0}), 'ring'),
    'R12': ('dome-ring', 'The Dome', D(piece='dome_ring', size='N', stone={'cut': 'ROUND', 'stone': 'DIAMOND', 'size': 6.5}), 'ring'),
    'B3': ('ridge-cuff', 'The Ridge Cuff', D(piece='ridge_cuff', cuff={'inner_w': 60.0, 'inner_h': 48.0, 'gap': 26.0, 'broad': 21.0, 'slim': 8.0, 'thickness': 1.05, 'ridge': 2.2}), 'bangle'),
    'E4': ('dome-hoops', 'The Dome Hoops', D(piece='dome_hoop', hoop={'r': 8.2, 'width': 7.2, 'thickness': 3.8}), 'hoop'),
}

if __name__ == '__main__':
    run(DESIGNS, 'moderns-report.json', [a for a in sys.argv[1:] if a in DESIGNS])
