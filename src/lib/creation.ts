// "Create your own collection": the customer swipes through every piece the house shows (the Boutique pieces and
// the made-to-order designs) and every gemstone, picks one piece per place and one stone, and the picks become a
// collection of their own, opened like any other (src/components/CollectionView.tsx). No app dependencies.
import type { CustomDesign } from './custom-designs';
import type { CollectionEntry } from './collection-logic';
import { HOUSE_STONES, STONES_WITHOUT_CARD } from './house-stones';

/** The set places in order (collection-logic's SET_PLACES; the creation test checks they agree). */
export const PLACES = ['necklace', 'earrings', 'ring', 'bracelet', 'watch', 'accessory'];

/** What a Boutique piece needs to join a creation (a subset of BoutiquePiece). */
export type BoutiqueLike = { assetId: string; name: string; category: string; interactiveGlb: string; thumbnail?: string; heroImage?: string; poster?: string };

/** The stone the whole creation is set with: every house stone (Dec 2026, the full range rings offer). "Diamond"
 *  keeps every piece as designed. card: whether the Gemstones carousel has the stone's studio picture. */
const NOTES: Record<string, string> = { Diamond: 'Every piece as designed', Sapphire: 'Royal blue', Ruby: 'Pigeon-blood red', Emerald: 'Deep green',
  Amethyst: 'Violet', Aquamarine: 'Sea blue', Morganite: 'Blush pink' };
export const CREATION_GEMS = HOUSE_STONES.map(g => ({ name: g.name, id: g.id, note: NOTES[g.name] ?? 'Gemstone', card: !STONES_WITHOUT_CARD.has(g.id) }));
export const gemPoster = (id: string) => `/ames-engine/${id}/web/poster.webp`;
/** The set's stone choice as the collection options name it ("None" = as designed). */
export const gemChoice = (gem: string) => (gem === 'Diamond' ? 'None' : gem);

const PLACE_NAME: Record<string, string> = { necklace: 'Necklace', earrings: 'Earrings', ring: 'Ring', bracelet: 'Bracelet', watch: 'Watch', accessory: 'Accessory' };
export const placeName = (category: string) => PLACE_NAME[category] ?? category;

/** A house piece's picture for its card: the studio poster the Boutique tiles use. */
const posterOf = (p: BoutiqueLike) =>
  p.assetId === 'demo-pave-solitaire' ? '/ames-engine/demo-pave-solitaire/web/poster-feature-v5.webp'   // the blue stone it is shown with (Dec 2026)
  : ['ames-pear-drop-earrings', 'ames-tennis-bracelet'].includes(p.assetId) ? `/ames-engine/${p.assetId}/web/poster-v2.webp` : p.thumbnail || p.heroImage || p.poster || '';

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
  // a Boutique accessory (the leather watch roll) joins as the made-to-order Watch Roll, with its own leathers and
  // sizes, never as a piece with metals and stones
  return [...pieces.filter(p => PLACES.includes(p.category) && p.category !== 'accessory' && p.interactiveGlb).map(p => boutiqueDesign(p, metal)), ...designs]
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

/** A customer's own collection as it is kept and shared: the pieces, the stone and metal for the whole set, its
 *  name, and each piece's own choices (a ring's size, one piece in another stone). */
export type CreationData = { picks: string[]; gem: string; metal?: string; name?: string; choices?: Record<string, Record<string, string>> };
export const NAME_MAX = 48;
const cleanName = (name?: string | null) => (name ?? '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);

/** The creation as a collection: the chosen pieces in place order, opening with the chosen stone and its own name. */
export function creationEntry(picks: string[], catalogue: CustomDesign[], gem: string, metal?: string, extra: Pick<CreationData, 'name' | 'choices'> = {}): CollectionEntry {
  const order = (c: string) => PLACES.indexOf(catalogue.find(d => d.code === c)?.category ?? '');
  const stone = gem === 'Diamond' ? 'diamonds, as each piece is designed' : /z$/.test(gem) ? gem.toLowerCase() : `${gem.toLowerCase()}s`;
  return {
    id: 'my-creation', name: cleanName(extra.name) || 'My creation',
    description: `Your own collection, chosen piece by piece from the Boutique and the made-to-order designs, set with ${stone}. Every piece is made to order for you.`,
    pieces: [...picks].sort((a, b) => order(a) - order(b)),
    // natural diamonds where a piece offers the choice, as the description says; the stone colours the accents
    defaults: { accent: gemChoice(gem), stones: 'Natural diamond', ...(metal ? { metal } : {}) },
    ...(extra.choices && Object.keys(extra.choices).length ? { overrides: extra.choices } : {}),
  };
}

/** A creation as a link anyone can open: /app?creation=W1,ames-tennis-bracelet&stone=Sapphire&name=…&choices={…}. */
export function creationLink(origin: string, picks: string[], gem: string, metal?: string, extra: Pick<CreationData, 'name' | 'choices'> = {}) {
  const name = cleanName(extra.name), choices = extra.choices && Object.keys(extra.choices).length ? JSON.stringify(extra.choices) : '';
  const q = new URLSearchParams({ creation: picks.join(','), stone: gem, ...(metal ? { metal } : {}), ...(name ? { name } : {}), ...(choices ? { choices } : {}) });
  return `${origin}/app?${q.toString()}`;
}
/** Each piece's own choices from a link: only pieces in the creation, only text values, a handful of keys. */
function readChoices(raw: string | null, picks: string[]): Record<string, Record<string, string>> | undefined {
  if (!raw || raw.length > 4000) return undefined;
  try {
    const parsed = JSON.parse(raw) as unknown, out: Record<string, Record<string, string>> = {};
    if (!parsed || typeof parsed !== 'object') return undefined;
    for (const [code, own] of Object.entries(parsed as Record<string, unknown>)) {
      if (!picks.includes(code) || !own || typeof own !== 'object') continue;
      const kept = Object.entries(own as Record<string, unknown>).filter(([k, v]) => typeof v === 'string' && k.length < 32 && v.length < 80).slice(0, 16);
      if (kept.length) out[code] = Object.fromEntries(kept) as Record<string, string>;
    }
    return Object.keys(out).length ? out : undefined;
  } catch { return undefined; }
}
/** Read a creation back from a link or storage, keeping only pieces the catalogue still has (one per place). */
export function readCreation(search: string, catalogue: CustomDesign[]): CreationData | null {
  const q = new URLSearchParams(search), list = q.get('creation');
  if (list === null) return null;
  let picks: string[] = [];
  for (const code of list.split(',').map(c => c.trim()).filter(Boolean)) if (catalogue.some(d => d.code === code)) picks = pickInto(picks, catalogue, code).picks;
  const gem = CREATION_GEMS.some(g => g.name === q.get('stone')) ? q.get('stone')! : 'Diamond';
  const metal = catalogue.flatMap(d => d.options).find(o => o.key === 'metal')?.choices.find(c => c === q.get('metal'));
  const name = cleanName(q.get('name')), choices = readChoices(q.get('choices'), picks);
  return { picks, gem, ...(metal ? { metal } : {}), ...(name ? { name } : {}), ...(choices ? { choices } : {}) };
}

/** "My collections": the customer's saved collections on this device, newest first. */
export type SavedCollection = CreationData & { id: string; name: string; savedAt: string };
export const SAVED_MAX = 12;
/** Save (or update, by id) a collection; an unnamed one is called after how many there are. */
export function saveCollection(list: SavedCollection[], c: CreationData & { id?: string }, now = new Date()): { list: SavedCollection[]; saved: SavedCollection } {
  const id = c.id || `c${now.getTime().toString(36)}`;
  const name = cleanName(c.name) || `My collection ${list.filter(x => x.id !== id).length + 1}`;
  const saved: SavedCollection = { picks: c.picks, gem: c.gem, ...(c.metal ? { metal: c.metal } : {}), ...(c.choices && Object.keys(c.choices).length ? { choices: c.choices } : {}), id, name, savedAt: now.toISOString() };
  return { list: [saved, ...list.filter(x => x.id !== id)].slice(0, SAVED_MAX), saved };
}
export const removeCollection = (list: SavedCollection[], id: string) => list.filter(x => x.id !== id);
/** Saved collections from storage, keeping only pieces the catalogue still has. */
export function readSaved(json: string | null, catalogue: CustomDesign[]): SavedCollection[] {
  try {
    const raw = JSON.parse(json ?? '[]') as unknown;
    if (!Array.isArray(raw)) return [];
    return raw.flatMap(x => {
      if (!x || typeof x !== 'object' || typeof x.id !== 'string' || !Array.isArray(x.picks)) return [];
      const q = new URLSearchParams({ creation: x.picks.join(','), stone: String(x.gem ?? ''), metal: String(x.metal ?? ''), name: String(x.name ?? ''), choices: x.choices ? JSON.stringify(x.choices) : '' });
      const c = readCreation('?' + q, catalogue);
      return c && c.picks.length ? [{ ...c, id: x.id.slice(0, 32), name: c.name || 'My collection', savedAt: String(x.savedAt ?? '') }] : [];
    }).slice(0, SAVED_MAX);
  } catch { return []; }
}

/** The set's stone as the creation's gem ('None' = Diamond). */
export const gemOfChoice = (accent?: string) => (accent && accent !== 'None' && CREATION_GEMS.some(g => g.name === accent) ? accent : 'Diamond');
