// A collection presented as in a boutique (owner, 21 Dec 2026: "the boutique window" and "the gift box"): an open
// lacquered jewellery case lined in velvet, its lid lifting as the collection opens, and inside it each piece on its
// own stand, as a jeweller dresses a window: the necklace on a velvet neck form, the watch closed round a pillow, the
// bracelet or bangle down a cone, the earrings pinned to a little velvet plaque, a ring on a small cone.
// Every stand is measured from its own piece (millimetres, y up, +z toward the viewer), so any design in a customer's
// own collection gets a stand that fits it. Each builder returns a group standing on y = 0, centred on x = z = 0.
import {
  Box3, BufferGeometry, CanvasTexture, CapsuleGeometry, CatmullRomCurve3, TubeGeometry, Color, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Group, Matrix4, Mesh,
  MeshPhysicalMaterial, PlaneGeometry, Quaternion, Shape, ShapeGeometry, SRGBColorSpace, Vector3, type Object3D,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { fitLoop } from './ar/model-fit';

/** The case, in millimetres: room for a neck form at the back, a plaque and a cone either side, the watch in front. */
export const CASE = { w: 430, d: 252, h: 42, wall: 10, floor: 12, lid: 26, open: 1.86 } as const;
/** Where each stand stands on the velvet floor (x right, z toward the viewer). */
export const STAND_SPOT: Record<string, { x: number; z: number; turn: number }> = {
  // the neck form in the middle at the back, the plaque and the cone turned a little toward it, the watch at the front
  // right on a slant so the pendant stays in view, a ring at the front left
  necklace: { x: 0, z: -40, turn: 0 }, earrings: { x: -158, z: -30, turn: 0.32 }, bracelet: { x: 170, z: -46, turn: Math.PI / 2 + 0.32 },
  watch: { x: 82, z: 72, turn: -0.26 }, ring: { x: -128, z: 74, turn: 0.2 },
};

export interface CaseTone { velvet: string; sheen: string; shell: string; lining: string; swatch: string }
/** The case's colours (owner, 21 Dec 2026: "make the casing colourful" and "let the user choose"): glossy lacquer
 *  outside, the same colour deeper in the velvet, a satin lining between. Set darker than they read: the light lifts
 *  them. The sheen is the colour's own bright edge, never grey, so the velvet reads as pile, not dust. */
export const CASE_COLOURS = {
  Ruby: { shell: '#6a0818', velvet: '#2a0108', sheen: '#ff2448', lining: '#55071a', swatch: '#a3122a' },
  Sapphire: { shell: '#0d2f82', velvet: '#030f33', sheen: '#2f6dff', lining: '#0b266c', swatch: '#1a4cbc' },
  Emerald: { shell: '#075234', velvet: '#011a10', sheen: '#12d184', lining: '#06432b', swatch: '#0e7a50' },
  Amethyst: { shell: '#45146c', velvet: '#16042a', sheen: '#a24dff', lining: '#3a115c', swatch: '#6a2398' },
  Rose: { shell: '#7d1846', velvet: '#2e0517', sheen: '#ff3d97', lining: '#661238', swatch: '#b8346f' },
  Onyx: { shell: '#0e0f11', velvet: '#050506', sheen: '#7c838e', lining: '#18191c', swatch: '#1c1d20' },
} satisfies Record<string, CaseTone>;
export type CaseColour = keyof typeof CASE_COLOURS;
export const CASE_COLOUR_NAMES = Object.keys(CASE_COLOURS) as CaseColour[];
/** Until the visitor picks one, the case takes the jewel colour that sings against their silk. */
export const SILK_CASE: Record<string, CaseColour> = { Emerald: 'Ruby', Burgundy: 'Sapphire', Pink: 'Emerald', Sapphire: 'Amethyst', Dark: 'Ruby', White: 'Sapphire' };
/** Kept for older callers: the tone a silk gets by default. */
export const CASE_TONES: Record<string, CaseTone> = Object.fromEntries(Object.entries(SILK_CASE).map(([silk, c]) => [silk, CASE_COLOURS[c]]));

export interface CaseMaterials { velvet: MeshPhysicalMaterial; shell: MeshPhysicalMaterial; lining: MeshPhysicalMaterial; liningCanvas: HTMLCanvasElement; liningMap: CanvasTexture; /** how far down the lid the name stands, 0..1 */ markAt?: number }
export function caseMaterials(): CaseMaterials {
  // velvet: a deep pile that only glows at its edges, never a flat bright green
  const velvet = new MeshPhysicalMaterial({ color: '#5a0716', roughness: 1, metalness: 0, sheen: 0.45, sheenRoughness: 0.32, sheenColor: new Color('#ff2448'), envMapIntensity: 0.02, specularIntensity: 0.08 });   // velvet has next to no shine of its own: a plain specular greys the pile
  // velvet pile: a fine grain in world space (no texture, the same on every stand), darker and lighter fibres
  velvet.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPile;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvPile = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vPile;
      float pileHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      float pileNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(pileHash(i), pileHash(i + vec3(1,0,0)), f.x), mix(pileHash(i + vec3(0,1,0)), pileHash(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(pileHash(i + vec3(0,0,1)), pileHash(i + vec3(1,0,1)), f.x), mix(pileHash(i + vec3(0,1,1)), pileHash(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float pile = pileNoise(vPile * 3.1) * 0.55 + pileNoise(vPile * 0.42) * 0.45;
      // the cloth's nap: broad patches brushed lighter and darker, fading out before they would shimmer from afar
      float nap = pileNoise(vPile * 0.045 + 7.3) * 0.65 + pileNoise(vPile * 0.13) * 0.35;
      diffuseColor.rgb *= (0.9 + 0.2 * pile) * (0.72 + 0.56 * nap);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {   // the pile leans this way and that, so light breaks up over it instead of sliding off as it does on plastic
        float span = length(fwidth(vPile));
        vec3 lean = vec3(pileNoise(vPile * 1.7), pileNoise(vPile * 1.7 + 19.1), pileNoise(vPile * 1.7 + 41.7)) - 0.5;
        vec3 brush = vec3(pileNoise(vPile * 0.06 + 3.0), pileNoise(vPile * 0.06 + 11.0), pileNoise(vPile * 0.06 + 23.0)) - 0.5;
        normal = normalize(normal + lean * 0.5 * (1.0 - smoothstep(0.35, 1.2, span)) + brush * 0.35);
      }`);
  };
  // the shell: a fine pebble-grain leather, as a jeweller's presentation case is covered (owner, 22 Dec 2026: the case
  // looked shiny with no texture): a soft broad sheen over grain you can see, not a lacquered plastic gloss
  const shell = new MeshPhysicalMaterial({ color: '#9b1026', roughness: 0.62, metalness: 0, specularIntensity: 0.35, clearcoat: 0.1, clearcoatRoughness: 0.4, envMapIntensity: 0.4 });
  shell.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGrain;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGrain = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vGrain;
      vec3 grainHash(vec3 p) { p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453); }
      // pebble grain: the distance to the nearest of scattered cells, each pebble domed, the creases between them low
      float pebble(vec3 p) { vec3 i = floor(p), f = fract(p); float d = 8.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 g = vec3(x, y, z); vec3 o = grainHash(i + g); d = min(d, length(g + o - f)); }
        return 1.0 - smoothstep(0.0, 0.75, d); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        float h = pebble(vGrain / 0.95) * 0.75 + pebble(vGrain / 0.31) * 0.25;   // millimetre pebbles, a finer grain within
        vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); float hx = dFdx(h), hy = dFdy(h);
        vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
        normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2) * 0.16 * (1.0 - 0.75 * smoothstep(0.25, 0.9, length(fwidth(vGrain)))));   // the grain softens with distance, as leather does
      }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor + 0.12 * (0.5 - pebble(vGrain / 0.95)), 0.0, 1.0);   // the creases a little duller than the pebble tops`);
  };
  const liningCanvas = document.createElement('canvas'); liningCanvas.width = 1024; liningCanvas.height = Math.round(1024 * (CASE.d - 2 * CASE.wall - 8) / (CASE.w - 2 * CASE.wall - 8));
  const liningMap = new CanvasTexture(liningCanvas); liningMap.colorSpace = SRGBColorSpace; liningMap.anisotropy = 4;
  const lining = new MeshPhysicalMaterial({ map: liningMap, roughness: 0.5, specularIntensity: 0.15, sheen: 0.5, sheenRoughness: 0.3, sheenColor: new Color('#ffffff'), envMapIntensity: 0.06 });   // satin, never a pale wash
  velvet.name = 'AMES velvet'; shell.name = 'AMES lacquer';   // 'lacquer' kept as the name: the photographs find the shell by it
  lining.name = 'AMES lining';   // the photograph's renderer finds them by name
  return { velvet, shell, lining, liningCanvas, liningMap };
}

/** The lid's satin lining, with the house mark in white as it is blocked into a real case. */
function paintLining(m: CaseMaterials, tone: CaseTone) {
  const c = m.liningCanvas, x = c.getContext('2d')!, w = c.width, h = c.height;
  const g = x.createLinearGradient(0, 0, 0, h);
  const base = new Color(tone.lining), light = base.clone().lerp(new Color('#ffffff'), 0.05), dark = base.clone().multiplyScalar(0.62);
  g.addColorStop(0, '#' + light.getHexString()); g.addColorStop(0.6, '#' + base.getHexString()); g.addColorStop(1, '#' + dark.getHexString());
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  // stretched satin: hair-fine threads across it, no two alike, and one soft fall of light (evenly spaced bars read as
  // the scan lines of a screen)
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < h; y++) { x.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${0.007 * rnd()})` : `rgba(0,0,0,${0.009 * rnd()})`; x.fillRect(0, y, w, 1); }
  const fall = x.createRadialGradient(w * 0.34, h * 0.1, 0, w * 0.34, h * 0.1, w * 0.75);
  fall.addColorStop(0, 'rgba(255,255,255,0.07)'); fall.addColorStop(1, 'rgba(0,0,0,0.16)'); x.fillStyle = fall; x.fillRect(0, 0, w, h);
  const ink = '#ffffff';   // the house mark in white, on every lining
  x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
  // AMES: the jewellery is AMES, HOUSEofAMES is the app that sells it (owner, 23 Dec 2026). In the app's own lettering.
  const px = Math.round(w * 0.07), space = px * 0.34, spaced = x as CanvasRenderingContext2D & { letterSpacing: string };
  x.font = `600 ${px}px Satoshi, "Helvetica Neue", Arial, sans-serif`; spaced.letterSpacing = `${space}px`; x.textAlign = 'left'; x.textBaseline = 'middle';
  // the photographs are made with a plain lid: the page sets the name over them (CollectionView)
  let plainLid = false; try { plainLid = localStorage.getItem('ames-qa-plain-lid') === '1'; } catch { /* private window */ }
  if (!plainLid) x.fillText('AMES', (w - (x.measureText('AMES').width - space)) / 2, h * (m.markAt ?? 0.21));
  m.liningMap.needsUpdate = true;
}

export function toneCase(m: CaseMaterials, tone: CaseTone) {
  // the edge glow a shade under the colour's brightest, so the pile shines at its edges and stays deep elsewhere
  m.velvet.color.set(tone.velvet); m.velvet.sheenColor.set(tone.sheen).multiplyScalar(0.34); m.shell.color.set(tone.shell).multiplyScalar(0.6);   // leather drinks light
 
  m.lining.sheenColor.set(tone.sheen).multiplyScalar(0.4);   // the satin's lustre in its own colour
  paintLining(m, tone);
  // again once the face is here: a canvas does not wait for a font, nor ask for one
  if (typeof document !== 'undefined' && document.fonts?.load) document.fonts.load('600 40px Satoshi', 'AMES').then(() => paintLining(m, tone)).catch(() => {});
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
  // a real case's hardware, as in the photographs: two barrel hinges on the back edge, a polished clasp at the front,
  // piping where the velvet tray meets the walls
  const chrome = new MeshPhysicalMaterial({ color: '#e4e6e8', metalness: 1, roughness: 0.14, name: 'AMES hinge metal' });
  for (const x of [-110, 110]) {
    const hingeGeo = new CylinderGeometry(4.2, 4.2, 34, 32); hingeGeo.rotateZ(Math.PI / 2);
    const hinge = new Mesh(hingeGeo, chrome); hinge.position.set(x, h + 1.5, -d / 2 - 2.6); hinge.castShadow = true; group.add(hinge);
  }
  const claspGeo = new RoundedBoxGeometry(26, 12, 3.2, 3, 1.2), clasp = new Mesh(claspGeo, chrome);
  clasp.position.set(0, h - 9, d / 2 + 1.6); group.add(clasp);
  const iw = (w - 2 * wall) / 2 - 1.2, id = (d - 2 * wall) / 2 - 1.2, pr = 6, path: Vector3[] = [];
  for (const [cx, cz, a0] of [[iw - pr, id - pr, 0], [-(iw - pr), id - pr, 90], [-(iw - pr), -(id - pr), 180], [iw - pr, -(id - pr), 270]] as const)
    for (let k = 0; k < 7; k++) { const a = ((a0 + 15 * k) * Math.PI) / 180; path.push(new Vector3(cx + pr * Math.cos(a), floor + 1.3, cz + pr * Math.sin(a))); }
  const pipeGeo = new TubeGeometry(new CatmullRomCurve3(path, true, 'centripetal'), 240, 1.3, 8, true), pipe = new Mesh(pipeGeo, m.shell);
  pipe.name = 'Piping'; group.add(pipe);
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

/** A display bust: a slim neck rising from rounded shoulders, the chest a little forward. Each height has an elliptical
 *  section (half-width rx, half-depth rz, centred at z = zc); the scale fits long and short chains alike. */
interface Bust { section(y: number): { rx: number; rz: number; zc: number; square: number }; base: number; neckBase: number; top: number }
function displayBust(scale: number): Bust {
  // a jeweller's display bust: a long slim neck, shoulders that slope away quickly, a flat chest below
  const neckRx = 33 * scale, neckRz = 30 * scale, shoulderRx = 110 * scale, chestRz = 58 * scale;
  const base = 8 * scale, neckBase = 124 * scale, top = 194 * scale, slope = 34 * scale;
  return { base, neckBase, top, section(y: number) {
    if (y >= neckBase) { const t = Math.min(1, (y - neckBase) / (top - neckBase)); return { rx: neckRx * (1 - 0.05 * t), rz: neckRz * (1 - 0.04 * t), zc: -2 * scale * t, square: 0 }; }
    // the shoulder line falls away from the neck almost straight, as the trapezius does, rounding at the shoulder's point;
    // below it the body narrows a little toward the foot, as a bust cut at the arms does
    // the shoulder line falls gently from the neck (the trapezius, about 25 degrees), rounds over the shoulder's point,
    // and the bust is cut almost straight down at the arms, narrowing a touch to its foot
    const u = Math.max(0, (neckBase - y) / slope), e = u < 0.75 ? u : 0.75 + 0.25 * (1 - (1 - Math.min(1, (u - 0.75) / 0.5)) ** 2);
    const shoulderY = neckBase - slope * 1.25, below = Math.max(0, (shoulderY - y) / Math.max(1, shoulderY - base));
    const low = Math.max(0, (base + 14 * scale - y) / (14 * scale)) + 0.9 * below;
    // a round neck, a squarer body: the chest flattens and the shoulders square off as they widen
    return { rx: (neckRx + (shoulderRx - neckRx) * e) * (1 - 0.05 * low), rz: (neckRz + (chestRz - neckRz) * e) * (1 - 0.06 * low), zc: 7 * scale * e, square: e };
  } };
}
const onBust = (b: Bust, y: number, th: number) => {
  const s = b.section(y), power = 1 / (1 + 0.55 * s.square);   // 1: an ellipse; less: a squarer superellipse
  const sx = Math.sin(th), cz = Math.cos(th);
  return new Vector3(s.rx * Math.sign(sx) * Math.abs(sx) ** power, y, s.zc + s.rz * Math.sign(cz) * Math.abs(cz) ** power);
};
function bustNormal(b: Bust, y: number, th: number) {
  const dy = onBust(b, y + 0.25, th).sub(onBust(b, y - 0.25, th)), dt = onBust(b, y, th + 0.002).sub(onBust(b, y, th - 0.002));
  const n = new Vector3().crossVectors(dy, dt).normalize(), s = b.section(y);
  const out = new Vector3(Math.sin(th) * s.rz, 0, Math.cos(th) * s.rx);   // away from the bust's middle
  return n.dot(out) < 0 ? n.negate() : n;
}
/** Where a chain of this length rests: the loop a plane through the back of the neck cuts from the bust, tilted until
 *  the loop is as long as the chain. th = π at the back, 0 at the front. */
function restingLoop(b: Bust, length: number, samples = 360) {
  // gravity spends a chain's length where it falls furthest: down the front, while at the sides it stays near the
  // neck on the shoulders; so the drop grows with the square of the distance forward from the back of the neck
  const yb = b.neckBase + 1, zb = onBust(b, yb, Math.PI).z, span = Math.max(1, onBust(b, b.base + 20, 0).z - zb);
  const at = (t: number, th: number) => {
    const g = (y: number) => y - yb + t * span * Math.max(0, (onBust(b, y, th).z - zb) / span) ** 3;
    let hi = b.top, lo = b.base + 2;
    if (g(lo) > 0) return onBust(b, lo, th);                       // past the foot of the bust: held at its foot
    for (let i = 0; i < 40; i++) { const mid = (hi + lo) / 2; if (g(mid) > 0) hi = mid; else lo = mid; }
    return onBust(b, (hi + lo) / 2, th);
  };
  const loop = (t: number) => Array.from({ length: samples }, (_, i) => { const th = Math.PI - (2 * Math.PI * i) / samples; return { th, p: at(t, th) }; });
  const len = (pts: { p: Vector3 }[]) => pts.reduce((sum, q, i) => sum + q.p.distanceTo(pts[(i + 1) % pts.length].p), 0);
  let lo = 0, hi = 8;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (len(loop(mid)) < length) lo = mid; else hi = mid; }
  const pts = loop((lo + hi) / 2);
  return { pts, length: len(pts), shortest: len(loop(0)), longest: len(loop(8)) };
}

/** Below 1 inside the bust, 1 on its surface, above 1 outside (the section's superellipse). */
function insideBust(b: Bust, x: number, y: number, z: number) {
  if (y > b.top + 1 || y < b.base) return 2;
  const s = b.section(y), k = 2 * (1 + 0.55 * s.square); return Math.abs(x / s.rx) ** k + Math.abs((z - s.zc) / s.rz) ** k;
}

/** A pendant (or any link that reaches below the chain) hangs from its bail and rests against the chest, the way it
 *  does on a person: where a laid link would sink into the bust, it swings out about the chain's line until it clears,
 *  and if swinging cannot clear it, it stands off along the bust's normal. */
function clearOfBust(b: Bust, L: Links) {
  const clear = 1.012;   // a hair off the velvet
  L.links.forEach(link => {
    link.updateMatrixWorld(true);
    const pts: Vector3[] = [];
    link.traverse(o => {
      const m = o as Mesh; if (!m.isMesh || !m.geometry?.attributes?.position) return;
      const a = m.geometry.attributes.position, step = Math.max(1, Math.floor(a.count / 600));
      for (let i = 0; i < a.count; i += step) pts.push(new Vector3().fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld));
    });
    if (!pts.length) return;
    const worst = (q: Vector3[]) => q.reduce((w, p) => Math.min(w, insideBust(b, p.x, p.y, p.z)), Infinity);
    if (worst(pts) >= clear) return;
    const pivot = link.getWorldPosition(new Vector3()), axis = new Vector3(1, 0, 0).transformDirection(link.matrixWorld);
    const turned = (deg: number) => { const q = new Quaternion().setFromAxisAngle(axis, (deg * Math.PI) / 180); return pts.map(p => p.clone().sub(pivot).applyQuaternion(q).add(pivot)); };
    let best = 0;
    for (let d = 1; d <= 75 && !best; d++) for (const sgn of [1, -1]) if (worst(turned(sgn * d)) >= clear) { best = sgn * d; break; }
    const parentQ = link.parent!.getWorldQuaternion(new Quaternion());
    if (best) {
      const world = new Quaternion().setFromAxisAngle(axis, (best * Math.PI) / 180).multiply(link.getWorldQuaternion(new Quaternion()));
      link.quaternion.copy(parentQ.clone().invert().multiply(world));
    } else {
      const out = new Vector3(0, 1, 0).transformDirection(link.matrixWorld); let lo = 0, hi = 30;
      for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (worst(pts.map(p => p.clone().addScaledVector(out, mid))) >= clear) hi = mid; else lo = mid; }
      const at = pivot.addScaledVector(out, hi); link.position.copy(link.parent!.worldToLocal(at));
    }
    link.updateMatrixWorld(true);
  });
}

/** Let a chain settle on the bust as a real one does: a loop of beads of its exact length, pulled down by gravity,
 *  each bead kept outside the bust (it may hang free in front of it) and a bead's length from its neighbours. Starts
 *  from the resting loop and returns where it comes to rest, with the bust's outward normal at each bead. */
function settleChain(b: Bust, start: { p: Vector3; th: number }[], length: number): { p: Vector3; th: number }[] {
  const n = start.length, rest = length / n, P = start.map(q => q.p.clone()), prev = P.map(p => p.clone()), g = 0.04;
  const inside = (x: number, y: number, z: number) => insideBust(b, x, y, z);
  const keepOut = (p: Vector3) => {
    const f = inside(p.x, p.y, p.z); if (f >= 1) return;
    // out by the shorter way: sideways at this height, or up (over a gentle shoulder, up is nearly always shorter)
    const s = b.section(p.y), k = 2 * (1 + 0.55 * s.square), m = f > 1e-6 ? f ** (-1 / k) : 1.001;
    const side = new Vector3(p.x * m, p.y, s.zc + (p.z - s.zc) * m);
    let lo = p.y, hi = b.top + 1.5;
    for (let i = 0; i < 22; i++) { const mid = (lo + hi) / 2; if (inside(p.x, mid, p.z) < 1) lo = mid; else hi = mid; }
    if (hi - p.y < side.distanceTo(p)) p.y = hi; else p.copy(side);
  };
  for (let step = 0; step < 700; step++) {
    for (let i = 0; i < n; i++) { const v = P[i].clone().sub(prev[i]).multiplyScalar(0.9); prev[i].copy(P[i]); P[i].add(v); P[i].y -= g; }
    for (let it = 0; it < 32; it++) {   // a chain does not stretch: many passes, so every link keeps its length
      for (let i = 0; i < n; i++) {
        const a = P[i], c = P[(i + 1) % n], d = c.clone().sub(a), len = d.length() || 1e-6, fix = d.multiplyScalar((len - rest) / len / 2);
        a.add(fix); c.sub(fix);
      }
      for (const p of P) { keepOut(p); if (p.y < b.base + 1) p.y = b.base + 1; }
    }
  }
  return P.map(p => { const s = b.section(p.y); return { p, th: Math.atan2(p.x / s.rx, (p.z - s.zc) / s.rz) }; });
}

/** A piece's links in order, with the gap from each to the next (the last closing the loop) and how far each link's
 *  centre stands off a surface it rests on (its own innermost point, below its local y, the wearer's outward). */
interface Links { links: Object3D[]; gaps: number[]; chain: number; lift: number[] }
function linksOf(piece: Object3D): Links | null {
  const links: Object3D[] = []; let count = -1;
  piece.traverse(o => { const b = o.userData.ames_bracelet; if (b && typeof b.links === 'number') count = b.links;
    if (typeof o.userData.ames_link === 'number') links.push(o); });
  if (links.length < 6 || links.length !== count) return null;
  links.sort((a, b) => a.userData.ames_link - b.userData.ames_link);
  piece.updateMatrixWorld(true);
  const at = links.map(l => l.getWorldPosition(new Vector3()));
  const gaps = at.map((p, i) => p.distanceTo(at[(i + 1) % at.length]));
  const raw = links.map(l => {
    const ws = l.getWorldScale(new Vector3()).x, local = new Vector3(); let low = 0;
    l.traverse(o => { const m = o as Mesh; const pos = m.isMesh ? m.geometry.getAttribute('position') : null; if (!pos) return;
      const step = Math.max(1, Math.floor(pos.count / 200));
      for (let i = 0; i < pos.count; i += step) { local.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); l.worldToLocal(local); low = Math.min(low, local.y); } });
    return -low * ws;
  });
  const sorted = [...raw].sort((a, b) => a - b), mid = sorted[Math.floor(sorted.length / 2)] || 1;
  return { links, gaps, chain: gaps.reduce((a, g) => a + g, 0), lift: raw.map(v => Math.min(Math.max(v, mid * 0.5), mid * 1.6)) };
}
interface LoopPoint { p: Vector3; n: Vector3 }
const loopLength = (loop: LoopPoint[]) => loop.reduce((sum, q, i) => sum + q.p.distanceTo(loop[(i + 1) % loop.length].p), 0);
/** The surface loop with each point stood off by the median lift: the path the links' centres follow. */
const lifted = (loop: LoopPoint[], lift: number) => loop.map(q => ({ p: q.p.clone().add(q.n.clone().multiplyScalar(lift)), n: q.n }));
/** Lay the links round a closed loop on a stand, the anchor link at the loop's first point, each link's face on the
 *  surface. The way round is chosen so each link's z axis leans toward zWant, as it does when worn. */
function layOnLoop(L: Links, surface: LoopPoint[], anchor: number, zWant: Vector3) {
  const place = (loop: LoopPoint[]) => {
    const path = lifted(loop, 0), cum = [0];
    for (let i = 1; i <= path.length; i++) cum.push(cum[i - 1] + path[i - 1].p.distanceTo(path[i % path.length].p));
    const total = cum[cum.length - 1], ratio = total / L.chain;
    const along = (s: number) => {
      const w = ((s % total) + total) % total; let i = 0; while (i < path.length - 1 && cum[i + 1] < w) i++;
      const a = path[i], c = path[(i + 1) % path.length], f = (w - cum[i]) / Math.max(1e-6, cum[i + 1] - cum[i]);
      return { p: a.p.clone().lerp(c.p, f), n: a.n.clone().lerp(c.n, f).normalize(), t: c.p.clone().sub(a.p).normalize() };
    };
    let s = -L.gaps.slice(0, anchor).reduce((a, g) => a + g, 0) * ratio;
    return L.links.map((_, i) => {
      const h = along(s); s += L.gaps[i] * ratio;
      const t = h.t.clone().sub(h.n.clone().multiplyScalar(h.t.dot(h.n))).normalize();
      return { p: h.p.add(h.n.clone().multiplyScalar(L.lift[i])), q: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(t, h.n, new Vector3().crossVectors(t, h.n))) };
    });
  };
  let frames = place(surface);
  const z = new Vector3(0, 0, 1).applyQuaternion(frames[anchor].q);
  if (z.dot(zWant) < 0) frames = place([surface[0], ...surface.slice(1).reverse()]);
  L.links.forEach((link, i) => {
    const parent = link.parent!; parent.updateMatrixWorld(true);
    link.position.copy(parent.worldToLocal(frames[i].p.clone()));
    link.quaternion.copy(parent.getWorldQuaternion(new Quaternion()).invert().multiply(frames[i].q));
  });
}

/** The least value along an axis (sign -1: minus the greatest), turned by q first; 0 for no points. */
const least = (pts: Vector3[], axis: 'y' | 'z', sign: 1 | -1, q?: Quaternion): number => {
  let m = Infinity; const v = new Vector3();
  for (const p of pts) { v.copy(p); if (q) v.applyQuaternion(q); m = Math.min(m, sign * v[axis]); }
  return pts.length ? m : 0;
};
/** A link's size measured along its own sides, so a link lying askew counts no larger than the same link lying straight. */
export const linkSize = (link: Object3D) => { link.updateMatrixWorld(true); const own = link.matrixWorld.clone().invert(), box = new Box3();
  link.traverse(o => { const m = o as Mesh; if (!m.isMesh || !m.geometry?.getAttribute('position')) return; m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox!.clone().applyMatrix4(own.clone().multiply(m.matrixWorld))); });
  return box.isEmpty() ? 0 : box.getSize(new Vector3()).length(); };
/** The link that is the necklace's front: the largest in the middle half (the clasp is never the front), and of several as
 *  large, such as stations round a chain, the one nearest the middle. */
export const frontLink = (sizes: number[], middle: number) => { const near = (i: number) => Math.abs(i - middle) < sizes.length / 4, top = Math.max(...sizes.filter((_, i) => near(i))) * 0.94;
  return sizes.reduce((a, v, i) => (near(i) && v >= top && (a < 0 || Math.abs(i - middle) < Math.abs(a - middle)) ? i : a), -1); };
/** A necklace unclasped and laid down on the tray's velvet, as a jeweller lays one out: an open U on the flat, every
 *  link face up on the cloth, the pendant at the front of the curve lying flat beside it, the two clasp ends at the back.
 *  false: the piece has no links. */
export function layChainFlat(piece: Object3D): boolean {
  const L = linksOf(piece); if (!L) return false;
  const n = L.links.length, open = L.gaps.slice(0, n - 1), length = open.reduce((a, g) => a + g, 0);
  // the front link: a pendant's link stands out by its size; else the middle of the chain
  const front = frontLink(L.links.map(linkSize), n / 2);
  // an open U, wider than deep so it lies clear of the watch in front, its arc as long as the chain
  const PHI = Math.PI * 0.86, aspect = 0.68, seg = 480;
  const arc = (r: number) => Array.from({ length: seg + 1 }, (_, i) => { const f = -PHI + (2 * PHI * i) / seg; return new Vector3(r * Math.sin(f), 0, aspect * r * Math.cos(f)); });
  const len = (pts: Vector3[]) => pts.reduce((sum, q, i) => (i ? sum + q.distanceTo(pts[i - 1]) : 0), 0);
  let lo = 5, hi = 600; for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (len(arc(mid)) < length) lo = mid; else hi = mid; }
  const path = arc((lo + hi) / 2), cum = [0]; for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + path[i].distanceTo(path[i - 1]));
  const total = cum[cum.length - 1];
  const before = open.slice(0, front).reduce((a, g) => a + g, 0), start = total / 2 - before;   // the front link at the U's front
  const at = (w: number) => { w = Math.min(total, Math.max(0, w)); let i = 0; while (i < path.length - 2 && cum[i + 1] < w) i++;
    const f = (w - cum[i]) / Math.max(1e-6, cum[i + 1] - cum[i]); return { p: path[i].clone().lerp(path[i + 1], f), t: path[i + 1].clone().sub(path[i]).normalize() }; };
  const up = new Vector3(0, 1, 0);
  // which way the drops hang from their links: laid down they point away from the wearer's neck, out of the curve
  // (23 Dec 2026: a pendant lay inside its own necklace, its tip under the velvet)
  piece.updateMatrixWorld(true);
  const own = L.links.map(l => { const inv = l.matrixWorld.clone().invert(); return pointsOf(l, 400).map(q => q.applyMatrix4(inv)); });
  const scaleOf = L.links.map(l => l.getWorldScale(new Vector3()).x);
  const hang = own.reduce((sum, pts) => sum + least(pts, 'z', 1) - least(pts, 'z', -1), 0);
  const back = hang < 0;   // the drops hang along -z: the chain is laid from its other end, so they still point outward
  let w = start;
  const frames = L.links.map((_, i) => { const h = at(back ? total - w : w); w += open[i] ?? 0; if (back) h.t.negate();
    const flat = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(h.t, up, new Vector3().crossVectors(h.t, up)));
    // a drop that would dip into the cloth is tipped about its link, and only then lifted, until it rests on it
    const ws = scaleOf[i], lowest = (q: Quaternion) => least(own[i], 'y', 1, q) * ws;
    let q = flat, best = lowest(flat);
    for (let tip = 3; tip <= 36 && best < -L.lift[i] - 0.2; tip += 3) {
      const turned = flat.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), ((back ? 1 : -1) * tip * Math.PI) / 180)), low = lowest(turned);
      if (low > best + 0.02) { best = low; q = turned; }
    }
    return { p: h.p.add(up.clone().multiplyScalar(Math.max(L.lift[i], -best))), q }; });
  L.links.forEach((link, i) => {
    const parent = link.parent!; parent.updateMatrixWorld(true);
    link.position.copy(parent.worldToLocal(frames[i].p.clone()));
    link.quaternion.copy(parent.getWorldQuaternion(new Quaternion()).invert().multiply(frames[i].q));
  });
  piece.updateMatrixWorld(true);
  return true;
}

/** The necklace laid link by link on a display bust: every link where a chain of its length rests, its face against
 *  the velvet (each link's y axis is the wearer's outward), the pendant on the chest. null: the necklace has no links. */
export function drapedNecklace(piece: Object3D, velvet: MeshPhysicalMaterial): Group | null {
  const hold = holder(piece);
  const L = linksOf(hold); if (!L) return null;
  const lift = L.lift[Math.floor(L.lift.length / 2)], chain = L.chain - 2 * Math.PI * lift;   // the surface loop runs inside the links' centres
  // a bust the chain fits: a short chain still clears the neck, a long one still reaches the chest
  // and a chain must be shorter than the bust is round at the shoulders, or it would slip off, as on a person
  const round = (bb: Bust) => { const y = bb.neckBase - 50 * (bb.neckBase / 124); let l = 0; for (let i = 0; i < 240; i++) l += onBust(bb, y, (i / 240) * 2 * Math.PI).distanceTo(onBust(bb, y, ((i + 1) / 240) * 2 * Math.PI)); return l; };
  let scale = 1, b = displayBust(scale);
  scale = Math.max(1, (chain * 1.12) / round(b)); b = displayBust(scale);
  let rest = restingLoop(b, chain);
  if (chain < rest.shortest * 1.04) { scale = chain / (rest.shortest * 1.1); b = displayBust(scale); rest = restingLoop(b, chain); }
  // from the resting loop, settled as a real chain settles (round the back, it may re-centre: start from the back bead)
  const settled = settleChain(b, rest.pts, chain);
  let back = 0; settled.forEach((q, i) => { if (Math.abs(q.p.x) < 6 && q.p.z < settled[back].p.z) back = i; });
  const loop = [...settled.slice(back), ...settled.slice(0, back)];
  layOnLoop(L, loop.map(q => ({ p: q.p, n: bustNormal(b, Math.min(b.top, Math.max(b.base, q.p.y)), q.th) })), 0, new Vector3(0, 1, 0));
  hold.updateMatrixWorld(true);
  clearOfBust(b, L);
  // the bust itself, from the same sections the chain was laid on, so the two meet exactly
  const seg = 72, rows = 96, pos: number[] = [], idx: number[] = [];
  for (let r = 0; r <= rows; r++) { const y = b.base + ((b.top - b.base) * r) / rows; for (let k = 0; k <= seg; k++) { const p = onBust(b, y, (k / seg) * Math.PI * 2); pos.push(p.x, p.y, p.z); } }
  for (let r = 0; r < rows; r++) for (let k = 0; k < seg; k++) { const a = r * (seg + 1) + k, c = a + seg + 1; idx.push(a, a + 1, c, a + 1, c + 1, c); }
  const capAt = pos.length / 3, sTop = b.section(b.top); pos.push(0, b.top + 1.5 * scale, sTop.zc);
  for (let k = 0; k <= seg; k++) { const th = (k / seg) * Math.PI * 2, p = onBust(b, b.top, th).multiply(new Vector3((sTop.rx - 1.5) / sTop.rx, 1, 1)); pos.push(p.x, b.top + 1.5 * scale, sTop.zc + (p.z - sTop.zc) * (sTop.rz - 1.5) / sTop.rz); }
  const last = rows * (seg + 1);
  for (let k = 0; k < seg; k++) { idx.push(capAt, capAt + 1 + k, capAt + 2 + k); idx.push(last + k, last + k + 1, capAt + 1 + k, last + k + 1, capAt + 2 + k, capAt + 1 + k); }
  const geo = new BufferGeometry(); geo.setAttribute('position', new Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const form = new Mesh(geo, velvet); form.castShadow = true; form.receiveShadow = true; form.name = 'Display bust';
  const foot = b.section(b.base), plinthGeo = new CylinderGeometry(foot.rx * 0.98, foot.rx * 1.03, 8 * scale, 72); plinthGeo.scale(1, 1, foot.rz / foot.rx);
  const plinth = new Mesh(plinthGeo, velvet); plinth.position.set(0, b.base - 4 * scale, foot.zc); plinth.castShadow = true; plinth.receiveShadow = true;
  const stand = new Group(); stand.add(hold, form, plinth);
  return settle(stand, plinth);
}

/** A watch with a link strap round a velvet pillow made to its length: a rounded-square section the strap wraps
 *  exactly, the head centred on top with its face up, the strap under the pillow on the velvet floor. */
function wrappedWatch(piece: Object3D, velvet: MeshPhysicalMaterial): Group | null {
  const hold = holder(piece);
  const L = linksOf(hold); if (!L) return null;
  const headAt = Math.max(0, L.links.findIndex(l => /head/i.test(l.name) || l.userData.ames_flat_x === 0));
  const band = [...L.lift].sort((a, b) => a - b)[Math.floor(L.lift.length / 2)];
  const power = 0.72, aspect = 1.14, seg = 160;   // a squarish section, a little taller than deep
  const section = (a: number): LoopPoint[] => Array.from({ length: seg }, (_, i) => {
    const th = Math.PI / 2 - (2 * Math.PI * i) / seg;   // from the top, round
    const at = (t: number) => new Vector3(0, aspect * a * Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** power, a * Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** power);
    const tan = at(th + 0.002).sub(at(th - 0.002)), p = at(th), n = new Vector3(0, -tan.z, tan.y).normalize();
    if (n.dot(p) < 0) n.negate();
    return { p, n };
  });
  let lo = 4, hi = 80;   // the depth whose strap path is as long as the strap
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (loopLength(lifted(section(mid), band)) < L.chain) lo = mid; else hi = mid; }
  const a = (lo + hi) / 2, loop = section(a);
  layOnLoop(L, loop, headAt, new Vector3(1, 0, 0));
  // the pillow: that section along the strap's width and more, its ends rounding off like a cushion
  const width = Math.max(26, new Box3().setFromObject(L.links[headAt]).getSize(new Vector3()).x), length = width + 80, R = a * 0.95;
  const rows = 64, pos: number[] = [], idx: number[] = [];
  for (let r = 0; r <= rows; r++) {
    const x = -length / 2 + (length * r) / rows, over = Math.max(0, Math.abs(x) - (length / 2 - R)), f = Math.sqrt(Math.max(0.0004, 1 - (over / R) ** 2));
    for (let k = 0; k <= seg; k++) { const q = loop[k % seg].p; pos.push(x, q.y * f, q.z * f); }
  }
  for (let r = 0; r < rows; r++) for (let k = 0; k < seg; k++) { const p0 = r * (seg + 1) + k, p1 = p0 + seg + 1; idx.push(p0, p0 + 1, p1, p0 + 1, p1 + 1, p1); }
  const geo = new BufferGeometry(); geo.setAttribute('position', new Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const pillow = new Mesh(geo, velvet); pillow.castShadow = true; pillow.receiveShadow = true; pillow.name = 'Watch pillow';
  const stand = new Group(); stand.add(hold, pillow);
  stand.position.y = aspect * a + 2 * band;   // resting on its own strap
  const out = new Group(); out.add(stand); out.updateMatrixWorld(true);
  return out;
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

/** A rounded-square section (centred, from the bottom round), its outward normals: for the watch pillow and the bracelet bar. */
function roundSection(a: number, aspect: number, power: number, seg: number, from = -Math.PI / 2): LoopPoint[] {
  return Array.from({ length: seg }, (_, i) => {
    const th = from - (2 * Math.PI * i) / seg;
    const at = (t: number) => new Vector3(0, aspect * a * Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** power, a * Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** power);
    const tan = at(th + 0.002).sub(at(th - 0.002)), p = at(th), n = new Vector3(0, -tan.z, tan.y).normalize();
    if (n.dot(p) < 0) n.negate();
    return { p, n };
  });
}
/** A velvet bolster along x with that section, its ends rounding off. */
function bolster(section: LoopPoint[], length: number, velvet: MeshPhysicalMaterial, name: string) {
  const seg = section.length, rows = 56, R = Math.min(length / 2, Math.max(...section.map(q => Math.abs(q.p.z))) * 0.9), pos: number[] = [], idx: number[] = [];
  for (let r = 0; r <= rows; r++) {
    const x = -length / 2 + (length * r) / rows, over = Math.max(0, Math.abs(x) - (length / 2 - R)), f = Math.sqrt(Math.max(0.0004, 1 - (over / R) ** 2));
    for (let k = 0; k <= seg; k++) { const q = section[k % seg].p; pos.push(x, q.y * f, q.z * f); }
  }
  for (let r = 0; r < rows; r++) for (let k = 0; k < seg; k++) { const p0 = r * (seg + 1) + k, p1 = p0 + seg + 1; idx.push(p0, p0 + 1, p1, p0 + 1, p1 + 1, p1); }
  const geo = new BufferGeometry(); geo.setAttribute('position', new Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const m = new Mesh(geo, velvet); m.castShadow = true; m.receiveShadow = true; m.name = name;
  // which way round the section runs decides the faces' side: flip if the first face looks inward
  const a = new Vector3().fromBufferAttribute(geo.getAttribute('position') as never, idx[0]), b = new Vector3().fromBufferAttribute(geo.getAttribute('position') as never, idx[1]), c = new Vector3().fromBufferAttribute(geo.getAttribute('position') as never, idx[2]);
  const n = new Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)); if (n.dot(new Vector3(0, a.y, a.z)) < 0) { geo.setIndex(idx.map((_, i) => idx[i - (i % 3) + [0, 2, 1][i % 3]])); geo.computeVertexNormals(); }
  return m;
}

/** A jeweller's bracelet bar: a velvet bolster held between two velvet uprights on a velvet foot. A bangle or cuff
 *  hangs from it, its inside resting on the bar's top; a link bracelet wraps a bolster made to its length, clasp below. */
export function braceletBar(piece: Object3D, velvet: MeshPhysicalMaterial): Group {
  const hold = holder(piece), L = linksOf(hold);
  let bar: Mesh, length: number, low: number;
  if (L) {
    const band = [...L.lift].sort((x, y) => x - y)[Math.floor(L.lift.length / 2)];
    let lo = 4, hi = 60;
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (loopLength(lifted(roundSection(mid, 1, 0.86, 160), band)) < L.chain) lo = mid; else hi = mid; }
    const a = (lo + hi) / 2, section = roundSection(a, 1, 0.86, 160);
    layOnLoop(L, section, 0, new Vector3(1, 0, 0));
    length = Math.max(new Box3().setFromObject(hold).getSize(new Vector3()).x + 64, 96);
    bar = bolster(section, length, velvet, 'Bracelet bar'); low = -a - 2 * band;
  } else {
    const fit = fitLoop(hold);
    const basis = new Matrix4().makeBasis(fit.axis, fit.up, new Vector3().crossVectors(fit.axis, fit.up).normalize());
    const turn = new Quaternion().setFromRotationMatrix(basis).invert();
    const r = Math.min(13, fit.innerUp * 0.42), spin = new Group(); spin.add(hold); spin.quaternion.copy(turn);
    spin.position.copy(fit.centre.clone().applyQuaternion(turn).negate()).add(new Vector3(0, r - fit.innerUp + 0.4, 0));   // its inside resting on the bar
    const section = roundSection(r, 1, 1, 96); length = Math.max(fit.width + 70, 96);
    bar = bolster(section, length, velvet, 'Bracelet bar');
    const s = new Group(); s.add(spin); s.updateMatrixWorld(true); low = new Box3().setFromObject(s).min.y;
    hold.userData.amesSpin = spin;
  }
  const stand = new Group(); stand.add((hold.userData.amesSpin as Group | undefined) ?? hold, bar);
  delete hold.userData.amesSpin;
  const footTop = low - 10, post = -footTop, ph = post + 4;
  {   // one upright, at the bar's far end: the bar runs away from the viewer, so the bracelet hangs face-on
    const upGeo = new RoundedBoxGeometry(14, ph, 24, 3, 5); const up = new Mesh(upGeo, velvet);
    up.position.set(length / 2 + 5, footTop + ph / 2, 0); up.castShadow = true; up.receiveShadow = true; stand.add(up);
  }
  const footGeo = new RoundedBoxGeometry(length * 0.62, 7, 44, 3, 3), foot = new Mesh(footGeo, velvet);
  foot.position.set(length * 0.22, footTop - 3.5, 0); foot.castShadow = true; foot.receiveShadow = true; stand.add(foot);
  return settle(stand, foot);
}

/** The case's ring cushion: two velvet rolls pressed together, a slit between them along the front. Every case has one;
 *  a set's ring stands in it (ringInCushion), and without one it waits empty, as in a real case. */
export const RING_CUSHION = { w: 62, h: 30, d: 34 } as const;
export function ringCushion(velvet: MeshPhysicalMaterial): Group {
  const g = new Group(); g.name = 'Ring cushion';
  for (const side of [-1, 1]) {
    const geo = new CapsuleGeometry(RING_CUSHION.d / 4, RING_CUSHION.w - RING_CUSHION.d / 2, 8, 32); geo.rotateZ(Math.PI / 2); geo.scale(1, (RING_CUSHION.h / 2) / (RING_CUSHION.d / 4), 1);
    const roll = new Mesh(geo, velvet); roll.position.set(0, RING_CUSHION.h / 2, side * (RING_CUSHION.d / 4 + 0.35)); roll.castShadow = true; roll.receiveShadow = true; g.add(roll);
  }
  const trayGeo = new RoundedBoxGeometry(RING_CUSHION.w + 8, 6, RING_CUSHION.d + 8, 3, 3), tray = new Mesh(trayGeo, velvet);
  tray.position.y = 3; tray.receiveShadow = true; g.add(tray);
  g.children.forEach(c => { if (c !== tray) c.position.y += 4; });
  return g;
}
/** A ring set in the cushion's slit: face toward the viewer, its stone up, its lower part held in the velvet. */
export function ringInCushion(piece: Object3D): Group {
  const hold = holder(piece), fit = fitLoop(hold);
  const axis = fit.axis.clone().normalize(), up = fit.up.clone().normalize();
  const basis = new Matrix4().makeBasis(new Vector3().crossVectors(up, axis).normalize(), up, axis);   // the ring's axis toward the viewer
  const turn = new Quaternion().setFromRotationMatrix(basis).invert();
  const spin = new Group(); spin.add(hold); spin.quaternion.copy(turn);
  const centre = fit.centre.clone().applyQuaternion(turn);
  spin.position.set(-centre.x, 4 + RING_CUSHION.h - 3 + fit.innerUp * 0.55 - centre.y, -centre.z);
  const out = new Group(); out.add(spin); out.updateMatrixWorld(true);
  return out;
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
    if (category === 'necklace') return drapedNecklace(piece, velvet) ?? neckBust(piece, velvet);
    if (category === 'watch') return wrappedWatch(piece, velvet) ?? watchPillow(piece, velvet);
    if (category === 'bracelet') return braceletBar(piece, velvet);
    if (category === 'ring') return ringInCushion(piece);
    if (category === 'earrings') return earringPlaque(piece, velvet);
  } catch { /* an unusual model: laid on the velvet instead */ }
  return null;
}

/** For the tests: the bust and the chain's settling, on their own. */
/** For the viewer's own stand (lib/necklace-stage): laying links on any bust. */
export const __links = { linksOf, layOnLoop, clearOfBust, onBust, bustNormal };
export const __bust = { displayBust, restingLoop, settleChain, onBust, insideBust };
