// The Watch Roll's leather grain and suede nap are drawn from texture coordinates (UV 1 = 256 mm). Staging the watches
// (14 Dec 2026) let gltf-transform prune them as unused, and the roll turned to flat, plastic colour. This puts them
// back from the last roll that had them (commit 8ad6f32), vertex for vertex, and gives the suede bolsters their own.
// Geometry, colours and watches are untouched. Run after any step that rewrites the rolls; safe to re-run.
//   node scripts/restore-roll-grain.mjs
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const dir = 'public/atelier/designs/A1/', GOOD = '8ad6f32';
const prims = doc => new Map(doc.getRoot().listNodes().filter(n => n.getMesh()).map(n => [n.getName(), n.getMesh().listPrimitives()[0]]));
const key = (p, n, i) => { const a = p.getElement(i, []), b = n.getElement(i, []); return [...a.map(v => v.toFixed(3)), ...b.map(v => v.toFixed(1))].join(); };
for (const f of readdirSync(dir).filter(n => n.endsWith('.glb')).sort()) {
  const good = prims(await io.readBinary(execFileSync('git', ['show', `${GOOD}:${dir}${f}`], { maxBuffer: 1e8 }))), doc = await io.read(dir + f), now = prims(doc);
  const buffer = doc.getRoot().listBuffers()[0], report = [];
  const set = (prim, uv) => prim.setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setBuffer(buffer).setArray(Float32Array.from(uv, v => Math.round(v * 16384) / 16384)));
  for (const name of ['Case body', 'Case body lining', 'Case lid', 'Case lid lining']) {
    const a = good.get(name), b = now.get(name), P = a.getAttribute('POSITION'), N = a.getAttribute('NORMAL'), T = a.getAttribute('TEXCOORD_0');
    const p = b.getAttribute('POSITION'), n = b.getAttribute('NORMAL'); if (P.getCount() !== p.getCount()) throw Error(`${f} ${name}: another shape`);
    let same = true; for (let i = 0; i < p.getCount() && same; i++) same = key(P, N, i) === key(p, n, i);
    if (!same) throw Error(`${f} ${name}: another vertex order`);
    const uv = []; for (let i = 0; i < p.getCount(); i++) uv.push(...T.getElement(i, [])); set(b, uv);
    const us = uv.filter((_, i) => i % 2 === 0); report.push(`${name} ${(Math.max(...us) - Math.min(...us)).toFixed(2)}`);
  }
  // rolled suede: round the bolster's axis (x), one unit every 256 mm
  for (const name of ['Watch bolsters']) {
    const prim = now.get(name); if (!prim) continue;
    const p = prim.getAttribute('POSITION'), lo = p.getMin([]), hi = p.getMax([]), cy = (lo[1] + hi[1]) / 2, cz = (lo[2] + hi[2]) / 2, r = (hi[1] - lo[1] + hi[2] - lo[2]) / 4, uv = [];
    for (let i = 0; i < p.getCount(); i++) { const [x, y, z] = p.getElement(i, []); uv.push(x / 256, Math.atan2(z - cz, y - cy) * r / 256); }
    set(prim, uv); report.push(`${name.slice(0, 14)} ${hi.map((v, i) => Math.round(v - lo[i]))}`);
  }
  await io.write(dir + f, doc); console.log(f, report.join(' | '));
}
