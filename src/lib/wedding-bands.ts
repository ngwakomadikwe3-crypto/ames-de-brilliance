/** The wedding bands of Make it yours (Ring style): real models built in Blender (scripts/blender/create_wedding_bands.py),
 *  one per style and band width, restyled for metal by the engine (?metal=) and for gemstone here. */
export const BAND_FOLDER = '/ames-engine/ames-wedding-bands/web';
export const BAND_STYLES: Record<string, string> = { 'Diamond Set': 'diamond-set', Vintage: 'vintage', Gemstone: 'gemstone' };
export const BAND_WIDTHS = ['2', '2.5', '3', '4', '5'];
/** Gemstone choices for the gemstone bands (sapphire is the one built into the models). */
export const BAND_GEMS: Record<string, string> = {   // stones the studio renderer has true optics for
  Sapphire: 'stone-sapphire', Ruby: 'stone-ruby', Emerald: 'stone-emerald', Amethyst: 'stone-amethyst',
  Aquamarine: 'stone-aquamarine', Morganite: 'stone-morganite',
};
/** Make it yours metal names to the engine's metal restyling (the models are white gold; Platinum is as built). */
export const BAND_METALS: Record<string, string> = {
  Platinum: '', 'White Gold': 'white-gold', 'Yellow Gold': 'gold', 'Rose Gold': 'rose-gold', Palladium: 'palladium',
  'Black Zirconium': 'black-zirconium',
};

export function bandFile(family: string, style: string, width: string) {
  const who = /^men/i.test(family) ? 'men' : 'women';
  const slug = BAND_STYLES[style];
  if (!slug || (who === 'men' && slug === 'vintage') || !BAND_WIDTHS.includes(width)) return '';
  return `${BAND_FOLDER}/${who}-${slug}-${width}.glb`;
}
export function bandUrl(file: string, metal: string) {
  const m = BAND_METALS[metal] ?? '';
  return m ? `${file}?metal=${m}` : file;
}

/** The same band with its gemstones set in another stone: the stone carriers tagged ames_band_gem change their
 *  gemstone id; geometry (with its meshopt data) is reused byte for byte. */
const METAL_NAME: Record<string, string> = { gold: 'yellow gold', 'rose-gold': 'rose gold', 'white-gold': 'warm white gold', palladium: 'palladium', 'black-zirconium': 'black zirconium' };
export function setBandGem(raw: ArrayBuffer, gemId: string, metal = ''): ArrayBuffer {
  const view = new DataView(raw);
  if (view.getUint32(0, true) !== 0x46546c67) throw Error('Not a GLB');
  const jsonLength = view.getUint32(12, true);
  const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 20, jsonLength)));
  let changed = 0;
  for (const node of doc.nodes ?? []) if (node.extras?.ames_band_gem) { node.extras.ames_gemstone_id = gemId; changed++; }
  if (!changed) throw Error('No gemstones to set');
  // The metal goes into the model by name (a made-up address cannot carry ?metal=): the engine restyles by name too.
  const m = METAL_NAME[BAND_METALS[metal] ?? ''];
  if (m) for (const surface of doc.materials ?? []) {
    if (!/white gold|platinum/i.test(surface.name ?? '')) continue;
    surface.name = (/brushed|satin/i.test(surface.name) ? 'Brushed satin ' : 'Polished ') + m;
  }
  let json = new TextEncoder().encode(JSON.stringify(doc));
  const padded = Math.ceil(json.length / 4) * 4;
  if (padded !== json.length) { const p = new Uint8Array(padded).fill(0x20); p.set(json); json = p; }
  const rest = new Uint8Array(raw, 20 + jsonLength);                 // the BIN chunk, header included
  const out = new Uint8Array(12 + 8 + json.length + rest.length);
  const o = new DataView(out.buffer);
  o.setUint32(0, 0x46546c67, true); o.setUint32(4, 2, true); o.setUint32(8, out.length, true);
  o.setUint32(12, json.length, true); o.setUint32(16, 0x4e4f534a, true);
  out.set(json, 20); out.set(rest, 20 + json.length);
  return out.buffer;
}
