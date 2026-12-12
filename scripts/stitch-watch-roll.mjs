// The Watch Roll's stitching (Dec 2026, to the owner: "the stitches should go along the connections of the accessory,
// just as it should be stitched", and the waxed saddle stitch of their close-up). Stitched as small leather goods are:
// a line scored 3 mm in from each panel's edge and saddle stitched with a fine waxed cord on a 3 mm iron
// (scripts/lib/saddle-stitch.mjs).
//   - the flap: one line all round its edge (passing under the snap tab);
//   - the snap tab, a strap sewn over the flap's front: a line round its own edges, leaving the snap clear;
//   - the end caps: a ring on each flat end, 3 mm in from its rim, where the cap is sewn to the tube (on the cap's
//     face, so the front shows one clean line down each side: the flap's).
// The thread is tone on tone with each leather (cream only on cognac).
// The old thread (half-buried tubes and two stray lines through the name) is removed. Burgundy becomes a deep wine.
// Measured from each file (the rolls for more watches are longer). Re-running regenerates.
//   node scripts/stitch-watch-roll.mjs [file filter]
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { STITCH, THREAD_FOR, cordMaterial, holeMaterial, saddleStitch, slanted } from './lib/saddle-stitch.mjs';

await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const BURGUNDY = [0.072, 0.008, 0.02, 1];          // linear: about #4b1828, a deep wine
const LEATHER = 'Genuine leather | full grain';
const EDGE = 3.0;                                  // the stitch line's distance in from every edge, mm (1/8")
const R0 = 49.5;                                   // radius for unrolling the flap (arc = angle × R0)
const CY = -0.3;                                   // the roll's axis runs along X through (y -0.3, z 0)
const OLD = ['Case lid stitching', 'Case body stitching', 'Case lid saddle stitching', 'Case body saddle stitching'];

const world = node => {
  const prim = node.getMesh().listPrimitives()[0], p = prim.getAttribute('POSITION'), wm = node.getWorldMatrix(), v = [0, 0, 0], W = [];
  for (let i = 0; i < p.getCount(); i++) { p.getElement(i, v); W.push([0, 1, 2].map(k => (wm[k] * v[0] + wm[4 + k] * v[1] + wm[8 + k] * v[2] + wm[12 + k]) * 1000)); }
  const idx = prim.getIndices(), I = idx ? Array.from(idx.getArray()) : W.map((_, i) => i);
  return { W, I };
};
const ang = (y, z) => Math.atan2(-(y - CY), z);    // 0 at the top, positive toward the front (-Y)
const radial = a => [0, -Math.sin(a), Math.cos(a)];
const skinTable = W => { const t = new Map(); for (const q of W) { const k = Math.round(ang(q[1], q[2]) * 360 / Math.PI); t.set(k, Math.max(t.get(k) ?? 0, Math.hypot(q[1] - CY, q[2]))); } return t; };
const look = (t, a) => { const k = Math.round(a * 360 / Math.PI); for (let d = 0; d < 12; d++) { const v = Math.max(t.get(k - d) ?? 0, t.get(k + d) ?? 0); if (v) return v; } return 0; };
const inside = (poly, [x, y]) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };

/** A panel's surface: (x, arc) → [the point on its leather, its outward normal]: a ray from the roll's axis outward at
 *  that angle, the outermost hit on the panel's own faces (a flat strap bends away from any circle round the axis). */
function surface({ faces }) {
  const at = (x, s) => {
    const a = s / R0, o = [x, CY, 0], d = radial(a);
    let best = null;
    for (const { tri: [A, B, C] } of faces) {
      const e1 = B.map((v, k) => v - A[k]), e2 = C.map((v, k) => v - A[k]);
      const p = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
      if (Math.abs(det) < 1e-9) continue;
      const tv = o.map((v, k) => v - A[k]), u = (tv[0] * p[0] + tv[1] * p[1] + tv[2] * p[2]) / det; if (u < -1e-6 || u > 1 + 1e-6) continue;
      const q = [tv[1] * e1[2] - tv[2] * e1[1], tv[2] * e1[0] - tv[0] * e1[2], tv[0] * e1[1] - tv[1] * e1[0]], w = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det;
      if (w < -1e-6 || u + w > 1 + 1e-6) continue;
      const t = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det;
      if (t > 0 && (!best || t > best.t)) best = { t, e1, e2 };
    }
    if (!best) return null;
    const pt = o.map((v, k) => v + d[k] * best.t), { e1, e2 } = best;
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const nl = Math.hypot(...n); n = n.map(v => v / nl);
    if (n[1] * d[1] + n[2] * d[2] < 0) n = n.map(v => -v);         // away from the roll's axis
    return [pt, n];
  };
  return { at };
}

/** A flat line with a point every `step` mm (a straight side has only its two ends: joined straight in 3D it would
 *  cut through the curved leather). */
const dense = (ring, step) => ring.flatMap((p, i) => { if (i === 0) return [p]; const q = ring[i - 1], n = Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / step));
  return Array.from({ length: n }, (_, k) => [q[0] + (p[0] - q[0]) * (k + 1) / n, q[1] + (p[1] - q[1]) * (k + 1) / n]); }).slice(0, -1);

/** Stitches evenly along a closed or open polyline of [point on the skin, outward normal] samples. */
function sew(out, pts, closed, skip = () => false) {
  const P = closed ? [...pts, pts[0]] : pts, cum = [0];
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(...P[i][0].map((x, k) => x - P[i - 1][0][k])));
  const total = cum[cum.length - 1], pitch = STITCH.len + STITCH.gap, count = Math.floor(total / pitch);
  if (count < 2) return;
  const step = total / count, len = step * STITCH.len / pitch;          // even stitches all round: the iron is walked
  const at = s => { let i = cum.findIndex(c => c >= s); if (i <= 0) i = 1; const f = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
    const p = P[i - 1][0].map((x, k) => x + (P[i][0][k] - x) * f), n = P[i - 1][1].map((x, k) => x + (P[i][1][k] - x) * f), l = Math.hypot(...n);
    return [p, n.map(x => x / l)]; };
  for (let k = 0; k < count; k++) {
    const s0 = k * step + (closed ? 0 : (step - len) / 2), [p0, n0] = at(s0), [p1, n1] = at(Math.min(total, s0 + len));
    const n = n0.map((x, i) => (x + n1[i]) / 2);
    if (skip(p0.map((x, i) => (x + p1[i]) / 2))) continue;
    const [a, b] = slanted(p0, p1, n, STITCH.slant);
    saddleStitch(out.P, out.N, out.I, a, b, n, STITCH, out.H);
  }
}
const bag = () => ({ P: [], N: [], I: [], H: { P: [], N: [], I: [] } });

async function fix(file) {
  const doc = await io.read(file), root = doc.getRoot(), nodes = root.listNodes();
  const find = n => nodes.find(x => x.getName() === n);
  // genuine full-grain leather, not ostrich (the owner, Dec 2026): the engine gives "leather" its fine pebbled grain
  for (const m of root.listMaterials()) if (/ostrich/i.test(m.getName())) m.setName(LEATHER);
  if (/burgundy/.test(file)) for (const m of root.listMaterials()) if (m.getName() === LEATHER) m.setBaseColorFactor(BURGUNDY);
  const lid = find('Case lid'), body = find('Case body'), hinge = find('Case lid (hinged)'), pieceRoot = find('AMES piece (authored in mm)');
  const snap = find('Snap cap') ?? find('Snap stud');
  const L = world(lid), B = world(body), lidSkin = skinTable(L.W), bodySkin = skinTable(B.W);
  // the flap's outer skin, unrolled: faces that look outward and lie on the outermost leather
  const faces = [];
  for (let t = 0; t < L.I.length; t += 3) {
    const [a, b, c] = [L.W[L.I[t]], L.W[L.I[t + 1]], L.W[L.I[t + 2]]];
    const e1 = b.map((x, k) => x - a[k]), e2 = c.map((x, k) => x - a[k]);
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], nl = Math.hypot(...n);
    if (nl < 1e-9) continue;
    const m = [0, 1, 2].map(k => (a[k] + b[k] + c[k]) / 3), am = ang(m[1], m[2]), rd = radial(am);
    if (Math.abs((n[1] * rd[1] + n[2] * rd[2]) / nl) < 0.35 || Math.abs(n[0] / nl) > 0.6) continue;   // the cut edges and the ends
    faces.push({ r: Math.hypot(m[1] - CY, m[2]), tri: [a, b, c] });
  }
  // the leather's layers: face-on faces grouped by radius (a gap of 0.6 mm or more starts a new layer); the lining,
  // the innermost, is not stitched on its own (the flap's line goes through it)
  const radii = faces.map(f => f.r).sort((x, y) => x - y), cuts = [];
  for (let i = 1; i < radii.length; i++) if (radii[i] - radii[i - 1] > 0.6) cuts.push((radii[i] + radii[i - 1]) / 2);
  const layerOf = r => cuts.filter(c => r > c).length, layers = cuts.length + 1;
  const panelsIn = [];
  for (let k = 1; k < layers; k++) {                // layer 0: the lining's face
    const fs = faces.filter(f => layerOf(f.r) === k); if (fs.length < 20) continue;
    panelsIn.push({ tris: fs.map(f => f.tri.map(p => [p[0], ang(p[1], p[2]) * R0])), faces: fs });
  }
  writeFileSync('/tmp/ames-flap.json', JSON.stringify({ panels: panelsIn.map(p => p.tris), inset: EDGE }));
  execFileSync('python3', ['scripts/roll-seams.py', '/tmp/ames-flap.json', '/tmp/ames-flap-line.json']);
  const traced = JSON.parse(readFileSync('/tmp/ames-flap-line.json', 'utf8')).panels.map((p, i) => ({ ...p, ...surface(panelsIn[i]) }));
  // a face lying wholly under a higher panel is that panel's underside (the tab's back): nothing to stitch there
  const centre = o => o.reduce((s, q) => [s[0] + q[0] / o.length, s[1] + q[1] / o.length], [0, 0]);
  const panels = traced.filter((p, i) => !traced.slice(i + 1).some(q => inside(q.outline, centre(p.outline))));
  if (process.env.DEBUG) for (const p of panels) console.log('panel', p.outline.length, [[0, 0], [9.5, 0], [9.5, -10], [0, -60]].map(([x, s]) => { const r = p.at(x, s); return r ? Math.hypot(r[0][1] - CY, r[0][2]).toFixed(2) : '-'; }).join(' '));
  const outline = panels[0].outline;                // the flap (the largest, outermost-but-one layer sits first)
  const onPanel = panel => ([x, s]) => panel.at(x, s);
  const flat = p => [p[0], ang(p[1], p[2]) * R0];
  // the snap stays clear of the cord: no stitch within its rim and a little room
  let snapC = null, snapR = 0;
  if (snap) { const S = world(snap).W, lo = [0, 1, 2].map(k => Math.min(...S.map(p => p[k]))), hi = [0, 1, 2].map(k => Math.max(...S.map(p => p[k])));
    snapC = lo.map((x, k) => (x + hi[k]) / 2); snapR = Math.max(hi[0] - lo[0], hi[2] - lo[2], hi[1] - lo[1]) / 2 + 1.2; }
  const clearOfSnap = p => snapC && Math.hypot(...p.map((x, k) => x - snapC[k])) < snapR;
  // each panel's line, skipping where a panel above lies over it, and round the snap
  const flap = bag();
  panels.forEach((panel, i) => {
    const above = panels.slice(i + 1).map(q => q.outline);
    const skip = p => clearOfSnap(p) || above.some(o => inside(o, flat(p)));
    for (const ring of panel.rings) sew(flap, dense(ring, 0.5).map(onPanel(panel)).filter(Boolean), true, skip);
  });
  const rings = panels.flatMap(p => p.rings);
  // the end caps: a ring on each flat end, 3 mm in from the rim
  const endX = Math.max(...B.W.map(p => Math.abs(p[0]))), tube = bag();
  const rim = Math.max(...B.W.filter(p => Math.abs(Math.abs(p[0]) - endX) < 0.3).map(p => Math.hypot(p[1] - CY, p[2])));
  for (const sx of [-1, 1]) {
    const pts = [], rr = rim - EDGE;
    for (let d = 0; d < 360; d += 0.5) { const a = d * Math.PI / 180; pts.push([[sx * (endX + 0.02), CY - Math.sin(a) * rr, Math.cos(a) * rr], [sx, 0, 0]]); }
    sew(tube, pts, true);
  }
  // out with the old thread and any earlier stitching
  for (const name of OLD) for (const o of nodes.filter(n => n.getName() === name)) { const m = o.getMesh(); o.dispose(); if (m && !m.listParents().some(p => p.propertyType === 'Node')) m.dispose(); }
  for (const m of root.listMaterials()) if (/thread/i.test(m.getName()) && !m.listParents().some(p => p.propertyType === 'Primitive')) m.dispose();
  const colour = Object.keys(THREAD_FOR).find(c => file.includes(c)) ?? 'cognac';
  const buf = root.listBuffers()[0], cord = cordMaterial(doc).setBaseColorFactor([...THREAD_FOR[colour], 1]), holes = holeMaterial(doc), [hx, hy, hz] = hinge.getTranslation();
  const prim = (mat, P, N, I, shift) => doc.createPrimitive().setMaterial(mat)
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(P.map((v, i) => v - shift[i % 3]))).setBuffer(buf))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(N)).setBuffer(buf))
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(I)).setBuffer(buf));
  const mesh = (name, g, shift) => doc.createMesh(name).addPrimitive(prim(cord, g.P, g.N, g.I, shift)).addPrimitive(prim(holes, g.H.P, g.H.N, g.H.I, shift));
  hinge.addChild(doc.createNode('Case lid saddle stitching').setMesh(mesh('Saddle stitching flap', flap, [hx, hy, hz])));
  pieceRoot.addChild(doc.createNode('Case body saddle stitching').setMesh(mesh('Saddle stitching tube', tube, [0, 0, 0])));
  await io.write(file, doc);
  return `flap ${flap.I.length / 3 | 0} tris (${panels.length} panels, ${rings.length} lines), tube ${tube.I.length / 3 | 0} tris, snap clear ${snapR.toFixed(1)} mm`;
}

const ONLY = process.argv[2];
const files0 = readdirSync('public/atelier/designs/A1').filter(f => f.endsWith('.glb')).map(f => `public/atelier/designs/A1/${f}`);
files0.push('public/ames-engine/ames-watch-roll/web/watch-roll-v2.glb');
const files = ONLY ? files0.filter(f => f.includes(ONLY)) : files0;
for (const f of files) console.log(f.split('/').pop(), await fix(f));
