'use client';
// The gemstones the house has posted as available for jewellery, fetched once per page and shared by every
// component that shows them (the Gemstones tab, Make it yours). refreshJewelleryStones() after staff change a post.
import { useEffect, useState } from 'react';
import type { JewelleryStone } from '../lib/jewellery-stones';

let cached: Promise<JewelleryStone[]> | null = null;
const listeners = new Set<(s: JewelleryStone[]) => void>();
const load = () => (cached ??= fetch('/api/jewellery-stones', { cache: 'no-store' })
  .then(r => (r.ok ? r.json() : { stones: [] })).then(b => (Array.isArray(b.stones) ? b.stones as JewelleryStone[] : [])).catch(() => []));

export function refreshJewelleryStones() { cached = null; load().then(s => listeners.forEach(l => l(s))); }

export function useJewelleryStones() {
  const [stones, setStones] = useState<JewelleryStone[]>([]);
  useEffect(() => {
    let live = true;
    const set = (s: JewelleryStone[]) => { if (live) setStones(s); };
    listeners.add(set); load().then(set);
    return () => { live = false; listeners.delete(set); };
  }, []);
  return stones;
}
