// A design's tile picture. Designs in the AMES collections also have a tile in white metal, since the collections open in
// 18k white gold (Dec 2026 audit: the AMES Suite's card showed a gold watch and bangle, and the collection opened in white
// gold). N1 and E1 are already pictured in white gold. Tiles: scripts/design-tiles/retake-white.py.
export const WHITE_TILES = new Set(['W1', 'B2', 'W2', 'B1', 'N2', 'E2']);
const WHITE_METAL = /white gold|platinum|silver/i;
/** metal: the metal it is chosen in, where a tile in that metal exists */
export const designTile = (code: string, metal?: string) =>
  `/atelier/designs/${code}/${metal && WHITE_METAL.test(metal) && WHITE_TILES.has(code) ? 'tile-white-v1' : 'tile-v5'}.webp`;
