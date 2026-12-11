// What SAME may know about the customer it is talking to (Dec 2026): what they have kept on this device: the
// wishlist (with the choices they made) and their saved collections. Sent with each question, so SAME can say
// "the rose-gold Trilogy on your wishlist…" or suggest the piece a set is missing. Dependency-free.
import { readWishlist, shortConfiguration } from './wishlist';

export const CONTEXT_MAX = 1200;
const clean = (s: string) => s.replace(/[\u0000-\u001f\u007f[\]{}<>]/g, ' ').replace(/\s+/g, ' ').trim();

export function sameContext(wishlistJson: string | null, savedJson: string | null): string {
  const lines: string[] = [];
  const wish = readWishlist(wishlistJson).slice(0, 8);
  if (wish.length) lines.push('Wishlist: ' + wish.map(w => { const c = shortConfiguration(w.options, 4); return clean(`${w.name}${c ? ` (${c})` : ''}${w.price ? `, ${w.price.currency} ${w.price.amount}` : ''}`); }).join('; '));
  try {
    const saved = JSON.parse(savedJson ?? '[]') as unknown;
    if (Array.isArray(saved) && saved.length) lines.push('Saved collections: ' + saved.slice(0, 4).flatMap(c => c && typeof c === 'object' && typeof c.name === 'string' && Array.isArray(c.picks)
      ? [clean(`${c.name}: ${c.picks.slice(0, 6).join(', ')}${typeof c.gem === 'string' && c.gem !== 'Diamond' ? `, in ${c.gem}` : ''}`)] : []).join('; '));
  } catch { /* nothing saved */ }
  return lines.join('. ').slice(0, CONTEXT_MAX);
}
/** The context as it is accepted from the browser: text only, short, no markup. */
export const acceptContext = (raw: unknown): string => typeof raw === 'string' ? clean(raw).slice(0, CONTEXT_MAX) : '';
