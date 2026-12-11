// AMES on the accessories (Dec 2026: "the jewelry is called ames ... and also brand the accessories").
// The Watch Roll gets the house name in applied polished letters, wide-set like the wordmark, on the front of the
// lid above the snap. The letters are children of the hinged lid, so they open with it, and they share the snap's
// white gold. Idempotent: a file that already has the mark is left as it is.
//   node scripts/brand-watch-roll.mjs            (every A1 roll + the boutique roll)
import { readdirSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const MARK = 'AMES mark (applied letters)';

// Block capitals as stroke segments in a 1-unit-tall box (x right, y up).
const W = { A: 0.78, M: 0.9, E: 0.62, S: 0.66 };
const STROKES = {
  A: [[0, 0, 0.39, 1], [0.78, 0, 0.39, 1], [0.17, 0.36, 0.61, 0.36]],
  M: [[0.05, 0, 0.05, 1], [0.05, 1, 0.45, 0.42], [0.45, 0.42, 0.85, 1], [0.85, 1, 0.85, 0]],
  E: [[0.06, 0, 0.06, 1], [0.06, 1, 0.62, 1], [0.06, 0.5, 0.52, 0.5], [0.06, 0, 0.62, 0]],
  S: [[0.64, 1, 0.08, 1], [0.08, 1, 0.08, 0.5], [0.08, 0.5, 0.58, 0.5], [0.58, 0.5, 0.58, 0], [0.58, 0, 0.02, 0]],
};

/** The letters as boxes in mm, in a local frame: u along the roll, v up the lid, n out of the leather. */
function letters(height = 6.2, stroke = 0.95, depth = 0.8, track = 0.62) {
  const quads = []; let x = 0;
  const word = 'AMES', total = [...word].reduce((s, c, i) => s + W[c] * height + (i ? track * height : 0), 0);
  x = -total / 2;
  for (const c of word) {
    for (const [x0, y0, x1, y1] of STROKES[c]) {
      const ax = x + x0 * height, ay = (y0 - 0.5) * height, bx = x + x1 * height, by = (y1 - 0.5) * height;
      const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, px = -uy * stroke / 2, py = ux * stroke / 2;
      const ex = ux * stroke / 2, ey = uy * stroke / 2;   // square ends overlap at the joints
      quads.push([[ax - ex + px, ay - ey + py], [bx + ex + px, by + ey + py], [bx + ex - px, by + ey - py], [ax - ex - px, ay - ey - py]]);
    }
    x += W[c] * height + track * height;
  }
  return { quads, depth };
}

/** The lid's outer radius round the roll's axis (x), at the front, from the lid mesh itself. */
function lidRadius(doc) {
  const lid = doc.getRoot().listNodes().find(n => n.getName() === 'Case lid');
  const p = lid.getMesh().listPrimitives()[0].getAttribute('POSITION'), wm = lid.getWorldMatrix(), v = [0, 0, 0];
  let r = 0;
  for (let i = 0; i < p.getCount(); i++) {
    p.getElement(i, v);
    const w = [0, 1, 2].map(k => (wm[k] * v[0] + wm[4 + k] * v[1] + wm[8 + k] * v[2] + wm[12 + k]) * 1000);
    if (Math.abs(w[0]) < 25 && w[1] > 5 && w[1] < 25 && w[2] > 0) r = Math.max(r, Math.hypot(w[1], w[2]));
  }
  return r;
}

async function brand(file) {
  const doc = await io.read(file), root = doc.getRoot();
  if (root.listNodes().some(n => n.getName() === MARK)) return 'already';
  const hinge = root.listNodes().find(n => n.getName() === 'Case lid (hinged)');
  if (!hinge) throw new Error(`${file}: no hinged lid`);
  // Bright white gold (not the snap's dark nickel), so the name catches the light on black leather as on cream.
  const metal = doc.createMaterial('Brushed white gold | AMES letters').setBaseColorFactor([0.93, 0.91, 0.87, 1]).setMetallicFactor(1).setRoughnessFactor(0.3);
  const R = lidRadius(doc) - 0.1;                 // seated a hair into the grain
  const angle = Math.atan2(14, R);                // centred 14 mm above the axis line, well above the snap
  const cy = R * Math.sin(angle), cz = R * Math.cos(angle);
  const nY = Math.sin(angle), nZ = Math.cos(angle), vY = Math.cos(angle), vZ = -Math.sin(angle);   // out, and up the lid
  const [tx, ty, tz] = hinge.getTranslation();    // the hinge's own offset, in the piece's mm
  const { quads, depth } = letters(), pos = [], nor = [], idx = [];
  const put = (u, v, n, N) => { pos.push(u - tx, cy + v * vY + n * nY - ty, cz + v * vZ + n * nZ - tz); nor.push(...N); return pos.length / 3 - 1; };
  const out = [0, nY, nZ];
  for (const q of quads) {
    const top = q.map(([u, v]) => put(u, v, depth, out));
    idx.push(top[0], top[2], top[1], top[0], top[3], top[2]);
    for (let e = 0; e < 4; e++) {                 // the four sides, each with its own normal
      const [a, b] = [q[e], q[(e + 1) % 4]];
      const du = b[0] - a[0], dv = b[1] - a[1], L = Math.hypot(du, dv), su = dv / L, sv = -du / L;   // outward in the plane
      const N = [su, sv * vY, sv * vZ];
      const i0 = put(a[0], a[1], 0, N), i1 = put(b[0], b[1], 0, N), i2 = put(b[0], b[1], depth, N), i3 = put(a[0], a[1], depth, N);
      idx.push(i0, i2, i1, i0, i3, i2);
    }
  }
  // winding: make every face point along its normal
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]].map(i => pos.slice(i * 3, i * 3 + 3));
    const e1 = b.map((x, k) => x - a[k]), e2 = c.map((x, k) => x - a[k]);
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const N = nor.slice(idx[t] * 3, idx[t] * 3 + 3);
    if (cr[0] * N[0] + cr[1] * N[1] + cr[2] * N[2] < 0) [idx[t + 1], idx[t + 2]] = [idx[t + 2], idx[t + 1]];
  }
  const buf = root.listBuffers()[0];
  const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf);
  const prim = doc.createPrimitive().setMaterial(metal)
    .setAttribute('POSITION', acc('VEC3', new Float32Array(pos))).setAttribute('NORMAL', acc('VEC3', new Float32Array(nor)))
    .setIndices(acc('SCALAR', new Uint16Array(idx)));
  hinge.addChild(doc.createNode(MARK).setMesh(doc.createMesh('AMES letters').addPrimitive(prim)));
  await io.write(file, doc);
  return `R ${R.toFixed(1)} mm, ${quads.length} strokes`;
}

const files = readdirSync('public/atelier/designs/A1').filter(f => f.endsWith('.glb')).map(f => `public/atelier/designs/A1/${f}`);
files.push('public/ames-engine/ames-watch-roll/web/watch-roll-v2.glb');
for (const f of files) console.log(f.split('/').pop(), await brand(f));
