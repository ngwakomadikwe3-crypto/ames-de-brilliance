// Every piece sold the way it is wanted; the accessories came first (the owner, 24 Dec 2026: "audit accessories like a social media marketing
// manager to get people to want buy … personalized to the users liking"). Each piece is photographed worn, at its true
// size (scripts/blender/worn_accessories.py), and has one line that says why. Nothing here is a claim about sales,
// scarcity or other customers: only what the piece is and does.
export type Tone = 'gold' | 'rose-gold' | 'white-gold';
export const TONES: { key: Tone; label: string; metal: string }[] = [
  { key: 'gold', label: 'Yellow gold', metal: '18k yellow gold' }, { key: 'rose-gold', label: 'Rose gold', metal: '18k rose gold' }, { key: 'white-gold', label: 'White gold', metal: '18k white gold' }];
export const toneOf = (metal = ''): Tone => (/yellow/i.test(metal) ? 'gold' : /rose/i.test(metal) ? 'rose-gold' : 'white-gold');

export interface AccessoryStory {
  hook: string;
  /** the picture in words */ worn: string;
  /** where the initials show in the worn photograph, in parts of its width and height: middle and letter height */
  face?: { x: number; y: number; size: number; turn?: number; /** lettering that lies on a side seen at an angle, as a drawing matrix (a b c d); leather letters are padded, not cut */ lie?: [number, number, number, number] };
}
export const STORIES: Record<string, AccessoryStory> = {
  A5: { hook: 'Your own night sky, on any bag.', worn: 'The Night Sky Charm hanging from a leather loop on a stitched handbag' },
  A2: { hook: 'One star, and the whole outfit changes.', worn: 'The Starburst Brooch pinned to the lapel of a navy jacket' },
  S12: { hook: 'The marula blossom, worn close.', worn: 'The Marula Blossom Brooch on the lapel of a camel coat' },
  S15: { hook: 'Small shield, big presence.', worn: 'The Crest Lapel Pin on the lapel of a charcoal jacket' },
  S17: { hook: 'Shake hands, and they read your name.', worn: 'The Initial Cufflinks through a white French cuff', face: { x: 0.5, y: 0.492, size: 0.105 } },
  A3: { hook: 'One line of light on a dark tie.', worn: 'The Tie Bar across a dark green tie', face: { x: 0.728, y: 0.512, size: 0.038, turn: 3 } },
  S8: { hook: 'The flash when your sleeve moves.', worn: 'The Cufflinks through a pale blue French cuff' },
  A4: { hook: 'A crown for your headwrap.', worn: 'The Hair Pin riding on the fold of a burgundy headwrap' },
  A1: { hook: 'Where the good watches sleep.', worn: 'The Watch Roll in cognac leather on a walnut dresser', face: { x: 0.306, y: 0.545, size: 0.13, lie: [0.53, 0.44, 0.05, 1] } },
  // the ready-made house pieces
  'demo-pave-solitaire': { hook: 'Ice blue, from every side.', worn: 'The Pavé solitaire worn over an ivory satin glove' },
  'ames-iced-watch': { hook: 'Pink, yellow and white, all at once.', worn: 'The AMES iced watch over a black knit sleeve' },
  'ames-pear-drop-earrings': { hook: 'The big night pair.', worn: 'The Pear drop earrings on burgundy silk' },
  'ames-pear-fringe-necklace': { hook: 'A fringe of little pears.', worn: 'The Pear-drop fringe necklace on a green roll-neck' },
  'ames-tennis-bracelet': { hook: 'The classic, and it stays one.', worn: 'The Diamond tennis bracelet over a burgundy knit sleeve' },
  // every other piece in the Boutique, Kids and Seniors (scripts/blender/worn_jewellery.py), 24 Dec 2026
  A6: { hook: 'Your letters, over five stones.', worn: 'The Monogram Cufflinks through an ivory French cuff', face: { x: 0.5, y: 0.485, size: 0.085 } },
  R1: { hook: 'One stone. Everything said.', worn: 'The Solitaire worn over a black kid glove' },
  R2: { hook: 'A blue you will not forget, ringed in light.', worn: 'The Halo worn over a navy kid glove' },
  R3: { hook: 'Light all the way round.', worn: 'The Pavé Band worn over a green kid glove' },
  R4: { hook: 'The one you never take off.', worn: 'The Wedding Band worn over a tan kid glove' },
  R5: { hook: 'Your mark, on your hand.', worn: 'The Signet worn over a black kid glove' },
  R6: { hook: 'Green fire in a smooth gold rim.', worn: 'The Bezel worn over a burgundy kid glove' },
  R7: { hook: 'Yesterday, today, tomorrow.', worn: 'The Trilogy worn over an ivory satin glove' },
  R8: { hook: 'You and me, side by side.', worn: 'The Toi et Moi worn over a green kid glove' },
  R9: { hook: 'A secret only the wearer sees.', worn: 'The Hidden Halo worn over a burgundy kid glove' },
  R10: { hook: 'Two bands, one stone, one promise.', worn: 'The Split Band worn over an ivory satin glove' },
  R11: { hook: 'A skyline of light across the finger.', worn: 'The Horizon worn over a black kid glove' },
  R12: { hook: 'Wear the night sky.', worn: 'The Night Sky worn over a navy kid glove' },
  R13: { hook: 'No two stones alike, like you.', worn: 'The Cluster worn over an ivory satin glove' },
  N1: { hook: 'A river of light, and one drop.', worn: 'The Rivière Drop on a slate blue roll-neck' },
  N2: { hook: 'The one you wear every day.', worn: 'The Solitaire Pendant on a cream roll-neck' },
  N3: { hook: 'Green, from edge to edge.', worn: 'The Horizon Necklace on a cream roll-neck' },
  N4: { hook: 'Gold and light, stone after stone.', worn: 'The Golden Rivière on a burgundy roll-neck' },
  N5: { hook: 'One long line, ending in blue.', worn: 'The Lariat on a navy roll-neck' },
  N6: { hook: 'Seven stones, gathered close.', worn: 'The Cluster Pendant on a grey roll-neck' },
  N7: { hook: 'Wear it alone, or layer it.', worn: 'The Stations on a green roll-neck' },
  E1: { hook: 'They move when you do.', worn: 'The Cascade Drop on green silk' },
  E2: { hook: 'Two looks in one pair.', worn: 'The Convertible Stud on burgundy silk' },
  E3: { hook: 'The pair that goes with everything.', worn: 'The Solitaire Stud on navy silk' },
  E4: { hook: 'Hoops, but make them glow.', worn: 'The Graduated Hoops hung on a silk cord' },
  E5: { hook: 'A long drop of sea blue.', worn: 'The Long Drop on ivory silk' },
  B1: { hook: 'A line of light for your wrist.', worn: 'The Tennis Line over a green knit sleeve' },
  B2: { hook: 'Sparkle where people look.', worn: 'The Pavé Bangle over a black knit sleeve' },
  B3: { hook: 'Wide gold, with a river through it.', worn: 'The River Cuff over a burgundy knit sleeve' },
  B4: { hook: 'Every stone in its own gold collar.', worn: 'The Collar Line over a cream knit sleeve' },
  B5: { hook: 'Two stones that meet on your wrist.', worn: 'The Toi et Moi Bangle over a black knit sleeve' },
  B6: { hook: 'Step cuts and gold, edge to edge.', worn: 'The Horizon Bangle over a navy knit sleeve' },
  B7: { hook: 'Violet blue, stone by stone.', worn: 'The Oval Stations over a cream knit sleeve' },
  W1: { hook: 'A big face, ringed in light.', worn: 'The Classic Pavé over a black knit sleeve' },
  W2: { hook: 'Square, braided and bright.', worn: 'The Square Boutique over a burgundy knit sleeve' },
  W3: { hook: 'Soft lines, serious shine.', worn: 'The Oval over a green knit sleeve' },
  W4: { hook: 'A frame of sapphire blue.', worn: 'The Emerald Cushion over a navy knit sleeve' },
  W5: { hook: 'The twenties, on your wrist.', worn: 'The Deco over a cream knit sleeve' },
  W6: { hook: 'Set like fresh snow.', worn: 'The Snow over a grey knit sleeve' },
  K1: { hook: 'A first sparkle, light as air.', worn: 'The Little Star Studs on rose silk' },
  K2: { hook: 'The bangle that starts it all.', worn: 'The First Bangle over a cream knit sleeve' },
  K3: { hook: 'A little heart to keep.', worn: 'The Little Heart on a cream jumper' },
  K4: { hook: 'It opens as they grow.', worn: 'The Growing Ring on a rose satin ribbon' },
  K5: { hook: "A first signet, just their size.", worn: 'The First Signet on a navy satin ribbon' },
  K6: { hook: 'Made for climbing trees.', worn: 'The Explorer Bangle over a denim sleeve' },
  K7: { hook: 'A shield for the brave.', worn: 'The Little Shield on a denim jacket' },
  K8: { hook: 'Small, round and ready.', worn: 'The Little Dome Studs on sky blue silk' },
  K9: { hook: 'A daisy that never wilts.', worn: 'The Daisy Bangle over a rose knit sleeve' },
  K10: { hook: 'Flowers for little ears.', worn: 'The Daisy Studs on butter yellow silk' },
  K11: { hook: 'Wings with pink in them.', worn: 'The Butterfly on a cream jumper' },
  K12: { hook: 'Pick a flower, wear it always.', worn: 'The Flower Ring on an ivory satin ribbon' },
  K13: { hook: 'For the star of the team.', worn: 'The Star Bangle over a navy knit sleeve' },
  K14: { hook: 'Fast as lightning.', worn: 'The Lightning Bolt on a navy jumper' },
  K15: { hook: 'Two stars to wear.', worn: 'The Star Studs on navy silk' },
  K16: { hook: 'Six sides and a drop of blue.', worn: 'The Hexagon Ring on a sky blue satin ribbon' },
  K17: { hook: 'Now they can tell the time.', worn: 'The First Watch on a navy strap over denim' },
  S1: { hook: 'So light, you forget it is there.', worn: 'The Comfort Band on a burgundy silk scarf' },
  S2: { hook: 'Slips on. No clasp to fight.', worn: 'The Easy Cuff over a camel knit sleeve' },
  S3: { hook: 'Closes with one click.', worn: 'The Lever-back Drop hung on a silk cord' },
  S4: { hook: 'One stone for each of them.', worn: 'The Family Ring on a green silk scarf' },
  S5: { hook: 'Made to be handed down.', worn: "The Gentleman's Signet worn over a tan kid glove" },
  S6: { hook: 'Quiet weight, good gold.', worn: "The Gentleman's Cuff over a linen shirt sleeve" },
  S7: { hook: 'Room for the words that matter.', worn: 'The Medallion on a linen shirt' },
  S9: { hook: 'Your people, close to the heart.', worn: 'The Family Pendant on a burgundy knit' },
  S10: { hook: 'The marula, in full bloom.', worn: 'The Marula Drops hung on a silk cord' },
  S11: { hook: 'Every branch is someone you love.', worn: 'The Family Tree on a camel knit' },
  S13: { hook: 'Seven stones, a life well lived.', worn: 'The Jubilee Ring on a navy silk scarf' },
  S14: { hook: 'Faith, worn close.', worn: 'The Cross on a blue linen shirt' },
  S16: { hook: 'One stone for each great day.', worn: 'The Milestone Band worn over a black kid glove' },
  S18: { hook: 'Read the time at a glance.', worn: 'The Easy-Read Watch on a black strap over a camel sleeve' },
};
/** The piece as worn, in the metal chosen. The Watch Roll is leather, so it has one picture, in cognac. */
/** The stone (or leather) each was photographed with, where the customer may have chosen another. */
export const PHOTO_STONE: Record<string, string> = { A3: 'Sapphire', A5: 'Sapphire', S17: 'Sapphire', S15: 'Ruby', A1: 'Cognac', A6: 'Emerald',
  R2: 'Sapphire', R6: 'Emerald', R10: 'Morganite', R12: 'Sapphire', R13: 'Pink sapphire', B5: 'Emerald', B7: 'Tanzanite', W4: 'Sapphire', W5: 'Emerald', N3: 'Emerald', N5: 'Aquamarine', N6: 'Pink sapphire', E5: 'Aquamarine',
  K11: 'Pink sapphire', K12: 'Pink sapphire', K13: 'Sapphire', K16: 'Sapphire', S11: 'Emerald' };
/** Each gemstone, in the tweezers. */
export const gemPhoto = (id: string) => `/atelier/worn/${id}.webp`;
export const wornPhoto = (code: string, metal?: string) => (STORIES[code] ? `/atelier/worn/${code}-${code === 'A1' ? 'gold' : toneOf(metal)}.webp` : null);
