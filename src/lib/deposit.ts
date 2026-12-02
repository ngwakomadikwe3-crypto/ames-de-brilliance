/** The made-to-order journey: the customer sends their piece, staff send a personal price (lead time, valid until),
 *  the customer accepts it on their private quote page, a 20% deposit becomes due (how to pay: AMES_DEPOSIT_INSTRUCTIONS),
 *  staff record it, then production, ready, delivered. AMES takes no card payment in the app; a provider can later take
 *  the same deposit online. */
export const DEPOSIT_PERCENT = 20;
export type DepositEstimate = { amount: number; currency: string };
/** The deposit on a shown price, rounded up to a whole unit (a customer-facing estimate; staff confirm). */
export const depositOn = (price: DepositEstimate | null | undefined): DepositEstimate | null =>
  price && price.amount > 0 ? { amount: Math.ceil(price.amount * DEPOSIT_PERCENT / 100), currency: price.currency } : null;
export const money = (p: DepositEstimate) => new Intl.NumberFormat('en-BW', { style: 'currency', currency: p.currency, maximumFractionDigits: 0 }).format(p.amount);
/** The deposit line a customer reads before reserving. */
export const depositLine = (estimate: DepositEstimate | null) =>
  estimate ? `${DEPOSIT_PERCENT}% deposit: ${money(estimate)}` : `${DEPOSIT_PERCENT}% of the price AMES confirms`;
/** Links in customer emails point at the live site (or this server in development). */
export const siteOrigin = (requestUrl: string) => process.env.AMES_SITE_ORIGIN || (process.env.NODE_ENV === 'production' ? 'https://houseofames.com' : new URL(requestUrl).origin);
/** How to pay, from the house's settings; without them AMES sends the details by email. */
export const depositInstructions = (env: Record<string, string | undefined>) =>
  (env.AMES_DEPOSIT_INSTRUCTIONS ?? '').replace(/\\n/g, '\n').trim() || null;
