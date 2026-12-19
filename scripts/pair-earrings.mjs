// Earrings sold as a pair are shown as a pair (Dec 2026 audit: the Solitaire Stud, the Little Star and Little Dome
// studs and the Lever-back Drop were built as one earring, so their page showed a single stud filling the screen,
// while the Cascade Drop and the Convertible Stud showed both).
// The pair is laid out as the house's own pairs are: two top nodes, "Earring left" and "Earring right", each turned
// upright and set to either side, so the try-on finds each earring and hangs it at its own lobe. Each earring has its
// own meshes, as in the house's pairs (the studio prepares every stone's geometry for its optics in place: a mesh
// shared by both earrings was prepared twice and the diamonds turned milky white). They share materials and keep
// their part names, so Make it yours (the metal, the centre stone's "accent") changes both. Idempotent: a model
// already in pairs is left as it is.
// --mirror: a hoop has a front, so the right one is turned the other way (x to -x), a true left and right.
//   node scripts/pair-earrings.mjs [--mirror] <glb> [<glb> ...]
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const mirror = process.argv.includes('--mirror');
for (const file of process.argv.slice(2).filter(a => a !== '--mirror')) {
  const doc = await io.read(file);
  const scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];
  const roots = scene.listChildren();
  if (roots.some(n => /^earring[ _](left|right)$/i.test(n.getName()))) { console.log(`${file}: already a pair`); continue; }
  if (roots.length !== 1) throw Error(`${file}: expected one earring, found ${roots.length} top nodes`);
  const piece = roots[0];
  // its width across the face, in metres, as the scene shows it
  const box = getBounds(piece), width = box.max[0] - box.min[0];
  const offset = Math.max(width * 0.7, width / 2 + 0.002);   // a clear gap between them, as in E1 and E2
  const rotation = piece.getRotation();
  // a mesh of its own: its primitives and their geometry copied; the material stays shared
  const ownMesh = mesh => {
    const m = doc.createMesh(mesh.getName()).setExtras({ ...mesh.getExtras() });
    for (const prim of mesh.listPrimitives()) {
      const p = doc.createPrimitive().setMode(prim.getMode()).setMaterial(prim.getMaterial()).setExtras({ ...prim.getExtras() });
      for (const sem of prim.listSemantics()) p.setAttribute(sem, prim.getAttribute(sem).clone());
      if (prim.getIndices()) p.setIndices(prim.getIndices().clone());
      m.addPrimitive(p);
    }
    return m;
  };
  const copy = (node, fresh) => {
    // the node's extras travel with it: they tell the studio what each part is (a stone's ames_gemstone_id and
    // ames_optical_mode; without them a diamond is drawn as plain white glass) and carry the order kit's spec
    const n = doc.createNode(node.getName()).setTranslation(node.getTranslation()).setScale(node.getScale()).setRotation(node.getRotation()).setExtras({ ...node.getExtras() });
    if (node.getMesh()) n.setMesh(fresh ? ownMesh(node.getMesh()) : node.getMesh());
    for (const c of node.listChildren()) n.addChild(copy(c, fresh));
    return n;
  };
  for (const [name, side] of [['Earring left', -1], ['Earring right', 1]]) {
    const holder = doc.createNode(name).setTranslation([side * offset, 0, 0])
      // a turn of a about the upright becomes 180 - a: [0, sin(a/2), 0, cos(a/2)] with its sine and cosine exchanged
      .setRotation(mirror && side > 0 ? [0, rotation[3], 0, rotation[1]] : rotation);
    const inner = copy(piece, side > 0); inner.setRotation([0, 0, 0, 1]);   // the holder carries the turn upright; the right earring gets its own meshes
    holder.addChild(inner); scene.addChild(holder);
  }
  const gone = []; piece.traverse(n => gone.push(n)); for (const n of gone.reverse()) n.dispose();   // the single earring, all of it
  await io.write(file, doc);
  console.log(`${file}: paired (${(width * 1000).toFixed(1)} mm wide, ${(offset * 1000).toFixed(1)} mm either side)`);
}
