// The customer's own initials cut into the live 3D piece, where the house would engrave them (24 Dec 2026). The letters
// follow the metal's own surface (a decal laid on its triangles), dark in the cut with light on the lower edge.
import { CanvasTexture, Euler, Matrix4, Mesh, MeshBasicMaterial, Quaternion, Raycaster, SRGBColorSpace, Vector3, type Object3D, type Scene } from 'three';
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js';
import { ENGRAVING_FONT, type Engraving } from './engraving';
import { toneOf } from './accessory-story';

/** In the piece's own upright frame, in millimetres: the metal's width (x) finds its scale; the letters' middle, height, and side. */
interface Place { width: number; x: number; y: number; high: number; long: number; back?: boolean }
export const ENGRAVE_PLACES: Record<string, Place> = {
  A5: { width: 27.7, x: 0, y: 0, high: 8.4, long: 21, back: true }, A3: { width: 54.8, x: 18.6, y: 0, high: 3.7, long: 11.5 }, S17: { width: 16.4, x: 0, y: 1.1, high: 6.2, long: 11 }, A6: { width: 16.8, x: 0, y: 1.4, high: 5.6, long: 11.5 },
};
const INK = { gold: ['#4a2d06', '#fff0c0'], 'rose-gold': ['#4b2012', '#ffe6dc'], 'white-gold': ['#2a2e35', '#ffffff'] } as const;

export function letterPicture(text: string, style: Engraving['style'], metal: string, ratio: number): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 / ratio); const g = c.getContext('2d')!, [ink, light] = INK[toneOf(metal)];
  let px = c.height * 0.86; const font = () => { g.font = `600 ${px}px ${ENGRAVING_FONT[style].replace(/var\([^)]*\),?\s*/, '')}`; }; font();
  const w = g.measureText(text).width; if (w > c.width * 0.94) { px *= (c.width * 0.94) / w; font(); }
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const m = g.measureText(text), y = c.height / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2, d = px * 0.028;
  g.globalAlpha = 0.6; g.fillStyle = light; g.fillText(text, c.width / 2, y + d);           // the lower lip of the cut catches the light
  g.globalAlpha = 0.9; g.fillStyle = ink; g.fillText(text, c.width / 2, y); return c;
}

/** Cut the words into the piece. Returns how to take them off again, or null where this model has no place for them. */
export function engraveOn(scene: Scene, code: string, words: string, style: Engraving['style'], metal: string): (() => void) | null {
  const place = ENGRAVE_PLACES[code]; if (!place || !words.trim()) return null;
  let body: Object3D | null = null; const metals: Mesh[] = []; scene.traverse(o => { if (/^AMES_piece/.test(o.name)) body = o.parent; if ((o as Mesh).isMesh && /_metal(_part)?$/i.test(o.name) && o.visible) metals.push(o as Mesh); });
  if (!body || !metals.length) return null;
  scene.updateMatrixWorld(true); const b = body as Object3D, back = place.back ? -1 : 1, v = new Vector3(); let lo = Infinity, hi = -Infinity;
  const own = new Matrix4().copy(b.matrixWorld).invert().multiply(metals[0].matrixWorld), pos = metals[0].geometry.getAttribute('position');
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(own); lo = Math.min(lo, v.x); hi = Math.max(hi, v.x); }
  const mm = (hi - lo) / place.width, from = new Vector3(place.x, place.y, back * 80).multiplyScalar(mm).applyMatrix4(b.matrixWorld), toward = new Vector3(0, 0, -back).transformDirection(b.matrixWorld);
  const hit = new Raycaster(from, toward).intersectObjects(metals, false)[0]; if (!hit) return null;
  const scale = new Vector3().setFromMatrixScale(b.matrixWorld).x * mm, turn = b.getWorldQuaternion(new Quaternion()).multiply(new Quaternion().setFromEuler(new Euler(0, back < 0 ? Math.PI : 0, 0)));
  const text = words.trim(), geometry = new DecalGeometry(hit.object as Mesh, hit.point, new Euler().setFromQuaternion(turn), new Vector3(place.long, place.high, 2.4).multiplyScalar(scale));
  if (!geometry.getAttribute('position')?.count) { geometry.dispose(); return null; }
  const map = new CanvasTexture(letterPicture(text, style, metal, place.long / place.high)); map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
  const ink = new MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const cut = new Mesh(geometry, ink); cut.name = 'AMES engraving'; cut.renderOrder = 3; cut.raycast = () => {}; scene.add(cut); hit.object.attach(cut);
  return () => { cut.removeFromParent(); geometry.dispose(); map.dispose(); ink.dispose(); };
}
