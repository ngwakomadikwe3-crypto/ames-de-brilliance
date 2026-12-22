// node scripts/earrings/add-backs.mjs   (idempotent: an earring that has its back is left alone)
// Every stud and drop earring is shown with what holds it in the ear (owner, 21 Dec 2026: "the earrings seem to not
// have a stopper"). The Cascade Drop, the Convertible Stud and the Long Drop had a post but nothing on it; the
// Solitaire Stud and the two children's studs had neither, though their descriptions promise one. Each gets a 0.8 mm
// post where it has none (10 mm, the usual length), and on it a butterfly back (adults) or a round screw back
// (the children's studs, as described), 3 mm in from the post's tip, in the earring's own metal so it changes with it.
// Hoops (E4) close on themselves and the lever-back (S3) has its lever: neither needs one.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { readdirSync } from 'node:fs';

const BACKS = { E1: 'butterfly', E2: 'butterfly', E3: 'butterfly', E5: 'butterfly', K1: 'screw', K8: 'screw', K10: 'screw', K15: 'screw' };
const POST_R = 0.4, POST_LEN = 10, IN_FROM_TIP = 3;   // mm

await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

// --- small geometry kit, in millimetres, the post along -z (the earring faces +z) -------------------------------
const mesh = () => ({ p: [], i: [] });
const add = (m, verts, tris) => { const b = m.p.length / 3; m.p.push(...verts.flat()); m.i.push(...tris.flat().map(k => k + b)); };
/** A solid turned about the post axis: profile [[radius, z], ...] from one end to the other. */
function lathe(m, cx, cy, profile, seg = 32) {
  const v = [], t = [];
  for (const [r, z] of profile) for (let s = 0; s < seg; s++) { const a = (s / seg) * Math.PI * 2; v.push([cx + r * Math.cos(a), cy + r * Math.sin(a), z]); }
  for (let k = 0; k < profile.length - 1; k++) for (let s = 0; s < seg; s++) {
    const a = k * seg + s, b = k * seg + (s + 1) % seg, c = a + seg, d = b + seg; t.push([a, c, b], [b, c, d]);
  }
  add(m, v, t);
}
/** A rounded flat plate in the xy plane, thickness along z. */
function plate(m, cx, cy, z, w, h, th, seg = 40) {
  const v = [], t = [], ring = [];
  for (let s = 0; s < seg; s++) { const a = (s / seg) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);   // a superellipse: a rounded rectangle
    ring.push([cx + (w / 2) * Math.sign(c) * Math.abs(c) ** 0.45, cy + (h / 2) * Math.sign(sn) * Math.abs(sn) ** 0.45]); }
  for (const zz of [z - th / 2, z + th / 2]) for (const [x, y] of ring) v.push([x, y, zz]);
  v.push([cx, cy, z - th / 2], [cx, cy, z + th / 2]); const c0 = 2 * seg, c1 = 2 * seg + 1;
  for (let s = 0; s < seg; s++) { const n = (s + 1) % seg; t.push([c0, n, s], [c1, seg + s, seg + n], [s, n, seg + s], [n, seg + n, seg + s]); }
  add(m, v, t);
}
/** A curled wing: part of a tube (radius r, wall th) along y, the arc from a0 to a1 in the xz plane about (x, z). */
function curl(m, x, cy, z, r, th, len, a0, a1, seg = 20) {
  const v = [], t = [];
  for (const y of [cy - len / 2, cy + len / 2]) for (const rr of [r, r - th]) for (let s = 0; s <= seg; s++) {
    const a = a0 + (a1 - a0) * s / seg; v.push([x + rr * Math.cos(a), y, z + rr * Math.sin(a)]); }
  const n = seg + 1, idx = (end, wall, s) => end * 2 * n + wall * n + s;
  for (let s = 0; s < seg; s++) for (const wall of [0, 1]) {
    const a = idx(0, wall, s), b = idx(0, wall, s + 1), c = idx(1, wall, s), d = idx(1, wall, s + 1); t.push(wall ? [a, b, c] : [a, c, b], wall ? [b, d, c] : [b, c, d]); }
  for (const end of [0, 1]) for (let s = 0; s < seg; s++) { const a = idx(end, 0, s), b = idx(end, 0, s + 1), c = idx(end, 1, s), d = idx(end, 1, s + 1); t.push(end ? [a, b, c] : [a, c, b], end ? [b, d, c] : [b, c, d]); }
  for (const end of [0, seg]) { const a = idx(0, 0, end), b = idx(0, 1, end), c = idx(1, 0, end), d = idx(1, 1, end); t.push([a, b, c], [b, d, c]); }
  add(m, v, t);
}

function back(kind, cx, cy, tipZ, hasPost, postTop) {
  const m = mesh();
  if (!hasPost) lathe(m, cx, cy, [[0, postTop], [POST_R, postTop], [POST_R, tipZ + 0.4], [POST_R * 0.7, tipZ + 0.08], [0, tipZ]]);   // the post, its tip eased
  const at = tipZ + IN_FROM_TIP;   // the back's face towards the ear
  if (kind === 'screw') {          // a round nut, its edge softened, the side towards the ear flat
    lathe(m, cx, cy, [[0.42, at], [2.2, at], [2.5, at - 0.3], [2.5, at - 1.6], [2.2, at - 2.1], [1.2, at - 2.3], [0.42, at - 2.3], [0.42, at]], 40);
  } else {                         // a butterfly: a plate, two wings curled forward to grip the post, a tube behind
    plate(m, cx, cy, at - 1.3, 6.2, 4.6, 0.35);
    curl(m, cx - 1.15, cy, at - 0.9, 1.05, 0.32, 4.2, Math.PI * 0.05, Math.PI * 1.15);
    curl(m, cx + 1.15, cy, at - 0.9, 1.05, 0.32, 4.2, -Math.PI * 0.15, Math.PI * 0.95);
    lathe(m, cx, cy, [[0.42, at - 1.4], [0.85, at - 1.4], [0.85, at - 2.6], [0.42, at - 2.6], [0.42, at - 1.4]], 24);
  }
  return m;
}

for (const [code, kind] of Object.entries(BACKS)) {
  const file = `public/atelier/designs/${code}/` + readdirSync(`public/atelier/designs/${code}`).find(f => f.endsWith('.glb'));
  const doc = await io.read(file), root = doc.getRoot(), scene = root.listScenes()[0], buffer = root.listBuffers()[0];
  const metal = root.listMaterials().find(mt => mt.getMetallicFactor() >= 0.9);
  let changed = false;
  for (const ear of scene.listChildren().flatMap(function all(n) { return [n, ...n.listChildren().flatMap(all)]; })) {
    const side = ear.getName().match(/^Earring (left|right)$/)?.[1]; if (!side) continue;
    if (ear.listChildren().some(c => /^Earring back/.test(c.getName()))) continue;
    // the earring's points in world millimetres
    const pts = [];
    ear.traverse(n => { const mh = n.getMesh(); if (!mh) return; const w = n.getWorldMatrix();
      for (const pr of mh.listPrimitives()) { const a = pr.getAttribute('POSITION'), v = [0, 0, 0];
        for (let i = 0; i < a.getCount(); i++) { a.getElement(i, v);
          pts.push([0, 1, 2].map(k => (w[k] * v[0] + w[4 + k] * v[1] + w[8 + k] * v[2] + w[12 + k]) * 1000)); } } });
    const zmin = Math.min(...pts.map(p => p[2])), tip = pts.filter(p => p[2] < zmin + 0.8);
    const span = k => Math.max(...tip.map(p => p[k])) - Math.min(...tip.map(p => p[k]));
    const hasPost = span(0) < 1.2 && span(1) < 1.2;   // a thin end: the post is there
    const xs = hasPost ? tip : pts, cx = (Math.min(...xs.map(p => p[0])) + Math.max(...xs.map(p => p[0]))) / 2, cy = (Math.min(...xs.map(p => p[1])) + Math.max(...xs.map(p => p[1]))) / 2;
    const tipZ = hasPost ? zmin : zmin - POST_LEN;
    const g = back(kind, cx, cy, tipZ, hasPost, zmin + 0.3);
    // into the earring's own frame (its parent is the scene): p_local = R⁻¹ (p_world − T)
    const [qx, qy, qz, qw] = ear.getRotation(), T = ear.getTranslation(), S = ear.getScale();
    const inv = v => { const [x, y, z] = [v[0] / 1000 - T[0], v[1] / 1000 - T[1], v[2] / 1000 - T[2]];
      const ix = -qx, iy = -qy, iz = -qz, iw = qw;   // rotate by the conjugate
      const tx = 2 * (iy * z - iz * y), ty = 2 * (iz * x - ix * z), tz = 2 * (ix * y - iy * x);
      return [(x + iw * tx + iy * tz - iz * ty) / S[0], (y + iw * ty + iz * tx - ix * tz) / S[1], (z + iw * tz + ix * ty - iy * tx) / S[2]]; };
    const local = new Float32Array(g.p.length);
    for (let i = 0; i < g.p.length; i += 3) local.set(inv([g.p[i], g.p[i + 1], g.p[i + 2]]), i);
    const normal = new Float32Array(local.length);   // smooth normals: each point the sum of its faces
    for (let t = 0; t < g.i.length; t += 3) {
      const [a, b, c] = [g.i[t] * 3, g.i[t + 1] * 3, g.i[t + 2] * 3], e1 = [0, 1, 2].map(k => local[b + k] - local[a + k]), e2 = [0, 1, 2].map(k => local[c + k] - local[a + k]);
      const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      for (const v of [a, b, c]) for (let k = 0; k < 3; k++) normal[v + k] += n[k];
    }
    for (let i = 0; i < normal.length; i += 3) { const l = Math.hypot(normal[i], normal[i + 1], normal[i + 2]) || 1; normal[i] /= l; normal[i + 1] /= l; normal[i + 2] /= l; }
    const position = doc.createAccessor().setType('VEC3').setArray(local).setBuffer(buffer);
    const indices = doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(g.i)).setBuffer(buffer);
    const prim = doc.createPrimitive().setAttribute('POSITION', position).setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(normal).setBuffer(buffer)).setIndices(indices).setMaterial(metal);
    const node = doc.createNode(`Earring back ${side}`).setMesh(doc.createMesh(`Earring back ${side}`).addPrimitive(prim));
    node.setExtras({ ames_part: kind === 'screw' ? 'screw back' : 'butterfly back', ames_added_post: !hasPost });
    ear.addChild(node); changed = true;
    console.log(`${code} ${side}: ${hasPost ? 'post found' : 'post added'}, ${kind} back at ${(tipZ + IN_FROM_TIP).toFixed(1)} mm`);
  }
  if (changed) await io.write(file, doc);
}
