// Which piece leads each section: the one most people have hearted (the owner, 24 Dec 2026: "make sure the most liked … item
// becomes a hero for each section to drive sales"). A device's hearts are counted once, without a name. Until a piece
// has enough hearts to mean something, the house's own first choice leads, and nothing on the page says it is loved.
export const LOVED_AT = 5;                 // hearts from this many devices before the page says "Most loved"
export type Hearts = Record<string, number>;
const CODE = /^(?:[A-Z]\d{1,2}|[a-z][a-z0-9-]{3,60})$/;
/** What a device may send: piece codes and gemstones, each once. */
export const cleanHearts = (list: unknown): string[] => Array.isArray(list) ? [...new Set(list.filter((c): c is string => typeof c === 'string' && CODE.test(c)))].sort().slice(0, 120) : [];
export function countHearts(devices: string[][]): Hearts {
  const out: Hearts = {}; for (const d of devices) for (const c of new Set(d)) out[c] = (out[c] ?? 0) + 1; return out;
}
/** The section's hero. `codes` are in the house's order, so a tie, or too few hearts, goes to the house's choice. */
export function heroOf(codes: string[], hearts: Hearts): { code: string; loved: number } | null {
  if (!codes.length) return null;
  const top = codes.reduce((a, b) => ((hearts[b] ?? 0) > (hearts[a] ?? 0) ? b : a)), n = hearts[top] ?? 0;
  return n >= LOVED_AT ? { code: top, loved: n } : { code: codes[0], loved: 0 };
}
