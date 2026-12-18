// The landing hero's rings, one per silk: house ring models with their stone seated in its claws, each in its own cut,
// centre diamond colour and metal (the looks are in src/lib/landing-backgrounds.ts). Only names and colours change;
// geometry is byte for byte the source model's. Then take the stills: scripts/landing/ring_stills.py
//   node --experimental-strip-types --import ./scripts/ts-resolve.mjs scripts/landing/build-rings.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { colourDiamondModel } from '../../src/lib/diamond-colour.ts';
import { LANDING_BACKGROUNDS, heroRing } from '../../src/lib/landing-backgrounds.ts';

// the engine finishes a metal by its name; the colours are the app's own
const METALS = {
  Platinum: ['Polished platinum', [.85, .85, .83, 1]], 'White gold': ['Polished warm white gold', [.87, .84, .78, 1]], Silver: ['Polished silver', [.85, .85, .83, 1]],
  'Yellow gold': ['Polished yellow gold', [1, .71, .30, 1]], 'Rose gold': ['Polished rose gold', [.96, .47, .36, 1]],
};
mkdirSync('public/landing/rings', { recursive: true });
for (const { id, ring } of LANDING_BACKGROUNDS) {
  let b = readFileSync('public' + ring.model);
  // a Boutique ring is coloured by the app's own Make it yours code: the centre coloured, the pavé kept white
  if ('hex' in ring) b = Buffer.from(await colourDiamondModel(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ring.hex, 'silver', '', true).arrayBuffer());
  const n = b.readUInt32LE(12), doc = JSON.parse(b.subarray(20, 20 + n).toString()), bin = b.subarray(20 + n);
  const [name, colour] = METALS[ring.metal];
  const metals = doc.materials.filter(m => /platinum|white (gold|metal)|^Polished silver$/i.test(m.name ?? ''));
  for (const m of metals) { m.name = name; m.pbrMetallicRoughness = { ...m.pbrMetallicRoughness, baseColorFactor: colour }; }
  const centre = doc.nodes.filter(x => /^(Centre stone|Solitaire.diamond)/.test(x.name ?? ''));
  if (!metals.length || centre.length !== 1) throw Error(`${id}: ${metals.length} metals, ${centre.length} centre stones`);
  if ('gem' in ring && ring.gem) centre[0].extras.ames_gemstone_id = ring.gem;
  const text = Buffer.from(JSON.stringify(doc)), pad = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 0x20)]), head = Buffer.from(b.subarray(0, 20));
  head.writeUInt32LE(20 + pad.length + bin.length, 8); head.writeUInt32LE(pad.length, 12);
  writeFileSync('public' + heroRing(id) + '.glb', Buffer.concat([head, pad, bin]));
  console.log(id, ring.cut, ring.stone, ring.metal, 20 + pad.length + bin.length);
}
