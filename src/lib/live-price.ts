// The price of a piece exactly as the customer has chosen it (the owner, 25 Dec 2026: "inflate the customized prices"): a bigger
// stone, a natural diamond or platinum moves it at once. The tables are made by scripts/value-catalogue.py; they hold prices only.
import { pula } from './starting-price';
export interface PriceTable { axes: [string, string[]][]; base: number[]; stones?: { key: string; choices: string[]; axes: string[]; add: number[] }[] }
const tidy = (p: number) => { const step = p < 5000 ? 50 : p < 20000 ? 100 : 500; return Math.ceil(p / step) * step; };
/** `choice` is keyed as the piece's options are; a choice the table does not know counts as the piece's first. */
export function priceOf(t: PriceTable, choice: Record<string, string>): number {
  const place = (choices: string[], key: string) => Math.max(0, choices.indexOf(choice[key]));
  let i = 0; for (const [key, choices] of t.axes) i = i * choices.length + place(choices, key);
  let sum = t.base[i];
  for (const s of t.stones ?? []) {
    const c = s.choices.indexOf(choice[s.key]); if (c < 0) continue;
    let j = 0; for (const key of s.axes) { const choices = t.axes.find(a => a[0] === key)![1]; j = j * choices.length + place(choices, key); }
    sum += s.add[j * s.choices.length + c];
  }
  return tidy(sum);
}
const held = new Map<string, Promise<PriceTable | null>>();
export const priceTable = (code: string) => { let p = held.get(code); if (!p) { p = fetch(`/atelier/prices/${code}.json?v=20261225d`).then(r => (r.ok ? (r.json() as Promise<PriceTable>) : null)).catch(() => null); held.set(code, p); } return p; };
export const priceWords = (t: PriceTable, choice: Record<string, string>) => pula(priceOf(t, choice));
