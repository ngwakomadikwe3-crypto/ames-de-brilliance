'use client';
// A collection as one live 3D boutique display on the visitor's chosen silk (emerald by default): an open velvet-lined
// jewellery case whose lid lifts as the set arrives, and in it the real design GLBs (the same files as the catalogue),
// each on its own stand (boutique-stands: the necklace on a neck form, the watch round a pillow, the bracelet down a
// cone, the earrings pinned to a plaque), every stone sparkling as the Chat's diamond does (diamond-sparkle), still
// until the visitor turns it. Metal and accent choices recolour every piece live. Pieces load heaviest-first (necklace,
// earrings, bracelet, watch) and appear as they arrive. Under 30 fps the scene thins the pavé (instanced stones)
// before it would ever drop frames further. Any failure hands back to the stills (onFallback): never a broken view.
import { useEffect, useRef, useState } from 'react';
import {
  ACESFilmicToneMapping, Box3, CanvasTexture, MeshBasicMaterial, ShadowMaterial, SpotLight, Color, DirectionalLight, Group, HalfFloatType, HemisphereLight, InstancedMesh, Mesh, MeshPhysicalMaterial, MeshStandardMaterial,
  PCFSoftShadowMap, PerspectiveCamera, Raycaster, PlaneGeometry, PMREMGenerator, Quaternion, Scene, SRGBColorSpace, Vector3, WebGLRenderTarget, WebGLRenderer, type Material, type Object3D, type ShaderMaterial,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Vector2 } from 'three';
import { dress, STONE_COLOURS } from '../lib/ar/jewel-dress';
import { createMetalStudioEnvironment } from '../lib/metal-studio-env';
import { buildCase, CASE, CASE_COLOURS, caseMaterials, ringCushion, SILK_CASE, STAND_SPOT, standFor, toneCase } from '../lib/boutique-stands';
import { useCaseColour } from './CasePreference';
import { arrangeTray, layOpen } from '../lib/unclasp';
import { easeSparkle, sparkleMaterial, sparkleStudio, type Sparkle } from '../lib/diamond-sparkle';
import { LOAD_ORDER } from '../lib/collections';
import type { Trace } from '../lib/trace-collection';
import { deviceLevel } from '../lib/device-level';
import { useSilk, type Background } from './SilkPreference';

/** Whether a turn of the wheel over the case belongs to the page: rolling down with nothing zoomed, or up while the page is scrolled. */
export function wheelIsForThePage(el: HTMLElement, deltaY: number, whole: boolean) {
  if (!whole) return false; if (deltaY > 0) return true;
  for (let p = el.parentElement; p; p = p.parentElement) if (p.scrollTop > 2) return true;
  return false;
}


export type Handed = { yaw: number; pitch: number; zoom: number };
export type CaseRemote = { current: { turn: (x: number, y: number) => void; zoom: (f: number) => void } | null };

/** allStones: the set's stone colours every stone of the piece (a Boutique piece in a customer's creation), not only its accents. */
export interface ScenePiece { code: string; category: string; glb: string; metal: string; accent: string; included: boolean; allStones?: boolean }

// Metal colours (sRGB): the alloy's own reflectance, as the house's PBR library uses it.
export const METAL_COLOURS: Record<string, string> = {
  '925 silver, rhodium plated': '#f6f8fc', '18k white gold': '#eadfca', '18k yellow gold': '#ffcd6b', '18k rose gold': '#f3b69c', Platinum: '#bfc2c6',
};
export const ACCENT_COLOURS = STONE_COLOURS;

// A piece with no stand of its own (an unusual model) lies on the case's velvet floor here, in millimetres
// (x right, z toward the viewer); the stands themselves stand at STAND_SPOT.
const SPOT: Record<string, { x: number; z: number; turn: number }> = {
  necklace: { x: 0, z: -40, turn: 0 }, earrings: { x: -122, z: -18, turn: 0.35 }, bracelet: { x: 122, z: -18, turn: -0.4 }, watch: { x: 0, z: 62, turn: 0.08 },
  ring: { x: -118, z: 66, turn: -0.2 },
};
/** The case stands on the ground, whose only trace is its shadow on the silk photograph. */
const CASE_Y = 0;
// The 3D cloth in each background colour, taken from the satin photos the app uses for that background.
const SILK_TONES: Record<Background, { backdrop: string; cloth: string; sheen: string; sky: string; ground: string }> = {
  Emerald: { backdrop: '#062a21', cloth: '#063526', sheen: '#2f9e76', sky: '#e9fff6', ground: '#0b3328' },
  Burgundy: { backdrop: '#2a0b15', cloth: '#3d1322', sheen: '#a3405f', sky: '#fff0f3', ground: '#33101c' },
  Pink: { backdrop: '#7d0b4a', cloth: '#a8106a', sheen: '#ff6fb8', sky: '#fff0f6', ground: '#9b0f5c' },
  Sapphire: { backdrop: '#04112e', cloth: '#07204f', sheen: '#4a86d4', sky: '#eef4ff', ground: '#0a1f45' },
  Dark: { backdrop: '#141517', cloth: '#1e2023', sheen: '#6d7178', sky: '#f2f2f2', ground: '#1a1b1e' },
  White: { backdrop: '#cbc9c5', cloth: '#dcdad6', sheen: '#ffffff', sky: '#ffffff', ground: '#b9b6b1' },
};
export default function CollectionScene({ pieces, onFallback, onReady, unclasped = false, onFocus, photograph = false, onDeveloping, remote, handed, onHandled }: { pieces: ScenePiece[]; onFallback: (why: string) => void; onReady?: () => void; /** the stage's + and − buttons, and a drag begun on the photograph, work the case through this */ remote?: CaseRemote; /** the visitor has turned or zoomed the case: the stage clears its words away */ onHandled?: () => void; /** what the visitor had already done on the photograph while this was loading */ handed?: { current: Handed | null }; /** every piece laid open in the tray, not on its stand */ unclasped?: boolean;
  /** the piece the visitor is looking closer at (hover, or a tap on a phone), or null */ onFocus?: (code: string | null) => void;
  /** develop the set, as it stands now, into a light-traced photograph (lib/trace-collection) */ photograph?: boolean;
  /** how far the photograph has developed, 0..1; null when there is none (off, or it could not be made) */ onDeveloping?: (f: number | null) => void }) {
  const host = useRef<HTMLDivElement>(null), canvasRef = useRef<HTMLCanvasElement>(null);
  const live = useRef(pieces); live.current = pieces;
  const api = useRef<{ move: (x: number, y: number) => void; zoom: (f: number, x?: number, y?: number) => void; reset: () => void; /** be there already, with no travel */ settle: () => void; refresh: () => void; photograph: (on: boolean) => void } | null>(null);
  const developing = useRef(onDeveloping); useEffect(() => { developing.current = onDeveloping; }, [onDeveloping]);
  const wantPhoto = useRef(photograph); useEffect(() => { wantPhoto.current = photograph; }, [photograph]);
  const [loading, setLoading] = useState('');
  const fallback = useRef(onFallback); fallback.current = onFallback;
  const ready = useRef(onReady); useEffect(() => { ready.current = onReady; }, [onReady]);
  const handledRef = useRef(onHandled); useEffect(() => { handledRef.current = onHandled; }, [onHandled]);
  const handedRef = useRef(handed), remoteRef = useRef(remote);
  const key = pieces.map(p => p.code + p.glb).join('|');
  const silk = useSilk();
  const silkNow = useRef(silk); silkNow.current = silk;
  const caseColour = useCaseColour();
  const onFocusRef = useRef(onFocus); useEffect(() => { onFocusRef.current = onFocus; }, [onFocus]);
  const caseNow = useRef(caseColour);
  const tone = useRef<((b: Background) => void) | null>(null);
  useEffect(() => { caseNow.current = caseColour; tone.current?.(silk); }, [silk, caseColour]);

  useEffect(() => {
    const canvas = canvasRef.current, el = host.current;
    if (!canvas || !el) return;
    let renderer: WebGLRenderer;
    // development only: the canvas keeps its last frame, so the browser checks can read the picture straight from it
    try { renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: process.env.NODE_ENV === 'development' }); }
    catch { fallback.current('WebGL unavailable'); return; }
    let disposed = false, frame = 0;
    const disposables: { dispose: () => void }[] = [renderer];
    // filmic, with the contrast the photographs have (three's AgX has no contrast look, and greys deep velvet)
    renderer.outputColorSpace = SRGBColorSpace; renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFSoftShadowMap;
    // no painted backdrop: the case stands on the page's own silk photograph, as the photographs do, keeping its shadow
    const scene = new Scene();
    const camera = new PerspectiveCamera(30, 1, 5, 5000);
    const silkMat = new ShadowMaterial({ opacity: 0.5, color: '#000000' }); silkMat.name = 'AMES silk';   // only the shadow (the photographs' shadow catcher)
    const pmrem = new PMREMGenerator(renderer); disposables.push(pmrem);
    new HDRLoader().load('/ames-engine/environments/jewellery-tent-v3.hdr', hdr => {
      if (disposed) return; const env = pmrem.fromEquirectangular(hdr); hdr.dispose(); scene.environment = env.texture; disposables.push(env);
    });
    const metalStudio = createMetalStudioEnvironment(renderer); disposables.push(metalStudio);
    // Polished metal as a jeweller photographs it (owner, 21 Dec 2026: "they look plastic"): a light tent of mid-grey
    // walls and white softboxes, so the polish shows crisp light and dark bands instead of one flat grey.
    // brighter walls than a dark studio (a white-gold band mostly mirrors the room), the softboxes as before
    const polish = createMetalStudioEnvironment(renderer, 0.6, '#4a5158'); disposables.push(polish);
    const hemi = new HemisphereLight('#e9fff6', '#0b3328', 0.13);   // little fill: shape comes from light and shade scene.add(hemi);
    const key = new DirectionalLight('#fff7ec', 1.7); key.position.set(-180, 420, 260); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 3; key.shadow.bias = -0.0004;   // tighter, so each piece sits on its stand
    Object.assign(key.shadow.camera, { left: -340, right: 340, top: 340, bottom: -340, near: 50, far: 1500 }); scene.add(key);
    const rim = new DirectionalLight('#ffffff', 1.4); rim.position.set(260, 160, -320); scene.add(rim);   // a light from behind: bright edges on every piece
    // the window light: a warm spot pooled on the case, the silk around it falling into shadow, as a lit boutique window
    const pool = new SpotLight('#fff3e2', 2.4, 0, 0.42, 0.75, 0); pool.position.set(140, 640, 460); pool.target.position.set(0, 40, 0);
    pool.castShadow = true; pool.shadow.mapSize.set(1024, 1024); pool.shadow.radius = 4; pool.shadow.bias = -0.0005; scene.add(pool, pool.target);

    // the ground: flat and invisible, catching only the case's shadow on the silk photograph behind
    const silkGeo = new PlaneGeometry(1600, 1600, 1, 1); silkGeo.rotateX(-Math.PI / 2);
    const silk = new Mesh(silkGeo, silkMat); silk.receiveShadow = true; scene.add(silk); disposables.push(silkGeo, silkMat);
    // The cloth, backdrop and fill light follow the background the visitor chose, live.
    // the case: lacquer outside, velvet inside and on every stand, a satin lining in the lid with the house mark
    const caseMats = caseMaterials(); if (unclasped) caseMats.markAt = 0.4;   // no neck form in front of it: lower, where it is seen whole from above
    disposables.push(caseMats.velvet, caseMats.shell, caseMats.lining, caseMats.liningMap);
    tone.current = (b: Background) => {
      const t = SILK_TONES[b] ?? SILK_TONES.Emerald;
      void t;
      hemi.color.set(t.sky); hemi.groundColor.set(t.ground);
      toneCase(caseMats, CASE_COLOURS[caseNow.current ?? SILK_CASE[b] ?? 'Ruby']);
    };
    tone.current(silkNow.current);

    // where it stands: a soft pool of shadow under the case and turning with it, so it rests on the silk and never hangs in the air
    const dark = document.createElement('canvas'); dark.width = 256; dark.height = 160;
    { const c = dark.getContext('2d')!; c.filter = 'blur(20px)'; c.fillStyle = 'rgba(0,0,0,0.85)'; c.fillRect(44, 44, 168, 72); }
    const poolMap = new CanvasTexture(dark), ground = new Mesh(new PlaneGeometry(CASE.w * 1.5, CASE.d * 2.05), new MeshBasicMaterial({ map: poolMap, transparent: true, depthWrite: false, opacity: 0.8 }));
    ground.name = 'Ground shadow'; ground.rotation.order = 'YXZ'; ground.rotation.x = -Math.PI / 2; ground.position.y = CASE_Y - 0.6; ground.layers.enable(1); scene.add(ground); disposables.push(ground.geometry, ground.material as MeshBasicMaterial, poolMap);
    const table = new Group(); table.position.y = CASE_Y; scene.add(table);   // the case and its stands turn as one
    const box = buildCase(caseMats); table.add(box.group);
    // every case has its ring cushion, empty unless the set has a ring (owner, 21 Dec 2026: "no placeholder for rings")
    const cushion = ringCushion(caseMats.velvet), ringAt = STAND_SPOT.ring;
    cushion.position.set(ringAt.x, CASE.floor, ringAt.z); cushion.rotation.y = ringAt.turn; table.add(cushion);
    const studio = sparkleStudio(); disposables.push(studio);
    const sparkles = new Set<Sparkle>();
    const plainStones = process.env.NODE_ENV === 'development' && (() => { try { return localStorage.getItem('ames-qa-plain-stones') === '1'; } catch { return false; } })();
    let lidFrom = 0;   // when the lid began to lift (0: still shut)
    let awakeUntil = performance.now() + 1500; const wake = (ms = 400) => { awakeUntil = Math.max(awakeUntil, performance.now() + ms); };   // something changed: keep drawing a moment
    type Tint = { color: Color };
    const loaded = new Map<string, { root: Group; metals: MeshStandardMaterial[]; accents: Tint[]; stones: { m: Tint; own: string }[] }>();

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

    // every piece to its own clear velvet, the ring with its cushion (lib/unclasp, arrangeTray)
    const dressTray = () => {
      const items = live.current.flatMap(p => { const item = loaded.get(p.code); return item ? [{ category: p.category, root: item.root as Object3D }] : []; }), ring = items.find(i => i.category === 'ring');
      const gap = arrangeTray([...items.filter(i => i !== ring), { category: 'ring', root: cushion }], !!live.current.find(p => p.category === 'ring'));
      if (ring) { ring.root.position.x = cushion.position.x; ring.root.position.z = cushion.position.z; ring.root.rotation.y = cushion.rotation.y; }
      if (process.env.NODE_ENV === 'development') console.log('TRAY gap', gap, 'mm', items.length, 'pieces');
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
        // Every stone sparkles as the Chat's floating diamond does (owner, 21 Dec 2026: "real sparkle"): ray-traced
        // refraction inside its own facets, lit by a small jeweller's studio, so no stone shows the velvet through it.
        const gems = dress(piece, metalStudio.texture);
        const stones: { m: Tint; own: string }[] = [];
        const metals: MeshStandardMaterial[] = [], accents: Tint[] = [];
        piece.traverse(o => {
          const mesh = o as Mesh; if (!mesh.isMesh) return;
          mesh.castShadow = true; mesh.receiveShadow = true;
          const was = mesh.material as MeshPhysicalMaterial;
          const hsl = was.color.getHSL({ h: 0, s: 0, l: 0 }), clear = hsl.s < 0.18 && hsl.l > 0.55;   // a colourless stone: a diamond's white body, never grey
          if (gems.includes(was)) { mesh.userData.ames_stone = true; mesh.userData.ames_body = clear ? '#ffffff' : '#' + was.color.getHexString(); }   // the photographs dress every stone as a stone, however it is drawn here
          const spark = gems.includes(was) && !plainStones ? sparkleMaterial(mesh.geometry, studio, clear ? new Color('#ffffff') : was.color, (o as InstancedMesh).isInstancedMesh === true) : null;
          if (gems.includes(was) && !spark) {   // a stone that is not a simple cut (or the development check): mirror facets
            was.transmission = 0; was.metalness = 1; was.roughness = 0; was.envMap = polish.texture; was.envMapIntensity = 2.6; was.flatShading = true; was.needsUpdate = true;
            stones.push({ m: was, own: '#' + was.color.getHexString() }); if (/accent/i.test(o.name) || /accent/i.test(was.name)) accents.push(was);
            return;
          }
          if (spark) {
            spark.name = was.name; mesh.material = spark; sparkles.add(spark); mesh.castShadow = false;
            stones.push({ m: spark, own: '#' + was.color.getHexString() });
            if ((/accent/i.test(o.name) || /accent/i.test(was.name))) accents.push(spark);
            return;
          }
          const m = mesh.material as MeshStandardMaterial;
          if (m.metalness >= 0.9 && !metals.includes(m) && !gems.includes(m as MeshPhysicalMaterial)) {   // stones are mirror-finished too: not metal
            metals.push(m);
            // Mirror-polished metal (a bangle, a watch case, a pavé dial) takes the bright light tent: in the softbox
            // studio it mirrors the dark around the boxes and reads as black chrome beside the brushed links.
            if (m.roughness < 0.3) { m.envMap = polish.texture; m.envMapIntensity = 1.7; m.roughness = Math.min(m.roughness, 0.06); m.needsUpdate = true; }   // the light tent: crisp polish (21 Dec 2026)
            else { m.envMap = polish.texture; m.envMapIntensity = 1.4; m.needsUpdate = true; }   // brushed links too: soft bands, not flat white
            // A dial is a flat plate under the pavé: satin, so it stays bright from every angle as the set turns.
            if (/dial/i.test(m.name)) { m.roughness = 0.5; m.envMapIntensity = 1.4; m.needsUpdate = true; }
          }
          // accent stones: by contract their node or material name says "accent"
          if ((/accent/i.test(o.name) || /accent/i.test((m as Material).name)) && !accents.includes(m)) accents.push(m);
        });
        // real size in millimetres, each piece on its own stand in the case (closed, as a jeweller dresses a window)
        const scaled = new Group(); scaled.add(piece); scaled.updateMatrixWorld(true);
        const size = new Box3().setFromObject(piece).getSize(new Vector3());
        if (Math.max(size.x, size.y, size.z) < 2) { scaled.scale.setScalar(1000); scaled.updateMatrixWorld(true); }
        // unclasped, what has a clasp lies open on the velvet; the ring keeps its cushion and the earrings their plaque
        let root = unclasped && !['ring', 'earrings'].includes(p.category) ? null : standFor(p.category, scaled, caseMats.velvet);
        if (unclasped) { root ??= layOpen(scaled, p.category); root.position.y += CASE.floor; }
        else if (root) { const at = STAND_SPOT[p.category] ?? { x: 0, z: 0, turn: 0 }; root.position.set(at.x, CASE.floor, at.z); root.rotation.y = at.turn; }
        else {   // no stand fits: laid on the velvet floor, on its thinnest side
          root = new Group(); root.add(scaled);
          const lying = new Box3().setFromObject(scaled).getSize(new Vector3()), axes = [lying.x, lying.y, lying.z], thin = axes.indexOf(Math.min(...axes));
          if (thin === 2) root.quaternion.setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
          else if (thin === 0) root.quaternion.setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2);
          const spot = SPOT[p.category] ?? { x: 0, z: 0, turn: 0 };
          root.quaternion.premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), spot.turn));
          root.updateMatrixWorld(true);
          const lay = new Box3().setFromObject(root), centre = lay.getCenter(new Vector3());
          root.position.set(spot.x - centre.x, CASE.floor + 0.4 - lay.min.y, spot.z - centre.z);
        }
        // compile the piece's shaders (the diamond's is large) off the main thread before it appears, so the page never stalls
        root.name = `AMES piece ${p.code} ${p.category}`;   // the photographs find each piece by this name (its hotspot)
        root.updateMatrixWorld(true);   // not in the scene yet: compiled with the scene's lights, then set in the case
        try { await renderer.compileAsync(root, camera, scene); } catch { /* compiled on first draw instead */ }
        if (disposed) return;
        table.add(root);
        loaded.set(p.code, { root, metals, accents, stones });
        if (unclasped) dressTray();
        refresh(); wake();
      }
      if (!disposed && deviceLevel() !== 'full') easeSparkle(sparkles, 3);
      if (!disposed) {
        setLoading('');
        const h = handedRef.current?.current;   // begun on the photograph: the lid is already open, and the turn and zoom carry over
        if (h) { lidFrom = 1; if (h.yaw || h.pitch) api.current?.move(h.yaw, h.pitch); if (h.zoom !== 1) api.current?.zoom(h.zoom); api.current?.settle(); handedRef.current!.current = null; }
        requestAnimationFrame(() => requestAnimationFrame(() => {
          if (disposed) return;
          if (remoteRef.current) remoteRef.current.current = { turn: (x, y) => api.current?.move(x, y), zoom: f => api.current?.zoom(f) };
          ready.current?.();
        }));
        if (!lidFrom) lidFrom = performance.now(); if (wantPhoto.current) api.current?.photograph(true); }
    })();

    // camera, showcase turn, drag / pinch / hand gestures
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches, started = performance.now();
    // The case sways toward the visitor, so it is framed by its own size: the whole case, lid open, fits a phone's width too.
    const SET_RADIUS = 224;   // half the case's width; the open lid rises about 230 mm behind
    const SET_HALF_HEIGHT = 212;   // from the case's front edge to the top of the open lid, about the frame's centre
    let lookY = 112;               // aimed higher on a wide screen, where the whole open lid must show
    const PITCH = unclasped ? 0.74 : 0.5;   // laid open, it is looked down into, as over a jeweller's tray
          // a little above the counter, looking into the case
    let fitDistance = 760;
    let yaw = 0, pitch = PITCH, distance = 760, targetYaw = 0, targetPitch = PITCH, targetDistance = 760;
    // Development only: the arranged set as one glTF in metres, for the collection photographs (scripts/blender/
    // collection_photo.py). The case faces the camera with its lid open; stones carry their name and colour.
    const exportHost = window as unknown as { __amesExport?: () => Promise<string> };
    if (process.env.NODE_ENV === 'development') exportHost.__amesExport = async () => {
      const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
      yaw = targetYaw = 0; table.rotation.y = 0; box.lid.rotation.x = -CASE.open; lidFrom = 1;
      const swaps: [Mesh, Material][] = [];
      scene.traverse(o => { const m = o as Mesh; const mat = m.isMesh ? (m.material as Material & { color?: Color }) : null;
        if (mat && (mat as ShaderMaterial).isShaderMaterial) { swaps.push([m, mat]); m.material = new MeshStandardMaterial({ name: mat.name || 'AMES stone', color: (mat.color ?? new Color('#ffffff')).clone() }); m.userData.ames_stone = true; } });
      const root = new Group(); root.scale.setScalar(0.001); const kids = [silk, table];
      const cam = camera.clone(); cam.name = 'AMES camera'; root.add(...kids, cam); root.updateMatrixWorld(true);
      try {
        const glb = await new GLTFExporter().parseAsync(root, { binary: true }) as ArrayBuffer;
        let bin = ''; const bytes = new Uint8Array(glb); for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        return btoa(bin);
      } finally { scene.add(...kids); for (const [m, mat] of swaps) m.material = mat; }
    };
    // The photograph (owner, 22 Dec 2026): the view freezes where it stands, the live canvas keeps only the case's
    // shadow on the silk, and the light-traced still develops over it.
    let traced: Trace | null = null, tracing = 0, frozen = false;
    const photograph = async (on: boolean) => {
      const run = ++tracing; traced?.stop(); traced = null;
      if (!on) { frozen = false; camera.layers.set(0); wake(); developing.current?.(null); return; }
      if (loaded.size < live.current.length || !lidFrom) return;   // not set out yet: called again once it is
      frozen = true; setFocus(null); targetYaw = yaw; targetPitch = pitch; targetDistance = distance;
      box.lid.rotation.x = -CASE.open; lidFrom = 1; table.updateMatrixWorld(true); camera.updateMatrixWorld(true);
      developing.current?.(0);
      try {
        const { traceCollection } = await import('../lib/trace-collection');
        if (run !== tracing || disposed) return;
        const t = await traceCollection({ table, camera, width: el.clientWidth, height: el.clientHeight, pixelRatio: renderer.getPixelRatio(), velvet: caseMats.velvet, shell: caseMats.shell },
          f => { if (run === tracing) developing.current?.(f); });
        if (run !== tracing || disposed) { t.stop(); return; }
        traced = t; el.insertBefore(t.canvas, canvas.nextSibling);
        silk.layers.enable(1); camera.layers.set(1); wake();   // the live view: only the shadow under the photograph
      } catch (e) {
        console.warn('AMES photograph could not be made', e);
        if (run === tracing) { frozen = false; camera.layers.set(0); developing.current?.(null); }
      }
    };
    disposables.push({ dispose: () => { tracing++; traced?.stop(); } });
    api.current = {
      move: (x, y) => { if (!turned) handledRef.current?.(); turned = true; stay(); targetYaw += x * Math.PI; targetPitch = Math.min(1.2, Math.max(0.2, targetPitch + y * Math.PI * 0.5)); },
      zoom: (f, x, y) => {
        // from where the eye now is, a piece it had drawn in to included, so the first notch always answers
        const fresh = performance.now() > quietUntil; stay();
        if (f > 1 && x !== undefined && fresh) { const at = placeAt(x, y!); if (at) closeOn.copy(at); }   // chosen once for each zoom, so the view never slides about under it
        targetDistance = Math.min(fitDistance * 1.15, Math.max(150, targetDistance / f)); if (!turned) handledRef.current?.(); turned = true; quietUntil = performance.now() + 500;
      },
      reset: () => { targetYaw = 0; targetPitch = PITCH; targetDistance = fitDistance; },
      settle: () => { yaw = targetYaw; pitch = targetPitch; distance = targetDistance; },
      refresh: () => { refresh(); wake(); }, photograph: on => { void photograph(on); wake(); },
    };
    // Looking closer (owner, 21 Dec 2026: "whichever piece is hovered over maximises so it can be seen"): the piece under
    // the mouse, or the one a finger taps, draws the camera in to it; off every piece, or a second tap, eases back.
    const ray = new Raycaster(), ndc = new Vector2();
    // zooming goes to the place under the mouse or between the fingers, held on the case so it stays put as the case turns
    let turned = false, quietUntil = 0; const closeOn = new Vector3();
    const placeAt = (x: number, y: number) => {
      const r = canvas.getBoundingClientRect(); ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObject(table, true)[0]; return hit ? table.worldToLocal(hit.point.clone()) : null;
    };
    let focus: { code: string; local: Vector3; size: number } | null = null, focusMix = 0, lastPick = 0, drawnAt = performance.now();
    const look = new Vector3(0, 112, 0), aim = new Vector3(), held = new Vector3();
    const pick = (x: number, y: number) => {
      const r = canvas.getBoundingClientRect(); ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
      const roots = [...loaded.entries()].filter(([, v]) => v.root.visible && v.root.parent);
      const hit = ray.intersectObjects(roots.map(([, v]) => v.root), true).find(h => (h.object as Mesh).material !== caseMats.velvet);
      if (!hit) return null;
      let o: Object3D | null = hit.object; while (o && !roots.some(([, v]) => v.root === o)) o = o.parent;
      return roots.find(([, v]) => v.root === o)?.[0] ?? null;
    };
    // taking hold of the case during a close look keeps the view exactly where it is
    const stay = () => { if (!focus) return; targetDistance = distance = camera.position.distanceTo(look); closeOn.copy(focus.local); setFocus(null); focusMix = 0; };
    const setFocus = (code: string | null) => {
      if ((focus?.code ?? null) === code) return;
      if (!code) { focus = null; onFocusRef.current?.(null); return; }
      const item = loaded.get(code)!; const jewels = new Box3();
      item.root.traverse(o => { const m = o as Mesh; if (m.isMesh && m.material !== caseMats.velvet) jewels.expandByObject(m); });
      const centre = jewels.getCenter(new Vector3()); focus = { code, local: table.worldToLocal(centre), size: jewels.getSize(new Vector3()).length() };
      onFocusRef.current?.(code);
    };
    let downAt: { x: number; y: number } | null = null;
    const pointers = new Map<number, { x: number; y: number }>(); let pinchFrom = 0;
    // touching a developed photograph gives the case back to the hand: the picture steps aside and the drag carries on
    const thaw = () => { if (frozen) developing.current?.(null); };
    const down = (e: PointerEvent) => { downIn(e); };
    const downIn = (e: PointerEvent) => { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); downAt = { x: e.clientX, y: e.clientY }; };
    const moveP = (e: PointerEvent) => {
      if (frozen) { if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 6) thaw(); return; }
      if (e.pointerType === 'mouse' && !pointers.size && performance.now() - lastPick > 90) { lastPick = performance.now(); canvas.style.cursor = pick(e.clientX, e.clientY) ? 'zoom-in' : 'grab'; }
      const prev = pointers.get(e.pointerId); if (!prev) return;
      if (pointers.size === 1 && downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 5) api.current!.move((e.clientX - prev.x) / canvas.clientWidth, (e.clientY - prev.y) / canvas.clientHeight);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchFrom) api.current!.zoom(d / pinchFrom, (a.x + b.x) / 2, (a.y + b.y) / 2); pinchFrom = d;
      }
    };
    const up = (e: PointerEvent) => {
      // a tap or a click (no drag) looks closer at the piece tapped; a tap off every piece, or on it again, steps back
      if (e.type === 'pointerup' && downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 8 && pointers.size === 1 && !frozen) {
        const code = pick(e.clientX, e.clientY); setFocus(code === focus?.code ? null : code);
      }
      pointers.delete(e.pointerId); if (pointers.size < 2) pinchFrom = 0; if (!pointers.size) downAt = null;
    };
    const wheel = (e: WheelEvent) => {
      // the wheel zooms, but never traps the page: rolled down with the whole case in view, it scrolls on
      if (!e.ctrlKey && wheelIsForThePage(canvas, e.deltaY, targetDistance >= fitDistance * 0.99 && !focus)) return;
      e.preventDefault(); if (frozen) thaw();
      api.current!.zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * (e.ctrlKey ? 0.01 : 0.0022)), e.clientX, e.clientY);
    };
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', moveP); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', wheel, { passive: false });

    // Quality never wears away (owner, 23 Dec 2026: "why do the stones and jewelry keep losing quality?"). A governor used
    // to thin the pavé, then the sharpness, at any stutter, and never gave them back; and the case was drawn sixty times a
    // second while nothing moved, which heats a phone until it stutters. Now: at rest, one frame at full quality and then
    // quiet; in the hand, a lighter picture only if this device needs it; and no stone is ever left out.
    let lightness = 0, avg = 16, calm = 0, movingSince = 0, last = 0, drawn = 0, settledAt = 0;
    const fullQuality = process.env.NODE_ENV === 'development' && (() => { try { return localStorage.getItem('ames-qa-full-quality') === '1'; } catch { return false; } })();
    const govern = (now: number) => {   // measured only while it is really turning: loading, a hidden page and rest say nothing about the device
      const gap = now - last; last = now;
      if (!movingSince) { movingSince = now; avg = 16; calm = 0; return; }
      if (gap > 600 || now - movingSince < 500) return;
      avg += (gap - avg) * 0.08;
      if (avg > 34 && lightness < 2 && !fullQuality) { lightness++; avg = 20; movingSince = now; }
      else if (avg < 19 && lightness) { if (++calm > 240) { lightness--; calm = 0; movingSince = now; } } else calm = 0;
    };
    // No glow pass (owner, 22 Dec 2026: "why is it sparkling like this?"): a glow cannot tell a diamond from the lettering,
    // the hinges or polished metal, and lit them all. The stones' own shader makes their flashes. Four samples a pixel, so
    // a fine chain and small stones draw as clean lines, not white dots.
    const composer = new EffectComposer(renderer, new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 })); disposables.push(composer);
    composer.addPass(new RenderPass(scene, camera));
    // Contact shadows (ambient occlusion): where velvet meets velvet, a piece meets its stand, the tray meets its walls,
    // the soft dark a photograph has. A slow device goes without it only while the case is turning.
    const ao = new GTAOPass(scene, camera, 512, 512);
    ao.updateGtaoMaterial({ radius: 16, distanceExponent: 1.3, thickness: 8, scale: 1, samples: 12 }); ao.updatePdMaterial({ radius: 6, rings: 2, samples: 12 });
    composer.addPass(ao);
    const lighter = deviceLevel() !== 'full'; if (lighter) ao.enabled = false;   // a mid-range phone starts where it runs well (docs/supported-phones.md)
    composer.addPass(new OutputPass());
    let sharpness = 0;
    const draw = (moving: boolean) => {
      const light = moving ? lightness : 0, device = devicePixelRatio || 1;
      const want = lighter ? Math.min(1.5, device) : !moving ? Math.min(2.5, Math.max(1.5, device)) : Math.min(light === 2 ? 1.25 : light ? 1.5 : 2, device);
      if (want !== sharpness) {
        sharpness = want; renderer.setPixelRatio(want); renderer.setSize(el.clientWidth, el.clientHeight, false);
        composer.setPixelRatio(want); composer.setSize(el.clientWidth, el.clientHeight);
        if (process.env.NODE_ENV === 'development') el.dataset.sharpness = `${want}`;   // for the browser checks
      }
      ao.enabled = !lighter && !light;
      composer.render(); drawn = performance.now();
    };
    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return;
      camera.aspect = w / h; camera.updateProjectionMatrix();
      // wide enough for the case, and tall enough for the open lid on a wide, short screen
      const halfH = Math.tan((camera.fov * Math.PI) / 360), next = Math.max(470, SET_RADIUS / (halfH * camera.aspect), (unclasped ? 216 : SET_HALF_HEIGHT) / halfH);
      if (targetDistance === fitDistance) { targetDistance = next; if (distance === fitDistance) distance = next; }
      fitDistance = next; lookY = unclasped ? 112 : camera.aspect > 1.2 ? 136 : 112;
      sharpness = 0; draw(false); wake();   // sized and drawn again at once, so it is never stretched or blank
    };
    const observer = new ResizeObserver(resize); observer.observe(el); resize();
    let lastEye = 0;
    const loop = (now: number) => {
      if (disposed) return; frame = requestAnimationFrame(loop);
      if (document.hidden) return;
      if (frozen) { movingSince = 0; if (now < awakeUntil || now - drawn > 1000) draw(false); return; }   // held still under the photograph, which needs the graphics chip itself
      // The case moves only when it is moved (owner, 23 Dec 2026: "floats uncontrollably"): no sway, and no camera that follows the mouse.
      const step = Math.min(0.1, (now - drawnAt) / 1000); drawnAt = now; const eased = (rate: number) => 1 - Math.exp(-rate * step);   // the same on a slow phone and a fast screen
      // the lid lifts once the set is in (shut until then; at once for reduced motion), or after six seconds at most
      if (!lidFrom && now - started > 6000) lidFrom = now;
      const lift = lidFrom ? (reduced ? 1 : Math.min(1, (now - lidFrom) / 1700)) : 0;
      box.lid.rotation.x = -CASE.open * (lift * lift * (3 - 2 * lift));
      const k = eased(11); yaw += (targetYaw - yaw) * k; pitch += (targetPitch - pitch) * k; distance += (targetDistance - distance) * k;
      table.rotation.y = yaw; ground.rotation.y = yaw;
      if (process.env.NODE_ENV === 'development') { const v = `${Math.round((yaw * 180) / Math.PI)} ${(distance / fitDistance).toFixed(2)} ${look.toArray().map(Math.round).join()}`; if (el.dataset.view !== v) el.dataset.view = v; }   // for the browser checks
      focusMix += ((focus ? 1 : 0) - focusMix) * eased(6);
      if (focus) { aim.copy(focus.local); table.localToWorld(aim); } else {
        aim.set(0, lookY, 0);
        const near = Math.min(1, Math.max(0, (fitDistance - distance) / (fitDistance * 0.4)));   // the closer, the more it is about the place zoomed to
        if (near && closeOn.lengthSq()) aim.lerp(table.localToWorld(held.copy(closeOn)), near); else if (targetDistance >= fitDistance) closeOn.set(0, 0, 0);
      }
      look.lerp(aim, eased(7));
      const near = focus ? Math.min(fitDistance * 0.62, Math.max(150, focus.size * 3.2)) : distance, d = distance + (near - distance) * focusMix;
      camera.position.set(look.x, look.y + Math.sin(pitch) * d, look.z + Math.cos(pitch) * d); camera.lookAt(look);
      const eye = camera.position.x + camera.position.y * 3 + camera.position.z * 7 + look.x * 11 + look.y * 13 + yaw * 400 + box.lid.rotation.x * 300;
      const moving = Math.abs(eye - lastEye) > 0.02 || pointers.size > 0; lastEye = eye;
      if (moving) { govern(now); settledAt = now + 160; draw(true); return; }
      movingSince = 0;
      if (now < settledAt) return;
      // at rest: the full picture once, again while something is arriving or changing, and now and then in case
      if (settledAt || now < awakeUntil || loaded.size < live.current.length || now - drawn > 1500) { settledAt = 0; draw(false); }
    };
    frame = requestAnimationFrame(loop);
    return () => {
      disposed = true; tone.current = null; cancelAnimationFrame(frame); observer.disconnect();
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', moveP); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up); canvas.removeEventListener('wheel', wheel);
      scene.traverse((o: Object3D) => { const m = o as Mesh; if (m.isMesh) { m.geometry?.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => x?.dispose()); } });
      disposables.forEach(d => d.dispose()); api.current = null;
    };
  }, [key, unclasped]);

  // configuration changes recolour live (no reload)
  useEffect(() => { api.current?.refresh(); }, [pieces]);
  // a new photograph whenever what it shows changes: the case colour, a metal or stone, a piece in or out
  const look = pieces.map(p => [p.code, p.metal, p.accent, p.included].join(':')).join('|');
  useEffect(() => { api.current?.photograph(photograph); }, [photograph, key, unclasped, caseColour, look]);

  return (
    <div ref={host} className="relative h-full w-full" data-collection-scene>
      <canvas ref={canvasRef} className="block h-full w-full touch-none" aria-label="The collection in 3D. Drag to turn it all the way round, pinch or scroll to zoom." />
      {/* a studio vignette: the edges of the silk fall softly into shadow, so the eye goes to the pieces */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse 72% 66% at 50% 52%, transparent 55%, rgba(0,0,0,0.38) 100%)' }} />
      {loading && <p role="status" data-viewer-loading className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-3 py-1 text-[11px] text-white">{loading}</p>}
    </div>
  );
}
