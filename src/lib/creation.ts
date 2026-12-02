// "Create your own collection": the customer swipes through every piece the house shows (the Boutique pieces and
// the made-to-order designs) and every gemstone, picks one piece per place and one stone, and the picks become a
// collection of their own, opened like any other (src/components/CollectionView.tsx). No app dependencies.
import type { CustomDesign } from './custom-designs';
import type { CollectionEntry } from './collection-logic';

/** The set places in order (collection-logic's SET_PLACES; the creation test checks they agree). */
export const PLACES = ['necklace', 'earrings', 'ring', 'bracelet', 'watch'];

/** What a Boutique piece needs to join a creation (a subset of BoutiquePiece). */
export type BoutiqueLike = { assetId: string; name: string; category: string; interactiveGlb: string; thumbnail?: string; heroImage?: string; poster?: string };

/** The stone the whole creation is set with. "Diamond" keeps every piece as designed. */
export const CREATION_GEMS = [
  { name: 'Diamond', id: 'stone-diamond', note: 'Every piece as designed' },
  { name: 'Sapphire', id: 'stone-sapphire', note: 'Royal blue' },
  { name: 'Ruby', id: 'stone-ruby', note: 'Pigeon-blood red' },
  { name: 'Emerald', id: 'stone-emerald', note: 'Deep green' },
  { name: 'Amethyst', id: 'stone-amethyst', note: 'Violet' },
  { name: 'Aquamarine', id: 'stone-aquamarine', note: 'Sea blue' },
  { name: 'Morganite', id: 'stone-morganite', note: 'Blush pink' },
] as const;
export const gemPoster = (id: string) => `/ames-engine/${id}/web/poster.webp`;
/** The set's stone choice as the collection options name it ("None" = as designed). */
export const gemChoice = (gem: string) => (gem === 'Diamond' ? 'None' : gem);

const PLACE_NAME: Record<string, string> = { necklace: 'Necklace', earrings: 'Earrings', ring: 'Ring', bracelet: 'Bracelet', watch: 'Watch' };
export const placeName = (category: string) => PLACE_NAME[category] ?? category;

/** A house piece's picture for its card: the studio poster the Boutique tiles use. */
const posterOf = (p: BoutiqueLike) =>
  ['demo-pave-solitaire', 'ames-pear-drop-earrings', 'ames-tennis-bracelet'].includes(p.assetId) ? `/ames-engine/${p.assetId}/web/poster-v2.webp` : p.thumbnail || p.heroImage || p.poster || '';

/** A Boutique piece as a design a collection can hold: its own model and picture, the house metals, and its stones
 *  set in the creation's gemstone (every stone, not only accents: a sapphire tennis bracelet). */
export function boutiqueDesign(p: BoutiqueLike, metal: CustomDesign['options'][number]): CustomDesign {
  return {
    code: p.assetId, name: p.name, category: p.category as CustomDesign['category'], summary: '',
    images: { front: null, back: null }, alt: { front: p.name, back: p.name }, glb: p.interactiveGlb, poster: posterOf(p),
    options: [metal, { key: 'accent', label: 'Stones', choices: ['None', ...CREATION_GEMS.slice(1).map(g => g.name)] }],
  };
}

/** Everything that can go into a creation: the Boutique pieces of a set place, then the made-to-order designs
 *  (pass CUSTOM_DESIGNS); Boutique pieces take the same house metals as the designs. */
export function creationCatalogue(pieces: BoutiqueLike[], designs: CustomDesign[]): CustomDesign[] {
  const metal = designs.flatMap(d => d.options).find(o => o.key === 'metal')!;
  const seen = new Set<string>();
  return [...pieces.filter(p => PLACES.includes(p.category) && p.interactiveGlb).map(p => boutiqueDesign(p, metal)), ...designs]
    .filter(d => !seen.has(d.code) && !!seen.add(d.code));
}
export const isBoutique = (d: CustomDesign) => !!d.poster;

/** One piece per place: choosing a second necklace replaces the first. Returns the new picks and what was replaced. */
export function pickInto(picks: string[], catalogue: CustomDesign[], code: string): { picks: string[]; replaced?: string } {
  if (picks.includes(code)) return { picks: picks.filter(c => c !== code) };
  const place = catalogue.find(d => d.code === code)?.category;
  const replaced = picks.find(c => catalogue.find(d => d.code === c)?.category === place);
  return { picks: [...picks.filter(c => c !== replaced), code], replaced };
}

/** The creation as a collection: the chosen pieces in place order, opening with the chosen stone. */
export function creationEntry(picks: string[], catalogue: CustomDesign[], gem: string, metal?: string): CollectionEntry {
  const order = (c: string) => PLACES.indexOf(catalogue.find(d => d.code === c)?.category ?? '');
  const stone = gem === 'Diamond' ? 'diamonds, as each piece is designed' : `${gem.toLowerCase()}s`;
  return {
    id: 'my-creation', name: 'My creation',
    description: `Your own collection, chosen piece by piece from the Boutique and the made-to-order designs, set with ${stone}. Every piece is made to order for you.`,
    pieces: [...picks].sort((a, b) => order(a) - order(b)),
    defaults: { accent: gemChoice(gem), ...(metal ? { metal } : {}) },
  };
}

/** A creation as a link anyone can open: /app?creation=W1,ames-tennis-bracelet&stone=Sapphire. */
export function creationLink(origin: string, picks: string[], gem: string, metal?: string) {
  const q = new URLSearchParams({ creation: picks.join(','), stone: gem, ...(metal ? { metal } : {}) });
  return `${origin}/app?${q.toString()}`;
}
/** Read a creation back from a link or storage, keeping only pieces the catalogue still has (one per place). */
export function readCreation(search: string, catalogue: CustomDesign[]): { picks: string[]; gem: string; metal?: string } | null {
  const q = new URLSearchParams(search), list = q.get('creation');
  if (list === null) return null;
  let picks: string[] = [];
  for (const code of list.split(',').map(c => c.trim()).filter(Boolean)) if (catalogue.some(d => d.code === code)) picks = pickInto(picks, catalogue, code).picks;
  const gem = CREATION_GEMS.some(g => g.name === q.get('stone')) ? q.get('stone')! : 'Diamond';
  const metal = catalogue.flatMap(d => d.options).find(o => o.key === 'metal')?.choices.find(c => c === q.get('metal'));
  return { picks, gem, ...(metal ? { metal } : {}) };
}
/** The set's stone as the creation's gem ('None' = Diamond). */
export const gemOfChoice = (accent?: string) => (accent && accent !== 'None' && CREATION_GEMS.some(g => g.name === accent) ? accent : 'Diamond');
