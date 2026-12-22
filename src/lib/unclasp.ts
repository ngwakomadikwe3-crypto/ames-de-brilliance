// The collection unclasped (owner, 21 Dec 2026: "an option to see it unclasped"): every piece built link by link laid
// open in the case's velvet tray, as the 3D viewer's Unclasp opens it (PhysicalStudioModel), the rest lying naturally.
// The unclasp and lay-flat steps are the ones the collection used before its stands (Dec 2026, fedf194).
import { Box3, Group, Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import { layChainFlat, pointsOf } from './boutique-stands';

/** A piece built link by link (a watch's bracelet, a necklace, a tennis bracelet) set down unclasped, as the 3D viewer's
 *  Unclasp opens it (PhysicalStudioModel): the clasp parted and each hinge eased from its closed bend towards straight,
 *  the ends by the clasp first, every link keeping hold of its neighbour. amount 1 lays the line out straight; less
 *  leaves it an open curve, as a long chain is laid on a tray. false: the piece has no links. */
export function unclasp(piece: Object3D, amount = 1): boolean {
  let found: { links: number; pitch: number; lay?: string } | null = null;
  const links: { object: Object3D; order: number; p: Vector3; q: Quaternion }[] = [];
  piece.traverse(o => { const b = o.userData.ames_bracelet; if (b && typeof b.pitch === 'number') found = b;
    if (typeof o.userData.ames_link === 'number') links.push({ object: o, order: o.userData.ames_link, p: o.position.clone(), q: o.quaternion.clone() }); });
  const b = found as { links: number; pitch: number; lay?: string } | null;
  if (!b || links.length !== b.links) return false;
  const hang = b.lay === 'hang', half = (b.links - 1) / 2;
  const flatQ = hang ? new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(-1, 0, 0), new Vector3(0, 0, 1), new Vector3(0, 1, 0))) : new Quaternion();
  const flatP = links.map(l => { const at = l.object.userData.ames_flat_x; return new Vector3((hang ? -1 : 1) * (typeof at === 'number' ? at : (l.order - half) * b.pitch), 0, 0); });
  const ease = (t: number) => t * t * (3 - 2 * t);
  const chain = links.map((_, k) => k).sort((x, y) => links[x].order - links[y].order);
  const headAt = links.findIndex(l => /head/i.test(l.object.name)), rootAt = headAt >= 0 ? chain.indexOf(headAt) : Math.floor(chain.length / 2), root = chain[rootAt];
  const rel = (pp: Vector3, pq: Quaternion, cp: Vector3, cq: Quaternion) => { const inv = pq.clone().invert(); return { q: inv.clone().multiply(cq), p: cp.clone().sub(pp).applyQuaternion(inv) }; };
  const steps: { i: number; parent: number; hops: number; c: { q: Quaternion; p: Vector3 }; f: { q: Quaternion; p: Vector3 } }[] = [];
  for (const dir of [1, -1]) for (let k = rootAt + dir, hops = 1; k >= 0 && k < chain.length; k += dir, hops++) {
    const i = chain[k], parent = chain[k - dir];
    steps.push({ i, parent, hops, c: rel(links[parent].p, links[parent].q, links[i].p, links[i].q), f: rel(flatP[parent], flatQ, flatP[i], flatQ) });
  }
  const reach = Math.max(1, ...steps.map(x => x.hops)), place = links.map(() => ({ p: new Vector3(), q: new Quaternion() }));
  const e = ease(Math.min(1, Math.max(0, amount)));
  place[root].p.lerpVectors(links[root].p, flatP[root], e); place[root].q.slerpQuaternions(links[root].q, flatQ, e);
  for (const x of steps) {
    const t = ease(Math.min(1, Math.max(0, amount * 1.5 - 0.5 * (1 - x.hops / reach)))), pa = place[x.parent];
    const q = new Quaternion().slerpQuaternions(x.c.q, x.f.q, t), pos = new Vector3().lerpVectors(x.c.p, x.f.p, t);
    place[x.i].q.copy(pa.q).multiply(q); place[x.i].p.copy(pos).applyQuaternion(pa.q).add(pa.p);
  }
  links.forEach((l, k) => { l.object.position.copy(place[k].p); l.object.quaternion.copy(place[k].q); });
  piece.updateMatrixWorld(true);
  return true;
}
/** How far each kind is laid open in a collection: the watch straight across the front, a long chain left an open curve. */
/** The axis a set of points spreads along least (the normal of the plane they make), and their centre. */
function leastAxis(pts: Vector3[]): { n: Vector3; mean: Vector3 } {
  const mean = pts.reduce((a, p) => a.add(p), new Vector3()).divideScalar(pts.length);
  const c = [0, 0, 0, 0, 0, 0];   // xx xy xz yy yz zz
  for (const p of pts) { const d = p.clone().sub(mean); c[0] += d.x * d.x; c[1] += d.x * d.y; c[2] += d.x * d.z; c[3] += d.y * d.y; c[4] += d.y * d.z; c[5] += d.z * d.z; }
  const mul = (x: Vector3) => new Vector3(c[0] * x.x + c[1] * x.y + c[2] * x.z, c[1] * x.x + c[3] * x.y + c[4] * x.z, c[2] * x.x + c[4] * x.y + c[5] * x.z);
  const big = c[0] + c[3] + c[5];   // the strongest axis of (big·I − C)
  let n = new Vector3(0.3, 1, 0.2).normalize();
  for (let i = 0; i < 60; i++) n = n.clone().multiplyScalar(big).sub(mul(n)).normalize();
  return { n, mean };
}
function layFlat(piece: Object3D): Quaternion {
  const pts = pointsOf(piece);
  if (pts.length < 10) return new Quaternion();
  const { n, mean } = leastAxis(pts);
  if (n.y < 0) n.negate();
  const flat = new Quaternion().setFromUnitVectors(n, new Vector3(0, 1, 0));
  // the lowest point of the worn necklace is its front: turn it to face the viewer (+z)
  const low = pts.reduce((a, p) => (p.y < a.y ? p : a), pts[0]).clone().sub(mean).applyQuaternion(flat); low.y = 0;
  if (low.lengthSq() > 1e-6) flat.premultiply(new Quaternion().setFromUnitVectors(low.normalize(), new Vector3(0, 0, 1)));
  return flat;
}

/** How far each kind is laid open: the watch straight, a long chain left an open curve, a bracelet half open. */
export const OPEN: Record<string, number> = { watch: 1, necklace: 0.42, bracelet: 0.3 };
/** A piece laid unclasped on a flat surface at y = 0, centred on x = z = 0. arrangeTray gives it its place. */
export function layOpen(scaled: Group, category: string): Group {
  const root = new Group(); root.add(scaled); root.updateMatrixWorld(true);
  // a necklace is laid out link by link flat on the velvet (owner, 22 Dec 2026: it stood up off the tray when eased open)
  const laid = category === 'necklace' && layChainFlat(scaled);
  const open = !laid && category in OPEN && unclasp(scaled, OPEN[category]);
  root.updateMatrixWorld(true);
  const lying = new Box3().setFromObject(scaled).getSize(new Vector3());
  const curve = open && OPEN[category] < 1;   // an open curve lies on its own plane
  if (laid) { /* already flat */ }
  else if (category === 'necklace' || curve) root.quaternion.copy(layFlat(scaled));
  else {
    const axes = [lying.x, lying.y, lying.z], thin = axes.indexOf(Math.min(...axes));
    if (thin === 2) root.quaternion.setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
    else if (thin === 0) root.quaternion.setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2);
  }
  root.updateMatrixWorld(true);
  const box = new Box3().setFromObject(root), centre = box.getCenter(new Vector3());
  root.position.set(-centre.x, 0.4 - box.min.y, -centre.z);
  const out = new Group(); out.add(root); return out;   // turned and moved about its own middle
}

/** The velvet that can be seen into: the front wall hides the last of it from the eye (x right, z toward the viewer, mm). */
export const TRAY = { x0: -198, x1: 198, z0: -108, z1: 94 } as const;
const CELL = 3;
export interface Laid { category: string; root: Object3D }
type Cells = { x: number; z: number }[];
/** The velvet a thing covers, in cells about its own middle: a necklace covers its line, not the open velvet inside it. */
function footprint(o: Object3D, turn: number): { cells: Cells; hx: [number, number]; hz: [number, number] } {
  const p0 = o.position.clone(), r0 = o.rotation.y; o.position.set(0, 0, 0); o.rotation.y = turn; o.updateMatrixWorld(true);
  const inv = o.parent ? new Matrix4().copy(o.parent.matrixWorld).invert() : new Matrix4(), seen = new Set<string>(), cells: Cells = [];
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const q of pointsOf(o, 900)) { q.applyMatrix4(inv); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z);
    const x = Math.round(q.x / CELL), z = Math.round(q.z / CELL), k = `${x},${z}`; if (!seen.has(k)) { seen.add(k); cells.push({ x, z }); } }
  o.position.copy(p0); o.rotation.y = r0; o.updateMatrixWorld(true);
  return { cells, hx: [x0, x1], hz: [z0, z1] };
}
/** Set a dressed tray (owner, 23 Dec 2026: the ring lay across the necklace; "really work on your presentation"). Every
 *  piece has a place it would like: the necklace open at the back with the ring on its cushion inside its curve, the
 *  earrings on their plaque at the left, the bracelet at the right, the watch straight across the front. Each then takes
 *  the nearest free velvet to it, by its true outline, with a clear gap all round: no two pieces can ever touch, whatever
 *  their sizes. Returns the gap that was kept, in millimetres. */
export function arrangeTray(items: Laid[], ringSet: boolean): number {
  const order = ringSet ? ['necklace', 'watch', 'ring', 'earrings', 'bracelet'] : ['necklace', 'watch', 'earrings', 'bracelet', 'ring'], within = new Set<string>(), taken = new Map<string, true>();
  const rank = (c: string) => (order.indexOf(c) + 99) % 99, sorted = [...items].sort((a, b) => rank(a.category) - rank(b.category));
  let inside: { x: number; z: number } | null = null, kept = 12;
  for (const it of sorted) {
    const lean = { earrings: 0.3, bracelet: -0.25, ring: inside && ringSet ? 0 : 0.2 }[it.category] ?? 0;
    const f = footprint(it.root, lean), depth = f.hz[1] - f.hz[0], wide = f.hx[1] - f.hx[0];
    const want: { x: number; z: number } = it.category === 'necklace' ? { x: 0, z: TRAY.z0 - f.hz[0] } : it.category === 'watch' ? { x: 0, z: TRAY.z1 - f.hz[1] }
      : it.category === 'ring' ? (inside && ringSet ? inside : { x: TRAY.x1 - wide / 2 - 10, z: 58 })   // empty, it waits at the front right
      : it.category === 'earrings' ? { x: TRAY.x0 + wide / 2 + 12, z: -46 } : it.category === 'bracelet' ? { x: TRAY.x1 - wide / 2 - 4, z: -30 } : { x: 0, z: 0 };
    const mayGoIn = it.category === 'ring' && ringSet;   // only the ring stands inside the necklace's curve
    let best: { x: number; z: number; d: number } | null = null;
    for (const gap of [12, 8, 5, 3]) {
      const g = Math.ceil(gap / CELL), round: Cells = []; for (let i = -g; i <= g; i++) for (let j = -g; j <= g; j++) if (i * i + j * j <= g * g + 0.5) round.push({ x: i, z: j });
      const near = new Set<string>(); for (const k of taken.keys()) { const [x, z] = k.split(',').map(Number); for (const r of round) near.add(`${x + r.x},${z + r.z}`); }
      for (let x = TRAY.x0 - f.hx[0]; x <= TRAY.x1 - f.hx[1]; x += CELL) for (let z = TRAY.z0 - f.hz[0]; z <= TRAY.z1 - f.hz[1]; z += CELL) {
        const d = Math.hypot(x - want.x, z - want.z); if (best && d >= best.d) continue;
        const cx = Math.round(x / CELL), cz = Math.round(z / CELL); if (!mayGoIn && within.size && f.cells.some(c => within.has(`${c.x + cx},${c.z + cz}`))) continue;
        if (f.cells.some(c => near.has(`${c.x + cx},${c.z + cz}`))) continue;
        best = { x: cx * CELL, z: cz * CELL, d };
      }
      if (best) { kept = Math.min(kept, gap); break; }
    }
    const at: { x: number; z: number } = best ?? want; if (!best) kept = 0;
    it.root.rotation.y = lean; it.root.position.x = at.x; it.root.position.z = at.z;
    for (const c of f.cells) taken.set(`${c.x + Math.round(at.x / CELL)},${c.z + Math.round(at.z / CELL)}`, true);
    if (it.category === 'necklace') {
      const rows = new Map<number, [number, number]>(); for (const c of f.cells) { const z = c.z + Math.round(at.z / CELL), x = c.x + Math.round(at.x / CELL), r = rows.get(z); rows.set(z, r ? [Math.min(r[0], x), Math.max(r[1], x)] : [x, x]); }
      for (const [z, [a, b]] of rows) for (let x = a; x <= b; x++) within.add(`${x},${z}`);
    }
    if (it.category === 'necklace') inside = { x: at.x + (f.hx[0] + f.hx[1]) / 2, z: at.z + f.hz[0] + depth * 0.46 };
  }
  return kept;
}
