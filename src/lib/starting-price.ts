// The least each piece can cost, in the metal asked for (the owner, 24 Dec 2026: "starting prices for now according to
// market prices and our cut"). Worked out by scripts/value-catalogue.py from metal, stones, making and the house's cut;
// a guide: the quote gives the price that counts. A page's "from" is always a piece the customer can really choose.
import { FROM } from './starting-prices';
export const pula = (n: number) => `P${n.toLocaleString('en-US').replace(/,/g, ' ')}`;   // a thin space, as the house's quotes write it
/** The cheapest way to own the piece. */
export function startsFrom(code: string): { price: string; metal: string } | null {
  const r = FROM[code]; if (!r) return null;
  return r.only ? { price: pula(r.only), metal: '' } : { price: pula(r.silver!), metal: 'in silver' };
}
/** The least it costs in one metal, as named in the shop. */
export function startsIn(code: string, metal = ''): string | null {
  const r = FROM[code]; if (!r) return null;
  const n = r.only ?? (/silver/i.test(metal) ? r.silver : /platinum/i.test(metal) ? r.platinum : /gold/i.test(metal) ? r.gold : undefined);
  return n ? pula(n) : null;
}
