"""What each piece in worn_jewellery.py is photographed with: its cloth, its stones as it opens in the shop, and how wide the picture is (mm)."""
def build(S, g):
    F, SC, SL, NK, PD, PN, CO = (g[k] for k in ('F', 'SC', 'SL', 'NK', 'PD', 'PN', 'CO')); knit, satin, denim, linen, cloth = (g[k] for k in ('knit', 'satin', 'denim', 'linen', 'cloth'))
    IVORY, BLACK, GREEN, WINE, NAVY, TAN, GREY = (g[k] for k in ('IVORY', 'BLACK', 'GREEN', 'WINE', 'NAVY', 'TAN', 'GREY')); D, SA, EM, RU, PS, AQ, TZ, MO = (g[k] for k in ('D', 'SA', 'EM', 'RU', 'PS', 'AQ', 'TZ', 'MO'))
    CAMEL, ROSE, SKY, BUTTER = (.42, .265, .145), (.62, .30, .30), (.36, .52, .70), (.72, .56, .26)
    # rings: a kid glove, or a scarf drawn through
    S['R1'] = F((.034, .031, .031), CAMEL); S['R2'] = F(NAVY, GREY, SA); S['R3'] = F(GREEN, BLACK); S['R4'] = F(TAN, NAVY); S['R5'] = F((.034, .031, .031), GREY); S['R6'] = F(WINE, BLACK, EM); S['R7'] = F((.60, .50, .42), CAMEL, soft=True); S['R8'] = F(GREEN, CAMEL); S['R9'] = F(WINE, GREY); S['R10'] = F((.60, .50, .42), WINE, MO, soft=True)
    S['R11'] = F((.034, .031, .031), GREEN); S['R12'] = F(NAVY, BLACK, SA); S['R13'] = F((.60, .50, .42), NAVY, PS, soft=True)
    S['K4'] = SC(lambda: satin('ribbon', ROSE)); S['K5'] = SC(lambda: satin('ribbon', NAVY)); S['K12'] = SC(lambda: satin('ribbon', IVORY), PS); S['K16'] = SC(lambda: satin('ribbon', SKY), SA)
    S['S1'] = SC(lambda: satin('scarf', WINE), w=44); S['S4'] = SC(lambda: satin('scarf', GREEN), w=44); S['S5'] = F(TAN, GREY, w=52); S['S13'] = SC(lambda: satin('scarf', NAVY), w=44); S['S16'] = F((.034, .031, .031), CAMEL, w=52)
    # bracelets and watches: over a sleeve
    black = lambda: knit('roll', (.020, .020, .024)); cream = lambda: knit('roll', (.70, .64, .53)); green = lambda: knit('roll', (.012, .070, .050)); wine = lambda: knit('roll', (.13, .010, .024)); navy = lambda: knit('roll', (.016, .026, .066)); camel = lambda: knit('roll', CAMEL); grey = lambda: knit('roll', (.16, .165, .175))
    S['B1'] = SL('flat', green, rib=.45, folds=.6, w=68); S['B2'] = SL('bangle', black, rib=.45, folds=.6, spin=60); S['B3'] = SL('bangle', wine, folds=.6); S['B4'] = SL('flat', cream, rib=.5, folds=.6); S['B5'] = SL('front', black, EM, rib=.5, folds=.6); S['B6'] = SL('front', navy, folds=.6); S['B7'] = SL('flat', cream, TZ, TZ, rib=.5, folds=.6)
    S['K2'] = SL('bangle', cream, w=62, folds=.5); S['K6'] = SL('bangle', lambda: denim('denim'), w=62, folds=.7); S['K9'] = SL('front', lambda: knit('roll', ROSE), w=62, folds=.5); S['K13'] = SL('front', navy, SA, w=62, folds=.5)
    S['S2'] = SL('bangle', camel, folds=.6); S['S6'] = SL('bangle', lambda: linen('shirt', (.70, .71, .72)), w=88, folds=.9)
    for c, m, st in (('W1', black, D), ('W2', wine, D), ('W3', green, D), ('W4', navy, SA), ('W5', cream, EM), ('W6', grey, D)): S[c] = SL('watch', m, st, w=78, rib=.45, folds=.5, lean=-66)
    S['K17'] = SL('watch', lambda: denim('denim'), w=74, folds=.7, lean=-66, strap=NAVY); S['S18'] = SL('watch', camel, w=74, rib=.45, folds=.5, lean=-66, strap=(.014, .013, .013))
    # necklaces and pendants
    S['N1'] = NK(lambda: knit('roll', (.10, .15, .22))); S['N2'] = NK(cream); S['N3'] = NK(cream, EM, EM); S['N4'] = NK(wine); S['N5'] = NK(navy, AQ, w=100); S['N6'] = NK(grey, PS); S['N7'] = NK(green)
    S['K3'] = PD(cream, w=56); S['K7'] = PD(lambda: denim('denim'), rib=0, link=1.9, w=40); S['K11'] = PD(cream, PS, link=1.9, w=44, rib=0); S['K14'] = PD(navy, link=1.9, w=42, rib=0)
    S['S7'] = PD(lambda: linen('shirt', (.72, .70, .66)), rib=0, w=62, place='placket', link=2.9); S['S9'] = PD(wine, w=52); S['S11'] = PD(camel, EM, w=62); S['S14'] = PD(lambda: linen('shirt', (.40, .52, .68)), rib=0, w=66, place='placket', link=2.9)
    # the ready-made house pieces
    S['demo-pave-solitaire'] = F(IVORY, GREY, 'own', 'own', soft=True); S['ames-iced-watch'] = SL('watch', black, 'own', 'own', w=78, rib=.45, folds=.5, lean=-66); S['ames-tennis-bracelet'] = SL('flat', wine, 'own', 'own', rib=.5, folds=.6)
    S['ames-pear-fringe-necklace'] = NK(green, 'own', 'own'); S['ames-pear-drop-earrings'] = PN(lambda: satin('silk', WINE), 3.0, 'own', 'own', w=50)
    # earrings
    S['E1'] = PN(lambda: satin('silk', GREEN), 3.0, w=52); S['E2'] = PN(lambda: satin('silk', WINE), 3.0, w=38); S['E3'] = PN(lambda: satin('silk', NAVY), 3.0, w=32); S['E5'] = PN(lambda: satin('silk', IVORY), 3.0, AQ, w=42)
    S['K1'] = PN(lambda: satin('silk', ROSE), 2.0, w=30); S['K8'] = PN(lambda: satin('silk', SKY), 2.0, w=30); S['K10'] = PN(lambda: satin('silk', BUTTER), 2.0, w=38); S['K15'] = PN(lambda: satin('silk', NAVY), 2.0, w=34)
    S['E4'] = CO(lambda: satin('silk', BLACK), (.55, .5, .42), (0, 7, .9)); S['S3'] = CO(lambda: satin('silk', GREEN), (.6, .55, .45), (4, 14, .8), w=38); S['S10'] = CO(lambda: satin('silk', WINE), (.6, .55, .45), (4, 17, .8), w=50)
