// The Watch Roll in genuine full-grain leather, not ostrich (Dec 2026): renames the leather material in each built
// file (no geometry touched; stitch-watch-roll.mjs does the same when it regenerates).
//   node scripts/leather-watch-roll.mjs
import { readdirSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const files = readdirSync('public/atelier/designs/A1').filter(f => f.endsWith('.glb')).map(f => `public/atelier/designs/A1/${f}`);
files.push('public/ames-engine/ames-watch-roll/web/watch-roll-v2.glb');
for (const f of files) {
  const doc = await io.read(f); let n = 0;
  for (const m of doc.getRoot().listMaterials()) if (/ostrich/i.test(m.getName())) { m.setName('Genuine leather | full grain'); n++; }
  await io.write(f, doc); console.log(f.split('/').pop(), n);
}
