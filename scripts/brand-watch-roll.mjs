// AMES on the accessories in padded leather (Dec 2026, from the owner's reference: bulky raised leather letters; then
// "remove the stitching on the branding"). The Watch Roll's flap carries AMES as an appliqué: chunky letters cut from a
// darker leather (a cognac brown on the cream roll), padded like cushions, wrapped round the flap's curve, no stitching.
// It rides on the hinged lid and replaces the earlier white-gold letters and the stitched version. Re-running regenerates.
// The letter shapes come from scripts/roll-monogram.py (a heavy typeface swollen into rounded patches, a pillow mesh).
//   node scripts/brand-watch-roll.mjs [file filter]
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const MARK = 'AMES appliqué (padded leather letters)';
const OLD = ['AMES mark (applied letters)', 'AMES mark on the tab (applied letters)', 'AMES appliqué (stitched leather letters)'];
const CY = -0.3, CAP = 13.0, CENTRE = -45 * Math.PI / 180;   // on the flap's top, behind its front edge
// the appliqué's leather for each roll: a deeper shade of the roll's own, a cognac brown on the cream (linear RGB)
const APPLIQUE = { cognac: [0.05, 0.02, 0.008], black: [0.006, 0.006, 0.006], burgundy: [0.024, 0.003, 0.008],
  navy: [0.006, 0.01, 0.03], emerald: [0.004, 0.024, 0.014], cream: [0.16, 0.07, 0.026] };

const mono = (text, cap) => { const out = `/tmp/ames-roll-${text}.json`; execFileSync('python3', ['scripts/roll-monogram.py', text, String(cap), out]); return JSON.parse(readFileSync(out, 'utf8')); };
const ang = (y, z) => Math.atan2(-(y - CY), z);

function lidSkin(doc) {
  const lid = doc.getRoot().listNodes().find(n => n.getName() === 'Case lid');
  const p = lid.getMesh().listPrimitives()[0].getAttribute('POSITION'), wm = lid.getWorldMatrix(), v = [0, 0, 0], t = new Map();
  for (let i = 0; i < p.getCount(); i++) {
    p.getElement(i, v); const w = [0, 1, 2].map(k => (wm[k] * v[0] + wm[4 + k] * v[1] + wm[8 + k] * v[2] + wm[12 + k]) * 1000);
    const k = Math.round(ang(w[1], w[2]) * 360 / Math.PI); t.set(k, Math.max(t.get(k) ?? 0, Math.hypot(w[1] - CY, w[2])));
  }
  return a => { const k = Math.round(a * 360 / Math.PI); for (let d = 0; d < 10; d++) { const r = Math.max(t.get(k - d) ?? 0, t.get(k + d) ?? 0); if (r) return r; } return 49; };
}
/** Flat letter space (u across, v up the lid, n off the skin) onto the flap: v runs toward the back. */
const wrapper = skin => { const R0 = skin(CENTRE); return (u, v, n) => { const a = CENTRE - v / R0, r = skin(a) + n; return [u, CY - Math.sin(a) * r, Math.cos(a) * r]; }; };

/** Smooth normals of a wrapped mesh (the padding reads soft). */
function normals(P, I) {
  const acc = new Float32Array(P.length), N = [];
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [I[t], I[t + 1], I[t + 2]], pa = P.slice(a * 3, a * 3 + 3), pb = P.slice(b * 3, b * 3 + 3), pc = P.slice(c * 3, c * 3 + 3);
    const e1 = pb.map((x, k) => x - pa[k]), e2 = pc.map((x, k) => x - pa[k]);
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    // every face points away from the roll's axis (the triangulation's winding is not consistent)
    const ctr = [pa, pb, pc].reduce((s, p) => s.map((x, k) => x + p[k] / 3), [0, 0, 0]), out = [0, ctr[1] - CY, ctr[2]];
    if (n[1] * out[1] + n[2] * out[2] < 0) { n = n.map(x => -x); I[t + 1] = c; I[t + 2] = b; }
    for (const v of [a, b, c]) for (let k = 0; k < 3; k++) acc[v * 3 + k] += n[k];
  }
  for (let v = 0; v < acc.length; v += 3) { const l = Math.hypot(acc[v], acc[v + 1], acc[v + 2]) || 1; N.push(acc[v] / l, acc[v + 1] / l, acc[v + 2] / l); }
  return N;
}

function letterMesh(m, wrap) {
  const P = m.mesh.P.flatMap(([u, v, n]) => wrap(u, v, n)), I = [...m.mesh.I];
  return { P, N: normals(P, I), I };
}

async function brand(file, m) {
  const doc = await io.read(file), root = doc.getRoot();
  for (const n of root.listNodes().filter(n => n.getName() === MARK || OLD.includes(n.getName()))) { const mesh = n.getMesh(); n.dispose(); mesh?.dispose(); }
  for (const mat of root.listMaterials().filter(x => /AMES letters|AMES appliqué/.test(x.getName()))) if (!mat.listParents().some(p => p.propertyType === 'Primitive')) mat.dispose();
  const hinge = root.listNodes().find(n => n.getName() === 'Case lid (hinged)');
  const colour = Object.keys(APPLIQUE).find(c => file.includes(c)) ?? 'cognac';
  const leather = doc.createMaterial('Smooth leather | AMES appliqué').setBaseColorFactor([...APPLIQUE[colour], 1]).setMetallicFactor(0).setRoughnessFactor(0.55).setDoubleSided(true);
  const wrap = wrapper(lidSkin(doc)), [hx, hy, hz] = hinge.getTranslation();
  const toHinge = P => P.map((v, i) => v - [hx, hy, hz][i % 3]);
  const buf = root.listBuffers()[0];
  const prim = (mat, { P, N, I }) => doc.createPrimitive().setMaterial(mat)
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(toHinge(P))).setBuffer(buf))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(N)).setBuffer(buf))
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(I)).setBuffer(buf));
  const L = letterMesh(m, wrap);   // plain padded leather: the owner asked for no stitching on the name
  hinge.addChild(doc.createNode(MARK).setMesh(doc.createMesh('AMES appliqué').addPrimitive(prim(leather, L))));
  await io.write(file, doc);
  return `${colour}: ${L.I.length / 3 | 0} tris`;
}

const m = mono('AMES', CAP);
const ONLY = process.argv[2];
const files0 = readdirSync('public/atelier/designs/A1').filter(f => f.endsWith('.glb')).map(f => `public/atelier/designs/A1/${f}`);
files0.push('public/ames-engine/ames-watch-roll/web/watch-roll-v2.glb');
const files = ONLY ? files0.filter(f => f.includes(ONLY)) : files0;
for (const f of files) console.log(f.split('/').pop(), await brand(f, m));
