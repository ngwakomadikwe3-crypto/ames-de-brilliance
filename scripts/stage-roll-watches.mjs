// The Watch Roll shows how it is used (Dec 2026, the owner: "make sure the watches are staged inside the accessories
// for people to see how it works and the watch can be removed"; then "this looks far from reality and it looks like a
// toy"). As a real roll carries them: each watch is fastened round its own soft suede bolster, dial up, the whole
// bracelet showing round the cushion and the clasp resting on the lining; a gap between bolsters. The first version
// sat the watch heads on the roll's flat box pillows with the bracelets lost inside them (the toy look), so the box
// pillows are replaced by bolsters made to fit the watch's bracelet. The rest of the roll (leather, AMES, lid, lining,
// snap) is untouched. The watches are one group, "Staged watches", which the page hides and shows (ames:hide).
// Re-runnable on staged or unstaged rolls. Checks the watches stay inside the lining and clear the closed lid.
//   node scripts/stage-roll-watches.mjs
import { readdirSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { mergeDocuments, prune, unpartition } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

export const STAGED = 'Staged watches', BOLSTERS = 'Watch bolsters';
const WATCH = 'public/atelier/designs/W1/W1-classic-pave-watch.glb';
// mm, from scripts/ames-pieces/watch-case.mjs: pillow pitch, the lining's inner radius, the lid's lining radius
const PITCH = 70, LINING = 44.5, LID_INNER = 45.4, BOLSTER_LEN = 56;
const TILT = -90 * Math.PI / 180, Q = [Math.sin(TILT / 2), 0, 0, Math.cos(TILT / 2)];   // dial (+z) up (+y); 12 o'clock to the back

const drop = (node) => { const all = []; node.traverse(n => all.push(n)); all.forEach(n => n.dispose()); };
function cloneTree(doc, node) {
  const copy = doc.createNode(node.getName()).setTranslation(node.getTranslation()).setRotation(node.getRotation()).setScale(node.getScale())
    .setMesh(node.getMesh()).setExtras(structuredClone(node.getExtras()));
  for (const child of node.listChildren()) copy.addChild(cloneTree(doc, child));
  return copy;
}
/** Every vertex of a subtree, in the roll's millimetres: [x, y, z, isHead]. */
function vertices(node) {
  const out = [], walk = (n, head) => {
    head ||= /^Watch head/.test(n.getName());
    const mesh = n.getMesh();
    if (mesh) { const w = n.getWorldMatrix();
      for (const prim of mesh.listPrimitives()) { const pos = prim.getAttribute('POSITION'), v = [0, 0, 0];
        for (let k = 0; k < pos.getCount(); k++) { pos.getElement(k, v);
          out.push([(w[0] * v[0] + w[4] * v[1] + w[8] * v[2] + w[12]) * 1000, (w[1] * v[0] + w[5] * v[1] + w[9] * v[2] + w[13]) * 1000,
            (w[2] * v[0] + w[6] * v[1] + w[10] * v[2] + w[14]) * 1000, head]); } } }
    for (const c of n.listChildren()) walk(c, head);
  };
  walk(node, false); return out;
}

/** A soft suede bolster along x, with cushioned ends. Its section is the inside of the bracelet itself (section: the
 *  radius every 5 degrees about the loop's centre), so the bracelet lies on the suede all the way round, as a watch
 *  fastened over a cushion does, and the case rests on its top. In the roll root's millimetres. */
function bolster(x0, section, yc) {
  const NX = 40, NT = 72, END = 9, len = BOLSTER_LEN, P = [], UV = [], I = [];
  const mean = section.reduce((q, v) => q + v, 0) / section.length;
  for (let i = 0; i <= NX; i++) {
    const u = -len / 2 + len * i / NX, d = Math.max(0, Math.abs(u) - (len / 2 - END)) / END, s = Math.sqrt(Math.max(0, 1 - d * d)) * .985 + .015;
    for (let j = 0; j <= NT; j++) {
      const t = 2 * Math.PI * j / NT;
      const rad = section[j % NT] * s; P.push(x0 + u, yc + rad * Math.sin(t), rad * Math.cos(t)); UV.push(u / 256 + .5, (t * mean) / 256 + .5);
    }
  }
  for (let i = 0; i < NX; i++) for (let j = 0; j < NT; j++) { const r = NT + 1, p = i * r + j; I.push(p, p + 1, p + r, p + 1, p + r + 1, p + r); }
  const nrm = new Float32Array(P.length);
  for (let k = 0; k < I.length; k += 3) { const [A, B, C] = [I[k], I[k + 1], I[k + 2]].map(q => q * 3);
    const ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], vx = P[C] - P[A], vy = P[C + 1] - P[A + 1], vz = P[C + 2] - P[A + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const q of [A, B, C]) { nrm[q] += nx; nrm[q + 1] += ny; nrm[q + 2] += nz; } }
  // faces point outward (checked on the top row: the normal there points up)
  const N = []; for (let q = 0; q < nrm.length; q += 3) { const l = Math.hypot(nrm[q], nrm[q + 1], nrm[q + 2]) || 1; N.push(nrm[q] / l, nrm[q + 1] / l, nrm[q + 2] / l); }
  return { P, N, UV, I };
}

const files = readdirSync('public/atelier/designs/A1').filter(f => f.endsWith('.glb')).map(f => `public/atelier/designs/A1/${f}`);
for (const file of files) {
  const doc = await io.read(file), scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];
  const root = scene.listChildren()[0], count = Number(file.match(/-(\d)\.glb$/)[1]);
  for (const old of root.listChildren().filter(n => [STAGED, BOLSTERS, 'Watch pillows'].includes(n.getName()))) drop(old);
  await doc.transform(prune({ keepAttributes: true }));   // the leather's grain is drawn from attributes no texture names
  const lining = doc.getRoot().listMaterials().find(m => /suede/i.test(m.getName()) && !/bolster/i.test(m.getName()));
  if (!lining) throw Error(file + ': no suede lining material');
  // The bolsters a shade paler than the lining, so the cushion is plainly seen under the watch (the owner, 19 Dec 2026:
  // a dark one vanished in the shade and the watch seemed to float).
  const suede = doc.getRoot().listMaterials().find(m => m.getName() === 'Cream suede bolster')
    ?? lining.clone().setName('Cream suede bolster');
  suede.setBaseColorFactor([.56, .47, .35, 1]);

  const watch = await io.read(WATCH), before = new Set(doc.getRoot().listScenes());
  mergeDocuments(doc, watch);
  const added = doc.getRoot().listScenes().find(s => !before.has(s)), watchRoot = added.listChildren()[0];
  const staged = doc.createNode(STAGED).setExtras({ ames_staged: { label: 'watches', design: 'W1' } });
  root.addChild(staged);
  // a gold watch (the owner, 19 Dec 2026): the same W1, in its yellow gold
  watchRoot.traverse(n => n.getMesh()?.listPrimitives().forEach(q => { const m = q.getMaterial(), name = m?.getName() ?? '';
    if (/white gold/i.test(name)) m.setName(name.replace(/white gold/i, 'yellow gold')).setBaseColorFactor([1, .71, .30, 1]); }));

  let first, fit;
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * PITCH, holder = doc.createNode(`${STAGED} ${i + 1}`).setRotation(Q).setTranslation([x, 0, 0]);
    staged.addChild(holder);
    for (const part of [...(i ? first : watchRoot).listChildren()]) {
      const node = i ? cloneTree(doc, part) : part, e = { ...node.getExtras() };
      delete e.ames_link; delete e.ames_flat_x; node.setExtras(e);   // carried, never unclasped or laid flat
      holder.addChild(node);
    }
    first ??= holder;
    if (!fit) {
      // Seat the watch as low as the lining lets it: every vertex inside the lining (the clasp rests on it).
      const vs = vertices(holder); let lift = -Infinity, ceil = Infinity;
      for (const [, y, z] of vs) { const h = Math.sqrt(Math.max(0, (LINING - .4) ** 2 - z * z)); lift = Math.max(lift, -h - y); ceil = Math.min(ceil, h - y); }
      if (lift > ceil) throw Error(file + ': the watch does not fit the roll');
      // The bolster fills the bracelet's loop: from the case back down to the inside of the clasp, and out to the
      // inside of the bracelet's sides.
      const lifted = vs.map(([vx, y, z, head]) => [vx, y + lift, z, head]);
      const top = Math.min(...lifted.filter(v => v[3] && Math.abs(v[2]) < 12).map(v => v[1])) - .2;
      const bottom = Math.max(...lifted.filter(v => !v[3] && Math.abs(v[2]) < 6 && v[1] < top - 30).map(v => v[1])) + .3;
      // the inside of the loop, every 5 degrees: the nearest metal in that direction, less the nap of the suede
      const yc = (top + bottom) / 2, NT = 72, near = Array(NT).fill(Infinity);
      for (const [, y, z] of lifted) { const k = Math.round(Math.atan2(y - yc, z) / (2 * Math.PI) * NT + NT) % NT, d = Math.hypot(y - yc, z); near[k] = Math.min(near[k], d); }
      const filled = near.map((v, k) => Number.isFinite(v) ? v : Math.min(...[1, 2, 3, 4, 5].flatMap(q => [near[(k + q) % NT], near[(k - q + NT) % NT]])));
      // a stuffed cushion bridges the gaps between links: the tightest of each neighbourhood, then eased
      const tight = filled.map((_, k) => Math.min(...[-1, 0, 1].map(q => filled[(k + q + NT) % NT])) - .25);
      const section = tight.map((_, k) => Math.min(tight[k] + .15, [-2, -1, 0, 1, 2].reduce((q, o) => q + tight[(k + o + NT) % NT], 0) / 5));
      if (section.some(v => !(v > 10 && v < 45))) throw Error(file + ': the cushion has no sound section ' + section.map(v => v.toFixed(1)));
      const gap = filled.map((v, k) => v - section[k]);
      fit = { lift, section, yc, a: Math.max(...section), b: (top - bottom) / 2, gap: [Math.min(...gap), gap.reduce((q, v) => q + v, 0) / NT] };
    }
    holder.setTranslation([x, fit.lift, 0]);
  }
  watchRoot.dispose(); added.dispose();

  // The bolsters, one a watch, in a taupe suede.
  const mesh = doc.createMesh('Suede watch bolsters'), buf = doc.getRoot().listBuffers()[0];
  const parts = Array.from({ length: count }, (_, i) => bolster((i - (count - 1) / 2) * PITCH, fit.section, fit.yc));
  const P = [], N = [], UV = [], I = []; let off = 0;
  for (const g of parts) { P.push(...g.P); N.push(...g.N); UV.push(...g.UV); I.push(...g.I.map(q => q + off)); off += g.P.length / 3; }
  const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf);
  mesh.addPrimitive(doc.createPrimitive().setMaterial(suede)
    .setAttribute('POSITION', acc('VEC3', new Float32Array(P))).setAttribute('NORMAL', acc('VEC3', new Float32Array(N)))
    .setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(UV))).setIndices(acc('SCALAR', off > 65535 ? new Uint32Array(I) : new Uint16Array(I))));
  root.addChild(doc.createNode(BOLSTERS).setMesh(mesh));
  await doc.transform(prune({ keepAttributes: true }), unpartition());

  let reach = 0; for (const [, y, z] of vertices(staged)) reach = Math.max(reach, Math.hypot(y, z));
  if (reach > LID_INNER - .5) throw Error(`${file}: a staged watch reaches ${reach.toFixed(1)} mm, the lid's lining is at ${LID_INNER}`);
  await io.write(file, doc);
  console.log(file.split('/').pop(), `${count} watch${count > 1 ? 'es' : ''}, reach ${reach.toFixed(1)} mm, cushion to bracelet ${fit.gap.map(v => v.toFixed(2)).join(' / ')} mm (least / mean)`);
}
