// The soft shadow inside the open Watch Roll: how much of the room each point of its leather and suede can see past the
// walls, the lid, the bolsters and the watches. Baked into COLOR_0, so a phone pays nothing for it. Only that channel is
// written. Run after scripts/restore-roll-grain.mjs; safe to re-run.   node scripts/bake-roll-shadow.mjs
import { readdirSync } from 'node:fs';
import { BufferAttribute, BufferGeometry, DoubleSide, Matrix4, Quaternion, Ray, Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const dir = 'public/atelier/designs/A1/', RAYS = 128, REACH = 70, only = process.argv[2] ?? '';
// cosine-weighted directions about +z, the same for every point (a little turned each time, so no banding)
const dirs = Array.from({ length: RAYS }, (_, i) => { const r = Math.sqrt((i + .5) / RAYS), a = i * 2.399963; return new Vector3(r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)); });
const cache = new Map();
for (const f of readdirSync(dir).filter(n => n.endsWith('.glb') && n.includes(only)).sort()) {
  const doc = await io.read(dir + f), nodes = doc.getRoot().listNodes(), size = f.match(/-(\d)\.glb/)[1];
  const lid = nodes.find(n => n.getExtras().ames_open), rest = lid.getRotation(), { axis, angle } = lid.getExtras().ames_open;
  const soft = ['Case body', 'Case body lining', 'Case lid', 'Case lid lining', 'Watch bolsters'].map(n => nodes.find(x => x.getName() === n));
  if (!cache.has(size)) {                                     // six leathers, one shape: bake each size once
    lid.setRotation(new Quaternion(...rest).multiply(new Quaternion().setFromAxisAngle(new Vector3(...axis).normalize(), angle * Math.PI / 180)).toArray());
    const root = nodes.find(n => n.getName().startsWith('AMES piece')), inv = new Matrix4().fromArray(root.getWorldMatrix()).invert();
    const toMm = n => inv.clone().multiply(new Matrix4().fromArray(n.getWorldMatrix())), tris = [];
    for (const n of nodes) { if (!n.getMesh() || /Pavé|prongs|Accent|glass|engraving|AMES appl/i.test(n.getName())) continue; const m = toMm(n);
      for (const p of n.getMesh().listPrimitives()) { const P = p.getAttribute('POSITION'), I = p.getIndices(), c = I ? I.getCount() : P.getCount(), v = new Vector3();
        for (let i = 0; i < c; i++) { v.fromArray(P.getElement(I ? I.getScalar(i) : i, [])).applyMatrix4(m); tris.push(v.x, v.y, v.z); } } }
    const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(new Float32Array(tris), 3));
    const bvh = new MeshBVH(geo), out = [], o = new Vector3(), nn = new Vector3(), d = new Vector3(), q = new Quaternion(), z = new Vector3(0, 0, 1), ray = new Ray();
    for (const n of soft) { const m = toMm(n), nm = m.clone().invert().transpose(), prim = n.getMesh().listPrimitives()[0], P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL'), col = new Uint8Array(P.getCount() * 4);
      for (let i = 0; i < P.getCount(); i++) { o.fromArray(P.getElement(i, [])).applyMatrix4(m); nn.fromArray(N.getElement(i, [])).transformDirection(nm); q.setFromUnitVectors(z, nn); ray.origin.copy(o).addScaledVector(nn, .35);
        let open = 0; for (const w of dirs) { ray.direction.copy(d.copy(w).applyQuaternion(q)); const hit = bvh.raycastFirst(ray, DoubleSide); open += hit && hit.distance < REACH ? (hit.distance / REACH) ** 1.5 * .6 : 1; }
        // light bounces about inside pale suede, so it never goes black
        const v = Math.round(255 * ((n.getName() === 'Watch bolsters' ? .34 : .3) + (n.getName() === 'Watch bolsters' ? .66 : .7) * Math.pow(open / RAYS, .75))); col.set([v, v, v, 255], i * 4); }
      out.push(col); }
    cache.set(size, out); lid.setRotation(rest);
  }
  soft.forEach((n, i) => n.getMesh().listPrimitives()[0].setAttribute('COLOR_0', doc.createAccessor().setType('VEC4').setNormalized(true).setBuffer(doc.getRoot().listBuffers()[0]).setArray(cache.get(size)[i].slice())));
  await io.write(dir + f, doc); console.log(f, cache.get(size).map(c => { let a = 0; for (let i = 0; i < c.length; i += 4) a += c[i]; return (a / c.length * 4 / 255).toFixed(2); }).join(' '));
}
