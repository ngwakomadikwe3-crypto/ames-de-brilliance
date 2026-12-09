// The default custom-order designs. One record per design code (W1 W2 B1 B2 N1 N2 E1 E2, and the order templates R1-R10 N3 E3, and the watch roll A1): the catalogue,
// the custom-order flow, the try-on and the future 3D models all refer to these codes.
//
// images: { front, back } are the official renders (public/atelier/designs/<CODE>/, built by
// scripts/build-design-images.mjs). They are each design's visual identity until its GLB exists, and the
// permanent fallback after: if the GLB is missing, fails, or the device cannot run the viewer, these show.
// A render that has not been delivered yet is null and the page says so; it is never cropped or faked.
import manifest from './custom-design-images.json';

export type DesignCode = 'W1' | 'W2' | 'B1' | 'B2' | 'N1' | 'N2' | 'E1' | 'E2' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'R6' | 'R7' | 'R8' | 'R9' | 'R10' | 'N3' | 'E3' | 'A1';
export type DesignImage = { src: string; base: string; width: number; height: number; widths: number[] };
export type DesignOption = { key: string; label: string; choices: string[] };
export type WearState = 'stud' | 'full';

export interface CustomDesign {
  /** A design code, or a Boutique piece's asset id when it joins a creation (src/lib/creation.ts). */
  code: DesignCode | (string & {});
  name: string;
  /** Boutique category key the design appears under. */
  category: 'watch' | 'bracelet' | 'necklace' | 'earrings' | 'ring' | 'accessory';
  /** A Boutique piece's own picture (its tile), shown wherever the design's thumbnail is. */
  poster?: string;
  summary: string;
  images: { front: DesignImage | null; back: DesignImage | null };
  alt: { front: string; back: string };
  /** The design's own 3D model, when built. Until then the renders are the design. */
  glb: string | null;
  options: DesignOption[];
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
export const METAL: DesignOption = { key: 'metal', label: 'Metal', choices: ['925 silver, rhodium plated', '18k white gold', '18k yellow gold', '18k rose gold', 'Platinum'] };
const STONES: DesignOption = { key: 'stones', label: 'Stones', choices: ['Moissanite', 'Natural diamond'] };
const WRIST: DesignOption = { key: 'wrist', label: 'Wrist size', choices: ['Not sure yet', '15 cm', '16 cm', '17 cm', '18 cm', '19 cm', '20 cm', '21 cm'] };
const ACCENT: DesignOption = { key: 'accent', label: 'Accent stones', choices: ['None', 'Sapphire', 'Ruby', 'Emerald'] };
/** The order templates' centre stone, shown live on the piece (the centre stone's node is named "... accent"). */
const CENTRE_STONE: DesignOption = { key: 'accent', label: 'Centre stone', choices: ['Diamond', 'Sapphire', 'Ruby', 'Emerald'] };
/** The colour of the stones around the centre (halo, pavé, shoulders, a band's row), shown live on the piece. */
const SIDE_STONES: DesignOption = { key: 'side', label: 'Side stone colour', choices: ['Diamond', 'Sapphire', 'Ruby', 'Emerald'] };
const STONE_COLOUR: DesignOption = { ...SIDE_STONES, label: 'Stone colour' };
const RING_SIZE: DesignOption = { key: 'size', label: 'Ring size (UK/SA)', choices: ['Not sure yet', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'] };
const CENTRE_CUT: DesignOption = { key: 'cut', label: 'Centre cut', choices: ['Round', 'Oval', 'Cushion', 'Princess', 'Emerald', 'Pear', 'Marquise'] };
/** The seven order-template pieces (scripts/blender/order): built on Blender + JewelCraft to casting rules and
 *  exported for the app by order_to_app.py. No studio renders yet: the 3D piece and its tile are the design. */
const tmpl = (code: DesignCode, file: string) => ({ images: { front: img(code, 'front'), back: img(code, 'back') }, glb: `/atelier/designs/${code}/${code}-${file}.glb` });

export const CUSTOM_DESIGNS: CustomDesign[] = [
  {
    code: 'W1', name: 'The Classic Pavé', category: 'watch',
    summary: 'Round iced watch: graduated brilliants around the bezel, a white lacquer dial with black Roman numerals under polished hands, a date window at 3 o’clock, and a bracelet of polished centre links that flows from the case.',
    images: { front: img('W1', 'front'), back: img('W1', 'back') },
    alt: { front: 'The Classic Pavé watch — front view, diamond bezel and Roman numeral dial on emerald silk', back: 'The Classic Pavé watch — back view, case back and bracelet links on emerald silk' },
    glb: "/atelier/designs/W1/W1-classic-pave-watch.glb",
    options: [METAL, { key: 'case', label: 'Case', choices: ['40 mm', '42 mm', '44 mm'] }, { key: 'dial', label: 'Dial', choices: ['White lacquer, Roman numerals', 'White lacquer, baguette markers', 'Pavé, Roman numerals'] },
      { key: 'strap', label: 'Strap', choices: ['Iced bracelet', 'Leather strap'] }, WRIST, STONES, ACCENT],
  },
  {
    code: 'W2', name: 'The Square Boutique', category: 'watch',
    summary: 'Square iced watch: a braided pavé frame around a white lacquer dial with black Roman numerals, stones down the case sides and around the crown.',
    images: { front: img('W2', 'front'), back: img('W2', 'back') },
    alt: { front: 'The Square Boutique watch — front view, braided pavé frame and Roman numeral dial on emerald silk', back: 'The Square Boutique watch — back view, case back and pavé case sides on emerald silk' },
    glb: "/atelier/designs/W2/W2-square-boutique-watch.glb",
    options: [METAL, { key: 'case', label: 'Case', choices: ['34 mm', '38 mm'] }, { key: 'frame', label: 'Frame', choices: ['Braided pavé', 'Plain pavé'] },
      { key: 'strap', label: 'Strap', choices: ['Iced bracelet', 'Leather strap'] }, WRIST, STONES, ACCENT],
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
      { key: 'centre', label: 'Centre size', choices: ['0.5 ct', '0.75 ct', '1 ct', '1.5 ct', '2 ct', '3 ct'] }, { key: 'setting', label: 'Setting', choices: ['Four prongs', 'Six prongs', 'Halo'] }, STONES, ACCENT],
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
    options: [METAL, RING_SIZE, { key: 'width', label: 'Width', choices: ['4 mm', '3 mm', '5 mm', '6 mm'] }, { key: 'count', label: 'Diamonds', choices: ['None', 'Five', 'Nine'] }, STONE_COLOUR, { key: 'engrave', label: 'Inside engraving', choices: ['None', 'Initials', 'A date'] }],
  },
  {
    code: 'R5', name: 'The Signet', category: 'ring', ...tmpl('R5', 'signet-ring'),
    summary: 'A diamond signet: a centre stone ringed by a halo of pavé, set into a polished face that flares into tapered shoulders.',
    alt: { front: 'The Signet ring — a centre diamond in a pavé halo on a polished oval face', back: 'The Signet ring — the shoulders and band' },
    options: [METAL, RING_SIZE, { key: 'face', label: 'Face', choices: ['Oval', 'Round', 'Cushion'] }, { key: 'count', label: 'Number of stones', choices: ['Centre and halo', 'Centre stone only'] }, { key: 'engrave', label: 'Inside engraving', choices: ['None', 'Initials', 'A crest'] }, STONES, CENTRE_STONE, SIDE_STONES],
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
    code: 'A1', name: 'The Watch Roll', category: 'accessory', ...tmpl('A1', 'watch-roll-cognac-1'),
    summary: 'A cylindrical leather travel roll for your watches: saddle-stitched by hand, a snap tab, a suede lining and a soft pillow for each watch. Tap it to open the lid.',
    alt: { front: 'The Watch Roll — a leather watch roll with saddle stitching and a snap tab', back: 'The Watch Roll — open, the suede pillows for the watches' },
    options: [{ key: 'colour', label: 'Leather', choices: ['Cognac', 'Black', 'Burgundy', 'Navy', 'Emerald', 'Cream'] }, { key: 'watches', label: 'Watches it holds', choices: ['One watch', 'Two watches', 'Three watches', 'Four watches'] }],
  },
  {
    code: 'N3', name: 'The Solitaire Charm', category: 'necklace', ...tmpl('N3', 'solitaire-charm'),
    summary: 'A single stone in four round claws hung from a polished bail: wear it on your own chain or ours.',
    alt: { front: 'The Solitaire Charm — one stone in four claws under a bail', back: 'The Solitaire Charm — the gallery and bail from behind' },
    options: [METAL, CENTRE_CUT, { key: 'centre', label: 'Centre size', choices: ['0.5 ct', '1 ct', '1.5 ct', '2 ct', '3 ct'] }, { key: 'chain', label: 'Chain', choices: ['No chain', '40 cm', '45 cm', '50 cm'] }, STONES, CENTRE_STONE],
  },
  {
    code: 'E3', name: 'The Solitaire Stud', category: 'earrings', ...tmpl('E3', 'solitaire-stud'),
    summary: 'A pair of solitaire studs, each stone in four round claws on a solder pad, with a post and butterfly back.',
    alt: { front: 'The Solitaire Stud — a stone in four claws', back: 'The Solitaire Stud — the pad and post' },
    options: [METAL, { key: 'centre', label: 'Stone size', choices: ['0.25 ct each', '0.5 ct each', '0.75 ct each', '1 ct each'] }, { key: 'back', label: 'Earring back', choices: ['Push back', 'Screw back'] }, STONES, CENTRE_STONE],
  },
];

export const designByCode = (code: string) => CUSTOM_DESIGNS.find(d => d.code === code.toUpperCase());
export const designsInCategory = (category: string) => CUSTOM_DESIGNS.filter(d => d.category === category);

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
export function designConfiguration(design: CustomDesign, choice: Record<string, string>) {
  return [
    `${design.code} ${design.name}`,
    ...design.options.map(o => `${o.label}: ${choice[o.key] ?? o.choices[0]}`),
    design.convertible && `Detachable construction included: wears as ${design.convertible.stateLabels.stud.toLowerCase()} and ${design.convertible.stateLabels.full.toLowerCase()}`,
  ].filter(Boolean).join(' · ');
}
export const defaultChoice = (design: CustomDesign) => Object.fromEntries(design.options.map(o => [o.key, o.choices[0]]));
