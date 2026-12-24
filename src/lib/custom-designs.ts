// The default custom-order designs. One record per design code (W1 W2 B1 B2 N1 N2 E1 E2, and the order templates R1-R10 E3, the watch roll A1, and the new designs R11 R12 R13 N3 B3 E4 E5 and W3-W6 B4-B7 N4-N7 A2-A5): the catalogue,
// the custom-order flow, the try-on and the future 3D models all refer to these codes.
//
// images: { front, back } are the official renders (public/atelier/designs/<CODE>/, built by
// scripts/build-design-images.mjs). They are each design's visual identity until its GLB exists, and the
// permanent fallback after: if the GLB is missing, fails, or the device cannot run the viewer, these show.
// A render that has not been delivered yet is null and the page says so; it is never cropped or faked.
import { RING_STONES } from './design-live';
import { STONE_NAMES } from './house-stones';
import manifest from './custom-design-images.json' with { type: 'json' };

export type DesignCode = 'W1' | 'W2' | 'B1' | 'B2' | 'N1' | 'N2' | 'E1' | 'E2' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'R6' | 'R7' | 'R8' | 'R9' | 'R10' | 'E3' | 'A1' | 'R11' | 'R12' | 'R13' | 'N3' | 'B3' | 'E4' | 'E5' | 'W3' | 'W4' | 'W5' | 'W6' | 'B4' | 'B5' | 'B6' | 'B7' | 'N4' | 'N5' | 'N6' | 'N7' | 'A2' | 'A3' | 'A4' | 'A5'
  | 'K1' | 'K2' | 'K3' | 'K4' | 'K5' | 'K6' | 'K7' | 'K8' | 'K9' | 'K10' | 'K11' | 'K12' | 'K13' | 'K14' | 'K15' | 'K16' | 'K17' | 'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6' | 'S7' | 'S8' | 'S9' | 'S10' | 'S11' | 'S12' | 'S13' | 'S14' | 'S15' | 'S16' | 'S17' | 'S18' | 'A6';
export type DesignImage = { src: string; base: string; width: number; height: number; widths: number[] };
/** when: the option is offered only while another choice has that value (a leather colour, once leather is chosen). */
export type DesignOption = { key: string; label: string; choices: string[]; when?: { key: string; value: string } };
export type WearState = 'stud' | 'full';

export type Wearer = 'girls' | 'boys' | 'women' | 'men';

export interface CustomDesign {
  /** A design code, or a Boutique piece's asset id when it joins a creation (src/lib/creation.ts). */
  code: DesignCode | (string & {});
  name: string;
  /** Boutique category key the design appears under. */
  category: 'watch' | 'bracelet' | 'necklace' | 'earrings' | 'ring' | 'accessory' | 'cufflinks';
  /** A Boutique piece's own picture (its tile), shown wherever the design's thumbnail is. */
  poster?: string;
  summary: string;
  images: { front: DesignImage | null; back: DesignImage | null };
  alt: { front: string; back: string };
  /** The design's own 3D model, when built. Until then the renders are the design. */
  glb: string | null;
  options: DesignOption[];
  /** A new design: shown first in its category, and marked New. */
  fresh?: boolean;
  /** Made for a particular wearer (Dec 2026): these appear under their own Boutique tab, Kids or Seniors. */
  audience?: 'kids' | 'seniors';
  /** Within Kids and Seniors, who it is for (Dec 2026: girls and boys, women and men, every kind of jewellery for each). */
  wearer?: Wearer;
  /** Can be engraved even though its category usually is not (a child's bangle, a cuff). */
  engravable?: boolean;
  /** Shown in use (an accessory with what it holds): the model's group of that name, which the customer can take out
   *  and put back (the Watch Roll's watches, Dec 2026). The piece opens by itself so they are seen. */
  staged?: { name: string; label: string };
  /** Two-in-one earrings: a stud plus a detachable element that locks on. */
  convertible?: {
    detachable: 'drop' | 'jacket';
    stateLabels: Record<WearState, string>;
    mechanism: string;
    /** GLB contract: the stud and the detachable element are separate nodes, never one fused mesh. */
    parts: { stud: string; detachable: string };
    /** The stud worn alone, front view (generated separately). Null until delivered. */
    studFront: DesignImage | null;
    studAlt: string;
  };
}

const img = (code: DesignCode, view: string) => ((manifest as Record<string, Record<string, DesignImage | null>>)[code]?.[view] ?? null);
/** A watch's numerals, its own first (src/lib/design-live.ts, DESIGNED_FACE). */
const NUMERALS = (...order: string[]) => ({ key: 'numerals', label: 'Numerals', choices: order });
const ROMAN_FIRST = NUMERALS('Roman numerals', 'Numbers', 'Markers', 'Digital'), NUMBERS_FIRST = NUMERALS('Numbers', 'Roman numerals', 'Markers', 'Digital'), MARKERS_FIRST = NUMERALS('Markers', 'Roman numerals', 'Numbers', 'Digital');
export const METAL: DesignOption = { key: 'metal', label: 'Metal', choices: ['925 silver, rhodium plated', '18k white gold', '18k yellow gold', '18k rose gold', 'Platinum'] };
/** A watch's leather strap colour, offered once Leather strap is chosen (the iced watch's colours, WatchStrap). */
const LEATHER_COLOUR: DesignOption = { key: 'leather', label: 'Leather colour', choices: ['Cognac', 'Black', 'Espresso', 'Burgundy', 'Navy', 'Forest green'], when: { key: 'strap', value: 'Leather strap' } };
const STONES: DesignOption = { key: 'stones', label: 'Stones', choices: ['Moissanite', 'Natural diamond'] };
const WRIST: DesignOption = { key: 'wrist', label: 'Wrist size', choices: ['Not sure yet', '15 cm', '16 cm', '17 cm', '18 cm', '19 cm', '20 cm', '21 cm'] };
// Accents: any house stone (Dec 2026, so a set can be all one stone); 'None' keeps the diamonds as designed.
const ACCENT: DesignOption = { key: 'accent', label: 'Accent stones', choices: ['None', ...STONE_NAMES.filter(n => n !== 'Diamond')] };
/** The order templates' centre stone, shown live on the piece (the centre stone's node is named "... accent"). */
const CENTRE_STONE: DesignOption = { key: 'accent', label: 'Centre stone', choices: RING_STONES };
/** The colour of the stones around the centre (halo, pavé, shoulders, a band's row), shown live on the piece. */
const SIDE_STONES: DesignOption = { key: 'side', label: 'Side stone colour', choices: RING_STONES };
const STONE_COLOUR: DesignOption = { ...SIDE_STONES, label: 'Stone colour' };
const RING_SIZE: DesignOption = { key: 'size', label: 'Ring size (UK/SA)', choices: ['Not sure yet', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', 'Z+1', 'Z+2', 'Z+3'] };   // Z+1 to Z+3: the larger sizes men often wear
const CENTRE_CUT: DesignOption = { key: 'cut', label: 'Centre cut', choices: ['Round', 'Oval', 'Cushion', 'Princess', 'Emerald', 'Pear', 'Marquise'] };
/** The seven order-template pieces (scripts/blender/order): built on Blender + JewelCraft to casting rules and
 *  exported for the app by order_to_app.py. No studio renders yet: the 3D piece and its tile are the design. */
/** The children's and older wearers' designs (built from scratch): the 3D piece and its tile are the design. */
const kids = (code: DesignCode, file: string) => ({ images: { front: null, back: null }, glb: `/atelier/designs/${code}/${code}-${file}.glb` });
const tmpl = (code: DesignCode, file: string) => ({ images: { front: img(code, 'front'), back: img(code, 'back') }, glb: `/atelier/designs/${code}/${code}-${file}.glb` });

const DESIGNS: CustomDesign[] = [
  {
    code: 'W1', name: 'The Classic Pavé', category: 'watch',
    summary: 'Round iced watch: graduated brilliants around the bezel, a white lacquer dial with black Roman numerals under polished hands, a date window at 3 o’clock, and a bracelet of polished centre links that flows from the case.',
    images: { front: img('W1', 'front'), back: img('W1', 'back') },
    alt: { front: 'The Classic Pavé watch — front view, diamond bezel and Roman numeral dial on emerald silk', back: 'The Classic Pavé watch — back view, case back and bracelet links on emerald silk' },
    glb: "/atelier/designs/W1/W1-classic-pave-watch.glb",
    options: [METAL, ROMAN_FIRST, { key: 'case', label: 'Case', choices: ['40 mm', '42 mm', '44 mm'] }, { key: 'dial', label: 'Dial', choices: ['White lacquer', 'Pavé'] },
      { key: 'strap', label: 'Strap', choices: ['Iced bracelet', 'Leather strap'] }, LEATHER_COLOUR, WRIST, STONES, ACCENT],
  },
  {
    code: 'W2', name: 'The Square Boutique', category: 'watch',
    summary: 'Square iced watch: a braided pavé frame around a white lacquer dial with black Roman numerals, stones down the case sides and around the crown.',
    images: { front: img('W2', 'front'), back: img('W2', 'back') },
    alt: { front: 'The Square Boutique watch — front view, braided pavé frame and Roman numeral dial on emerald silk', back: 'The Square Boutique watch — back view, case back and pavé case sides on emerald silk' },
    glb: "/atelier/designs/W2/W2-square-boutique-watch.glb",
    options: [METAL, ROMAN_FIRST, { key: 'case', label: 'Case', choices: ['34 mm', '38 mm'] }, { key: 'frame', label: 'Frame', choices: ['Braided pavé', 'Plain pavé'] },
      { key: 'strap', label: 'Strap', choices: ['Iced bracelet', 'Leather strap'] }, LEATHER_COLOUR, WRIST, STONES, ACCENT],
  },
  {
    code: 'B1', name: 'The Tennis Line', category: 'bracelet',
    summary: 'A single line of matched brilliants, each in its own setting, closing with a hidden box clasp and safety latch.',
    images: { front: img('B1', 'front'), back: img('B1', 'back') },
    alt: { front: 'The Tennis Line bracelet — front view, a single line of brilliants on emerald silk', back: 'The Tennis Line bracelet — back view, settings and box clasp on emerald silk' },
    glb: "/atelier/designs/B1/B1-tennis-line.glb",
    options: [METAL, { key: 'length', label: 'Length', choices: ['16 cm', '17 cm', '18 cm', '19 cm', '20 cm'] }, { key: 'stoneSize', label: 'Stone size', choices: ['2 mm', '3 mm', '4 mm'] }, STONES, ACCENT],
  },
  {
    code: 'B2', name: 'The Pavé Bangle', category: 'bracelet',
    summary: 'A solid bangle paved with stones, opening on a concealed hinge.',
    images: { front: img('B2', 'front'), back: img('B2', 'back') },
    alt: { front: 'The Pavé Bangle — front view, pavé surface on emerald silk', back: 'The Pavé Bangle — back view, hinge and inner band on emerald silk' },
    glb: "/atelier/designs/B2/B2-pave-bangle.glb",
    options: [METAL, { key: 'size', label: 'Inner size', choices: ['Small (56 mm)', 'Medium (60 mm)', 'Large (64 mm)'] }, { key: 'coverage', label: 'Pavé', choices: ['Top half', 'All the way round'] }, STONES, ACCENT],
  },
  {
    code: 'N1', name: 'The Rivière Drop', category: 'necklace',
    summary: 'A rivière of graduated stones finishing in a single pear drop at the centre.',
    images: { front: img('N1', 'front'), back: img('N1', 'back') },
    alt: { front: 'The Rivière Drop necklace — front view, graduated stones and pear drop on emerald silk', back: 'The Rivière Drop necklace — back view, settings and clasp on emerald silk' },
    glb: "/atelier/designs/N1/N1-riviere-drop.glb",
    options: [METAL, { key: 'length', label: 'Length', choices: ['40 cm', '42 cm', '45 cm', '50 cm'] }, { key: 'drop', label: 'Centre drop', choices: ['Pear, about 1.5 ct', 'Pear, about 2 ct', 'Pear, about 3 ct'] }, STONES, ACCENT],
  },
  {
    code: 'N2', name: 'The Solitaire Pendant', category: 'necklace',
    summary: 'One centre stone on a fine chain: the cut, the size and the setting are yours to choose.',
    images: { front: img('N2', 'front'), back: img('N2', 'back') },
    alt: { front: 'The Solitaire Pendant necklace — front view, single stone on a fine chain on emerald silk', back: 'The Solitaire Pendant necklace — back view, setting gallery and bail on emerald silk' },
    glb: "/atelier/designs/N2/N2-solitaire-pendant.glb",
    options: [METAL, { key: 'chain', label: 'Chain length', choices: ['40 cm', '42 cm', '45 cm', '50 cm', '55 cm'] }, { key: 'cut', label: 'Centre cut', choices: ['Round', 'Oval', 'Pear', 'Cushion'] },
      { key: 'centre', label: 'Centre size', choices: ['0.5 ct', '0.75 ct', '1 ct', '1.5 ct', '2 ct', '3 ct'] }, { key: 'setting', label: 'Setting', choices: ['Four prongs', 'Six prongs', 'Halo'] }, STONES, CENTRE_STONE],
  },
  {
    code: 'E1', name: 'The Cascade Drop', category: 'earrings',
    summary: 'A pear stud with a detachable three-stone drop: the stud alone by day, the full cascade by evening.',
    images: { front: img('E1', 'front'), back: img('E1', 'back') },
    alt: { front: 'The Cascade Drop earrings — front view, pear stud with round and pear drop on emerald silk', back: 'The Cascade Drop earrings — back view, the loop-and-notch lock behind the stud gallery on emerald silk' },
    glb: "/atelier/designs/E1/E1-cascade-drop.glb",
    options: [METAL, { key: 'drop', label: 'Drop', choices: ['Full cascade (as shown)', 'Shorter, two stones'] }, { key: 'size', label: 'Stone size', choices: ['Classic (as shown)', 'Petite', 'Statement'] }, { key: 'back', label: 'Earring back', choices: ['Push back', 'Screw back'] }, STONES, ACCENT],
    convertible: {
      detachable: 'drop', stateLabels: { stud: 'Stud', full: 'Full drop' },
      mechanism: 'The drop hooks onto the stud with a hidden loop-and-notch lock behind the stud’s gallery: invisible from the front, secure in wear.',
      parts: { stud: 'E1_stud', detachable: 'E1_drop' },
      studFront: img('E1', 'stud-front'), studAlt: 'The Cascade Drop earrings worn as studs — front view, pear studs on emerald silk',
    },
  },
  {
    code: 'E2', name: 'The Convertible Stud', category: 'earrings',
    summary: 'A solitaire stud with a detachable halo jacket: the solitaire alone, or framed in a ring of stones.',
    images: { front: img('E2', 'front'), back: img('E2', 'back') },
    alt: { front: 'The Convertible Stud earrings — front view, round solitaires in pavé halos on emerald silk', back: 'The Convertible Stud earrings — back view, the halo jacket separated from the solitaire stud on emerald silk' },
    glb: "/atelier/designs/E2/E2-convertible-stud.glb",
    options: [METAL, { key: 'centre', label: 'Centre size', choices: ['0.5 ct each', '0.75 ct each', '1 ct each', '1.5 ct each', '2 ct each'] }, { key: 'back', label: 'Earring back', choices: ['Push back', 'Screw back'] }, STONES, ACCENT],
    convertible: {
      detachable: 'jacket', stateLabels: { stud: 'Stud', full: 'With halo' },
      mechanism: 'The halo jacket slides onto the stud’s post behind the solitaire and is held by the earring back.',
      parts: { stud: 'E2_stud', detachable: 'E2_jacket' },
      studFront: img('E2', 'stud-front'), studAlt: 'The Convertible Stud earrings worn as solitaire studs — front view on emerald silk',
    },
  },
  {
    code: 'R1', name: 'The Solitaire', category: 'ring', ...tmpl('R1', 'solitaire-ring'),
    summary: 'One centre stone raised in four claws on a smooth oval gallery, over a slim comfort-fit band.',
    alt: { front: 'The Solitaire ring — a round centre stone in four claws on a slim band', back: 'The Solitaire ring — the gallery and inner band' },
    options: [METAL, RING_SIZE, { key: 'cut', label: 'Centre cut', choices: ['Round', 'Oval', 'Cushion', 'Princess', 'Emerald'] }, { key: 'centre', label: 'Centre size', choices: ['0.5 ct', '0.75 ct', '1 ct', '1.5 ct', '2 ct', '3 ct'] }, { key: 'prongs', label: 'Claws', choices: ['Four', 'Six'] }, { key: 'count', label: 'Number of stones', choices: ['One stone', 'With pavé shoulders'] }, STONES, CENTRE_STONE, SIDE_STONES],
  },
  {
    code: 'R2', name: 'The Halo', category: 'ring', ...tmpl('R2', 'halo-ring'),
    summary: 'A centre stone framed by a ring of pavé stones, each held in its own beads, on a slim band.',
    alt: { front: 'The Halo ring — a centre stone framed in pavé', back: 'The Halo ring — the halo gallery and inner band' },
    options: [METAL, RING_SIZE, { key: 'cut', label: 'Centre cut', choices: ['Round', 'Cushion', 'Princess'] }, { key: 'centre', label: 'Centre size', choices: ['0.5 ct', '0.75 ct', '1 ct', '1.5 ct', '2 ct'] }, { key: 'count', label: 'Number of stones', choices: ['Halo only', 'Halo and pavé shoulders'] }, STONES, CENTRE_STONE, SIDE_STONES],
  },
  {
    code: 'R3', name: 'The Pavé Band', category: 'ring', ...tmpl('R3', 'pave-band'),
    summary: 'A rounded band with a line of pavé stones across the top, set in beads flush with the metal.',
    alt: { front: 'The Pavé Band — a line of pavé stones across a rounded band', back: 'The Pavé Band — the plain inside of the band' },
    options: [METAL, RING_SIZE, { key: 'pave', label: 'Number of stones', choices: ['15, across the top', '23, half way round', '43, all the way round'] }, { key: 'width', label: 'Width', choices: ['3 mm', '2.5 mm', '4 mm'] }, STONES, STONE_COLOUR],
  },
  {
    code: 'R4', name: 'The Wedding Band', category: 'ring', ...tmpl('R4', 'wedding-band'),
    summary: 'A classic polished band with a domed outside and a comfort-fit inside, plain or with a row of diamonds.',
    alt: { front: 'The Wedding Band — a polished domed band', back: 'The Wedding Band — the comfort-fit inside' },
    options: [METAL, RING_SIZE, { key: 'width', label: 'Width', choices: ['4 mm', '3 mm', '5 mm', '6 mm'] }, { key: 'count', label: 'Number of stones', choices: ['None', 'Five', 'Nine'] }, STONES, STONE_COLOUR],
  },
  {
    code: 'R5', name: 'The Signet', category: 'ring', ...tmpl('R5', 'signet-ring'),
    summary: 'A diamond signet: a centre stone set into a polished face that flares into tapered shoulders, with a halo of pavé round it if you choose.',
    alt: { front: 'The Signet ring — a centre diamond in a pavé halo on a polished oval face', back: 'The Signet ring — the shoulders and band' },
    options: [METAL, RING_SIZE, { key: 'face', label: 'Face', choices: ['Oval', 'Round', 'Cushion'] }, { key: 'count', label: 'Number of stones', choices: ['Centre and halo', 'Centre stone only'] }, { key: 'crest', label: 'Crest on the face', choices: ['None', 'A crest (to agree with the house)'] }, STONES, CENTRE_STONE, SIDE_STONES],
  },
  {
    code: 'R6', name: 'The Bezel', category: 'ring', ...tmpl('R6', 'bezel-ring'),
    summary: 'A round centre stone held all round in a polished wall of metal that reaches below the stone, rising from cathedral shoulders.',
    alt: { front: 'The Bezel ring — a round centre stone in a polished bezel on cathedral shoulders', back: 'The Bezel ring — the open cup beneath the stone and the inner band' },
    options: [METAL, RING_SIZE, { key: 'centre', label: 'Centre size', choices: ['0.5 ct', '0.75 ct', '1 ct', '1.5 ct', '2 ct'] }, { key: 'count', label: 'Number of stones', choices: ['One stone', 'With pavé shoulders'] }, STONES, CENTRE_STONE, SIDE_STONES],
  },
  {
    code: 'R7', name: 'The Trilogy', category: 'ring', ...tmpl('R7', 'trilogy-ring'),
    summary: 'Three stones across the band, past, present and future: a centre stone with a smaller stone each side, each in its own four claws.',
    alt: { front: 'The Trilogy ring — a centre stone between two smaller stones, each in four claws', back: 'The Trilogy ring — the three galleries and inner band' },
    options: [METAL, RING_SIZE, { key: 'cut', label: 'Centre cut', choices: ['Round', 'Oval', 'Cushion'] }, { key: 'centre', label: 'Centre size', choices: ['0.5 ct', '0.75 ct', '1 ct', '1.5 ct'] }, { key: 'count', label: 'Number of stones', choices: ['Three stones', 'With pavé shoulders'] }, STONES, CENTRE_STONE, SIDE_STONES],
  },
  {
    code: 'R8', name: 'The Toi et Moi', category: 'ring', ...tmpl('R8', 'toi-et-moi-ring'),
    summary: 'You and me: two stones side by side across the band, each held in its own claws.',
    alt: { front: 'The Toi et Moi ring — two stones side by side in claws', back: 'The Toi et Moi ring — the two galleries and inner band' },
    options: [METAL, RING_SIZE, { key: 'pair', label: 'The two stones', choices: ['Round and round', 'Oval and oval', 'Round and oval'] }, { key: 'count', label: 'Number of stones', choices: ['Two stones', 'With pavé shoulders'] }, STONES, CENTRE_STONE, SIDE_STONES],
  },
  {
    code: 'R9', name: 'The Hidden Halo', category: 'ring', ...tmpl('R9', 'hidden-halo-ring'),
    summary: 'A solitaire from above; from the side, a ring of small stones tucked under the centre stone, between its claws.',
    alt: { front: 'The Hidden Halo ring — a round centre stone in four claws', back: 'The Hidden Halo ring — the ring of small stones under the centre stone' },
    options: [METAL, RING_SIZE, { key: 'centre', label: 'Centre size', choices: ['0.5 ct', '0.75 ct', '1 ct', '1.5 ct', '2 ct'] }, { key: 'count', label: 'Number of stones', choices: ['Hidden halo', 'With pavé shoulders'] }, STONES, CENTRE_STONE, SIDE_STONES],
  },
  {
    code: 'R10', name: 'The Split Band', category: 'ring', ...tmpl('R10', 'split-band-ring'),
    summary: 'The band parts into two arms as it rises, and the centre stone sits in four claws between them.',
    alt: { front: 'The Split Band ring — a centre stone held where the band divides in two', back: 'The Split Band ring — the two arms and the inner band' },
    options: [METAL, RING_SIZE, { key: 'cut', label: 'Centre cut', choices: ['Round', 'Cushion'] }, { key: 'centre', label: 'Centre size', choices: ['0.5 ct', '0.75 ct', '1 ct', '1.5 ct', '2 ct'] }, STONES, CENTRE_STONE],
  },
  {
    code: 'A1', name: 'The Watch Roll', category: 'accessory', engravable: true, ...tmpl('A1', 'watch-roll-cognac-1'),
    staged: { name: 'Staged watches', label: 'watches' },
    summary: 'A cylindrical leather travel roll for your watches: smooth genuine leather with the house’s padded AMES, a snap tab, a suede lining and a soft pillow for each watch, shown carrying our watches. Take them out from the ••• menu; tap the lid to close it.',
    alt: { front: 'The Watch Roll — a smooth leather watch roll with a snap tab', back: 'The Watch Roll — open, the suede pillows for the watches' },
    options: [{ key: 'colour', label: 'Leather', choices: ['Cognac', 'Black', 'Burgundy', 'Navy', 'Emerald', 'Cream'] }, { key: 'watches', label: 'Watches it holds', choices: ['One watch', 'Two watches', 'Three watches', 'Four watches'] }],
  },

  {
    code: 'E3', name: 'The Solitaire Stud', category: 'earrings', ...tmpl('E3', 'solitaire-stud'),
    summary: 'A pair of solitaire studs, each stone in four round claws on a solder pad, with a post and butterfly back.',
    alt: { front: 'The Solitaire Stud — a stone in four claws', back: 'The Solitaire Stud — the pad and post' },
    options: [METAL, { key: 'centre', label: 'Stone size', choices: ['0.25 ct each', '0.5 ct each', '0.75 ct each', '1 ct each'] }, { key: 'back', label: 'Earring back', choices: ['Push back', 'Screw back'] }, STONES, CENTRE_STONE],
  },
  // --- For children (Dec 2026): built from scratch (scripts/blender/order/young_and_golden_to_app.py). Nothing to
  // snag or scratch: bezels, not claws; rounded ends; small, light stones; pieces that grow with the child.
  {
    code: 'K1', name: 'The Little Star Studs', category: 'earrings', audience: 'kids', wearer: 'girls', ...kids('K1', 'little-star-studs'),
    summary: 'A pair of small studs for children: each stone held all round in a smooth bezel, nothing to catch on a jumper or a curl, on screw backs that stay put.',
    alt: { front: 'The Little Star Studs: a small stone in a smooth bezel', back: 'The Little Star Studs: the pad and screw-back post' },
    options: [METAL, { key: 'centre', label: 'Stone size', choices: ['3 mm', '2.5 mm', '3.5 mm'] }, { key: 'back', label: 'Earring back', choices: ['Screw back (recommended for children)', 'Push back with a safety stopper'] }, STONES, { ...CENTRE_STONE, label: 'Stone' }],
  },
  {
    code: 'K2', name: 'The First Bangle', category: 'bracelet', audience: 'kids', wearer: 'girls', engravable: true, ...kids('K2', 'first-bangle'),
    summary: 'An open bangle for a baby or child: it eases over a small hand and closes a little to fit, with soft ball ends and one stone in a bezel. Engrave a name inside.',
    alt: { front: 'The First Bangle: an open bangle with ball ends and a small bezel stone', back: 'The First Bangle: the inside, for a name' },
    options: [METAL, { key: 'size', label: 'Size', choices: ['Toddler (44 mm inside)', 'Baby (38 mm inside)', 'Child (50 mm inside)', 'Older child (55 mm inside)'] }, { ...CENTRE_STONE, label: 'Stone' }],
  },
  {
    code: 'K3', name: 'The Little Heart', category: 'necklace', audience: 'kids', wearer: 'girls', engravable: true, ...kids('K3', 'little-heart'),
    summary: 'A small heart-shaped stone in a closed-back bezel (no claws, and the back protects the stone), on a fine chain with a secure clasp.',
    alt: { front: 'The Little Heart: a heart stone in a bezel on a fine chain', back: 'The Little Heart: the closed back' },
    options: [METAL, { key: 'length', label: 'Chain length', choices: ['35 cm', '40 cm', '45 cm'] }, { ...CENTRE_STONE, label: 'Heart stone' }],
  },
  {
    code: 'K4', name: 'The Growing Ring', category: 'ring', audience: 'kids', wearer: 'girls', ...kids('K4', 'growing-ring'),
    summary: 'An open ring for a small finger: the band goes round once and its ends pass each other, each with a small stone in a bezel. It eases open about a size as the finger grows.',
    alt: { front: 'The Growing Ring: an open bypass ring with a bezel stone on each end', back: 'The Growing Ring: the open band' },
    options: [METAL, { key: 'size', label: 'Ring size (UK/SA)', choices: ['Not sure yet', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] }, STONES, { ...CENTRE_STONE, label: 'Stones' }],
  },
  // --- For older wearers (Dec 2026): easy to put on, comfortable, settings that lie low and never catch on knitwear.
  {
    code: 'S1', name: 'The Comfort Band', category: 'ring', audience: 'seniors', wearer: 'men', ...kids('S1', 'comfort-band'),
    summary: 'A wide, softly domed comfort-fit band with three stones set flush into the metal: nothing stands proud to catch, and it slides easily over a knuckle.',
    alt: { front: 'The Comfort Band: a wide band with three flush-set stones', back: 'The Comfort Band: the rounded comfort-fit inside' },
    options: [METAL, RING_SIZE, STONES, { ...CENTRE_STONE, label: 'Stones' }],
  },
  {
    code: 'S2', name: 'The Easy Cuff', category: 'bracelet', audience: 'seniors', wearer: 'women', engravable: true, ...kids('S2', 'easy-cuff'),
    summary: 'An open cuff with no clasp to work: it slides on from the side over the narrow of the wrist. Softly domed, rounded ends, five stones flush along the top.',
    alt: { front: 'The Easy Cuff: an open cuff with five flush-set stones', back: 'The Easy Cuff: the open back, for sliding on' },
    options: [METAL, WRIST, { ...CENTRE_STONE, label: 'Stones' }],
  },
  {
    code: 'S3', name: 'The Lever-back Drop', category: 'earrings', audience: 'seniors', wearer: 'women', ...kids('S3', 'leverback-drop'),
    summary: 'A round stone in a bezel on a lever-back: the lever clicks shut over the wire, far easier to work than a butterfly back, and the earring cannot slip out.',
    alt: { front: 'The Lever-back Drop: a bezel drop on a lever-back', back: 'The Lever-back Drop: the closed lever' },
    options: [METAL, { key: 'centre', label: 'Stone size', choices: ['5.5 mm', '4.5 mm', '6.5 mm'] }, STONES, { ...CENTRE_STONE, label: 'Stone' }],
  },
  {
    code: 'S4', name: 'The Family Ring', category: 'ring', audience: 'seniors', wearer: 'women', ...kids('S4', 'family-ring'),
    summary: 'Five small stones in low bezels across the top of a band, one for each child or grandchild. Choose one colour, or a birthstone for each and tell the house which.',
    alt: { front: 'The Family Ring: five bezel stones in a row', back: 'The Family Ring: the band' },
    options: [METAL, RING_SIZE, { key: 'count', label: 'Number of stones', choices: ['Five', 'Four', 'Three', 'Two', 'Six'] },
      { key: 'family', label: 'Colours', choices: ['One colour', 'A birthstone for each (tell the house)'] }, { ...CENTRE_STONE, label: 'Stone colour' }],
  },
  // --- Boys (Dec 2026): the same care as the girls' pieces (no claws, rounded edges, light), plainer shapes.
  {
    code: 'K5', name: 'The First Signet', category: 'ring', audience: 'kids', wearer: 'boys', engravable: true, ...kids('K5', 'first-signet'),
    summary: 'A small signet for a boy: a smooth cushion face with one stone set flush, so nothing stands proud to knock or catch, on a comfort-fit band. Engrave initials inside.',
    alt: { front: 'The First Signet: an oval signet face with one flush-set stone', back: 'The First Signet: the comfort-fit band' },
    options: [METAL, { key: 'size', label: 'Ring size (UK/SA)', choices: ['Not sure yet', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] }, STONES, { ...CENTRE_STONE, label: 'Stone' }],
  },
  {
    code: 'K6', name: 'The Explorer Bangle', category: 'bracelet', audience: 'kids', wearer: 'boys', engravable: true, ...kids('K6', 'explorer-bangle'),
    summary: 'An open bangle for a boy: a flat, sturdy band with rounded tips that eases over the hand, one stone set flush at the front. Engrave a name inside.',
    alt: { front: 'The Explorer Bangle: a flat open bangle with a flush-set stone', back: 'The Explorer Bangle: the inside, for a name' },
    options: [METAL, { key: 'size', label: 'Size', choices: ['Child (46 mm inside)', 'Toddler (44 mm inside)', 'Older child (55 mm inside)'] }, { ...CENTRE_STONE, label: 'Stone' }],
  },
  {
    code: 'K7', name: 'The Little Shield', category: 'necklace', audience: 'kids', wearer: 'boys', engravable: true, ...kids('K7', 'little-shield'),
    summary: 'A small shield with rolled edges and one stone set flush at its heart, on a fine chain with a secure clasp. The back can be engraved.',
    alt: { front: 'The Little Shield: a small shield pendant with a flush-set stone', back: 'The Little Shield: the smooth back' },
    options: [METAL, { key: 'length', label: 'Chain length', choices: ['40 cm', '35 cm', '45 cm'] }, { ...CENTRE_STONE, label: 'Stone' }],
  },
  {
    code: 'K8', name: 'The Little Dome Studs', category: 'earrings', audience: 'kids', wearer: 'boys', ...kids('K8', 'little-dome-studs'),
    summary: 'A pair of small polished domes, each with one stone set flush at its crown: smooth all over, on screw backs that stay put.',
    alt: { front: 'The Little Dome Studs: a polished dome with a flush-set stone', back: 'The Little Dome Studs: the screw-back post' },
    options: [METAL, { key: 'back', label: 'Earring back', choices: ['Screw back (recommended for children)', 'Push back with a safety stopper'] }, STONES, { ...CENTRE_STONE, label: 'Stone' }],
  },
  // --- Men (Dec 2026): easy to wear, settings that lie low, weight where it should be.
  {
    code: 'S5', name: "The Gentleman's Signet", category: 'ring', audience: 'seniors', wearer: 'men', engravable: true, ...kids('S5', 'gentlemans-signet'),
    summary: 'A cushion-faced signet on a comfort-fit band, one stone set flush in the face: nothing stands proud, and the face can carry a crest or initials.',
    alt: { front: "The Gentleman's Signet: a cushion face with a flush-set stone", back: "The Gentleman's Signet: the comfort-fit band" },
    options: [METAL, RING_SIZE, STONES, { ...CENTRE_STONE, label: 'Stone' }],
  },
  {
    code: 'S6', name: "The Gentleman's Cuff", category: 'bracelet', audience: 'seniors', wearer: 'men', engravable: true, ...kids('S6', 'gentlemans-cuff'),
    summary: 'A wide open cuff with no clasp to work: it slides on from the side. Softly domed, rounded ends, one stone set flush at the top.',
    alt: { front: "The Gentleman's Cuff: a wide open cuff with one flush-set stone", back: "The Gentleman's Cuff: the open back, for sliding on" },
    options: [METAL, WRIST, { ...CENTRE_STONE, label: 'Stone' }],
  },
  {
    code: 'S7', name: 'The Medallion', category: 'necklace', audience: 'seniors', wearer: 'men', engravable: true, ...kids('S7', 'medallion'),
    summary: 'A round medallion with a rolled edge and one stone set flush at its centre, on a strong bail for a chain of your length. The back can be engraved.',
    alt: { front: 'The Medallion: a round medallion with a flush-set stone', back: 'The Medallion: the smooth back' },
    options: [METAL, { key: 'length', label: 'Chain length', choices: ['55 cm', '50 cm', '60 cm'] }, STONES, { ...CENTRE_STONE, label: 'Stone' }],
  },
  {
    code: 'S8', name: 'The Cufflinks', category: 'cufflinks', engravable: true, ...kids('S8', 'cufflinks'),
    summary: 'A pair of cushion cufflinks, each face softly domed with one stone set flush, on whale-back toggles that turn to pass through the cuff.',
    alt: { front: 'The Cufflinks: a cushion face with a flush-set stone', back: 'The Cufflinks: the whale-back toggle' },
    options: [METAL, STONES, { ...CENTRE_STONE, label: 'Stone' }],
  },
  {
    code: 'S9', name: 'The Family Pendant', category: 'necklace', audience: 'seniors', wearer: 'women', engravable: true, ...kids('S9', 'family-pendant'),
    summary: 'A round pendant with three stones set flush across it, one for each child or grandchild, on a chain with an easy clasp. Choose one colour, or a birthstone for each.',
    alt: { front: 'The Family Pendant: a round pendant with three flush-set stones', back: 'The Family Pendant: the smooth back' },
    options: [METAL, { key: 'length', label: 'Chain length', choices: ['45 cm', '40 cm', '50 cm'] },
      { key: 'family', label: 'Colours', choices: ['One colour', 'A birthstone for each (tell the house)'] }, { ...CENTRE_STONE, label: 'Stone colour' }],
  },
  // --- Kids and Seniors as ranges of their own (owner, 22 Dec 2026: "it keeps taking from other jewelry; I want it totally
  // different and fit for the demography and its market"): scripts/blender/order/generations_to_app.py. Nothing here is an
  // adult piece made smaller, and nothing here is shown to adults.
  {
    code: 'K9', name: 'The Daisy Bangle', category: 'bracelet', audience: 'kids', wearer: 'girls', fresh: true, engravable: true, ...kids('K9', 'daisy-bangle'),
    summary: 'An open bangle with a daisy at its front: eight round petals and a stone at the heart, every edge rolled smooth. It eases over a small hand and closes a little to fit.',
    alt: { front: 'The Daisy Bangle: a daisy with a stone at its heart on an open bangle', back: 'The Daisy Bangle: the inside, for a name' },
    options: [METAL, { key: 'size', label: 'Size', choices: ['Toddler (44 mm inside)', 'Baby (38 mm inside)', 'Child (50 mm inside)', 'Older child (55 mm inside)'] }, { ...CENTRE_STONE, label: 'Stone' }],
  },
  {
    code: 'K10', name: 'The Daisy Studs', category: 'earrings', audience: 'kids', wearer: 'girls', fresh: true, ...kids('K10', 'daisy-studs'),
    summary: 'A pair of little daisies, a stone at each heart in a smooth bezel, on screw backs that stay put.',
    alt: { front: 'The Daisy Studs: a daisy with a bezel stone', back: 'The Daisy Studs: the screw-back post' },
    options: [METAL, { key: 'back', label: 'Earring back', choices: ['Screw back (recommended for children)', 'Push back with a safety stopper'] }, STONES, { ...CENTRE_STONE, label: 'Stone' }],
  },
  {
    code: 'K11', name: 'The Butterfly', category: 'necklace', audience: 'kids', wearer: 'girls', fresh: true, engravable: true, ...kids('K11', 'butterfly'),
    summary: 'A butterfly with softly rounded wings and a stone sunk in each, on a fine chain with a secure clasp.',
    alt: { front: 'The Butterfly: a butterfly pendant with a stone in each wing', back: 'The Butterfly: the smooth back' },
    options: [METAL, { key: 'length', label: 'Chain length', choices: ['40 cm', '35 cm', '45 cm'] }, STONES, { ...CENTRE_STONE, label: 'Stones' }],
  },
  {
    code: 'K12', name: 'The Flower Ring', category: 'ring', audience: 'kids', wearer: 'girls', fresh: true, ...kids('K12', 'flower-ring'),
    summary: 'A daisy on a slim comfort-fit band, for a first real ring. No claws: the stone sits in a smooth bezel.',
    alt: { front: 'The Flower Ring: a daisy with a bezel stone on a slim band', back: 'The Flower Ring: the band' },
    options: [METAL, { key: 'size', label: 'Ring size (UK/SA)', choices: ['Not sure yet', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'] }, STONES, { ...CENTRE_STONE, label: 'Stone' }],
  },
  {
    code: 'K13', name: 'The Star Bangle', category: 'bracelet', audience: 'kids', wearer: 'boys', fresh: true, engravable: true, ...kids('K13', 'star-bangle'),
    summary: 'A sturdy open bangle with a puffed star at its front and one stone sunk flush in it.',
    alt: { front: 'The Star Bangle: a puffed star with a flush stone on an open bangle', back: 'The Star Bangle: the inside, for a name' },
    options: [METAL, { key: 'size', label: 'Size', choices: ['Child (46 mm inside)', 'Toddler (44 mm inside)', 'Older child (55 mm inside)'] }, { ...CENTRE_STONE, label: 'Stone' }],
  },
  {
    code: 'K14', name: 'The Lightning Bolt', category: 'necklace', audience: 'kids', wearer: 'boys', fresh: true, ...kids('K14', 'lightning-bolt'),
    summary: 'A solid lightning bolt, blunt at every corner, with one stone sunk flush where it turns.',
    alt: { front: 'The Lightning Bolt: a bolt pendant with a flush stone', back: 'The Lightning Bolt: the smooth back' },
    options: [METAL, { key: 'length', label: 'Chain length', choices: ['40 cm', '35 cm', '45 cm'] }, { ...CENTRE_STONE, label: 'Stone' }],
  },
  {
    code: 'K15', name: 'The Star Studs', category: 'earrings', audience: 'kids', wearer: 'boys', fresh: true, ...kids('K15', 'star-studs'),
    summary: 'A pair of small puffed stars, each with one stone sunk flush, on screw backs that stay put.',
    alt: { front: 'The Star Studs: a small star with a flush stone', back: 'The Star Studs: the screw-back post' },
    options: [METAL, { key: 'back', label: 'Earring back', choices: ['Screw back (recommended for children)', 'Push back with a safety stopper'] }, STONES, { ...CENTRE_STONE, label: 'Stone' }],
  },
  {
    code: 'K16', name: 'The Hexagon Ring', category: 'ring', audience: 'kids', wearer: 'boys', fresh: true, ...kids('K16', 'hexagon-ring'),
    summary: 'Two stepped hexagons on a comfort-fit band, one stone sunk flush at the top: a boy’s first grown-looking ring.',
    alt: { front: 'The Hexagon Ring: a stepped hexagon with a flush stone', back: 'The Hexagon Ring: the comfort-fit band' },
    options: [METAL, { key: 'size', label: 'Ring size (UK/SA)', choices: ['Not sure yet', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'] }, STONES, { ...CENTRE_STONE, label: 'Stone' }],
  },
  {
    code: 'K17', name: 'The First Watch', category: 'watch', audience: 'kids', wearer: 'girls', fresh: true, engravable: true, ...kids('K17', 'first-watch'),
    summary: 'A first watch to learn the time on: big plain numbers for the hours and the minutes, five to sixty, round the rim, under broad hands. No stones on the dial; stones in the bracelet.',
    alt: { front: 'The First Watch: large hour numbers with the minutes round the rim', back: 'The First Watch: the case back, for a name' },
    options: [METAL, NUMBERS_FIRST, { key: 'case', label: 'Case', choices: ['28 mm', '30 mm', '32 mm'] }, { key: 'strap', label: 'Strap', choices: ['Leather strap', 'Iced bracelet'] }, LEATHER_COLOUR, { key: 'wrist', label: 'Wrist size', choices: ['Not sure yet', '12 cm', '13 cm', '14 cm', '15 cm'] }, STONES],
  },
  {
    code: 'S10', name: 'The Marula Drops', category: 'earrings', audience: 'seniors', wearer: 'women', fresh: true, ...kids('S10', 'marula-drops'),
    summary: 'The marula in blossom, five petals over five, on lever-backs that click shut: easy to put in, and they cannot slip out.',
    alt: { front: 'The Marula Drops: a marula blossom on a lever-back', back: 'The Marula Drops: the closed lever' },
    options: [METAL, STONES, { ...CENTRE_STONE, label: 'Stones' }],
  },
  {
    code: 'S11', name: 'The Family Tree', category: 'necklace', audience: 'seniors', wearer: 'women', fresh: true, engravable: true, ...kids('S11', 'family-tree'),
    summary: 'A tree in relief on a round pendant, a stone at the tip of each bough for each child or grandchild. One colour, or a birthstone for each.',
    alt: { front: 'The Family Tree: a tree in relief with five stones in its crown', back: 'The Family Tree: the smooth back, for names' },
    options: [METAL, { key: 'length', label: 'Chain length', choices: ['50 cm', '45 cm', '60 cm', '70 cm'] }, { key: 'count', label: 'Number of stones', choices: ['Five', 'Two', 'Three', 'Four', 'Six', 'Seven', 'Eight'] }, { key: 'family', label: 'Colours', choices: ['One colour', 'A birthstone for each (tell the house)'] }, { ...CENTRE_STONE, label: 'Stone colour' }],
  },
  {
    code: 'S12', name: 'The Marula Blossom Brooch', category: 'accessory', audience: 'seniors', wearer: 'women', fresh: true, engravable: true, ...kids('S12', 'marula-brooch'),
    summary: 'A full marula blossom, six stones among ten petals, for a jacket, a shawl or a church hat. The pin has a safety catch.',
    alt: { front: 'The Marula Blossom Brooch: ten petals and six stones', back: 'The Marula Blossom Brooch: the pin and its catch' },
    options: [METAL, STONES, { ...CENTRE_STONE, label: 'Stones' }],
  },
  {
    code: 'S13', name: 'The Jubilee Ring', category: 'ring', audience: 'seniors', wearer: 'women', fresh: true, engravable: true, ...kids('S13', 'jubilee-ring'),
    summary: 'Seven stones sunk along a broad, smooth band, the largest in the middle: one for each decade. Nothing stands above the metal to catch.',
    alt: { front: 'The Jubilee Ring: seven graduated flush stones in a broad band', back: 'The Jubilee Ring: the comfort-fit inside' },
    options: [METAL, RING_SIZE, STONES, { ...CENTRE_STONE, label: 'Stones' }],
  },
  {
    code: 'S14', name: 'The Cross', category: 'necklace', audience: 'seniors', wearer: 'men', fresh: true, engravable: true, ...kids('S14', 'cross'),
    summary: 'A solid cross with softly flared arms and one stone sunk at its heart, on a strong bail for a chain of your length.',
    alt: { front: 'The Cross: a solid cross with one flush stone', back: 'The Cross: the smooth back' },
    options: [METAL, { key: 'length', label: 'Chain length', choices: ['55 cm', '50 cm', '60 cm', '70 cm'] }, STONES, { ...CENTRE_STONE, label: 'Stone' }],
  },
  {
    code: 'S15', name: 'The Crest Lapel Pin', category: 'accessory', audience: 'seniors', wearer: 'men', fresh: true, engravable: true, ...kids('S15', 'crest-pin'),
    summary: 'A small shield with a raised border and three stones down it, for a lapel, on a pin with a safety catch.',
    alt: { front: 'The Crest Lapel Pin: a shield with three flush stones', back: 'The Crest Lapel Pin: the pin and its catch' },
    options: [METAL, STONES, { ...CENTRE_STONE, label: 'Stones' }],
  },
  {
    code: 'S16', name: 'The Milestone Band', category: 'ring', audience: 'seniors', wearer: 'men', fresh: true, engravable: true, ...kids('S16', 'milestone-band'),
    summary: 'A broad, low band with three stones sunk side by side, for a retirement, a golden wedding or a great birthday. Engrave the date inside.',
    alt: { front: 'The Milestone Band: a broad band with three flush stones', back: 'The Milestone Band: the comfort-fit inside' },
    options: [METAL, RING_SIZE, STONES, { ...CENTRE_STONE, label: 'Stones' }],
  },
  {
    code: 'S17', name: 'The Initial Cufflinks', category: 'cufflinks', audience: 'seniors', wearer: 'men', fresh: true, engravable: true, ...kids('S17', 'initial-cufflinks'),
    summary: 'A pair of round cufflinks with a plain raised face for your initials and one stone at the edge, on whale-back toggles that are easy to turn.',
    alt: { front: 'The Initial Cufflinks: a round face with a stone at its edge', back: 'The Initial Cufflinks: the whale-back toggle' },
    options: [METAL, STONES, { ...CENTRE_STONE, label: 'Stone' }],
  },
  {
    code: 'S18', name: 'The Easy-Read Watch', category: 'watch', audience: 'seniors', wearer: 'women', fresh: true, engravable: true, ...kids('S18', 'easy-read-watch'),
    summary: 'A round watch made to be read at a glance: large black numbers on a clear white dial, broad hands and a plain polished bezel. Stones in the bracelet, none on the dial.',
    alt: { front: 'The Easy-Read Watch: large black numbers on a white dial', back: 'The Easy-Read Watch: the case back, for an engraving' },
    options: [METAL, NUMBERS_FIRST, { key: 'case', label: 'Case', choices: ['40 mm', '36 mm', '42 mm'] }, { key: 'strap', label: 'Strap', choices: ['Leather strap', 'Iced bracelet'] }, LEATHER_COLOUR, WRIST, STONES],
  },
  // --- The new designs (the owner, 19 Dec 2026: "only add jewelry that can have stones, redo the jewelry again"): every one
  // is built round its stones, and the centre and the others take their own colours. scripts/blender/order/moderns_to_app.py and
  // scripts/blender/create_horizon_necklace.py; each metal part passed the casting checks before it was shown here.
  {
    code: 'R11', name: 'The Horizon', category: 'ring', fresh: true, ...kids('R11', 'horizon-ring'),
    summary: 'Five emerald cuts turned on their sides and laid along the band, the largest at the centre, each in its own polished wall of metal.',
    alt: { front: 'The Horizon ring: five sideways emerald cuts in polished collars', back: 'The Horizon ring: the smooth inside of the band' },
    options: [METAL, RING_SIZE, { key: 'centre', label: 'Centre size', choices: ['1.5 ct', '1 ct', '2 ct'] }, STONES, CENTRE_STONE, SIDE_STONES],
  },
  {
    code: 'R12', name: 'The Night Sky', category: 'ring', fresh: true, ...kids('R12', 'night-sky-ring'),
    summary: 'A bold domed ring with one stone at its crown and small stones of different sizes scattered over the metal round it, set flush like stars.',
    alt: { front: 'The Night Sky ring: a domed band scattered with flush-set stones round a centre stone', back: 'The Night Sky ring: the band narrowing under the hand' },
    options: [METAL, RING_SIZE, STONES, CENTRE_STONE, { ...SIDE_STONES, label: 'The stars' }],
  },
  {
    code: 'R13', name: 'The Cluster', category: 'ring', fresh: true, ...kids('R13', 'cluster-ring'),
    summary: 'An oval, an emerald cut and five rounds gathered together, each in its own polished collar, on a slim band. Choose one colour or two.',
    alt: { front: 'The Cluster ring: seven stones of mixed cuts gathered together', back: 'The Cluster ring: the collars from beneath and the band' },
    options: [METAL, RING_SIZE, STONES, CENTRE_STONE, SIDE_STONES],
  },
  {
    code: 'N3', name: 'The Horizon Necklace', category: 'necklace', fresh: true, ...kids('N3', 'horizon-necklace'),
    summary: 'Eleven emerald cuts lying sideways along the collarbone, largest at the centre, carried on a solid oval-link chain. One of the links opens as the clasp.',
    alt: { front: 'The Horizon Necklace: graduated sideways emerald cuts on an oval-link chain', back: 'The Horizon Necklace: the hinged link that opens it' },
    options: [METAL, { key: 'length', label: 'Length', choices: ['45 cm', '42 cm', '50 cm'] }, STONES, CENTRE_STONE, SIDE_STONES],
  },
  {
    code: 'B3', name: 'The River Cuff', category: 'bracelet', fresh: true, engravable: true, ...kids('B3', 'river-cuff'),
    summary: 'A broad open cuff crossed on the slant by a river of nineteen round stones that swells toward the middle. No clasp: it slides on from the side.',
    alt: { front: 'The River Cuff: a slanting line of graduated stones across an open cuff', back: 'The River Cuff: the open back, for sliding on' },
    options: [METAL, WRIST, STONES, CENTRE_STONE, SIDE_STONES],
  },
  {
    code: 'E4', name: 'The Graduated Hoops', category: 'earrings', fresh: true, ...kids('E4', 'graduated-hoops'),
    summary: 'A pair of sculpted hoops carrying a line of stones that grows toward the front, each in a polished collar. A fine hinged wire closes them.',
    alt: { front: 'The Graduated Hoops: hoops with stones growing toward the front', back: 'The Graduated Hoops: the hinged ear wire' },
    options: [METAL, STONES, { ...CENTRE_STONE, label: 'Largest stone' }, SIDE_STONES],
  },
  {
    code: 'E5', name: 'The Long Drop', category: 'earrings', fresh: true, ...kids('E5', 'long-drop'),
    summary: 'A round stone at the ear, a smaller round beneath it, then a long emerald cut, hung close so the three move as one line.',
    alt: { front: 'The Long Drop earrings: two rounds above a long emerald cut', back: 'The Long Drop earrings: the post and the open backs of the collars' },
    options: [METAL, { key: 'back', label: 'Earring back', choices: ['Push back', 'Screw back'] }, STONES, CENTRE_STONE, SIDE_STONES],
  },
  // --- More watches, bracelets, necklaces and accessories (the owner, 19 Dec 2026: "increase the number of watches,
  // bacelets, necklaces and accesories"), every one set with stones. Watches: create_w2_square_boutique.py (NEW); the
  // rest: ames_order/lines.py with moderns_to_app.py and create_house_lines.py, each setting through the casting checks.
  {
    code: 'W3', name: 'The Oval', category: 'watch', fresh: true, ...kids('W3', 'oval-watch'),
    summary: 'An oval case ringed with large round stones on shared claws, a white lacquer dial with black Roman numerals, and an iced bracelet that flows from the case.',
    alt: { front: 'The Oval watch: an oval case ringed with round stones', back: 'The Oval watch: the engraved case back and bracelet' },
    options: [METAL, ROMAN_FIRST, { key: 'case', label: 'Case', choices: ['36 × 44 mm', '32 × 39 mm'] }, { key: 'strap', label: 'Strap', choices: ['Iced bracelet', 'Leather strap'] }, LEATHER_COLOUR, WRIST, STONES, ACCENT],
  },
  {
    code: 'W4', name: 'The Emerald Cushion', category: 'watch', fresh: true, ...kids('W4', 'emerald-cushion-watch'),
    summary: 'A soft cushion case with emerald cuts set side by side all round the dial, polished batons for the hours and a white lacquer dial. Choose a colour and the whole frame takes it.',
    alt: { front: 'The Emerald Cushion watch: emerald cuts framing a cushion dial', back: 'The Emerald Cushion watch: the engraved case back and bracelet' },
    options: [METAL, MARKERS_FIRST, { key: 'case', label: 'Case', choices: ['36 mm', '40 mm'] }, { key: 'strap', label: 'Strap', choices: ['Iced bracelet', 'Leather strap'] }, LEATHER_COLOUR, WRIST, STONES, ACCENT],
  },
  {
    code: 'W5', name: 'The Deco', category: 'watch', fresh: true, ...kids('W5', 'deco-watch'),
    summary: 'A tall rectangle in the spirit of the 1920s: emerald cuts across the top and the foot, three rows of pavé down the sides, and black Roman numerals on white lacquer.',
    alt: { front: 'The Deco watch: a tall rectangular case with emerald cuts at top and foot', back: 'The Deco watch: the engraved case back and bracelet' },
    options: [METAL, ROMAN_FIRST, { key: 'case', label: 'Case', choices: ['36 × 49 mm', '30 × 41 mm'] }, { key: 'strap', label: 'Strap', choices: ['Iced bracelet', 'Leather strap'] }, LEATHER_COLOUR, WRIST, STONES, ACCENT],
  },
  {
    code: 'W6', name: 'The Snow', category: 'watch', fresh: true, ...kids('W6', 'snow-watch'),
    summary: 'A round watch covered in stones: three rows round the bezel, a fully paved dial with polished batons, and an iced bracelet.',
    alt: { front: 'The Snow watch: a fully paved dial and bezel', back: 'The Snow watch: the engraved case back and bracelet' },
    options: [METAL, MARKERS_FIRST, { key: 'case', label: 'Case', choices: ['36 mm', '40 mm'] }, { key: 'strap', label: 'Strap', choices: ['Iced bracelet', 'Leather strap'] }, LEATHER_COLOUR, WRIST, STONES, ACCENT],
  },
  {
    code: 'B4', name: 'The Collar Line', category: 'bracelet', fresh: true, ...kids('B4', 'collar-line'),
    summary: 'Twenty-five round stones all round the wrist, each in its own polished collar, set so close that they move like a ribbon.',
    alt: { front: 'The Collar Line bracelet: round stones in polished collars', back: 'The Collar Line bracelet: the links beneath and the clasp' },
    options: [METAL, { key: 'length', label: 'Length', choices: ['17 cm', '16 cm', '18 cm', '19 cm', '20 cm'] }, STONES, CENTRE_STONE, SIDE_STONES],
  },
  {
    code: 'B5', name: 'The Toi et Moi Bangle', category: 'bracelet', fresh: true, ...kids('B5', 'toi-et-moi-bangle'),
    summary: 'A slim open bangle whose ends pass each other at the top, one finishing in an emerald cut and the other in an oval.',
    alt: { front: 'The Toi et Moi Bangle: an emerald cut and an oval meeting on an open bangle', back: 'The Toi et Moi Bangle: the plain band beneath the wrist' },
    options: [METAL, { key: 'size', label: 'Inner size', choices: ['Not sure yet', 'Small', 'Medium', 'Large'] }, STONES, CENTRE_STONE, SIDE_STONES],
  },
  {
    code: 'B6', name: 'The Horizon Bangle', category: 'bracelet', fresh: true, engravable: true, ...kids('B6', 'horizon-bangle'),
    summary: 'Thirteen emerald cuts lying sideways across the front of a smooth oval bangle, the largest at the centre. It opens on a side hinge.',
    alt: { front: 'The Horizon Bangle: a row of sideways emerald cuts', back: 'The Horizon Bangle: the smooth back of the bangle' },
    options: [METAL, { key: 'size', label: 'Inner size', choices: ['Not sure yet', 'Small', 'Medium', 'Large'] }, STONES, CENTRE_STONE, SIDE_STONES],
  },
  {
    code: 'B7', name: 'The Oval Stations', category: 'bracelet', fresh: true, ...kids('B7', 'oval-stations'),
    summary: 'Five oval stones lying along a bold chain of solid oval links, the largest at the centre. One of the links opens as the clasp.',
    alt: { front: 'The Oval Stations bracelet: oval stones on a bold chain', back: 'The Oval Stations bracelet: the hinged link that opens it' },
    options: [METAL, { key: 'length', label: 'Length', choices: ['18 cm', '16 cm', '17 cm', '19 cm', '20 cm'] }, STONES, CENTRE_STONE, SIDE_STONES],
  },
  {
    code: 'N4', name: 'The Golden Rivière', category: 'necklace', fresh: true, ...kids('N4', 'golden-riviere'),
    summary: 'Thirty-one round stones in close polished collars, growing toward the centre, finished with a fine oval-link chain at the nape.',
    alt: { front: 'The Golden Rivière necklace: graduated round stones in polished collars', back: 'The Golden Rivière necklace: the fine chain and clasp' },
    options: [METAL, { key: 'length', label: 'Length', choices: ['43 cm', '40 cm', '45 cm'] }, STONES, CENTRE_STONE, SIDE_STONES],
  },
  {
    code: 'N5', name: 'The Lariat', category: 'necklace', fresh: true, ...kids('N5', 'lariat'),
    summary: 'An oval stone rests at the throat and a long drop falls from it through two small rounds to an emerald cut.',
    alt: { front: 'The Lariat necklace: a long drop ending in an emerald cut', back: 'The Lariat necklace: the fine chain and clasp' },
    options: [METAL, { key: 'length', label: 'Length', choices: ['43 cm', '40 cm', '45 cm', '50 cm'] }, STONES, CENTRE_STONE, SIDE_STONES],
  },
  {
    code: 'N6', name: 'The Cluster Pendant', category: 'necklace', fresh: true, ...kids('N6', 'cluster-pendant'),
    summary: 'Seven stones of mixed cuts gathered together, each in its own collar, on a fine oval-link chain.',
    alt: { front: 'The Cluster Pendant: seven stones of mixed cuts on a fine chain', back: 'The Cluster Pendant: the open backs of the collars' },
    options: [METAL, { key: 'length', label: 'Length', choices: ['45 cm', '40 cm', '42 cm', '50 cm'] }, STONES, CENTRE_STONE, SIDE_STONES],
  },
  {
    code: 'N7', name: 'The Stations', category: 'necklace', fresh: true, ...kids('N7', 'stations'),
    summary: 'Nine round stones spaced along a fine chain, each in a polished collar. Easy to wear alone or layered with another.',
    alt: { front: 'The Stations necklace: nine round stones spaced along a fine chain', back: 'The Stations necklace: the hinged link that opens it' },
    options: [METAL, { key: 'length', label: 'Length', choices: ['45 cm', '42 cm', '50 cm', '60 cm'] }, STONES, CENTRE_STONE, SIDE_STONES],
  },
  {
    code: 'A2', name: 'The Starburst Brooch', category: 'accessory', fresh: true, engravable: true, ...kids('A2', 'starburst-brooch'),
    summary: 'A star of eight long rays set with graduated stones round a large centre stone. For a lapel, a dress, a hat or a headwrap.',
    alt: { front: 'The Starburst Brooch: an eight-rayed star set with stones', back: 'The Starburst Brooch: the pin and its safety catch' },
    options: [METAL, STONES, CENTRE_STONE, SIDE_STONES],
  },
  {
    code: 'A3', name: 'The Tie Bar', category: 'accessory', fresh: true, engravable: true, ...kids('A3', 'tie-bar'),
    summary: 'A slim polished bar with an emerald cut between four rounds, held by a sprung clip.',
    alt: { front: 'The Tie Bar: a polished bar with an emerald cut and four rounds', back: 'The Tie Bar: the sprung clip' },
    options: [METAL, STONES, CENTRE_STONE, SIDE_STONES],
  },
  {
    code: 'A4', name: 'The Hair Pin', category: 'accessory', fresh: true, ...kids('A4', 'hair-pin'),
    summary: 'A two-tined hair pin crowned with seven graduated stones. The tines are waved so it holds.',
    alt: { front: 'The Hair Pin: an arch of seven stones on two tines', back: 'The Hair Pin: the back of the crest' },
    options: [METAL, STONES, CENTRE_STONE, SIDE_STONES],
  },
  {
    code: 'A5', name: 'The Night Sky Charm', category: 'accessory', fresh: true, engravable: true, ...kids('A5', 'night-sky-charm'),
    summary: 'A domed disc scattered with stones like stars, hung from a ring that opens. For a handbag or a set of keys.',
    alt: { front: 'The Night Sky Charm: a domed disc scattered with stones on a ring', back: 'The Night Sky Charm: the smooth back of the disc' },
    options: [METAL, STONES, CENTRE_STONE, SIDE_STONES],
  },
  {
    // the adults' own initial cufflinks (the owner, 24 Dec 2026: "yes separate"): the round ones belong to Seniors
    code: 'A6', name: 'The Monogram Cufflinks', category: 'cufflinks', fresh: true, engravable: true, ...kids('A6', 'monogram-cufflinks'),
    summary: 'A pair of eight-sided cufflinks with a raised face for your initials above a row of five stones, on whale-back toggles.',
    alt: { front: 'The Monogram Cufflinks: an eight-sided face over a row of five stones', back: 'The Monogram Cufflinks: the whale-back toggle' },
    options: [METAL, STONES, CENTRE_STONE, SIDE_STONES],
  },
];

/** The look each design opens in (the owner, 19 Dec 2026: "too outdated all of it", "shiny fake silver"; every piece had
 *  opened in silver, round and thin). Current fine jewellery: warm gold, bezels, wider bands, elongated cuts, two stones
 *  and colour. Nothing is taken away: the look is only the first of the choices, so every page, tile, quote and chat that
 *  starts from the first choice starts here. Tiles show it too: scripts/design-tiles/retake-all.mjs after a change. */
const SIGNATURE: Partial<Record<DesignCode, Record<string, string>>> = {
  R1: { metal: '18k yellow gold', cut: 'Emerald' },
  R2: { metal: '18k white gold', accent: 'Sapphire' },
  R3: { metal: '18k yellow gold', pave: '43, all the way round', width: '4 mm' },
  R4: { metal: '18k yellow gold', width: '6 mm' },
  R5: { metal: '18k yellow gold', face: 'Cushion', count: 'Centre stone only' },
  R6: { metal: '18k yellow gold', accent: 'Emerald' },
  R7: { metal: 'Platinum', cut: 'Oval' },
  R8: { metal: '18k yellow gold', pair: 'Round and oval' },
  R9: { metal: '18k rose gold' },
  R10: { metal: '18k rose gold', cut: 'Cushion', accent: 'Morganite' },
  R11: { metal: '18k yellow gold' },
  R12: { metal: '18k yellow gold', accent: 'Sapphire' },
  R13: { metal: '18k yellow gold', accent: 'Pink sapphire', side: 'Diamond' },
  N3: { metal: '18k yellow gold', accent: 'Emerald', side: 'Emerald' },
  B3: { metal: '18k yellow gold' },
  E4: { metal: '18k white gold' },
  E5: { metal: '18k yellow gold', accent: 'Aquamarine' },
  W3: { metal: '18k yellow gold' },
  W4: { metal: '18k white gold', accent: 'Sapphire' },
  W5: { metal: '18k yellow gold', accent: 'Emerald' },
  W6: { metal: '18k white gold' },
  B4: { metal: '18k yellow gold' },
  B5: { metal: '18k yellow gold', accent: 'Emerald', side: 'Diamond' },
  B6: { metal: '18k yellow gold' },
  B7: { metal: '18k yellow gold', accent: 'Tanzanite', side: 'Tanzanite' },
  N4: { metal: '18k yellow gold' },
  N5: { metal: '18k yellow gold', accent: 'Aquamarine' },
  N6: { metal: '18k yellow gold', accent: 'Pink sapphire' },
  N7: { metal: '18k rose gold' },
  A2: { metal: '18k yellow gold' },
  A3: { metal: '18k yellow gold', accent: 'Sapphire' },
  A4: { metal: '18k yellow gold' },
  A5: { metal: '18k yellow gold', accent: 'Sapphire' },
  W1: { metal: '18k yellow gold' },
  W2: { metal: '18k rose gold' },
  B1: { metal: '18k yellow gold' },
  B2: { metal: '18k yellow gold' },
  N1: { metal: '18k white gold' },
  N2: { metal: '18k yellow gold' },
  E1: { metal: '18k white gold' },
  E2: { metal: '18k yellow gold' },
  E3: { metal: '18k yellow gold' },
  K1: { metal: '18k yellow gold' },
  K2: { metal: '18k yellow gold' },
  K3: { metal: '18k rose gold' },
  K4: { metal: '18k rose gold' },
  K5: { metal: '18k yellow gold' },
  K6: { metal: '18k white gold' },
  K7: { metal: '18k yellow gold' },
  K8: { metal: '18k yellow gold' },
  S1: { metal: '18k yellow gold' },
  S2: { metal: '18k yellow gold' },
  S3: { metal: '18k rose gold' },
  S4: { metal: '18k yellow gold' },
  S5: { metal: '18k yellow gold' },
  S6: { metal: '18k yellow gold' },
  S7: { metal: '18k yellow gold' },
  S8: { metal: '18k white gold' },
  S9: { metal: '18k rose gold' },
  K9: { metal: '18k yellow gold' },
  K10: { metal: '18k yellow gold' },
  K11: { metal: '18k rose gold', accent: 'Pink sapphire' },
  K12: { metal: '18k rose gold', accent: 'Pink sapphire' },
  K13: { metal: '18k white gold', accent: 'Sapphire' },
  K14: { metal: '18k yellow gold' },
  K15: { metal: '18k white gold' },
  K16: { metal: '18k white gold', accent: 'Sapphire' },
  K17: { metal: '18k yellow gold', leather: 'Navy' },
  S10: { metal: '18k yellow gold' },
  S11: { metal: '18k yellow gold', accent: 'Emerald' },
  S12: { metal: '18k yellow gold' },
  S13: { metal: '18k yellow gold' },
  S14: { metal: '18k yellow gold' },
  S15: { metal: '18k yellow gold', accent: 'Ruby' },
  S16: { metal: '18k yellow gold' },
  S17: { metal: '18k white gold', accent: 'Sapphire' },
  A6: { metal: '18k yellow gold', accent: 'Emerald' },
  S18: { metal: '18k yellow gold', leather: 'Black' },
};
/** A choice's number, where it has one: '2.5 mm' 2.5, '1 ct' 1, 'Five' 5. */
const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const amount = (c: string) => { const n = parseFloat(c); return Number.isFinite(n) ? n : NUMBER_WORDS.indexOf(c.toLowerCase()); };
/** The house's choice first (it opens with it), then the rest smallest to largest where they are amounts (widths,
 *  carats, lengths, numbers of stones). The first choice in DESIGNS stays the design's own model (design-variants.json). */
const inOrder = (choices: string[]) => {
  const [first, ...rest] = choices;
  return rest.length > 1 && rest.every(c => amount(c) >= 0) ? [first, ...[...rest].sort((a, b) => amount(a) - amount(b))] : choices;
};
export const CUSTOM_DESIGNS: CustomDesign[] = DESIGNS.map(d => ({ ...d, options: d.options.map(o => {
  const first = SIGNATURE[d.code as DesignCode]?.[o.key];
  return { ...o, choices: inOrder(first && o.choices.includes(first) ? [first, ...o.choices.filter(c => c !== first)] : o.choices) };
}) }));

export const designByCode = (code: string) => CUSTOM_DESIGNS.find(d => d.code === code.toUpperCase());
/** Kids and Seniors each split in two, and in each half every kind of jewellery, in this order. */
export const WEARERS: Record<'kids' | 'seniors', { key: Wearer; label: string }[]> = {
  kids: [{ key: 'girls', label: 'Girls' }, { key: 'boys', label: 'Boys' }],
  seniors: [{ key: 'women', label: 'Women' }, { key: 'men', label: 'Men' }],
};
/** Kids and Seniors are shelved as their own shoppers shop: a parent by the child's age, an older wearer by what the
 *  piece is for. Every design stands on one shelf, made for that wearer; no adult design is ever among them. The watch is
 *  for either half. */
export const SHELVES: Record<Wearer, { key: string; label: string; note: string; codes: string[] }[]> = {
  girls: [
    { key: 'first', label: 'First years', note: 'Open bangles that ease on and grow with her. No clasps and no chains.', codes: ['K2', 'K9'] },
    { key: 'little', label: 'Four to eight', note: 'Smooth bezels and screw backs: nothing to catch, nothing to lose.', codes: ['K10', 'K1', 'K11', 'K3'] },
    { key: 'growing', label: 'Nine to fourteen', note: 'Her first ring, and her first watch.', codes: ['K12', 'K4', 'K17'] },
  ],
  boys: [
    { key: 'first', label: 'First years', note: 'Sturdy open bangles that ease on and grow with him. No clasps and no chains.', codes: ['K6', 'K13'] },
    { key: 'little', label: 'Four to eight', note: 'Stars, bolts and shields, every corner blunt.', codes: ['K15', 'K8', 'K14', 'K7'] },
    { key: 'growing', label: 'Nine to fourteen', note: 'His first ring, and his first watch.', codes: ['K16', 'K5', 'K17'] },
  ],
  women: [
    { key: 'easy', label: 'Easy to put on', note: 'Lever-backs, open cuffs and a dial you can read at a glance.', codes: ['S18', 'S10', 'S3', 'S2'] },
    { key: 'family', label: 'For the family', note: 'A stone for each child and grandchild.', codes: ['S11', 'S4', 'S9'] },
    { key: 'milestones', label: 'For the great days', note: 'Golden weddings, great birthdays, Sundays.', codes: ['S13', 'S12'] },
  ],
  men: [
    { key: 'easy', label: 'Easy to put on', note: 'Comfort-fit bands, an open cuff and a dial you can read at a glance.', codes: ['S18', 'S1', 'S6'] },
    { key: 'family', label: 'For the family', note: 'To engrave, to wear and to hand down.', codes: ['S5', 'S7', 'S14'] },
    { key: 'milestones', label: 'For the great days', note: 'Retirement, golden weddings, Sundays.', codes: ['S16', 'S17', 'S15'] },
  ],
};
const known = (codes: string[]) => codes.map(code => CUSTOM_DESIGNS.find(d => d.code === code)).filter((d): d is CustomDesign => !!d);
/** One wearer's shelves with their designs. */
export const designsForWearer = (wearer: Wearer) => SHELVES[wearer].map(shelf => ({ ...shelf, designs: known(shelf.codes) }));

/** Who each general design is usually made for (the owner, 19 Dec 2026: "categorize all jewelry by gender and age"). A design
 *  not listed here suits women and men alike. A guide for browsing only: anyone may order any piece. The house's to change. */
const FOR_WOMEN = new Set(['W3', 'W4', 'B2', 'B3', 'B5', 'B6', 'N1', 'N2', 'N3', 'N5', 'N6', 'E1', 'E2', 'E4', 'E5', 'R1', 'R2', 'R7', 'R8', 'R9', 'R10', 'R13', 'A4',
  'demo-pave-solitaire', 'ames-pear-drop-earrings', 'ames-pear-fringe-necklace']);
const FOR_MEN = new Set(['W5', 'R5', 'A3', 'S8', 'A6']);
export type Age = 'adults' | 'kids' | 'seniors';
export type Gender = 'women' | 'men';
export const AGES: { key: Age; label: string }[] = [{ key: 'adults', label: 'Adults' }, { key: 'kids', label: 'Kids' }, { key: 'seniors', label: 'Seniors' }];
/** The gender choices for an age, in its own words. */
export const gendersFor = (age: Age): { key: 'all' | Gender; label: string }[] => age === 'kids'
  ? [{ key: 'all', label: 'All' }, { key: 'women', label: 'Girls' }, { key: 'men', label: 'Boys' }]
  : [{ key: 'all', label: 'All' }, { key: 'women', label: 'Women' }, { key: 'men', label: 'Men' }];
/** The genders a piece is shown under: one, or both. Takes a design or a Boutique piece's asset id. */
export function genders(d: Pick<CustomDesign, 'code' | 'wearer'>): Gender[] {
  if (d.wearer) return [d.wearer === 'girls' || d.wearer === 'women' ? 'women' : 'men'];
  return FOR_WOMEN.has(d.code) ? ['women'] : FOR_MEN.has(d.code) ? ['men'] : ['women', 'men'];
}
export const ageOf = (d: Pick<CustomDesign, 'audience'>): Age => d.audience ?? 'adults';
/** "Women", "Men", "Women and men", "Girls", "Boys": said under each tile. */
export const whoFor = (d: Pick<CustomDesign, 'code' | 'wearer' | 'audience'>) => {
  const age = ageOf(d), g = BOTH.has(d.code) ? ['women', 'men'] : genders(d), names = gendersFor(age).filter(x => g.includes(x.key as Gender)).map(x => x.label);
  return names.length === 2 ? `${names[0]} and ${names[1].toLowerCase()}` : names[0];
};
/** Stands on both halves' shelves. */
const BOTH = new Set(['K17', 'S18']);

/** The adult Boutique in order (the owner, 19 Dec 2026: "fix the order of jewelry in all categories"), the house classics
 *  first. `all` is the tab; women and men are guides to it. Adult designs only: Kids and Seniors have SHELVES. */
export const EDIT: Record<string, { all: string[] } & Record<Gender, string[]>> = {
  ring: { all: ['R1', 'R2', 'R9', 'R7', 'R8', 'R10', 'R6', 'R3', 'R4', 'R13', 'R11', 'R12', 'R5'], women: ['R1', 'R2', 'R9', 'R7', 'R8', 'R4'], men: ['R4', 'R5', 'R3', 'R6', 'R11', 'R12'] },
  necklace: { all: ['N2', 'N1', 'N4', 'N3', 'N7', 'N5', 'N6'], women: ['N2', 'N1', 'N3', 'N5', 'N6'], men: ['N7', 'N4', 'N2'] },
  earrings: { all: ['E3', 'E2', 'E4', 'E1', 'E5'], women: ['E3', 'E2', 'E4', 'E1', 'E5'], men: ['E3', 'E2', 'E4'] },
  bracelet: { all: ['B1', 'B4', 'B2', 'B6', 'B3', 'B5', 'B7'], women: ['B1', 'B2', 'B6', 'B3', 'B5'], men: ['B4', 'B7', 'B1'] },
  watch: { all: ['W1', 'W2', 'W3', 'W4', 'W5', 'W6'], women: ['W1', 'W2', 'W3', 'W4'], men: ['W5', 'W6', 'W1', 'W2'] },
  accessory: { all: ['A5', 'A2', 'A6', 'A3', 'S8', 'A4', 'A1'], women: ['A5', 'A2', 'A4', 'A1'], men: ['A6', 'A3', 'S8', 'A2', 'A5', 'A1'] },
};

/** The Accessories tab's shelves, by the reason someone wants one (24 Dec 2026), the most giftable first. Seniors keep
 *  their own pin, brooch and cufflinks: that range lends nothing (the owner, 21 Dec 2026). */
export const ACCESSORY_SHELVES: { label: string; note: string; codes: string[] }[] = [
  { label: 'Hang it on your bag', note: 'One small thing that makes any bag yours.', codes: ['A5'] },
  { label: 'Pin it where a tie would go', note: 'On a lapel, a coat or a shawl. For him or for her.', codes: ['A2'] },
  { label: 'Suited', note: 'For weddings, first days and big rooms.', codes: ['A6', 'A3', 'S8'] },
  { label: 'Crowned', note: 'For a headwrap, a bun or braids.', codes: ['A4'] },
  { label: 'Kept safe', note: 'For the watches you travel with.', codes: ['A1'] },
];

/** A Boutique tab's designs: Kids and Seniors gather their own; the other tabs show the general designs. */
/** One category's designs, the new ones first. */
export const designsInCategory = (category: string) => CUSTOM_DESIGNS.filter(d => category === 'kids' || category === 'seniors' ? d.audience === category : d.category === category && !d.audience)
  .sort((a, b) => Number(!!b.fresh) - Number(!!a.fresh));
/** One category's designs for an age and a gender. Cufflinks are sold with the accessories, and suit any grown man. */
export const designsFor = (category: string, age: Age, gender: 'all' | Gender) => {
  if (age === 'adults') { const edit = EDIT[category]; return edit ? known(gender === 'all' ? edit.all : edit[gender]) : []; }
  const halves: Wearer[] = age === 'kids' ? ['girls', 'boys'] : ['women', 'men'], codes = halves.filter((_, i) => gender === 'all' || (gender === 'women') === (i === 0)).flatMap(w => SHELVES[w].flatMap(x => x.codes));
  return known([...new Set(codes)]).filter(d => d.category === category || (category === 'accessory' && d.category === 'cufflinks'));
};

/** Every render a design should have, and which are still to come (shown to staff, never faked for customers). */
export function missingImages(design: CustomDesign) {
  const out: string[] = [];
  if (!design.images.front) out.push('front view');
  if (!design.images.back) out.push('back view');
  if (design.convertible && !design.convertible.studFront) out.push(`${design.convertible.stateLabels.stud.toLowerCase()}-alone front view`);
  return out;
}

/** In a design GLB, hide or show the detachable element (node named in parts.detachable) for the wear state. */
export function applyWearState(root: { traverse: (fn: (o: { name: string; visible: boolean }) => void) => void }, design: CustomDesign, state: WearState) {
  const name = design.convertible?.parts.detachable; if (!name) return;
  root.traverse(o => { if (o.name === name || o.name.startsWith(name + '_')) o.visible = state === 'full'; });
}

/** The configuration text for one design: the same text keys staff prices and quote requests, wherever the
 *  design is configured (on its own or inside a collection). */
/** The options a design offers with these choices (one offered only with another choice is left out without it). */
export const activeOptions = (design: Pick<CustomDesign, 'options'>, choice: Record<string, string>) =>
  design.options.filter(o => !(o.key === 'dial' && choice.numerals === 'Digital')).filter(o => !o.when || (choice[o.when.key] ?? design.options.find(x => x.key === o.when!.key)?.choices[0]) === o.when.value);
export function designConfiguration(design: CustomDesign, choice: Record<string, string>) {
  return [
    `${design.code} ${design.name}`,
    ...activeOptions(design, choice).flatMap(o => {
      const value = choice[o.key] ?? o.choices[0], face = choice.numerals ?? design.options.find(x => x.key === 'numerals')?.choices[0];
      // the Classic Pavé names its dial and numerals together, in the words its prices were saved under
      const together = design.code === 'W1' && (face === 'Roman numerals' || (face === 'Markers' && choice.dial !== 'Pavé'));
      if (o.key === 'dial' && together) return [`${o.label}: ${value}, ${face === 'Markers' ? 'baguette markers' : face}`];
      if (o.key === 'numerals' && (together || value === o.choices[0])) return [];   // as designed: nothing to add
      return [`${o.label}: ${value}`];
    }),
    design.convertible && `Detachable construction included: wears as ${design.convertible.stateLabels.stud.toLowerCase()} and ${design.convertible.stateLabels.full.toLowerCase()}`,
  ].filter(Boolean).join(' · ');
}
export const defaultChoice = (design: CustomDesign) => Object.fromEntries(design.options.map(o => [o.key, o.choices[0]]));
