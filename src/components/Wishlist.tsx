'use client';
// The wishlist on the device: the heart on every piece, the price watch that runs when the Boutique opens, the
// news banner, and the Wishlist page (with alerts on WhatsApp, sent by the customer). Logic: src/lib/wishlist.ts.
import { useEffect, useSyncExternalStore } from 'react';
import { useAtelierLanguage } from './AtelierLanguage';
import { clearNews, foldPrices, readWishlist, removePiece, shortConfiguration, toggleWish, versionsOf, whatsappAlertLink, wishId, type Price, type WishItem, type WishKind } from '../lib/wishlist';

const KEY = 'ames-wishlist', EVENT = 'ames-wishlist';
let cachedRaw: string | null = null, cached: WishItem[] = [];
const EMPTY: WishItem[] = [];
function snapshot(): WishItem[] {
  let raw: string | null = null; try { raw = localStorage.getItem(KEY); } catch {}
  if (raw !== cachedRaw) { cachedRaw = raw; cached = readWishlist(raw); }
  return cached;
}
function subscribe(on: () => void) {
  const handler = () => on();
  window.addEventListener(EVENT, handler); window.addEventListener('storage', handler);
  return () => { window.removeEventListener(EVENT, handler); window.removeEventListener('storage', handler); };
}
export function saveWishlist(list: WishItem[]) {
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {}
  window.dispatchEvent(new Event(EVENT));
}
/** The wishlist, shared live by every heart and the Wishlist page. */
export function useWishlist(): WishItem[] { return useSyncExternalStore(subscribe, snapshot, () => EMPTY); }

export const heart = (filled: boolean, size: number) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <path d="M12 20.5s-7.5-4.6-9.3-9.3C1.5 8 3.6 4.5 7.1 4.5c2 0 3.6 1.1 4.9 3 1.3-1.9 2.9-3 4.9-3 3.5 0 5.6 3.5 4.4 6.7-1.8 4.7-9.3 9.3-9.3 9.3z" />
  </svg>
);
/** The heart: a white bubble with a dark-green heart, filled once the piece is on the wishlist. On a piece's page it
 *  saves the piece exactly as customised (each version its own item); on a tile (`whole`) it is filled while any version
 *  is saved, and un-hearting it there removes every version. */
export function WishHeart({ kind, code, name, image, setting, options = '', choice, size = 'title', whole = false }: {
  kind: WishKind; code: string; name: string; image?: string; setting: string; options?: string; choice?: Record<string, string>; size?: 'tile' | 'title'; whole?: boolean;
}) {
  const { t } = useAtelierLanguage();
  const list = useWishlist(), id = wishId(kind, code, options);
  const on = whole ? versionsOf(list, kind, code).length > 0 : list.some(w => w.id === id);
  const px = size === 'tile' ? 36 : 44;
  return (
    <button type="button" aria-pressed={on} aria-label={on ? `${t('Remove from wishlist')}: ${name}` : `${t('Add to wishlist')}: ${name}`} data-wish-heart={id}
      onClick={e => { e.stopPropagation(); saveWishlist(whole && on ? removePiece(list, kind, code) : toggleWish(list, { id, kind, code, name, image, setting, options, choice })); }}
      className="flex shrink-0 items-center justify-center rounded-full shadow-lg transition-transform active:scale-90" style={{ width: px, height: px, background: '#ffffff', color: '#0c3b2e' }}>
      {heart(on, size === 'tile' ? 16 : 19)}
    </button>
  );
}

/** Once per visit, look up the current price of every wishlist piece with a configuration, and record what changed. */
let watched = false;
export function useWishlistPriceWatch() {
  useEffect(() => {
    if (watched) return; watched = true;
    const list = snapshot().filter(w => w.setting && w.options).slice(0, 24);
    if (!list.length) return;
    Promise.all(list.map(w => fetch('/api/configuration-price?' + new URLSearchParams({ piece: w.code, setting: w.setting, options: w.options }), { cache: 'no-store' })
      .then(r => r.ok ? r.json() : Promise.reject()).then(b => [w.id, (b.price ?? null) as Price | null] as const).catch(() => null)))
      .then(results => {
        const fresh = Object.fromEntries(results.filter((r): r is readonly [string, Price | null] => !!r));
        if (!Object.keys(fresh).length) return;
        const { list: next } = foldPrices(snapshot(), fresh);
        if (JSON.stringify(next) !== JSON.stringify(snapshot())) saveWishlist(next);
      });
  }, []);
}

export const money = (p: Price) => new Intl.NumberFormat('en-BW', { style: 'currency', currency: p.currency, maximumFractionDigits: 0 }).format(p.amount);

/** The news, at the top of the Boutique: a wishlist piece newly priced or lowered. */
export function WishlistNews({ onOpen }: { onOpen: () => void }) {
  const { t } = useAtelierLanguage();
  const news = useWishlist().filter(w => w.news);
  if (!news.length) return null;
  const first = news[0];
  const line = news.length === 1
    ? `${t(first.name)} ${first.news === 'priced' ? t('now has a price') : t('has come down in price')}: ${money(first.price!)}`
    : `${news.length} ${t('pieces on your wishlist have new prices')}`;
  return (
    <div role="status" className="mx-auto flex w-[calc(100%-2rem)] max-w-xl items-center gap-3 rounded-2xl px-4 py-3 shadow-xl backdrop-blur-md" data-wishlist-news
      style={{ background: 'color-mix(in srgb, var(--silk-surface, #0b2f26) 88%, transparent)', border: '1px solid rgba(255,255,255,0.28)', color: '#ffffff' }}>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full" style={{ background: '#ffffff', color: '#0c3b2e' }}>{heart(true, 15)}</span>
      <p className="min-w-0 flex-1 text-[13px]">{line}</p>
      <button type="button" onClick={onOpen} className="min-h-9 shrink-0 rounded-full px-4 text-[12px] font-medium" style={{ background: '#ffffff', color: '#0c3b2e' }}>{t('See wishlist')}</button>
    </div>
  );
}

/** The Wishlist page: every hearted piece, its price or "price on request", what changed, and alerts on WhatsApp. */
export function WishlistView({ onOpen }: { onOpen: (w: WishItem) => void }) {
  const { t } = useAtelierLanguage();
  const list = useWishlist();
  // looking at the page is seeing the news: clear it once shown
  useEffect(() => { if (list.some(w => w.news)) { const id = setTimeout(() => saveWishlist(clearNews(snapshot())), 6000); return () => clearTimeout(id); } }, [list]);
  if (!list.length) return (
    <section className="mx-auto max-w-md px-6 pb-10 pt-24 text-center" data-wishlist-empty style={{ color: '#ffffff' }}>
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full" style={{ background: '#ffffff', color: '#0c3b2e' }}>{heart(false, 24)}</span>
      <h2 className="mt-4" style={{ fontFamily: 'var(--font-satoshi)', fontSize: 24 }}>{t('Your wishlist')}</h2>
      <p className="mt-2 text-sm">{t('Tap the heart on any piece to keep it here. We tell you when a piece you love is priced or comes down in price.')}</p>
    </section>
  );
  return (
    <section className="mx-auto w-full max-w-2xl px-4 pb-10 pt-24" data-wishlist style={{ color: '#ffffff' }}>
      <h2 className="text-center" style={{ fontFamily: 'var(--font-satoshi)', fontSize: 24 }}>{t('Your wishlist')}</h2>
      <p className="mt-1 text-center text-[12px]">{list.length} {t(list.length === 1 ? 'piece' : 'pieces')} · {t('kept on this device')}</p>
      <div className="mt-5 grid min-w-0 grid-cols-1 gap-3">
        {list.map(w => (
          <div key={w.id} className="flex min-w-0 items-center gap-3 rounded-2xl p-3" data-wish-item={w.id} style={{ background: 'rgba(255,255,255,0.06)', border: `1px solid ${w.news ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.14)'}` }}>
            <button type="button" onClick={() => onOpen(w)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`${t('Open')} ${w.name}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {w.image ? <img src={w.image} alt="" className="h-16 w-16 shrink-0 rounded-xl object-contain" style={{ background: 'rgba(0,0,0,0.2)' }} /> : <span className="h-16 w-16 shrink-0 rounded-xl" style={{ background: 'rgba(0,0,0,0.2)' }} />}
              <span className="block min-w-0 flex-1">
                <span className="block truncate text-[15px]">{t(w.name)}</span>
                {shortConfiguration(w.options) && <span className="block truncate text-[11px] opacity-80">{shortConfiguration(w.options)}</span>}
                <span className="mt-0.5 block text-[12px]">
                  {w.price ? money(w.price) : t('Price on request')}
                  {w.news && <span className="ml-2 rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ background: '#ffffff', color: '#0c3b2e' }} data-wish-news>{t(w.news === 'priced' ? 'New price' : 'Price down')}</span>}
                </span>
              </span>
            </button>
            <WishHeart kind={w.kind} code={w.code} name={w.name} setting={w.setting} options={w.options} choice={w.choice} size="tile" />
          </div>
        ))}
      </div>
      <a href={whatsappAlertLink(list, typeof location === 'undefined' ? 'https://houseofames.com' : location.origin)} target="_blank" rel="noopener noreferrer" data-wishlist-whatsapp
        className="mx-auto mt-6 flex min-h-12 w-full max-w-sm items-center justify-center gap-2 rounded-full px-5 text-[13px] font-medium" style={{ background: '#ffffff', color: '#0c3b2e' }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-3.3-.8-2.8-1.1-4.5-3.9-4.7-4.1-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.4.6-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.3z" /></svg>
        {t('Get alerts on WhatsApp')}
      </a>
      <p className="mt-2 text-center text-[11px] opacity-80">{t('Opens WhatsApp with a message to the house listing these pieces, for you to send.')}</p>
    </section>
  );
}
