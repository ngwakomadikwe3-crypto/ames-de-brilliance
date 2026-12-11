// A coloured stone set in a watch came out white or grey (Dec 2026, "the colour of diamonds doesn't match the
// watch"). A watch is coloured from the Gemstones page by retagging its stones (?gem=), but the watch's stones carry
// the clear diamond's own material, so the stone's colour has to come from the engine's colour table (STONE_OPTICS).
// Two gaps: every diamond in a watch gets a watch id ('watch-' + id), which the table does not know, and 27 stones
// (the coloured diamonds, pink and yellow sapphire, the topazes, tsavorite, paraiba and others) are not in it at all.
// The table is now read with the stone's own id, and the missing stones take their colour from src/lib/ames-cad/gems.ts,
// used only where the stone's material is clear: rings and every piece that already carries its own stone colour
// look exactly as before, and white diamonds in watches keep their own watch sparkle. Idempotent.
import { readFile, writeFile } from 'node:fs/promises';

const file = 'node_modules/ames-engine/src/engine/materials/PhysicalStudioGem.ts';
const EXTRA = `
/** Stones the colour table lacked, for a clear stone retagged to them (a watch set from the Gemstones page). */
const AMES_SET_COLOURS: Record<string, { ior: number; color: string; distance: number; dispersion: number }> = {
  'stone-moonstone': { ior: 1.54, color: '#b8ccda', distance: 0.4, dispersion: 0.04 },
  'stone-opal': { ior: 1.45, color: '#ccccbc', distance: 0.4, dispersion: 0.04 },
  'stone-rose-quartz': { ior: 1.54, color: '#b86076', distance: 2.2, dispersion: 0.04 },
  'stone-sunstone': { ior: 1.6, color: '#952c0f', distance: 2.2, dispersion: 0.04 },
  'stone-jade': { ior: 1.6, color: '#134b29', distance: 0.4, dispersion: 0.04 },
  'stone-lapis-lazuli': { ior: 1.6, color: '#020c3d', distance: 0.4, dispersion: 0.04 },
  'stone-turquoise': { ior: 1.6, color: '#0a6160', distance: 0.4, dispersion: 0.04 },
  'stone-pearl': { ior: 1.6, color: '#daceb3', distance: 0.4, dispersion: 0.04 },
  'stone-pink-sapphire': { ior: 1.77, color: '#c71f52', distance: 2.2, dispersion: 0.04 },
  'stone-yellow-sapphire': { ior: 1.77, color: '#db990f', distance: 2.2, dispersion: 0.04 },
  'stone-white-sapphire': { ior: 1.77, color: '#f5f7fc', distance: 2.2, dispersion: 0.04 },
  'stone-padparadscha': { ior: 1.77, color: '#e65738', distance: 2.2, dispersion: 0.04 },
  'stone-pink-diamond': { ior: 2.417, color: '#e0738f', distance: 2.8, dispersion: 0.18 },
  'stone-blue-diamond': { ior: 2.417, color: '#5c8fdb', distance: 2.8, dispersion: 0.18 },
  'stone-green-diamond': { ior: 2.417, color: '#5cb361', distance: 2.8, dispersion: 0.18 },
  'stone-champagne-diamond': { ior: 2.417, color: '#c28042', distance: 2.8, dispersion: 0.18 },
  'stone-black-diamond': { ior: 2.417, color: '#050505', distance: 2.8, dispersion: 0.18 },
  'stone-white-topaz': { ior: 1.62, color: '#f5f7fc', distance: 2.2, dispersion: 0.04 },
  'stone-london-blue-topaz': { ior: 1.62, color: '#0a335c', distance: 2.2, dispersion: 0.04 },
  'stone-tsavorite': { ior: 1.74, color: '#0a8c1f', distance: 2.2, dispersion: 0.04 },
  'stone-rubellite': { ior: 1.62, color: '#a80d42', distance: 2.2, dispersion: 0.04 },
  'stone-paraiba': { ior: 1.62, color: '#0aa8b3', distance: 2.2, dispersion: 0.04 },
  'stone-smoky-quartz': { ior: 1.544, color: '#4d331f', distance: 2.2, dispersion: 0.04 },
  'stone-onyx': { ior: 1.6, color: '#030304', distance: 0.4, dispersion: 0.04 },
  'stone-coral': { ior: 1.6, color: '#d63326', distance: 0.4, dispersion: 0.04 },
  'stone-malachite': { ior: 1.6, color: '#055c29', distance: 0.4, dispersion: 0.04 },
  'stone-mother-of-pearl': { ior: 1.6, color: '#e0e0db', distance: 0.4, dispersion: 0.04 },
}
`;
const fromLine = "const optical = STONE_OPTICS[id], diamond = id === 'stone-diamond' || id === 'stone-fancy-color-diamond'";
const oldPatch = "const optical = STONE_OPTICS[id.startsWith('watch-') && id !== 'watch-stone-diamond' ? id.slice(6) : id], diamond = id === 'stone-diamond' || id === 'stone-fancy-color-diamond'";
const toLine = "const amesKey = id.startsWith('watch-') && id !== 'watch-stone-diamond' ? id.slice(6) : id, amesTint = source.attenuationColor ?? source.color, amesClear = amesTint.r > .95 && amesTint.g > .95 && amesTint.b > .95\n  const optical = STONE_OPTICS[amesKey] ?? (amesClear ? AMES_SET_COLOURS[amesKey] : undefined), diamond = id === 'stone-diamond' || id === 'stone-fancy-color-diamond'";
const anchor = 'export function createPhysicalStudioGem(';
let source = await readFile(file, 'utf8');
if (!source.includes('AMES_SET_COLOURS')) {
  const line = source.includes(fromLine) ? fromLine : oldPatch;
  if (!source.includes(line) || !source.includes(anchor)) throw Error('Engine changed, cannot patch ' + file);
  source = source.replace(line, toLine).replace(anchor, EXTRA + anchor);
  await writeFile(file, source);
}
