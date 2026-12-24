# SPDX-License-Identifier: GPL-3.0-or-later
"""The new house designs (19 Dec 2026) as made-to-order designs in the app: same contract, checks and export as
young_and_golden_to_app.py, with the templates in ames_order/moderns.py.

  python3 scripts/blender/order/moderns_to_app.py [CODE ...]      (bpy module, JewelCraft)
Then: node scripts/pack-design-glb.mjs <in> <out> for each, and node scripts/pair-earrings.mjs --mirror for E4.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from young_and_golden_to_app import D, run  # noqa: E402

C = lambda **k: D(two_colours=True, **k)   # noqa: E731  the centre stone and the others take their own colours
ROUND = lambda mm: {'cut': 'ROUND', 'stone': 'DIAMOND', 'size': mm}   # noqa: E731
DESIGNS = {
    'R11': ('horizon-ring', 'The Horizon', C(piece='horizon', size='N', stone={'cut': 'EMERALD', 'stone': 'DIAMOND', 'size': 7.4}), 'ring'),
    'R12': ('night-sky-ring', 'The Night Sky', C(piece='night_sky', size='N', stone=ROUND(5.2)), 'ring'),
    'R13': ('cluster-ring', 'The Cluster', C(piece='cluster', size='N', stone={'cut': 'OVAL', 'stone': 'DIAMOND', 'size': 8.0}), 'ring'),
    'B3': ('river-cuff', 'The River Cuff', C(piece='river_cuff', stone=ROUND(5.5)), 'bangle'),
    'E4': ('graduated-hoops', 'The Graduated Hoops', C(piece='grad_hoop', stone=ROUND(3.8)), 'hoop'),
    'E5': ('long-drop', 'The Long Drop', C(piece='long_drop', stone={'cut': 'EMERALD', 'stone': 'DIAMOND', 'size': 9.0}), 'stud'),
    # the same afternoon: "increase the number of watches, bracelets, necklaces and accessories" (ames_order/lines.py)
    'B5': ('toi-et-moi-bangle', 'The Toi et Moi Bangle', C(piece='duo_bangle', stone={'cut': 'EMERALD', 'stone': 'DIAMOND', 'size': 8.0}), 'bangle_front'),
    'B6': ('horizon-bangle', 'The Horizon Bangle', C(piece='horizon_bangle', stone={'cut': 'EMERALD', 'stone': 'DIAMOND', 'size': 6.6}), 'bangle_front'),
    'A2': ('starburst-brooch', 'The Starburst Brooch', C(piece='starburst', stone=ROUND(7.0)), 'stud'),
    'A3': ('tie-bar', 'The Tie Bar', C(piece='tie_bar', stone={'cut': 'EMERALD', 'stone': 'DIAMOND', 'size': 7.0}), 'stud'),
    'A4': ('hair-pin', 'The Hair Pin', C(piece='hair_pin', stone=ROUND(5.6)), 'stud'),
    'A5': ('night-sky-charm', 'The Night Sky Charm', C(piece='bag_charm', stone=ROUND(5.0)), 'stud'),
    'A6': ('monogram-cufflinks', 'The Monogram Cufflinks', C(piece='monogram_cufflink', stone=ROUND(2.1)), 'stud'),   # 24 Dec 2026: the adults' own initial cufflinks
}

if __name__ == '__main__':
    run(DESIGNS, 'moderns-report.json', [a for a in sys.argv[1:] if a in DESIGNS])
