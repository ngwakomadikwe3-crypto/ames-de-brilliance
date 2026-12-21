'use client';
// The case colour a visitor chose for collections (owner, 21 Dec 2026: "let the user choose different colours for the
// casing"), kept on this device like the silk. null: not chosen, so the case matches the silk (SILK_CASE).
import { useSyncExternalStore } from 'react';
import { CASE_COLOUR_NAMES, type CaseColour } from '../lib/boutique-stands';
const key = 'ames-case-colour';
function read(): CaseColour | null {
  try { const v = localStorage.getItem(key); return CASE_COLOUR_NAMES.includes(v as CaseColour) ? (v as CaseColour) : null; } catch { return null; }
}
function subscribe(update: () => void) {
  window.addEventListener('storage', update); window.addEventListener(key, update);
  return () => { window.removeEventListener('storage', update); window.removeEventListener(key, update); };
}
export function useCaseColour() { return useSyncExternalStore(subscribe, read, () => null); }
export function chooseCaseColour(value: CaseColour | null) {
  try { if (value) localStorage.setItem(key, value); else localStorage.removeItem(key); } catch { /* private mode: this visit only */ }
  window.dispatchEvent(new Event(key));
}
