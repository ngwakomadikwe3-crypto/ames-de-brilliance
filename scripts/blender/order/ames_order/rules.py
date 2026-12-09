# SPDX-License-Identifier: GPL-3.0-or-later
"""Manufacturing rules for STLs sent to an outside caster (resin print -> investment cast).

These are conservative defaults that any good casting house accepts for gold and silver. A caster's own sheet always
wins: change the numbers here, never in the piece code. All lengths in millimetres.
"""

import string

# --- ring sizes: UK / South Africa letters --------------------------------------------------------------------------
# Same scale as JewelCraft (lib/ringsizelib.py): A = 37.5 mm inner circumference, +1.25 mm per letter, +0.625 per half.
UK_BASE_CIR = 37.5
UK_STEP_CIR = 1.25


def uk_to_circumference(size: str) -> float:
    """'N', 'N 1/2', 'N½', 'Z+2' -> inner circumference in mm."""
    s = size.strip().upper().replace('½', ' 1/2')
    half = s.endswith('1/2')
    if half:
        s = s[:-3].strip()
    if s.startswith('Z+'):
        idx = 25 + int(s[2:] or 0)
    elif len(s) == 1 and s in string.ascii_uppercase:
        idx = string.ascii_uppercase.index(s)
    else:
        raise ValueError(f'Not a UK/SA ring size: {size!r} (use A to Z, "N 1/2", or Z+1, Z+2 ...)')
    return UK_BASE_CIR + UK_STEP_CIR * (idx + (0.5 if half else 0.0))


def uk_to_inner_diameter(size: str) -> float:
    import math
    return uk_to_circumference(size) / math.pi


# --- metals (g/cm3). JewelCraft's Precious list, plus the 9 ct golds used in southern Africa ----------------------
METALS = {
    'Silver Sterling': 10.36,
    'Yellow Gold 9K': 11.2,      # approximate: alloys vary 11.1-11.3, ask the caster for theirs
    'White Gold 9K': 11.9,       # approximate
    'Rose Gold 9K': 11.1,        # approximate
    'Yellow Gold 14K': 13.05, 'White Gold 14K Pd': 14.6, 'Rose Gold 14K': 13.03,
    'Yellow Gold 18K': 15.53, 'White Gold 18K Pd': 15.66, 'Rose Gold 18K': 15.02,
    'Platinum 950': 20.7, 'Palladium 950': 12.16,
}
RESIN_DENSITY = 1.15             # castable resin, for the print weight a lab may quote on


def is_soft(metal: str) -> bool:
    """Silver and platinum want a little more metal than gold for the same strength / fill."""
    return metal.startswith('Silver') or metal.startswith('Platinum')


# --- casting and setting limits -------------------------------------------------------------------------------------
class Rules:
    def __init__(self, metal: str = 'Yellow Gold 18K'):
        soft = is_soft(metal)
        self.metal = metal
        self.min_wall = 1.0 if soft else 0.8            # thinnest metal anywhere structural (galleries, frames, bails)
        self.min_wall_hard = 0.45                       # below this nothing fills: a hard failure
        self.shank_min_thickness = 1.6 if soft else 1.4  # radial thickness at the thinnest point of a ring shank
        self.shank_min_width = 1.8
        self.signet_min_wall = 1.0                      # hollowed signet backs
        self.gem_spacing = 0.2                          # girdle to girdle between pavé / halo stones
        self.metal_between_seats = 0.3                  # metal left between two seat holes at the surface
        self.culet_to_finger = 0.5                      # the culet never touches the skin
        self.seat_clearance = 0.05                      # radial play between girdle and seat (setter fits)
        self.prong_tip_min = 0.8                        # metal above the girdle for the setter to fold over
        # bezels (Rohrbach: 0.5 mm is the least that holds; the wall is cast at the structural minimum because the
        # setter thins it as he pushes it over the crown). The cast lip stands above the girdle for the setter to burnish
        self.bezel_wall = max(self.min_wall, 0.8)
        self.bezel_lip_cast = 0.7                       # cast: metal above the girdle to push over
        self.bezel_lip_set = 0.45                       # rendered as set: the burnished lip just over the crown's edge
        self.bezel_ledge = 0.5                          # metal under the girdle the stone bears on
        self.bead_min = 0.6 if not soft else 0.65       # shared beads between melee
        self.sprue_pad = 2.0                            # a smooth, flat-ish 2 mm area at 6 o'clock for the sprue
        self.engrave_depth = 0.4                        # engraving / text depth
        self.engrave_line_min = 0.3

    def prong_diameter(self, stone_mm: float) -> float:
        """Round prong diameter by stone size (claw prongs for a centre stone)."""
        table = ((8.0, 1.3), (6.5, 1.1), (5.0, 1.0), (4.0, 0.9), (2.5, 0.8), (0.0, 0.7))
        d = next(p for s, p in table if stone_mm >= s)
        return d + (0.1 if is_soft(self.metal) else 0.0)

    def as_dict(self):
        return {k: v for k, v in self.__dict__.items()}
