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
/** Whether the stone is convex as the studio's tracer requires (engine convexGemVolume: every facet has the whole
 *  stone on its inner side, to 2e-5 of the stone's size). Not convex, the phone tracer refuses the stone and it is
 *  drawn as plain glass. */
function convex(P) {
  const ext = [0, 1, 2].map(k => Math.max(...P.map(p => p[k])) - Math.min(...P.map(p => p[k]))), tol = Math.hypot(...ext) * 2e-5;
  const centre = [0, 1, 2].map(k => P.reduce((s, p) => s + p[k], 0) / P.length), N = normals(P, centre);
  return N.every((n, t) => { const a = P[t * 3], d = n[0] * a[0] + n[1] * a[1] + n[2] * a[2]; return P.every(p => n[0] * p[0] + n[1] * p[1] + n[2] * p[2] <= d + tol); });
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
    const pos = prim.getAttribute('POSITION'), v = [0, 0, 0]; let P0 = [];
    for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, v); P0.push([...v]); }
    const centre = [0, 1, 2].map(k => (Math.max(...P0.map(p => p[k])) + Math.min(...P0.map(p => p[k]))) / 2);
    // the girdle's lower edge: the lowest point at the stone's full width
    const R = P0.map(p => Math.hypot(p[0] - centre[0], p[2] - centre[2])), rmax = Math.max(...R);
    const girdle = Math.min(...P0.filter((p, i) => R[i] > rmax * 0.985).map(p => p[1]));
    const before = Math.min(...pavilion(normals(P0, centre))), bottom0 = bottomWindow(P0, centre);
    // A step cut's bottom closes to a keel as a cutter cuts it (Dec 2026 audit): on each end of the stone the bottom
    // ring's points meet at one point on the centre line, so the end and corner facets are flat triangles and the long
    // sides meet along a straight ridge. (Pinching only the width twisted those facets out of plane: the emerald,
    // aquamarine, tourmaline and ametrine were not convex, and the phone tracer drew them as glass.) The ridge ends
    // where the steps above would meet it, then the pavilion is deepened until every facet clears the critical angle.
    const ymin0 = Math.min(...P0.map(p => p[1]));
    const bottomIdx = P0.map((p, i) => Math.abs(p[1] - ymin0) < 1e-6 ? i : -1).filter(i => i >= 0);
    const flat = bottomWindow(P0, centre) >= 0.004 || (() => { const zs = bottomIdx.map(i => P0[i]), w = [0, 2].map(k => Math.max(...zs.map(p => p[k])) - Math.min(...zs.map(p => p[k]))); return Math.min(...w) > 1e-6 && Math.min(...w) / Math.max(...w) < 0.2; })();
    const stepCut = /step|emerald/i.test(stone.cut ?? '') && flat;
    let K = P0;
    if (stepCut) {
      // each pavilion step is the girdle's outline scaled evenly (a ring scaled differently along and across the stone
      // bends its corner facets out of plane: the old rings were 0.60 along and 0.57 across, 0.17% out, enough to fail)
      const girdleRing = P0.filter(p => Math.abs(p[1] - girdle) < 1e-6), ang = p => Math.atan2(p[2] - centre[2], p[0] - centre[0]);
      const levels = [...new Set(P0.filter(p => p[1] < girdle - 1e-6 && p[1] > ymin0 + 1e-6).map(p => p[1].toFixed(6)))].map(Number);
      const scaleOf = new Map(levels.map(y => { const ring = P0.filter(p => Math.abs(p[1] - y) < 1e-6);
        const r = Math.max(...ring.map(p => Math.abs(p[0] - centre[0]))) / Math.max(...girdleRing.map(p => Math.abs(p[0] - centre[0]))); return [y.toFixed(6), r]; }));
      P0 = P0.map(p => { const sc = scaleOf.get(p[1].toFixed(6)); if (sc === undefined) return p;
        const g = girdleRing.reduce((best, q) => Math.abs(ang(q) - ang(p)) < Math.abs(ang(best) - ang(p)) ? q : best);
        return [centre[0] + (g[0] - centre[0]) * sc, p[1], centre[2] + (g[2] - centre[2]) * sc]; });
      const longX = (Math.max(...P0.map(p => p[0])) - Math.min(...P0.map(p => p[0]))) >= (Math.max(...P0.map(p => p[2])) - Math.min(...P0.map(p => p[2])));
      const [L, S] = longX ? [0, 2] : [2, 0];
      // the ring just above the bottom, and the long-axis reach of its ends: the ridge stops where its end facets continue
      const above = Math.min(...P0.filter(p => p[1] > ymin0 + 1e-6).map(p => p[1]));
      const ringAbove = P0.filter(p => Math.abs(p[1] - above) < 1e-6), reach = Math.max(...ringAbove.map(p => Math.abs(p[L] - centre[L])));
      const above2 = Math.min(...P0.filter(p => p[1] > above + 1e-6).map(p => p[1]));
      const reach2 = Math.max(...P0.filter(p => Math.abs(p[1] - above2) < 1e-6).map(p => Math.abs(p[L] - centre[L])));
      let half = Math.max(0, reach - (reach2 - reach) / (above2 - above) * (above - ymin0));
      const build = h => P0.map(p => { if (Math.abs(p[1] - ymin0) >= 1e-6) return p; const q = [...p]; q[S] = centre[S]; q[L] = centre[L] + Math.sign(p[L] - centre[L] || 1) * h; return q; });
      K = build(half);
      while (!convex(K) && half > 1e-4) { half *= 0.97; K = build(half); }
    }
    if (before >= target && bottom0 < 0.004 && !stepCut) { report = `fine (pavilion ${before.toFixed(1)} deg, needs ${target.toFixed(1)})`; continue; }
    let k = 1, P = K;
    while (Math.min(...pavilion(normals(P, centre))) < target && k < 2.5) { k *= 1.01; P = K.map(([x, y, z]) => [x, y < girdle ? girdle + (y - girdle) * k : y, z]); }
    let pinch = 1;
    const N = normals(P, centre), nor = prim.getAttribute('NORMAL');
    P.forEach((p, i) => { pos.setElement(i, p); nor?.setElement(i, N[Math.floor(i / 3)]); });
    report = `pavilion ${before.toFixed(1)} -> ${Math.min(...pavilion(N)).toFixed(1)} deg (critical ${(target - MARGIN).toFixed(1)}), depth x${k.toFixed(2)}` + (stepCut ? `, keel ${convex(P) ? 'convex' : 'NOT CONVEX'}` : '') + (pinch < 1 ? `, bottom ${(bottom0 * 100).toFixed(2)}% -> ${(bottomWindow(P, centre) * 100).toFixed(2)}% (keel)` : '');
  }
  await io.write(file, doc);
  console.log(stone.id.padEnd(26), report);
}
