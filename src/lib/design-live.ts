// The made-to-order designs' Make it yours choices, shown live on the 3D piece: the metal, the accent stones and the
// watch strap, carried on the model URL as the Boutique's pieces carry theirs (?metal= ?gem=&gems=accent ?leather=).
// The order templates' shape choices swap the model itself (designModel). Sizes, lengths and stone sizes go into the
// order; the piece on screen keeps the proportions it was designed in.
import type { CustomDesign } from './custom-designs';
import VARIANTS from './design-variants.json';

/** The shape choices built as their own models (scripts/blender/order/order_to_app.py): cut, claws, pavé, width, face. */
const variants = VARIANTS as Record<string, { keys: string[]; files: Record<string, string> }>;
/** The model for these choices: its own variant when one was built, else the design's default model. */
export function designModel(design: Pick<CustomDesign, 'glb' | 'code'>, choice: Record<string, string>): string | undefined {
  const v = variants[design.code];
  return (v && v.files[v.keys.map(k => choice[k] ?? '').join('|')]) || design.glb || undefined;
}

const METAL: [RegExp, string][] = [[/yellow gold/i, 'gold'], [/rose gold/i, 'rose-gold'], [/white gold/i, 'white-gold'], [/platinum/i, 'palladium']];
/** Every faceted House gemstone a ring's centre or side stones can be, as the studio renders it (Dec 2026: the full
 *  range of the Gemstones page, coloured diamonds first; cabochon-only stones such as pearl, jade and onyx are left
 *  out). Order is the order of the choices. */
export const ACCENT_GEM: Record<string, string> = { Diamond: 'stone-diamond', 'Pink diamond': 'stone-pink-diamond', 'Blue diamond': 'stone-blue-diamond', 'Yellow diamond': 'stone-fancy-color-diamond', 'Green diamond': 'stone-green-diamond', 'Champagne diamond': 'stone-champagne-diamond', 'Black diamond': 'stone-black-diamond', Sapphire: 'stone-sapphire', Ruby: 'stone-ruby', Emerald: 'stone-emerald', 'Pink sapphire': 'stone-pink-sapphire', 'Yellow sapphire': 'stone-yellow-sapphire', 'Padparadscha sapphire': 'stone-padparadscha', 'White sapphire': 'stone-white-sapphire', Tanzanite: 'stone-tanzanite', Amethyst: 'stone-amethyst', Aquamarine: 'stone-aquamarine', Morganite: 'stone-morganite', Tsavorite: 'stone-tsavorite', 'Paraíba tourmaline': 'stone-paraiba', Rubellite: 'stone-rubellite', Tourmaline: 'stone-tourmaline', Spinel: 'stone-spinel', Alexandrite: 'stone-alexandrite', 'London blue topaz': 'stone-london-blue-topaz', Topaz: 'stone-topaz', 'White topaz': 'stone-white-topaz', Citrine: 'stone-citrine', Peridot: 'stone-peridot', Garnet: 'stone-garnet', Kunzite: 'stone-kunzite', Iolite: 'stone-iolite', Zircon: 'stone-zircon', Ametrine: 'stone-ametrine', 'Smoky quartz': 'stone-smoky-quartz', 'Rose quartz': 'stone-rose-quartz' };
/** The ring stone choices, in order. */
export const RING_STONES = Object.keys(ACCENT_GEM);

export function designLiveUrl(design: Pick<CustomDesign, 'glb' | 'category' | 'code'>, choice: Record<string, string>): string {
  const glb = designModel(design, choice);
  if (!glb) return '';
  const q = new URLSearchParams();
  const metal = METAL.find(([r]) => r.test(choice.metal ?? ''))?.[1];
  if (metal) q.set('metal', metal);
  const gem = ACCENT_GEM[choice.accent ?? ''];
  if (gem) { q.set('gem', gem); q.set('gems', 'accent'); }
  // the side stones (halo, pavé, shoulders, the band's row): their own colour; diamond is how they are built
  const side = choice.side && choice.side !== 'Diamond' ? ACCENT_GEM[choice.side] : undefined;
  if (side) q.set('side', side);
  if (design.category === 'watch' && /leather/i.test(choice.strap ?? '')) q.set('leather', 'cognac');
  const s = q.toString();
  return s ? `${glb}${glb.includes('?') ? '&' : '?'}${s}` : glb;
}
