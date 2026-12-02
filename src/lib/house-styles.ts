/** The necklace, bracelet and bangle styles of Make it yours: real models built in Blender
 *  (scripts/blender/create_house_chains.py), one per style and stone shape; metal by the engine (?metal=), stones set
 *  to a gemstone in the browser (setBandGem: their carriers are tagged ames_band_gem). */
export const HOUSE_STYLE_FOLDER = '/ames-engine/ames-house-styles/web';
export const NECKLACE_STYLES: Record<string, string> = {
  'Prong Set': 'necklace-prong', 'Rub Over Tennis': 'necklace-rubover', 'Bow Tie': 'necklace-bowtie', Illusion: 'necklace-illusion', Cluster: 'necklace-cluster',
};
export const BRACELET_STYLES: Record<string, string> = { Tennis: 'bracelet-tennis', 'Prong Set': 'bracelet-prong', 'Bezel Set': 'bracelet-bezel', Delicate: 'bracelet-delicate' };
export const BANGLE_STYLES: Record<string, string> = { 'Claw Set': 'bangle-claw', 'Channel Set': 'bangle-channel', 'Pavé Set': 'bangle-pave', 'Fancy Bangles': 'bangle-fancy' };
/** Styles built in every stone shape (the others are designed round a round stone or a pear of their own). */
export const SHAPED = new Set(['bracelet-tennis', 'bracelet-prong', 'bracelet-bezel', 'bracelet-delicate', 'bangle-claw', 'bangle-channel']);
export const STONE_SHAPES = ['Round', 'Princess', 'Pear'];

export function houseStyleSlug(kind: string, family: string, style: string) {
  if (kind === 'necklace') return NECKLACE_STYLES[style] ?? '';
  if (kind === 'bracelet') return (family === 'Bangles' ? BANGLE_STYLES : BRACELET_STYLES)[style] ?? '';
  return '';
}
export function houseStyleFile(kind: string, family: string, style: string, shape: string) {
  const slug = houseStyleSlug(kind, family, style);
  if (!slug) return '';
  const cut = SHAPED.has(slug) && STONE_SHAPES.includes(shape) ? shape.toLowerCase() : 'round';
  return `${HOUSE_STYLE_FOLDER}/${slug}-${cut}.glb`;
}

/** What the customer has chosen, as a jeweller would name it (quotes, emails, the staff desk). */
export function styleTitle(kind: string, family: string, style: string) {
  if (kind === 'ring') return `${/^men/i.test(family) ? 'Men’s' : 'Women’s'} ${style} wedding band`;
  if (kind === 'necklace') return `${style} necklace`;
  if (kind === 'bracelet') return family === 'Bangles' ? (style === 'Fancy Bangles' ? 'Crossover bangle' : `${style} bangle`) : `${style} bracelet`;
  return style;
}
