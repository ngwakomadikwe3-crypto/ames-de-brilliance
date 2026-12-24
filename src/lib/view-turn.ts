// Turning the live piece for the visitor, about its own middle: to show an engraving on its back, or once round for a video.
import { Spherical, Vector3, type PerspectiveCamera, type Scene } from 'three';
export interface View { scene: Scene; camera: PerspectiveCamera; controls: { target: Vector3; update: () => void } | null; invalidate: () => void }
export async function viewOf(host: HTMLElement | null): Promise<View | null> {
  const { _roots } = await import('@react-three/fiber'), canvas = host?.querySelector('canvas'), st = canvas ? _roots.get(canvas)?.store.getState() : undefined;
  return st ? { scene: st.scene, camera: st.camera as PerspectiveCamera, controls: st.controls as unknown as View['controls'], invalidate: () => st.invalidate() } : null;
}
/** Swing the camera to an angle round the piece (radians from where it is now). */
export function swing(v: View, by: number, ms: number): Promise<void> {
  const target = v.controls?.target ?? new Vector3(), s = new Spherical().setFromVector3(v.camera.position.clone().sub(target)), from = s.theta, t0 = performance.now();
  return new Promise(done => { const step = (now: number) => { const t = Math.min(1, Math.max(0, (now - t0) / ms)), e = t * t * (3 - 2 * t); s.theta = from + by * e; v.camera.position.setFromSpherical(s).add(target); v.camera.lookAt(target); v.controls?.update(); v.invalidate(); if (t < 1) requestAnimationFrame(step); else done(); }; if (ms <= 0) step(t0); else requestAnimationFrame(step); });
}
/** Where the camera stands round the piece now: 0 is its front, π its back. */
export const facing = (v: View) => { const p = v.camera.position.clone().sub(v.controls?.target ?? new Vector3()); return Math.atan2(p.x, p.z); };
