// The iced watch's case flank, the band of metal between the case back and the bezel, came out mirror polished. Under
// the studio's dark room a mirror flank reflects only darkness and reads as glass from the side and back ("I can see
// through the watch"). This moves the flank's faces (side-facing, below the dial) to the brushed steel the case back
// already wears, keeping the bezel and lug tops polished. The clasp section's plain links and the clasp blades go satin too. Runs after build-diamond-designs.py, before build-pearl-watch.py.
//   node scripts/finish-watch-flanks.mjs
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const DIAL_Z = 5.9;   // head millimetres; the flank is everything side-facing below the dial
const files = ['square', 'slim', 'pink-yellow', 'round'].map(s => `public/ames-engine/ames-iced-watch/web/watch-${s}.glb`);

for (const file of files) {
  const doc = await io.read(file);
  const root = doc.getRoot();
  const brushed = root.listMaterials().find(m => m.getName() === 'Brushed silver steel');
  let moved = 0;
  for (const node of root.listNodes().filter(n => n.getName() === 'Case and lugs' && n.getMesh())) {
    const M = node.getMatrix(), mesh = node.getMesh();
    for (const prim of mesh.listPrimitives().filter(p => p.getMaterial()?.getName() === 'Polished silver steel')) {
      const P = prim.getAttribute('POSITION');
      // the round case's wall is written without indices: give it the implicit list so it splits the same way
      const I = prim.getIndices() ?? doc.createAccessor().setType('SCALAR').setArray(Uint32Array.from({ length: P.getCount() }, (_, i) => i)).setBuffer(P.getBuffer());
      const keep = [], flank = [], a = [], b = [], c = [];
      const world = e => [0, 1, 2].map(r => M[r] * e[0] + M[4 + r] * e[1] + M[8 + r] * e[2] + M[12 + r]);
      for (let t = 0; t < I.getCount(); t += 3) {
        const ids = [I.getScalar(t), I.getScalar(t + 1), I.getScalar(t + 2)];
        const [A, B, C] = [world(P.getElement(ids[0], a)), world(P.getElement(ids[1], b)), world(P.getElement(ids[2], c))];
        const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const len = Math.hypot(...n) || 1, cz = (A[2] + B[2] + C[2]) / 3;
        (Math.abs(n[2] / len) <= .5 && cz < DIAL_Z ? flank : keep).push(...ids);
      }
      if (!flank.length) continue;
      const split = prim.clone().setMaterial(brushed);
      split.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(flank)).setBuffer(I.getBuffer()));
      prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(keep)).setBuffer(I.getBuffer()));
      mesh.addPrimitive(split);
      moved += flank.length / 3;
    }
  }
  // The plain links of the clasp section (no pavé) and the clasp blades: mirror polished, they went near-black against
  // the dark studio at some angles. Satin, like their clasp covers and the case back.
  let plain = 0;
  for (const link of root.listNodes().filter(n => /^Bracelet link \d+$/.test(n.getName()) && !n.listChildren().some(c => /Pavé/.test(c.getName())))) {
    for (const n of [link, ...link.listChildren()]) for (const p of n.getMesh()?.listPrimitives() ?? [])
      if (p.getMaterial()?.getName() === 'Polished silver steel') { p.setMaterial(brushed); plain++; }
  }
  for (const n of root.listNodes().filter(n => /^Clasp blade/.test(n.getName())))
    for (const p of n.getMesh()?.listPrimitives() ?? []) if (p.getMaterial()?.getName() === 'Polished silver steel') { p.setMaterial(brushed); plain++; }
  await io.write(file, doc);
  console.log(file.split('/').pop(), 'flank faces brushed:', moved, '· plain link and clasp parts satin:', plain);
}
