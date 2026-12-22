// Zooming that lands on the jewellery (owner, 22 Dec 2026: "the accessories zooming needs to be worked on"). The viewer
// zoomed toward the middle of a piece's outline, which on many accessories is empty: the hair pin came in on its bare
// legs, the charm on its link. Here a zoom over the piece goes where the finger or cursor is, a zoom over empty silk
// goes to the piece's stones, zooming out brings the whole piece back to the middle, and it goes close enough to see one
// small stone. A double tap (or the magnifier) looks close at once, and again steps back.
import { Box3, Raycaster, Sphere, Vector2, Vector3, type Mesh, type Object3D, type PerspectiveCamera, type Scene } from 'three';

interface Orbit { target: Vector3; minDistance: number; maxDistance: number; zoomToCursor?: boolean; update: () => void;
  addEventListener: (t: 'change', f: () => void) => void; removeEventListener: (t: 'change', f: () => void) => void }
export interface LiveView { scene: Scene; camera: PerspectiveCamera; controls: Orbit; canvas: HTMLCanvasElement; invalidate: () => void }
export interface Closer { toggle: () => void; dispose: () => void }

const gemIdOf = (o: Object3D) => o.userData.ames_gemstone_id ?? o.parent?.userData.ames_gemstone_id;

/** What the eye goes to on a piece: its main stones' middle and how much room they need, or the piece itself. */
export function detailOf(stones: { at: Vector3; r: number }[], whole: { at: Vector3; r: number }): { at: Vector3; r: number } {
  if (!stones.length) return { at: whole.at.clone(), r: whole.r * 0.45 };
  const top = Math.max(...stones.map(s => s.r)), main = stones.filter(s => s.r >= top * 0.6);
  const at = main.reduce((a, s) => a.addScaledVector(s.at, s.r ** 2), new Vector3()).divideScalar(main.reduce((a, s) => a + s.r ** 2, 0));
  const r = Math.max(...main.map(s => s.at.distanceTo(at) + s.r));
  if (r <= whole.r * 0.6) return { at, r: Math.max(r, whole.r * 0.1) };
  // stones all along the piece (a tennis bracelet): the one nearest their middle, with its neighbours round it
  const near = main.reduce((a, s) => (s.at.distanceTo(at) < a.at.distanceTo(at) ? s : a));
  return { at: near.at.clone(), r: Math.max(near.r * 3, whole.r * 0.2) };
}

export function lookCloser(v: LiveView, { fit = false, act = false, spin = false, onChange }: { fit?: boolean; /** a button sits beneath the piece */ act?: boolean; /** it turns: leave room for its whole turn */ spin?: boolean; onChange?: (close: boolean) => void } = {}): Closer {
  const { scene, camera, controls, canvas, invalidate } = v;
  const parts = () => { const out: Mesh[] = []; scene.traverseVisible(o => { const m = o as Mesh; if (m.isMesh && !(m.material as { isShadowMaterial?: boolean }).isShadowMaterial && !/shadow|glow|backdrop|floor/i.test(m.name)) out.push(m); });
    // the contact shadow is a flat plane under the piece: not part of it
    return out.filter(m => { m.geometry.computeBoundingBox(); const s = m.geometry.boundingBox!.getSize(new Vector3()); return Math.min(s.x, s.y, s.z) > 1e-6 * Math.max(s.x, s.y, s.z); }); };
  const measure = () => {
    const all = new Box3(), stones: { at: Vector3; r: number }[] = [];
    for (const m of parts()) { const b = new Box3().setFromObject(m); all.union(b); if (gemIdOf(m)) { const s = b.getBoundingSphere(new Sphere()); stones.push({ at: s.center, r: s.radius }); } }
    const s = all.getBoundingSphere(new Sphere());
    return { box: all, whole: { at: s.center, r: Math.max(1e-3, s.radius) }, detail: detailOf(stones, { at: s.center, r: Math.max(1e-3, s.radius) }) };
  };
  const half = () => Math.tan((camera.fov * Math.PI) / 360) * Math.min(1, camera.aspect);
  const first = measure();
  if (first.box.isEmpty()) return { toggle: () => {}, dispose: () => {} };
  const minWas = controls.minDistance, cursorWas = controls.zoomToCursor;
  // close enough that a small stone's own setting fills the view, never through the piece's surface
  controls.minDistance = Math.min(minWas, Math.max(camera.near * 4, (first.whole.r * 0.14) / half()));

  // Opens as large as its stage allows: the engine frames every piece in one square, so a long, low piece (the tie bar)
  // opened small on a wide stage.
  if (fit) {
    const b = first.box.clone(), p = new Vector3(), right = new Vector3(), up = new Vector3(), back = new Vector3(), tall = camera.aspect < 1;
    const ty = Math.tan((camera.fov * Math.PI) / 360), tx = ty * camera.aspect, far = camera.position.distanceTo(controls.target);
    const slide = (x: number, y: number) => { right.multiplyScalar(x).addScaledVector(up, y); controls.target.add(right); camera.position.add(right); };
    if (spin) { const c = b.getCenter(new Vector3()), r = Math.hypot(b.max.x - b.min.x, b.max.z - b.min.z) / 2; b.min.x = c.x - r; b.max.x = c.x + r; b.min.z = c.z - r; b.max.z = c.z + r; }
    const wideTo = act ? 0.8 : 0.86, tallTo = act ? (tall ? 0.6 : 0.66) : 0.84;
    // a deep piece seen at an angle (the cufflink) has corners far nearer the eye than its middle: centre it, then step back or in until every corner is inside
    for (let n = 0; n < 4; n++) {
      camera.updateMatrixWorld(true); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, step = -Infinity;
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
        p.set(x, y, z).applyMatrix4(camera.matrixWorldInverse); const d = Math.max(camera.near, -p.z);
        x0 = Math.min(x0, p.x / d); x1 = Math.max(x1, p.x / d); y0 = Math.min(y0, p.y / d); y1 = Math.max(y1, p.y / d);
        step = Math.max(step, Math.abs(p.x) / (wideTo * tx) - d, Math.abs(p.y) / (tallTo * ty) - d);
      }
      camera.matrixWorld.extractBasis(right, up, back); const D = camera.position.distanceTo(controls.target);
      camera.position.addScaledVector(back, Math.max(0.35 * far, Math.min(2.2 * far, D + step)) - D);
      slide(((x0 + x1) / 2) * D, ((y0 + y1) / 2) * D);
    }
    // set a little high in its stage: the button that works the piece sits beneath it (a phone's stage has room to spare)
    camera.updateMatrixWorld(true); camera.matrixWorld.extractBasis(right, up, back); slide(0, -(!act ? 0 : tall ? 0.03 : 0.11) * 2 * ty * camera.position.distanceTo(controls.target));
    controls.maxDistance = Math.max(controls.maxDistance, camera.position.distanceTo(controls.target) * 1.1); controls.update(); invalidate();   // the engine's own limit is for a square stage
  }
  let home = { target: controls.target.clone(), eye: camera.position.clone() };
  let last = camera.position.distanceTo(controls.target), steering = false, onPiece = false, gestureAt = 0, raf = 0, close = false;
  const say = (c: boolean) => { if (c !== close) { close = c; onChange?.(c); } };
  const ray = new Raycaster(), ndc = new Vector2();
  const hitAt = (x: number, y: number) => { const r = canvas.getBoundingClientRect(); ndc.set(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2); ray.setFromCamera(ndc, camera); return ray.intersectObjects(parts(), false)[0]?.point ?? null; };
  const begin = (x: number, y: number) => { const now = performance.now(); if (now - gestureAt > 300) { onPiece = !!hitAt(x, y); controls.zoomToCursor = onPiece; } gestureAt = now; cancelAnimationFrame(raf); };
  const shift = (to: Vector3, k: number) => { const d = to.clone().sub(controls.target).multiplyScalar(Math.min(1, Math.max(0, k))); controls.target.add(d); camera.position.add(d); };
  const changed = () => {
    if (steering) return;
    const now = camera.position.distanceTo(controls.target), was = last; last = now;
    if (Math.abs(now - was) < was * 1e-4 || performance.now() - gestureAt > 900) return;
    steering = true;
    if (now < was && !onPiece) shift(measure().detail.at, (1 - now / was) * 2.2);                       // in, over empty silk: to the stones
    else if (now > was) { const full = home.eye.distanceTo(home.target); shift(home.target, now >= full * 0.97 ? 1 : (now - was) / Math.max(1e-6, full - was)); }   // out: the whole piece again
    controls.update(); last = camera.position.distanceTo(controls.target); invalidate(); steering = false;
    say(last < home.eye.distanceTo(home.target) * 0.7);
  };
  const glide = (target: Vector3, eye: Vector3) => {
    cancelAnimationFrame(raf); const t0 = performance.now(), a = controls.target.clone(), e = camera.position.clone(), ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 620;
    const tick = (now: number) => { const t = Math.min(1, Math.max(0, now - t0) / ms), s = t * t * (3 - 2 * t); steering = true; controls.target.lerpVectors(a, target, s); camera.position.lerpVectors(e, eye, s); controls.update(); steering = false;
      last = camera.position.distanceTo(controls.target); invalidate(); if (t < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
  };
  const goClose = (at: Vector3, r: number) => {
    const dir = camera.position.clone().sub(controls.target).normalize(), d = Math.max(controls.minDistance, (r * 1.7) / half());
    if (!close) home = { target: controls.target.clone(), eye: camera.position.clone() };
    glide(at, at.clone().addScaledVector(dir, d)); say(true);
  };
  const back = () => { glide(home.target, home.eye); say(false); };
  const toggle = () => { if (close) back(); else { const d = measure().detail; goClose(d.at, d.r); } };

  const wheel = (e: WheelEvent) => begin(e.clientX, e.clientY);
  const touch = (e: TouchEvent) => { if (e.touches.length === 2) { gestureAt = 0; begin((e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2); } };
  const pinching = (e: TouchEvent) => { if (e.touches.length === 2) gestureAt = performance.now(); };
  let tapAt = 0, tapX = 0, tapY = 0, downX = 0, downY = 0;
  const down = (e: PointerEvent) => { downX = e.clientX; downY = e.clientY; cancelAnimationFrame(raf); };
  const up = (e: PointerEvent) => {
    if (!e.isPrimary || Math.hypot(e.clientX - downX, e.clientY - downY) > 8) { tapAt = 0; return; }
    const now = performance.now();
    if (now - tapAt < 320 && Math.hypot(e.clientX - tapX, e.clientY - tapY) < 28) { tapAt = 0; const at = close ? null : hitAt(e.clientX, e.clientY); if (at) goClose(at, measure().whole.r * 0.2); else toggle(); return; }
    tapAt = now; tapX = e.clientX; tapY = e.clientY;
  };
  canvas.addEventListener('wheel', wheel, { capture: true, passive: true }); canvas.addEventListener('touchstart', touch, { passive: true }); canvas.addEventListener('touchmove', pinching, { passive: true });
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointerup', up); controls.addEventListener('change', changed);
  return { toggle, dispose: () => { cancelAnimationFrame(raf); controls.minDistance = minWas; controls.zoomToCursor = cursorWas; controls.removeEventListener('change', changed);
    canvas.removeEventListener('wheel', wheel, { capture: true }); canvas.removeEventListener('touchstart', touch); canvas.removeEventListener('touchmove', pinching); canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointerup', up); } };
}
