// The collections on sale. Each entry is data only: it assembles existing designs by code (custom-designs.ts),
// so the catalogue, the images, the 3D models and the Fitting Registry all stay the single source.
// Add a set by adding an entry: 2 to 4 pieces, optional themed defaults, optional season window.
import { CUSTOM_DESIGNS, type CustomDesign } from './custom-designs';
import { isActive, type CollectionEntry } from './collection-logic';

/** The house sets open as they are described: white gold and natural diamonds (Dec 2026 audit: they opened in the
 *  first choice of each option, silver and moissanite). The customer changes either in Make it yours. */
const HOUSE_FINISH = { metal: '18k white gold', stones: 'Natural diamond' };

export const COLLECTIONS: CollectionEntry[] = [
  {
    id: 'the-house-suite', name: 'The AMES Suite',   // was The House Suite: the jewellery is AMES, HOUSEofAMES the store that sells it (21 Dec 2026); the id keeps old links

    description: 'The statement set: the Classic Pavé watch, the Pavé Bangle, the Rivière Drop and the Cascade Drop earrings. Graduated brilliants and full pavé throughout, made to be worn together.',
    dek: 'For the evenings you will tell stories about. Made to be kept, and one day handed down.',
    pieces: ['W1', 'B2', 'N1', 'E1'],
    defaults: HOUSE_FINISH,
  },
  {
    id: 'the-everyday-suite', name: 'The Everyday Suite',
    description: 'The everyday set: the Square Boutique watch, the Tennis Line, the Solitaire Pendant and the Convertible Studs. Clean single lines of stones that work from morning to evening.',
    dek: 'The pieces you never take off. Close to the skin, closer to the heart.',
    pieces: ['W2', 'B1', 'N2', 'E2'],
    defaults: HOUSE_FINISH,
  },
  // Examples of what the registry allows, as data (not listed until enabled):
  //   { id: 'evening-set', name: 'The Evening Set', description: '…', pieces: ['N1', 'E1'] },
  //   { id: 'sapphire-suite', name: 'The Sapphire Suite', description: '…', pieces: ['W1', 'B1', 'N2', 'E2'], defaults: { accent: 'Sapphire' } },
  //   { id: 'festive-2026', name: 'Festive Edit', description: '…', pieces: ['B1', 'N2', 'E2'], season: { from: '2026-12-01', until: '2027-01-10', label: 'Festive season' } },
];

export const activeCollections = (today = new Date()) => COLLECTIONS.filter(c => isActive(c, today));
export const collectionById = (id: string) => COLLECTIONS.find(c => c.id === id);
export const collectionDesigns = (c: CollectionEntry): CustomDesign[] =>
  c.pieces.map(code => CUSTOM_DESIGNS.find(d => d.code === code)).filter((d): d is CustomDesign => !!d);
/** Heaviest visual first: the scene loads pieces in this order (necklace first, watch last). */
export const LOAD_ORDER: Record<string, number> = { necklace: 0, earrings: 1, ring: 2, bracelet: 3, watch: 4 };
