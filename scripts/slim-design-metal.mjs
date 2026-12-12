// Lighter metal for the heaviest made-to-order pieces (Dec 2026 audit: the Rivière Drop carried 814k triangles of
// settings, the Tennis Line 365k, enough to stall a phone). The metal parts are simplified within a tiny shape
// tolerance (meshopt's simplifier, within 1% of each part's own size, borders locked); the stones are left exactly as
// they are (each its own part: the gem optics trace them one by one).
//   node scripts/slim-design-metal.mjs <file.glb> [ratio=0.2]   then node scripts/compress-glb.mjs <file.glb>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplifyPrimitive } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const [file, ratioArg] = process.argv.slice(2);
const ratio = Number(ratioArg ?? 0.2), error = Number(process.argv[4] ?? 0.01);   // error: of the part's own size (a setting is ~5 mm: 0.01 is 0.05 mm)
const doc = await io.read(file);
await doc.transform(weld());
const isMetal = m => !!m && (m.getMetallicFactor() >= 0.9 || /gold|silver|platinum|metal/i.test(m.getName()));
let before = 0, after = 0;
for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
  if (!isMetal(prim.getMaterial())) continue;
  const tris = prim.getIndices().getCount() / 3; before += tris;
  simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio, error, lockBorder: true });
  after += prim.getIndices().getCount() / 3;
}
await io.write(file, doc);
console.log(file, `metal ${Math.round(before / 1000)}k -> ${Math.round(after / 1000)}k triangles`);
