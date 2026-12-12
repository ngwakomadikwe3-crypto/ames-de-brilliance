// Light that meets a pavilion facet nearer straight down than the stone's critical angle leaves through the bottom:
// the stone shows a dull, see-through window in its middle instead of brilliance. Diamond (critical 24 deg) never comes
// near that; quartz, beryl and topaz (38-40 deg) did, on the flattened ovals, pears and step cuts of the true-cut
// rebuild (Dec 2026 audit: citrine's pear pavilion at 32.8 deg against a critical 40.4). A cutter steepens the pavilion
// of a low-refractive stone, and so does this: for each faceted loose stone it deepens the pavilion only (everything
// below the girdle), just until every pavilion facet clears the stone's own critical angle by MARGIN degrees, and
// recomputes the facet normals. Table, crown, girdle, outline and material are untouched.
//   node scripts/studio/deepen-pavilions.mjs [stone-id ...]
import { readFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const MARGIN = 5;
const registry = JSON.parse(readFileSync('src/lib/gemstone-registry.json', 'utf8'));
const only = process.argv.slice(2);

/** Each triangle's outward unit normal (the stone is convex: outward is away from its centre). */
function normals(P, centre) {
  const N = [];
  for (let t = 0; t < P.length; t += 3) {
    const [a, b, c] = [P[t], P[t + 1], P[t + 2]], u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n) || 1; n = n.map(v => v / l);
    const m = [0, 1, 2].map(k => (a[k] + b[k] + c[k]) / 3 - centre[k]);
    if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) n = n.map(v => -v);
    N.push(n);
  }
  return N;
}
/** The flat bottom's share of the stone's footprint (faces looking straight down): a window if it is broad. */
function bottomWindow(P, centre) {
  let area = 0;
  for (let t = 0; t < P.length; t += 3) {
    const [a, b, c] = [P[t], P[t + 1], P[t + 2]], u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n);
    const m = (a[1] + b[1] + c[1]) / 3 - centre[1];
    if (l > 0 && Math.abs(n[1]) / l > 0.9999 && m < 0) area += l / 2;
  }
  const ext = k => Math.max(...P.map(p => p[k])) - Math.min(...P.map(p => p[k]));
  return area / (ext(0) * ext(2));
}
/** The pavilion facets' angles from straight down, in degrees (the culet excluded). */
const pavilion = N => N.filter(n => n[1] < -0.01 && Math.hypot(n[0], n[2]) > 0.01).map(n => Math.acos(Math.min(1, -n[1])) * 180 / Math.PI);

for (const stone of registry.filter(s => s.form.startsWith('faceted') && (!only.length || only.includes(s.id)))) {   // Ametrine (faceted bicolor) too
  const file = `public/ames-engine/${stone.id}/web/jewelry.glb`, doc = await io.read(file);
  let report = null;
  for (const prim of doc.getRoot().listMeshes().flatMap(m => m.listPrimitives())) {
    if (prim.getIndices()) { report = 'indexed mesh: left as is'; continue; }
    const ior = prim.getMaterial()?.getExtension('KHR_materials_ior')?.getIOR?.() ?? 1.54;
    const target = Math.asin(1 / ior) * 180 / Math.PI + MARGIN;
    const pos = prim.getAttribute('POSITION'), P0 = [], v = [0, 0, 0];
    for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, v); P0.push([...v]); }
    const centre = [0, 1, 2].map(k => (Math.max(...P0.map(p => p[k])) + Math.min(...P0.map(p => p[k]))) / 2);
    // the girdle's lower edge: the lowest point at the stone's full width
    const R = P0.map(p => Math.hypot(p[0] - centre[0], p[2] - centre[2])), rmax = Math.max(...R);
    const girdle = Math.min(...P0.filter((p, i) => R[i] > rmax * 0.985).map(p => p[1]));
    const before = Math.min(...pavilion(normals(P0, centre))), bottom0 = bottomWindow(P0, centre);
    if (before >= target && bottom0 < 0.004) { report = `fine (pavilion ${before.toFixed(1)} deg, needs ${target.toFixed(1)})`; continue; }
    let k = 1, P = P0;
    while (Math.min(...pavilion(normals(P, centre))) < target && k < 2.5) { k *= 1.01; P = P0.map(([x, y, z]) => [x, y < girdle ? girdle + (y - girdle) * k : y, z]); }
    // a step cut closes to a keel along its length: a broad flat bottom is a window straight through the stone
    const ymin = Math.min(...P.map(p => p[1])), wideX = (Math.max(...P.map(p => p[0])) - Math.min(...P.map(p => p[0]))) < (Math.max(...P.map(p => p[2])) - Math.min(...P.map(p => p[2])));
    let pinch = 1;
    while (bottomWindow(P, centre) >= 0.004 && pinch > 0.05) {
      pinch *= 0.85;
      P = P.map(([x, y, z]) => Math.abs(y - ymin) < 1e-6 ? (wideX ? [centre[0] + (x - centre[0]) * 0.85, y, z] : [x, y, centre[2] + (z - centre[2]) * 0.85]) : [x, y, z]);
    }
    const N = normals(P, centre), nor = prim.getAttribute('NORMAL');
    P.forEach((p, i) => { pos.setElement(i, p); nor?.setElement(i, N[Math.floor(i / 3)]); });
    report = `pavilion ${before.toFixed(1)} -> ${Math.min(...pavilion(N)).toFixed(1)} deg (critical ${(target - MARGIN).toFixed(1)}), depth x${k.toFixed(2)}` + (pinch < 1 ? `, bottom ${(bottom0 * 100).toFixed(2)}% -> ${(bottomWindow(P, centre) * 100).toFixed(2)}% (keel)` : '');
  }
  await io.write(file, doc);
  console.log(stone.id.padEnd(26), report);
}
