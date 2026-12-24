// The customer's taste for the accessories: their initials and their metal, kept on this device only (nothing is sent),
// so every accessory is shown as theirs.
import { useSyncExternalStore } from 'react';
import type { Tone } from './accessory-story';
export interface Taste { initials: string; tone: Tone | null }
export const TASTE_KEY = 'ames-taste', NO_TASTE: Taste = { initials: '', tone: null };
/** Up to three letters of any alphabet, in capitals. */
export const cleanInitials = (v: string) => [...v.normalize('NFC').replace(/[^\p{L}]/gu, '').toUpperCase()].slice(0, 3).join('');
export const withDots = (initials: string) => (initials ? [...initials].join('.') + '.' : '');
export function readTaste(json: string | null): Taste {
  try { const v = JSON.parse(json ?? 'null'); if (!v || typeof v !== 'object') return NO_TASTE; return { initials: typeof v.initials === 'string' ? cleanInitials(v.initials) : '', tone: ['gold', 'rose-gold', 'white-gold'].includes(v.tone) ? v.tone : null }; } catch { return NO_TASTE; }
}
let raw: string | null = null, held: Taste = NO_TASTE;   // one object until it changes, as useSyncExternalStore asks
const snapshot = () => { let now: string | null = null; try { now = localStorage.getItem(TASTE_KEY); } catch { now = raw; } if (now !== raw) { raw = now; held = readTaste(now); } return held; };
const heard = new Set<() => void>();
const subscribe = (f: () => void) => { heard.add(f); addEventListener('storage', f); return () => { heard.delete(f); removeEventListener('storage', f); }; };
export function saveTaste(t: Taste) { const json = JSON.stringify(t); try { localStorage.setItem(TASTE_KEY, json); } catch { raw = json; held = t; } heard.forEach(f => f()); }
export const useTaste = () => useSyncExternalStore(subscribe, snapshot, () => NO_TASTE);
