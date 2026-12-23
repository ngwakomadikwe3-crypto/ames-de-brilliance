// The jewellery is AMES and the app is HOUSEofAMES. A longer name from the house's first months was withdrawn (owner,
// 18 and 23 Dec 2026); text saved before then (a video's caption, a seller's name) is shown without it. Only words are
// changed, never an address. A "trade desk" signed under the old name, or under AMES, is simply the house; stone
// references that began with the old initials (ADB-012) read AMES-012 (owner, 23 Dec 2026).
const WITHDRAWN = /\bames[ \u00a0]+de[ \u00a0]+brillian(?:te|ce|t)\b/gi;
const DESK = /\b(?:the[ \u00a0]+)?(?:house[ \u00a0]*of[ \u00a0]*ames|ames(?:[ \u00a0]+de[ \u00a0]+brillian(?:te|ce|t))?)(?:['’]s)?[ \u00a0]*[-–—·|,:]?[ \u00a0]*(?:stone |diamond |rough )?trad(?:e|ing)[ \u00a0]+desk\b/gi;
const OLD_REF = /\bADB-(?=\d{3})/g;
export function currentName<T>(value: T): T {
  if (typeof value === 'string') return value.replace(DESK, 'HOUSEofAMES').replace(WITHDRAWN, 'AMES').replace(OLD_REF, 'AMES-') as T;
  if (Array.isArray(value)) return value.map(currentName) as T;
  if (value && typeof value === 'object' && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, currentName(v)])) as T;
  return value;
}
