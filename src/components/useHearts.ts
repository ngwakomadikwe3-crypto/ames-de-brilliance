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

/** Once, near the top of the app: sends this device's hearts when they differ from the last sent. */
export function useSendHearts() {
  const list = useWishlist(), key = JSON.stringify(cleanHearts(list.map(w => w.code)));
  useEffect(() => {
    let sent: string | null = null; try { sent = localStorage.getItem('ames-hearts-sent'); } catch { return; }
    if (key === (sent ?? '[]')) return;
    const timer = setTimeout(() => { fetch('/api/hearts', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: `{"codes":${key}}` }).then(r => { if (r.ok) try { localStorage.setItem('ames-hearts-sent', key); } catch {} }).catch(() => {}); }, 2500);
    return () => clearTimeout(timer);
  }, [key]);
}
