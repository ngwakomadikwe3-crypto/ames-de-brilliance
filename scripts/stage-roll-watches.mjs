// The Watch Roll shows how it is used (Dec 2026, the owner: "make sure the watches are staged inside the accessories
// for people to see how it works and the watch can be removed"). Each pillow carries an AMES watch (W1, The Classic
// Pavé) as it travels: dial up on the pillow, its bracelet round the cushion. The watches are one group, "Staged
// watches", which the page hides and shows (ames:hide), so a customer can take them out and put them back.
// Nothing of the roll itself changes (its leather, stitching, lid and pillows were reviewed and stay as they are).
// Links that sit wholly inside the cushion are left out: they cannot be seen, and every stone costs a phone time.
// Re-runnable: an earlier staging is removed first. Checks every watch clears the closed lid.
//   node scripts/stage-roll-watches.mjs
import { readdirSync } from 'node:fs';
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { mergeDocuments, prune, unpartition } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

export const STAGED = 'Staged watches';
const WATCH = 'public/atelier/designs/W1/W1-classic-pave-watch.glb';
const PITCH = 70, PILLOW_TOP = 21.2, LID_INNER = 45.4, CUSHION_HALF = 33;   // mm, from scripts/ames-pieces/watch-case.mjs
// dial (+z) up (+y), flat on the pillow as a roll carries it (tipped toward the front it would not clear the closed
// lid: the check below); 12 o'clock to the back
const TILT = -90 * Math.PI / 180, Q = [Math.sin(TILT / 2), 0, 0, Math.cos(TILT / 2)];

/** Copy a node tree; meshes are shared, so a second watch costs no file size. */
function cloneTree(doc, node) {
  const copy = doc.createNode(node.getName()).setTranslation(node.getTranslation()).setRotation(node.getRotation()).setScale(node.getScale())
    .setMesh(node.getMesh()).setExtras(structuredClone(node.getExtras()));
  for (const child of node.listChildren()) copy.addChild(cloneTree(doc, child));
  return copy;
}
/** Remove a whole subtree (collected first: disposing while walking skips nodes). */
const drop = (node) => { const all = []; node.traverse(n => all.push(n)); all.forEach(n => n.dispose()); };
const mm = (node) => { const b = getBounds(node); return { min: b.min.map(v => v * 1000), max: b.max.map(v => v * 1000) }; };

const files = readdirSync('public/atelier/designs/A1').filter(f => f.endsWith('.glb')).map(f => `public/atelier/designs/A1/${f}`);
for (const file of files) {
  const doc = await io.read(file), scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];
  const root = scene.listChildren()[0];
  for (const old of root.listChildren().filter(n => n.getName() === STAGED)) drop(old);
  await doc.transform(prune());
  const count = Number(file.match(/-(\d)\.glb$/)[1]);

  const watch = await io.read(WATCH), before = new Set(doc.getRoot().listScenes());
  mergeDocuments(doc, watch);
  const added = doc.getRoot().listScenes().find(s => !before.has(s)), watchRoot = added.listChildren()[0];
  const staged = doc.createNode(STAGED).setExtras({ ames_staged: { label: 'watches', design: 'W1' } });
  root.addChild(staged);

  let first;
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * PITCH;
    const holder = doc.createNode(`${STAGED} ${i + 1}`).setRotation(Q);
    staged.addChild(holder);
    for (const part of [...(i ? first : watchRoot).listChildren()]) holder.addChild(i ? cloneTree(doc, part) : part);
    first ??= holder;
    // seat the case back on the pillow's crown
    const head = holder.listChildren().find(n => /^Watch head/.test(n.getName()));
    if (!head) throw Error(`no watch head: ${i} ${holder.listChildren().length} ${watchRoot.listChildren().length}`);
    holder.setTranslation([x, 0, 0]); const lift = PILLOW_TOP + .3 - mm(head).min[1];
    holder.setTranslation([x, lift, 0]);
    for (const link of [...holder.listChildren()]) {
      const e = { ...link.getExtras() }; delete e.ames_link; delete e.ames_flat_x; link.setExtras(e);   // carried, never laid flat
      if (link === head) continue;
      const b = mm(link), inside = b.max[1] < PILLOW_TOP - 10 && b.min[2] > -CUSHION_HALF && b.max[2] < CUSHION_HALF;
      if (inside) drop(link);
    }
  }
  watchRoot.dispose(); added.dispose();
  await doc.transform(prune(), unpartition());

  // the closed lid: every staged vertex stays inside the lining (radius about the roll's axis)
  let reach = 0;
  staged.traverse(n => { const mesh = n.getMesh(); if (!mesh) return; const w = n.getWorldMatrix();
    for (const p of mesh.listPrimitives()) { const pos = p.getAttribute('POSITION'), v = [0, 0, 0];
      for (let k = 0; k < pos.getCount(); k++) { pos.getElement(k, v);
        const y = (w[1] * v[0] + w[5] * v[1] + w[9] * v[2] + w[13]) * 1000, z = (w[2] * v[0] + w[6] * v[1] + w[10] * v[2] + w[14]) * 1000;
        reach = Math.max(reach, Math.hypot(y, z)); } } });
  if (reach > LID_INNER - .5) throw Error(`${file}: a staged watch reaches ${reach.toFixed(1)} mm, the lid's lining is at ${LID_INNER}`);
  await io.write(file, doc);
  console.log(file.split('/').pop(), `${count} watch${count > 1 ? 'es' : ''}, reach ${reach.toFixed(1)} mm`);
}
