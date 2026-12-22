// Accessories that behave like the real thing (owner, 22 Dec 2026: "make the accessories intuitive and alive, not dead
// jewelry"). Each does what it does in the hand: the charm hangs from its ring and swings, the cufflink's toggle turns to
// pass a cuff, the brooch turns over and its pin opens, the tie bar's clip springs, the hair pin's legs give and return.
// At rest every one drifts a little, as a thing held up to the light, so its stones keep catching it.
//
// The models are one welded mesh of metal, so a working part is taken out along its joint: the same vertices, two index
// lists, nothing remodelled. Joints are in the design's own millimetres (measured from the GLBs).
import { BufferGeometry, Euler, Group, Matrix4, Quaternion, Raycaster, Vector2, Vector3, type Mesh, type Object3D, type PerspectiveCamera, type Scene } from 'three';

type P = readonly [Vector3, Vector3, Vector3, Vector3];   // a triangle's corners and its middle
interface Joint { part: (t: P) => boolean; pivot: [number, number, number]; axis: [number, number, number]; /** degrees at full travel */ turn: number; /** stones that move with it: by their centre */ stones?: (c: Vector3) => boolean }
export interface Life {
  /** metal width (x) in mm, to find the model's units whatever the viewer scaled it to */ width: number;
  joints: Joint[];
  /** 'open' stays until tapped again; 'spring' goes and returns; 'swing' hangs and swings */ kind: 'open' | 'spring' | 'swing';
  /** how the piece turns to show its working side while open (degrees: pitch, yaw) */ show?: [number, number];
  does: string; undoes?: string;
}

export const LIVES: Record<string, Life> = {
  S8: { width: 15, kind: 'open', does: 'Turn the toggle', undoes: 'Lock the toggle', joints: [{ part: t => t[3].z < -8.5 || (t[3].z < -5 && Math.abs(t[3].x) > 2), pivot: [0, 0, -9.7], axis: [0, 1, 0], turn: 90 }] },
  A2: { width: 38, kind: 'open', show: [-24, -122], does: 'Open the pin', undoes: 'Close the pin',
    joints: [{ part: t => t.every(v => v.z < -1.5) && Math.max(t[0].x, t[1].x, t[2].x) - Math.min(t[0].x, t[1].x, t[2].x) > 6, pivot: [8.6, 0, -2.2], axis: [0, 1, 0], turn: -38 }] },
  A3: { width: 54.8, kind: 'open', show: [-66, 12], does: 'Open the clip', undoes: 'Let the clip close', joints: [{ part: t => t[3].z < -1.0, pivot: [-26.6, 0, -1.3], axis: [0, 1, 0], turn: 9 }] },
  A4: { width: 26.8, kind: 'spring', does: 'Press the pin', joints: [
    { part: t => t[3].y < -1 && t[3].x < 0, pivot: [-11.5, -1, 0], axis: [0, 0, 1], turn: 8.5 },
    { part: t => t[3].y < -1 && t[3].x >= 0, pivot: [11.5, -1, 0], axis: [0, 0, 1], turn: -8.5 }] },
  // the big ring stays in the fingers; the small link through it, the bail and the disc hang from its lowest point
  A5: { width: 27.7, kind: 'swing', does: 'Give it a swing', joints: [{
    part: t => t[3].y < 24.5 && !(t[3].y > 20 && Math.hypot(t[3].x, t[3].y - 33.5) > 10.3 && t[3].z > -0.3 && t[3].z < 2.8), stones: () => true, pivot: [0, 21.5, 1.25], axis: [0, 0, 1], turn: 0 }] },
};
export const lifeOf = (src: string): string | null => /\/designs\/(S8|A[2-5])\//.exec(src)?.[1] ?? null;

/** One index list as two: the triangles a joint takes, and the rest. */
export function splitIndex(geometry: BufferGeometry, toMm: Matrix4, takes: Joint['part'][]): number[][] {
  const p = geometry.getAttribute('position'), ix = geometry.index, out: number[][] = [[], ...takes.map(() => [] as number[])];
  const v = Array.from({ length: p.count }, (_, i) => new Vector3().fromBufferAttribute(p, i).applyMatrix4(toMm));
  for (let i = 0; i < (ix?.count ?? p.count); i += 3) {
    const [a, b, c] = [0, 1, 2].map(o => (ix ? ix.getX(i + o) : i + o)), mid = v[a].clone().add(v[b]).add(v[c]).divideScalar(3), t: P = [v[a], v[b], v[c], mid];
    const k = takes.findIndex(f => f(t)); out[k + 1].push(a, b, c);
  }
  return out;
}

export interface LiveScene { scene: Scene; camera: PerspectiveCamera; canvas: HTMLCanvasElement; invalidate: () => void }
export interface Living { act: () => void; still: (on: boolean) => void; dispose: () => void }

export function bringToLife(v: LiveScene, code: string, on: { sound: (what: 'move' | 'close' | 'swing') => void; state: (open: boolean) => void }): Living | null {
  const life = LIVES[code]; if (!life) return null;
  let metal: Mesh | null = null, piece: Object3D | null = null;
  v.scene.traverse(o => { if ((o as Mesh).isMesh && /_metal$/i.test(o.name)) metal = o as Mesh; if (/^AMES_piece/.test(o.name)) piece = o.parent; });   // its parent: the glTF's own upright frame, in which the joints were measured (the piece itself lies as it was modelled)
  if (!metal || !piece) return null;
  const m = metal as Mesh, body = piece as Object3D, home = { p: body.position.clone(), q: body.quaternion.clone() };
  v.scene.updateMatrixWorld(true);
  // the design's millimetres, from the metal's own width in the piece's frame
  const local = new Matrix4().copy(body.matrixWorld).invert().multiply(m.matrixWorld), geo = m.geometry;
  const pos = geo.getAttribute('position'), q0 = new Vector3(); let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < pos.count; i++) { q0.fromBufferAttribute(pos, i).applyMatrix4(local); lo = Math.min(lo, q0.x); hi = Math.max(hi, q0.x); }
  const mm = (hi - lo) / life.width; if (!(mm > 0)) return null;
  const lists = splitIndex(geo, new Matrix4().makeScale(1 / mm, 1 / mm, 1 / mm).multiply(local), life.joints.map(j => j.part));
  if (lists.some(l => !l.length)) return null;   // not the model these joints were measured on: leave it whole

  const share = (list: number[]) => { const g = new BufferGeometry(); for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a); g.setIndex(list); g.boundingBox = geo.boundingBox; g.boundingSphere = geo.boundingSphere; return g; };
  const made: BufferGeometry[] = lists.map(share), moved: [Object3D, Object3D][] = [];
  m.geometry = made[0];
  const joints = life.joints.map((j, k) => {
    const g = new Group(); g.name = 'AMES joint'; g.position.set(...j.pivot).multiplyScalar(mm); body.add(g); g.updateMatrixWorld(true);
    const part = m.clone(false) as Mesh; part.geometry = made[k + 1]; part.name = m.name + '_part'; m.parent!.add(part); part.updateMatrixWorld(true); g.attach(part);
    if (j.stones) { const gems: Object3D[] = []; body.traverse(o => { if ((o as Mesh).isMesh && o !== m && !/_metal/i.test(o.name)) gems.push(o); }); for (const s of gems) { moved.push([s, s.parent!]); g.attach(s); } }
    return { g, part, axis: new Vector3(...j.axis), turn: j.turn * Math.PI / 180 };
  });

  // the piece turns about its own middle, not its origin
  const mid = new Vector3((lo + hi) / 2, 0, 0); { let a = Infinity, b = -Infinity; for (let i = 0; i < pos.count; i++) { q0.fromBufferAttribute(pos, i).applyMatrix4(local); a = Math.min(a, q0.y); b = Math.max(b, q0.y); } mid.y = life.kind === 'swing' ? b : (a + b) / 2; }   // the charm is held by its ring
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let open = 0, speed = 0, goal = 0, shown = 0, side = 0, sideV = 0, fore = 0, foreV = 0, tx = 0, ty = 0, px = 0, py = 0;
  let still = false, raf = 0, last = performance.now(), drawn = 0, yawWas = 0, away = false, quiet = 0;
  const e = new Euler(), turn = new Quaternion(), pivot = new Vector3(), scaled = new Vector3();
  const place = (t: number) => {
    const idle = calm ? 0 : 1 - shown * 0.8, r = Math.PI / 180;
    const pitch = (life.show?.[0] ?? 0) * r * shown + (Math.sin(t / 2.9) * 2.2 + py * 7) * r * idle, yaw = (life.show?.[1] ?? 0) * r * shown + (Math.sin(t / 2.1) * 7 + px * 12) * r * idle;
    turn.setFromEuler(e.set(pitch, yaw, 0, 'XYZ'));
    scaled.copy(mid).multiply(body.scale); pivot.copy(scaled).applyQuaternion(home.q);
    body.quaternion.copy(turn).multiply(home.q); body.position.copy(home.p).add(pivot).sub(scaled.applyQuaternion(body.quaternion));
    for (const j of joints) {
      if (life.kind === 'swing') j.g.quaternion.setFromEuler(e.set(fore, 0, side, 'XYZ')); else j.g.quaternion.setFromAxisAngle(j.axis, j.turn * open);
      j.part.material = m.material; j.part.visible = m.visible;   // a new metal is worn by every part
    }
  };
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    if (still || away || document.hidden || !body.parent) { last = now; return; }
    const busy = Math.abs(goal - open) > 0.002 || Math.abs(speed) > 0.01 || Math.abs(sideV) + Math.abs(foreV) > 0.05;
    if (now - drawn < (busy ? 15 : 31)) return; drawn = now;   // at rest, thirty pictures a second is plenty
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    for (let n = 0; n < 4; n++) { const h = dt / 4;
      const k = life.kind === 'spring' ? 420 : 90, c = life.kind === 'spring' ? 9 : 17; speed += ((goal - open) * k - speed * c) * h; open += speed * h;
      sideV += (-62 * Math.sin(side) - 1.5 * sideV) * h; side += sideV * h; foreV += (-62 * Math.sin(fore) - 1.7 * foreV) * h; fore += foreV * h; }
    shown += ((life.kind === 'open' ? goal : 0) - shown) * Math.min(1, dt * 5); px += (tx - px) * Math.min(1, dt * 4); py += (ty - py) * Math.min(1, dt * 4);
    if (life.kind === 'swing') {   // carried by the hand: turning the view, or a breath of air, sets it going
      const yaw = Math.atan2(v.camera.position.x, v.camera.position.z); let d = yaw - yawWas; yawWas = yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); sideV -= Math.max(-0.6, Math.min(0.6, d * 9));
      if (!calm && now > quiet) { quiet = now + 3800 + (now % 1700); sideV += 0.55; foreV += 0.35; }
    }
    place(now / 1000); v.invalidate();
  };
  const act = () => {
    if (still) return;
    if (life.kind === 'swing') { sideV += side >= 0 ? 6.2 : -6.2; foreV += 1.6; on.sound('swing'); }
    else if (life.kind === 'spring') { goal = 1; on.sound('move'); setTimeout(() => { goal = 0; }, 340); }
    else { goal = goal ? 0 : 1; on.state(goal === 1); on.sound(goal ? 'move' : 'close'); }
    if (calm) { open = goal; shown = life.kind === 'open' ? goal : 0; }
  };

  // a tap on the piece does it; a second tap at once is the look-closer double tap, so wait to see
  const ray = new Raycaster(), at = new Vector2(); let dx = 0, dy = 0, wait: ReturnType<typeof setTimeout> | undefined;
  const down = (ev: PointerEvent) => { dx = ev.clientX; dy = ev.clientY; };
  const up = (ev: PointerEvent) => {
    if (!ev.isPrimary || Math.hypot(ev.clientX - dx, ev.clientY - dy) > 8) return;
    if (wait) { clearTimeout(wait); wait = undefined; return; }
    const r = v.canvas.getBoundingClientRect(); at.set(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2); ray.setFromCamera(at, v.camera);
    if (ray.intersectObject(body, true).length) wait = setTimeout(() => { wait = undefined; act(); }, 330);
  };
  const hover = (ev: PointerEvent) => { if (ev.pointerType !== 'mouse') return; const r = v.canvas.getBoundingClientRect(); tx = ((ev.clientX - r.left) / r.width) * 2 - 1; ty = ((ev.clientY - r.top) / r.height) * 2 - 1; };
  const leave = () => { tx = ty = 0; };
  v.canvas.addEventListener('pointerdown', down); v.canvas.addEventListener('pointerup', up); v.canvas.addEventListener('pointermove', hover); v.canvas.addEventListener('pointerleave', leave);
  const seen = new IntersectionObserver(([x]) => { away = !x.isIntersecting; }); seen.observe(v.canvas);
  yawWas = Math.atan2(v.camera.position.x, v.camera.position.z); raf = requestAnimationFrame(tick);
  return {
    act, still: s => { still = s; },
    dispose: () => {
      cancelAnimationFrame(raf); clearTimeout(wait); seen.disconnect();
      v.canvas.removeEventListener('pointerdown', down); v.canvas.removeEventListener('pointerup', up); v.canvas.removeEventListener('pointermove', hover); v.canvas.removeEventListener('pointerleave', leave);
      for (const j of joints) j.g.quaternion.identity();
      body.updateMatrixWorld(true); for (const [s, parent] of moved) parent.attach(s);
      for (const j of joints) j.g.removeFromParent();
      m.geometry = geo; body.position.copy(home.p); body.quaternion.copy(home.q); made.forEach(g => { g.boundingBox = null; });
    },
  };
}
