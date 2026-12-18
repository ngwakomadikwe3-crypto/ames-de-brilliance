// The app's six silks (SilkPreference), in the order the landing page shows them, how long each one stays, and the ring
// that comes with it: a new background brings a new cut, a new diamond colour and a new metal (the owner, Dec 2026).
// Only what a customer can order: the Boutique solitaire (silver, gold, rose gold) and The Solitaire's five metals.
// scripts/landing/build-rings.mjs dresses the house models: rebuild, then retake the stills, after changing a look.
export const LANDING_BACKGROUNDS = [
  { id: 'emerald', name: 'Emerald', swatch: '#1d7765', ring: { cut: 'Round', stone: 'White diamond', gem: '', metal: 'Platinum',
    model: '/atelier/designs/R1/R1-solitaire-ring-round-four-withpaveshoulders.glb' } },
  { id: 'sapphire', name: 'Sapphire', swatch: '#173056', ring: { cut: 'Oval', stone: 'Blue diamond', gem: 'stone-blue-diamond', metal: 'White gold',
    model: '/atelier/designs/R1/R1-solitaire-ring-oval-four-withpaveshoulders.glb' } },
  { id: 'burgundy', name: 'Burgundy', swatch: '#621d30', ring: { cut: 'Pear', stone: 'Orange diamond', hex: '#dc9253', metal: 'Rose gold',
    model: '/ames-engine/demo-pave-solitaire/web/solitaire-pear.glb' } },
  { id: 'pink', name: 'Pink', swatch: '#f12692', ring: { cut: 'Heart', stone: 'Pink diamond', hex: '#f18cad', metal: 'Silver',
    model: '/ames-engine/demo-pave-solitaire/web/solitaire-heart.glb' } },
  { id: 'dark', name: 'Dark', swatch: '#2b2d32', ring: { cut: 'Emerald', stone: 'Yellow diamond', gem: 'stone-fancy-color-diamond', metal: 'Yellow gold',
    model: '/atelier/designs/R1/R1-solitaire-ring-emerald-four-withpaveshoulders.glb' } },
  { id: 'white', name: 'White', swatch: '#f4f4f4', ring: { cut: 'Princess', stone: 'Green diamond', gem: 'stone-green-diamond', metal: 'Rose gold',
    model: '/atelier/designs/R1/R1-solitaire-ring-princess-four-withpaveshoulders.glb' } },
] as const;
export type LandingBackground = typeof LANDING_BACKGROUNDS[number]['id'];
/** How long each silk stays before the next, while the visitor has not picked one. */
export const BACKGROUND_SECONDS = 30;
/** The silk's ring, without its extension: the live model (.glb) and its still (.webp). */
export const heroRing = (bg: LandingBackground) => `/landing/rings/${bg}`;
