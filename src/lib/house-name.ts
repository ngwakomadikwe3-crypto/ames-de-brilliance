// The jewellery is AMES and the app is HOUSEofAMES. A longer name from the house's first months was withdrawn (owner,
// 18 and 23 Dec 2026); text saved before then (a video's caption, a seller's name) is shown without it. Only words are
// changed, never an address.
const WITHDRAWN = /\bames[ \u00a0]+de[ \u00a0]+brillian(?:te|ce|t)\b/gi;
export function currentName<T>(value: T): T {
  if (typeof value === 'string') return value.replace(WITHDRAWN, 'AMES') as T;
  if (Array.isArray(value)) return value.map(currentName) as T;
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, currentName(v)])) as T;
  return value;
}
