// The made-to-order designs' Make it yours choices, shown live on the 3D piece: the metal, the accent stones and the
// watch strap, carried on the model URL as the Boutique's pieces carry theirs (?metal= ?gem=&gems=accent ?leather=).
// Sizes, lengths and stone sizes go into the order; the piece on screen keeps the proportions it was designed in.
import type { CustomDesign } from './custom-designs';

const METAL: [RegExp, string][] = [[/yellow gold/i, 'gold'], [/rose gold/i, 'rose-gold'], [/white gold/i, 'white-gold'], [/platinum/i, 'palladium']];
/** The accents as the house gemstones the studio renders (ruby: the red of the house red diamond, until a ruby joins). */
export const ACCENT_GEM: Record<string, string> = { Diamond: 'stone-diamond', Sapphire: 'stone-sapphire', Ruby: 'stone-red-diamond', Emerald: 'stone-emerald' };

export function designLiveUrl(design: Pick<CustomDesign, 'glb' | 'category'>, choice: Record<string, string>): string {
  if (!design.glb) return '';
  const q = new URLSearchParams();
  const metal = METAL.find(([r]) => r.test(choice.metal ?? ''))?.[1];
  if (metal) q.set('metal', metal);
  const gem = ACCENT_GEM[choice.accent ?? ''];
  if (gem) { q.set('gem', gem); q.set('gems', 'accent'); }
  if (design.category === 'watch' && /leather/i.test(choice.strap ?? '')) q.set('leather', 'cognac');
  const s = q.toString();
  return s ? `${design.glb}${design.glb.includes('?') ? '&' : '?'}${s}` : design.glb;
}
