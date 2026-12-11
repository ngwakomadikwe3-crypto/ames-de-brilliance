// The house stones, one list for every place a customer chooses a stone: a ring's centre and side stones, a
// design's accents, a collection's stone for the whole set, and the colours the live views tint stones with.
// Dependency-free (the creation and collection tests import it directly).
//   id: the stone's studio model (public/ames-engine/<id>/); colour: the tint on the silk and in a try-on
//   (null for Diamond: the piece as designed). Order is the order of the choices: diamonds first.
export interface HouseStone { name: string; id: string; colour: string | null }
export const HOUSE_STONES: HouseStone[] = [
  { name: 'Diamond', id: 'stone-diamond', colour: null },
  { name: 'Pink diamond', id: 'stone-pink-diamond', colour: '#e0738f' },
  { name: 'Blue diamond', id: 'stone-blue-diamond', colour: '#5c8fdb' },
  { name: 'Yellow diamond', id: 'stone-fancy-color-diamond', colour: '#e9bc2a' },
  { name: 'Green diamond', id: 'stone-green-diamond', colour: '#5cb361' },
  { name: 'Champagne diamond', id: 'stone-champagne-diamond', colour: '#c28042' },
  { name: 'Black diamond', id: 'stone-black-diamond', colour: '#1c1c1f' },
  { name: 'Sapphire', id: 'stone-sapphire', colour: '#2a52d8' },
  { name: 'Ruby', id: 'stone-ruby', colour: '#c8143c' },
  { name: 'Emerald', id: 'stone-emerald', colour: '#0f9d5f' },
  { name: 'Pink sapphire', id: 'stone-pink-sapphire', colour: '#c71f52' },
  { name: 'Yellow sapphire', id: 'stone-yellow-sapphire', colour: '#db990f' },
  { name: 'Padparadscha sapphire', id: 'stone-padparadscha', colour: '#e65738' },
  { name: 'White sapphire', id: 'stone-white-sapphire', colour: '#f5f7fc' },
  { name: 'Tanzanite', id: 'stone-tanzanite', colour: '#433b9c' },
  { name: 'Amethyst', id: 'stone-amethyst', colour: '#8b4fd0' },
  { name: 'Aquamarine', id: 'stone-aquamarine', colour: '#72c6e0' },
  { name: 'Morganite', id: 'stone-morganite', colour: '#f2a7b4' },
  { name: 'Tsavorite', id: 'stone-tsavorite', colour: '#0ec82c' },
  { name: 'Paraíba tourmaline', id: 'stone-paraiba', colour: '#0bbecb' },
  { name: 'Rubellite', id: 'stone-rubellite', colour: '#c70f4e' },
  { name: 'Tourmaline', id: 'stone-tourmaline', colour: '#33a368' },
  { name: 'Spinel', id: 'stone-spinel', colour: '#6f498d' },
  { name: 'Alexandrite', id: 'stone-alexandrite', colour: '#36a192' },
  { name: 'London blue topaz', id: 'stone-london-blue-topaz', colour: '#156bc1' },
  { name: 'Topaz', id: 'stone-topaz', colour: '#4297c6' },
  { name: 'White topaz', id: 'stone-white-topaz', colour: '#f5f7fc' },
  { name: 'Citrine', id: 'stone-citrine', colour: '#d6851e' },
  { name: 'Peridot', id: 'stone-peridot', colour: '#7daa2d' },
  { name: 'Garnet', id: 'stone-garnet', colour: '#cf0712' },
  { name: 'Kunzite', id: 'stone-kunzite', colour: '#c4739c' },
  { name: 'Iolite', id: 'stone-iolite', colour: '#414196' },
  { name: 'Zircon', id: 'stone-zircon', colour: '#aa8048' },
  { name: 'Ametrine', id: 'stone-ametrine', colour: '#6f4096' },
  { name: 'Smoky quartz', id: 'stone-smoky-quartz', colour: '#99653d' },
  { name: 'Rose quartz', id: 'stone-rose-quartz', colour: '#b86076' },
];
/** Stone name → studio id, in choice order. */
export const STONE_ID: Record<string, string> = Object.fromEntries(HOUSE_STONES.map(s => [s.name, s.id]));
/** Every stone name, in choice order. */
export const STONE_NAMES = HOUSE_STONES.map(s => s.name);
/** The tint for a stone name; 'None' and Diamond keep the piece as designed. */
export const STONE_TINT: Record<string, string | null> = { None: null, ...Object.fromEntries(HOUSE_STONES.map(s => [s.name, s.colour])) };
/** Stones that do not yet have their own studio card picture (the Gemstones page renders them from the model). */
export const STONES_WITHOUT_CARD = new Set(['stone-pink-sapphire', 'stone-yellow-sapphire', 'stone-padparadscha', 'stone-white-sapphire', 'stone-tsavorite',
  'stone-paraiba', 'stone-rubellite', 'stone-london-blue-topaz', 'stone-white-topaz', 'stone-smoky-quartz']);
