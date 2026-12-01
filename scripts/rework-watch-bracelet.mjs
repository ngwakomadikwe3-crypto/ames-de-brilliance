// AMES iced watch v10: the bracelet meets the case as a modern watch's does.
//  - The links run on a new path: they leave each lug level with it and roll over toward the wrist, instead of
//    dropping 47° straight off the lug's lower edge (the step and kink you saw where the bracelet met the case).
//  - Solid end links: a polished piece fills the lug end to the first link, its full width and height, so there is
//    no gap or step between case and bracelet.
//  - The clasp: the two links over the fold-over clasp carry a polished cover in place of pavé, as a modern
//    deployant clasp has; the blade and catch underneath still open when the watch is unclasped.
// Every node, name, extra (ames_link, flat positions), material and the shared link meshes are kept.
//   node scripts/rework-watch-bracelet.mjs [in=web/watch-v9.glb] [out=web/watch-v10.glb]
import { NodeIO, Accessor } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, prune, dedup } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const folder = 'public/ames-engine/ames-iced-watch/web';
const [input = folder + '/watch-v9.glb', output = folder + '/watch-v10.glb'] = process.argv.slice(2);
const doc = await io.read(input), root = doc.getRoot(), buffer = root.listBuffers()[0];
const nodes = root.listNodes(), byName = n => nodes.find(x => x.getName() === n);
const links = nodes.filter(n => /^Bracelet link \d+$/.test(n.getName())).sort((a, b) => +a.getName().split(' ')[2] - +b.getName().split(' ')[2]);
const head = byName('Watch head (strap link)');
const N = links.length, CLASP = Math.floor(N / 2);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// --- 1. the path: level off the lug, rolling round to six o'clock (root frame: +y twelve o'clock, +z the dial) --------
const LUG = 24.6, Z0 = 4.6, HALF = 3.63, GAP = .3, PITCH = 7.804;
const need = 2 * (HALF + GAP) + (N - 1) * PITCH;
const shape = [[LUG, Z0], [29.4, Z0 - 1.1], [33.4, Z0 - 6.3], [35.2, Z0 - 17.5], [34.2, Z0 - 29.5], [30, Z0 - 41], [21.5, Z0 - 50], [11, Z0 - 54.5], [0, Z0 - 56]];
const curveFor = k => { const half = shape.map(([y, z]) => [y, Z0 + (z - Z0) * k]);
  const pts = [...half, ...half.slice(0, -1).reverse().map(([y, z]) => [-y, z])].map(([y, z]) => V(0, y, z));
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal'); };
let lo = .5, hi = 1.5, curve;
for (let i = 0; i < 50; i++) { const k = (lo + hi) / 2; curve = curveFor(k); if (curve.getLength() > need) hi = k; else lo = k; }
curve = curveFor((lo + hi) / 2);
const L = curve.getLength(), centre = V(0, 0, Z0 - 28);
links.forEach((n, i) => {
  const s = HALF + GAP + i * PITCH, u = s / L, p = curve.getPointAt(u), t = curve.getTangentAt(u);
  const nn = V(0, -t.z, t.y).normalize(); if (nn.dot(p.clone().sub(centre)) < 0) nn.negate();
  const y = nn.clone().sub(t.clone().multiplyScalar(nn.dot(t))).normalize(), z = new THREE.Vector3().crossVectors(t, y);
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(t, y, z));
  n.setTranslation(p.toArray()).setRotation(q.toArray());
});

// --- helpers: geometry into glTF primitives ---------------------------------------------------------------------------
const prim = (geo, material) => {
  geo = geo.index ? geo.toNonIndexed() : geo; geo.computeVertexNormals();
  return doc.createPrimitive().setMaterial(material)
    .setAttribute('POSITION', doc.createAccessor().setType(Accessor.Type.VEC3).setArray(new Float32Array(geo.getAttribute('position').array)).setBuffer(buffer))
    .setAttribute('NORMAL', doc.createAccessor().setType(Accessor.Type.VEC3).setArray(new Float32Array(geo.getAttribute('normal').array)).setBuffer(buffer));
};
const local = n => new THREE.Matrix4().fromArray(n.getMatrix());
const linkMaterial = byName('Bracelet link 1 metal').getMesh().listPrimitives()[0].getMaterial();
// Broad flat faces (end links, clasp cover) are satin-brushed, as on today's bracelets: a mirror-flat face reads
// black in a dark room. The engine keys the satin finish (and still the metal colour) off this material's name.
const satinMaterial = root.listMaterials().find(m => /satin|brushed/i.test(m.getName())) ?? linkMaterial;

// --- 2. solid end links (in the head's strap frame: x along the strap, y the dial side, z across) -----------------------
const rrect = (cx, w, h, r, toPoint) => { const out = [];
  for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]])
    for (let k = 0; k <= 4; k++) { const a = (a0 + k * 22.5) * Math.PI / 180; out.push(toPoint(sx * (w / 2 - r) + r * Math.cos(a), sy * (h / 2 - r) + r * Math.sin(a))); }
  return out; };
const H = local(head), Hinv = H.clone().invert();
for (const [link, side] of [[links[0], 1], [links[N - 1], -1]]) {
  const M = Hinv.clone().multiply(local(link));             // link frame -> head strap frame (both children of the piece)
  // the lug's end face, just inside the lug, and the link's near face, just inside the link
  const lugFace = rrect(0, 23.2, 7.0, 1.4, (a, b) => V(side * (LUG - .35), .2 + b, a));
  const nearX = side > 0 ? -HALF + .25 : HALF - .25;       // the end of the link nearer the head
  const linkFace = rrect(0, 19.7, 3.0, 1.0, (a, b) => V(nearX, -.12 + b, a).applyMatrix4(M));
  const geo = new ConvexGeometry([...lugFace, ...linkFace]);
  const node = doc.createNode('Solid end link ' + (side > 0 ? 'twelve' : 'six')).setMesh(doc.createMesh('White gold solid end link').addPrimitive(prim(geo, satinMaterial)));
  head.addChild(node);
}

// --- 3. the clasp cover: satin-brushed, over the two links that open at the clasp -------------------------------------------
for (const link of [links[CLASP - 1], links[CLASP]]) {
  for (const c of link.listChildren()) if (/^Pavé/.test(c.getName())) { link.removeChild(c); c.dispose(); }
  const g = new RoundedBoxGeometry(7.1, .95, 19.5, 3, .38); g.translate(0, 1.18, 0);
  link.addChild(doc.createNode(link.getName() + ' clasp cover').setMesh(doc.createMesh('White gold clasp cover').addPrimitive(prim(g, satinMaterial))));
}
const ex = root.listNodes().find(n => n.getExtras()?.ames_bracelet);
if (ex) { const e = ex.getExtras(); e.ames_bracelet = { ...e.ames_bracelet, clasp: 'deployant clasp with brushed cover' }; ex.setExtras(e); }

await doc.transform(prune({ keepLeaves: true }), dedup(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(output, doc);
console.log('watch v10', output, 'path', L.toFixed(1), 'need', need.toFixed(1));
