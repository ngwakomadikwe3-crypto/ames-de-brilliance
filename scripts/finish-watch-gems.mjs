// Coloured pavé on the house watches: Blender exports the carriers' 'house-…' materials plain; give each the
// transmission, sapphire index and the coloured volume the studio renders (the colours of the house's iced watch).
//   node scripts/finish-watch-gems.mjs <in.glb> [out.glb]      (before pack-design-glb.mjs)
import { readFile, writeFile } from 'node:fs/promises';
const COLOURS = { 'house-pink-sapphire': [0.96, 0.34, 0.51], 'house-yellow-sapphire': [0.98, 0.75, 0.19] };
const [input, output = input] = process.argv.slice(2);
const bytes = await readFile(input), length = bytes.readUInt32LE(12), doc = JSON.parse(bytes.subarray(20, 20 + length).toString());
let n = 0;
for (const m of doc.materials ?? []) {
  const colour = COLOURS[m.name.replace(/\.\d+$/, '')]; if (!colour) continue;
  m.pbrMetallicRoughness = { baseColorFactor: [0.99, 1, 1, 1], roughnessFactor: 0.012, metallicFactor: 0 };
  m.extensions = { ...m.extensions, KHR_materials_ior: { ior: 1.762 }, KHR_materials_transmission: { transmissionFactor: 1 }, KHR_materials_volume: { thicknessFactor: 1, attenuationColor: colour } };
  n++;
}
doc.extensionsUsed = [...new Set([...(doc.extensionsUsed ?? []), 'KHR_materials_ior', 'KHR_materials_transmission', 'KHR_materials_volume'])];
let json = Buffer.from(JSON.stringify(doc)); json = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 0x20)]);
const rest = bytes.subarray(20 + length), out = Buffer.alloc(12 + 8 + json.length + rest.length);
out.write('glTF', 0); out.writeUInt32LE(2, 4); out.writeUInt32LE(out.length, 8); out.writeUInt32LE(json.length, 12); out.writeUInt32LE(0x4e4f534a, 16);
json.copy(out, 20); rest.copy(out, 20 + json.length);
await writeFile(output, out);
console.log(`coloured ${n} pavé material(s)`);
