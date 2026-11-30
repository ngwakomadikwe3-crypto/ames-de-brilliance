// Fitting jewellery to the rendered hand itself, not to a measurement of it.
//
// The skin of the sculpted hand is not centred on its bones: on the ring finger the skin's middle sits about 2 mm
// off the bone line toward the palm and the little finger, and the slice through the base of the finger also cuts
// the web between the fingers. Fitting a ring's bore to the measured finger width around the bone line therefore
// left the band standing proud of the skin on one side (into the gap beside the finger) and buried on the other.
// Here the finger (or wrist) is sliced where the piece sits and the nearest skin is taken in every direction round
// the bone, which ignores the web; the piece is then centred on that section and sized to it.
import { Box3, BufferGeometry, Mesh, Object3D, Vector3 } from 'three';

export type Section = { centre: Vector3; halfSide: number; halfUp: number; top: number; radii: number[] };

/** Slice the bind-pose skin at `at` across `axis` (mm) and return the section's centre and half sizes along `side`
 *  and `up`. All skin in the slice counts (a finger's flanks are partly carried by its neighbours' bones), but bins of
 *  10 degrees round the bone keep only the nearest skin in each direction, so a neighbouring finger or the far side of
 *  the web never counts. `bones` (optional) only seeds the starting centre. */
export function skinSection(geo: BufferGeometry, bones: number[] | null, at: Vector3, axis: Vector3, up: Vector3, side: Vector3, slab = 1.2, maxRadius?: number): Section | null {
  const pos = geo.getAttribute('position'), si = geo.getAttribute('skinIndex'), sw = geo.getAttribute('skinWeight');
  const pts: { s: number; u: number }[] = [];
  const p = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    let best = -1, bw = -1;
    for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
    void best;
    p.fromBufferAttribute(pos, i).sub(at);
    if (Math.abs(p.dot(axis)) > slab) continue;
    pts.push({ s: p.dot(side), u: p.dot(up) });
  }
  if (pts.length < 24) return null;
  let cs = 0, cu = 0, radii: number[] = [];
  const BINS = 36;
  const reach = maxRadius ?? Infinity;
  for (let pass = 0; pass < 5; pass++) {
    const near = new Array(BINS).fill(Infinity), hit: ({ s: number; u: number } | null)[] = new Array(BINS).fill(null);
    for (const q of pts) {
      const ds = q.s - cs, du = q.u - cu, r = Math.hypot(ds, du);
      if (r > reach) continue;
      const b = Math.floor(((Math.atan2(du, ds) + Math.PI) / (2 * Math.PI)) * BINS) % BINS;
      if (r < near[b]) { near[b] = r; hit[b] = q; }
    }
    // a bin whose nearest skin is much further than the rest looks through a gap at a neighbour: not this finger
    const finite = near.filter(Number.isFinite).sort((x, y) => x - y);
    if (finite.length < BINS * 0.5) return null;
    const med = finite[Math.floor(finite.length / 2)];
    for (let k = 0; k < BINS; k++) if (near[k] > med * 1.45) { near[k] = Infinity; hit[k] = null; }
    const own = hit.filter(Boolean) as { s: number; u: number }[];
    if (own.length < BINS * 0.45) return null;
    // re-centre: the middle of the nearest skin, side to side and top to bottom
    const ss = own.map(h => h.s), uu = own.map(h => h.u);
    cs = (Math.min(...ss) + Math.max(...ss)) / 2; cu = (Math.min(...uu) + Math.max(...uu)) / 2;
    radii = near;
  }
  const hits = radii;
  // half sizes: the nearest skin straight out to either side and up / down (median of the three bins round each,
  // the mean of the opposite pair when one side looked into a gap)
  const around = (deg: number) => { const b = Math.round(((deg + 180) / 360) * BINS) % BINS; const v = [-1, 0, 1].map(k => hits[(b + k + BINS) % BINS]).filter(Number.isFinite).sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : NaN; };
  const pair = (a: number, b: number) => { const x = around(a), y = around(b); return Number.isFinite(x) && Number.isFinite(y) ? (x + y) / 2 : Number.isFinite(x) ? x : y; };
  const halfSide = pair(0, 180), halfUp = pair(90, -90);
  if (!Number.isFinite(halfSide) || !Number.isFinite(halfUp)) return null;
  // top: from the centre up to the skin on the back of the finger (or wrist), which the piece rests against
  return { centre: at.clone().addScaledVector(side, cs).addScaledVector(up, cu), halfSide, halfUp, top: Number.isFinite(around(90)) ? around(90) : halfUp, radii };
}

/** The band of a ring: the metal mesh with the largest outline, never a stone (stones carry ames_gemstone_id). The
 *  stone and its setting can reach well past the band, so only the band decides the ring's axis, centre and bore. */
export function ringBand(piece: Object3D): (o: Object3D) => boolean {
  let best: Object3D | null = null, area = 0;
  piece.updateMatrixWorld(true);
  piece.traverse(o => {
    const m = o as Mesh;
    if (!m.isMesh || m.userData?.ames_gemstone_id || (m as unknown as { isInstancedMesh?: boolean }).isInstancedMesh) return;
    if (/band|shank/i.test(m.name.replace(/_/g, ' '))) { best = m; area = Infinity; return; }
    if (area === Infinity) return;
    const s = new Box3().setFromObject(m).getSize(new Vector3()), dims = [s.x, s.y, s.z].sort((a, b) => b - a), a = dims[0] * dims[1];
    if (a > area) { area = a; best = m; }
  });
  return o => o === best;
}

/** A linked bracelet: its links are separate nodes (ames_link 0..n-1, round the bracelet in order). */
export function braceletLinks(piece: Object3D): Object3D[] {
  const links: Object3D[] = [];
  piece.traverse(o => { if (typeof o.userData?.ames_link === 'number') links.push(o); });
  return links.sort((a, b) => a.userData.ames_link - b.userData.ames_link);
}

/** Points round an ellipse (semi-axes a, b), finely sampled, with cumulative arc length. */
function ellipseTable(a: number, b: number, n = 720) {
  const pts: [number, number][] = [], acc: number[] = [0];
  for (let i = 0; i <= n; i++) { const t = (i / n) * 2 * Math.PI; pts.push([a * Math.cos(t), b * Math.sin(t)]); if (i) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
  return { pts, acc, length: acc[n] };
}
export const ellipsePerimeter = (a: number, b: number) => ellipseTable(a, b, 360).length;

/** The oval a linked bracelet of length `length` (round the link centres) hangs in round a wrist section of half
 *  sizes (hs, hu). A loose bracelet rests on the back of the wrist and hugs its sides; the slack falls to the palm
 *  side. So the oval keeps a small clearance at the sides and on top, and grows only toward the palm until it is as
 *  long as the bracelet. `drop`: how far its centre sits below the wrist's centre (toward the palm). */
export function braceletOval(length: number, hs: number, hu: number, linkHalf: number, side = 0.9) {
  const a = hs + side + linkHalf;
  let lo = hu + side + linkHalf, hi = lo + 80;
  if (ellipsePerimeter(a, lo) >= length) return { a, b: lo, drop: 0, clearance: side };     // a snug bracelet
  for (let k = 0; k < 40; k++) { const b = (lo + hi) / 2; if (ellipsePerimeter(a, b) > length) hi = b; else lo = b; }
  const b = lo;
  return { a, b, drop: b - (hu + side + linkHalf), clearance: side };
}

/** (e1, e2, axis) must be right-handed: axis = e1 x e2.
 *  Re-lay a linked bracelet's links round an oval, each link rigid (its own shape kept, never stretched), at its
 *  original spacing along the path and turned to follow the path. Everything is in the links' parent frame: `axis`
 *  is the axis the bracelet encircles, `centre` its centre, (e1, e2) the oval's axes, `shift` where the oval's centre
 *  goes (the bracelet hangs, so it is off the wrist's centre). Returns a function that restores the links. */
export function layLinks(links: Object3D[], axis: Vector3, centre: Vector3, oval: { a: number; b: number; e1: Vector3; e2: Vector3; shift: Vector3 }) {
  const saved = links.map(l => ({ p: l.position.clone(), q: l.quaternion.clone() }));
  const n = links.length; if (n < 3) return () => {};
  const rel = links.map(l => l.position.clone().sub(centre).projectOnPlane(axis));
  const ang = rel.map(r => Math.atan2(r.dot(oval.e2), r.dot(oval.e1)));
  const R = rel.reduce((sum, r) => sum + r.length(), 0) / n;
  const wrap = (d: number) => { while (d <= -Math.PI) d += 2 * Math.PI; while (d > Math.PI) d -= 2 * Math.PI; return d; };
  const steps = ang.map((a, i) => wrap(ang[(i + 1) % n] - a));
  const dir = Math.sign(steps.reduce((x, y) => x + y, 0)) || 1;                  // which way round the links run
  const table = ellipseTable(oval.a, oval.b);
  const L = table.length, original = steps.reduce((x, y) => x + Math.abs(y), 0) * R;
  const scaleArc = L / original;                                                  // 1 when the oval is the bracelet's own length
  // the arc position on the oval nearest a direction
  const arcAt = (t: number) => { let k = 0, best = -2; for (let i = 0; i < table.pts.length - 1; i++) { const [x, y] = table.pts[i]; const d = (x * Math.cos(t) + y * Math.sin(t)) / Math.hypot(x, y); if (d > best) { best = d; k = i; } } return table.acc[k]; };
  const at = (sArc: number) => {
    const s = ((sArc % L) + L) % L; let i = 1; while (i < table.acc.length - 1 && table.acc[i] < s) i++;
    const f = (s - table.acc[i - 1]) / (table.acc[i] - table.acc[i - 1] || 1), [x0, y0] = table.pts[i - 1], [x1, y1] = table.pts[i];
    return { x: x0 + (x1 - x0) * f, y: y0 + (y1 - y0) * f, tx: x1 - x0, ty: y1 - y0 };
  };
  const Q = links[0].quaternion.constructor as typeof import('three').Quaternion;
  let s = arcAt(ang[0]);
  links.forEach((l, i) => {
    const o = at(s);
    // the link's tangent on its old circle, and the oval's tangent here (both in the direction the links run)
    const tOld = new Vector3().crossVectors(axis, rel[i]).normalize().multiplyScalar(dir);
    const tNew = oval.e1.clone().multiplyScalar(o.tx).addScaledVector(oval.e2, o.ty).normalize().multiplyScalar(dir);
    const turn = Math.atan2(new Vector3().crossVectors(tOld, tNew).dot(axis), tOld.dot(tNew));
    l.position.copy(centre).add(oval.shift).addScaledVector(oval.e1, o.x).addScaledVector(oval.e2, o.y).addScaledVector(axis, saved[i].p.clone().sub(centre).dot(axis));
    l.quaternion.copy(saved[i].q).premultiply(new Q().setFromAxisAngle(axis, turn));
    s += Math.abs(steps[i]) * R * scaleArc * dir;
  });
  return () => links.forEach((l, i) => { l.position.copy(saved[i].p); l.quaternion.copy(saved[i].q); });
}

/** A linked bracelet hanging on the wrist under gravity. `down` is gravity's direction across the wrist, in the
 *  wrist's own (side, up) coordinates (any length; only its direction counts). The bracelet rests on the wrist's
 *  highest point and its slack hangs below: an oval as long as the bracelet whose short axis crosses gravity (just
 *  clearing the wrist there) and whose long axis follows it. Returns the oval's axes as (side, up) directions, its
 *  semi-axes (mm) and where its centre sits from the wrist's centre (mm, in (side, up)). */
export function braceletHang(length: number, hs: number, hu: number, linkHalf: number, down: { s: number; u: number }, side = 0.9) {
  const m = Math.hypot(down.s, down.u) || 1, d = { s: down.s / m, u: down.u / m }, q = { s: -d.u, u: d.s };
  // how far the wrist reaches along a direction (the support of its oval cross-section)
  const reach = (v: { s: number; u: number }) => Math.hypot(hs * v.s, hu * v.u);
  const tilt = Math.abs(d.s * d.u) * 2;                                         // 0 straight up/down or sideways, 1 at 45°
  const a = reach(q) + side + linkHalf + 0.6 * tilt;                           // a little extra room when the oval sits askew
  const top = reach(d) + side + linkHalf;
  let b = top, hi = top + 80;
  if (ellipsePerimeter(a, b) < length) {
    let lo = b;
    for (let k = 0; k < 40; k++) { const mid = (lo + hi) / 2; if (ellipsePerimeter(a, mid) > length) hi = mid; else lo = mid; }
    b = lo;
  }
  const drop = b - top;
  return { a, b, across: q, along: d, centre: { s: d.s * drop, u: d.u * drop }, drop };
}

/** Ring sizes the customer may know: US/Canada and UK/South Africa letters, with the inner diameter (mm). */
export const RING_SIZES = ([[3, 'F'], [3.5, 'G'], [4, 'H'], [4.5, 'I'], [5, 'J½'], [5.5, 'K½'], [6, 'L½'], [6.5, 'M½'], [7, 'N½'], [7.5, 'O½'],
  [8, 'P½'], [8.5, 'Q½'], [9, 'R½'], [9.5, 'S½'], [10, 'T½'], [10.5, 'U½'], [11, 'V½'], [11.5, 'W½'], [12, 'Y'], [12.5, 'Z'], [13, 'Z+1']] as const)
  .map(([us, uk]) => ({ us, uk, mm: 11.63 + 0.8128 * us }));

/** A finger's cross-section is wider than deep (depth about 0.88 of the width at the base of the finger), so the ring
 *  that fits it has the diameter of a circle with the same perimeter. */
export const FINGER_DEPTH = 0.88;
export const fingerRingMm = (width: number) => ellipsePerimeter(width / 2, (width * FINGER_DEPTH) / 2) / Math.PI;

/** The hand-size multiplier that makes the ring finger take a known ring size: the capture's proportions are kept, the
 *  ring size sets the true scale (a camera alone cannot measure size; a known ring size can). */
export const sizeForRing = (ringFingerWidth: number, ringMm: number) => ringMm / fingerRingMm(ringFingerWidth);

/** A wrist's circumference (mm) from its width and depth. */
export const wristAround = (width: number, depth: number) => ellipsePerimeter(width / 2, depth / 2);
