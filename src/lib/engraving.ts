// Engraving (Dec 2026): a ring or watch engraved with the buyer's initials, a name or a date, for an added cost.
// Rings are engraved inside the band, watches on the case back. Dependency-free (the tests import it directly).
//
// THE FEE IS THE HOUSE'S TO SET: change ENGRAVING_FEE here (one place; the page, the quote and the set price use it).

export const ENGRAVING_FEE = { currency: 'BWP', amount: 350 };
/** Initials or a name in padded leather on an accessory (the Watch Roll): its own fee, also the house's to set. */
export const LEATHER_INITIALS_FEE = { currency: 'BWP', amount: 450 };
const feeFor = (category: string) => category === 'accessory' ? LEATHER_INITIALS_FEE : ENGRAVING_FEE;
/** What is engraved, and where, for one design. Most follow their category; 'accessory' means the Watch Roll's leather,
 *  so a metal accessory is named for what it is (24 Dec 2026: the brooch and the lapel pin offered padded leather). */
const KIND: Record<string, string> = { A2: 'pin', S12: 'pin', S15: 'pin', A3: 'tiebar', A5: 'charm', S17: 'initial-cufflinks', A6: 'initial-cufflinks' };
export const engravingKind = (design: { code: string; category: string }) => KIND[design.code] ?? design.category;
export const ENGRAVABLE = new Set(['ring', 'watch']);
export const ENGRAVING_MAX: Record<string, number> = { ring: 18, watch: 28, bracelet: 24, accessory: 10, necklace: 22, cufflinks: 5, pin: 12, tiebar: 5, charm: 14, 'initial-cufflinks': 3 };
export const ENGRAVING_PLACE: Record<string, string> = { ring: 'inside the band', watch: 'on the case back', bracelet: 'inside the bangle', accessory: 'on the end of the roll, in padded leather',
  necklace: 'on the back of the pendant', cufflinks: 'on the back of each face',
  pin: 'on the back', tiebar: 'on the front of the bar, beside the stones', charm: 'on the back of the disc', 'initial-cufflinks': 'on the face of each' };   // necklace and cufflinks: designs marked engravable (pendants, medallions; initials on cufflinks), Dec 2026   // bracelet: only designs marked engravable (a bangle, a cuff)
export const ENGRAVING_STYLES = ['Classic', 'Script', 'Block capitals'] as const;
export type EngravingStyle = typeof ENGRAVING_STYLES[number];
export interface Engraving { text: string; style: EngravingStyle }

/** What can be engraved: letters (any alphabet), digits, spaces and a few marks (& . , ' - / ♥ +), trimmed to the
 *  piece's length; anything else is dropped as it is typed. */
export function cleanEngraving(text: string, category: string): string {
  const max = ENGRAVING_MAX[category] ?? 18;
  return text.normalize('NFC').replace(/[^\p{L}\p{N} &.,'\-/♥+]/gu, '').replace(/\s+/g, ' ').trimStart().slice(0, max);
}
export const feeText = (category = 'ring', locale = 'en-BW') => { const f = feeFor(category); return new Intl.NumberFormat(locale, { style: 'currency', currency: f.currency, maximumFractionDigits: 0 }).format(f.amount); };

/** The engraving as a configuration line for the quote, e.g. 'Engraving inside the band: “T & N 2026” (Script, +P 350)'. */
export function engravingLine(e: Engraving | null | undefined, category: string): string {
  const text = e ? cleanEngraving(e.text, category).trim() : '';
  if (!text || !ENGRAVING_PLACE[category]) return '';
  if (category === 'accessory') return `Initials ${ENGRAVING_PLACE[category]}: “${text.toUpperCase()}” (+${feeText(category)})`;
  return `Engraving ${ENGRAVING_PLACE[category]}: “${text}” (${e!.style}, +${feeText(category)})`;
}
/** A configuration with its engraving added (the price lookup keeps using the configuration without it). */
export const withEngraving = (configuration: string, e: Engraving | null | undefined, category: string) => {
  const line = engravingLine(e, category);
  return line ? `${configuration} · ${line}` : configuration;
};
/** The lettering for the preview, per style. */
export const ENGRAVING_FONT: Record<EngravingStyle, string> = {
  Classic: '"Cormorant Garamond", "Times New Roman", Georgia, serif',
  Script: '"Snell Roundhand", "Apple Chancery", "Brush Script MT", cursive',
  'Block capitals': 'var(--font-satoshi), "Helvetica Neue", Arial, sans-serif',
};
