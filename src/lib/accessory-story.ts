// The accessories sold the way they are wanted (the owner, 24 Dec 2026: "audit accessories like a social media marketing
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
};
/** The piece as worn, in the metal chosen. The Watch Roll is leather, so it has one picture, in cognac. */
/** The stone (or leather) each was photographed with, where the customer may have chosen another. */
export const PHOTO_STONE: Record<string, string> = { A3: 'Sapphire', A5: 'Sapphire', S17: 'Sapphire', S15: 'Ruby', A1: 'Cognac' };
export const wornPhoto = (code: string, metal?: string) => (STORIES[code] ? `/atelier/worn/${code}-${code === 'A1' ? 'gold' : toneOf(metal)}.webp` : null);
