"""What every made-to-order design could be worth, made in every combination its options allow (Dec 2026).

Each combination is priced the way a jeweller prices custom work:
  retail = MARKUP x metal + MAKING_MARKUP x (making + setting [+ watch parts]) + STONE_MARKUP x the stones
  metal   = the piece's metal volume x the chosen metal's density x its price per gram (+ casting loss)
  stones  = carats x a retail price per carat for that stone, colour and size (natural diamond, moissanite,
            fancy-colour diamonds, coloured stones)
Options that do not change the price (ring size, earring back, chain or wrist length, claws, crest) still count:
each is a separate piece a customer can order. Every figure is an estimate from the market prices below; the house's
own supplier quotes would replace them.

  python3 scripts/value-catalogue.py [--json out.json]
"""
import itertools, json, math, statistics, sys

# ---- market prices (USD), 24 Dec 2026 ------------------------------------------------------------------
MARKET_DAY = '2026-12-24'   # the close these are taken at; shown to the customer beside the price, so change it with them
GOLD_24K_G = 117.36         # $3,650.30/oz (JM Bullion, 24 Dec 2026, 17:09 New York)
PLATINUM_G = 44.81          # $1,393.60/oz (same)
SILVER_G = 1.394            # $43.35/oz (same)
USD_BWP = 14.51             # mid-market, 23 Dec 2026

METALS = {   # name: (price per gram of the alloy, density g/cm3, finishing extra $)
    '925 silver, rhodium plated': (SILVER_G * 0.925, 10.36, 15),
    '18k white gold': (GOLD_24K_G * 0.75, 15.6, 0),
    '18k yellow gold': (GOLD_24K_G * 0.75, 15.5, 0),
    '18k rose gold': (GOLD_24K_G * 0.75, 15.15, 0),
    'Platinum': (PLATINUM_G * 0.95, 21.4, 0),
}
CASTING_LOSS = 1.10
# The house's cut (the owner, 25 Dec 2026: "our profit margin and inflate the customized prices because your prices are way below market
# price"). It was 2.2 on metal and making alike, and nothing on the stones. Set by what comparable pieces sell for: a plain 18k band and a
# signet were already at Cartier's and Tiffany's own prices, so gold rises little; the craft and the stones carry the margin.
MARKUP = 2.4               # on metal: 58% gross margin
MAKING_MARKUP = 3.5        # on making, setting and watch parts: 71%
STONE_MARKUP = 1.6         # on the stones: 37%

# natural colourless diamond, retail $ per carat by size (G-H, VS2, excellent cut; ~$4,500/ct at 1 ct, ~$11,000 at 2 ct)
DIAMOND_PPC = [(0.005, 1300), (0.1, 1600), (0.25, 2000), (0.5, 2900), (0.75, 3500), (1.0, 4500), (1.5, 8000), (2.0, 11000), (3.0, 18000)]
MOISSANITE_PPC = 400       # $300-600/ct for a 1 ct stone
# fancy-colour diamonds: $/ct at 1 ct and its floor for melee (commercial fancy, not auction vivids)
FANCY = {'Pink diamond': (40000, 5000), 'Blue diamond': (60000, 6000), 'Green diamond': (30000, 4000),
         'Yellow diamond': (6000, 1500), 'Champagne diamond': (2000, 600), 'Black diamond': (800, 300)}
# coloured stones: retail $/ct for a fine ~1 ct stone
GEM = {'Sapphire': 1400, 'Ruby': 3000, 'Emerald': 2000, 'Pink sapphire': 1200, 'Yellow sapphire': 900,
       'Padparadscha sapphire': 5000, 'White sapphire': 300, 'Tanzanite': 500, 'Amethyst': 40, 'Aquamarine': 300,
       'Morganite': 250, 'Tsavorite': 1500, 'Paraíba tourmaline': 6000, 'Rubellite': 400, 'Tourmaline': 300,
       'Spinel': 1000, 'Alexandrite': 6000, 'London blue topaz': 40, 'Topaz': 30, 'White topaz': 20, 'Citrine': 40,
       'Peridot': 80, 'Garnet': 100, 'Kunzite': 80, 'Iolite': 60, 'Zircon': 150, 'Ametrine': 50, 'Smoky quartz': 25,
       'Rose quartz': 20}
STONES = ['Diamond', 'Pink diamond', 'Blue diamond', 'Yellow diamond', 'Green diamond', 'Champagne diamond', 'Black diamond',
          'Sapphire', 'Ruby', 'Emerald', 'Pink sapphire', 'Yellow sapphire', 'Padparadscha sapphire', 'White sapphire',
          'Tanzanite', 'Amethyst', 'Aquamarine', 'Morganite', 'Tsavorite', 'Paraíba tourmaline', 'Rubellite', 'Tourmaline',
          'Spinel', 'Alexandrite', 'London blue topaz', 'Topaz', 'White topaz', 'Citrine', 'Peridot', 'Garnet', 'Kunzite',
          'Iolite', 'Zircon', 'Ametrine', 'Smoky quartz', 'Rose quartz']
SET_MELEE, SET_SIDE, SET_CENTRE = 3, 10, 25    # setting labour per stone ($)


def diamond_ppc(ct):
    pts = DIAMOND_PPC
    if ct <= pts[0][0]: return pts[0][1]
    for (a, pa), (b, pb) in zip(pts, pts[1:]):
        if ct <= b: return pa * math.exp(math.log(pb / pa) * math.log(ct / a) / math.log(b / a))
    a, pa = pts[-1]; return pa * (ct / a) ** 0.6


def stone(kind, ct_each, n=1, material='Natural diamond'):
    """Retail value of n stones of ct_each carats. kind: a STONES name, or 'birthstones' (an even mix of all 36)."""
    if n <= 0 or ct_each <= 0: return 0.0
    if kind == 'birthstones': return sum(stone(k, ct_each, n, material) for k in STONES) / len(STONES)
    if kind == 'Diamond':
        ppc = MOISSANITE_PPC * max(0.4, ct_each ** 0.1) if material == 'Moissanite' else diamond_ppc(ct_each)
    elif kind in FANCY:
        base, floor = FANCY[kind]; ppc = max(floor, base * ct_each ** 0.6)
    else:
        ppc = GEM[kind] * max(0.35, ct_each ** 0.3)      # per-carat rises with size
    return ppc * ct_each * n


def metal(name, cm3):
    price, density, extra = METALS[name]
    return cm3 * density * price * CASTING_LOSS + extra


def retail(metal_name, cm3, making, setting, stones_retail, parts=0.0):
    return MARKUP * metal(metal_name, cm3) + MAKING_MARKUP * (making + setting + parts) + STONE_MARKUP * stones_retail


# ---- the designs: their options and a price for each combination ---------------------------------------------
M = list(METALS)
D = {}

def design(code, name, axes, price, free=1):
    """axes: [(label, choices)] that change the price; free: how many choices of the other options (each a piece)."""
    D[code] = (name, axes, price, free)

stone_or = lambda colour, material: material if colour == 'Diamond' else 'Natural diamond'
CT = {'0.5 ct': .5, '0.75 ct': .75, '1 ct': 1, '1.5 ct': 1.5, '2 ct': 2, '3 ct': 3}
FANCY_SHAPE = {'Round': 1.0, 'Oval': .92, 'Pear': .9, 'Cushion': .85, 'Princess': .85, 'Emerald': .8}

# watches: case, movement, dial and strap parts on top of the case and bracelet metal
# What a solid watch of each size weighs (25 Dec 2026: the models' own volumes gave 300-350 g and 155 g on leather, about twice a real
# watch). The yardstick is a Rolex Day-Date 40: 4 1/3 oz of pure gold = 180 g of 18k, 55 g in the head and 125 g in the bracelet
# (Luxury Bazaar's breakdown; dealers weigh the whole watch at 200-210 g). A man's gold watch on leather holds 40-60 g. The head
# goes with the face's area, the bracelet with its width. A workshop's own weights replace these.
HEAD_G, BRACELET_G, BUCKLE_G = 55, 125, 5
def gold_g(size, bracelet):
    """Grams of 18k for a case of (width, height, shape) in mm; an oval counts as round."""
    w, h, shape = size
    head = HEAD_G * (w * h * (math.pi / 4 if shape == 'round' else .93 if shape == 'cushion' else 1)) / (math.pi / 4 * 40 * 40)
    return head + (BRACELET_G * w / 40 if bracelet else BUCKLE_G)

def watch(sizes, total_ct_iced, total_ct_strap, each_ct, case_scale):
    def price(o):
        iced = o['Strap'] == 'Iced bracelet'
        cm3 = gold_g(sizes[o['Case']], iced) / 15.5
        ct = (total_ct_iced if iced else total_ct_strap) * case_scale[o['Case']] + (1.5 if 'Pavé' in o.get('Dial', '') else 0)
        n = ct / each_ct
        accent_share = 0 if o['Accent stones'] == 'None' else .25
        s = stone('Diamond', each_ct, n * (1 - accent_share), o['Stones']) + (stone(o['Accent stones'], each_ct, n * accent_share) if accent_share else 0)
        parts = 650 + (0 if iced else 120)           # movement, dial, crystal, assembly (+ a leather strap)
        return retail(o['Metal'], cm3, 400, SET_MELEE * n, s, parts)
    return price

design('W1', 'The Classic Pavé', [('Metal', M), ('Case', ['40 mm', '42 mm', '44 mm']), ('Dial', ['White lacquer', 'Pavé']),
       ('Strap', ['Iced bracelet', 'Leather strap']), ('Stones', ['Moissanite', 'Natural diamond']), ('Accent stones', ['None'] + STONES)],
       watch({f'{d} mm': (d, d, 'round') for d in (40, 42, 44)}, 18, 6, .22, {'40 mm': .92, '42 mm': 1, '44 mm': 1.08}), free=8)
design('W2', 'The Square Boutique', [('Metal', M), ('Case', ['34 mm', '38 mm']), ('Frame', ['Braided pavé', 'Plain pavé']), ('Strap', ['Iced bracelet', 'Leather strap']),
       ('Stones', ['Moissanite', 'Natural diamond']), ('Accent stones', ['None'] + STONES)],
       watch({f'{d} mm': (d, d, 'square') for d in (34, 38)}, 7, 3, .11, {'34 mm': .9, '38 mm': 1.05}), free=8)

def accents(o, total_ct, each_ct):
    n = total_ct / each_ct; share = 0 if o['Accent stones'] == 'None' else .25
    return n, stone('Diamond', each_ct, n * (1 - share), o['Stones']) + (stone(o['Accent stones'], each_ct, n * share) if share else 0)

def b1(o):
    d = {'2 mm': 2, '3 mm': 3, '4 mm': 4}[o['Stone size']]; ct = {2: .03, 3: .10, 4: .24}[d]; L = int(o['Length'][:2]) * 10
    n = L / (d + .4); _, s = accents(o, n * ct, ct)
    return retail(o['Metal'], .8 * L / 170 * (d / 3), 250, SET_MELEE * n, s)
design('B1', 'The Tennis Line', [('Metal', M), ('Length', ['16 cm', '17 cm', '18 cm', '19 cm', '20 cm']), ('Stone size', ['2 mm', '3 mm', '4 mm']),
       ('Stones', ['Moissanite', 'Natural diamond']), ('Accent stones', ['None'] + STONES)], b1)
def b2(o):
    ct = 1.5 if o['Pavé'] == 'Top half' else 3.0; n, s = accents(o, ct, .015)
    return retail(o['Metal'], 3.53 * {'Small (56 mm)': .93, 'Medium (60 mm)': 1, 'Large (64 mm)': 1.07}[o['Inner size']], 220, SET_MELEE * n, s)
design('B2', 'The Pavé Bangle', [('Metal', M), ('Inner size', ['Small (56 mm)', 'Medium (60 mm)', 'Large (64 mm)']), ('Pavé', ['Top half', 'All the way round']),
       ('Stones', ['Moissanite', 'Natural diamond']), ('Accent stones', ['None'] + STONES)], b2)
def n1(o):
    n, s = accents(o, 4.6, .045); drop = {'Pear, about 1.5 ct': 1.5, 'Pear, about 2 ct': 2, 'Pear, about 3 ct': 3}[o['Centre drop']]
    s += stone('Diamond', drop, 1, o['Stones']) * .9
    return retail(o['Metal'], .65 * int(o['Length'][:2]) / 45, 300, SET_MELEE * n + SET_CENTRE, s)
design('N1', 'The Rivière Drop', [('Metal', M), ('Length', ['40 cm', '42 cm', '45 cm', '50 cm']), ('Centre drop', ['Pear, about 1.5 ct', 'Pear, about 2 ct', 'Pear, about 3 ct']),
       ('Stones', ['Moissanite', 'Natural diamond']), ('Accent stones', ['None'] + STONES)], n1)
def n2(o):
    ct = CT[o['Centre size']]; halo = o['Setting'] == 'Halo'
    accent = o['Accent stones']; centre_kind = 'Diamond' if accent == 'None' else accent
    s = stone(centre_kind, ct, 1, stone_or(centre_kind, o['Stones'])) * FANCY_SHAPE[o['Centre cut']] + (stone('Diamond', .01, 25, o['Stones']) if halo else 0)
    return retail(o['Metal'], .11 + .25 * int(o['Chain length'][:2]) / 45, 120, SET_CENTRE + (75 if halo else 0), s)
design('N2', 'The Solitaire Pendant', [('Metal', M), ('Chain length', ['40 cm', '42 cm', '45 cm', '50 cm', '55 cm']), ('Centre cut', ['Round', 'Oval', 'Pear', 'Cushion']),
       ('Centre size', list(CT)), ('Setting', ['Four prongs', 'Six prongs', 'Halo']), ('Stones', ['Moissanite', 'Natural diamond']), ('Accent stones', ['None'] + STONES)], n2)
def e1(o):
    scale = {'Classic (as shown)': 1, 'Petite': .6, 'Statement': 1.6}[o['Stone size']] * (1 if o['Drop'].startswith('Full') else .45)
    n, s = accents(o, 4 * scale, .5 * scale)
    return retail(o['Metal'], .26, 150, SET_SIDE * n, s)
design('E1', 'The Cascade Drop', [('Metal', M), ('Drop', ['Full cascade (as shown)', 'Shorter, two stones']), ('Stone size', ['Classic (as shown)', 'Petite', 'Statement']),
       ('Stones', ['Moissanite', 'Natural diamond']), ('Accent stones', ['None'] + STONES)], e1, free=2)
def e2(o):
    ct = float(o['Centre size'].split()[0]); accent = o['Accent stones']; kind = 'Diamond' if accent == 'None' else accent
    s = stone(kind, ct, 2, stone_or(kind, o['Stones'])) + stone('Diamond', .01, 40, o['Stones'])
    return retail(o['Metal'], .2, 140, 2 * SET_CENTRE + 40 * SET_MELEE, s)
design('E2', 'The Convertible Stud', [('Metal', M), ('Centre size', ['0.5 ct each', '0.75 ct each', '1 ct each', '1.5 ct each', '2 ct each']),
       ('Stones', ['Moissanite', 'Natural diamond']), ('Accent stones', ['None'] + STONES)], e2, free=2)
def e3(o):
    ct = float(o['Stone size'].split()[0]); kind = o['Centre stone']
    return retail(o['Metal'], .06, 80, 2 * SET_CENTRE, stone(kind, ct, 2, stone_or(kind, o['Stones'])))
design('E3', 'The Solitaire Stud', [('Metal', M), ('Stone size', ['0.25 ct each', '0.5 ct each', '0.75 ct each', '1 ct each']), ('Stones', ['Moissanite', 'Natural diamond']),
       ('Centre stone', STONES)], e3, free=2)

# rings: free = 20 ring sizes (and claws, crest where offered)
def ring(cm3, making, centre=None, sides=(), shoulders_key=None):
    def price(o):
        s = 0.0; setting = 0.0; c_kind = o.get('Centre stone', 'Diamond'); side_kind = o.get('Side stone colour', 'Diamond')
        if centre:
            ct = centre(o); s += stone(c_kind, ct, 1, stone_or(c_kind, o.get('Stones', 'Natural diamond'))) * FANCY_SHAPE.get(o.get('Centre cut', 'Round'), 1); setting += SET_CENTRE
        for ct_each, n in sides(o) if callable(sides) else sides:
            s += stone(side_kind, ct_each, n, stone_or(side_kind, o.get('Stones', 'Natural diamond'))); setting += (SET_SIDE if ct_each > .08 else SET_MELEE) * n
        if shoulders_key and o.get('Number of stones', '').startswith(('With pavé', 'Halo and pavé')):
            s += stone(side_kind, .01, 20, stone_or(side_kind, o.get('Stones', 'Natural diamond'))); setting += 20 * SET_MELEE
        vol = cm3(o) if callable(cm3) else cm3
        return retail(o['Metal'], vol, making, setting, s)
    return price
def more_centres(o, ct, n, each):
    """Centre stones beyond the one ring() counts, with the house's cut and their setting (25 Dec 2026: they were going at cost)."""
    return STONE_MARKUP * stone(o['Centre stone'], ct, n, stone_or(o['Centre stone'], o['Stones'])) + MAKING_MARKUP * each * n
SIZE5 = ['0.5 ct', '0.75 ct', '1 ct', '1.5 ct', '2 ct']
STN = [('Stones', ['Moissanite', 'Natural diamond'])]
design('R1', 'The Solitaire', [('Metal', M), ('Centre cut', ['Round', 'Oval', 'Cushion', 'Princess', 'Emerald']), ('Centre size', list(CT)),
       ('Number of stones', ['One stone', 'With pavé shoulders'])] + STN + [('Centre stone', STONES), ('Side stone colour', STONES)],
       ring(.23, 120, lambda o: CT[o['Centre size']], (), True), free=20 * 2)
design('R2', 'The Halo', [('Metal', M), ('Centre cut', ['Round', 'Cushion', 'Princess']), ('Centre size', SIZE5), ('Number of stones', ['Halo only', 'Halo and pavé shoulders'])] + STN +
       [('Centre stone', STONES), ('Side stone colour', STONES)], ring(.25, 150, lambda o: CT[o['Centre size']], [(.01, 25)], True), free=20)
design('R3', 'The Pavé Band', [('Metal', M), ('Number of stones', ['15, across the top', '23, half way round', '43, all the way round']), ('Width', ['3 mm', '2.5 mm', '4 mm'])] + STN +
       [('Stone colour', STONES)],
       lambda o: retail(o['Metal'], .3 * {'3 mm': 1, '2.5 mm': .85, '4 mm': 1.35}[o['Width']], 110, SET_MELEE * int(o['Number of stones'][:2]),
                        stone(o['Stone colour'], {'3 mm': .016, '2.5 mm': .008, '4 mm': .04}[o['Width']], int(o['Number of stones'][:2]), stone_or(o['Stone colour'], o['Stones']))), free=20)
design('R4', 'The Wedding Band', [('Metal', M), ('Width', ['4 mm', '3 mm', '5 mm', '6 mm']), ('Diamonds', ['None', 'Five', 'Nine']), ('Stone colour', STONES)],
       lambda o: retail(o['Metal'], .42 * int(o['Width'][0]) / 4, 90, SET_MELEE * {'None': 0, 'Five': 5, 'Nine': 9}[o['Diamonds']],
                        stone(o['Stone colour'], .03, {'None': 0, 'Five': 5, 'Nine': 9}[o['Diamonds']])), free=20)
design('R5', 'The Signet', [('Metal', M), ('Face', ['Oval', 'Round', 'Cushion']), ('Number of stones', ['Centre and halo', 'Centre stone only'])] + STN +
       [('Centre stone', STONES), ('Side stone colour', STONES)],
       ring(lambda o: 1.25 * {'Oval': 1, 'Round': .95, 'Cushion': 1.1}[o['Face']], 160, lambda o: .8,
            lambda o: [(.01, 16)] if o['Number of stones'] == 'Centre and halo' else []), free=20 * 2)
design('R6', 'The Bezel', [('Metal', M), ('Centre size', SIZE5), ('Number of stones', ['One stone', 'With pavé shoulders'])] + STN + [('Centre stone', STONES), ('Side stone colour', STONES)],
       ring(.36, 130, lambda o: CT[o['Centre size']], (), True), free=20)
design('R7', 'The Trilogy', [('Metal', M), ('Centre cut', ['Round', 'Oval', 'Cushion']), ('Centre size', ['0.5 ct', '0.75 ct', '1 ct', '1.5 ct']), ('Number of stones', ['Three stones', 'With pavé shoulders'])] + STN +
       [('Centre stone', STONES), ('Side stone colour', STONES)],
       ring(.30, 150, lambda o: CT[o['Centre size']], lambda o: [(CT[o['Centre size']] * .275, 2)], True), free=20)
design('R8', 'The Toi et Moi', [('Metal', M), ('The two stones', ['Round and round', 'Oval and oval', 'Round and oval']), ('Number of stones', ['Two stones', 'With pavé shoulders'])] + STN +
       [('Centre stone', STONES), ('Side stone colour', STONES)],
       ring(.25, 140, lambda o: .55 * (1.1 if 'oval' in o['The two stones'].lower() else 1), lambda o: [(.55, 1)], True), free=20)
design('R9', 'The Hidden Halo', [('Metal', M), ('Centre size', SIZE5), ('Number of stones', ['Hidden halo', 'With pavé shoulders'])] + STN + [('Centre stone', STONES), ('Side stone colour', STONES)],
       ring(.27, 150, lambda o: CT[o['Centre size']], [(.01, 12)], True), free=20)
design('R10', 'The Split Band', [('Metal', M), ('Centre cut', ['Round', 'Cushion']), ('Centre size', SIZE5)] + STN + [('Centre stone', STONES)],
       ring(.28, 130, lambda o: CT[o['Centre size']]), free=20)

# the new designs (Dec 2026): weights from scripts/blender/order/moderns-report.json and create_horizon_necklace.py; carats as built
TWO = [('Centre stone', STONES), ('Side stone colour', STONES)]
design('R11', 'The Horizon', [('Metal', M), ('Centre size', ['1.5 ct', '1 ct', '2 ct'])] + STN + TWO,
       ring(10.38 / 15.5, 220, lambda o: CT[o['Centre size']], [(.45, 2), (.17, 2)]), free=20)
design('R12', 'The Night Sky', [('Metal', M)] + STN + TWO, ring(18.62 / 15.5, 200, lambda o: .53, [(.05, 6), (.025, 10), (.01, 8)]), free=20)
design('R13', 'The Cluster', [('Metal', M)] + STN + TWO, ring(11.81 / 15.5, 240, lambda o: .95, [(.45, 1), (.32, 1), (.17, 1), (.12, 1), (.07, 1), (.04, 1)]), free=20)
design('N3', 'The Horizon Necklace', [('Metal', M), ('Length', ['45 cm', '42 cm', '50 cm'])] + STN + TWO,
       ring(lambda o: (42.0 + (int(o['Length'][:2]) - 45) * .75) / 15.5, 650, lambda o: 2.1, [(1.6, 2), (1.1, 2), (.7, 2), (.45, 2), (.27, 2)]))
design('B3', 'The River Cuff', [('Metal', M)] + STN + TWO, ring(56.89 / 15.5, 420, lambda o: .62, [(.5, 4), (.3, 6), (.1, 8)]), free=8)
design('E4', 'The Graduated Hoops', [('Metal', M)] + STN + TWO, ring(2 * 10.26 / 15.5, 320, lambda o: .42, [(.16, 22)]))
design('E5', 'The Long Drop', [('Metal', M)] + STN + TWO, lambda o: ring(2 * 3.82 / 15.5, 260, lambda o: 2.3, [(.35, 2), (.08, 2)])(o) + more_centres(o, 2.3, 1, SET_CENTRE), free=2)   # a pair: two centre stones

# more watches, bracelets, necklaces and accessories (19 Dec 2026): weights from moderns-report.json and create_house_lines.py
STRAP = ('Strap', ['Iced bracelet', 'Leather strap']); ACC = ('Accent stones', ['None'] + STONES)
for code, name, cases, ct, shape in (('W3', 'The Oval', ['36 × 44 mm', '32 × 39 mm'], 17, 'round'), ('W4', 'The Emerald Cushion', ['36 mm', '40 mm'], 19, 'cushion'), ('W5', 'The Deco', ['36 × 49 mm', '30 × 41 mm'], 16, 'square'), ('W6', 'The Snow', ['36 mm', '40 mm'], 14, 'round')):
    design(code, name, [('Metal', M), ('Case', cases), STRAP] + STN + [ACC], watch({c: (*[int(x) for x in (c[:-3].split(' × ') * 2)[:2]], shape) for c in cases}, ct, ct - 11, .12, dict(zip(cases, (1, .85 if '×' in cases[0] else 1.1)))), free=8)
for code, name, grams, make, centre, sides, free in (
        ('B4', 'The Collar Line', 23.3, 420, .5, [(.5, 24)], 5), ('B5', 'The Toi et Moi Bangle', 26.15, 260, 1.8, [(.9, 1)], 4), ('B6', 'The Horizon Bangle', 36.19, 480, 1.0, [(.7, 4), (.35, 4), (.2, 4)], 4),
        ('B7', 'The Oval Stations', 25.4, 380, 2.4, [(1.6, 2), (1.0, 2)], 5), ('N4', 'The Golden Rivière', 35.3, 650, 1.4, [(1.1, 6), (.6, 10), (.2, 14)], 3), ('N5', 'The Lariat', 18.2, 360, 2.3, [(1.6, 1), (.3, 1), (.15, 1)], 4),
        ('N6', 'The Cluster Pendant', 20.1, 380, 1.4, [(.6, 1), (.38, 1), (.2, 1), (.12, 3)], 4), ('N7', 'The Stations', 18.1, 340, .65, [(.5, 2), (.35, 2), (.25, 2), (.18, 2)], 4),
        ('A2', 'The Starburst Brooch', 13.81, 420, 1.25, [(.1, 8), (.05, 8), (.02, 4)], 1), ('A3', 'The Tie Bar', 13.01, 260, 1.1, [(.12, 2), (.05, 2)], 1),
        ('A4', 'The Hair Pin', 12.75, 260, .7, [(.4, 2), (.2, 2), (.1, 2)], 1), ('A5', 'The Night Sky Charm', 28.83, 320, .5, [(.05, 6), (.025, 8), (.01, 12)], 1)):
    design(code, name, [('Metal', M)] + STN + TWO, ring(grams / 15.5, make, lambda o, c=centre: c, sides), free=free)

# the Watch Roll: leather goods, priced as such
design('A1', 'The Watch Roll', [('Leather', ['Cognac', 'Black', 'Burgundy', 'Navy', 'Emerald', 'Cream']), ('Watches it holds', ['One watch', 'Two watches', 'Three watches', 'Four watches'])],
       lambda o: 320 + 80 * ['One watch', 'Two watches', 'Three watches', 'Four watches'].index(o['Watches it holds']))

# children's and older wearers' pieces: weights from the build report (grams of 18k -> cm3), stones as built
G18 = lambda g: g / 15.5
def small(cm3, making, n, ct_of, colour_key, material_key=None, extra_cm3=0.0):
    def price(o):
        kind = o[colour_key] if colour_key else 'Diamond'
        if kind == 'A birthstone for each (tell the house)': kind = 'birthstones'
        ct = ct_of(o) if callable(ct_of) else ct_of; cnt = n(o) if callable(n) else n
        material = o.get(material_key, 'Natural diamond') if material_key else 'Natural diamond'
        return retail(o['Metal'], cm3 + extra_cm3, making, SET_SIDE * cnt, stone(kind, ct, cnt, stone_or(kind, material) if kind != 'birthstones' else material))
    return price
design('K1', 'The Little Star Studs', [('Metal', M), ('Stone size', ['3 mm', '2.5 mm', '3.5 mm'])] + STN + [('Stone', STONES)],
       small(G18(.49) * 2, 60, 2, lambda o: {'3 mm': .1, '2.5 mm': .06, '3.5 mm': .16}[o['Stone size']], 'Stone', 'Stones'), free=2)
design('K2', 'The First Bangle', [('Metal', M), ('Stone', STONES)], small(G18(12.78), 90, 1, .06, 'Stone'), free=4)
design('K3', 'The Little Heart', [('Metal', M), ('Heart stone', STONES)], small(G18(2.93), 70, 1, .6, 'Heart stone', extra_cm3=.12), free=3)
design('K4', 'The Growing Ring', [('Metal', M)] + STN + [('Colour', STONES)], small(G18(2.97), 70, 2, .05, 'Colour', 'Stones'), free=9)
design('K5', 'The First Signet', [('Metal', M)] + STN + [('Stone', STONES)], small(G18(9.05), 90, 1, .06, 'Stone', 'Stones'), free=9)
design('K6', 'The Explorer Bangle', [('Metal', M), ('Stone', STONES)], small(G18(15.76), 90, 1, .06, 'Stone'), free=3)
design('K7', 'The Little Shield', [('Metal', M), ('Stone', STONES)], small(G18(3.2), 70, 1, .06, 'Stone', extra_cm3=.12), free=3)
design('K8', 'The Little Dome Studs', [('Metal', M)] + STN + [('Stone', STONES)], small(G18(.36) * 2, 60, 2, .04, 'Stone', 'Stones'), free=2)
design('S1', 'The Comfort Band', [('Metal', M)] + STN + [('Colour', STONES)], small(G18(9.65), 90, 3, .04, 'Colour', 'Stones'), free=20)
design('S2', 'The Easy Cuff', [('Metal', M), ('Stones', STONES)], small(G18(32.51), 160, 5, .03, 'Stones'), free=8)
design('S3', 'The Lever-back Drop', [('Metal', M), ('Stone size', ['5.5 mm', '4.5 mm', '6.5 mm'])] + STN + [('Stone', STONES)],
       small(G18(2.32) * 2, 90, 2, lambda o: {'5.5 mm': .6, '4.5 mm': .33, '6.5 mm': 1.0}[o['Stone size']], 'Stone', 'Stones'))
design('S4', 'The Family Ring', [('Metal', M), ('Stones', ['Five', 'Four', 'Three', 'Two', 'Six']), ('Colours', ['One colour', 'A birthstone for each (tell the house)']), ('Stone colour', STONES)],
       lambda o: small(G18(8.45), 110, {'Two': 2, 'Three': 3, 'Four': 4, 'Five': 5, 'Six': 6}[o['Stones']], .07,
                       'Colours' if o['Colours'] != 'One colour' else 'Stone colour')(o), free=20)
design('S5', "The Gentleman's Signet", [('Metal', M)] + STN + [('Stone', STONES)], small(G18(25.92), 160, 1, .16, 'Stone', 'Stones'), free=20)
design('S6', "The Gentleman's Cuff", [('Metal', M), ('Stone', STONES)], small(G18(42.44), 200, 1, .1, 'Stone'), free=8)
design('S7', 'The Medallion', [('Metal', M)] + STN + [('Stone', STONES)], small(G18(13.81), 110, 1, .16, 'Stone', 'Stones', extra_cm3=.3), free=3)
design('S8', 'The Cufflinks', [('Metal', M)] + STN + [('Stone', STONES)], small(G18(7.69) * 2, 140, 2, .1, 'Stone', 'Stones'))
design('S9', 'The Family Pendant', [('Metal', M), ('Colours', ['One colour', 'A birthstone for each (tell the house)']), ('Stone colour', STONES)],
       lambda o: small(G18(7.19), 100, 3, .07, 'Colours' if o['Colours'] != 'One colour' else 'Stone colour', extra_cm3=.25)(o), free=3)

# the Kids and Seniors ranges' own designs, and the adults' monogram cufflinks: weights from generations-report.json and moderns-report.json, stones as built
CTMM = lambda mm: .0037 * mm ** 3                 # a round brilliant's carats
for code, name, grams, make, n, mm, colour, extra in (
        ('K9', 'The Daisy Bangle', 13.45, 110, 1, 2.5, 'Stone', 0), ('K10', 'The Daisy Studs', 1.1 * 2, 80, 2, 2.0, 'Stone', 0), ('K11', 'The Butterfly', 4.56, 90, 2, 2.0, 'Stones', .12), ('K12', 'The Flower Ring', 4.61, 90, 1, 2.5, 'Stone', 0),
        ('K13', 'The Star Bangle', 16.82, 110, 1, 2.5, 'Stone', 0), ('K14', 'The Lightning Bolt', 2.41, 70, 1, 2.2, 'Stone', .12), ('K15', 'The Star Studs', .58 * 2, 60, 2, 1.8, 'Stone', 0), ('K16', 'The Hexagon Ring', 6.89, 90, 1, 2.5, 'Stone', 0),
        ('S10', 'The Marula Drops', 4.21 * 2, 160, 12, 2.6, 'Stones', 0), ('S11', 'The Family Tree', 18.84, 170, 5, 2.4, 'Stones', .3), ('S12', 'The Marula Blossom Brooch', 23.94, 200, 6, 3.0, 'Stones', 0), ('S13', 'The Jubilee Ring', 8.47, 120, 7, 2.6, 'Stones', 0),
        ('S14', 'The Cross', 7.28, 90, 1, 3.0, 'Stone', .3), ('S15', 'The Crest Lapel Pin', 7.32, 110, 3, 2.3, 'Stones', 0), ('S16', 'The Milestone Band', 13.31, 120, 3, 2.0, 'Stones', 0), ('S17', 'The Initial Cufflinks', 9.58 * 2, 150, 2, 2.4, 'Stone', 0)):
    design(code, name, [('Metal', M)] + STN + [('Colour', STONES)], small(G18(grams), make, n, CTMM(mm), 'Colour', 'Stones', extra))
design('A6', 'The Monogram Cufflinks', [('Metal', M)] + STN + TWO, lambda o: ring(9.72 * 2 / 15.5, 200, None, [(CTMM(1.8), 4), (CTMM(1.5), 4)])(o) + more_centres(o, CTMM(2.1), 2, SET_MELEE))
for code, name, cases in (('K17', 'The First Watch', ['28 mm', '30 mm', '32 mm']), ('S18', 'The Easy-Read Watch', ['40 mm', '36 mm', '42 mm'])):
    design(code, name, [('Metal', M), ('Case', cases), STRAP] + STN, lambda o: retail(o['Metal'], gold_g((int(o['Case'][:2]), int(o['Case'][:2]), 'round'), o['Strap'] == 'Iced bracelet') / 15.5, 400, SET_MELEE * (60 if o['Strap'] == 'Iced bracelet' else 1), stone('Diamond', .06, 60 if o['Strap'] == 'Iced bracelet' else 1, o['Stones']), 650 + (0 if o['Strap'] == 'Iced bracelet' else 120)))

# the ready-made house pieces, weighed from their models
for code, name, cm3, make, setting, centre, sides in (
        ('demo-pave-solitaire', 'Pavé solitaire', .22, 130, 0, [(1.2, 1)], [(.005, 24)]), ('ames-pear-drop-earrings', 'Pear drop earrings', .26, 150, 0, [(5.2, 2), (.5, 2), (.25, 2)], []),
        ('ames-pear-fringe-necklace', 'Pear-drop fringe necklace', .75, 380, 0, [(.3, 6), (.24, 18)], [(.06, 101)]), ('ames-tennis-bracelet', 'Diamond tennis bracelet', .85, 250, 0, [(.129, 49)], []),
        ('ames-iced-watch', 'AMES iced watch', gold_g((40, 40, 'round'), True) / 15.5, 400, 0, [], [(.012, 740)])):
    design(code, name, [('Metal', M)] + STN, lambda o, v=cm3, k=make, q=centre + sides, w=code: retail(o['Metal'], v, k, sum(n * (SET_CENTRE if c > .2 else SET_MELEE) for c, n in q), sum(stone('Diamond', c, n, o['Stones']) for c, n in q), 650 if 'watch' in w else 0))

# Children's sizes added to the general designs the kids' lists share (src/lib/custom-designs.ts, CHILD_SIZES): new count / old count
CHILD = {'R3': 27 / 20, 'R4': 27 / 20, 'R6': 27 / 20, 'R12': 27 / 20, 'S1': 27 / 20, 'S4': 27 / 20, 'N2': 7 / 5, 'N7': 6 / 4, 'S7': 5 / 3, 'S9': 5 / 3,
         'B1': 8 / 5, 'B4': 8 / 5, 'B7': 8 / 5, 'S2': 11 / 8, 'S6': 11 / 8, **{f'W{i}': 11 / 8 for i in range(1, 7)}}
for c, k in CHILD.items(): D[c] = (*D[c][:3], D[c][3] * k)

# ---- the shop's prices (the owner, 24 Dec 2026: "starting prices for now according to market prices and our cut"). MARKUP and
# STONE_MARKUP above are the house's cut: change them, or a market price, and run
#   node --experimental-strip-types --import ./scripts/ts-resolve.mjs scripts/price-options.mjs > /tmp/opts.json
#   python3 scripts/value-catalogue.py --starting src/lib/starting-prices.ts --options /tmp/opts.json --grids public/atelier/prices
# It writes the least each piece can cost in each metal, and for the piece's own page a table of every choice that changes the
# price, so the price follows what the customer chooses. Only prices are written: the cut stays in this file.
if '--starting' in sys.argv:
    import os
    arg = lambda k: sys.argv[sys.argv.index(k) + 1]
    def tidy(p): step = 50 if p < 5000 else 100 if p < 20000 else 500; return int(math.ceil(p / step) * step)
    options, out = json.load(open(arg('--options'))), {}; os.makedirs(arg('--grids'), exist_ok=True)
    for code, (name, axes, price, free) in D.items():
        rest = [(a, c) for a, c in axes if a != 'Metal']; least = lambda m: tidy(USD_BWP * min(price({**({'Metal': m} if m else {}), **dict(zip([a for a, _ in rest], q))}) for q in itertools.product(*[c for _, c in rest])))
        out[code] = {'silver': least(M[0]), 'gold': max(least(m) for m in M[1:4]), 'platinum': least('Platinum')} if any(a == 'Metal' for a, _ in axes) else {'only': least(None)}
        if code not in options: continue                          # a ready-made piece: its page says the least only
        plain, colours, first = [], [], {}; free_keys = {o['key'] for o in options[code]}
        for label, choices in axes:
            colour = len(choices) > 30; own = max((o for o in options[code] if o['key'] in free_keys and (len(o['choices']) > 30) == colour), key=lambda o: len(set(choices) & set(o['choices'])), default=None); hit = len(set(choices) & set(own['choices'])) if own else 0
            first[label] = 'None' if 'None' in choices else 'Diamond' if colour else choices[0]
            if not hit: continue
            free_keys.discard(own['key']); (colours if colour else plain).append((own['key'], label, choices))
        P = lambda o: USD_BWP * price({**first, **o}); grid = lambda ax: [dict(zip([a[1] for a in ax], q)) for q in itertools.product(*[a[2] for a in ax])]
        moving = [a for a in plain if a[1] != 'Metal']; table = {'axes': [[k, c] for k, _, c in plain], 'base': [round(P(o)) for o in grid(plain)]}
        for i, (k, label, choices) in enumerate(colours): 
            o0 = lambda o, c: round(P({**o, label: c}) - P(o)); probe = [c for c in choices if c in ('Pink diamond', 'Ruby', 'Emerald', 'Citrine')]      # only the choices that move a stone's price are kept
            some = [a for a in moving if any(abs(o0({a[1]: v, **({'Stones': m} if a[1] != 'Stones' and 'Moissanite' in dict(axes).get('Stones', []) else {})}, c) - o0({a[1]: a[2][0], **({'Stones': m} if a[1] != 'Stones' and 'Moissanite' in dict(axes).get('Stones', []) else {})}, c)) > 1 for v in a[2] for c in probe for m in ('Moissanite', 'Natural diamond'))]
            table.setdefault('stones', []).append({'key': k, 'choices': choices, 'axes': [a[0] for a in some], 'add': [o0(o, c) for o in grid(some) for c in choices]})
        json.dump(table, open(os.path.join(arg('--grids'), code + '.json'), 'w'), separators=(',', ':'))
    rows = ''.join(f"  {json.dumps(k)}: {json.dumps(v)},\n" for k, v in out.items())
    open(arg('--starting'), 'w').write(f"// Made by scripts/value-catalogue.py --starting: do not edit by hand. Pula, before any engraving. (The house's cut stays in that script: this file reaches the customer's browser.)\nexport const CURRENCY = 'BWP', AS_OF = '2026-12-25';\n/** The metal market the prices rest on: pula for a gram of the pure metal, at that day's close. */\nexport const MARKET = {{ day: '{MARKET_DAY}', gold: {round(GOLD_24K_G * USD_BWP)}, platinum: {round(PLATINUM_G * USD_BWP)}, silver: {round(SILVER_G * USD_BWP)} }};\nexport const FROM: Record<string, {{ silver?: number; gold?: number; platinum?: number; only?: number }}> = {{\n{rows}}};\n"); print({k: list(v.values()) for k, v in out.items()}); sys.exit()

# ---- every combination --------------------------------------------------------------------------------------
rows, grand_n, grand_v = [], 0, 0.0
for code, (name, axes, price, free) in D.items():
    labels = [a for a, _ in axes]; n = 0; total = 0.0; lo = (math.inf, None); hi = (-math.inf, None); prices = []
    for combo in itertools.product(*[c for _, c in axes]):
        o = dict(zip(labels, combo)); p = price(o)
        total += p; n += 1; prices.append(p)
        if p < lo[0]: lo = (p, o)
        if p > hi[0]: hi = (p, o)
    prices.sort()
    rows.append({'code': code, 'name': name, 'pieces': round(n * free), 'value': total * free, 'average': total / n, 'median': prices[len(prices) // 2],
                 'min': lo[0], 'max': hi[0], 'cheapest': lo[1], 'dearest': hi[1]})
    grand_n += round(n * free); grand_v += total * free

def fmt(x): return f'{x:,.0f}'
print(f"{'':4} {'design':26} {'pieces':>12} {'from':>9} {'median':>10} {'up to':>12} {'every piece, once (USD)':>26}")
for r in rows:
    print(f"{r['code']:4} {r['name'][:26]:26} {r['pieces']:>12,} {fmt(r['min']):>9} {fmt(r['median']):>10} {fmt(r['max']):>12} {fmt(r['value']):>26}")
print(f"\nall {grand_n:,} pieces: USD {fmt(grand_v)}  =  BWP {fmt(grand_v * USD_BWP)}  (average USD {fmt(grand_v / grand_n)} a piece)")
if '--json' in sys.argv:
    json.dump({'pieces': grand_n, 'usd': grand_v, 'bwp': grand_v * USD_BWP, 'designs': rows, 'usd_bwp': USD_BWP}, open(sys.argv[sys.argv.index('--json') + 1], 'w'), indent=1, default=str)
