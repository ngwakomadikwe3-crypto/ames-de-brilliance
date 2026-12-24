'use client';
// The hearts of everyone, for each section's hero (src/lib/hearts.ts), and this device's own, sent a moment after they
// change. The wishlist itself stays on the device: only the piece codes are counted.
import { useEffect, useSyncExternalStore } from 'react';
import { cleanHearts, type Hearts } from '../lib/hearts';
import { useWishlist } from './Wishlist';

let hearts: Hearts = {}, asked = false; const heard = new Set<() => void>(), NONE: Hearts = {};
const tell = () => heard.forEach(f => f());
/** How many devices have hearted each piece; empty until known, so the page never waits for it. */
export function useHearts(): Hearts {
  useEffect(() => { if (asked) return; asked = true; fetch('/api/hearts').then(r => (r.ok ? r.json() : null)).then(b => { if (b?.hearts) { hearts = b.hearts as Hearts; tell(); } }).catch(() => {}); }, []);
  return useSyncExternalStore(f => { heard.add(f); return () => heard.delete(f); }, () => hearts, () => NONE);
}

// Gemstones have hearts too (they are not things to order, so they are not on the wishlist).
const GEMS = 'ames-gem-hearts', EMPTY: string[] = []; let raw: string | null = null, gems: string[] = EMPTY; const gemHeard = new Set<() => void>();
const readGems = () => { let now: string | null = null; try { now = localStorage.getItem(GEMS); } catch {} if (now !== raw) { raw = now; try { gems = cleanHearts(JSON.parse(now ?? '[]')); } catch { gems = EMPTY; } } return gems; };
export const useGemHearts = () => useSyncExternalStore(f => { gemHeard.add(f); return () => gemHeard.delete(f); }, readGems, () => EMPTY);
export function toggleGem(id: string) { const list = readGems(); try { localStorage.setItem(GEMS, JSON.stringify(list.includes(id) ? list.filter(x => x !== id) : [...list, id])); } catch {} gemHeard.forEach(f => f()); }

/** Once, near the top of the app: sends this device's hearts when they differ from the last sent. */
export function useSendHearts() {
  const list = useWishlist(), stones = useGemHearts(), key = JSON.stringify(cleanHearts([...list.map(w => w.code), ...stones]));
  useEffect(() => {
    let sent: string | null = null; try { sent = localStorage.getItem('ames-hearts-sent'); } catch { return; }
    if (key === (sent ?? '[]')) return;
    const timer = setTimeout(() => { fetch('/api/hearts', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: `{"codes":${key}}` }).then(r => { if (r.ok) try { localStorage.setItem('ames-hearts-sent', key); } catch {} }).catch(() => {}); }, 2500);
    return () => clearTimeout(timer);
  }, [key]);
}
