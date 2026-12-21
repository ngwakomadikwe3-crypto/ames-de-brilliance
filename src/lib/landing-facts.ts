// The numbers the landing page states, worked out from the same data the app shows, so they stay true as the
// catalogue grows: the pieces a customer can make their own, the collections, and the gemstones.
import { CUSTOM_DESIGNS } from './custom-designs';
import { activeCollections, collectionDesigns } from './collections';
import registry from './house-gemstones.json';
import { LOOSE_LIBRARY } from './gem-gallery-list';

/** The Boutique's house pieces that open "Make it yours" (EngineBoutiquePanel: the ring, and these four). */
export const CUSTOMISABLE_HOUSE_PIECES = ['demo-pave-solitaire', 'ames-iced-watch', 'ames-pear-drop-earrings', 'ames-pear-fringe-necklace', 'ames-tennis-bracelet'] as const;
/** House gemstones the Gemstones tab shows as loose only (EngineCataloguePanel existingLooseIds). */
const LOOSE_ONLY_HOUSE = ['stone-paraiba-tourmaline', 'stone-tsavorite-garnet', 'stone-demantoid-garnet'];

export function landingFacts(today = new Date()) {
  const houseStones = registry as { id: string }[];
  const collections = activeCollections(today).map(c => ({
    id: c.id, name: c.name, description: c.description, metal: c.defaults?.metal,
    pieces: collectionDesigns(c).map(d => ({ code: d.code, name: d.name, category: d.category })),
  }));
  return {
    customisable: CUSTOMISABLE_HOUSE_PIECES.length + CUSTOM_DESIGNS.length,
    houseDesigns: CUSTOM_DESIGNS.length,
    collections,
    gemstones: houseStones.length + LOOSE_LIBRARY.length,
    settable: houseStones.filter(s => !LOOSE_ONLY_HOUSE.includes(s.id)).length,
  };
}

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
/** Small numbers in words at the start of a sentence, as the house writes them. */
export const inWords = (n: number) => WORDS[n] ?? String(n);
