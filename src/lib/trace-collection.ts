// The customer's own set photographed in the browser (owner, 22 Dec 2026: "in browser light and make sure it's great"):
// the live case is copied into a light-traced scene (three-gpu-pathtracer) and developed sample by sample into a still,
// like the house photographs: diamonds refract and come back white with dark facets, the polish mirrors a jeweller's
// light tent, velvet keeps its pile glow and the leather its pebble grain. The live view's own shaders (the stones'
// facet shader, the velvet pile, the leather grain) are things a light tracer cannot run, so each is re-dressed here as
// the physical material it stands for.
import {
  ACESFilmicToneMapping, BufferAttribute, BufferGeometry, CanvasTexture, Color, DataTexture, DirectionalLight, EquirectangularReflectionMapping,
  Box3, FloatType, InstancedMesh, LinearFilter, LinearSRGBColorSpace, Material, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, NoColorSpace,
  NeutralToneMapping, NoBlending, Object3D, PerspectiveCamera, RectAreaLight, RepeatWrapping, RGBAFormat, Scene, ShaderMaterial, SpotLight, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DenoiseMaterial, WebGLPathTracer } from 'three-gpu-pathtracer';

/** What the live scene hands over: its case group (stands and pieces), the camera as it stands now, the case tone. */
export interface TraceInput {
  table: Object3D; camera: PerspectiveCamera; width: number; height: number; pixelRatio: number;
  velvet: MeshPhysicalMaterial; shell: MeshPhysicalMaterial;
}
export interface Trace { canvas: HTMLCanvasElement; stop: () => void }

/** A tileable pebble-grain leather normal map: domed millimetre pebbles with creases between (Worley distance). */
function pebbleNormalMap(size = 512, cells = 34): CanvasTexture {
  const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const pts: [number, number][] = [];
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) { const k = j * cells + i; pts.push([(i + 0.15 + 0.7 * rnd(k)) / cells, (j + 0.15 + 0.7 * rnd(k + 9999)) / cells]); }
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, ci = Math.floor(u * cells), cj = Math.floor(v * cells); let d = 9;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ii = (ci + di + cells) % cells, jj = (cj + dj + cells) % cells, p = pts[jj * cells + ii];
      const px = p[0] + Math.floor((ci + di) / cells) * 1 + (ci + di < 0 ? 0 : 0), py = p[1] + Math.floor((cj + dj) / cells);
      d = Math.min(d, Math.hypot((u - px) * cells, (v - py) * cells));
    }
    h[y * size + x] = Math.pow(Math.max(0, 1 - d / 0.78), 0.6);   // domed tops, low creases
  }
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d')!, img = g.createImageData(size, size);
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)], s = 2.2;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const nx = (at(x - 1, y) - at(x + 1, y)) * s, ny = (at(x, y - 1) - at(x, y + 1)) * s, l = Math.hypot(nx, ny, 1), o = (y * size + x) * 4;
    img.data[o] = (nx / l * 0.5 + 0.5) * 255; img.data[o + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[o + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = NoColorSpace; t.anisotropy = 4; return t;
}

/** Box-projected UVs in millimetres (each face takes the two axes it is flattest across), for a grain of true size. */
function boxUV(geo: BufferGeometry, mmPerTile: number): BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const [a, b] = ax >= ay && ax >= az ? [p.getZ(i), p.getY(i)] : ay >= az ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)];
    uv[i * 2] = a / mmPerTile; uv[i * 2 + 1] = b / mmPerTile;
  }
  g.setAttribute('uv', new BufferAttribute(uv, 2)); return g;
}

/** Plain float attributes: the pieces arrive compressed (quantized, normalized integers, interleaved), which the light
 *  tracer's geometry merge reads as raw numbers, and one such piece spoils the whole picture. */
function plain(geo: BufferGeometry): BufferGeometry {
  const g = new BufferGeometry();
  for (const [name, a] of Object.entries(geo.attributes)) {
    if (!['position', 'normal', 'uv'].includes(name)) continue;
    const n = a.count, k = a.itemSize, out = new Float32Array(n * k);
    for (let i = 0; i < n; i++) { out[i * k] = a.getX(i); if (k > 1) out[i * k + 1] = a.getY(i); if (k > 2) out[i * k + 2] = a.getZ(i); if (k > 3) out[i * k + 3] = a.getW(i); }
    g.setAttribute(name, new BufferAttribute(out, k));
  }
  if (geo.index) g.setIndex(Array.from(geo.index.array as ArrayLike<number>));
  if (!g.attributes.normal) g.computeVertexNormals();
  for (const gr of geo.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
  return g;
}

/** A cut stone has flat facets: every face its own normal. */
function faceted(geo: BufferGeometry): BufferGeometry {
  const p = plain(geo), g = p.index ? p.toNonIndexed() : p; if (g !== p) p.dispose();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
  g.deleteAttribute('normal'); g.computeVertexNormals(); return g;
}

/** The jeweller's light tent the stones and polish see, as an equirect: a soft bright tent, white softboxes, small hard
 *  lamps for fire, and black flags between, so a diamond reads white with crisp dark facets and the polish has bands. */
function lightTent(view: Vector3, loose = false, w = 1024, h = 512): DataTexture {
  const data = new Float32Array(w * h * 4); let seed = 22; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const lamps: [number, number, number, number][] = [];   // azimuth, elevation (degrees), radius, strength
  for (let i = 0; i < 40; i++) lamps.push([rnd() * 360 - 180, Math.asin(rnd() * 1.48 - 0.5) * 57.3, 2 + rnd() * 1.8, 13]);
  const flags: [number, number, number][] = []; for (let i = 0; i < 15; i++) flags.push([rnd() * 360 - 180, rnd() * 110 - 45, (5 + rnd() * 6) * (loose ? 1.7 : 1)]);
  // the camera and the photographer behind it: the dark a stone mirrors back at the lens, which gives a diamond its crisp
  // black-and-white pattern (bearing as three's equirect reads it: u from atan2(z, x))
  const camAz = Math.atan2(view.z, view.x) * 57.2958, camEl = Math.asin(Math.max(-1, Math.min(1, view.y))) * 57.2958;
    const boxes: [number, number, number, number, number][] = [[-35, 38, 34, 22, 4.5], [40, 30, 26, 20, 3.2], [170, 25, 40, 18, 3], [0, 80, 60, 10, 3.5], [-120, 15, 20, 30, 2.6], [110, 10, 16, 26, 2.6]];   // az, el, half-width, half-height, strength
  // a loose stone has no gold to keep bright: it is shot against dark walls with a few lit panels, the lens dark, which
  // gives its crisp pattern of white and black; in the lit tent it washes out to plain white
  if (loose) flags.push([camAz, camEl, 20], [camAz, camEl - 26, 14]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const az = (x + 0.5) / w * 360 - 180, el = 90 - (y + 0.5) / h * 180;
    let v = el > 0 ? 0.62 + 0.4 * Math.sin(el / 57.3) : 0.26 + 0.36 * (1 + el / 90);   // the tent: lit walls, a grey table. Polished metal is what it mirrors, so a dark tent makes gold black (22 Dec 2026)
    if (loose) v *= 0.14;
    for (const [a, e, hw, hh, s] of boxes) { const da = ((az - a + 540) % 360) - 180; if (Math.abs(da) < hw && Math.abs(el - e) < hh) v = s; }
    // soft-edged, and none near the lens: a flat polished face turned to the camera mirrors that part of the room
    const lens = Math.hypot((((az - camAz + 540) % 360) - 180) * Math.cos(el / 57.3), el - camEl), clean = loose ? 1 : Math.min(1, Math.max(0, (lens - 32) / 22));
    for (const [a, e, r] of flags) { const da = ((az - a + 540) % 360) - 180, d = Math.hypot(da * Math.cos(el / 57.3), el - e), k = Math.min(1, Math.max(0, (r * 1.35 - d) / (r * 0.7))) * clean; v += (0.03 - v) * k; }
    v *= 1 - 0.45 * Math.max(0, 1 - lens / 12);   // the lens itself, a soft grey
    for (const [a, e, r, s] of lamps) { const da = ((az - a + 540) % 360) - 180; if (Math.hypot(da * Math.cos(el / 57.3), el - e) < r && clean > 0.5) v = s; }
    const o = (y * w + x) * 4; data[o] = v; data[o + 1] = v * 0.99; data[o + 2] = v * 0.97; data[o + 3] = 1;
  }
  const t = new DataTexture(data, w, h, RGBAFormat, FloatType); t.mapping = EquirectangularReflectionMapping; t.colorSpace = LinearSRGBColorSpace;
  t.minFilter = t.magFilter = LinearFilter; t.flipY = true; t.needsUpdate = true; return t;
}

/** What a still is made from: a copy of a live scene's jewellery and how to dress what the light tracer cannot run. */
interface StillInput {
  root: Object3D; camera: PerspectiveCamera; width: number; height: number; pixelRatio: number;
  /** a live surface this scene dresses itself (velvet, leather); undefined: the general rules */
  surface?: (mesh: Mesh, m: Material) => Material | undefined;
  /** where an invisible floor catches light and bounce (world y), if there is one */
  floorY?: number;
  /** a single piece takes the live viewer's own neutral tones, so its gold stays the gold the customer chose */ neutral?: boolean;
}

const BODY_WORDS: [RegExp, string][] = [[/blue|sapphire|aquamarine|topaz/i, '#2f5fd0'], [/pink|morganite/i, '#e889b5'], [/orange|padparadscha|citrine/i, '#ee8a3a'],
  [/yellow|fancy/i, '#f2cf4a'], [/green|emerald|peridot|tsavorite/i, '#2f9b5c'], [/red|ruby|garnet/i, '#b3122e'], [/purple|amethyst|tanzanite/i, '#7a4cc4']];
const gemId = (mesh: Mesh) => String(mesh.userData.ames_gemstone_id ?? mesh.parent?.userData.ames_gemstone_id ?? '');
/** A stone's body colour: its own material colour, a colour its shader carries, else what its gem id names. */
function bodyOf(mesh: Mesh, m: Material & { color?: Color; uniforms?: Record<string, { value: unknown }> }): Color {
  if (mesh.userData.ames_body) return new Color(mesh.userData.ames_body);
  const deep = m as unknown as MeshPhysicalMaterial;   // the engine's stones: colour held in the stone's depth, its surface white
  if (/studio volume/.test(m.name) && deep.attenuationColor) return deep.attenuationColor.clone();
  if (m.color && !(m as ShaderMaterial).isShaderMaterial) return m.color.clone();
  for (const [k, u] of Object.entries(m.uniforms ?? {})) if ((u.value as Color)?.isColor && /col|body|tint|absorb/i.test(k)) return (u.value as Color).clone();
  const id = gemId(mesh) || m.name;
  for (const [re, c] of BODY_WORDS) if (re.test(id) && !/white|colou?rless/i.test(id)) return new Color(c);
  return m.color ? m.color.clone() : new Color('#ffffff');
}
const isStone = (mesh: Mesh, m: Material) => !/watch crystal/i.test(m.name) && !!(mesh.userData.ames_stone || mesh.userData.ames_gemstone_id || mesh.parent?.userData.ames_gemstone_id || /diamond|gem|stone|accent|sapphire|ruby|emerald|crystal/i.test(m.name)
  || ((m as ShaderMaterial).isShaderMaterial && mesh.geometry.boundingBox && (() => { const s = mesh.geometry.boundingBox!.getSize(new Vector3()); return Math.min(s.x, s.y, s.z) > 1e-6 * Math.max(s.x, s.y, s.z); })()));

/** Develop a light-traced still of a live scene's jewellery, drawn over it. onProgress gets 0..1. */
async function developStill(input: StillInput, onProgress: (f: number) => void): Promise<Trace> {
  const phone = Math.min(input.width, input.height) < 600 || /Mobi|Android|iPhone/.test(navigator.userAgent);
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0;transition:opacity 500ms ease';
  canvas.setAttribute('data-traced-photo', '');
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace; renderer.toneMapping = input.neutral ? NeutralToneMapping : ACESFilmicToneMapping; renderer.toneMappingExposure = 1; renderer.setClearColor(0, 0);
  renderer.setPixelRatio(Math.min(input.pixelRatio, phone ? 1.5 : 1.75)); renderer.setSize(input.width, input.height, false);

  const owned: { dispose: () => void }[] = [renderer];
  const scene = new Scene(); scene.background = null;
  let loose = true;   // no metal in the picture: a loose stone
  input.root.traverseVisible(o => { const m = (o as Mesh).material as MeshStandardMaterial | undefined; if ((o as Mesh).isMesh && m && !Array.isArray(m) && (m.metalness ?? 0) > 0.5) loose = false; });
  const env = lightTent(new Vector3().subVectors(input.camera.position, new Box3().setFromObject(input.root).getCenter(new Vector3())).normalize(), loose); owned.push(env);
  scene.environment = env; scene.environmentIntensity = 1;

  const swap = new Map<Material, Material>();
  const make = <T extends Material>(m: T) => { owned.push(m); return m; };
  const ground = make(new MeshStandardMaterial({ color: '#222222', roughness: 1 })); (ground as unknown as { matte: boolean }).matte = true;
  const stone = (body: Color, clear: boolean, size: number, ior = clear ? 2.417 : 1.77, depth = size * 0.9) => make(new MeshPhysicalMaterial({
    color: new Color('#ffffff'), metalness: 0, roughness: 0, transmission: 1, ior, specularIntensity: 1,
    thickness: size, attenuationColor: clear ? new Color('#ffffff') : body.clone(), attenuationDistance: clear ? Infinity : Math.max(size * 1e-3, depth),
  }));

  const swapLater: Mesh[] = [], hide: Object3D[] = [];
  const dressSurface = (mesh: Mesh) => {
    const m = mesh.material as Material;
    const own = input.surface?.(mesh, m); if (own) { mesh.material = own; return; }
    if ((m as MeshStandardMaterial).isMeshStandardMaterial) {
      // metal, lining and the rest as they are, without the live view's own environment maps (the tent lights them here)
      if (!swap.has(m)) { const c = make(m.clone()) as MeshStandardMaterial; c.envMap = null; c.onBeforeCompile = () => {};
        if (c.metalness >= 0.9) { c.envMapIntensity = 1; c.roughness = Math.max(c.roughness, 0.14); } /* a hand polish: soft bands, not a mirror showing the studio's cards */ swap.set(m, c); }
      mesh.material = swap.get(m)!;
    } else hide.push(mesh);   // a live-view-only surface (a shadow catcher, a glow, a backdrop): not in the photograph
  };
  const table = input.root.clone(true);
  table.traverse(o => { if ((o as { isLight?: boolean }).isLight || (o as { isCamera?: boolean }).isCamera) hide.push(o); });
  hide.forEach(o => o.removeFromParent()); hide.length = 0;
  table.updateMatrixWorld(true);
  const replace: [Object3D, Object3D][] = [];
  table.traverse(o => {
    const mesh = o as Mesh; if (!mesh.isMesh || !mesh.visible) return;
    if (Array.isArray(mesh.material)) { hide.push(mesh); return; }
    const m = mesh.material as Material & { name: string; color?: Color };
    if (/watch crystal/i.test(m.name)) { hide.push(mesh); return; }   // the glass over a dial: clear, and named sapphire
    mesh.geometry.computeBoundingBox();
    if (isStone(mesh, m)) {
      const body = bodyOf(mesh, m);
      const hsl = body.getHSL({ h: 0, s: 0, l: 0 }), clear = hsl.s < 0.18 && hsl.l > 0.5;
      const flat = faceted(mesh.geometry); flat.computeBoundingBox(); const sz = flat.boundingBox!.getSize(new Vector3());
      const s = mesh.getWorldScale(new Vector3()).x, size = Math.min(sz.x, sz.y, sz.z) * s, own = /studio volume/.test(m.name) ? m as unknown as MeshPhysicalMaterial : null, mat = stone(body, clear, size, own?.ior, own?.attenuationDistance);
      let geo = flat;
      if ((mesh as InstancedMesh).isInstancedMesh) {   // the light tracer takes no instances: each pavé stone becomes real geometry
        const inst = mesh as InstancedMesh, parts: BufferGeometry[] = [], M = new Matrix4();
        for (let i = 0; i < inst.instanceMatrix.count; i++) { inst.getMatrixAt(i, M); parts.push(flat.clone().applyMatrix4(M)); }
        geo = mergeGeometries(parts) ?? flat; parts.forEach(p => p.dispose()); if (geo !== flat) flat.dispose();
      }
      owned.push(geo);
      const solid = new Mesh(geo, mat); solid.position.copy(mesh.position); solid.quaternion.copy(mesh.quaternion); solid.scale.copy(mesh.scale); solid.name = mesh.name;
      replace.push([mesh, solid]); return;
    }
    {   // plain floats; an instanced part (links, pavé settings) laid out as real geometry, which the light tracer needs
      let g = plain(mesh.geometry);
      if ((mesh as InstancedMesh).isInstancedMesh) {
        const inst = mesh as InstancedMesh, M = new Matrix4(), parts: BufferGeometry[] = [];
        for (let i = 0; i < inst.instanceMatrix.count; i++) { inst.getMatrixAt(i, M); parts.push(g.clone().applyMatrix4(M)); }
        const merged = mergeGeometries(parts); parts.forEach(q => q.dispose()); if (merged) { g.dispose(); g = merged; }
        const solid = new Mesh(g, mesh.material); solid.position.copy(mesh.position); solid.quaternion.copy(mesh.quaternion); solid.scale.copy(mesh.scale); solid.name = mesh.name;
        replace.push([mesh, solid]); owned.push(g); swapLater.push(solid); return;
      }
      owned.push(g); mesh.geometry = g;
    }
    dressSurface(mesh);
  });
  swapLater.forEach(dressSurface);
  for (const [from, to] of replace) { const p = from.parent!; p.add(to); p.remove(from); }
  hide.forEach(o => o.removeFromParent());
  scene.add(table); scene.updateMatrixWorld(true);

  // the photographer's set, scaled to the subject: a big soft key from the front left, a fill, a rim from behind and a
  // warm window spot, all about the subject's own size, so a loose stone and a whole case are lit alike
  const bounds = new Box3().setFromObject(table), centre = bounds.getCenter(new Vector3()), R = Math.max(1e-4, bounds.getSize(new Vector3()).length() / 2);
  if (input.floorY !== undefined) {   // invisible to the camera (the page shows through), there for light to land on
    const F = R * 10, y = input.floorY, floorGeo = new BufferGeometry();
    floorGeo.setAttribute('position', new BufferAttribute(new Float32Array([-F, y, -F, F, y, -F, -F, y, F, F, y, F]), 3));
    floorGeo.setIndex([0, 2, 1, 1, 2, 3]); floorGeo.computeVertexNormals(); owned.push(floorGeo); scene.add(new Mesh(floorGeo, ground));
  }
  const view = new Vector3().subVectors(input.camera.position, centre).normalize(), right = new Vector3().crossVectors(view, new Vector3(0, 1, 0)).normalize();
  const at = (side: number, up: number, toward: number) => centre.clone().addScaledVector(right, side * R).addScaledVector(new Vector3(0, 1, 0), up * R).addScaledVector(view, toward * R);
  const area = (color: string, intensity: number, w: number, h: number, p: Vector3) => {
    const l = new RectAreaLight(color, intensity * (loose ? 0.5 : 1), w * R, h * R); l.position.copy(p); l.lookAt(centre); scene.add(l); };
  area('#fff4ea', 2.6, 2.1, 1.45, at(-1.7, 2.5, 2.1));
  area('#eef3ff', 0.6, 1.2, 2.1, at(2.5, 1.05, 1.45));
  area('#ffffff', 2, 2.1, 0.65, at(1.3, 1.7, -2.3));
  const spot = new SpotLight('#fff1dd', 1.5, 0, 0.42, 0.8, 0); spot.position.copy(at(0.55, 2.8, 1.85)); spot.target.position.copy(centre); scene.add(spot, spot.target);
  const sun = new DirectionalLight('#ffffff', 0.25); sun.position.copy(at(-0.7, 1.7, 1.05)); scene.add(sun);

  const camera = input.camera.clone(); camera.layers.enableAll(); camera.updateMatrixWorld(true);
  const tracer = new WebGLPathTracer(renderer);
  tracer.bounces = phone ? 6 : 8; tracer.transmissiveBounces = phone ? 10 : 14; tracer.filterGlossyFactor = 0.35; tracer.multipleImportanceSampling = true;
  tracer.minSamples = 3; tracer.renderDelay = 0; tracer.fadeDuration = 0; tracer.dynamicLowRes = false; tracer.rasterizeScene = false;
  tracer.tiles.set(phone ? 2 : 1, phone ? 2 : 1);
  // a smart denoise over the developing picture, strong while it is grainy and lighter as it clears, so a phone shows a
  // clean photograph in seconds and the stones' fine facets come back as the samples gather
  const denoise = make(new DenoiseMaterial({ blending: NoBlending, transparent: false, premultipliedAlpha: false }));
  tracer.renderToCanvasCallback = (target, r, quad) => {
    const prev = quad.material, n = tracer.samples, d = denoise as unknown as { map: unknown; sigma: number; threshold: number; kSigma: number };
    d.map = target.texture; d.sigma = n < 24 ? 5 : n < 96 ? 3.5 : n < 240 ? 2.4 : 1.6; d.threshold = n < 24 ? 0.06 : n < 96 ? 0.035 : n < 240 ? 0.02 : 0.012; d.kSigma = 1;
    quad.material = denoise; const ac = r.autoClear; r.autoClear = false; quad.render(r); r.autoClear = ac; quad.material = prev;
  };
  await new Promise(r => setTimeout(r, 60));   // let 'Setting the lights' show before the scene is built
  tracer.setScene(scene, camera);

  const target = phone ? 220 : 420, budget = process.env.NODE_ENV === 'development' && Number(localStorage.getItem('ames-trace-budget')) || (phone ? 45000 : 60000), started = performance.now();
  let frame = 0, stopped = false;
  const step = () => {
    if (stopped) return;
    tracer.renderSample();
    const f = Math.min(1, tracer.samples / target);
    if (tracer.samples >= 3) canvas.style.opacity = '1';
    onProgress(f);
    if (f < 1 && performance.now() - started < budget) frame = requestAnimationFrame(step); else onProgress(1);
  };
  frame = requestAnimationFrame(step);
  return {
    canvas,
    stop: () => { stopped = true; cancelAnimationFrame(frame); tracer.dispose(); owned.forEach(o => o.dispose()); canvas.remove(); },
  };
}

/** Develop the set in its case as a light-traced still: velvet and pebble leather dressed as what they are. */
export async function traceCollection(input: TraceInput, onProgress: (f: number) => void): Promise<Trace> {
  const owned: { dispose: () => void }[] = [];
  const pebble = pebbleNormalMap(); owned.push(pebble);
  const velvet = new MeshPhysicalMaterial({ color: input.velvet.color.clone().multiplyScalar(0.8), roughness: 1, metalness: 0, sheen: 0.7, sheenRoughness: 0.34,
    sheenColor: input.velvet.sheenColor.clone().multiplyScalar(0.75), specularIntensity: 0.04 });   // a deep pile glowing at its turns, never a bright plush
  const leather = new MeshPhysicalMaterial({ color: input.shell.color.clone(), roughness: 0.6, metalness: 0, clearcoat: 0.1, clearcoatRoughness: 0.4,
    specularIntensity: 0.35, normalMap: pebble, normalScale: new Vector2(0.55, 0.55) });
  owned.push(velvet, leather);
  const still = await developStill({ root: input.table, camera: input.camera, width: input.width, height: input.height, pixelRatio: input.pixelRatio, floorY: 0,
    surface: (mesh, m) => {
      if (m.name === 'AMES velvet') return velvet;
      if (m.name === 'AMES lacquer') { const g = boxUV(mesh.geometry, 9); owned.push(g); mesh.geometry = g; return leather; }
      return undefined;
    } }, onProgress);
  return { canvas: still.canvas, stop: () => { still.stop(); owned.forEach(o => o.dispose()); } };
}

/** Develop a single piece (or a loose stone) from a live viewer's own scene: its jewellery only, lit by the tent. */
export function traceScene(input: { scene: Object3D; camera: PerspectiveCamera; width: number; height: number; pixelRatio: number }, onProgress: (f: number) => void): Promise<Trace> {
  return developStill({ root: input.scene, camera: input.camera, width: input.width, height: input.height, pixelRatio: input.pixelRatio, neutral: true }, onProgress);
}
