// Takes the stitching off the Watch Roll (Dec 2026, at the owner's request): the saddle-stitch thread and its punched
// holes are removed from every roll model; the leather, lining, snap and the padded AMES letters stay as they are.
//   node scripts/strip-roll-stitching.mjs <file.glb>...   (each file is rewritten; run scripts/compress-glb.mjs after)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const STITCH = /saddle cord|punched hole|thread|stitch/i;
for (const file of process.argv.slice(2)) {
  const doc = await io.read(file);
  let removed = 0;
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) if (STITCH.test(prim.getMaterial()?.getName() ?? '')) { prim.dispose(); removed++; }
  for (const node of doc.getRoot().listNodes()) { const mesh = node.getMesh(); if (mesh && !mesh.listPrimitives().length) { mesh.dispose(); if (!node.listChildren().length) node.dispose(); } }
  await doc.transform(prune({ keepAttributes: true }));   // keep the UVs: the engine draws the leather's grain from them
  await io.write(file, doc);
  console.log(file, 'stitch parts removed:', removed);
}
