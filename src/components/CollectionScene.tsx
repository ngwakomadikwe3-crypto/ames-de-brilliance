'use client';
// A collection as one live 3D still-life on the visitor's chosen silk (emerald by default): the real design GLBs (the same files as the catalogue,
// dressed with the same materials), the watch standing, the necklace, bracelet and earrings laid on the satin,
// turning slowly. Metal and accent choices recolour every piece live. Pieces load heaviest-first (necklace,
// earrings, bracelet, watch) and appear as they arrive. Under 30 fps the scene thins the pavé (instanced stones)
// before it would ever drop frames further. Any failure hands back to the stills (onFallback): never a broken view.
import { useEffect, useRef, useState } from 'react';
import {
  ACESFilmicToneMapping, Box3, Color, DirectionalLight, Group, HemisphereLight, InstancedMesh, Mesh, MeshPhysicalMaterial, MeshStandardMaterial,
  Matrix4, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, Scene, SRGBColorSpace, Vector3, WebGLRenderer, type Material, type Object3D,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Vector2 } from 'three';
import { dress, STONE_COLOURS } from '../lib/ar/jewel-dress';
import { fitLoop } from '../lib/ar/model-fit';
import { createMetalStudioEnvironment } from '../lib/metal-studio-env';
import { LOAD_ORDER } from '../lib/collections';
import { useSilk, type Background } from './SilkPreference';

/** allStones: the set's stone colours every stone of the piece (a Boutique piece in a customer's creation), not only its accents. */
export interface ScenePiece { code: string; category: string; glb: string; metal: string; accent: string; included: boolean; allStones?: boolean }

// Metal colours (sRGB): the alloy's own reflectance, as the house's PBR library uses it.
export const METAL_COLOURS: Record<string, string> = {
  '925 silver, rhodium plated': '#f3f4f6', '18k white gold': '#ebe8e1', '18k yellow gold': '#ffcd6b', '18k rose gold': '#f3b69c', Platinum: '#e3e2de',
};
export const ACCENT_COLOURS = STONE_COLOURS;

/** A piece built link by link (a watch's bracelet, a necklace, a tennis bracelet) set down unclasped, as the 3D viewer's
 *  Unclasp opens it (PhysicalStudioModel): the clasp parted and each hinge eased from its closed bend towards straight,
 *  the ends by the clasp first, every link keeping hold of its neighbour. amount 1 lays the line out straight; less
 *  leaves it an open curve, as a long chain is laid on a tray. false: the piece has no links. */
function unclasp(piece: Object3D, amount = 1): boolean {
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
const OPEN: Record<string, number> = { watch: 1, necklace: 0.42, bracelet: 0.25 };

/** World points of an object's meshes (a few hundred per mesh), for its shape. */
function pointsOf(obj: Object3D): Vector3[] {
  const pts: Vector3[] = [], v = new Vector3();
  obj.updateMatrixWorld(true);
  obj.traverse(o => { const m = o as Mesh; const pos = m.isMesh ? m.geometry.getAttribute('position') : null; if (!pos) return;
    const step = Math.max(1, Math.floor(pos.count / 400));
    for (let i = 0; i < pos.count; i += step) pts.push(v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).clone()); });
  return pts;
}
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

// Still-life layout on the silk, in millimetres (x right, z toward the viewer)
// Close enough to read as one set and fill a phone screen, with room between pieces.
const SPOT: Record<string, { x: number; z: number; turn: number }> = {
  // the watch lies open across the front, its bracelet unclasped (about 20 cm laid flat); the rest above it
  necklace: { x: 0, z: -66, turn: 0 }, earrings: { x: -66, z: 24, turn: 0.35 }, bracelet: { x: 66, z: 20, turn: -0.4 }, watch: { x: 0, z: 74, turn: 0.08 },
  ring: { x: 2, z: 30, turn: -0.2 },
};
// The 3D cloth in each background colour, taken from the satin photos the app uses for that background.
const SILK_TONES: Record<Background, { backdrop: string; cloth: string; sheen: string; sky: string; ground: string }> = {
  Emerald: { backdrop: '#062a21', cloth: '#063526', sheen: '#2f9e76', sky: '#e9fff6', ground: '#0b3328' },
  Burgundy: { backdrop: '#2a0b15', cloth: '#3d1322', sheen: '#a3405f', sky: '#fff0f3', ground: '#33101c' },
  Pink: { backdrop: '#7d0b4a', cloth: '#a8106a', sheen: '#ff6fb8', sky: '#fff0f6', ground: '#9b0f5c' },
  Sapphire: { backdrop: '#04112e', cloth: '#07204f', sheen: '#4a86d4', sky: '#eef4ff', ground: '#0a1f45' },
  Dark: { backdrop: '#141517', cloth: '#1e2023', sheen: '#6d7178', sky: '#f2f2f2', ground: '#1a1b1e' },
  White: { backdrop: '#cbc9c5', cloth: '#dcdad6', sheen: '#ffffff', sky: '#ffffff', ground: '#b9b6b1' },
};
const silkHeight = (x: number, z: number) =>
  6 * Math.sin(x * 0.012 + z * 0.004) + 4 * Math.sin(z * 0.019 - x * 0.006 + 1.3) + 2.5 * Math.sin((x + z) * 0.031) + Math.max(0, -z - 120) ** 2 * 0.0016;

export default function CollectionScene({ pieces, onFallback, onReady }: { pieces: ScenePiece[]; onFallback: (why: string) => void; onReady?: () => void }) {
  const host = useRef<HTMLDivElement>(null), canvasRef = useRef<HTMLCanvasElement>(null);
  const live = useRef(pieces); live.current = pieces;
  const api = useRef<{ move: (x: number, y: number) => void; zoom: (f: number) => void; reset: () => void; refresh: () => void } | null>(null);
  const [loading, setLoading] = useState('');
  const fallback = useRef(onFallback); fallback.current = onFallback;
  const ready = useRef(onReady); ready.current = onReady;
  const key = pieces.map(p => p.code + p.glb).join('|');
  const silk = useSilk();
  const silkNow = useRef(silk); silkNow.current = silk;
  const tone = useRef<((b: Background) => void) | null>(null);
  useEffect(() => { tone.current?.(silk); }, [silk]);

  useEffect(() => {
    const canvas = canvasRef.current, el = host.current;
    if (!canvas || !el) return;
    let renderer: WebGLRenderer;
    try { renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' }); }
    catch { fallback.current('WebGL unavailable'); return; }
    let disposed = false, frame = 0;
    const disposables: { dispose: () => void }[] = [renderer];
    renderer.outputColorSpace = SRGBColorSpace; renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;   // metal kept in its mid-tones, the highlights left to the light tent
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFSoftShadowMap;
    const scene = new Scene(); scene.background = new Color('#062a21');
    const camera = new PerspectiveCamera(30, 1, 5, 5000);
    const silkMat = new MeshPhysicalMaterial({ color: '#063526', roughness: 0.5, sheen: 0.55, sheenRoughness: 0.3, sheenColor: new Color('#2f9e76'), envMapIntensity: 0.18 });
    const pmrem = new PMREMGenerator(renderer); disposables.push(pmrem);
    new HDRLoader().load('/ames-engine/environments/jewellery-tent-v3.hdr', hdr => {
      if (disposed) return; const env = pmrem.fromEquirectangular(hdr); hdr.dispose(); scene.environment = env.texture; disposables.push(env);
      silkMat.envMap = env.texture; silkMat.envMapIntensity = 0.12; silkMat.needsUpdate = true;   // the cloth takes only a little of the tent light
    });
    const metalStudio = createMetalStudioEnvironment(renderer); disposables.push(metalStudio);
    // Polished metal as a jeweller photographs it (owner, 21 Dec 2026: "they look plastic"): a light tent of mid-grey
    // walls and white softboxes, so the polish shows crisp light and dark bands instead of one flat grey.
    const polish = createMetalStudioEnvironment(renderer, 0.6, '#3c4047'); disposables.push(polish);
    const hemi = new HemisphereLight('#e9fff6', '#0b3328', 0.24);   // little fill: shape comes from light and shade scene.add(hemi);
    const key = new DirectionalLight('#fff7ec', 2.6); key.position.set(-180, 420, 260); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 3; key.shadow.bias = -0.0004;   // tighter, so each piece sits on the silk
    Object.assign(key.shadow.camera, { left: -260, right: 260, top: 260, bottom: -260, near: 50, far: 1200 }); scene.add(key);
    const rim = new DirectionalLight('#ffffff', 1.4); rim.position.set(260, 160, -320); scene.add(rim);   // a light from behind: bright edges on every piece

    // the silk: a satin cloth with soft folds, rising behind into a backdrop
    const silkGeo = new PlaneGeometry(1100, 1100, 200, 200); silkGeo.rotateX(-Math.PI / 2);
    const pos = silkGeo.getAttribute('position');
    for (let i = 0; i < pos.count; i++) pos.setY(i, silkHeight(pos.getX(i), pos.getZ(i)));
    silkGeo.computeVertexNormals();
    const silk = new Mesh(silkGeo, silkMat); silk.receiveShadow = true; scene.add(silk); disposables.push(silkGeo, silkMat);
    // The cloth, backdrop and fill light follow the background the visitor chose, live.
    tone.current = (b: Background) => {
      const t = SILK_TONES[b] ?? SILK_TONES.Emerald;
      (scene.background as Color).set(t.backdrop); silkMat.color.set(t.cloth); silkMat.sheenColor.set(t.sheen);
      hemi.color.set(t.sky); hemi.groundColor.set(t.ground);
    };
    tone.current(silkNow.current);

    const table = new Group(); scene.add(table);                         // the arrangement turns as one
    const loaded = new Map<string, { root: Group; metals: MeshStandardMaterial[]; accents: (MeshPhysicalMaterial | MeshStandardMaterial)[]; pave: { mesh: InstancedMesh; full: number }[]; stones: { m: MeshStandardMaterial; own: string }[] }>();

    // live configuration: metal and accent colours, pieces in or out of the set
    const refresh = () => {
      for (const p of live.current) {
        const item = loaded.get(p.code); if (!item) continue;
        item.root.visible = p.included;
        const metal = new Color(METAL_COLOURS[p.metal] ?? '#ebe8e1');
        for (const m of item.metals) m.color.copy(metal);
        const accent = ACCENT_COLOURS[p.accent];
        for (const m of item.accents) m.color.set(accent ?? '#ffffff');
        if (p.allStones) for (const { m, own } of item.stones) m.color.set(accent ?? own);
      }
    };

    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    const order = [...live.current].sort((a, b) => (LOAD_ORDER[a.category] ?? 9) - (LOAD_ORDER[b.category] ?? 9));
    (async () => {
      for (const p of order) {
        if (disposed) return;
        setLoading(`Setting out the ${p.category}…`);
        let gltf;
        try { gltf = await loader.loadAsync(p.glb); } catch { if (!disposed) fallback.current(`model missing: ${p.code}`); return; }
        if (disposed) return;
        const piece = gltf.scene;
        // Stones here are lit like the catalogue viewer's: bright reflective facets from the studio, not refraction.
        // Refraction would show the dark silk through every small pavé stone, so one set read as two finishes.
        const gems = dress(piece, metalStudio.texture);
        const stones = gems.map(m => ({ m, own: '#' + m.color.getHexString() }));
        for (const g of gems) {
          // Mirror facets (Dec 2026: the half-metal, clear-coated stones read flat and milky, with the facets washed
          // out): each facet mirrors the studio, so a stone shows bright and dark facets as a cut stone does.
          g.transmission = 0; g.metalness = 1; g.roughness = 0; g.envMap = polish.texture; g.envMapIntensity = 2.6;   // the light tent: bright facets with a few dark ones, as a diamond under a jeweller's lamp   // (Dec 2026: brighter facets, the owner asked for more shine)
          g.clearcoat = 0; g.dispersion = 0; g.flatShading = true; g.needsUpdate = true;
        }
        const metals: MeshStandardMaterial[] = [], accents: MeshStandardMaterial[] = [], pave: { mesh: InstancedMesh; full: number }[] = [];
        piece.traverse(o => {
          const mesh = o as Mesh; if (!mesh.isMesh) return;
          mesh.castShadow = true; mesh.receiveShadow = true;
          const m = mesh.material as MeshStandardMaterial;
          if (m.metalness >= 0.9 && !metals.includes(m) && !gems.includes(m as MeshPhysicalMaterial)) {   // stones are mirror-finished too: not metal
            metals.push(m);
            // Mirror-polished metal (a bangle, a watch case, a pavé dial) takes the bright light tent: in the softbox
            // studio it mirrors the dark around the boxes and reads as black chrome beside the brushed links.
            if (m.roughness < 0.3) { m.envMap = polish.texture; m.envMapIntensity = 1.35; m.roughness = Math.min(m.roughness, 0.06); m.needsUpdate = true; }   // the light tent: crisp polish (21 Dec 2026)
            else { m.envMap = polish.texture; m.envMapIntensity = 1.05; m.needsUpdate = true; }   // brushed links too: soft bands, not flat white
            // A dial is a flat plate under the pavé: satin, so it stays bright from every angle as the set turns.
            if (/dial/i.test(m.name)) { m.roughness = 0.5; m.envMapIntensity = 1.4; m.needsUpdate = true; }
          }
          // accent stones: by contract their node or material name says "accent"
          if ((/accent/i.test(o.name) || /accent/i.test((m as Material).name)) && !accents.includes(m)) accents.push(m);
          if ((o as InstancedMesh).isInstancedMesh) pave.push({ mesh: o as InstancedMesh, full: (o as InstancedMesh).count });
        });
        // real size in millimetres, lying naturally on the silk (the watch stands on its bracelet)
        const root = new Group(); root.add(piece); root.updateMatrixWorld(true);
        const size = new Box3().setFromObject(piece).getSize(new Vector3());
        if (Math.max(size.x, size.y, size.z) < 2) root.scale.setScalar(1000);
        // a watch lies open, its bracelet unclasped and laid out flat beside the other pieces (owner, 21 Dec 2026)
        const open = p.category in OPEN && unclasp(piece, OPEN[p.category]);
        if (open) root.updateMatrixWorld(true);
        const lying = open ? new Box3().setFromObject(piece).getSize(new Vector3()) : size;
        if (p.category === 'watch' && !open) {   // a watch without links stands on its bracelet
          let head: Object3D | undefined;
          piece.traverse(o => { if (o.name.replace(/_/g, ' ') === 'Watch head') head = o; });
          const loop = fitLoop(piece, head ? { up: head.getWorldPosition(new Vector3()) } : undefined);
          root.quaternion.setFromUnitVectors(loop.up.clone().normalize(), new Vector3(0, 1, 0));
        } else {
          const curve = open && OPEN[p.category] < 1;   // an open curve lies on its own plane
          if (p.category === 'necklace' || curve) root.quaternion.copy(layFlat(piece));
          const axes = [lying.x, lying.y, lying.z], thin = p.category === 'necklace' || curve ? 1 : axes.indexOf(Math.min(...axes));
          if (thin === 2) root.quaternion.setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
          else if (thin === 0) root.quaternion.setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2);
        }
        const spot = SPOT[p.category] ?? { x: 0, z: 0, turn: 0 };
        root.quaternion.premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), spot.turn));
        root.updateMatrixWorld(true);
        const box = new Box3().setFromObject(root), centre = box.getCenter(new Vector3());
        root.position.set(spot.x - centre.x, silkHeight(spot.x, spot.z) + 0.6 - box.min.y, spot.z - centre.z);
        table.add(root);
        loaded.set(p.code, { root, metals, accents, pave, stones });
        refresh();
      }
      if (!disposed) { setLoading(''); ready.current?.(); }
    })();

    // camera, showcase turn, drag / pinch / hand gestures
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // The set turns on the silk, so it is framed by its turning radius: the whole set fits a phone's width too.
    const SET_RADIUS = 124;   // the open watch reaches about 100 mm either side of the centre, 74 mm in front of it
    let fitDistance = 560;
    let yaw = 0, pitch = 0.72, distance = 560, targetYaw = 0, targetPitch = 0.72, targetDistance = 560, idleSince = performance.now();
    const touch = () => { idleSince = performance.now(); };
    api.current = {
      move: (x, y) => { targetYaw += x * Math.PI; targetPitch = Math.min(1.2, Math.max(0.2, targetPitch + y * Math.PI * 0.5)); touch(); },
      zoom: f => { targetDistance = Math.min(fitDistance * 1.6, Math.max(220, targetDistance / f)); touch(); },
      reset: () => { targetYaw = 0; targetPitch = 0.72; targetDistance = fitDistance; touch(); },
      refresh,
    };
    const pointers = new Map<number, { x: number; y: number }>(); let pinchFrom = 0;
    const down = (e: PointerEvent) => { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); touch(); };
    const moveP = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId); if (!prev) return;
      if (pointers.size === 1) api.current!.move((e.clientX - prev.x) / canvas.clientWidth, (e.clientY - prev.y) / canvas.clientHeight);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchFrom) api.current!.zoom(d / pinchFrom); pinchFrom = d;
      }
    };
    const up = (e: PointerEvent) => { pointers.delete(e.pointerId); if (pointers.size < 2) pinchFrom = 0; };
    const wheel = (e: WheelEvent) => { e.preventDefault(); api.current!.zoom(Math.exp(-e.deltaY * 0.0012)); };
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', moveP); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', wheel, { passive: false });

    // performance governor: hold 30 fps by thinning the pavé first, then the pixel ratio
    let avg = 16, level = 0, checkAt = performance.now() + 2500, last = performance.now();
    const govern = (now: number) => {
      avg += ((now - last) - avg) * 0.05; last = now;
      if (now < checkAt) return; checkAt = now + 2000;
      if (avg > 34 && level < 4) {
        level++;
        const keep = [1, 0.6, 0.4, 0.25, 0.25][level];
        for (const item of loaded.values()) for (const p of item.pave) p.mesh.count = Math.max(1, Math.round(p.full * keep));
        if (level === 4) renderer.setPixelRatio(1);
      }
    };
    // Glints: the brightest facet flashes bloom a little, as stones sparkle in a photograph; the first thing given up
    // on a slow phone (the governor below).
    const composer = new EffectComposer(renderer); disposables.push(composer);
    composer.addPass(new RenderPass(scene, camera));
    const glint = new UnrealBloomPass(new Vector2(256, 256), 0.42, 0.3, 0.86); composer.addPass(glint);
    composer.addPass(new OutputPass());
    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return;
      renderer.setPixelRatio(level >= 4 ? 1 : Math.min(2, devicePixelRatio)); renderer.setSize(w, h, false);
      composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      const halfH = Math.tan((camera.fov * Math.PI) / 360), next = Math.max(430, SET_RADIUS / Math.min(halfH, halfH * camera.aspect));
      if (targetDistance === fitDistance) { targetDistance = next; if (distance === fitDistance) distance = next; }
      fitDistance = next;
    };
    const observer = new ResizeObserver(resize); observer.observe(el); resize();
    const loop = (now: number) => {
      if (disposed) return; frame = requestAnimationFrame(loop);
      if (document.hidden) return;
      govern(now);
      if (!reduced && now - idleSince > 4000) targetYaw += 0.0026;            // slow showcase turn when left alone
      const k = 0.12; yaw += (targetYaw - yaw) * k; pitch += (targetPitch - pitch) * k; distance += (targetDistance - distance) * k;
      table.rotation.y = yaw;
      camera.position.set(0, Math.sin(pitch) * distance, Math.cos(pitch) * distance); camera.lookAt(0, 12, 10);
      if (level >= 2) renderer.render(scene, camera); else composer.render();
    };
    frame = requestAnimationFrame(loop);
    return () => {
      disposed = true; tone.current = null; cancelAnimationFrame(frame); observer.disconnect();
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', moveP); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up); canvas.removeEventListener('wheel', wheel);
      scene.traverse((o: Object3D) => { const m = o as Mesh; if (m.isMesh) { m.geometry?.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => x?.dispose()); } });
      disposables.forEach(d => d.dispose()); api.current = null;
    };
  }, [key]);

  // configuration changes recolour live (no reload)
  useEffect(() => { api.current?.refresh(); }, [pieces]);

  return (
    <div ref={host} className="relative h-full w-full" data-collection-scene>
      <canvas ref={canvasRef} className="block h-full w-full touch-none" aria-label="The collection in 3D. Drag to turn, pinch to zoom." />
      {/* a studio vignette: the edges of the silk fall softly into shadow, so the eye goes to the pieces */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse 72% 66% at 50% 52%, transparent 55%, rgba(0,0,0,0.38) 100%)' }} />
      {loading && <p role="status" data-viewer-loading className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-3 py-1 text-[11px] text-white">{loading}</p>}
    </div>
  );
}
