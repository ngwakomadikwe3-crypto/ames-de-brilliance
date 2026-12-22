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
/** Where each piece lies in the tray, unclasped (x right, z toward the viewer, millimetres; turn about y). */
export const OPEN_SPOT: Record<string, { x: number; z: number; turn: number }> = {
  necklace: { x: 0, z: -40, turn: 0 }, earrings: { x: -150, z: -6, turn: 0.35 }, bracelet: { x: 130, z: 18, turn: -0.4 },
  watch: { x: 0, z: 70, turn: 0.04 }, ring: { x: -4, z: 22, turn: -0.2 },
};

/** A piece laid unclasped on a flat surface at y = 0, centred on its spot. */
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
  const spot = OPEN_SPOT[category] ?? { x: 0, z: 0, turn: 0 };
  root.quaternion.premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), spot.turn));
  root.updateMatrixWorld(true);
  const box = new Box3().setFromObject(root), centre = box.getCenter(new Vector3());
  root.position.set(spot.x - centre.x, 0.4 - box.min.y, spot.z - centre.z);
  return root;
}
