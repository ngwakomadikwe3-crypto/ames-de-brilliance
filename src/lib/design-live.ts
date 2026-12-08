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
/** The accents as the house gemstones the studio renders (ruby: the red of the house red diamond, until a ruby joins). */
export const ACCENT_GEM: Record<string, string> = { Diamond: 'stone-diamond', Sapphire: 'stone-sapphire', Ruby: 'stone-ruby', Emerald: 'stone-emerald' };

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
