// Every necklace shown as a jeweller shows one (the owner, 24 Dec 2026: "work on the graphic and hyper realistic for
// necklaces"). It used to hang in empty air, its front cut off by the frame, and unclasp into a hair-thin straight line.
// Now: worn, it rests link by link on a velvet neck form made to its own length; unclasped, it lies in an open curve on
// a velvet pad, twice as large as the straight line was. Both are lit from the upper left, as the stones are, and carry
// the necklace's own shadow. The engine calls stageNecklace while it builds a piece (scripts/prepare-necklace-stage.mjs).
import { Box3, BufferGeometry, Color, Float32BufferAttribute, DepthTexture, Group, Matrix3, Matrix4, Mesh, OrthographicCamera, Quaternion, ShaderMaterial, UnsignedIntType, Vector3, WebGLRenderTarget, MeshBasicMaterial, DoubleSide,
  type Object3D, type Scene, type Texture, type WebGLRenderer } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { __links as K, frontLink, layChainFlat, linkSize } from './boutique-stands';

/** out: which way, and how far, a link lifts off the velvet on its way from one stand to the other. */
export interface Pose { p: Vector3; q: Quaternion; out: Vector3 }
export interface NecklaceStage {
  /** Each link laid open on the pad, in its own parent's space, by its ames_link number; null: the necklace has no clasp to open. */
  open: Map<number, Pose> | null;
  /** The part to frame, in the piece's own space: worn (the front of the chain), and laid open. */
  frame: Box3; openFrame: Box3 | null;
  /** 0 worn on the neck form, 1 laid open on the pad: fades one stand into the other. */
  show(progress: number): void;
  /** Puts the stands in the picture, once the piece's own materials are dressed. */
  mount(): void;
  /** Draws the necklace's shadow for the pose it is in. */
  shadow(gl: WebGLRenderer, scene: Scene, layer: number): void;
  dispose(): void;
}

/** The velvet of each silk: its own colour, much deeper, so stones and metal stand out against it. [pile, sheen] */
export const STAGE_VELVET: Record<string, [string, string]> = {
  Emerald: ['#0a3326', '#3f9c7e'], Burgundy: ['#3a0e16', '#a84a5a'], Pink: ['#4a1a32', '#c9769a'], Sapphire: ['#0d1c42', '#5a7cc4'], Dark: ['#1b1b1e', '#6a6d75'], White: ['#26272c', '#868b94'],
};
const TILT = (24 * Math.PI) / 180;   // the pad leans back this far, so the front of the necklace is nearest

const uniformsFor = () => ({
  pile: { value: new Color() }, sheen: { value: new Color() }, near: { value: null as Texture | null }, lens: { value: new Matrix4() }, lamp: { value: new Vector3(-0.45, 0.72, 0.62).normalize() },
  spread: { value: 0.004 }, deep: { value: 1 }, fade: { value: 1 }, foot: { value: 0 }, footSoft: { value: 1 }, mm: { value: 1 }, ready: { value: 0 },
});
function velvet(shared: ReturnType<typeof uniformsFor>, own: { fade: number; foot?: number; footSoft?: number; edge?: Vector3 }) {
  const uniforms = { ...shared, fade: { value: own.fade }, foot: { value: own.foot ?? -1e6 }, footSoft: { value: own.footSoft ?? 1 }, pool: { value: new Vector3() }, reach: { value: 1 }, edge: { value: own.edge ?? new Vector3() } };
  return new ShaderMaterial({
    name: 'AMES stage velvet', uniforms, transparent: true, depthWrite: true,
    vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vEye;
void main() { vP = position; vN = normal; vEye = (inverse(modelViewMatrix) * vec4(0., 0., 0., 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec3 vP; varying vec3 vN; varying vec3 vEye;
uniform vec3 pile, sheen, lamp; uniform sampler2D near; uniform mat4 lens; uniform vec3 pool, edge; uniform float reach; uniform float spread, deep, fade, foot, footSoft, mm, ready;
float h(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
/* how much of the lamp reaches a point: sharp where a link touches the cloth, softer the further it stands off */
float open(vec3 p) {
  if (ready < .5) return 1.;
  vec4 c = lens * vec4(p, 1.); vec3 q = c.xyz * .5 + .5; if (q.x < .001 || q.y < .001 || q.x > .999 || q.y > .999) return 1.;
  float turn = h(vec3(gl_FragCoord.xy, 1.)) * 6.2832, gap = 0., found = 0.;
  for (int i = 0; i < 10; i++) { float a = float(i) * 2.39996 + turn, r = sqrt((float(i) + .5) / 10.) * spread * 3.2; float d = texture2D(near, q.xy + vec2(cos(a), sin(a)) * r).r; if (d < q.z - .0006) { gap += q.z - d; found += 1.; } }
  if (found < .5) return 1.;
  float wide = clamp(gap / found * deep * .16, spread * .35, spread * 3.2), shut = 0.;
  for (int i = 0; i < 20; i++) { float a = float(i) * 2.39996 + turn, r = sqrt((float(i) + .5) / 20.) * wide; shut += step(texture2D(near, q.xy + vec2(cos(a), sin(a)) * r).r, q.z - .0006); }
  return 1. - shut / 20.;
}
void main() {
  vec3 n = normalize(vN), v = normalize(vEye - vP); if (dot(n, v) < 0.) n = -n;
  vec3 m = vP / mm;                                             // millimetres: the pile's own scale
  float nap = noise(m * .055) * .6 + noise(m * .16 + 9.) * .4;  // where a hand has brushed it
  float fine = noise(m * 3.1) * .6 + noise(m * 6.7 + 3.) * .4;  // the pile
  vec3 g = vec3(noise(m * 2.3), noise(m * 2.3 + 17.), noise(m * 2.3 + 31.)) - .5; n = normalize(n + g * .22);
  float key = max(0., dot(n, lamp) * .92 + .08), rim = max(0., dot(n, normalize(vec3(.85, .25, -.2))));
  float grazing = pow(1. - max(0., dot(n, v)), 2.6), lit = open(vP);
  // one lamp, a pool of light on the front of the necklace that falls away into the dark, as a window is lit at night
  float away = length((vP - pool) * vec3(1., 1.05, .6)) / reach, spot = .06 + .94 * exp(-away * away * 1.7);
  vec3 light = pile * (.05 + 2.5 * key * spot * mix(.05, 1., lit)) * (.74 + .52 * nap) * (.72 + .56 * fine);
  light += sheen * (grazing * (.05 + .5 * key * spot * mix(.25, 1., lit) + .12 * rim) + .03 * key * spot * lit * nap) * (.75 + .5 * fine);
  float a = fade * smoothstep(foot, foot + footSoft, vP.y);
  if (edge.x > 0.) { vec2 e = vec2(vP.x / edge.x, (vP.y - pool.y) / edge.y); a *= 1. - smoothstep(.62, 1., length(e)); }   // the cloth ends in shadow, never at an edge
  gl_FragColor = vec4(light, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
}

/** The silk behind the shop, as the page has it now. */
function silkNow() {
  if (typeof document === 'undefined') return 'Emerald';
  const s = document.querySelector<HTMLElement>('.ames-app-shell[data-silk]')?.dataset.silk ?? document.documentElement.dataset.silk ?? '';
  return s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : 'Emerald';
}

/** A neck and décolletage to the scale of the chain, in millimetres, y = 0 at the base of the neck: each height an ellipse,
 *  squarer as it widens. The neck flows into the shoulders in one line, and the chest comes forward under the pendant. */
function decolletage(s: number) {
  const ease = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
  return { base: -215 * s, neckBase: 0, top: 92 * s, section(y: number) {
    const d = -y / s, up = Math.max(0, y / s);
    const out = d <= 0 ? 0 : d < 58 ? 0.5 * (d / 58) ** 1.55 + 0.5 * ease(d / 74) : 1;      // the line of the shoulder
    const flare = Math.exp(-((up - 0) / 15)) * 5;                                          // where the neck meets it
    return { rx: (52 + (d > 0 ? 5 : flare) + 108 * Math.min(1, out)) * s, rz: (47 + (d > 0 ? 5 : flare) + 20 * ease(d / 62) + 13 * ease((d - 45) / 110)) * s, zc: (-4 * Math.min(1, up / 60) + 6 * ease(d / 70)) * s, square: 0.75 * ease(d / 80) };
  } };
}
type Form = ReturnType<typeof decolletage>;
/** Where a chain this long lies on it: hooked behind the neck, down both sides, and in front the open U a stylist sets,
 *  the drop found so the whole loop is exactly as long as the chain. From the back, round by one side to the front. */
function wornCurve(b: Form, s: number, length: number, pointed = 0) {
  const side = 5 * s, back = 17 * s, half = (drop: number) => { const pts: { p: Vector3; th: number }[] = [];
    for (let i = 0; i < 60; i++) { const f = i / 60, y = side + (back - side) * Math.cos((f * Math.PI) / 2) ** 1.4, th = Math.PI - (f * Math.PI) / 2; pts.push({ p: K.onBust(b, y, th), th }); }
    const x0 = b.section(side).rx;
    for (let i = 0; i <= 120; i++) { const a = ((1 - i / 120) * Math.PI) / 2, x = x0 * Math.sin(a) * (1 + 0.17 * Math.sin(2 * a) ** 2), y = side - drop * (pointed ? 1 - (1 - i / 120) ** pointed : Math.cos(a) ** 1.08);   // pointed: a pendant's weight draws the curve into a V
      const q = b.section(y), k = 2 * (1 + 0.55 * q.square), z = q.zc + q.rz * Math.max(0, 1 - Math.min(1, Math.abs(x) / q.rx) ** k) ** (1 / k);
      pts.push({ p: new Vector3(x, y, z), th: Math.atan2(Math.sign(x) * (Math.abs(x) / q.rx) ** (k / 2), Math.max(0, (z - q.zc) / q.rz) ** (k / 2)) }); }
    return pts; };
  const long = (pts: { p: Vector3 }[]) => 2 * pts.reduce((sum, q, i) => (i ? sum + q.p.distanceTo(pts[i - 1].p) : 0), 0);
  let lo = 4 * s, hi = 200 * s; for (let i = 0; i < 36; i++) { const mid = (lo + hi) / 2; if (long(half(mid)) < length) lo = mid; else hi = mid; }
  const one = half((lo + hi) / 2), two = one.slice(1, -1).reverse().map(q => ({ p: new Vector3(-q.p.x, q.p.y, q.p.z), th: -q.th }));
  return [...one, ...two].map(q => ({ p: q.p, n: K.bustNormal(b, Math.min(b.top, Math.max(b.base, q.p.y)), q.th) }));
}
/** The form's skin, from the same sections the chain was laid on. */
function skin(b: Form) {
  const seg = 128, rows = 120, pos: number[] = [], idx: number[] = [];
  const at = (f: number, th: number) => K.onBust(b, f, th);
  for (let r = 0; r <= rows; r++) { const y = b.base + ((b.top - b.base) * r) / rows; for (let k = 0; k <= seg; k++) { const p = at(y, (k / seg) * Math.PI * 2); pos.push(p.x, p.y, p.z); } }
  for (let j = 1; j <= 6; j++) { const f = j / 6, sc = b.section(b.top), r = Math.cos((f * Math.PI) / 2) * 0.1 + 0.9 * (1 - Math.max(0, f - 0.5) * 2); for (let k = 0; k <= seg; k++) { const p = at(b.top, (k / seg) * Math.PI * 2); pos.push(p.x * r, b.top + Math.sin((Math.min(1, f * 2) * Math.PI) / 2) * 0.06 * sc.rx * 2, sc.zc + (p.z - sc.zc) * r); } }
  for (let r = 0; r < rows + 6; r++) for (let k = 0; k < seg; k++) { const a = r * (seg + 1) + k, c = a + seg + 1; idx.push(a, a + 1, c, a + 1, c + 1, c); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}

const boxOf = (o: Object3D, into: Matrix4) => { const b = new Box3(); o.updateMatrixWorld(true); o.traverse(c => { const m = c as Mesh; if (!m.isMesh || !m.geometry.getAttribute('position')) return;
  m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox!.clone().applyMatrix4(new Matrix4().multiplyMatrices(into, m.matrixWorld))); }); return b; };

function dyed(silk: string) {
  const shared = uniformsFor(), dye = (name: string) => { const [pile, sheen] = STAGE_VELVET[name] ?? STAGE_VELVET.Emerald; shared.pile.value.set(pile); shared.sheen.value.set(sheen); };
  dye(silk); shared.mm.value = 0.001;
  const watch = typeof MutationObserver === 'function' ? new MutationObserver(() => dye(silkNow())) : null;   // the customer changes the silk: the velvet follows
  watch?.observe(document.documentElement, { attributes: true, attributeFilter: ['data-silk'], subtree: true });
  return { shared, watch };
}
interface Parts { root: Object3D; shared: ReturnType<typeof uniformsFor>; busts: ShaderMaterial; pads: ShaderMaterial | null; pad: Mesh | null; worn: Mesh[]; open: Map<number, Pose> | null; frame: Box3; openFrame: Box3 | null; all: Mesh[]; watch: MutationObserver | null }
/** The finished stage: its shadow, and the change from one stand to the other. */
function present({ root, shared, busts, pads, pad, worn, open, frame, openFrame, all, watch }: Parts): NecklaceStage {
  // the shadow: the necklace seen from the lamp, kept until it moves
  const map = new WebGLRenderTarget(1536, 1536), depth = new DepthTexture(1536, 1536); depth.type = UnsignedIntType; map.depthTexture = depth;
  const ink = new MeshBasicMaterial({ colorWrite: false, side: DoubleSide }), sun = new OrthographicCamera(-1, 1, 1, -1, 0, 1), keep = new Color();
  let at = 0;
  return {
    open, frame, openFrame,
    mount() { for (const m of all) root.add(m); },
    show(p) { at = p; const off = 1 - Math.min(1, Math.max(0, p / 0.42)), on = Math.min(1, Math.max(0, (p - 0.4) / 0.4));
      busts.uniforms.fade.value = off * off * (3 - 2 * off); for (const m of worn) m.visible = off > 0.001;
      if (pads) pads.uniforms.fade.value = on * on * (3 - 2 * on); if (pad) pad.visible = on > 0.001; },
    shadow(gl, scene, layer) {
      const box = at > 0.5 && openFrame ? openFrame : frame, c = box.getCenter(new Vector3()), r = box.getSize(new Vector3()).length() * 0.56;
      root.updateWorldMatrix(true, false);
      const s = root.getWorldScale(new Vector3()).x, lamp = shared.lamp.value;
      sun.left = sun.bottom = -r * s; sun.right = sun.top = r * s; sun.near = 0; sun.far = 4 * r * s; sun.updateProjectionMatrix();
      sun.position.copy(c).addScaledVector(lamp, 2 * r).applyMatrix4(root.matrixWorld); sun.up.set(0, 1, 0); sun.lookAt(c.clone().applyMatrix4(root.matrixWorld)); sun.updateMatrixWorld(true);
      const target = gl.getRenderTarget(), alpha = gl.getClearAlpha(), material = scene.overrideMaterial, background = scene.background; gl.getClearColor(keep);
      shared.near.value = null; shared.ready.value = 0; sun.layers.set(layer); scene.overrideMaterial = ink; scene.background = null;
      gl.setRenderTarget(map); gl.clear(); gl.render(scene, sun);
      scene.overrideMaterial = material; scene.background = background; gl.setRenderTarget(target); gl.setClearColor(keep, alpha);
      shared.lens.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse).multiply(root.matrixWorld);
      shared.near.value = depth; shared.spread.value = 0.0022 / (2 * r); shared.deep.value = 2; shared.ready.value = 1;
    },
    dispose() { watch?.disconnect(); map.dispose(); depth.dispose(); ink.dispose(); busts.dispose(); pads?.dispose(); all.forEach(m => m.geometry.dispose()); },
  };
}

/** The pendant or station at the front hangs level, square to the neck's middle, whichever way the chain rises beside it. */
function level(L: { links: Object3D[] }, spans: number[]) {
  const hero = L.links[frontLink(spans, L.links.length / 2)], q = hero.getWorldQuaternion(new Quaternion()), x = new Vector3(1, 0, 0).applyQuaternion(q);
  if (Math.abs(x.x) < 0.8) return;   // not at the front
  const y = new Vector3(0, 1, 0).applyQuaternion(q); x.set(Math.sign(x.x), 0, 0); y.x = 0; y.normalize();
  const turned = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, new Vector3().crossVectors(x, y)));
  hero.quaternion.copy(hero.parent!.getWorldQuaternion(new Quaternion()).invert().multiply(turned));
}
/** Where the curve turns at a pendant or a wide station, the chain is brought in so its last link still runs through the
 *  station's own ring, as it would hang: the links beside it move a little, less and less along the chain. */
function hookUp(L: { links: Object3D[]; gaps: number[] }, spans: number[]) {
  const n = L.links.length, h = frontLink(spans, n / 2), hero = L.links[h], at = hero.getWorldPosition(new Vector3());
  const x = new Vector3(1, 0, 0).applyQuaternion(hero.getWorldQuaternion(new Quaternion()));
  for (const way of [1, -1]) {
    const i = (h + way + n) % n, link = L.links[i], p = link.getWorldPosition(new Vector3()), gap = L.gaps[way > 0 ? h : i];
    const q = link.getWorldQuaternion(new Quaternion()), own = new Vector3(1, 0, 0).applyQuaternion(q), side = Math.sign(p.clone().sub(at).dot(x)) || 1, toward = own.multiplyScalar(own.dot(x) * side > 0 ? -1 : 1);
    const half = boxOf(link, new Matrix4().compose(p, q, new Vector3(1, 1, 1)).invert()).max.x;
    const move = at.clone().addScaledVector(x, side * (gap - half)).sub(p.clone().addScaledVector(toward, half));
    for (let k = 0; k < 14; k++) { const o = L.links[(h + way * (k + 1) + n * 2) % n], w = 1 - k / 14, s = w * w * (3 - 2 * w); o.position.copy(o.parent!.worldToLocal(o.getWorldPosition(new Vector3()).addScaledVector(move, s))); }
  }
}

/** Stage a necklace: drape it on its neck form (moving its links), and add the form and the pad to it. null: not a necklace. */
export function stageNecklace(root: Object3D, silk = silkNow()): NecklaceStage | null {
  const links: Object3D[] = []; let kind = '', count = -1;
  root.traverse(o => { const b = o.userData.ames_bracelet; if (b && typeof b.links === 'number') { kind = String(b.kind ?? ''); count = b.links; } if (typeof o.userData.ames_link === 'number') links.push(o); });
  if (!links.length) return stagePendant(root, silk);
  if (kind !== 'necklace' || links.length !== count) return null;
  const parent = root.parent, home = { p: root.position.clone(), q: root.quaternion.clone(), s: root.scale.clone() };
  const before = links.map(l => ({ p: l.position.clone(), q: l.quaternion.clone() }));
  const restore = () => { root.removeFromParent(); parent?.add(root); root.position.copy(home.p); root.quaternion.copy(home.q); root.scale.copy(home.s); };
  try {
    const { shared, watch } = dyed(silk);
    // 1. laid open: measured first, then put back
    const big = new Group(); big.scale.setScalar(1000); big.add(root); big.updateMatrixWorld(true);
    let open: Map<number, Pose> | null = null, openFrame: Box3 | null = null, pad: Mesh | null = null; const pads = velvet(shared, { fade: 0 });
    const inward = () => root.matrixWorld.clone().invert();
    if (layChainFlat(root)) {
      const lean = new Group(); lean.rotation.x = Math.PI / 2 - TILT; big.removeFromParent(); lean.add(big); lean.updateMatrixWorld(true);
      const flat = new Map(links.map(l => [l.userData.ames_link as number, { p: l.position.clone(), q: l.quaternion.clone(), out: new Vector3() }]));
      // the pad lies at y = 0 of the flat lay; the whole flat lay is then leaned toward the viewer inside the piece's own space
      const lie = boxOf(root, new Matrix4().copy(big.matrixWorld).invert()), mid = lie.getCenter(new Vector3()).multiplyScalar(1000), size = lie.getSize(new Vector3()).multiplyScalar(1000);
      // piece space (metres): flat = root's frame; stand it up by turning every link about the root's origin
      const turn = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2 - TILT);
      for (const l of links) { const pose = flat.get(l.userData.ames_link)!, host = l.parent!, w = host.matrixWorld, inv = w.clone().invert(), rw = root.matrixWorld, rinv = inward();
        const at = pose.p.clone().applyMatrix4(w).applyMatrix4(rinv).sub(mid.clone().multiplyScalar(0.001).setY(0)).applyQuaternion(turn).applyMatrix4(rw).applyMatrix4(inv);
        const hostInRoot = root.getWorldQuaternion(new Quaternion()).invert().multiply(host.getWorldQuaternion(new Quaternion()));
        pose.q = hostInRoot.clone().invert().multiply(turn).multiply(hostInRoot).multiply(pose.q); pose.p = at;
        pose.out = new Vector3(0, 0.012, 0.045).applyQuaternion(root.getWorldQuaternion(new Quaternion())).multiplyScalar(1000).applyMatrix3(new Matrix3().setFromMatrix4(inv)); }
      open = flat; links.forEach(l => { const f = flat.get(l.userData.ames_link)!; l.position.copy(f.p); l.quaternion.copy(f.q); }); root.updateMatrixWorld(true);
      openFrame = boxOf(root, inward());
      const slab = new RoundedBoxGeometry(size.x * 1.9, 12, size.z * 2.1, 6, 6); slab.translate(0, -6, 0); slab.scale(0.001, 0.001, 0.001); slab.applyQuaternion(turn);
      pad = new Mesh(slab, pads); pad.name = 'Velvet pad';
      pads.uniforms.pool.value.set(0, openFrame.min.y * 0.35 + openFrame.max.y * 0.15, 0); pads.uniforms.reach.value = size.x * 0.00062; pads.uniforms.edge.value.set(size.x * 0.00092, size.z * 0.00102 * Math.cos(TILT), 0);
      links.forEach((l, i) => { l.position.copy(before[i].p); l.quaternion.copy(before[i].q); });
      big.removeFromParent();
    }
    big.updateMatrixWorld(true);
    // 2. worn: the links laid on the neck form, which is then brought into the piece's own space
    const L = K.linksOf(big); if (!L) throw Error('links');
    const lift = [...L.lift].sort((a, c) => a - c)[L.lift.length >> 1], chain = L.chain - 2 * Math.PI * lift, size = Math.min(1.35, Math.max(0.72, chain / 440)), form = decolletage(size);
    const spans = L.links.map(linkSize), middling = [...spans].sort((a, c) => a - c)[spans.length >> 1];
    const hangs = L.chain / L.links.length < 4.2 && Math.max(...spans) > middling * 2.2 ? 1.5 : 0;   // a fine chain with one pendant
    K.layOnLoop(L, wornCurve(form, size, chain, hangs), 0, new Vector3(0, 1, 0)); big.updateMatrixWorld(true); level(L, spans); big.updateMatrixWorld(true); K.clearOfBust(form, L); big.updateMatrixWorld(true); hookUp(L, spans); big.updateMatrixWorld(true);
    const into = inward(), busts = velvet(shared, { fade: 1 }), body = skin(form).applyMatrix4(into); body.computeVertexNormals(); body.computeBoundingBox();
    const bust = new Mesh(body, busts); bust.name = 'Velvet neck form'; const worn = [bust], floor = body.boundingBox!.min.y;
    const jewels = boxOf(root, into);
    // what to frame: the front of the necklace, from its lowest stone up to where the chain goes round the neck
    const frame = jewels.clone(), across = frame.max.x - frame.min.x; frame.expandByVector(new Vector3(across * 0.09, across * 0.05, 0)); frame.min.y -= (frame.max.y - frame.min.y) * 0.07;
    openFrame?.expandByVector(new Vector3((openFrame.max.x - openFrame.min.x) * 0.045, 0, 0));
    busts.uniforms.pool.value.set((jewels.min.x + jewels.max.x) / 2, jewels.min.y * 0.72 + jewels.max.y * 0.28, jewels.max.z); busts.uniforms.reach.value = across * 0.74;
    restore(); root.updateMatrixWorld(true);
    busts.uniforms.foot.value = floor; busts.uniforms.footSoft.value = Math.max(0.012, (jewels.min.y - floor) * 0.9);
    const all = [...worn, ...(pad ? [pad] : [])];
    for (const m of all) { m.userData.amesStand = true; m.renderOrder = -5; m.raycast = () => {}; }
    if (pad) pad.visible = false;

    return present({ root, shared, busts, pads, pad, worn, open, frame, openFrame, all, watch });
  } catch (e) {
    console.warn('AMES: necklace shown without its stand', e);
    links.forEach((l, i) => { l.position.copy(before[i].p); l.quaternion.copy(before[i].q); }); restore(); return null;
  }
}

/** The pendants made on a plain chain (kids and seniors): their model is the pendant alone, so its chain is made here.
 *  [chain length in mm, link length, link width, wire] as the design describes it. */
const PENDANTS: Record<string, [number, number, number, number]> = {
  K3: [400, 2.7, 1.7, 0.36], K7: [400, 2.7, 1.7, 0.36], K11: [400, 2.7, 1.7, 0.36], K14: [400, 2.7, 1.7, 0.36],
  S7: [550, 4.2, 2.6, 0.62], S9: [450, 3.0, 1.9, 0.42], S11: [500, 3.2, 2.0, 0.45], S14: [550, 4.2, 2.6, 0.62],
};
/** A cable chain along a line: oval links, each turned a right angle to the last, resting on their edges. */
function cable(path: { p: Vector3; n: Vector3 }[], [, long, wide, wire]: [number, number, number, number]) {
  const cum = [0]; for (let i = 1; i <= path.length; i++) cum.push(cum[i - 1] + path[i - 1].p.distanceTo(path[i % path.length].p));
  const total = cum[path.length], links = Math.round(total / (long - 2 * wire) / 2) * 2, pitch = total / links, pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const around = 24, tube = 8, half = (long - wide) / 2, R = (wide - wire) / 2; let k = 0;
  for (let l = 0; l < links; l++) {
    const w = l * pitch; while (k < path.length - 1 && cum[k + 1] < w) k++;
    const a = path[k], c = path[(k + 1) % path.length], f = (w - cum[k]) / Math.max(1e-6, cum[k + 1] - cum[k]), at = a.p.clone().lerp(c.p, f), t = c.p.clone().sub(a.p).normalize();
    const n0 = a.n.clone().lerp(c.n, f), n = n0.addScaledVector(t, -n0.dot(t)).normalize(), turned = new Quaternion().setFromAxisAngle(t, (l % 2 ? 1 : -1) * Math.PI / 4), side = new Vector3().crossVectors(t, n).applyQuaternion(turned), up = n.clone().applyQuaternion(turned);
    at.addScaledVector(n, wide * 0.36); const base = pos.length / 3;
    for (let i = 0; i < around; i++) { const th = (i / around) * Math.PI * 2, cx = Math.cos(th), sy = Math.sin(th), x = cx * R + Math.sign(cx) * (Math.abs(cx) < 1e-6 ? 0 : half), y = sy * R;
      for (let j = 0; j < tube; j++) { const ph = (j / tube) * Math.PI * 2, o = Math.cos(ph), z = Math.sin(ph);
        const nn = t.clone().multiplyScalar(cx * o).addScaledVector(side, sy * o).addScaledVector(up, z), p = at.clone().addScaledVector(t, x).addScaledVector(side, y).addScaledVector(nn, wire / 2);
        pos.push(p.x, p.y, p.z); nor.push(nn.x, nn.y, nn.z); idx.push(base + i * tube + j, base + i * tube + ((j + 1) % tube), base + ((i + 1) % around) * tube + j, base + ((i + 1) % around) * tube + j, base + i * tube + ((j + 1) % tube), base + ((i + 1) % around) * tube + ((j + 1) % tube)); } }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
function stagePendant(root: Object3D, silk: string): NecklaceStage | null {
  let code = ''; const metals: Mesh[] = [], old: Mesh[] = [];
  root.traverse(o => { const d = o.userData.ames_design; if (d) code ||= /[KS]\d+/.exec(JSON.stringify(d))?.[0] ?? ''; const m = o as Mesh; if (m.isMesh && / chain$/i.test(m.name.replace(/_/g, ' '))) old.push(m); else if (m.isMesh && / metal$/i.test(m.name.replace(/_/g, ' '))) metals.push(m); });
  const made = PENDANTS[code]; if (!made || !metals.length) return null;
  try {
    old.forEach(m => m.removeFromParent()); root.updateMatrixWorld(true);
    const { shared, watch } = dyed(silk), inv = root.matrixWorld.clone().invert(), box = boxOf(root, inv), mm = 0.001;
    // the bail: the top of the pendant, whose loop the chain runs through
    const top: Vector3[] = [], v = new Vector3(), pos = metals[0].geometry.getAttribute('position'), m4 = new Matrix4().multiplyMatrices(inv, metals[0].matrixWorld);
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m4); if (v.y > box.max.y - 1.2 * mm) top.push(v.clone()); }
    const bail = top.reduce((a, p) => a.add(p), new Vector3()).divideScalar(top.length); bail.y = box.max.y - (1.0 + made[2] / 2) * mm;
    const size = Math.min(1.35, Math.max(0.72, made[0] / 440)), form = decolletage(size), curve = wornCurve(form, size, made[0], 1.3), low = curve.reduce((a, q) => (q.p.y < a.p.y ? q : a));
    // the chest under the pendant's middle, brought up behind the pendant, square to it
    const middle = (box.min.y + box.max.y) / 2, y = low.p.y - (bail.y - middle) / mm, at = K.onBust(form, y, 0), n = K.bustNormal(form, y, 0), up = new Vector3(0, 1, 0).addScaledVector(n, -n.y).normalize();
    const turn = new Matrix4().makeBasis(new Vector3().crossVectors(up, n), up, n).transpose();
    const place = new Matrix4().makeTranslation(bail.x, middle, box.min.z - 0.15 * mm).multiply(new Matrix4().makeScale(mm, mm, mm)).multiply(turn).multiply(new Matrix4().makeTranslation(-at.x, -at.y, -at.z));
    // near the pendant the chain leaves the skin and rises to the bail
    const shift = bail.clone().applyMatrix4(place.clone().invert()).addScaledVector(low.n, -made[2] * 0.36).sub(low.p), reach = 34 * size;
    const path = curve.map(q => { const w = Math.max(0, 1 - q.p.distanceTo(low.p) / reach); return { p: q.p.clone().addScaledVector(shift, w * w * (3 - 2 * w)), n: q.n }; });
    const wire = new Mesh(cable(path, made).applyMatrix4(place), metals[0].material); wire.name = 'Fine chain'; root.add(wire);
    const body = skin(form).applyMatrix4(place); body.computeVertexNormals();
    const busts = velvet(shared, { fade: 1 }), bust = new Mesh(body, busts); bust.name = 'Velvet neck form'; bust.userData.amesStand = true; bust.renderOrder = -5; bust.raycast = () => {};
    const tall = (box.max.y - box.min.y), room = Math.max(tall * 1.75, (box.max.x - box.min.x) * 1.7, 0.03), c = new Vector3(bail.x, middle + tall * 0.12, (box.min.z + box.max.z) / 2);
    const frame = new Box3().setFromCenterAndSize(c, new Vector3(room, room, box.max.z - box.min.z));
    busts.uniforms.pool.value.set(bail.x, middle, box.max.z); busts.uniforms.reach.value = room * 0.85;
    return present({ root, shared, busts, pads: null, pad: null, worn: [bust], open: null, frame, openFrame: null, all: [bust], watch });
  } catch (e) { console.warn('AMES: pendant shown without its stand', e); return null; }
}
