// Gemstones the house has available to make jewellery with, posted by staff (dashboard → Gemstones for jewellery).
// Each post is a lot: one kind of stone, its colour, the shapes and size range on hand, how many, and what it suits
// (a centre stone, accents, pavé). Customers see the available lots on the Gemstones tab and choose one in
// "Make it yours"; the chosen lot goes into their made-to-order request. Pure rules here (tested in
// scripts/test-jewellery-stones.mjs); storage and access are in /api/jewellery-stones.
import { z } from 'zod';

export const STONE_SHAPES = ['Round', 'Oval', 'Pear', 'Cushion', 'Emerald', 'Princess', 'Marquise', 'Heart', 'Asscher', 'Radiant', 'Baguette', 'Cabochon', 'Bead'] as const;
export const STONE_USES = ['Centre stone', 'Accent stones', 'Pavé'] as const;
export const SIZE_UNITS = ['ct', 'mm'] as const;

export const jewelleryStoneInput = z.object({
  /** the gallery stone it is (e.g. stone-emerald), or '' when the house's stone is not in the gallery */
  gemstone: z.string().trim().max(60).regex(/^(stone-[a-z0-9-]+)?$/),
  name: z.string().trim().min(1).max(80),
  colour: z.string().trim().max(60).default(''),
  shapes: z.array(z.enum(STONE_SHAPES)).min(1).max(STONE_SHAPES.length),
  sizeFrom: z.number().positive().max(500).nullable().default(null),
  sizeTo: z.number().positive().max(500).nullable().default(null),
  unit: z.enum(SIZE_UNITS).default('ct'),
  /** null: not stated (shown as available) */
  quantity: z.number().int().min(0).max(99999).nullable().default(null),
  uses: z.array(z.enum(STONE_USES)).min(1).max(STONE_USES.length),
  origin: z.string().trim().max(80).default(''),
  note: z.string().trim().max(300).default(''),
  /** hidden posts stay on the staff desk but are not shown to customers */
  visible: z.boolean().default(true),
}).refine(s => s.sizeFrom === null || s.sizeTo === null || s.sizeTo >= s.sizeFrom, { message: 'The largest size must not be smaller than the smallest.', path: ['sizeTo'] });

export type JewelleryStoneInput = z.infer<typeof jewelleryStoneInput>;
export type JewelleryStone = JewelleryStoneInput & { id: string; updatedAt: string };

const num = (n: number) => String(Math.round(n * 100) / 100);
/** "0.5–1.5 ct", "from 2 mm", "up to 3 ct", or '' when no size is given */
export function sizeLabel(s: Pick<JewelleryStone, 'sizeFrom' | 'sizeTo' | 'unit'>) {
  if (s.sizeFrom !== null && s.sizeTo !== null) return s.sizeFrom === s.sizeTo ? `${num(s.sizeFrom)} ${s.unit}` : `${num(s.sizeFrom)}–${num(s.sizeTo)} ${s.unit}`;
  if (s.sizeFrom !== null) return `from ${num(s.sizeFrom)} ${s.unit}`;
  if (s.sizeTo !== null) return `up to ${num(s.sizeTo)} ${s.unit}`;
  return '';
}
export const quantityLabel = (q: number | null) => (q === null ? 'Available' : q === 0 ? 'None left' : q === 1 ? '1 available' : `${q} available`);
/** One line for a lot: "Colombian emerald · vivid green · Oval, Pear · 0.5–1.5 ct · 12 available" */
export const lotLabel = (s: JewelleryStone) => [s.name, s.colour, s.shapes.join(', '), sizeLabel(s), quantityLabel(s.quantity)].filter(Boolean).join(' · ');
/** What a chosen lot adds to a made-to-order request */
export const lotForRequest = (s: JewelleryStone) => `House stone: ${[s.name, s.colour, s.shapes.join('/'), sizeLabel(s), s.origin && `origin ${s.origin}`].filter(Boolean).join(', ')} (lot ${s.id.slice(0, 8)})`;

/** What customers see: visible lots with stones left, most recently updated first. */
export const availableStones = (all: JewelleryStone[]) =>
  all.filter(s => s.visible && (s.quantity === null || s.quantity > 0)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.name.localeCompare(b.name));
export const lotsFor = (all: JewelleryStone[], gemstone: string) => availableStones(all).filter(s => s.gemstone === gemstone);
export const lotsForUse = (all: JewelleryStone[], use: (typeof STONE_USES)[number]) => availableStones(all).filter(s => s.uses.includes(use));
/** The gallery stones that have something available, in the order of their newest lot. */
export const gemstonesAvailable = (all: JewelleryStone[]) => [...new Set(availableStones(all).map(s => s.gemstone).filter(Boolean))];
