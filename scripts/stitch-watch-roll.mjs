// The Watch Roll's stitching and its burgundy (Dec 2026: "fix the stitching on the accessories and the burgundy").
// The old thread was a continuous tube half sunk in the leather (it read as faint scratches), with two stray lines down
// the lid that now ran through the AMES name. It is replaced by real saddle stitching: separate, slightly slanted
// stitches standing on the leather, 2.5 mm in from every edge of the lid (a gap round the snap) and round each end of
// the body. Burgundy becomes a deep wine (the engine's warm sheen turned the old red raspberry).
// Measured from each file (the rolls for more watches are longer). Idempotent.
//   node scripts/stitch-watch-roll.mjs
import { readdirSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { STITCH, cordMaterial, holeMaterial, saddleStitch, slanted } from './lib/saddle-stitch.mjs';

await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const BURGUNDY = [0.072, 0.008, 0.02, 1];          // linear: about #4b1828, a deep wine
const CY = -0.3;                                   // the roll's axis runs along X through (y -0.3, z 0)

const worldPts = node => {
  const p = node.getMesh().listPrimitives()[0].getAttribute('POSITION'), wm = node.getWorldMatrix(), v = [0, 0, 0], W = [];
  for (let i = 0; i < p.getCount(); i++) { p.getElement(i, v); W.push([0, 1, 2].map(k => (wm[k] * v[0] + wm[4 + k] * v[1] + wm[8 + k] * v[2] + wm[12 + k]) * 1000)); }
  return W;
};
const ang = (y, z) => Math.atan2(-(y - CY), z);    // 0 at the top, positive toward the front (-Y)

/** Stitches along a path given as a function of arc length s (mm) → [point on the skin, outward normal]. */
function row(P, N, I, length, at, skip = () => false, H = null) {
  const step = STITCH.len + STITCH.gap, count = Math.floor((length - STITCH.gap) / step), start = (length - count * step + STITCH.gap) / 2;
  for (let k = 0; k < count; k++) {
    const s0 = start + k * step, s1 = s0 + STITCH.len, sm = (s0 + s1) / 2;
    if (skip(sm)) continue;
    const [p0, n0] = at(s0), [p1, n1] = at(s1), n = n0.map((x, i) => (x + n1[i]) / 2);
    const [a, b] = slanted(p0, p1, n, STITCH.slant);
    saddleStitch(P, N, I, a, b, n, STITCH, H);
  }
}

async function fix(file) {
  const doc = await io.read(file), root = doc.getRoot(), nodes = root.listNodes();
  const find = n => nodes.find(x => x.getName() === n);
  // always from the original thread (run on the files as first made: their thread tubes trace the seams)
  const done = !find('Case lid stitching');
  // burgundy: the leather's colour, in the burgundy files only
  if (/burgundy/.test(file)) for (const m of root.listMaterials()) if (/ostrich/i.test(m.getName())) m.setBaseColorFactor(BURGUNDY);
  if (done) throw new Error(`${file}: no original thread to trace (restore the file from git first)`);
  const lid = find('Case lid'), body = find('Case body'), hinge = find('Case lid (hinged)'), pieceRoot = find('AMES piece (authored in mm)');
  const thread = cordMaterial(doc), oldThread = root.listMaterials().find(m => /thread/i.test(m.getName()));
  // The old thread's route is right (round the flap's edges and round the snap tab): trace it from its tubes, then
  // lay real stitches along it, raised onto the leather.
  // the leather's outer skin by angle round the roll's axis (0.5° bins): the lid and the body each have their own.
  // (Their flat faces have vertices only at their edges, so a nearby-vertex search misses the skin.)
  const skin = W => { const t = new Map(); for (const q of W) { const k = Math.round(ang(q[1], q[2]) * 360 / Math.PI); t.set(k, Math.max(t.get(k) ?? 0, Math.hypot(q[1] - CY, q[2]))); } return t; };
  const lidW = worldPts(lid), bodyW = worldPts(body), lidSkin = skin(lidW), bodySkin = skin(bodyW);
  const endX = Math.max(...bodyW.map(p => Math.abs(p[0])));   // the body's flat ends
  const look = (t, a) => { const k = Math.round(a * 360 / Math.PI); for (let d = 0; d < 8; d++) { const v = Math.max(t.get(k - d) ?? 0, t.get(k + d) ?? 0); if (v) return v; } return 0; };
  let onLid = true;                                   // set per path by lay()
  const surfaceR = p => { const a = ang(p[1], p[2]); return look(onLid ? lidSkin : bodySkin, a) || Math.hypot(p[1] - CY, p[2]); };
  const paths = name => {                              // the tube's centreline, as polylines (1 mm cells averaged, chained)
    const cells = new Map();
    for (const p of worldPts(find(name))) { const k = p.map(x => Math.round(x / 1.1)).join(); const c = cells.get(k) ?? [0, 0, 0, 0]; c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; c[3]++; cells.set(k, c); }
    let pts = [...cells.values()].map(c => [c[0] / c[3], c[1] / c[3], c[2] / c[3]]);
    if (process.env.DEBUG) console.log(name, 'cells', pts.length, 'sample', JSON.stringify(pts.slice(0, 3)));
    const lines = [];
    while (pts.length) {
      let line = [pts.pop()];
      for (const dir of [0, 1]) {                      // grow both ways by the nearest point within 5 mm
        for (;;) {
          const end = dir ? line[line.length - 1] : line[0]; let best = -1, bd = 5.0;   // across the old stitches' gaps
          pts.forEach((q, i) => { const d = Math.hypot(q[0] - end[0], q[1] - end[1], q[2] - end[2]); if (d < bd) { bd = d; best = i; } });
          if (best < 0) break;
          const q = pts.splice(best, 1)[0]; if (dir) line.push(q); else line.unshift(q);
          // drop the cells right beside this one (the tube is thicker than a cell): keep the line single
          pts = pts.filter(r => Math.hypot(r[0] - q[0], r[1] - q[1], r[2] - q[2]) > 0.75);
        }
      }
      if (line.length > 4) lines.push(line);
    }
    return lines;
  };
  const lay = (lines, P, N, I, lidRows, H) => {
    onLid = lidRows;
    for (const line of lines) {
      // smooth the traced line, then walk it by arc length
      const sm = line.map((p, i) => { const a = line[Math.max(0, i - 2)], b = line[Math.min(line.length - 1, i + 2)]; return p.map((x, k) => (a[k] + 2 * x + b[k]) / 4); });
      const cum = [0]; for (let i = 1; i < sm.length; i++) cum.push(cum[i - 1] + Math.hypot(...sm[i].map((x, k) => x - sm[i - 1][k])));
      const total = cum[cum.length - 1]; if (total < 4) continue;
      // a row on a flat end of the body (its x stays at the end) faces along X; every other row lies on the curve
      const endFace = sm.every(p => Math.abs(Math.abs(p[0]) - endX) < 0.8), sgn = Math.sign(sm[0][0]);
      const at = s => { let i = cum.findIndex(c => c >= s); if (i <= 0) i = 1; const f = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
        const p = sm[i - 1].map((x, k) => x + (sm[i][k] - x) * f);
        if (endFace) return [[sgn * endX, p[1], p[2]], [sgn, 0, 0]];
        const n0 = [0, p[1] - CY, p[2]], nl = Math.hypot(...n0), n = n0.map(x => x / nl);
        const r = surfaceR(p), q = [p[0], CY + n[1] * r, n[2] * r];   // on the leather's skin; row() lifts it out
        return [q, n]; };
      row(P, N, I, total, at, undefined, H);
    }
  };
  const P = [], N = [], I = [], PB = [], NB = [], IB = [], HL = { P: [], N: [], I: [] }, HB = { P: [], N: [], I: [] };
  const lp = paths('Case lid stitching'); if (process.env.DEBUG) console.log('lid lines', lp.length, lp.map(l => l.length).join(','));
  lay(lp, P, N, I, true, HL);
  lay(paths('Case body stitching'), PB, NB, IB, false, HB);
  const [hx, hy, hz] = hinge.getTranslation();
  const lidPos = P.map((v, i) => v - [hx, hy, hz][i % 3]);
  const buf = root.listBuffers()[0];
  const holes = holeMaterial(doc);
  const prim = (mat, pos, nor, idx) => doc.createPrimitive().setMaterial(mat)
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(pos)).setBuffer(buf))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(nor)).setBuffer(buf))
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(idx)).setBuffer(buf));
  const mesh = (name, pos, nor, idx, H, shift = [0, 0, 0]) => doc.createMesh(name).addPrimitive(prim(thread, pos, nor, idx))
    .addPrimitive(prim(holes, H.P.map((v, i) => v - shift[i % 3]), H.N, H.I));
  // out with the old thread (the half-buried tubes and the stray lines through the name)
  for (const n of ['Case lid stitching', 'Case body stitching']) { const o = find(n); const m = o.getMesh(); o.dispose(); if (m && !m.listParents().some(p => p.propertyType === 'Node')) m.dispose(); }
  if (oldThread && !oldThread.listParents().some(p => p.propertyType === 'Primitive')) oldThread.dispose();
  hinge.addChild(doc.createNode('Case lid saddle stitching').setMesh(mesh('Cream stitching lid', lidPos, N, I, HL, [hx, hy, hz])));
  pieceRoot.addChild(doc.createNode('Case body saddle stitching').setMesh(mesh('Cream stitching body', PB, NB, IB, HB)));
  await io.write(file, doc);
  return `lid ${I.length / 3 | 0} tris, body ${IB.length / 3 | 0} tris`;
}

const ONLY = process.argv[2];
const files0 = readdirSync('public/atelier/designs/A1').filter(f => f.endsWith('.glb')).map(f => `public/atelier/designs/A1/${f}`);
files0.push('public/ames-engine/ames-watch-roll/web/watch-roll-v2.glb');
const files = ONLY ? files0.filter(f => f.includes(ONLY)) : files0;
for (const f of files) console.log(f.split('/').pop(), await fix(f));
