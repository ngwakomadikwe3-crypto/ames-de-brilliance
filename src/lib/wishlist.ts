import { configurationWords } from './choice-words';
// The wishlist: pieces a customer hearts, kept on their device (no account needed), each with the configuration it
// was hearted in and the last price seen for it, so the app can say when a piece is newly priced or its price falls.
// Dependency-free (the tests import it directly).

export type Price = { currency: string; amount: number };
export type WishKind = 'design' | 'piece';
export interface WishItem {
  id: string;                        // 'design:R7' as shown, 'design:R7#1a2b3c4d' for one configuration of it
  kind: WishKind;
  code: string;                      // the design code or the Boutique piece's asset id
  name: string;
  image?: string;
  setting: string;                   // ring, necklace, … (the price service's setting)
  options: string;                   // the configuration line it was hearted in ('' = as shown)
  choice?: Record<string, string>;   // a design's choices, to open it as it was hearted
  price: Price | null;               // the last price seen
  news?: 'priced' | 'lowered';       // a change the customer has not seen yet
  savedAt: string;
}
export const WISH_MAX = 60;
/** A short, stable tag for a configuration line (FNV-1a), so each customised version is its own wishlist item. */
const tag = (options: string) => { let h = 0x811c9dc5; for (let i = 0; i < options.length; i++) { h ^= options.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); };
/** The id of a piece as shown ('design:R7'), or of one configuration of it ('design:R7#…'): every customised version a
 *  customer hearts is kept on its own, and changing the choices afterwards never rewrites a saved one. */
export const wishId = (kind: WishKind, code: string, options = '') => `${kind}:${code}${options ? '#' + tag(options) : ''}`;
/** Every saved version of one piece. */
export const versionsOf = (list: WishItem[], kind: WishKind, code: string) => list.filter(w => w.kind === kind && w.code === code);
/** Un-heart a piece altogether (the heart on its tile): every saved version goes. */
export const removePiece = (list: WishItem[], kind: WishKind, code: string) => list.filter(w => !(w.kind === kind && w.code === code));

/** Heart or un-heart one version (newest first). */
export function toggleWish(list: WishItem[], item: Omit<WishItem, 'savedAt' | 'price'> & { price?: Price | null }, now = new Date()): WishItem[] {
  if (list.some(w => w.id === item.id)) return list.filter(w => w.id !== item.id);
  return [{ ...item, price: item.price ?? null, savedAt: now.toISOString() }, ...list].slice(0, WISH_MAX);
}
/** Keep the configuration current while a hearted piece is open (its choices change), without moving it. */
export function updateWish(list: WishItem[], id: string, patch: Partial<Pick<WishItem, 'options' | 'choice' | 'image'>>): WishItem[] {
  return list.map(w => w.id === id && (patch.options !== w.options || JSON.stringify(patch.choice) !== JSON.stringify(w.choice)) ? { ...w, ...patch, ...(patch.options !== w.options ? { price: null, news: undefined } : {}) } : w);
}

const isPrice = (p: unknown): p is Price => !!p && typeof p === 'object' && typeof (p as Price).currency === 'string' && Number.isFinite((p as Price).amount) && (p as Price).amount > 0;
/** The wishlist from storage: only well-formed items, at most WISH_MAX. */
export function readWishlist(json: string | null): WishItem[] {
  try {
    const raw = JSON.parse(json ?? '[]') as unknown;
    if (!Array.isArray(raw)) return [];
    return raw.flatMap((w): WishItem[] => {
      if (!w || typeof w !== 'object' || (w.kind !== 'design' && w.kind !== 'piece') || typeof w.code !== 'string' || typeof w.name !== 'string') return [];
      const choice = w.choice && typeof w.choice === 'object' ? Object.fromEntries(Object.entries(w.choice).filter(([, v]) => typeof v === 'string')) as Record<string, string> : undefined;
      const options = typeof w.options === 'string' ? w.options.slice(0, 600) : '';
      return [{ id: wishId(w.kind, w.code, options), kind: w.kind, code: w.code.slice(0, 80), name: w.name.slice(0, 120), image: typeof w.image === 'string' ? w.image : undefined,
        setting: typeof w.setting === 'string' ? w.setting : '', options,
        ...(choice ? { choice } : {}), price: isPrice(w.price) ? w.price : null, ...(w.news === 'priced' || w.news === 'lowered' ? { news: w.news } : {}), savedAt: String(w.savedAt ?? '') }];
    }).filter((w, i, all) => all.findIndex(x => x.id === w.id) === i).slice(0, WISH_MAX);
  } catch { return []; }
}

/** Fold freshly fetched prices in: a piece with no price that now has one is 'priced'; a price that fell, in the
 *  same currency, is 'lowered'. A price that rose or vanished is recorded quietly. Returns the new list and the news. */
export function foldPrices(list: WishItem[], fresh: Record<string, Price | null>): { list: WishItem[]; news: WishItem[] } {
  const news: WishItem[] = [];
  const next = list.map(w => {
    if (!(w.id in fresh)) return w;
    const now = fresh[w.id], was = w.price;
    let change: WishItem['news'];
    if (now && !was) change = 'priced';
    else if (now && was && now.currency === was.currency && now.amount < was.amount) change = 'lowered';
    const item = { ...w, price: now, ...(change ? { news: change } : {}) };
    if (change) news.push(item);
    return item;
  });
  return { list: next, news };
}
/** The customer has looked: clear the news. */
export const clearNews = (list: WishItem[]): WishItem[] => list.map(w => { const rest = { ...w }; delete rest.news; return rest; });

/** A link that opens the piece as it was hearted: /app?design=R7&choice={…} or /app?piece=asset-id&choice={…}. */
export function wishLink(origin: string, w: Pick<WishItem, 'kind' | 'code' | 'choice'>): string {
  const choice: Record<string, string> = w.choice && Object.keys(w.choice).length ? { choice: JSON.stringify(w.choice) } : {};
  const q = new URLSearchParams(w.kind === 'design' ? { design: w.code, ...choice } : { piece: w.code, ...choice });
  return `${origin}/app?${q.toString()}`;
}
/** A design's choices from a link, kept only where the design offers that choice. */
export function readChoice(raw: string | null, options: { key: string; choices: string[] }[]): Record<string, string> {
  if (!raw || raw.length > 2000) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return Object.fromEntries(options.flatMap(o => typeof parsed?.[o.key] === 'string' && o.choices.includes(parsed[o.key] as string) ? [[o.key, parsed[o.key] as string]] : []));
  } catch { return {}; }
}

/** A Boutique piece's choices from a link or the wishlist: short strings only (the piece checks each one itself). */
export function readPieceChoice(raw: string | null): Record<string, string> {
  if (!raw || raw.length > 2000) return {};
  try { const parsed = JSON.parse(raw) as Record<string, unknown>; return Object.fromEntries(Object.entries(parsed ?? {}).filter(([k, v]) => typeof v === 'string' && k.length <= 40 && v.length <= 80).slice(0, 20)) as Record<string, string>; }
  catch { return {}; }
}

/** The choices a customer reads, from a configuration line: "R7 The Trilogy · Metal: 18k rose gold · Ring size: Not sure
 *  yet · Centre cut: Oval" → "18k rose gold · Oval" (the design's own code and name, undecided choices and 'None' left out). */
export function shortConfiguration(configuration: string, max = 5): string {
  const parts = configuration.split(' · ').map(p => p.trim()).filter((p, i) => p && !(i === 0 && /^[A-Z]{1,3}\d+\b/.test(p)))
    .map(p => (p.includes(': ') ? [p.slice(0, p.indexOf(': ')), p.slice(p.indexOf(': ') + 2)] : ['', p]) as [string, string]);
  return configurationWords(parts, max).join(' · ');   // "Emerald cut", "Four claws", "Size N": each choice reads on its own
}

export const HOUSE_WHATSAPP = '26772839152';
/** A WhatsApp message to the house, written for the customer to send: please tell me when these are priced or change. */
export function whatsappAlertLink(list: WishItem[], origin: string): string {
  const lines = list.slice(0, 15).map(w => { const short = shortConfiguration(w.options); return `• ${w.name}${short ? ` (${short})` : ''}: ${wishLink(origin, w)}`; });
  const text = `Hello AMES, please tell me when these pieces on my wishlist are priced or their price changes:\n${lines.join('\n')}`;
  return `https://wa.me/${HOUSE_WHATSAPP}?text=${encodeURIComponent(text)}`;
}
