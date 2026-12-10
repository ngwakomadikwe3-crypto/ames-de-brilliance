// Every Blender-built watch (W1 The Classic Pavé, W2 The Square Boutique, the Gemstones catalogue's rectangle and slim,
// the iced watch's Original) wore its case back in the same mirror-polished white gold as its bezel. Under the studio's
// dark room a mirror back reflects only darkness, so from behind the watch read as dark glass ("I can see through the
// watch at the back"). This gives the back, its ring, frame and plate their own brushed white gold, which the studio
// finishes as satin (any material named brushed or satin). Idempotent; build-watches.sh runs it after packing.
//   node scripts/finish-watch-backs.mjs [file.glb ...]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const SATIN = 'Brushed white gold | satin case back';
const files = process.argv.slice(2).length ? process.argv.slice(2) : [
  'public/atelier/designs/W1/W1-classic-pave-watch.glb', 'public/atelier/designs/W2/W2-square-boutique-watch.glb',
  'public/ames-engine/ames-iced-watch/web/watch-gem-rect-v2.glb', 'public/ames-engine/ames-iced-watch/web/watch-gem-slim-v2.glb',
  'public/ames-engine/ames-iced-watch/web/watch-iced-v2.glb'];

for (const file of files) {
  const doc = await io.read(file);
  const root = doc.getRoot();
  let satin = root.listMaterials().find(m => m.getName() === SATIN), moved = 0;
  for (const node of root.listNodes().filter(n => /^Case back( ring| frame| plate)?$/.test(n.getName()) && n.getMesh())) {
    for (const prim of node.getMesh().listPrimitives()) {
      const m = prim.getMaterial();
      if (!m || !/white gold \| visual study/i.test(m.getName())) continue;
      satin ??= m.clone().setName(SATIN).setRoughnessFactor(.34);
      prim.setMaterial(satin); moved++;
    }
  }
  await io.write(file, doc);
  console.log(file.split('/').pop(), 'case-back parts made satin:', moved);
}
