/** Customer-facing presentation holds; source packs remain available for staff review. */
/** AMES-authored pieces shown in the physical studio (ray-traced diamonds, studio metal). */
export const AMES_STUDIO_PIECES = new Set(['ames-pear-drop-earrings', 'ames-iced-watch', 'ames-pearl-watch', 'ames-tennis-bracelet', 'ames-pear-fringe-necklace', 'ames-watch-roll']);

/** Earrings, necklaces and watches are read face-on; bracelets from above at three-quarter. */
export function studioCameraPreset(category?: string): 'front' | 'three_quarter' {
  // accessory: the watch roll faces you, its AMES lid square-on and whole in frame (Dec 2026 audit: three-quarter cropped it)
  return category === 'earrings' || category === 'watch' || category === 'necklace' || category === 'accessory' ? 'front' : 'three_quarter';
}

export function showCustomerJewelry(assetId: string, surface: 'interactive' | 'media' = 'interactive'): boolean {
  // The yellow-gold chandelier study is replaced by the AMES pear-drop earrings.
  // The leather watch roll is shown as The Watch Roll (A1), which has Make it yours (colour and number of watches).
  if (surface === 'interactive' && assetId === 'ames-watch-roll') return false;
  if (assetId === 'dev-test-solitaire-mount' || assetId === 'dev-test-pendant-001' || assetId === 'dev-test-earring-001') return false;
  // The earring has a live yellow-gold study, but its archived images/videos are still white.
  if (surface === 'media' && assetId === 'dev-test-earring-001') return false;
  return true;
}

export function hasUnfinishedJewelryImages(assetId: string): boolean {
  return assetId === 'dev-test-earring-001' || !showCustomerJewelry(assetId);
}
