// Live try-on: point the phone's camera at your wrist and the watch sits on it, with the other watches in a strip
// along the bottom to swap between (the owner's reference, Dec 2026). Watches and bracelets, worn on the wrist.
// This is the only try-on in the app: the earlier 3D-hand and portrait try-ons stay off (src/lib/try-on.ts).
import housePieces from './boutique-house-pieces.json';
import { CUSTOM_DESIGNS } from './custom-designs';

export const LIVE_TRY_ON_ENABLED = false;   // off: the owner judged it not good enough (Dec 2026)

/** Pieces worn on the wrist: the live try-on handles these. */
export const LIVE_TRY_ON_CATEGORIES = ['watch', 'bracelet'] as const;
export type LiveCategory = (typeof LIVE_TRY_ON_CATEGORIES)[number];

export type LivePiece = { id: string; name: string; glb: string; image: string | null; category: LiveCategory };

export function liveTryOnFor(category: string): category is LiveCategory {
  return LIVE_TRY_ON_ENABLED && (LIVE_TRY_ON_CATEGORIES as readonly string[]).includes(category);
}

type House = { assetId: string; category: string; name: string; interactiveGlb?: string; thumbnail?: string; poster?: string };

/** Every watch (or bracelet) in the app, for the strip: the house pieces first, then the made-to-order designs. */
export function livePieces(category: LiveCategory): LivePiece[] {
  const out: LivePiece[] = [];
  for (const p of housePieces as House[]) {
    if (p.category !== category || !p.interactiveGlb) continue;
    out.push({ id: p.assetId, name: p.name, glb: p.interactiveGlb, image: p.thumbnail ?? p.poster ?? null, category });
  }
  if (category === 'watch') {
    // the iced watch's other case shapes (the Gemstones catalogue's watches)
    out.push({ id: 'ames-iced-watch-rect', name: 'AMES iced watch, rectangular', glb: '/ames-engine/ames-iced-watch/web/watch-gem-rect-v2.glb', image: '/atelier/live/iced-watch-rect.webp', category });
    out.push({ id: 'ames-iced-watch-slim', name: 'AMES iced watch, slim', glb: '/ames-engine/ames-iced-watch/web/watch-gem-slim-v2.glb', image: '/atelier/live/iced-watch-slim.webp', category });
  }
  for (const d of CUSTOM_DESIGNS) {
    if (d.category !== category || !d.glb) continue;
    out.push({ id: d.code, name: d.name, glb: d.glb, image: `/atelier/designs/${d.code}/tile-v3.webp`, category });
  }
  const seen = new Set<string>();
  return out.filter(p => !seen.has(p.glb) && seen.add(p.glb));
}
