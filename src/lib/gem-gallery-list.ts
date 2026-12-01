// The gallery's loose-stone library (stones shown loose only, not set in jewellery), shared by the Gemstones tab and
// the staff desk that posts the gemstones available for jewellery.
import registry from './house-gemstones.json';

export type LibraryStone = { id: string; name: string; form: string; cut: string; category: string; defaultColors: string[]; aliases: string[] };
export const LOOSE_LIBRARY: LibraryStone[] = [
  { id: 'stone-malachite', name: "Malachite", defaultColors: ["banded green"], aliases: [], category: 'loose gem', form: 'loose', cut: '' },
  { id: 'stone-onyx', name: "Onyx", defaultColors: ["black"], aliases: [], category: 'loose gem', form: 'loose', cut: '' },
  { id: 'stone-tigers-eye', name: "Tiger’s eye", defaultColors: ["golden brown"], aliases: ["tiger\u0027s eye", "tiger eye"], category: 'loose gem', form: 'loose', cut: '' },
  { id: 'stone-labradorite', name: "Labradorite", defaultColors: ["grey with flashes of colour"], aliases: [], category: 'loose gem', form: 'loose', cut: '' },
  { id: 'stone-chrysoprase', name: "Chrysoprase", defaultColors: ["apple green"], aliases: [], category: 'loose gem', form: 'loose', cut: '' },
  { id: 'stone-carnelian', name: "Carnelian", defaultColors: ["orange red"], aliases: [], category: 'loose gem', form: 'loose', cut: '' },
  { id: 'stone-rhodochrosite', name: "Rhodochrosite", defaultColors: ["pink"], aliases: [], category: 'loose gem', form: 'loose', cut: '' },
  { id: 'stone-larimar', name: "Larimar", defaultColors: ["pale blue"], aliases: [], category: 'loose gem', form: 'loose', cut: '' },
  { id: 'stone-rubellite-tourmaline', name: "Rubellite tourmaline", defaultColors: ["pink to red"], aliases: [], category: 'loose gem', form: 'loose', cut: '' },
  { id: 'stone-padparadscha-sapphire', name: "Padparadscha sapphire", defaultColors: ["pink and orange"], aliases: [], category: 'loose gem', form: 'loose', cut: '' },
  { id: 'stone-black-opal', name: "Black opal", defaultColors: ["dark body colour"], aliases: [], category: 'loose gem', form: 'loose', cut: '' },
  { id: 'stone-pearl', name: "Pearl", defaultColors: ["white to cream"], aliases: [], category: 'loose gem', form: 'loose', cut: '' },
];

/** Every gallery stone by id and name, A–Z: what staff choose from when posting a stone for jewellery. */
export const GALLERY_STONE_NAMES: { id: string; name: string }[] =
  [...(registry as LibraryStone[]), ...LOOSE_LIBRARY].map(s => ({ id: s.id, name: s.name })).sort((a, b) => a.name.localeCompare(b.name));
