// A collection presented as in a boutique (owner, 21 Dec 2026: "the boutique window" and "the gift box"): an open
// lacquered jewellery case lined in velvet, its lid lifting as the collection opens, and inside it each piece on its
// own stand, as a jeweller dresses a window: the necklace on a velvet neck form, the watch closed round a pillow, the
// bracelet or bangle down a cone, the earrings pinned to a little velvet plaque, a ring on a small cone.
// Every stand is measured from its own piece (millimetres, y up, +z toward the viewer), so any design in a customer's
// own collection gets a stand that fits it. Each builder returns a group standing on y = 0, centred on x = z = 0.
import {
  Box3, BufferGeometry, CanvasTexture, CapsuleGeometry, Color, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Group, Matrix4, Mesh,
  MeshPhysicalMaterial, PlaneGeometry, Quaternion, Shape, ShapeGeometry, SRGBColorSpace, Vector3, type Object3D,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { fitLoop } from './ar/model-fit';

/** The case, in millimetres: room for a neck form at the back, a plaque and a cone either side, the watch in front. */
export const CASE = { w: 360, d: 236, h: 40, wall: 10, floor: 12, lid: 26, open: 1.86 } as const;
/** Where each stand stands on the velvet floor (x right, z toward the viewer). */
export const STAND_SPOT: Record<string, { x: number; z: number; turn: number }> = {
  // the neck form in the middle at the back, the plaque and the cone turned a little toward it, the watch at the front
  // right on a slant so the pendant stays in view, a ring at the front left
  necklace: { x: 0, z: -36, turn: 0 }, earrings: { x: -124, z: -24, turn: 0.32 }, bracelet: { x: 124, z: -24, turn: -0.32 },
  watch: { x: 84, z: 64, turn: -0.3 }, ring: { x: -96, z: 66, turn: 0.2 },
};

export interface CaseTone { velvet: string; sheen: string; shell: string; lining: string }
export const CASE_TONES: Record<string, CaseTone> = {
  Emerald: { velvet: '#000f09', sheen: '#17573f', shell: '#031710', lining: '#082b20' },
  Burgundy: { velvet: '#270914', sheen: '#93385a', shell: '#220a12', lining: '#3a1020' },
  Pink: { velvet: '#4f072f', sheen: '#d0559a', shell: '#43062a', lining: '#6d0b42' },
  Sapphire: { velvet: '#05142f', sheen: '#3f74bd', shell: '#061228', lining: '#0a2148' },
  Dark: { velvet: '#111214', sheen: '#5c6068', shell: '#0d0e10', lining: '#1b1d20' },
  White: { velvet: '#17181a', sheen: '#6d7178', shell: '#e7e4de', lining: '#24262a' },
};

export interface CaseMaterials { velvet: MeshPhysicalMaterial; shell: MeshPhysicalMaterial; lining: MeshPhysicalMaterial; liningCanvas: HTMLCanvasElement; liningMap: CanvasTexture }
export function caseMaterials(): CaseMaterials {
  // velvet: a deep pile that only glows at its edges, never a flat bright green
  const velvet = new MeshPhysicalMaterial({ color: '#04241a', roughness: 1, metalness: 0, sheen: 0.32, sheenRoughness: 0.7, sheenColor: new Color('#2a8a66'), envMapIntensity: 0.04 });
  const shell = new MeshPhysicalMaterial({ color: '#082a20', roughness: 0.45, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.22, envMapIntensity: 0.12 });
  const liningCanvas = document.createElement('canvas'); liningCanvas.width = 1024; liningCanvas.height = Math.round(1024 * (CASE.d - 2 * CASE.wall - 8) / (CASE.w - 2 * CASE.wall - 8));
  const liningMap = new CanvasTexture(liningCanvas); liningMap.colorSpace = SRGBColorSpace; liningMap.anisotropy = 4;
  const lining = new MeshPhysicalMaterial({ map: liningMap, roughness: 0.6, sheen: 0.35, sheenRoughness: 0.4, sheenColor: new Color('#cfe9de'), envMapIntensity: 0.18 });
  return { velvet, shell, lining, liningCanvas, liningMap };
}

/** The lid's satin lining, with the house mark in white as it is blocked into a real case. */
function paintLining(m: CaseMaterials, tone: CaseTone) {
  const c = m.liningCanvas, x = c.getContext('2d')!, w = c.width, h = c.height;
  const g = x.createLinearGradient(0, 0, 0, h);
  const base = new Color(tone.lining), light = base.clone().lerp(new Color('#ffffff'), 0.12), dark = base.clone().multiplyScalar(0.7);
  g.addColorStop(0, '#' + light.getHexString()); g.addColorStop(0.6, '#' + base.getHexString()); g.addColorStop(1, '#' + dark.getHexString());
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) {   // the soft ripples of stretched satin
    x.fillStyle = `rgba(255,255,255,${0.012 + 0.012 * Math.sin(i * 1.7) ** 2})`;
    x.fillRect(0, (i / 26) * h, w, h / 52);
  }
  const ink = tone.shell === CASE_TONES.White.shell ? '#ffffff' : '#ffffff';
  x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
  const font = (px: number, weight = 500) => `${weight} ${px}px Satoshi, "Helvetica Neue", Arial, sans-serif`;
  x.font = font(Math.round(w * 0.085)); (x as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${Math.round(w * 0.034)}px`;
  // set high in the lid, so the mark shows above the tallest stand
  x.fillText('AMES', w / 2 + w * 0.017, h * 0.19);
  x.fillStyle = 'rgba(255,255,255,0.7)'; x.fillRect(w / 2 - w * 0.04, h * 0.285, w * 0.08, Math.max(1, w * 0.0016));
  x.fillStyle = 'rgba(255,255,255,0.88)'; x.font = font(Math.round(w * 0.022), 400); (x as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${Math.round(w * 0.009)}px`;
  x.fillText('HOUSE OF AMES  ·  GABORONE', w / 2 + w * 0.0045, h * 0.35);
  m.liningMap.needsUpdate = true;
}

export function toneCase(m: CaseMaterials, tone: CaseTone) {
  m.velvet.color.set(tone.velvet); m.velvet.sheenColor.set(tone.sheen); m.shell.color.set(tone.shell);
  paintLining(m, tone);
  if (typeof document !== 'undefined' && document.fonts?.ready) document.fonts.ready.then(() => paintLining(m, tone)).catch(() => {});
}

function roundedRect(w: number, d: number, r: number, into = new Shape()) {
  const x = -w / 2, y = -d / 2;
  into.moveTo(x + r, y); into.lineTo(x + w - r, y); into.quadraticCurveTo(x + w, y, x + w, y + r); into.lineTo(x + w, y + d - r);
  into.quadraticCurveTo(x + w, y + d, x + w - r, y + d); into.lineTo(x + r, y + d); into.quadraticCurveTo(x, y + d, x, y + d - r);
  into.lineTo(x, y + r); into.quadraticCurveTo(x, y, x + r, y);
  return into;
}

/** The open case: the base on the silk and the lid on its hinge (rotate lid.rotation.x from 0, shut, to -CASE.open). */
export function buildCase(m: CaseMaterials): { group: Group; lid: Group } {
  const { w, d, h, wall, floor, lid: lh } = CASE, r = 14;
  const group = new Group(); group.name = 'Jewellery case';
  const ring = roundedRect(w, d, r); ring.holes.push(roundedRect(w - 2 * wall, d - 2 * wall, r - wall / 2));
  const wallsGeo = new ExtrudeGeometry(ring, { depth: h - 1.5, bevelEnabled: true, bevelThickness: 1.5, bevelSize: 1.2, bevelSegments: 3, curveSegments: 10 });
  wallsGeo.rotateX(-Math.PI / 2);
  const walls = new Mesh(wallsGeo, m.shell); walls.castShadow = true; walls.receiveShadow = true; group.add(walls);
  const floorGeo = new ShapeGeometry(roundedRect(w - 2 * wall + 1, d - 2 * wall + 1, r - wall / 2), 10); floorGeo.rotateX(-Math.PI / 2);
  const velvetFloor = new Mesh(floorGeo, m.velvet); velvetFloor.position.y = floor; velvetFloor.receiveShadow = true; group.add(velvetFloor);
  // the inside of the walls: velvet, a band from the floor to just under the rim
  const band = new Shape(); roundedRect(w - 2 * wall + 0.6, d - 2 * wall + 0.6, r - wall / 2, band); band.holes.push(roundedRect(w - 2 * wall - 1.4, d - 2 * wall - 1.4, r - wall / 2 - 1));
  const bandGeo = new ExtrudeGeometry(band, { depth: h - floor - 3, bevelEnabled: false, curveSegments: 10 }); bandGeo.rotateX(-Math.PI / 2);
  const bandMesh = new Mesh(bandGeo, m.velvet); bandMesh.position.y = floor; bandMesh.receiveShadow = true; group.add(bandMesh);

  const lid = new Group(); lid.name = 'Lid'; lid.position.set(0, h, -d / 2); group.add(lid);
  const lidGeo = new ExtrudeGeometry(roundedRect(w, d, r), { depth: lh - 3, bevelEnabled: true, bevelThickness: 1.5, bevelSize: 1.2, bevelSegments: 3, curveSegments: 10 });
  lidGeo.rotateX(-Math.PI / 2); lidGeo.translate(0, 1.5, d / 2);
  const lidShell = new Mesh(lidGeo, m.shell); lidShell.castShadow = true; lidShell.receiveShadow = true; lid.add(lidShell);
  const liningGeo = new PlaneGeometry(w - 2 * wall - 8, d - 2 * wall - 8); liningGeo.rotateX(Math.PI / 2); liningGeo.translate(0, -0.4, d / 2);
  const lining = new Mesh(liningGeo, m.lining); lining.receiveShadow = true; lid.add(lining);
  return { group, lid };
}

/** World-space points of an object's meshes (a few hundred per mesh). */
export function pointsOf(obj: Object3D, per = 500): Vector3[] {
  const pts: Vector3[] = [], v = new Vector3();
  obj.updateMatrixWorld(true);
  obj.traverse(o => { const mesh = o as Mesh; const pos = mesh.isMesh ? mesh.geometry.getAttribute('position') : null; if (!pos) return;
    const step = Math.max(1, Math.floor(pos.count / per));
    for (let i = 0; i < pos.count; i += step) pts.push(v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).clone()); });
  return pts;
}

/** The least and greatest of a value over many points (a spread of 100,000 arguments overflows the stack). */
function range(pts: Vector3[], f: (p: Vector3) => number) { let lo = Infinity, hi = -Infinity; for (const p of pts) { const v = f(p); if (v < lo) lo = v; if (v > hi) hi = v; } return { lo, hi }; }

/** Hold a piece in a group, so a stand can turn and move it without touching its own transforms. */
function holder(piece: Object3D) { const g = new Group(); g.add(piece); g.updateMatrixWorld(true); return g; }
/** Move a built stand so it stands on y = 0, centred on x = z = 0 by its footprint. */
function settle(stand: Group, footprint: Object3D) {
  stand.updateMatrixWorld(true);
  const box = new Box3().setFromObject(footprint), c = box.getCenter(new Vector3());
  const out = new Group(); out.add(stand); stand.position.sub(new Vector3(c.x, box.min.y, c.z)); out.updateMatrixWorld(true);
  return out;
}

/** The necklace on a velvet neck form, made to its own shape: an elliptical form as wide as the chain lets it be at every
 *  height, widening into a chest under the pendant, so the chain rests round the neck and its front lies on the chest. */
export function neckBust(piece: Object3D, velvet: MeshPhysicalMaterial): Group {
  const hold = holder(piece);
  // the front (the lowest point, where the pendant hangs) toward the viewer
  let pts = pointsOf(hold);
  const mean = pts.reduce((a, p) => a.add(p), new Vector3()).divideScalar(pts.length);
  const low = pts.reduce((a, p) => (p.y < a.y ? p : a), pts[0]).clone().sub(mean); low.y = 0;
  if (low.lengthSq() > 1) hold.quaternion.setFromUnitVectors(low.normalize(), new Vector3(0, 0, 1));
  hold.updateMatrixWorld(true); pts = pointsOf(hold, 900);
  const { lo: yLow, hi: yTop } = range(pts, p => p.y), drop = yTop - yLow;
  const upper = pts.filter(p => p.y > yTop - drop * 0.3);
  const ux = range(upper, p => p.x), uz = range(upper, p => p.z), cx = (ux.lo + ux.hi) / 2, cz = (uz.lo + uz.hi) / 2;
  const k = 0.78, gap = 2.4, step = 2;   // depth : width of the form; clearance for the chain's thickness
  const reach = (p: Vector3) => Math.hypot(p.x - cx, (p.z - cz) / k);
  // a display neck: slimmer than the chain's loop, falling into broad sloping shoulders that the chain drapes over;
  // wherever that shape would pass through the chain it is pulled in just inside it, so the chain rests on it
  const loop = range(upper, reach).lo - gap, neck = loop * 0.64, chest = loop * 1.42;
  const yBase = yLow - 30, yCap = yTop + 16, yShoulder = yTop - 4, n = Math.ceil((yCap - yBase) / step) + 1;
  const ys = Array.from({ length: n }, (_, i) => yBase + i * step);
  const limit = ys.map(y => { let a = Infinity; for (const p of pts) if (Math.abs(p.y - y) < 2.6) a = Math.min(a, reach(p) - gap); return a; });
  const ease = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
  const shape = ys.map(y => neck + (chest - neck) * ease((yShoulder - y) / 46) - (chest * 0.06) * ease((yBase + 18 - y) / 18));
  let a = ys.map((_, i) => Math.min(shape[i], limit[i]));
  a = a.map((v, i) => { const lo = Math.max(0, i - 2), hi = Math.min(n - 1, i + 2); let t = 0; for (let j = lo; j <= hi; j++) t += a[j]; return Math.min(t / (hi - lo + 1), limit[i]); });
  const seg = 56, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i < n; i++) for (let s = 0; s <= seg; s++) { const th = (s / seg) * Math.PI * 2; pos.push(cx + a[i] * Math.sin(th), ys[i], cz + k * a[i] * Math.cos(th)); }
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < seg; s++) { const p = i * (seg + 1) + s, q = p + seg + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); }
  // the cut top of the neck, a flat ellipse with a softened edge
  const top = pos.length / 3; pos.push(cx, yCap + 1.2, cz);
  for (let s = 0; s <= seg; s++) { const th = (s / seg) * Math.PI * 2, r = a[n - 1] - 1.5; pos.push(cx + r * Math.sin(th), yCap + 1.2, cz + k * r * Math.cos(th)); }
  const last = (n - 1) * (seg + 1);
  for (let s = 0; s < seg; s++) { idx.push(top, top + 1 + s, top + 2 + s); idx.push(last + s, last + s + 1, top + 1 + s, last + s + 1, top + 2 + s, top + 1 + s); }
  const geo = new BufferGeometry(); geo.setAttribute('position', new Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const form = new Mesh(geo, velvet); form.castShadow = true; form.receiveShadow = true; form.name = 'Neck form';
  const plinthGeo = new CylinderGeometry(chest * 1.02, chest * 1.06, 7, 64); plinthGeo.scale(1, 1, k);
  const plinth = new Mesh(plinthGeo, velvet); plinth.position.set(cx, yBase - 3.5, cz); plinth.castShadow = true; plinth.receiveShadow = true;
  const stand = new Group(); stand.add(hold, form, plinth);
  return settle(stand, plinth);
}

/** The watch closed round a velvet pillow, its head on top. */
export function watchPillow(piece: Object3D, velvet: MeshPhysicalMaterial): Group {
  const hold = holder(piece);
  let head: Object3D | undefined; piece.traverse(o => { if (/^watch head$/i.test(o.name.replace(/_/g, ' '))) head = o; });
  const fit = fitLoop(hold, head ? { up: head.getWorldPosition(new Vector3()) } : undefined);
  const basis = new Matrix4().makeBasis(fit.axis, fit.up, new Vector3().crossVectors(fit.axis, fit.up).normalize());
  const turn = new Quaternion().setFromRotationMatrix(basis).invert();
  const spin = new Group(); spin.add(hold); spin.quaternion.copy(turn); spin.position.copy(fit.centre.clone().applyQuaternion(turn).negate());
  const ry = Math.max(8, fit.innerUp - 0.8), rz = Math.max(8, fit.innerSide - 0.8), length = Math.max(fit.width + 84, 110);
  const pillowGeo = new CapsuleGeometry(1, 2.6, 10, 40); pillowGeo.rotateZ(Math.PI / 2); pillowGeo.scale(length / 4.6, ry, rz);
  const pillow = new Mesh(pillowGeo, velvet); pillow.castShadow = true; pillow.receiveShadow = true; pillow.name = 'Watch pillow';
  const stand = new Group(); stand.add(spin, pillow);
  return settle(stand, pillow);   // the pillow rests on the velvet; the bracelet under it presses into the floor
}

/** A bracelet or bangle, or a ring, down a velvet cone: it comes to rest where the cone is as wide as it is inside. */
export function loopCone(piece: Object3D, velvet: MeshPhysicalMaterial, ring = false): Group {
  const hold = holder(piece);
  const fit = fitLoop(hold);
  const turn = new Quaternion().setFromUnitVectors(fit.axis.clone().normalize(), new Vector3(0, 1, 0));
  const up = fit.up.clone().applyQuaternion(turn); up.y = 0;   // the head or clasp side toward the viewer
  if (up.lengthSq() > 1e-6) turn.premultiply(new Quaternion().setFromUnitVectors(up.normalize(), new Vector3(0, 0, 1)));
  const spin = new Group(); spin.add(hold); spin.quaternion.copy(turn); spin.position.copy(fit.centre.clone().applyQuaternion(turn).negate());
  const inner = Math.min(fit.innerUp, fit.innerSide), rb = inner * (ring ? 1.6 : 1.42), rt = inner * 0.5, hc = ring ? 46 : 96;
  const at = (hc * (rb - inner)) / (rb - rt);   // the height where the cone is as wide as the inside of the piece
  const coneGeo = new CylinderGeometry(rt, rb, hc, 64, 1); coneGeo.translate(0, hc / 2 + 6, 0);
  const cone = new Mesh(coneGeo, velvet); cone.castShadow = true; cone.receiveShadow = true; cone.name = ring ? 'Ring cone' : 'Bracelet cone';
  const tipGeo = new CapsuleGeometry(rt, 0.1, 6, 32); tipGeo.scale(1, 0.45, 1); tipGeo.translate(0, hc + 6, 0);
  const tip = new Mesh(tipGeo, velvet); tip.castShadow = true;
  const baseGeo = new CylinderGeometry(rb + 3, rb + 5, 6, 64); baseGeo.translate(0, 3, 0);
  const base = new Mesh(baseGeo, velvet); base.castShadow = true; base.receiveShadow = true;
  spin.position.y += 6 + at + fit.width / 2;
  const stand = new Group(); stand.add(spin, cone, tip, base);
  return settle(stand, base);
}

/** The pair pinned through a small velvet plaque that leans back on its foot, a finger's width apart. */
export function earringPlaque(piece: Object3D, velvet: MeshPhysicalMaterial): Group {
  const hold = holder(piece);
  const sides: Object3D[] = []; piece.traverse(o => { if (/^earring (left|right)$/i.test(o.name.replace(/_/g, ' '))) sides.push(o); });
  for (const s of sides) {   // spread the pair to 36 mm apart, as on a display card
    const wx = s.getWorldPosition(new Vector3()).x;
    if (Math.abs(wx) > 0.2) s.position.x *= 18 / Math.abs(wx);
  }
  hold.updateMatrixWorld(true);
  const box = new Box3().setFromObject(hold), size = box.getSize(new Vector3()), centre = box.getCenter(new Vector3());
  const backs = new Box3(); piece.traverse(o => { if (/earring back/i.test(o.name.replace(/_/g, ' '))) backs.union(new Box3().setFromObject(o)); });
  const front = backs.isEmpty() ? box.max.z - 3 : backs.max.z + 0.6;   // the posts pass into the velvet; the backs are behind it
  const pw = size.x + 40, ph = Math.max(size.y + 52, 64), depth = 14;
  const plaqueGeo = new RoundedBoxGeometry(pw, ph, depth, 4, 5);
  const plaque = new Mesh(plaqueGeo, velvet); plaque.position.set(centre.x, centre.y + 3, front - depth / 2); plaque.castShadow = true; plaque.receiveShadow = true; plaque.name = 'Earring plaque';
  const lean = new Group(); lean.add(hold, plaque);
  const pivot = new Vector3(centre.x, centre.y + 3 - ph / 2, front - depth / 2);
  lean.position.copy(pivot); hold.position.sub(pivot); plaque.position.sub(pivot);
  lean.rotation.x = -0.16;   // leaning back a little, as a display plaque does
  const footGeo = new RoundedBoxGeometry(pw + 8, 8, 46, 3, 3);
  const foot = new Mesh(footGeo, velvet); foot.position.set(pivot.x, pivot.y - 4, pivot.z - 6); foot.castShadow = true; foot.receiveShadow = true;
  const stand = new Group(); stand.add(lean, foot);
  return settle(stand, foot);
}

/** Which stand a kind of piece goes on; anything else is laid on the velvet. */
export function standFor(category: string, piece: Object3D, velvet: MeshPhysicalMaterial): Group | null {
  try {
    if (category === 'necklace') return neckBust(piece, velvet);
    if (category === 'watch') return watchPillow(piece, velvet);
    if (category === 'bracelet') return loopCone(piece, velvet);
    if (category === 'ring') return loopCone(piece, velvet, true);
    if (category === 'earrings') return earringPlaque(piece, velvet);
  } catch { /* an unusual model: laid on the velvet instead */ }
  return null;
}
