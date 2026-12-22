# SPDX-License-Identifier: GPL-3.0-or-later
"""The Kids and Seniors ranges' new designs (22 Dec 2026), ames_order/generations.py: same contract, checks and export
as young_and_golden_to_app.py.   python3 scripts/blender/order/generations_to_app.py [CODE ...]      (bpy, JewelCraft, shapely)
Then scripts/build-generations.sh packs them, pairs the earrings and adds their backs."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from young_and_golden_to_app import D, run  # noqa: E402

R = lambda mm: {'cut': 'ROUND', 'stone': 'DIAMOND', 'size': mm}   # noqa: E731
M = lambda picture, mount, r, stone, size=None, **k: D(piece='motif', stone=R(stone), motif={'picture': picture, 'mount': mount, 'r': r, **k}, **({'size': size} if size else {}))   # noqa: E731
DESIGNS = {
    # girls
    'K9': ('daisy-bangle', 'The Daisy Bangle', M('daisy', 'bangle', 6.2, 2.5, inner=44.0, t=1.7), 'bangle_front'),
    'K10': ('daisy-studs', 'The Daisy Studs', M('daisy', 'stud', 4.6, 2.0, t=1.4), 'stud'),
    'K11': ('butterfly', 'The Butterfly', M('butterfly', 'pendant', 9.2, 2.0, t=1.8, bail_inner=2.4, wire=1.0), 'stud'),
    'K12': ('flower-ring', 'The Flower Ring', M('daisy', 'ring', 5.6, 2.5, size='G', t=1.6, shank=[2.0, 1.5]), 'ring'),
    # boys
    'K13': ('star-bangle', 'The Star Bangle', M('star', 'bangle', 6.6, 2.5, inner=46.0, t=1.9, band=[4.4, 2.2]), 'bangle_front'),
    'K14': ('lightning-bolt', 'The Lightning Bolt', M('bolt', 'pendant', 10.0, 2.2, t=2.0, bail_inner=2.4, wire=1.0, bail_x=1.9), 'stud'),
    'K15': ('star-studs', 'The Star Studs', M('star', 'stud', 4.2, 1.8, t=1.7), 'stud'),
    'K16': ('hexagon-ring', 'The Hexagon Ring', M('hexagon', 'ring', 5.6, 2.5, size='H', t=1.7, shank=[2.8, 1.7]), 'ring'),
    # older women
    'S10': ('marula-drops', 'The Marula Drops', M('marula', 'lever', 7.6, 2.6, t=1.5), 'stud'),
    'S11': ('family-tree', 'The Family Tree', M('tree', 'pendant', 13.0, 2.4, t=1.8, bail_inner=3.4, wire=1.3, foot=.9), 'stud'),
    'S12': ('marula-brooch', 'The Marula Blossom Brooch', M('marula', 'brooch', 17.0, 5.0, t=2.0, pin=7.5, hole=3.4), 'stud'),
    'S13': ('jubilee-ring', 'The Jubilee Ring', D(piece='jubilee', size='O', stone=R(2.6), band=6.0), 'ring'),
    # older men
    'S14': ('cross', 'The Cross', M('cross', 'pendant', 13.0, 3.0, t=2.4, bail_inner=3.4, wire=1.4), 'stud'),
    'S15': ('crest-pin', 'The Crest Lapel Pin', M('crest', 'brooch', 9.0, 2.6, t=1.9, pin=4.6), 'stud'),
    'S16': ('milestone-band', 'The Milestone Band', D(piece='jubilee', size='U', stone=R(2.0), band=8.0, count=3), 'ring'),
    'S17': ('initial-cufflinks', 'The Initial Cufflinks', M('initials', 'cufflink', 8.2, 2.4, t=2.0), 'stud'),
}

if __name__ == '__main__':
    # (a plate that is not a closed solid can lose itself in the Boolean and still pass: the report's weights are read by the test)
    run(DESIGNS, 'generations-report.json', [a for a in sys.argv[1:] if a in DESIGNS])
