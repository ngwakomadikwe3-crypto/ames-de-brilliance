// The house calendar (Dec 2026): the piece of the week, the stone of the month and the birthstones.
// Dependency-free (the tests import it directly). Everyone sees the same piece in the same week.

/** The ISO week, as '2026-W50': the same for everyone, wherever they are, all week. */
export function isoWeek(date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() + 4 - day);
  const start = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - start.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}
/** This week's piece: the list taken in turn, one a week, so every piece has its week. */
export function pieceOfWeek<T>(list: T[], date = new Date()): T | null {
  if (!list.length) return null;
  const [y, w] = isoWeek(date).split('-W').map(Number);
  return list[(y * 53 + w) % list.length];
}

/** The birthstones, month by month (the traditional list, kept to the house's own stones). */
export const BIRTHSTONES: { month: string; stone: string; note: string }[] = [
  { month: 'January', stone: 'Garnet', note: 'Constancy and friendship' },
  { month: 'February', stone: 'Amethyst', note: 'Calm and clear thinking' },
  { month: 'March', stone: 'Aquamarine', note: 'The sea: courage and calm' },
  { month: 'April', stone: 'Diamond', note: 'Strength and lasting love' },
  { month: 'May', stone: 'Emerald', note: 'Renewal and growth' },
  { month: 'June', stone: 'Alexandrite', note: 'Green by day, red by lamplight' },
  { month: 'July', stone: 'Ruby', note: 'Passion and protection' },
  { month: 'August', stone: 'Peridot', note: 'Light and good fortune' },
  { month: 'September', stone: 'Sapphire', note: 'Wisdom and loyalty' },
  { month: 'October', stone: 'Tourmaline', note: 'Every colour of joy' },
  { month: 'November', stone: 'Citrine', note: 'Warmth and success' },
  { month: 'December', stone: 'Tanzanite', note: 'Found in one place on earth, near Mount Kilimanjaro' },
];
/** The stone of the month: the month's birthstone. */
export const stoneOfMonth = (date = new Date()) => BIRTHSTONES[date.getMonth()];
