// The app's six silks (SilkPreference), in the order the landing page shows them, and how long each one stays.
export const LANDING_BACKGROUNDS = [
  { id: 'emerald', name: 'Emerald', swatch: '#1d7765' },
  { id: 'sapphire', name: 'Sapphire', swatch: '#1d4f8f' },
  { id: 'burgundy', name: 'Burgundy', swatch: '#6e2a3d' },
  { id: 'pink', name: 'Pink', swatch: '#d06a96' },
  { id: 'dark', name: 'Dark', swatch: '#2b2c30' },
  { id: 'white', name: 'White', swatch: '#f1efec' },
] as const;
export type LandingBackground = typeof LANDING_BACKGROUNDS[number]['id'];
/** How long each silk stays before the next, while the visitor has not picked one. */
export const BACKGROUND_SECONDS = 30;
/** The hero film and its poster for a silk (Emerald keeps the original names). */
export const heroFilm = (bg: LandingBackground, tall: boolean) => `/landing/hero-${bg === 'emerald' ? '' : bg + '-'}${tall ? 'tall' : 'wide'}`;
