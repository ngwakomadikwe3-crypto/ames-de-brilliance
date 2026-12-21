// The cuts a customer can turn the Chat's floating diamond into (owner, 21 Dec 2026), each with the few lines its
// voices read. Every cut has a model on the Gemstones page (public/ames-engine/gallery-cuts/<Cut>/).
export const DIAMOND_CUTS = ['Round', 'Oval', 'Pear', 'Heart', 'Emerald', 'Princess', 'Cushion', 'Marquise', 'Radiant', 'Asscher'] as const;
export type DiamondCut = typeof DIAMOND_CUTS[number];

/** What each cut is, in plain words: the words its voices say. Facts only. */
export const CUT_STORY: Record<DiamondCut, string> = {
  Round: 'The round brilliant. Fifty-seven facets, set at angles worked out to send almost every ray of light back up through the top. It is the cut with the most sparkle, and the classic choice for a solitaire.',
  Oval: 'The oval. A round brilliant drawn out into a soft ellipse. It sparkles like a round, looks a little larger for its weight, and makes the finger beneath it look longer and slimmer.',
  Pear: 'The pear, or teardrop. Rounded at one end and pointed at the other, with brilliant facets. Worn with the point towards the fingertip it lengthens the hand, and its point is held by a claw to keep it safe.',
  Heart: 'The heart. A brilliant cut shaped as a heart, with a cleft at the top and a point below. It needs a skilled cutter to keep both halves even, and it reads best in stones of half a carat and more.',
  Emerald: 'The emerald cut. A step cut, with long flat facets in rows like the steps of a stair, and cut corners. Rather than sparkle it gives long flashes of light, like a hall of mirrors, and shows off a clean stone.',
  Princess: 'The princess. A square with sharp corners and brilliant facets, so it sparkles almost like a round in a crisper shape. Its corners are held by claws, to protect them from knocks.',
  Cushion: 'The cushion. A square or rectangle with softly rounded corners, like a pillow. Its larger facets throw broad flashes of colourful fire, with a romantic, vintage feeling.',
  Marquise: 'The marquise. A long boat shape, pointed at both ends. For its weight it has the largest face of any cut, so the stone looks generous, and each point is guarded by a claw.',
  Radiant: 'The radiant. The outline of an emerald cut, with its corners trimmed, filled with brilliant facets. It joins the clean lines of a rectangle with the sparkle of a round.',
  Asscher: 'The Asscher. A square step cut with cropped corners, first cut by the Asscher brothers in Amsterdam in 1902. Its facets draw a pattern of concentric squares, like looking down a tunnel of light.',
};

/** The four voices that read a cut, by character. Studio voices are set in Vercel (AMES_CUT_VOICES); until then the
 *  customer's own device reads, with the closest voices it has. */
export const CUT_VOICES = [
  { key: 'warm', label: 'Warm' },
  { key: 'bright', label: 'Bright' },
  { key: 'deep', label: 'Deep' },
  { key: 'calm', label: 'Calm' },
] as const;
