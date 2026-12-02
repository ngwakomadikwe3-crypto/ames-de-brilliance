'use client';
// HOUSEofAMES try-on on the customer's own 3D hand. The hand is built once from their saved scan (shape and
// photo texture) or a generic hand; the front camera then drives it like a puppet (every finger joint and the
// wrist), while gestures move the view: pinch = zoom, index = turn, index + middle = tumble, open palm = freeze,
// fist held 500 ms = reset. With no hand in view the piece and hand turn slowly in the showcase motion.
// One WebGL scene: the jewellery wraps the 3D wrist or finger, so occlusion, shadows and light are real.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Box3, Color,
  ACESFilmicToneMapping, AmbientLight, DirectionalLight, Group, Material, Matrix4, Mesh, Object3D, PCFSoftShadowMap, PMREMGenerator,
  PerspectiveCamera, Quaternion, Raycaster, RepeatWrapping, Scene, SRGBColorSpace, TextureLoader, Vector2, Vector3, WebGLRenderer, type Bone, type Texture,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { HandLandmarker } from '@mediapipe/tasks-vision';
import { trackingAssets } from '../lib/hand-tracking-assets';
import { buildHand, solvePose, handednessFlip } from '../lib/clone-hand';
import { skinMaterial } from '../lib/clone-skin';
import { loadHandTemplate, templateShape, templateMeasure, buildRealHand, clampPose, jointBends, type HandTemplate } from '../lib/realistic-hand';
import { realisticSkin, realisticNails, type SkinUniforms } from '../lib/realistic-skin';
import { readProfile, saveProfile, genericShape, genericTone, type HandProfileV2, type HandShape, type HandTexture, type NailOutline } from '../lib/hand-profile';
/** Nail lengths past the fingertip a customer can choose (mm): the capture sees their colour, not reliably their length. */
const NAIL_LENGTHS = [[0.6, 'Short'], [2.5, 'Medium'], [4.5, 'Long'], [7, 'Extra long']] as const;
import { shapeFromMorph, shiftTone, type HandMorph } from '../lib/hand-morph';
import { HandAdmire } from '../lib/hand-admire';
import { deleteTwin, readTwin, twinTones, TWIN_EVENT } from '../lib/twin-profile';
import { OneEuro } from '../lib/ar/one-euro';
import { TrackingGate, plausibleStep } from '../lib/ar/tracking-gate';
import { cameraFor, liftHand, DorsalSide } from '../lib/ar/hand-pose';
import { fitLoop } from '../lib/ar/model-fit';
import { skinSection, ringBand, braceletLinks, braceletHang, layLinks, RING_SIZES, sizeForRing, wristAround } from '../lib/hand-fit';
import { fittingFor, handAnchor } from '../lib/atelier/fitting-registry';
import { FRAMING_PRESETS, fitPoints, presetFor, zoomRange } from '../lib/try-on-framing';
import { dress } from '../lib/ar/jewel-dress';
import { createMetalStudioEnvironment } from '../lib/metal-studio-env';
import { gestureDebugEnabled } from '../lib/gesture-controller';
import { WandController, Lift, hapticTick, type WandOutput } from '../lib/wand-gestures';
import { type ScanResult } from './HandScan';
import HandCapture from './HandCapture';
import HOUSE_PIECES from '../lib/boutique-house-pieces.json';
const HOUSE = HOUSE_PIECES as { category: string; name: string; interactiveGlb: string }[];

const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Little'];
const DEFAULT_DISTANCE = 600;                                         // mm from the camera to the hand
let templatePromise: Promise<HandTemplate> | null = null;              // the sculpted hand, loaded once per page

// Skin tones for the standard hand (light to deep). The choice is remembered on this device.
const TONES = ['#f4d8c3', '#e8c0a1', '#d9a786', '#c58e6b', '#b07a5a', '#966045', '#7a4a31', '#5d3624', '#412619'];
const TONE_KEY = 'ames-hand-tone', TIPS_KEY = 'ames-gesture-tips-seen';
const store = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* private mode */ } } };

export default function CloneTryOn({ model, category, onLiveCamera, title, onClose }: { model: string; category: string; onLiveCamera?: () => void; title?: string; onClose?: () => void }) {
  const box = useRef<HTMLDivElement>(null), canvasRef = useRef<HTMLCanvasElement>(null);
  const [profile, setProfile] = useState<HandProfileV2 | null>(null);
  const [twinFace, setTwinFace] = useState(false);
  const [scanning, setScanning] = useState(false), [confirmDelete, setConfirmDelete] = useState(false);
  const [tracking, setTracking] = useState(false), [status, setStatus] = useState(''), [gesture, setGesture] = useState('');
  const [debugReadout, setDebugReadout] = useState<WandOutput | null>(null);         // TEMPORARY gesture debug
  const glintRef = useRef<HTMLDivElement>(null);
  const [finger, setFinger] = useState(3), [paused, setPaused] = useState(false), [photo, setPhoto] = useState('');
  const [notice, setNotice] = useState('');
  const [sheet, setSheet] = useState(false), [menu, setMenu] = useState(false), [privacyOpen, setPrivacyOpen] = useState(false), [coach, setCoach] = useState(false);
  const [toneChoice, setToneChoice] = useState<string | null>(() => (typeof window === 'undefined' ? null : store.get(TONE_KEY)));
  // a new scan (or fine-tuning a saved one) is previewed on the 3D hand with three sliders; nothing is saved until confirmed
  const [draft, setDraft] = useState<{ morph: HandMorph; tone: string; texture?: HandTexture; shape: HandShape; measured: number; isNew: boolean } | null>(null);
  const [tune, setTune] = useState({ size: 1, fingers: 1, tone: 0 });
  const api = useRef<{ snap: () => Promise<Blob | null>; finger: (f: number) => void; pause: (p: boolean) => void; track: (on: boolean) => void; tone: (hex: string) => void; companion: (on: boolean) => void } | null>(null);
  // the other house piece, worn on the same hand: the ring with the bracelet, or the bracelet with the ring
  const companionPiece = HOUSE.find(p => (category === 'ring' ? p.category === 'bracelet' : category === 'bracelet' ? p.category === 'ring' : false) && p.interactiveGlb !== model);
  const [together, setTogether] = useState(false);
  const wrist = category === 'watch' || category === 'bracelet';
  const [template, setTemplate] = useState<HandTemplate | 'failed' | null>(null);
  useEffect(() => {
    let live = true;
    (templatePromise ??= loadHandTemplate()).then(t => { if (live) setTemplate(t); }, e => { console.warn('Realistic hand unavailable, using the simple hand:', e); templatePromise = null; if (live) setTemplate('failed'); });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    // one identity: the hand profile, plus the face scan whose skin the hand shares (twin-profile.ts)
    const load = () => { setProfile(readProfile()); setTwinFace(!!readTwin()?.face); };
    load(); for (const ev of ['ames-hand-fit', 'ames-hand-deleted', TWIN_EVENT]) window.addEventListener(ev, load);
    return () => { for (const ev of ['ames-hand-fit', 'ames-hand-deleted', TWIN_EVENT]) window.removeEventListener(ev, load); };
  }, []);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);
  useEffect(() => { api.current?.finger(finger); }, [finger]);
  useEffect(() => { api.current?.pause(paused); }, [paused]);
  useEffect(() => { api.current?.track(tracking); }, [tracking]);
  useEffect(() => { api.current?.companion(together); }, [together]);
  // gesture tips: once, the first time the hand camera is switched on (again only if re-enabled in Customize)
  useEffect(() => { if (tracking && !store.get(TIPS_KEY)) setCoach(true); }, [tracking]);
  useEffect(() => { if (coach && gesture) { setCoach(false); store.set(TIPS_KEY, '1'); } }, [gesture, coach]);
  // the hand on screen: the draft being previewed, else the saved morph, else the saved (older) shape, else the base hand
  const hand = draft ?? (profile ? { morph: profile.morph, tone: profile.tone, texture: profile.texture, shape: profile.shape } : null);
  // the skin: ONE harmonised tone with the face twin whenever a face or hand has been scanned; the manual swatch only
  // for a standard hand with no scan at all
  const shared = twinFace || profile?.morph ? twinTones() : null;
  const tone = draft ? shiftTone(draft.tone, tune.tone) : shared?.hand ?? toneChoice ?? profile?.tone ?? genericTone;
  // the scene rebuilds when the hand's shape or photo changes, never for a tone change (that is applied live)
  const handKey = hand ? JSON.stringify([hand.morph && { ...hand.morph, toneShift: 0 }, hand.morph ? null : hand.shape, hand.texture?.image.length ?? 0]) : 'base';
  const handRef = useRef(hand), toneRef = useRef(tone);
  useLayoutEffect(() => { handRef.current = hand; toneRef.current = tone; });   // before the scene effect reads them
  // slider moves rebuild the hand after a short pause, not on every step
  useEffect(() => {
    if (!draft) return;
    const id = setTimeout(() => setDraft(d => {
      if (!d) return d;
      let morph = d.morph;
      if (morph.middle !== d.measured * tune.size || morph.fingerLength !== tune.fingers) morph = { ...morph, middle: d.measured * tune.size, fingerLength: tune.fingers };
      // a known wrist size holds in mm whatever the hand's size
      const real = template && template !== 'failed' ? template : null;
      if (real && morph.wristCm && morph.wrist) {
        const sh = shapeFromMorph(templateMeasure(real), morph), want = morph.wristCm * 10, now = wristAround(sh.wrist, sh.wristDepth);
        if (Math.abs(now - want) > 0.5) morph = { ...morph, wrist: morph.wrist * want / now };
      }
      return morph === d.morph ? d : { ...d, morph };
    }), 280);
    return () => clearTimeout(id);
  }, [tune.size, tune.fingers, draft, template]);
  useEffect(() => { api.current?.tone(tone); }, [tone]);

  // --- the scene: rebuilt only when the hand or the piece changes, never on tracking updates -----------------------
  useEffect(() => {
    const canvas = canvasRef.current, host = box.current;
    if (!canvas || !host || scanning || !template) return;
    let stopped = false, raf = 0;
    const disposables: { dispose(): void }[] = [];
    const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    renderer.outputColorSpace = SRGBColorSpace; renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFSoftShadowMap;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    disposables.push(renderer);
    const scene = new Scene();
    const camera = new PerspectiveCamera(30, 1, 5, 5000);
    let distance = DEFAULT_DISTANCE, targetDistance = DEFAULT_DISTANCE;
    // Studio light matched to the boutique: the jewellery tent HDR for reflections, a soft key that casts shadows.
    const pmrem = new PMREMGenerator(renderer); disposables.push(pmrem);
    new HDRLoader().load('/ames-engine/environments/jewellery-tent-v3.hdr', hdr => {
      if (stopped) { hdr.dispose(); return; }
      const env = pmrem.fromEquirectangular(hdr); hdr.dispose(); scene.environment = env.texture; disposables.push(env);
      if (skinMat) { skinMat.envMap = env.texture; skinMat.envMapIntensity = 0.38; skinMat.needsUpdate = true; }   // skin: same tent light, softer
    });
    const key = new DirectionalLight('#fff6ee', 2.4); key.position.set(-120, 260, 420); key.castShadow = true;
    // the wand's rim glow: a warm back light that brightens while a gesture lifts the piece
    const rimGlow = new DirectionalLight('#ffd89a', 0); rimGlow.position.set(160, 120, -380);
    key.shadow.mapSize.set(1024, 1024); key.shadow.camera.left = key.shadow.camera.bottom = -170; key.shadow.camera.right = key.shadow.camera.top = 170;
    key.shadow.camera.near = 50; key.shadow.camera.far = 1200; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.6; key.shadow.radius = 4;
    scene.add(key, new AmbientLight('#ffffff', 0.25), rimGlow);
    const metalStudio = createMetalStudioEnvironment(renderer); disposables.push(metalStudio);
    // Worn metal: the same softboxes in a warm, lit room (like daylight on a hand), so a thin band never mirrors black.
    const wornStudio = createMetalStudioEnvironment(renderer, 0, '#a39d93'); disposables.push(wornStudio);
    let skinMat: import('three').MeshPhysicalMaterial | null = null;

    // view (gestures + showcase) > hand (follows the live wrist) > mirror > skinned hand + jewellery
    const view = new Group(), hand = new Group(), mirror = new Group();
    scene.add(view); view.add(hand); hand.add(mirror);
    const real = template !== 'failed' ? template : null;
    const current = handRef.current;
    const shape = current?.morph && real ? shapeFromMorph(templateMeasure(real), current.morph) : current?.shape ?? (real ? templateShape(real) : genericShape);
    let photoTexture: Texture | undefined;
    if (current?.texture?.image) { photoTexture = new TextureLoader().load(current.texture.image); disposables.push(photoTexture); }
    const skinTone = toneRef.current;
    let skinUniforms: SkinUniforms | null = null, relaxed: Quaternion[] | null = null, liveTone: (hex: string) => void = () => {};
    let built: { mesh: import('three').SkinnedMesh; bones: Bone[]; rest: Vector3[] };
    if (real) {
      // Realistic hand: sculpted template fitted to the customer, lit by the same studio as the metal.
      const detail = new TextureLoader().load('/hand-twin/skin-detail.jpg');
      detail.wrapS = detail.wrapT = RepeatWrapping; detail.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); disposables.push(detail);
      // skin takes the boutique tent light (the scene environment), like the stones
      const sk = realisticSkin(skinTone, null, real.chainS, photoTexture, detail), nailMat = realisticNails(skinTone, metalStudio.texture, current?.morph?.nail);
      liveTone = (hex: string) => { sk.tone.set(hex); (nailMat.userData.tone as Color).set(hex); };
      const r = buildRealHand(real, shape, sk.material, nailMat, current?.texture?.uv);
      skinUniforms = sk.uniforms; relaxed = r.relaxed; built = r; skinMat = sk.material;
      if (scene.environment) { skinMat.envMap = scene.environment; skinMat.envMapIntensity = 0.38; }
      disposables.push(sk.material, nailMat, r.mesh.geometry, r.nails.geometry);
    } else {
      const skin = skinMaterial(skinTone, photoTexture); disposables.push(skin);
      built = buildHand(shape, skin, current?.texture?.uv); disposables.push(built.mesh.geometry);
    }
    built.mesh.castShadow = true; built.mesh.receiveShadow = true;
    mirror.add(built.mesh);
    // Framing from the model: the posed hand (and, once attached, the piece) fills ~60 % of the frame, centred.
    const centre = new Vector3(), preset = FRAMING_PRESETS[presetFor(category)];
    let fit = { distance: DEFAULT_DISTANCE }, fitCentre = new Vector3();
    const refit = (snap = false) => {
      const wasFlipped = mirror.scale.x < 0;
      mirror.position.set(0, 0, 0); mirror.scale.x = 1; mirror.updateMatrixWorld(true);
      const pts: Vector3[] = [], toLocal = new Matrix4().copy(mirror.matrixWorld).invert();
      // the posed skin itself (fingertips, nails, thumb, knuckles), down to the preset's share of forearm
      const wristP = built.bones[0].getWorldPosition(new Vector3()).applyMatrix4(toLocal), midP = built.bones[9].getWorldPosition(new Vector3()).applyMatrix4(toLocal);
      const along = midP.clone().sub(wristP).normalize(), v = new Vector3(), count = built.mesh.geometry.getAttribute('position').count;
      built.mesh.skeleton.update();
      for (let i = 0; i < count; i += 7) {
        built.mesh.getVertexPosition(i, v); v.applyMatrix4(built.mesh.matrixWorld).applyMatrix4(toLocal);
        if (v.clone().sub(wristP).dot(along) >= -preset.forearm) pts.push(v.clone());
      }
      for (const w of worn) if (w.mount.parent) { const b = new Box3().setFromObject(w.piece); if (!b.isEmpty()) for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) pts.push(new Vector3(x, y, z).applyMatrix4(toLocal)); }
      const f = fitPoints(pts, camera.fov, camera.aspect || 1, preset.fill);
      const ratio = fit.distance ? targetDistance / fit.distance : 1;
      fit = f; fitCentre.set(f.centre.x, f.centre.y, f.centre.z);
      if (snap) centre.copy(fitCentre);
      mirror.position.copy(centre).multiplyScalar(-1);
      if (wasFlipped) { mirror.scale.x = -1; mirror.position.x = centre.x; }
      const z = zoomRange(f); targetDistance = Math.max(z.min, Math.min(z.max, f.distance * (snap ? 1 : ratio))); if (snap) distance = targetDistance;
    };

    // --- jewellery on the 3D hand -----------------------------------------------------------------------------------
    // The pieces worn (the one being viewed, and optionally a companion: a ring with a bracelet, on the same hand).
    type Worn = { category: string; wrist: boolean; piece: Object3D; loop: ReturnType<typeof fitLoop>; unit: number; mount: Group;
      contact: { bone: Bone; at: Vector3; axis: Vector3; radius: number; half: number } | null; restoreLinks: (() => void) | null;
      hang: { relay: (down: { s: number; u: number }) => void; bone: Bone; side: Vector3; up: Vector3; angle: number; smooth: number } | null };
    const worn: Worn[] = [];
    // gravity (world down) in a bone's rest frame, across the wrist: which way a bracelet's slack falls
    const gq = new Quaternion();
    const gravityAcross = (bone: Bone, side: Vector3, up: Vector3) => {
      bone.getWorldQuaternion(gq).invert();
      const g = new Vector3(0, -1, 0).applyQuaternion(gq);
      return { s: g.dot(side), u: g.dot(up) };
    };
    let fingerIndex = 3;
    const attachOne = (w: Worn) => {
      const { piece, loop, unit, mount } = w, wrist = w.wrist;
      mount.parent?.remove(mount);
      w.restoreLinks?.(); w.restoreLinks = null; w.hang = null;
      const entry = fittingFor(w.category) ?? fittingFor(wrist ? 'watch' : 'ring')!;
      const frame = handAnchor(entry, shape, built.rest, fingerIndex);
      const bone: Bone = built.bones[frame.bone], boneAt = built.rest[frame.bone];
      // Fit to the rendered skin: slice the hand where the piece sits (hand-fit.ts). The finger's skin is not centred on
      // its bone and the slice through its base also cuts the web, so measure the nearest skin all round instead.
      const ownBones = frame.bone === 0 ? [0] : [frame.bone, frame.bone + 1];
      const sec = skinSection(built.mesh.geometry, ownBones, boneAt.clone().add(frame.at), frame.axis, frame.up, frame.side, 1.2, frame.bone === 0 ? shape.wrist * 0.9 : shape.fingers[fingerIndex] * 0.85);
      const at = sec ? sec.centre.clone().sub(boneAt) : frame.at.clone();
      const halfSide = sec?.halfSide ?? frame.halfSide, halfUp = sec?.halfUp ?? frame.halfUp;
      const A = new Matrix4().makeBasis(loop.side, loop.axis, loop.up).transpose().multiply(new Matrix4().makeTranslation(-loop.centre.x, -loop.centre.y, -loop.centre.z));
      const B = new Matrix4().makeBasis(frame.side, frame.axis, frame.up);
      let scale = unit, shiftUp = 0;
      const links = wrist ? braceletLinks(piece) : [];
      if (!wrist) {
        // a ring keeps its proportions (one scale) and its bore meets the skin all round: the far side of the band then
        // sits just under the finger's surface, which hides it like a real finger does
        // sized by the finger's width (what the eye sees side to side), seated against the back of the finger; the palm
        // side of the band then lies in the web of skin there, as a real ring does
        scale = (halfSide * 1.01) / loop.innerSide;
        if (sec) shiftUp = sec.top - loop.innerUp * scale;
      } else if (links.length >= 3) {
        // a linked bracelet keeps its own length and every link its own shape: the links are laid round an oval that
        // follows the wrist, as long as the bracelet, hanging so it rests on the back of the wrist
        const parent = links[0].parent!; parent.updateMatrixWorld(true); piece.updateMatrixWorld(true);
        const toParent = new Matrix4().copy(parent.matrixWorld).invert().multiply(piece.matrixWorld);
        const dirTo = (v: Vector3) => v.clone().transformDirection(toParent);
        const axisP = dirTo(loop.axis), e1 = dirTo(loop.side), e2 = new Vector3().crossVectors(axisP, e1).normalize();
        const centreP = loop.centre.clone().applyMatrix4(toParent);
        const rel = links.map(l => l.position.clone().sub(centreP).projectOnPlane(axisP));
        const R = rel.reduce((x, r) => x + r.length(), 0) / rel.length;
        let arc = 0; const ang = rel.map(r => Math.atan2(r.dot(e2), r.dot(e1)));
        ang.forEach((a, i) => { let d = ang[(i + 1) % ang.length] - a; while (d <= -Math.PI) d += 2 * Math.PI; while (d > Math.PI) d -= 2 * Math.PI; arc += Math.abs(d); });
        const length = arc * R * unit, linkHalf = Math.max(0.8, (R - Math.min(loop.innerSide, loop.innerUp)) * unit);
        // it hangs: resting on the wrist's highest point, its slack falling the way gravity pulls (toward the palm with the
        // back of the hand up, toward the back with the palm up); re-hung as the wrist turns (render loop)
        const sideP = dirTo(loop.side).normalize(), upP = dirTo(loop.up).normalize();
        const relay = (down: { s: number; u: number }) => {
          w.restoreLinks?.();
          const h = braceletHang(length, halfSide, halfUp, linkHalf, down);
          const E1 = sideP.clone().multiplyScalar(h.across.s).addScaledVector(upP, h.across.u).normalize();
          const E2 = sideP.clone().multiplyScalar(h.along.s).addScaledVector(upP, h.along.u).normalize();
          if (new Vector3().crossVectors(E1, E2).dot(axisP) < 0) E1.negate();
          const shift = sideP.clone().multiplyScalar(h.centre.s / unit).addScaledVector(upP, h.centre.u / unit);
          w.restoreLinks = layLinks(links, axisP, centreP, { a: h.a / unit, b: h.b / unit, e1: E1, e2: E2, shift });
        };
        void e2;
        bone.updateWorldMatrix(true, false);
        const g = gravityAcross(bone, frame.side, frame.up), angle = Math.hypot(g.s, g.u) > 0.25 ? Math.atan2(g.u, g.s) : -Math.PI / 2;
        relay({ s: Math.cos(angle), u: Math.sin(angle) });
        w.hang = { relay, bone, side: frame.side.clone(), up: frame.up.clone(), angle, smooth: angle };
      } else {
        // a rigid bangle keeps its shape and size; it only grows if it could not pass the wrist, and rests on the back
        const inner = Math.min(loop.innerSide, loop.innerUp) * unit, need = Math.max(halfSide, halfUp) + 1.5;
        scale = unit * Math.max(1, need / inner);
        shiftUp = -(Math.min(loop.innerSide, loop.innerUp) * scale - halfUp - 0.4);
      }
      w.contact = { bone, at: at.clone(), axis: frame.axis.clone(), radius: (halfSide + halfUp) / 2, half: Math.max(1, (loop.width ?? 4) * scale / 2) };
      mount.matrix.copy(new Matrix4().makeTranslation(at.x + frame.up.x * shiftUp, at.y + frame.up.y * shiftUp, at.z + frame.up.z * shiftUp))
        .multiply(B).multiply(new Matrix4().makeScale(scale, scale, scale)).multiply(A);
      bone.add(mount);
    };
    const attach = () => { worn.forEach(attachOne); refit(); };
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    const wear = (url: string, cat: string, onWorn?: (w: Worn) => void) => loader.load(url, gltf => {
      if (stopped) return;
      const chosen = new URL(url, location.href).searchParams.get('metal') ?? '';
      const piece = gltf.scene; dress(piece, wornStudio.texture, chosen); piece.updateMatrixWorld(true);
      const isWrist = cat === 'watch' || cat === 'bracelet' || cat === 'bangle';
      let head: Object3D | undefined, clasp: Object3D | undefined, crown: Object3D | undefined, crownSize = 0;
      piece.traverse(o => {
        if (o.name.replace(/_/g, ' ') === 'Watch head') head = o; if (!clasp && o.userData?.ames_link === 0) clasp = o;
        const m = o as Mesh;
        if (m.isMesh && m.userData?.ames_gemstone_id && !(m as unknown as { isInstancedMesh?: boolean }).isInstancedMesh) {
          const sz = new Box3().setFromObject(m).getSize(new Vector3()).length(); if (sz > crownSize) { crownSize = sz; crown = m; }
        }
      });
      const size = new Box3().setFromObject(piece).getSize(new Vector3());
      const unit = Math.max(size.x, size.y, size.z) < 1 ? 1000 : 1;     // metres (the CAD library) or millimetres
      const centreOf = (o: Object3D) => new Box3().setFromObject(o).getCenter(new Vector3());
      // a ring: the band alone decides its axis, centre and bore (the stone and setting reach well past it); the largest
      // stone says which way is up, so the stone faces the back of the hand
      const loop = isWrist
        ? fitLoop(piece, head ? { up: head.getWorldPosition(new Vector3()) } : clasp ? { down: clasp.getWorldPosition(new Vector3()) } : undefined)
        : fitLoop(piece, crown ? { up: centreOf(crown) } : undefined, ringBand(piece));
      piece.traverse(o => { if ((o as Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      const mount = new Group(); mount.matrixAutoUpdate = false; mount.add(piece);
      const w: Worn = { category: cat, wrist: isWrist, piece, loop, unit, mount, contact: null, restoreLinks: null, hang: null };
      worn.push(w); attach(); onWorn?.(w);
      admire.play(performance.now() + 350);                               // the piece goes on: the fingers flutter once
    }, undefined, () => setStatus('This piece could not be loaded.'));
    if (new URLSearchParams(location.search).get('handtest') !== 'bare') wear(model, category);
    let companion: Worn | null = null;
    const removeWorn = (w: Worn) => {
      w.mount.parent?.remove(w.mount); w.restoreLinks?.(); worn.splice(worn.indexOf(w), 1);
      w.piece.traverse(o => { const m = o as Mesh; if (m.isMesh) { m.geometry?.dispose(); [m.material].flat().forEach(x => (x as Material)?.dispose()); } });
      refit();
    };

    // --- live puppet + gestures ------------------------------------------------------------------------------------
    const restQuats = relaxed ?? built.bones.map(b => b.quaternion.clone()), targets = restQuats.map(q => q.clone());
    const admire = new HandAdmire();
    // ?handtest=1 (tests only): an open hand, fingers comfortably spread, no showcase motion, and a hook to turn the
    // view about the arm (so a recording can show the back, the side and the palm, like a capture)
    const handTest = new URLSearchParams(location.search).get('handtest');
    if (handTest) {
      restQuats.forEach((q, i) => { q.identity(); if (i >= 5 && (i - 5) % 4 === 0) { const f = (i - 5) / 4; q.setFromAxisAngle(new Vector3(0, 0, -1), [-6, 0, 5, 10][f] * Math.PI / 180); } });
      targets.forEach((q, i) => q.copy(restQuats[i]));
      (window as unknown as Record<string, unknown>).__amesHandView = (yawDeg: number, pitchDeg = 0) => {
        viewTarget.setFromAxisAngle(new Vector3(0, 1, 0), yawDeg * Math.PI / 180).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), pitchDeg * Math.PI / 180)); viewTurn.copy(viewTarget); quietUntil = Infinity;
      };
      (window as unknown as Record<string, unknown>).__amesHandBones = (pose: Record<number, [number, number, number]>) => {
        // bend given bones (degrees about the bone's local x, y, z) on top of the open hand: finger wiggles in tests
        for (const [b, [x, y, z]] of Object.entries(pose)) targets[+b].copy(restQuats[+b]).multiply(new Quaternion().setFromEuler(new (built.bones[0].rotation.constructor as typeof import('three').Euler)(x * Math.PI / 180, y * Math.PI / 180, z * Math.PI / 180)));
      };
    }
    built.bones.forEach((b, i) => b.quaternion.copy(restQuats[i]));       // rest: a relaxed hand, never splayed
    refit(true);
    const handTarget = new Vector3(), handPos = new Vector3();
    const viewTurn = new Quaternion(), viewTarget = new Quaternion();
    let showcase = 0, showcaseBlend = 0, quietUntil = 0, handSeen = false, frozen = false, pausedShowcase = false, resetting = 0;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const tumble = (t: number) => new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), t * Math.PI / 6 + 0.09 * Math.sin(t * Math.PI / 6))
      .premultiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 18 * Math.sin(2 * Math.PI * t / 20)))
      .premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 36 * Math.sin(2 * Math.PI * t / 29.3)));

    let stream: MediaStream | undefined, tracker: HandLandmarker | undefined, frameHandle = 0;
    const video = document.createElement('video'); video.muted = true; video.playsInline = true;
    const worldFilter = new OneEuro(1.1, 4), imageFilter = new OneEuro(1.1, 18);
    const gate = new TrackingGate(), dorsalSide = new DorsalSide(), controls = new WandController(), lift = new Lift(), showDebug = gestureDebugEnabled();
    // the live wand output, read by the render loop every frame (a mutable ref, never React state per frame)
    const wand = { yaw: 0, pitch: 0, active: false, glint: null as WandOutput['glint'] };
    let debugAt = 0;
    const setDebug = (g: WandOutput) => { const t = performance.now(); if (t - debugAt > 100) { debugAt = t; setDebugReadout(g); } };   // TEMPORARY
    let previous: { x: number; y: number; size: number } | null = null, lastTime = 0, flipped = false, lastGesture = '';
    const resetFrom = new Quaternion(); let resetDistance = DEFAULT_DISTANCE;

    function onFrame(now: number) {
      if (!tracker || stopped) return;
      const result = tracker.detectForVideo(video, now);
      const image = result.landmarks?.[0], world = result.worldLandmarks?.[0], label = result.handedness?.[0]?.[0];
      const cam = cameraFor(video.videoWidth, video.videoHeight);
      let confident = !!image && !!world && image.length === 21 && (label?.score ?? 1) >= 0.6;
      if (confident && image) {
        const span = Math.hypot((image[5].x - image[17].x) * cam.width, (image[5].y - image[17].y) * cam.height) / cam.width;
        const next = { x: image[0].x, y: image[0].y, size: span };
        confident = span > 0.03 && plausibleStep(previous, next, now - lastTime); previous = next;
      } else previous = null;
      lastTime = now;
      const state = gate.update(confident, now);
      if (state === 'tracking' && image && world) {
        const unpack = (a: number[]) => Array.from({ length: 21 }, (_, i) => ({ x: a[3 * i], y: a[3 * i + 1], z: a[3 * i + 2] }));
        const img = unpack(imageFilter.filter(image.flatMap(p => [p.x, p.y, p.z]), now)), wld = unpack(worldFilter.filter(world.flatMap(p => [p.x, p.y, p.z]), now));
        const lifted = liftHand(img, wld, cam);
        if (lifted) {
          const pts = lifted.points.map(p => new Vector3(p[0], p[1], p[2]).multiplyScalar(1000));
          const dorsal = dorsalSide.update(lifted.points, label?.categoryName === 'Left' ? 1 : -1);
          const flip = handednessFlip(pts, new Vector3(...dorsal), shape.side);
          if (flip !== flipped) { flipped = flip; mirror.scale.x = flip ? -1 : 1; mirror.position.x = flip ? centre.x : -centre.x; }
          // Solve in the model's handedness: a mirrored model sees the live hand mirrored too.
          const live = flip ? pts.map(p => new Vector3(-p.x, p.y, p.z)) : pts;
          const local = clampPose(solvePose(built.rest, live), built.rest);   // anatomical limits: never bends backwards
          local.forEach((q, i) => targets[i].copy(q));
          // Follow the hand across the frame, gently (the view stays centred on the piece).
          handTarget.set((pts[0].x + pts[9].x) / 2 * 0.35, (pts[0].y + pts[9].y) / 2 * 0.35, 0);
          // Gestures (wand-gestures.ts): orientation-invariant, confidence-gated; motion is a velocity the render loop
          // integrates, so the spin is smooth at display rate whatever the camera rate.
          const world = lifted.points.map(p => ({ x: p[0], y: p[1], z: p[2] }));
          const g = controls.step(world, label?.score ?? 1, now);
          frozen = g.frozen;
          wand.yaw = g.velocity.yaw; wand.pitch = g.velocity.pitch; wand.active = g.active; wand.glint = g.glint;
          if (g.lockedIn) hapticTick();
          if (g.zoom !== 1) { const z = zoomRange(fit); targetDistance = Math.max(z.min, Math.min(z.max, targetDistance / g.zoom)); }
          if (g.reset) { resetting = now; resetFrom.copy(viewTurn); resetDistance = distance; }
          if (showDebug) setDebug(g);
          const label2 = g.pose === 'wand' ? 'Levitate' : g.pose === 'double' ? 'Sweep' : g.pose === 'pinch' ? 'Zoom' : g.pose === 'palm' ? (g.frozen ? 'Frozen' : 'Unfrozen') : g.pose === 'fist' ? 'Reset' : g.frozen ? 'Frozen' : '';
          if (label2 !== lastGesture) { lastGesture = label2; setGesture(label2); }
        }
        handSeen = true; quietUntil = now + 5000;
      } else if (state === 'hidden') {
        imageFilter.reset(); worldFilter.reset(); dorsalSide.reset();
        targets.forEach((q, i) => q.copy(restQuats[i]));                  // hand gone: settle back to the relaxed pose
        { const g = controls.lost(now); frozen = g.frozen; wand.yaw = wand.pitch = 0; wand.active = false; wand.glint = null; if (showDebug) setDebug(g); }
        if (handSeen) { handSeen = false; quietUntil = now + 5000; if (lastGesture) { lastGesture = ''; setGesture(''); } }
      }
    }
    function schedule() {
      if (stopped) return;
      const v = video as HTMLVideoElement & { requestVideoFrameCallback?: (cb: (now: number) => void) => number };
      if (v.requestVideoFrameCallback) frameHandle = v.requestVideoFrameCallback(now => { try { onFrame(now); } catch (e) { console.warn('Hand tracking stopped:', e); return; } schedule(); });
      else { let t = -1; const tick = (now: number) => { if (stopped) return; if (video.currentTime !== t) { t = video.currentTime; onFrame(now); } requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
    }
    async function startTracking() {
      setStatus('Starting the camera…');
      const assets = trackingAssets(); void assets.catch(() => {});
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } });
      if (stopped || !trackingOn) { stream.getTracks().forEach(t => t.stop()); stream = undefined; return; }
      video.srcObject = stream; await video.play();
      setStatus('Loading hand tracking…');
      const { HandLandmarker, files, bytes } = await assets;
      if (stopped) return;
      tracker = await HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetBuffer: bytes.slice(), delegate: 'GPU' }, runningMode: 'VIDEO', numHands: 1, minHandDetectionConfidence: 0.6, minHandPresenceConfidence: 0.6, minTrackingConfidence: 0.6 });
      if (stopped || !trackingOn) { tracker.close(); tracker = undefined; return; }
      setStatus(''); schedule();
    }
    function stopTracking() {
      const v = video as HTMLVideoElement & { cancelVideoFrameCallback?: (h: number) => void }; if (frameHandle) v.cancelVideoFrameCallback?.(frameHandle);
      frameHandle = 0; stream?.getTracks().forEach(t => t.stop()); stream = undefined; video.srcObject = null; tracker?.close(); tracker = undefined;
      gate.reset(); handSeen = false; quietUntil = performance.now() + 5000; setStatus(''); setGesture('');
    }

    // Touch / mouse still works: drag to turn, wheel to zoom.
    let drag: { x: number; y: number } | null = null;
    let tap: { x: number; y: number; t: number } | null = null;
    const down = (e: PointerEvent) => { tap = { x: e.clientX, y: e.clientY, t: performance.now() }; drag = { x: e.clientX, y: e.clientY }; quietUntil = performance.now() + 5000; canvas.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => {
      if (!drag) return; const r = canvas.getBoundingClientRect();
      viewTarget.premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (e.clientX - drag.x) / r.width * Math.PI));
      viewTarget.premultiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), (e.clientY - drag.y) / r.height * Math.PI));
      drag = { x: e.clientX, y: e.clientY }; quietUntil = performance.now() + 5000;
    };
    const up = (e: PointerEvent) => {
      drag = null;
      // a tap (not a drag) on the hand or the piece replays the admire, once
      if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 8 && performance.now() - tap.t < 400) {
        const r = canvas.getBoundingClientRect(), ray = new Raycaster();
        ray.setFromCamera(new Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
        if (ray.intersectObjects([built.mesh, ...worn.map(w => w.piece)], true).length) admire.play(performance.now());
      }
      tap = null;
    };
    const wheel = (e: WheelEvent) => { e.preventDefault(); const z = zoomRange(fit); targetDistance = Math.max(z.min, Math.min(z.max, targetDistance * Math.exp(e.deltaY * 0.001))); quietUntil = performance.now() + 5000; };
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('wheel', wheel, { passive: false });

    // --- render loop: ease bones and view toward their targets (EMA 0.3 at 30 fps, frame-rate independent) ------
    let last = performance.now();
        function render(now: number) {
      if (stopped) return;
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const ease = 1 - Math.pow(0.7, dt * 30);
      built.bones.forEach((b, i) => b.quaternion.slerp(targets[i], ease));
      admire.apply(now, built.bones, built.rest, reduced.matches || handSeen);   // the admire flutter, on top of the pose
      if (skinUniforms) {
        jointBends(built.bones, skinUniforms.bends.value);
        // a linked bracelet re-hangs as the wrist turns: gravity across the wrist, smoothed, re-laid past 4°
        for (const w of worn) {
          const h = w.hang; if (!h) continue;
          const g = gravityAcross(h.bone, h.side, h.up); if (Math.hypot(g.s, g.u) < 0.25) continue;   // arm pointing up or down
          let d = Math.atan2(g.u, g.s) - h.smooth; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
          h.smooth += d * 0.25;
          let off = h.smooth - h.angle; while (off > Math.PI) off -= 2 * Math.PI; while (off < -Math.PI) off += 2 * Math.PI;
          if (Math.abs(off) > 0.07) { h.angle = h.smooth; h.relay({ s: Math.cos(h.angle), u: Math.sin(h.angle) }); }
        }
        // contact shading where each piece meets the skin (the shader takes two)
        view.updateMatrixWorld(true);
        let n = 0;
        for (const w of worn) {
          if (!w.contact || n >= 2) continue;
          const ct = w.contact, c = ct.bone.localToWorld(ct.at.clone()), a = ct.bone.localToWorld(ct.at.clone().add(ct.axis)).sub(c).normalize();
          skinUniforms.contactCentre.value[n].copy(c); skinUniforms.contactAxis.value[n].copy(a);
          skinUniforms.contactSize.value[n].set(ct.radius, ct.half, w.wrist ? 3.2 : 2.2, 0); n++;
        }
        skinUniforms.contactCount.value = n;
      }
      handPos.lerp(handTarget, ease); hand.position.copy(handPos);
      if (resetting) {
        // Fist held: ease back to the default view over one second.
        const t = Math.min(1, (now - resetting) / 1000), s = t * t * (3 - 2 * t);
        viewTarget.slerpQuaternions(resetFrom, new Quaternion(), s); viewTurn.copy(viewTarget);
        targetDistance = distance = resetDistance + (fit.distance - resetDistance) * s;
        if (t >= 1) resetting = 0;
      }
      // the wand: integrate the gesture's angular velocity (already eased to stops) at display rate
      if (!resetting && (wand.yaw || wand.pitch)) {
        viewTarget.premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), wand.yaw * dt));
        viewTarget.premultiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), wand.pitch * dt));
        viewTurn.copy(viewTarget);                                             // velocity is already smooth: no extra lag
      }
      // the lift: 1.00 -> 1.03 and a warm rim glow while a motion gesture holds the piece; a glint at the fingertip
      const lv = lift.update(wand.active && !reduced.matches, now);
      view.scale.setScalar(1 + 0.03 * lv); rimGlow.intensity = 1.6 * lv;
      const gl = glintRef.current;
      if (gl) {
        if (wand.glint && handSeen) {
          // on the twin's own fingertip (index, or between index and middle), projected to the screen
          view.updateMatrixWorld(true);
          const t = built.bones[8].getWorldPosition(new Vector3());
          if (wand.glint === 'pair') t.lerp(built.bones[12].getWorldPosition(new Vector3()), 0.5);
          t.project(camera);
          const r = gl.parentElement!.getBoundingClientRect();
          gl.style.opacity = '0.4'; gl.style.transform = `translate(${(t.x + 1) / 2 * r.width - 6}px, ${(1 - t.y) / 2 * r.height - 6}px)`;
        }
        else gl.style.opacity = '0';
      }
      viewTurn.slerp(viewTarget, 1 - Math.pow(0.85, dt * 60));
      // Showcase: only with no hand in view, no hand on the piece, after 5 quiet seconds, blending in over 1 s.
      const idle = !handSeen && !drag && now > quietUntil && !frozen && !pausedShowcase && !reduced.matches && !document.hidden;
      showcaseBlend = Math.max(0, Math.min(1, showcaseBlend + (idle ? dt : -1)));
      if (idle) showcase += dt * showcaseBlend * showcaseBlend * (3 - 2 * showcaseBlend);
      view.quaternion.copy(viewTurn).multiply(showcaseBlend > 0 ? new Quaternion().slerp(tumble(showcase), showcaseBlend) : new Quaternion());
      if (centre.distanceToSquared(fitCentre) > 0.01) {                    // smooth reframing (finger or piece change)
        centre.lerp(fitCentre, 1 - Math.pow(0.85, dt * 60));
        mirror.position.set(mirror.scale.x < 0 ? centre.x : -centre.x, -centre.y, -centre.z);
      }
      distance += (targetDistance - distance) * (1 - Math.pow(0.8, dt * 60));
      camera.position.set(0, 0, distance); camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
      admire.restore(built.bones);
      raf = requestAnimationFrame(render);
    }
    const resize = () => { const r = host.getBoundingClientRect(); if (!r.width || !r.height) return; renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.updateProjectionMatrix(); refit(); };   // refit on every size / orientation change
    const observer = new ResizeObserver(resize); observer.observe(host); resize();
    raf = requestAnimationFrame(render);

    let trackingOn = false;
    api.current = {
      track: on => {
        if (on === trackingOn) return; trackingOn = on;
        if (on) void startTracking().catch(() => { stopTracking(); trackingOn = false; setStatus('The camera is not available. You can still turn the piece by dragging.'); setTracking(false); });
        else stopTracking();
      },
      finger: f => { fingerIndex = f; attach(); admire.play(performance.now() + 250); },
      companion: on => {
        if (!companionPiece) return;
        if (!on) { if (companion) removeWorn(companion); companion = null; return; }
        if (!companion) wear(companionPiece.interactiveGlb, companionPiece.category, w => { companion = w; });
      },
      pause: p => { pausedShowcase = p; },
      tone: hex => liveTone(hex),
      snap: async () => {
        const size = renderer.getSize(new Vector2()), ratio = renderer.getPixelRatio();
        const w = 2048, h = Math.round(2048 * size.y / size.x);
        renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.render(scene, camera);
        const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/png'));
        renderer.setPixelRatio(ratio); renderer.setSize(size.x, size.y, false); renderer.render(scene, camera);
        return blob;
      },
    };
    api.current.finger(finger); api.current.pause(paused); api.current.track(tracking); api.current.companion(together);

    return () => {
      stopped = true; cancelAnimationFrame(raf); observer.disconnect(); api.current = null;
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('wheel', wheel);
      stopTracking();
      worn.forEach(w => w.piece.traverse(o => { const m = o as Mesh; if (m.isMesh) { m.geometry?.dispose(); [m.material].flat().forEach(x => (x as Material)?.dispose()); } }));
      disposables.forEach(d => d.dispose());
    };
    // finger, paused and tracking are pushed through api.current; they must not rebuild the scene.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, category, wrist, handKey, scanning, template]);

  async function finishScan(scan: ScanResult) {
    // The measured hand goes to the preview first; the saved hand changes only when the customer confirms it.
    setTune({ size: 1, fingers: 1, tone: 0 });
    setDraft({ morph: scan.morph, tone: scan.tone, texture: scan.texture, shape: scan.shape, measured: scan.morph.middle, isNew: true });
    setScanning(false);
    return true;
  }
  function fineTune() {
    if (!profile?.morph) return;
    const m = profile.morph, measured = m.middle;
    setTune({ size: 1, fingers: m.fingerLength, tone: m.toneShift });
    setDraft({ morph: m, tone: profile.tone, texture: profile.texture, shape: profile.shape, measured, isNew: false }); setSheet(false);
  }
  function confirmHand() {
    if (!draft) return;
    const morph: HandMorph = { ...draft.morph, middle: draft.measured * tune.size, fingerLength: tune.fingers, toneShift: tune.tone };
    try {
      const real = template && template !== 'failed' ? template : null;
      const shape = real ? shapeFromMorph(templateMeasure(real), morph) : draft.shape;
      saveProfile({ shape, tone: draft.tone, texture: draft.texture, morph });
      setDraft(null); setNotice(draft.isNew ? 'Your hand is saved on this device.' : 'Your hand is updated.');
    } catch { setNotice('Your hand could not be saved on this device. Your previous hand is unchanged.'); }
  }
  function setScannedToneShift(shift: number) {
    if (!profile?.morph) return;
    try { saveProfile({ shape: profile.shape, tone: profile.tone, texture: profile.texture, morph: { ...profile.morph, toneShift: shift } }); } catch { /* keep the shown tone */ }
  }
  async function takePhoto() {
    const blob = await api.current?.snap(); if (!blob) return;
    setPhoto(old => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(blob); });
  }

  if (scanning) return <HandCapture onDone={finishScan} onCancel={() => setScanning(false)} />;
  // The stage is the product: everything else is a floating icon, a sheet or a menu, opened only when asked.
  const bubble = 'flex h-11 w-11 items-center justify-center rounded-full shadow-lg';
  const bubbleStyle = { background: '#ffffff', color: '#0c3b2e' };
  const firstVisit = !profile;
  return <div className="relative h-full w-full overflow-hidden text-white" data-try-on-stage>
    <div ref={box} className="absolute inset-0">
      <canvas ref={canvasRef} className="block h-full w-full touch-none" aria-label={profile ? 'Your 3D hand wearing the piece' : 'A 3D hand wearing the piece'} />
    </div>
      {/* the wand's glint: warm gold, ~6 px, additive, at the active fingertip (moved by the render loop) */}
      <div ref={glintRef} aria-hidden className="pointer-events-none absolute left-0 top-0 h-3 w-3 rounded-full opacity-0 transition-opacity duration-150" style={{ background: 'radial-gradient(circle, rgba(255,232,170,1) 0%, rgba(240,196,110,0.6) 40%, rgba(240,196,110,0) 70%)', mixBlendMode: 'plus-lighter', filter: 'blur(0.5px)' }} />
      {debugReadout && <pre className="pointer-events-none absolute left-2 top-2 rounded bg-black/60 p-2 text-[10px] leading-tight text-white">{`${debugReadout.state} ${debugReadout.pose} (${debugReadout.candidate})\next ${debugReadout.extended.map(e => (e ? 1 : 0)).join('')} pinch ${debugReadout.pinchRatio.toFixed(2)} aim ${debugReadout.aimDeg.toFixed(0)}°\n${debugReadout.effect}${debugReadout.frozen ? ' · frozen' : ''}`}</pre>}

    {/* top: close, (first visit) the name, one status line, settings and more */}
    <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
      {onClose ? <button type="button" aria-label="Back" onClick={onClose} className={`pointer-events-auto ${bubble}`} style={bubbleStyle}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" /></svg></button> : <span />}
      <div className="min-w-0 flex-1 pt-1 text-center" style={{ textShadow: '0 1px 6px rgba(0,0,0,.6)' }}>
        {firstVisit && title && <p className="truncate" style={{ fontFamily: 'var(--font-satoshi)', fontSize: 17 }}>{title}</p>}
        {(status || gesture || notice) && <p role="status" className="truncate text-xs">{status || gesture || notice}</p>}
      </div>
      <div className="pointer-events-auto flex gap-2">
        <button type="button" aria-label="Customize" aria-expanded={sheet} onClick={() => { setSheet(true); setMenu(false); }} className={bubble} style={bubbleStyle} data-customize>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg></button>
        <button type="button" aria-label="More" aria-expanded={menu} onClick={() => setMenu(m => !m)} className={bubble} style={bubbleStyle} data-more>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg></button>
      </div>
    </div>

    {/* ••• : utilities */}
    {menu && <div role="menu" className="absolute right-3 top-16 z-20 min-w-48 overflow-hidden rounded-2xl bg-black/85 py-1 text-sm shadow-xl backdrop-blur" data-more-menu>
      <button role="menuitem" type="button" className="block w-full px-4 py-3 text-left" onClick={() => { setMenu(false); void takePhoto(); }}>Take photo</button>
      {companionPiece && <button role="menuitem" type="button" className="block w-full px-4 py-3 text-left" onClick={() => { setMenu(false); setTogether(t => !t); }} data-wear-together>{together ? `Remove the ${companionPiece.name.toLowerCase()}` : `Wear with the ${companionPiece.name.toLowerCase()}`}</button>}
      {onLiveCamera && <button role="menuitem" type="button" className="block w-full px-4 py-3 text-left" onClick={() => { setMenu(false); onLiveCamera(); }}>Live camera view</button>}
      {onClose && <button role="menuitem" type="button" className="block w-full px-4 py-3 text-left" onClick={() => { setMenu(false); onClose(); }}>Piece only</button>}
    </div>}

    {/* one primary action, only until a hand is saved */}
    {/* the real hand: the live camera with the piece composited like film (ArTryOn + reality.ts) */}
    {!sheet && !draft && <div className="absolute inset-x-0 bottom-6 flex justify-center gap-3">
      {onLiveCamera && <button type="button" onClick={onLiveCamera} className="min-h-12 rounded-full px-6 text-sm font-medium shadow-lg" style={bubbleStyle} data-live-camera>On my real hand</button>}
      {firstVisit && <button type="button" onClick={() => setScanning(true)} className="min-h-12 rounded-full px-6 text-sm font-medium shadow-lg" style={bubbleStyle} data-primary>Scan your hand</button>}
    </div>}

    {/* gesture tips, once */}
    {coach && <button type="button" onClick={() => { setCoach(false); store.set(TIPS_KEY, '1'); }} className="absolute inset-x-6 bottom-6 z-20 rounded-2xl bg-black/80 p-4 text-left text-xs leading-5 shadow-xl" data-coach-marks>
      <span className="mb-1 block text-sm">Move the piece with your hand</span>
      <span className="grid grid-cols-2 gap-x-4"><span>☝️ Point · turn</span><span>✌️ Two fingers · tilt</span><span>🤏 Pinch · zoom</span><span>✋ Palm · freeze</span><span>✊ Fist · reset</span><span className="opacity-70">Tap to close</span></span>
    </button>}

    {/* Preview: the measured hand on screen, three fine-tuning sliders, saved only when confirmed */}
    {draft && <div role="dialog" aria-label="Your 3D hand" className="absolute inset-x-0 bottom-0 z-30 max-h-[70%] overflow-y-auto rounded-t-3xl bg-[#0b2f26]/95 p-5 pb-6 text-sm shadow-2xl" data-hand-preview>
      <p style={{ fontFamily: 'var(--font-satoshi)', fontSize: 18 }}>{draft.isNew ? 'Is this your hand?' : 'Fine-tune your hand'}</p>
      <p className="mb-3 text-xs opacity-90">Hold your hand next to the screen and compare. {draft.morph.sizeFrom === 'average' && draft.isNew ? 'The size starts from an average adult hand: set it to match yours.' : ''}</p>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs" role="group" aria-label="Which hand">Which hand
        {(['left', 'right'] as const).map(sd => <button key={sd} type="button" aria-pressed={draft.morph.side === sd} className="min-h-9 rounded-full px-4" style={draft.morph.side === sd ? bubbleStyle : { border: '1px solid rgba(255,255,255,.6)' }}
          onClick={() => setDraft(d => d && { ...d, morph: { ...d.morph, side: sd }, shape: { ...d.shape, side: sd } })} data-hand-side={sd}>{sd === 'left' ? 'Left' : 'Right'}</button>)}</div>
      <details className="mb-3 text-xs" data-fit-details>
        <summary className="min-h-9 cursor-pointer py-2">Ring size, wrist and nails <span className="opacity-80">· optional, for the truest fit</span></summary>
      <div className="mb-3 grid grid-cols-2 gap-3 text-xs">
        <label className="block">Ring size, if you know it
          <select className="mt-1 block min-h-10 w-full rounded-xl bg-white px-2 text-[#0c3b2e]" value={draft.morph.ringSize ?? ''} data-ring-size
            onChange={e => {
              const us = e.target.value ? Number(e.target.value) : null, real = template && template !== 'failed' ? template : null;
              setDraft(d => d && { ...d, morph: { ...d.morph, ringSize: us } });
              const r = RING_SIZES.find(x => x.us === us);
              if (r && real) {
                const sh = shapeFromMorph(templateMeasure(real), { ...draft.morph, middle: draft.measured * tune.size, fingerLength: tune.fingers });
                setTune(t => ({ ...t, size: Math.min(1.35, Math.max(0.7, t.size * sizeForRing(sh.fingers[3], r.mm))) }));
              }
            }}>
            <option value="">Not sure</option>
            {RING_SIZES.map(r => <option key={r.us} value={r.us}>US {r.us} · UK/SA {r.uk}</option>)}
          </select></label>
        <label className="block">Wrist size, if you know it
          <span className="mt-1 flex items-center gap-1"><input type="number" inputMode="decimal" min={12} max={25} step={0.5} placeholder="cm" className="min-h-10 w-full rounded-xl bg-white px-2 text-[#0c3b2e]" data-wrist-cm
            defaultValue={draft.morph.wristCm ?? ''} onChange={e => { const v = Number(e.target.value); setDraft(d => d && { ...d, morph: { ...d.morph, wristCm: v >= 12 && v <= 25 ? v : null } }); }} />cm</span></label>
      </div>
      <div className="mb-3 grid grid-cols-2 gap-3 text-xs">
        <label className="block">Nail length
          <select className="mt-1 block min-h-10 w-full rounded-xl bg-white px-2 text-[#0c3b2e]" value={draft.morph.nailShape?.length ?? ''} data-nail-length
            onChange={e => { const v = e.target.value; setDraft(d => d && { ...d, morph: { ...d.morph, nailShape: v ? { length: Number(v), outline: d.morph.nailShape?.outline ?? 'round' } : null } }); }}>
            <option value="">Natural</option>{NAIL_LENGTHS.map(([mm, name]) => <option key={mm} value={mm}>{name}</option>)}
          </select></label>
        <label className="block">Nail shape
          <select className="mt-1 block min-h-10 w-full rounded-xl bg-white px-2 text-[#0c3b2e]" value={draft.morph.nailShape?.outline ?? 'round'} data-nail-shape
            onChange={e => { const o = e.target.value as NailOutline; setDraft(d => d && { ...d, morph: { ...d.morph, nailShape: { length: d.morph.nailShape?.length ?? 1.4, outline: o } } }); }}>
            {(['round', 'oval', 'square', 'almond'] as const).map(o => <option key={o} value={o}>{o[0].toUpperCase() + o.slice(1)}</option>)}
          </select></label>
      </div>
      </details>
      <label className="mb-3 block text-xs">Hand size <span className="opacity-80">· middle finger {Math.round(draft.measured * tune.size)} mm</span>
        <input type="range" min={0.7} max={1.35} step={0.01} value={tune.size} onChange={e => setTune(t => ({ ...t, size: Number(e.target.value) }))} className="mt-1 w-full" style={{ accentColor: '#ffffff' }} data-tune-size /></label>
      <label className="mb-3 block text-xs">Finger length <span className="opacity-80">· {tune.fingers >= 1 ? '+' : ''}{Math.round((tune.fingers - 1) * 100)}%</span>
        <input type="range" min={0.9} max={1.1} step={0.01} value={tune.fingers} onChange={e => setTune(t => ({ ...t, fingers: Number(e.target.value) }))} className="mt-1 w-full" style={{ accentColor: '#ffffff' }} data-tune-fingers /></label>
      <label className="mb-4 block text-xs">Skin tone <span className="opacity-80">· from your photo, lighter or darker</span>
        <input type="range" min={-0.25} max={0.25} step={0.01} value={tune.tone} onChange={e => setTune(t => ({ ...t, tone: Number(e.target.value) }))} className="mt-1 w-full"
          style={{ accentColor: '#ffffff', background: `linear-gradient(90deg, ${shiftTone(draft.tone, -0.25)}, ${draft.tone}, ${shiftTone(draft.tone, 0.25)})`, height: 10, borderRadius: 6 }} data-tune-tone /></label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={confirmHand} className="min-h-11 rounded-full px-6 font-medium shadow-lg" style={bubbleStyle} data-confirm-hand>{draft.isNew ? 'Save my hand' : 'Save'}</button>
        {draft.isNew && <button type="button" className="min-h-10 px-2 text-xs underline" onClick={() => { setDraft(null); setScanning(true); }}>Retake</button>}
        <button type="button" className="min-h-10 px-2 text-xs underline" onClick={() => setDraft(null)}>{draft.isNew ? 'Cancel' : 'Back'}</button>
      </div>
      {!draft.texture && draft.isNew && <p className="mt-2 text-[11px] opacity-80">The photo was not sharp or bright enough to use as your skin, so the standard skin detail is used with your tone.</p>}
    </div>}

    {/* Customize: set-up controls, closed by default */}
    {sheet && <div className="absolute inset-0 z-30 flex items-end bg-black/40" onClick={() => setSheet(false)}>
      <div role="dialog" aria-label="Customize" className="max-h-[80%] w-full overflow-y-auto rounded-t-3xl bg-[#0b2f26] p-5 pb-7 text-sm shadow-2xl" onClick={e => e.stopPropagation()} data-customize-sheet>
        <div className="mb-3 flex items-center justify-between"><p style={{ fontFamily: 'var(--font-satoshi)', fontSize: 18 }}>Customize</p>
          <button type="button" aria-label="Close" onClick={() => setSheet(false)} className={bubble} style={bubbleStyle}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 6l12 12M18 6L6 18" /></svg></button></div>
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="ames-pill min-h-10 rounded-full px-4" onClick={() => { setSheet(false); setScanning(true); }}>{profile ? 'Re-scan my hand' : 'Scan my hand'}</button>
            {(profile || twinFace) && !confirmDelete && <button type="button" className="min-h-10 px-2 underline" onClick={() => setConfirmDelete(true)} data-delete-twin>Delete my twin</button>}
          </div>
          {confirmDelete && <div role="group" aria-label="Confirm hand deletion" className="text-xs"><p>Delete your twin from this device: your hand and face scans, their measurements, photos and skin tone?</p>
            <button type="button" className="min-h-10 px-2 underline" onClick={() => { try { deleteTwin(); setToneChoice(null); setNotice('Your twin is deleted: face, hand and skin tone.'); } catch { setNotice('Deletion failed. Try again.'); } setConfirmDelete(false); }}>Delete</button>
            <button type="button" autoFocus className="min-h-10 px-2 underline" onClick={() => setConfirmDelete(false)}>Cancel</button></div>}
          <p className="flex items-center gap-1 text-xs opacity-90">
            <span>{profile || twinFace ? `Your twin (${[twinFace && 'face', profile && 'hand'].filter(Boolean).join(' and ')}) is saved only on this device.` : 'Your scan stays on this device.'}</span>
            <button type="button" aria-label="About your hand data" aria-expanded={privacyOpen} onClick={() => setPrivacyOpen(o => !o)} className="flex h-5 w-5 items-center justify-center rounded-full border border-white/60 text-[10px]">i</button>
          </p>
          {privacyOpen && <p className="text-xs opacity-90">Your twin is one identity: the face and hand scans share one skin tone. The photos, measurements and tone are kept in this browser only and never uploaded. {twinFace ? '' : 'Add your face from any earring or necklace. '}Delete them here at any time.</p>}
          {profile?.morph
            ? <label className="block"><span className="text-xs">Skin tone <span className="opacity-80">(from your scan: lighter or darker)</span></span>
                <input type="range" min={-0.25} max={0.25} step={0.01} value={profile.morph.toneShift} aria-valuetext={tone}
                  onChange={e => setScannedToneShift(Number(e.target.value))} className="mt-1 w-full" data-skin-tone
                  style={{ accentColor: '#ffffff', background: `linear-gradient(90deg, ${shiftTone(profile.tone, -0.25)}, ${profile.tone}, ${shiftTone(profile.tone, 0.25)})`, height: 10, borderRadius: 6 }} />
                <button type="button" className="mt-2 text-xs underline" onClick={fineTune} data-fine-tune>Fine-tune my hand</button>
              </label>
            : <label className="block"><span className="text-xs">Skin tone</span>
                <input type="range" min={0} max={TONES.length - 1} step={1} value={Math.max(0, TONES.indexOf(tone))} aria-valuetext={tone}
                  onChange={e => { const hex = TONES[Number(e.target.value)]; setToneChoice(hex); store.set(TONE_KEY, hex); }} className="mt-1 w-full" data-skin-tone
                  style={{ accentColor: '#ffffff', background: `linear-gradient(90deg, ${TONES.join(',')})`, height: 10, borderRadius: 6 }} />
                {toneChoice && profile && <button type="button" className="mt-1 text-xs underline" onClick={() => { setToneChoice(null); store.set(TONE_KEY, null); }}>Use my scanned tone</button>}
              </label>}
          <label className="flex items-center justify-between gap-3"><span>Move the piece with my hand <span className="block text-xs opacity-80">Uses the camera on this device</span></span>
            <input type="checkbox" checked={tracking} onChange={e => setTracking(e.target.checked)} className="h-5 w-5" data-gestures-toggle /></label>
          {!wrist && <label className="flex items-center justify-between gap-3">Ring finger <select value={finger} onChange={e => setFinger(Number(e.target.value))} className="rounded bg-black/30 px-2 py-1">{FINGERS.map((n, i) => <option key={n} value={i}>{n}</option>)}</select></label>}
          <label className="flex items-center justify-between gap-3">Turn slowly when idle <input type="checkbox" checked={!paused} onChange={e => setPaused(!e.target.checked)} className="h-5 w-5" /></label>
          <button type="button" className="text-xs underline" onClick={() => { store.set(TIPS_KEY, null); setSheet(false); if (tracking) setCoach(true); else setTracking(true); }}>Show gesture tips again</button>
        </div>
      </div>
    </div>}

    {photo && <figure className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-black/85 p-4 text-center text-xs">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo} alt="Your try-on photo" className="max-h-[75%] max-w-full rounded-xl" />
      <figcaption className="flex justify-center gap-4"><a className="underline" href={photo} download="houseofames-try-on.png">Save photo</a>
        {typeof navigator !== 'undefined' && 'share' in navigator && <button type="button" className="underline" onClick={() => { void fetch(photo).then(r => r.blob()).then(b => navigator.share({ files: [new File([b], 'houseofames-try-on.png', { type: 'image/png' })] })).catch(() => {}); }}>Share</button>}
        <button type="button" className="underline" onClick={() => setPhoto('')}>Close</button></figcaption>
    </figure>}
  </div>;
}
