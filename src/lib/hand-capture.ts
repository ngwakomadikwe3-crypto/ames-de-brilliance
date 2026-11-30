// Guided capture of the customer's hand from the live camera: what each frame shows (back, side or palm of the
// hand), what is still missing (with one specific instruction), and the measurements taken from many clear frames.
//
// Mirroring is applied exactly once. The frames analysed are the camera's own, never flipped (the selfie preview is
// mirrored only on screen, with CSS). MediaPipe labels hands as if the picture were mirrored, so on a raw frame its
// label is the other hand: `trueSide` flips it once, here, and nowhere else.
// Pure functions over landmarks and pixels: tested by scripts/test-hand-capture.mjs.
import { measureHand, edgeWidth, middleLength, type HandMorph, type Pixels, type Pt } from './hand-morph';

/** The middle finger's length in pixels on a frame (knuckle to tip). */
export const middlePx = (img: Pixels, image: Pt[]) => middleLength(image.map(p => ({ x: p.x * img.width, y: p.y * img.height })), (a, b) => Math.hypot(a.x - b.x, a.y - b.y));

export type View = 'back' | 'side' | 'palm';
export type Phase = 'back' | 'turn' | 'done';

/** The hand MediaPipe saw, from its label on the raw (unmirrored) camera frame. Checked with recorded input: a right
 *  hand on a raw frame is labelled "Right", seen from the back and from the palm alike (so the label, unlike the
 *  2D layout of the knuckles, tells a right hand's back from a left hand's palm). */
export function handLabel(label: string | undefined): 'right' | 'left' | null {
  return label === 'Right' ? 'right' : label === 'Left' ? 'left' : null;
}

/** How squarely the back of the hand faces the camera: +1 back, 0 edge-on (side view), -1 palm. Uses the 2D turn
 *  from the index knuckle to the little knuckle about the wrist; on the back of a right hand (fingers up) the index
 *  is on the left. */
export function facing(image: Pt[], side: 'right' | 'left', aspect = 1) {
  const a = { x: (image[5].x - image[0].x) * aspect, y: image[5].y - image[0].y }, b = { x: (image[17].x - image[0].x) * aspect, y: image[17].y - image[0].y };
  const cross = a.x * b.y - a.y * b.x, la = Math.hypot(a.x, a.y), lb = Math.hypot(b.x, b.y);
  if (la < 1e-6 || lb < 1e-6) return 0;
  // for a right hand's back (index left of the little finger, fingers up; image y down) the cross is positive
  const f = cross / (la * lb) * 2.2;
  return Math.max(-1, Math.min(1, side === 'right' ? f : -f));
}

export function viewOf(f: number): View | null {
  if (f > 0.5) return 'back';
  if (f < -0.5) return 'palm';
  if (Math.abs(f) < 0.28) return 'side';
  return null;                                                    // turning between views
}

export type FrameCheck = { ok: boolean; message: string };

/** One specific instruction for this frame, or ok. image: normalised landmarks; aspect: width / height. */
export function checkFrame(image: Pt[] | undefined, want: View, side: 'right' | 'left' | null, aspect: number, motion: number, light?: { brightness: number; sharpness: number }): FrameCheck {
  if (!image || image.length !== 21) return { ok: false, message: want === 'palm' ? 'Keep turning until your palm faces the camera.' : 'Hold up your hand, the back of it facing the camera.' };
  const xs = image.map(p => p.x), ys = image.map(p => p.y);
  // the wrist and a short piece of forearm below it must be in the picture
  const fore = { x: image[0].x + (image[0].x - image[9].x) * 0.45, y: image[0].y + (image[0].y - image[9].y) * 0.45 };
  if (fore.y > 0.99 || fore.y < 0.01 || fore.x < 0.01 || fore.x > 0.99) return { ok: false, message: 'Move back slightly so your wrist is visible.' };
  if (Math.min(...xs) < 0.03 || Math.max(...xs) > 0.97 || Math.min(...ys) < 0.03) return { ok: false, message: 'Move back a little so your whole hand fits in the frame.' };
  const span = Math.hypot((image[0].x - image[9].x) * aspect, image[0].y - image[9].y);
  if (span < 0.17) return { ok: false, message: 'Move a little closer to the camera.' };
  if (light && light.brightness < 0.2) return { ok: false, message: 'Find a little more light.' };
  if (light && light.brightness > 0.88) return { ok: false, message: 'Too bright: turn away from direct light.' };
  if (motion > 0.035) return { ok: false, message: 'Hold still for a moment.' };
  if (light && light.sharpness < 30) return { ok: false, message: 'Hold still: the picture is blurred.' };
  if (want === 'back') {
    const dir = (b: number) => Math.atan2(image[b + 3].y - image[b].y, (image[b + 3].x - image[b].x) * aspect);
    const angles = [5, 9, 13, 17].map(dir);
    const gaps = angles.slice(1).map((a, i) => Math.abs(Math.atan2(Math.sin(a - angles[i]), Math.cos(a - angles[i]))) * 180 / Math.PI);
    if (Math.min(...gaps) < 5) return { ok: false, message: 'Spread your fingers comfortably.' };
    const bent = [5, 9, 13, 17].some(b => {
      const len = [0, 1, 2].reduce((t, k) => t + Math.hypot((image[b + k + 1].x - image[b + k].x) * aspect, image[b + k + 1].y - image[b + k].y), 0);
      return Math.hypot((image[b + 3].x - image[b].x) * aspect, image[b + 3].y - image[b].y) / len < 0.84;
    });
    if (bent) return { ok: false, message: 'Straighten your fingers.' };
  }
  if (side) {
    const v = viewOf(facing(image, side, aspect));
    if (want === 'back' && v !== 'back') return { ok: false, message: 'Turn the back of your hand to face the camera.' };
    if (want === 'side' && v !== 'side') return { ok: false, message: v === 'back' ? 'Slowly turn your hand to the side…' : 'Turn back a little: hold your hand edge-on to the camera.' };
    if (want === 'palm' && v !== 'palm') return { ok: false, message: 'Keep turning until your palm faces the camera.' };
  }
  return { ok: true, message: '' };
}

/** Width of the forearm where a bracelet sits, in pixels of a frame 1000 px tall (so frames of any size compare).
 *  On a back view this is the wrist's width; on a side view, as the hand turns in place, its depth. The tracker puts
 *  its wrist landmark at the heel of the hand, where the hand is still wider than the wrist (measuring there read wrists
 *  a quarter too wide), and the forearm widens again further down: the wrist is the narrowest cross-section between
 *  them, so take the narrowest of several (the second narrowest, so one stray edge cannot win). */
export function wristAcross(img: Pixels, image: Pt[]) {
  const px = image.map(p => ({ x: p.x * img.width, y: p.y * img.height }));
  const L = Math.hypot(px[9].x - px[0].x, px[9].y - px[0].y);
  if (L < 30) return null;
  const along = { x: px[9].x - px[0].x, y: px[9].y - px[0].y };
  const ws: number[] = [];
  for (const f of [0.1, 0.16, 0.22, 0.28, 0.34, 0.4]) {
    const at = { x: px[0].x - along.x * f, y: px[0].y - along.y * f };
    const w = edgeWidth(img, at, along, L * 0.9, 2);
    if (w > 4) ws.push(w);
  }
  if (ws.length < 3) return null;
  ws.sort((a, b) => a - b);
  return ws[1] * 1000 / img.height;
}

/** Depth of the wrist on a side view, over the wrist-to-middle-knuckle length on the same frame (so the camera
 *  distance cancels): measured across the forearm just below the wrist crease. */
export function wristDepthRatio(img: Pixels, image: Pt[]) {
  const px = image.map(p => ({ x: p.x * img.width, y: p.y * img.height }));
  const L = Math.hypot(px[9].x - px[0].x, px[9].y - px[0].y);
  if (L < 30) return null;
  const at = { x: px[0].x + (px[0].x - px[9].x) * 0.08, y: px[0].y + (px[0].y - px[9].y) * 0.08 };
  const w = edgeWidth(img, at, { x: px[9].x - px[0].x, y: px[9].y - px[0].y }, L * 0.8);
  const r = w / L;
  return r > 0.2 && r < 0.75 ? r : null;
}

/** The wrist width over the same length on a back view (to turn the side view's depth into depth / width). */
export function wristWidthRatio(img: Pixels, image: Pt[]) {
  const px = image.map(p => ({ x: p.x * img.width, y: p.y * img.height }));
  const L = Math.hypot(px[9].x - px[0].x, px[9].y - px[0].y);
  if (L < 30) return null;
  const at = { x: px[0].x + (px[0].x - px[9].x) * 0.08, y: px[0].y + (px[0].y - px[9].y) * 0.08 };
  const w = edgeWidth(img, at, { x: px[9].x - px[0].x, y: px[9].y - px[0].y }, L * 0.9);
  const r = w / L;
  return r > 0.4 && r < 1.1 ? r : null;
}

const median = (v: number[]) => { const s = v.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const medianOrNull = (v: (number | null)[]) => { const s = v.filter((x): x is number => x !== null && Number.isFinite(x)); return s.length ? median(s) : null; };

export type CaptureMorph = HandMorph;

/** Many back-of-hand frames to one hand: every ratio is the median over the frames that measured it, so a frame with
 *  a stray edge (a shadow, a sleeve) cannot pull the shape. The side views add the wrist's depth: the forearm's
 *  thickness seen edge-on over its width seen from the back, both in pixels as the hand turns in place. */
export function combine(frames: HandMorph[], depth: number[], width: number[], wristRatio: number[] = [], known?: 'right' | 'left'): CaptureMorph | null {
  if (!frames.length) return null;
  // which hand: as the capture settled it (each back frame alone cannot tell a right hand's back from a left palm)
  const sides = frames.map(f => f.side), side = known ?? (sides.filter(s => s === 'right').length >= sides.length / 2 ? 'right' : 'left');
  const pick = (get: (f: HandMorph) => number | null) => medianOrNull(frames.map(get));
  const bones = frames[0].bones.map((_, i) => median(frames.map(f => f.bones[i])));
  const widthBase = frames[0].widthBase.map((_, i) => pick(f => f.widthBase[i]));
  const widthMid = frames[0].widthMid.map((_, i) => pick(f => f.widthMid[i]));
  const fromPhoto = frames.filter(f => f.sizeFrom === 'photo');
  const middle = fromPhoto.length ? median(fromPhoto.map(f => f.middle)) : 80;
  const d = median(depth), w = median(width);
  const wristDepth = Number.isFinite(d) && Number.isFinite(w) && w > 0 ? Math.min(0.95, Math.max(0.55, d / w)) : null;
  // the wrist's width over the middle finger's length, from the forearm measured on the same frames (when it was)
  const wr = median(wristRatio);
  return { ...frames[0], side, bones, widthBase, widthMid, palm: pick(f => f.palm), wrist: Number.isFinite(wr) && wr > 0.35 && wr < 0.9 ? wr : pick(f => f.wrist), middle,
    sizeFrom: fromPhoto.length ? 'photo' : 'average', wristDepth };
}

/** Measure one back-of-hand frame (the morph of hand-morph.ts), or null when it cannot be measured. */
export const measureFrame = (img: Pixels, image: Pt[], world?: Pt[]) => measureHand(img, image, world, { edgeRun: 2 });

/** Colour of the nails, from the fingertips' plates (index, middle, ring), when the frame is clear enough: a small
 *  patch just short of each tip, the brightest half (the plate is paler and shinier than the skin around it). */
export function nailTone(img: Pixels, image: Pt[]) {
  const px = image.map(p => ({ x: p.x * img.width, y: p.y * img.height }));
  const out: number[][] = [];
  for (const tip of [8, 12, 16]) {
    const c = { x: px[tip].x + (px[tip - 1].x - px[tip].x) * 0.35, y: px[tip].y + (px[tip - 1].y - px[tip].y) * 0.35 };
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const i = 4 * (Math.round(c.y + dy) * img.width + Math.round(c.x + dx));
      if (i >= 0 && i < img.data.length - 3) out.push([img.data[i], img.data[i + 1], img.data[i + 2]]);
    }
  }
  if (out.length < 20) return null;
  out.sort((a, b) => (b[0] + b[1] + b[2]) - (a[0] + a[1] + a[2]));
  const top = out.slice(0, Math.ceil(out.length / 2));
  return '#' + [0, 1, 2].map(k => Math.round(top.reduce((t, c) => t + c[k], 0) / top.length).toString(16).padStart(2, '0')).join('');
}

/** The skin colour to give the 3D hand so that, under the try-on's studio light, it looks like the colour the camera
 *  saw. The studio light brightens skin and lifts its blue and green more than its red (measured with recorded input:
 *  a hand rendered with a known colour and captured back through the camera path, linear gains about 1.6, 2.3 and
 *  2.9 on red, green and blue). Divide them out, so the customer's hand on screen matches the hand in the camera. */
export function albedoForStudio(seen: string) {
  const gain = [1.62, 2.3, 2.9];
  const toLin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), toSrgb = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
  const n = parseInt(seen.replace('#', ''), 16), rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => toLin(v / 255));
  const out = rgb.map((v, i) => Math.min(1, Math.max(0, v / gain[i])));
  return '#' + out.map(v => Math.round(toSrgb(v) * 255).toString(16).padStart(2, '0')).join('');
}
