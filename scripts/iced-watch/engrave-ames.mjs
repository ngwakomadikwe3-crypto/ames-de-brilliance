// The jewellery is AMES; HOUSEofAMES is the app (owner, 23 Dec 2026). The watches' case backs and clasps were engraved with
// the app's name. Only the two engravings are replaced, each from a fresh build of the same watch (scripts/build-watches.sh
// parts); every other part of the approved models is untouched.
//   node scripts/iced-watch/engrave-ames.mjs <fresh builds dir>      (W1 W2 W3-W6 ICED RECT SLIM K17 S18 .glb)
import { NodeIO, getBounds } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'; import { readdirSync } from 'node:fs';
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const dir = process.argv[2], D = 'public/atelier/designs', I = 'public/ames-engine/ames-iced-watch/web';
const files = { W1: `${D}/W1/W1-classic-pave-watch.glb`, W2: `${D}/W2/W2-square-boutique-watch.glb`, W3: `${D}/W3/W3-oval-watch.glb`, W4: `${D}/W4/W4-emerald-cushion-watch.glb`, W5: `${D}/W5/W5-deco-watch.glb`, W6: `${D}/W6/W6-snow-watch.glb`,
  K17: `${D}/K17/K17-first-watch.glb`, S18: `${D}/S18/S18-easy-read-watch.glb`, ICED: `${I}/watch-iced-v3.glb`, RECT: `${I}/watch-gem-rect-v3.glb`, SLIM: `${I}/watch-gem-slim-v3.glb` };
const NAMES = ['Case back engraving', 'Clasp engraving'];
const count = n => n.getMesh().listPrimitives().reduce((k, p) => k + p.getAttribute('POSITION').getCount(), 0), find = (doc, name) => doc.getRoot().listNodes().filter(n => n.getName() === name && n.getMesh());
const fresh = {}; for (const c of Object.keys(files)) { const doc = await io.read(`${dir}/${c}.glb`); await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' })); fresh[c] = Object.fromEntries(NAMES.map(n => [n, find(doc, n)[0]])); }
const mid = b => b.min.map((v, i) => (v + b.max[i]) / 2);
function engrave(doc, node, from) {
  const was = getBounds(node), old = node.getMesh(), material = old.listPrimitives()[0].getMaterial(), buffer = doc.getRoot().listBuffers()[0], mesh = doc.createMesh(from.getMesh().getName());
  for (const p of from.getMesh().listPrimitives()) {
    const q = doc.createPrimitive().setMaterial(material); q.setIndices(doc.createAccessor().setType('SCALAR').setArray(p.getIndices().getArray().slice()).setBuffer(buffer));
    for (const s of ['POSITION', 'NORMAL']) q.setAttribute(s, doc.createAccessor().setType('VEC3').setArray(p.getAttribute(s).getArray().slice()).setNormalized(p.getAttribute(s).getNormalized()).setBuffer(buffer));
    mesh.addPrimitive(q);
  }
  node.setMesh(mesh).setTranslation(from.getTranslation()).setRotation(from.getRotation()).setScale(from.getScale());
  if (!old.listParents().some(x => x.propertyType === 'Node')) { const data = old.listPrimitives().flatMap(p => [p.getIndices(), ...p.listAttributes()]); for (const p of old.listPrimitives()) p.dispose(); old.dispose();
    for (const a of data) if (!a.listParents().some(x => x.propertyType === 'Primitive')) a.dispose(); }
  const now = getBounds(node), off = Math.hypot(...mid(was).map((v, i) => v - mid(now)[i])), size = Math.hypot(...was.max.map((v, i) => v - was.min[i]));
  if (off > size * 0.06) throw Error(`${node.getName()} landed ${(off * 1000).toFixed(2)} mm away`);
}
const done = {};
for (const [c, f] of Object.entries(files)) { const doc = await io.read(f); done[c] = count(find(doc, NAMES[0])[0]);
  for (const n of NAMES) for (const node of find(doc, n)) engrave(doc, node, fresh[c][n]); await io.write(f, doc); console.log('AMES', f.split('/').pop()); }
// the Watch Roll holds copies of the watches: each known by the size of its old engraving
for (const f of readdirSync(`${D}/A1`).filter(x => x.endsWith('.glb')).map(x => `${D}/A1/${x}`).concat('public/ames-engine/ames-watch-roll/web/watch-roll-v2.glb')) {
  const doc = await io.read(f), backs = find(doc, NAMES[0]), clasps = find(doc, NAMES[1]); if (!backs.length) continue;
  const which = backs.map(b => Object.keys(done).find(c => done[c] === count(b))); if (which.some(w => !w)) throw Error(`${f}: a watch not recognised ${backs.map(count)}`);
  backs.forEach((b, i) => engrave(doc, b, fresh[which[i]][NAMES[0]])); clasps.forEach((k, i) => engrave(doc, k, fresh[which[i]][NAMES[1]]));
  await io.write(f, doc); console.log('AMES', f.split('/').pop(), which.join());
}
