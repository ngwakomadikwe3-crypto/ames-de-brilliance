'use client';
// HOUSEofAMES portrait try-on: earrings and necklaces on the customer's 3D portrait twin.
//
// The twin is the parametric head (MakeHuman CC0 mesh and targets) shaped by the customer's face scan, in the same HDR
// studio light as the jewellery: subsurface skin with pores and the scan's own tones, living eyes, groomed brows and
// lashes, a chosen hairstyle in their hair colour, lips with their own zone (ready for lipstick). It breathes, blinks,
// sways a little and moves its mouth now and then; when a piece goes on it smiles once, warmly, and settles into a
// pleased resting smile (tap the piece to see it again). Without a scan it is a neutral average face, never bald.
// Default screen: the stage, the name, one primary action, Customize.
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ACESFilmicToneMapping, AmbientLight, Box3, Color, DirectionalLight, Group, Matrix4, Mesh, Object3D, PCFSoftShadowMap,
  PMREMGenerator, PerspectiveCamera, Quaternion, Raycaster, RepeatWrapping, Scene, ShaderMaterial, SRGBColorSpace, TextureLoader, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { FaceLandmarker } from '@mediapipe/tasks-vision';
import { faceTrackingAssets } from '../lib/hand-tracking-assets';
import { dress, wornFrom } from '../lib/ar/jewel-dress';
import { createMetalStudioEnvironment } from '../lib/metal-studio-env';
import { loadPortraitHead, bakeIdentity, meshPointsMm, anchoredPoints, eyeCentres, LIP_ZONES_URL } from '../lib/portrait-head';
import { SKIN_ENV_YAW, portraitSkinV2, teethMaterial, tongueMaterial, lipBoxFrom, portraitEyeTextured, EYE_TEXTURE_URL, type ToneMap } from '../lib/portrait-materials';
import { growFeatures } from '../lib/portrait-features';
import { growHair, scalpRoots, HAIR_STYLES, type HairStyle } from '../lib/portrait-grooming';
import { FaceLife } from '../lib/portrait-life';
import { readTwin, saveFace, saveFacePrefs, deleteTwin, twinTones, harmonisedFaceTones, TWIN_EVENT, type FaceIdentity } from '../lib/twin-profile';
import { tunedWeights, FACE_TUNE, MEAN_PD_MM } from '../lib/twin-build';
import { eyeAndMouthDetails } from '../lib/portrait-eyes';
import { sanitizeWeights } from '../lib/portrait-weights';
import { FaceMirror } from '../lib/face-mirror';
import { flag } from '../lib/twin-flags';
import { blendRoom, type RoomBlend } from '../lib/room-blend';
import { estimateRoomLight } from '../lib/ar/room-light';
import FaceScan from './FaceScan';
import type { P3 } from '../lib/face-morph';

type V3 = [number, number, number];
export type BustAnchors = { earlobe_l: V3; earlobe_r: V3; eye_l: V3; eye_r: V3; neck: { centre: V3; half_width: number; half_depth: number }; neck_front: V3 };
const EARRING = /^earring[ _](left|right)$/i;
const AVERAGE: Record<string, number> = { 'id:base-afr-female': 1 / 6, 'id:base-afr-male': 1 / 6, 'id:base-asi-female': 1 / 6, 'id:base-asi-male': 1 / 6, 'id:base-cau-female': 1 / 6, 'id:base-cau-male': 1 / 6 };

/** Where the camera looks and how far it stands (mm, head frame). */
export function portraitFraming(category: string, a: BustAnchors) {
  if (category === 'set') return { target: new Vector3(0, a.neck.centre[1] + 5, 40), distance: 1050, yaw: 0.12, pitch: 0.03 };
  if (category === 'necklace' || category === 'pendant') return { target: new Vector3(0, a.neck.centre[1] - 25, 40), distance: 1000, yaw: 0.18, pitch: 0.03 };
  return { target: new Vector3(30, a.earlobe_l[1] - 5, 10), distance: 620, yaw: 0.78, pitch: 0.14 };
}
/** Each earring's origin (its stud) at a lobe, stones facing outward and a little forward. */
export function hangEarrings(piece: Object3D, a: BustAnchors) {
  const found: Object3D[] = []; piece.traverse(o => { if (EARRING.test(o.name)) found.push(o); });
  const pair = found.length ? found : [piece, piece.clone(true)], scale = found.length ? piece.scale.x : 1;
  return pair.slice(0, 2).map((earring, i) => {
    const left = found.length ? /left/i.test(earring.name) : i === 0, lobe = left ? a.earlobe_l : a.earlobe_r, side = left ? 1 : -1;
    const holder = new Group(); holder.name = `Earring at ${left ? 'left' : 'right'} lobe`;
    holder.position.set(lobe[0] + side * 1.6, lobe[1] + 1.5, lobe[2] + 2); holder.rotation.y = side * (Math.PI / 2 - 0.38); holder.scale.setScalar(scale);
    earring.removeFromParent(); earring.position.set(0, 0, 0); holder.add(earring);
    return holder;
  });
}
/** A necklace round the base of the neck: the worn loop opened to clear the neck, tilted onto the chest. */
export function setNecklace(piece: Object3D, a: BustAnchors) {
  piece.updateMatrixWorld(true);
  const box = new Box3().setFromObject(piece), half = (box.max.x - box.min.x) / 2;
  const holder = new Group(); holder.name = 'Necklace at the neck';
  holder.position.set(a.neck.centre[0], a.neck.centre[1] + 8, a.neck.centre[2] - 4); holder.rotation.x = -0.36;
  holder.scale.setScalar(Math.min(1.3, Math.max(0.75, (a.neck.half_width + 9) / Math.max(1, half)))); holder.add(piece);
  return holder;
}
/** Ear lobes and the neck from the fitted head (mm). */
function anchorsFrom(skin: P3[], lm: P3[], eyes: { left: P3; right: P3 }): BustAnchors {
  const eyeY = (eyes.left[1] + eyes.right[1]) / 2, eyeZ = (eyes.left[2] + eyes.right[2]) / 2;
  const lobe = (sign: number): V3 => {
    const ear = skin.filter(p => Math.sign(p[0]) === sign && p[1] > eyeY - 55 && p[1] < eyeY + 15 && p[2] < eyeZ - 45 && p[2] > eyeZ - 115);
    const outer = Math.max(...ear.map(p => Math.abs(p[0]))), rim = ear.filter(p => Math.abs(p[0]) > outer - 9);
    return rim.reduce((a, b) => (b[1] < a[1] ? b : a), rim[0] ?? [sign * 70, eyeY - 35, eyeZ - 75]) as V3;
  };
  const chinY = lm[152][1], ringY = chinY - 45, ring = skin.filter(p => Math.abs(p[1] - ringY) < 1.5 && Math.abs(p[0]) < 80);
  const xs = ring.map(p => p[0]), zs = ring.map(p => p[2]);
  const centre: V3 = [(Math.max(...xs) + Math.min(...xs)) / 2, ringY, (Math.max(...zs) + Math.min(...zs)) / 2];
  const front = skin.filter(p => Math.abs(p[0]) < 6 && Math.abs(p[1] - (ringY - 12)) < 2).reduce((a, b) => (b[2] > a[2] ? b : a), [0, ringY - 12, centre[2]] as P3);
  return { earlobe_l: lobe(1), earlobe_r: lobe(-1), eye_l: eyes.left, eye_r: eyes.right,
    neck: { centre, half_width: (Math.max(...xs) - Math.min(...xs)) / 2, half_depth: (Math.max(...zs) - Math.min(...zs)) / 2 }, neck_front: front as V3 };
}

export default function PortraitTryOn({ model, category, title, onClose, detachable, wearLabels, more, onLiveCamera }: {
  model: string; category: string; title?: string; onClose?: () => void; detachable?: string; wearLabels?: { stud: string; full: string }; onLiveCamera?: () => void;
  more?: { model: string; category: string }[];
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null);
  const [twin, setTwin] = useState(() => (typeof window === 'undefined' ? null : readTwin()));
  const [preview, setPreview] = useState<{ face: FaceIdentity; photo: string } | null>(null);
  const [scanning, setScanning] = useState(false), [panel, setPanel] = useState(false), [confirmDelete, setConfirmDelete] = useState(false);
  const [wear, setWear] = useState<'stud' | 'full'>('full'), [tracking, setTracking] = useState(false), [status, setStatus] = useState('');
  const face = preview?.face ?? twin?.face ?? null;
  const [hairStyle, setHairStyle] = useState<HairStyle>(face?.hairStyle ?? 'cap');
  // fine-tune after the scan: sliders over the solved face (rebuilds the head a moment after a slider stops)
  const [tune, setTune] = useState<Record<string, number>>(() => face?.tune ?? {}), [tuneOpen, setTuneOpen] = useState(false);
  const [tuneKey, setTuneKey] = useState(''), tuneRef = useRef<Record<string, number> | null>(null);
  useEffect(() => { const id = setTimeout(() => { tuneRef.current = tune; setTuneKey(JSON.stringify(tune)); if (!preview && twin?.face) saveFacePrefs({ tune }); }, 350); return () => clearTimeout(id); }, [tune]);   // eslint-disable-line react-hooks/exhaustive-deps
  const api = useRef<{ wear: (w: 'stud' | 'full') => void; camera: (on: boolean) => void; hair: (s: HairStyle) => void } | null>(null);
  useEffect(() => { const sync = () => setTwin(readTwin()); addEventListener(TWIN_EVENT, sync); addEventListener('ames-hand-fit', sync); return () => { removeEventListener(TWIN_EVENT, sync); removeEventListener('ames-hand-fit', sync); }; }, []);
  const faceKey = face ? `${face.savedAt}|${tuneKey}` : 'average';

  useEffect(() => {
    const canvas = canvasRef.current!, host = box.current!;
    let stopped = false, frame = 0;
    const disposables: { dispose: () => void }[] = [];
    const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = SRGBColorSpace; renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2;   // matched to the hand twin: one skin reads the same in both
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFSoftShadowMap; renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    disposables.push(renderer);
    const scene = new Scene(), camera = new PerspectiveCamera(24, 1, 10, 6000), pmrem = new PMREMGenerator(renderer); disposables.push(pmrem);
    // a frontal key from above (modelling from top light) with soft fills from both sides: both cheeks read the same tone
    const key = new DirectionalLight('#fff4ea', 1.8); key.position.set(0, 520, 640); key.castShadow = true;
    for (const x of [-1, 1]) { const fill = new DirectionalLight('#fff4ea', 0.22); fill.position.set(x * 460, 160, 380); scene.add(fill); }   // a soft fill from both sides
    key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -280, right: 280, top: 280, bottom: -280, near: 100, far: 2400 }); key.shadow.bias = -0.0003; key.shadow.normalBias = 0.6; key.shadow.radius = 5;
    const rim = new DirectionalLight('#dfe9ff', 1.2); rim.position.set(320, 460, -520);
    scene.add(key, key.target, rim, new AmbientLight('#ffffff', 0.08));
    const metalStudio = createMetalStudioEnvironment(renderer); disposables.push(metalStudio);
    const view = new Group(), headFrame = new Group(); scene.add(view); view.add(headFrame);
    const life = new FaceLife(face?.smile ?? undefined);
    let anchors: BustAnchors | null = null, framing = { target: new Vector3(0, 640, 40), distance: 700, yaw: 0.3, pitch: 0.03 };
    let skinMat: ReturnType<typeof portraitSkinV2> | null = null, hairMesh: Mesh | null = null, pieceRoot: Object3D | null = null, wearNow: 'stud' | 'full' = 'full';
    const morphMeshes: Mesh[] = [], grooming: { brows?: Mesh; lashes?: Mesh } = {}, eyePivots: { left?: Group[]; right?: Group[] } = {};
    const pieces: Object3D[] = [];
    let regrowHair: (s: HairStyle) => void = () => {};
    let yaw = 0, pitch = 0.03, zoom = 1, idleSince = performance.now(), drag: { x: number; y: number; yaw: number; pitch: number; moved: boolean } | null = null;

    (async () => {
      const H = await loadPortraitHead(); if (stopped) return;
      const ids = H.meta.identity.filter(n => !/head-scale-/.test(n));
      const weights = face ? sanitizeWeights(tunedWeights(face.weights, tuneRef.current ?? face.tune), ids, H.limits) : AVERAGE;
      bakeIdentity(H.head, weights, face?.refine && flag('face-refine') ? face.refine : null);   // System 1: the per-vertex refinement
      // true size: the scanned interpupillary distance (or the adult mean), so jewellery sits at its real scale
      { const e0 = eyeCentres(H.parts, H.head), pd0 = Math.hypot(e0.left[0] - e0.right[0], e0.left[1] - e0.right[1], e0.left[2] - e0.right[2]);
        H.head.scale.multiplyScalar(face?.headScale ?? Math.max(0.9, Math.min(1.1, MEAN_PD_MM / pd0))); H.head.updateMatrixWorld(true); }
      headFrame.add(H.head);
      const pts = meshPointsMm(H.skin, H.head), lm = anchoredPoints(pts, H.anchors), eyes = eyeCentres(H.parts, H.head);
      anchors = anchorsFrom(pts, lm, eyes);
      framing = portraitFraming((more ?? []).length ? 'set' : category, anchors); key.target.position.copy(framing.target); pitch = framing.pitch;
      // tones: the harmonised identity (face and hands one skin); without a face scan, the hand scan's tone
      const tones = twinTones();
      const toneMap: ToneMap = face ? harmonisedFaceTones(face, tones?.face ?? face.tones.cheeks ?? face.tones.base) : { base: tones?.face ?? '#c58e6b' };
      const detail = new TextureLoader().load('/hand-twin/skin-detail.jpg'); detail.wrapS = detail.wrapT = RepeatWrapping; disposables.push(detail);
      const lipZones = new TextureLoader().load(LIP_ZONES_URL); disposables.push(lipZones);
      const chestY = Math.min(...pts.map(p => p[1])) + 75;                    // where the portrait fades out, clear of the notched bottom edge
      skinMat = portraitSkinV2({ tones: toneMap, env: null, detail, lipZones, lipRect: H.meta.lips.uvRect, lipRangeMm: H.meta.lips.rangeMm, stubble: face?.stubble ?? 0,
        anchors: { eyeY: (eyes.left[1] + eyes.right[1]) / 2, noseY: lm[1][1], mouthY: lm[13][1], chinY: lm[152][1], chestY }, lipBox: lipBoxFrom(lm) });
      if (face?.skinMap && face.skinConf) {                                  // the customer's own skin, from the scan photos
        const load = (url: string) => { const t = new TextureLoader().load(url); t.flipY = false; t.anisotropy = 4; disposables.push(t); return t; };
        skinMat.useSkinMap(load(face.skinMap), load(face.skinConf), face.skinRect);   // (a map from before the face-region bake has no rect: not used)
        if (face.skinV2 && flag('skin-v2')) skinMat.useSkinV2(load(face.skinV2.map), load(face.skinV2.conf), load(face.skinV2.maps), face.skinV2.rect, eyes);   // System 2
      }
      const hairColor = new Color(face?.hairColor ?? '#2b1d14');
      skinMat.uniforms.uHairColor.value.copy(hairColor);
      skinMat.uniforms.uHair.value.set(lm[10][1] - 6, (eyes.left[2] + eyes.right[2]) / 2, lm[13][1] - 8, 1);
      // the folds' anchors (System 4): nose wings to mouth corners, the outer eye corners
      { const ax = (a: number, b: number, k: number) => (Math.abs(lm[a][k]) + Math.abs(lm[b][k])) / 2, ay = (a: number, b: number) => (lm[a][1] + lm[b][1]) / 2;
        skinMat.uniforms.uFold.value.set(ax(129, 358, 0) + 2, ay(129, 358) - 2, ax(61, 291, 0) + 3, ay(61, 291));
        skinMat.uniforms.uEyeCorner.value.set(ax(33, 263, 0), ay(33, 263));
        skinMat.uniforms.uWrinkleOn.value = flag('expression-skin') ? 1 : 0; }
      skinMat.uniforms.uEar.value.set((eyes.left[1] + eyes.right[1]) / 2 + 4, anchors.earlobe_l[1], (anchors.earlobe_l[2] + anchors.earlobe_r[2]) / 2 + 6);
      // brow centrelines (midway between MediaPipe's upper and lower brow arcs), inner head to tail
      [[[107, 55], [66, 65], [105, 52], [63, 53], [70, 46]], [[336, 285], [296, 295], [334, 282], [293, 283], [300, 276]]].flat()
        .forEach(([u, l], i) => (skinMat!.uniforms.uBrow.value as Vector3[])[i].set((lm[u][0] + lm[l][0]) / 2, (lm[u][1] + lm[l][1]) / 2, (lm[u][2] + lm[l][2]) / 2));
      skinMat.uniforms.uBrowOn.value = 0.35;
      skinMat.uniforms.uKeyDir.value.copy(key.position).normalize();   // its glow follows the real key light
      for (const [name, m] of Object.entries(H.parts)) {
        m.castShadow = m.receiveShadow = true; morphMeshes.push(m);
        if (name === 'head skin') m.material = skinMat.material;
        else if (name.startsWith('eye')) { const t = new TextureLoader().load(EYE_TEXTURE_URL); t.flipY = false; t.colorSpace = SRGBColorSpace; t.anisotropy = 4; disposables.push(t);
          m.material = portraitEyeTextured({ env: null, iris: face?.irisColor ?? '#4a3222', map: t }); }
        else if (name.startsWith('teeth')) m.material = teethMaterial(null); else if (name === 'tongue') m.material = tongueMaterial(null);
      }
      // the locked features (portrait-features.ts): brows and lashes, following the expressions
      const feat = growFeatures(H.skin, headFrame, pts, lm, eyes, hairColor);
      grooming.brows = feat.brows; grooming.lashes = feat.lashes; const field = feat.field;
      const roots = scalpRoots(field, lm, eyes), shoulders = { y: lm[152][1] - 95 };
      regrowHair = (s: HairStyle) => {
        if (hairMesh) { headFrame.remove(hairMesh); hairMesh.geometry.dispose(); (hairMesh.material as { dispose(): void }).dispose(); }
        hairMesh = null; if (s === 'cap') return;                            // a close crop: the tinted scalp only
        hairMesh = growHair(field, roots, s, hairColor, lm, shoulders, { left: anchors!.earlobe_l as P3, right: anchors!.earlobe_r as P3 }); hairMesh.castShadow = true; (hairMesh.material as ShaderMaterial).uniforms.uFade.value = skinMat?.uniforms.uChest.value ?? -1e6; headFrame.add(hairMesh);
      };
      regrowHair(hairStyle);
      // living eyes and mouth: corneal bulge, tear lines, the mouth's dark interior
      { const ep = meshPointsMm(H.parts['eye left'], H.head), r = ep.reduce((a, p) => a + Math.hypot(p[0] - eyes.left[0], p[1] - eyes.left[1], p[2] - eyes.left[2]), 0) / ep.length;
        const det = eyeAndMouthDetails(lm, eyes, r, null); headFrame.add(det);
        // pivots at each eyeball's centre: one in the eye mesh's own space, one in the head frame for its cornea
        headFrame.updateMatrixWorld(true);
        for (const side of ['left', 'right'] as const) {
          const mesh = H.parts['eye ' + side], c = eyes[side]; if (!mesh) continue;
          const local = mesh.worldToLocal(headFrame.localToWorld(new Vector3(...c))).applyMatrix4(mesh.matrix);   // in the mesh's parent space
          const pm = new Group(); pm.position.copy(local); mesh.parent!.add(pm); mesh.position.sub(local); pm.add(mesh);
          const pc = new Group(); pc.position.set(...c); headFrame.add(pc);
          det.children.filter(o => o.name === 'cornea' && Math.sign(o.position.x) === Math.sign(c[0])).forEach(o => { o.position.sub(pc.position); pc.add(o); });
          eyePivots[side] = [pm, pc];
        } }
      // the jewellery
      const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
      const load = (url: string, kind: string) => loader.load(url, gltf => {
        if (stopped) return;
        const root = gltf.scene; root.scale.setScalar(1000); const worn = wornFrom(url); dress(root, metalStudio.texture, worn.metal, worn.stone);
        root.traverse(o => { if ((o as Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        if (kind === category) { pieceRoot = root; if (detachable) root.traverse(o => { if (o.name === detachable || o.name.startsWith(detachable + '_')) o.visible = wearNow === 'full'; }); }
        if (kind === 'necklace' || kind === 'pendant') { const h = setNecklace(root, anchors!); headFrame.add(h); pieces.push(h); }
        else { root.updateMatrixWorld(true); hangEarrings(root, anchors!).forEach(h => { headFrame.add(h); pieces.push(h); }); }
        if (kind === 'earrings' || kind === 'necklace' || kind === 'pendant') life.delight();      // a piece goes on: one warm smile
      }, undefined, () => setStatus('This piece could not be loaded.'));
      load(model, category); for (const m of more ?? []) load(m.model, m.category);
      new HDRLoader().load('/ames-engine/environments/jewellery-tent-v3.hdr', hdr => {
        if (stopped) { hdr.dispose(); return; }
        const env = pmrem.fromEquirectangular(hdr); hdr.dispose(); disposables.push(env);
        scene.traverse(o => { const m = (o as Mesh).material as { envMap?: unknown; needsUpdate?: boolean; envMapIntensity?: number } | undefined;
          if (m && 'envMap' in m && !(o as Mesh).userData?.ames) { if (m === skinMat?.material || /Eye|eye|teeth|tongue|cornea|tear/i.test(o.name)) { m.envMap = env.texture; if (m === skinMat?.material) skinMat.material.envMapRotation.y = SKIN_ENV_YAW; m.needsUpdate = true; } } });
      });
    })().catch(() => setStatus('The twin could not be prepared on this device.'));

    // --- view: drag to turn, pinch / wheel to zoom; tap a piece to see the smile again -------------------------------
    const pointers = new Map<number, { x: number; y: number }>(); let pinch0 = 0, zoom0 = 1;
    const ray = new Raycaster();
    const down = (e: PointerEvent) => { pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); canvas.setPointerCapture(e.pointerId);
      if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, yaw, pitch, moved: false };
      if (pointers.size === 2) { const [p, q] = [...pointers.values()]; pinch0 = Math.hypot(p.x - q.x, p.y - q.y); zoom0 = zoom; drag = null; } };
    const move = (e: PointerEvent) => { if (!pointers.has(e.pointerId)) return; pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); idleSince = performance.now();
      if (pointers.size === 2) { const [p, q] = [...pointers.values()]; zoom = Math.min(2.4, Math.max(0.7, zoom0 * Math.hypot(p.x - q.x, p.y - q.y) / Math.max(1, pinch0))); }
      else if (drag) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) drag.moved = true; yaw = drag.yaw + (e.clientX - drag.x) * 0.008; pitch = Math.min(0.5, Math.max(-0.35, drag.pitch + (e.clientY - drag.y) * 0.005)); } };
    const up = (e: PointerEvent) => {
      if (drag && !drag.moved && pieces.length) {                          // a tap on the piece replays the smile
        const r = canvas.getBoundingClientRect(); ray.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
        if (ray.intersectObjects(pieces, true).length) life.delight();
      }
      pointers.delete(e.pointerId); if (!pointers.size) drag = null;
    };
    const wheel = (e: WheelEvent) => { e.preventDefault(); zoom = Math.min(2.4, Math.max(0.7, zoom * Math.exp(-e.deltaY * 0.0012))); idleSince = performance.now(); };
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', wheel, { passive: false });
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');

    // --- the face tracker: the twin turns with the customer's head, as a mirror -----------------------------------------
    let stream: MediaStream | undefined, tracker: FaceLandmarker | undefined, faceSeen = 0;
    const video = document.createElement('video'); video.muted = true; video.playsInline = true;
    const faceTarget = new Quaternion(), m4 = new Matrix4();
    // live expression mirroring (face-mirror.ts), behind its flag; the idle life stays the fallback
    const mirrorOn = flag('live-mirror'), mirror = new FaceMirror();
    let liveFace: ReturnType<FaceMirror['update']> | null = null;
    const stopCamera = () => { stream?.getTracks().forEach(t => t.stop()); stream = undefined; tracker?.close(); tracker = undefined; setTracking(false); faceTarget.identity(); };
    const startCamera = async () => {
      setStatus('Starting the camera…');
      try {
        const assets = faceTrackingAssets();
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } });
        if (stopped) { stopCamera(); return; }
        video.srcObject = stream; await video.play();
        const { FaceLandmarker, files, bytes } = await assets;
        tracker = await FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetBuffer: bytes.slice(), delegate: 'GPU' }, runningMode: 'VIDEO', numFaces: 1, outputFacialTransformationMatrixes: true, outputFaceBlendshapes: mirrorOn });
        setStatus(''); setTracking(true);
      } catch { setStatus('The camera is not available. You can still turn the portrait with your finger.'); stopCamera(); }
    };
    api.current = {
      wear: w => { wearNow = w; if (pieceRoot && detachable) pieceRoot.traverse(o => { if (o.name === detachable || o.name.startsWith(detachable + '_')) o.visible = w === 'full'; }); },
      camera: on => { if (on) void startCamera(); else stopCamera(); },
      hair: s => regrowHair(s),
    };

    const resize = () => { const r = host.getBoundingClientRect(); renderer.setSize(r.width, r.height, false); camera.aspect = r.width / Math.max(1, r.height); camera.updateProjectionMatrix(); };
    const watch = new ResizeObserver(resize); watch.observe(host); resize();
    let last = performance.now();
    const swayQ = new Quaternion(), tmp = new Quaternion();
    let flush = 0;
    const perfT: number[] = [], perfEl = new URLSearchParams(location.search).get('perf') ? Object.assign(document.createElement('div'), { style: 'position:fixed;left:8px;bottom:8px;z-index:99;font:11px monospace;color:#fff;background:#0009;padding:4px 6px;border-radius:4px' }) : null;
    if (perfEl) document.body.appendChild(perfEl);
    const roomOn = flag('room-light'), roomCanvas = document.createElement('canvas'); roomCanvas.width = 32; roomCanvas.height = 24;
    let roomAt = 0, room: RoomBlend | null = null;
    const keyBase = key.color.clone(), studioPos = key.position.clone();
    const studioDirNow = () => studioPos.clone().sub(key.target.position).normalize().toArray() as [number, number, number];
    const roomNow = { dir: studioDirNow(), col: [1, 1, 1] as [number, number, number], ex: 1.2, on: false };
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      // ?perf=1: frame times on the device (System 2's performance gate: median and 95th percentile over 2 s)
      if (perfEl) { perfT.push(now - last); if (perfT.length >= 120) { const t = perfT.sort((x, y) => x - y); perfEl.textContent = `frame ${t[60].toFixed(1)} ms median · ${t[114].toFixed(1)} ms p95 · skin-v2 ${flag('skin-v2') ? 'on' : 'off'}`; perfT.length = 0; } }
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (tracker && video.readyState >= 2) {
        const res = tracker.detectForVideo(video, now), mat = res.facialTransformationMatrixes?.[0]?.data;
        if (mat) { faceSeen = now; m4.fromArray(mat as unknown as number[]); const q = new Quaternion().setFromRotationMatrix(m4); faceTarget.set(q.x, -q.y, -q.z, q.w).normalize(); }
        const cats = res.faceBlendshapes?.[0]?.categories;
        if (mirrorOn && cats?.length) liveFace = mirror.update(cats, now);
      }
      // room light (flag 'room-light'): a few times a second, a tiny mirrored frame of the camera nudges the key's
      // direction and colour and the exposure toward the customer's room (room-blend.ts), eased
      if (tracker && video.readyState >= 2 && roomOn && now - roomAt > 400) {
        roomAt = now; const c = roomCanvas.getContext('2d', { willReadFrequently: true })!;
        c.setTransform(-1, 0, 0, 1, roomCanvas.width, 0); c.drawImage(video, 0, 0, roomCanvas.width, roomCanvas.height);
        room = blendRoom(estimateRoomLight(c.getImageData(0, 0, roomCanvas.width, roomCanvas.height).data, roomCanvas.width, roomCanvas.height), studioDirNow(), 1.2);
      }
      if (roomOn && (tracker || roomNow.on)) {
        const k = 1 - Math.exp(-dt / 0.8), want = tracker && room ? room : null, sd = studioDirNow();
        if (!roomNow.on) roomNow.dir = sd;
        const dir = want ? want.keyDir : sd, col = want ? want.keyColour : [1, 1, 1], ex = want ? want.exposure : 1.2;
        roomNow.dir = roomNow.dir.map((v, i) => v + (dir[i] - v) * k) as [number, number, number];
        roomNow.col = roomNow.col.map((v, i) => v + (col[i] - v) * k) as [number, number, number]; roomNow.ex += (ex - roomNow.ex) * k;
        const back = !want && Math.abs(roomNow.ex - 1.2) < 1e-3 && roomNow.col.every(v => Math.abs(v - 1) < 1e-3) && roomNow.dir.every((v, i) => Math.abs(v - sd[i]) < 1e-3);
        roomNow.on = !back;
        if (back) { key.position.copy(studioPos); key.color.copy(keyBase); renderer.toneMappingExposure = 1.2; }    // exactly the studio again
        else { key.position.copy(key.target.position).add(new Vector3(...roomNow.dir).multiplyScalar(studioPos.distanceTo(key.target.position)));
          key.color.copy(keyBase).multiply(new Color(...roomNow.col)); renderer.toneMappingExposure = roomNow.ex; }
        skinMat?.uniforms.uKeyDir.value.copy(key.position).normalize();
      }
      const live = !!tracker && now - faceSeen < 600;
      const s = life.step(dt, reduced.matches);
      // mirroring: the customer's own expression drives the twin; the placement smile stays layered on top (its
      // smile, cheeks, squint and brows), while the idle blinks and mouth movements step aside
      const mirroring = live && !!liveFace;
      if (!mirroring && liveFace && now - faceSeen > 600) { liveFace = null; mirror.reset(); }
      const W: Record<string, number> = mirroring ? { ...liveFace!.weights } : {};
      for (const [k, v] of Object.entries(s.weights)) if (!mirroring || /smile|cheeks|squint|brows-soft/.test(k)) W[k] = v;
      for (const m of morphMeshes) { const d = m.morphTargetDictionary, inf = m.morphTargetInfluences; if (!d || !inf) continue; for (const k in d) inf[d[k]] = W[k] ?? 0; }
      // the strands follow: lashes with either blink, brows with either brow channel
      const bl = Math.max(W['ex:blink-l'] ?? 0, W['ar:eyeBlinkLeft'] ?? 0), br = Math.max(W['ex:blink-r'] ?? 0, W['ar:eyeBlinkRight'] ?? 0);
      const bUp = Math.max(W['ex:brows-up'] ?? 0, ((W['ar:browInnerUp'] ?? 0) + (W['ar:browOuterUpLeft'] ?? 0) + (W['ar:browOuterUpRight'] ?? 0)) / 2);
      const bDown = Math.max(W['ex:brows-soft'] ?? 0, ((W['ar:browDownLeft'] ?? 0) + (W['ar:browDownRight'] ?? 0)) / 2);
      for (const g of [grooming.brows, grooming.lashes]) { const u = (g?.material as { uniforms?: Record<string, { value: number }> } | undefined)?.uniforms; if (!u) continue;
        if (g === grooming.brows) { u.uW1.value = bDown; u.uW2.value = bUp; } else { u.uW1.value = bl; u.uW2.value = br; } }
      // expression-reactive skin: forehead lines, nasolabial folds, crow's feet, and a flush on a held smile
      if (skinMat) {
        const smL = Math.max(W['ex:smile'] ?? 0, W['ar:mouthSmileLeft'] ?? 0), smR = Math.max(W['ex:smile'] ?? 0, W['ar:mouthSmileRight'] ?? 0);
        const sq = Math.max(W['ex:squint'] ?? 0, ((W['ar:eyeSquintLeft'] ?? 0) + (W['ar:eyeSquintRight'] ?? 0)) / 2, ((W['ar:cheekSquintLeft'] ?? 0) + (W['ar:cheekSquintRight'] ?? 0)) / 2);
        skinMat.uniforms.uWrinkle.value.set(bUp, smL, smR, Math.min(1, sq * 2.5));
        flush = Math.max(0, Math.min(1, flush + dt * ((smL + smR) / 2 > 0.45 ? 0.25 : -0.4)));
        skinMat.uniforms.uFlush.value = flush;
      }
      // the eyes follow the customer's gaze (each eyeball turns about its own centre, its cornea with it)
      for (const side of ['left', 'right'] as const) { const pv = eyePivots[side]; if (!pv) continue;
        const gz = mirroring ? liveFace!.gaze[side] : { yaw: 0, pitch: 0 };
        for (const p of pv) { p.rotation.y += (gz.yaw - p.rotation.y) * (1 - Math.exp(-dt * 25)); p.rotation.x += (-gz.pitch - p.rotation.x) * (1 - Math.exp(-dt * 25)); } }
      swayQ.setFromAxisAngle(new Vector3(0, 1, 0), s.sway.yaw).multiply(tmp.setFromAxisAngle(new Vector3(1, 0, 0), s.sway.pitch)).multiply(tmp.setFromAxisAngle(new Vector3(0, 0, 1), s.sway.roll));
      headFrame.quaternion.slerp(live ? faceTarget.clone().multiply(swayQ) : swayQ, 1 - Math.exp(-dt * (live ? 18 : 8)));   // live: ~55 ms lag
      headFrame.position.y = s.breath;
      headFrame.updateMatrixWorld(true);
      if (skinMat) skinMat.uniforms.uToHead.value.copy(headFrame.matrixWorld).invert();
      if (!drag && !live && !reduced.matches && now - idleSince > 3000) yaw += dt * 0.12 * Math.sign(Math.sin(now / 11000) + 1e-3);
      const ay = framing.yaw + yaw, d = framing.distance / zoom * (camera.aspect < 0.8 ? 1.25 : 1);
      camera.position.set(framing.target.x + Math.sin(ay) * Math.cos(pitch) * d, framing.target.y + Math.sin(pitch) * d, framing.target.z + Math.cos(ay) * Math.cos(pitch) * d);
      camera.lookAt(framing.target);
      renderer.render(scene, camera);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      stopped = true; cancelAnimationFrame(frame); perfEl?.remove(); watch.disconnect(); stopCamera();
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up); canvas.removeEventListener('wheel', wheel);
      scene.traverse(o => { const m = o as Mesh; if (m.isMesh) { m.geometry.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => x.dispose()); } });
      disposables.forEach(x => x.dispose()); api.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, category, detachable, JSON.stringify(more ?? []), faceKey]);

  useEffect(() => { api.current?.wear(wear); }, [wear]);
  const chooseHair = useCallback((s: HairStyle) => { setHairStyle(s); api.current?.hair(s); if (!preview) saveFacePrefs({ hairStyle: s }); }, [preview]);
  const bubble = { background: '#ffffff', color: '#0c3b2e' };
  return <div ref={box} className="relative h-full w-full overflow-hidden" data-portrait-try-on>
    <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" aria-label={`${title ?? 'The piece'} on your 3D portrait twin`} />
    {onClose && <button type="button" onClick={onClose} aria-label="Back" className="absolute left-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full shadow-lg" style={bubble}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M15 18l-6-6 6-6" /></svg></button>}
    <button type="button" onClick={() => setPanel(v => !v)} aria-expanded={panel} aria-label="Customize" className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full shadow-lg" style={bubble}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg></button>
    {title && !preview && <p className="pointer-events-none absolute inset-x-16 top-5 text-center text-sm text-white">{title}</p>}
    {status && <p role="status" className="absolute inset-x-6 top-16 text-center text-xs text-white">{status}</p>}
    {preview
      ? <div className="absolute inset-x-0 bottom-0 z-20 flex items-end gap-3 bg-[#0b2f26]/95 p-4 text-white" data-twin-verify>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview.photo} alt="Your front photo" className="h-28 w-24 rounded-lg object-cover" />
          <div className="flex-1 space-y-2">
            <p style={{ fontFamily: 'var(--font-satoshi)', fontSize: 17 }}>Is this your twin?</p>
            <p className="text-[11px] opacity-85">A likeness from your photos, not an exact scan. Compare the jaw, nose, lips and tone.</p>
            <div className="flex flex-wrap gap-3">
              <button type="button" className="min-h-11 rounded-full px-5 font-medium" style={bubble} data-save-twin onClick={() => { try { saveFace({ ...preview.face, hairStyle, tune }); setPreview(null); setStatus('Your twin is saved on this device.'); } catch { setStatus('Your twin could not be saved on this device.'); } }}>Save my twin</button>
              <button type="button" className="min-h-10 px-2 text-xs underline" onClick={() => setTuneOpen(o => !o)} aria-expanded={tuneOpen} data-fine-tune-face>Fine-tune</button>
              <button type="button" className="min-h-10 px-2 text-xs underline" onClick={() => { setPreview(null); setScanning(true); }}>Retake</button>
              <button type="button" className="min-h-10 px-2 text-xs underline" onClick={() => setPreview(null)}>Cancel</button>
            </div>
          </div>
        </div>
      : <div className="absolute inset-x-0 bottom-5 z-10 flex justify-center gap-3">
          {/* the real face: the live camera, the piece composited like film (ArFaceTryOn + reality.ts) */}
          {onLiveCamera && <button type="button" onClick={onLiveCamera} className="min-h-11 rounded-full px-6 text-sm font-medium shadow-lg" style={bubble} data-live-camera>On my real face</button>}
          {face
            ? <button type="button" onClick={() => api.current?.camera(!tracking)} className="min-h-11 rounded-full px-6 text-sm font-medium shadow-lg" style={bubble} data-portrait-camera>{tracking ? 'Stop the camera' : 'Move with me'}</button>
            : <button type="button" onClick={() => setScanning(true)} className="min-h-11 rounded-full px-6 text-sm font-medium shadow-lg" style={bubble} data-scan-face>Create your twin</button>}
        </div>}
    {panel && !preview && <div className="absolute inset-x-3 bottom-20 z-20 max-h-[60%] overflow-auto rounded-2xl p-4 text-white shadow-xl" style={{ background: 'rgba(6,42,33,0.95)' }} data-portrait-customize>
      {detachable && wearLabels && <><p className="mb-2 text-xs">Wear as</p>
        <div className="mb-4 flex gap-2">{(['stud', 'full'] as const).map(w => <button key={w} type="button" aria-pressed={wear === w} onClick={() => setWear(w)} className="ames-pill min-h-10 rounded-full px-4 text-[12px]">{wearLabels[w]}</button>)}</div></>}
      <p className="mb-2 text-xs">Hair</p>
      <div className="mb-4 flex flex-wrap gap-2">{HAIR_STYLES.map(h => <button key={h.id} type="button" aria-pressed={hairStyle === h.id} onClick={() => chooseHair(h.id)} className="ames-pill min-h-10 rounded-full px-4 text-[12px]">{h.label}</button>)}</div>
      {face && <button type="button" className="mb-4 text-xs underline" onClick={() => { setPanel(false); setTuneOpen(true); }} data-fine-tune-face>Fine-tune my face</button>}
      <p className="mb-2 text-xs">Your twin</p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="ames-pill min-h-10 rounded-full px-4 text-[12px]" onClick={() => { setPanel(false); setScanning(true); }}>{face ? 'Rescan my face' : 'Scan my face'}</button>
        {(twin?.face || twinTones()) && (confirmDelete
          ? <span className="text-xs">Delete your face, hands and tone from this device? <button type="button" className="ml-1 underline" onClick={() => { deleteTwin(); setConfirmDelete(false); setStatus('Your twin is deleted from this device.'); }}>Delete</button> <button type="button" className="ml-2 underline" onClick={() => setConfirmDelete(false)}>Keep</button></span>
          : <button type="button" className="text-xs underline" onClick={() => setConfirmDelete(true)}>Delete my twin</button>)}
      </div>
      <p className="mt-3 text-[11px] opacity-80">One twin for your face and hands: same skin tone everywhere. Measurements stay on this device.</p>
    </div>}
    {tuneOpen && face && <div className="absolute inset-x-3 top-16 z-30 max-h-[55%] overflow-auto rounded-2xl p-4 text-white shadow-xl" style={{ background: 'rgba(6,42,33,0.95)' }} data-face-tune>
      <div className="mb-2 flex items-center justify-between"><p className="text-sm">Fine-tune your twin</p>
        <button type="button" className="text-xs underline" onClick={() => setTuneOpen(false)}>Done</button></div>
      <p className="mb-3 text-[11px] opacity-85">Your scan set these; nudge any that look off. Compare with your photo.</p>
      {FACE_TUNE.map(t => <label key={t.id} className="mb-2 block text-xs">{t.label}
        <input type="range" min={t.decr ? -0.6 : 0} max={0.6} step={0.02} value={tune[t.id] ?? 0} onChange={e => setTune(v => ({ ...v, [t.id]: Number(e.target.value) }))}
          className="mt-1 w-full" style={{ accentColor: '#ffffff' }} data-tune={t.id} /></label>)}
      <button type="button" className="text-xs underline" onClick={() => setTune({})}>Back to my scan</button>
    </div>}
    {scanning && <FaceScan onCancel={() => setScanning(false)} onDone={(f, photo) => { setScanning(false); setHairStyle(f.hairStyle); setTune({}); setPreview({ face: f, photo }); }} />}
  </div>;
}
