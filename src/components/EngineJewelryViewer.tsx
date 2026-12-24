"use client";

import { stageNecklace } from '../lib/necklace-stage';
import { bringToLife, lifeOf, LIVES, type Living } from '../lib/living-piece';
import { useDeviceLevel } from '../lib/device-level';
import {hapticTap} from '../lib/customer-preferences';
import { dialFaceOf, dressDial, tickDial, type DialFace } from '../lib/watch-dial';
import { toneWhiteMetals } from '../lib/metal-tone';
import {chain, clasp, crystal, jingle, kindOf, metalOf, readSoundsOn, saveSoundsOn, subscribeSounds, ticking, tink} from '../lib/jewellery-sound';
import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {useReducedMotion} from '@/lib/use-reduced-motion';
import type { JewelryOpticsProfile, CameraPreset } from "ames-engine";

/** The photographic finish (matched to reference jewellery films) on every mounted piece. false restores the earlier
 *  studio finish everywhere; a viewer can also ask for either with its `finish` prop. */
export const PHOTO_FINISH = true;
const JewelryViewer = dynamic(
  () => import("ames-engine").then(module => module.JewelryViewer),
  { ssr: false },
);

class ViewerBoundary extends Component<{ children: ReactNode; onFailure: (error?: Error) => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error) { this.props.onFailure(error); }
  render() { return this.state.failed ? null : this.props.children; }
}

/** One live scene per viewer: choosing another metal, cut, colour or case swaps the model inside it, keeping the
 *  studio lighting and compiled materials instead of building a new 3D scene for every choice. */
// the engine stages every necklace on its velvet neck form as it builds it (scripts/prepare-necklace-stage.mjs)
(globalThis as unknown as { amesStageNecklace?: typeof stageNecklace }).amesStageNecklace = stageNecklace;

export default function EngineJewelryViewer(props: ViewerProps) {
  // A different framing or light (a ring sample to a loose stone) still starts a fresh scene, exactly as before.
  return <SelectedViewer key={`${props.opticsProfile ?? ''}|${props.cameraPreset ?? ''}|${props.finish ?? ''}`} {...props} />;
}

type ViewerProps = {
  cameraPreset?: CameraPreset;
  zoom?: number;
  turntableEnabled?: boolean;
  paused?: boolean;
  chatGestures?: boolean;
  /** a watch's numerals, when they are not on its address; null: as designed */
  dial?: DialFace | null;
  opticsProfile?: JewelryOpticsProfile;
  /** open the piece as large as its stage allows, whatever its shape (accessories) */ fit?: boolean;
  /** 'photo' or 'studio' finish; by default mounted pieces take the photographic finish (PHOTO_FINISH). */
  finish?: 'photo' | 'studio';
  resetToken?: number;
  autoLoad?: boolean;
  src: string;
  poster?: string;
  /** The zoom the poster was taken at (a still of this stage): the poster is scaled to the live zoom to match the model. */
  posterZoom?: number;
  alt?: string;
  style?: React.CSSProperties;
  /** A group shown in use inside the piece (the Watch Roll's watches): the piece opens by itself once ready, and the
   *  menu takes the group out and puts it back. name is the model's node name. */
  staged?: { name: string; label: string };
};

/** "49 diamonds", "12 rubies": the bracelet's stones (the AMES tennis bracelet has one diamond a link). */
function stonesLabel(b: { links: number; stones?: number; stone?: string }) {
  const count = b.stones ?? b.links, name = (b.stone ?? 'Diamond').toLowerCase();
  if (!count) return '';
  if (count === 1) return `1 ${name}`;
  return `${count} ${/[^aeiou]y$/.test(name) ? name.slice(0, -1) + 'ies' : /(s|x|z|ch|sh)$/.test(name) ? name + 'es' : name + 's'}`;
}

/** Where a necklace of this length sits (standard jewellery lengths). */
function necklaceLength(mm: number) {
  const cm = mm / 10;
  return cm < 38 ? 'Collar length — sits close at the base of the neck' : cm < 46 ? 'Princess length — rests on the collarbone'
    : cm < 56 ? 'Matinee length — falls to the top of the neckline' : cm < 76 ? 'Opera length — falls to the bust' : 'Rope length';
}

function SelectedViewer({
  src,
  poster,
  posterZoom,
  alt,
  style,
  cameraPreset, zoom, turntableEnabled, resetToken, paused = false, opticsProfile = "soft-studio", autoLoad = false, finish, staged, fit = false, dial,
}: ViewerProps) {
  const host = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const [showcasePaused,setShowcasePaused]=useState(false);
  const [menu,setMenu]=useState(false);
  // The ••• menu closes on Escape or a tap anywhere outside it.
  useEffect(()=>{
    if(!menu)return;
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setMenu(false)};
    const away=(e:PointerEvent)=>{const t=e.target as HTMLElement;if(!t.closest('[data-viewer-menu],[data-viewer-more]'))setMenu(false)};
    addEventListener('keydown',key);addEventListener('pointerdown',away);
    return ()=>{removeEventListener('keydown',key);removeEventListener('pointerdown',away)};
  },[menu]);
  const [held,setHeld]=useState(false);
  useEffect(()=>{const release=()=>setHeld(false);window.addEventListener('pointerup',release);window.addEventListener('pointercancel',release);window.addEventListener('blur',release);return ()=>{window.removeEventListener('pointerup',release);window.removeEventListener('pointercancel',release);window.removeEventListener('blur',release)}},[]);
  // The photograph (owner, 22 Dec 2026: "make the jewellery hyperrealistic"): the piece holds still and a light-traced
  // still develops over the live view, real refraction and polish; touching the piece returns to the live 3D.
  const level = useDeviceLevel();
  const [photo, setPhoto] = useState(false), [developed, setDeveloped] = useState<number | null>(null);
  const effectiveTurntable = held || paused || reducedMotion || showcasePaused || photo ? false : (turntableEnabled??true);
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'fallback'>(autoLoad ? 'loading' : 'idle');
  const [attempt, setAttempt] = useState(0);
  const [posterFailed, setPosterFailed] = useState(false);
  const [failureReason, setFailureReason] = useState('');
  // A new model for this viewer (a Make it yours choice): load it into the scene that is already running.
  const [shownSrc, setShownSrc] = useState(src);
  if (shownSrc !== src) {
    setShownSrc(src);
    setPosterFailed(false); setFailureReason('');
    if (state === 'fallback') setAttempt(value => value + 1);
    if (state !== 'idle' || autoLoad) setState('loading');
  }
  // set the moment the model is drawn, before React re-renders: an overdue watchdog (below) must not undo it
  const arrived = useRef(false);
  // each white metal in its own tone (lib/metal-tone), on the very frame the piece appears
  const shown = useRef(src); useEffect(() => { shown.current = src; }, [src]);
  const roots = useRef<typeof import('@react-three/fiber')['_roots'] | null>(null);
  useEffect(() => { void import('@react-three/fiber').then(m => { roots.current = m._roots; }); }, []);
  // the watch's numerals (lib/watch-dial): from its address, or given beside it when the model was made in the browser
  const face = dial !== undefined ? dial : dialFaceOf(src), faceNow = useRef(face); useEffect(() => { faceNow.current = face; }, [face]);
  const tone = useCallback(() => {
    const canvas = host.current?.querySelector('canvas'), st = canvas ? roots.current?.get(canvas)?.store.getState() : undefined;
    if (!st) return;
    const metal = toneWhiteMetals(st.scene, shown.current), dressed = dressDial(st.scene, faceNow.current);
    if (metal || dressed) st.invalidate();
  }, []);
  const handleReady = useCallback(() => { tone(); arrived.current = true; setState(current => current === 'loading' ? 'ready' : current); }, [tone]);
  useEffect(() => { if (state !== 'ready') return; tone(); const again = setTimeout(tone, 250); return () => clearTimeout(again); }, [state, src, tone, face]);
  useEffect(() => {   // a digital face keeps the time; the viewer already redraws a watch eight times a second
    if (state !== 'ready' || face !== 'digital') return;
    const timer = setInterval(() => { const canvas = host.current?.querySelector('canvas'), st = canvas ? roots.current?.get(canvas)?.store.getState() : undefined; if (st) tickDial(st.scene); }, 125);
    return () => clearInterval(timer);
  }, [state, face, src]);
  const handleFailure = useCallback((error?: Error) => { if (typeof window !== 'undefined' && new URLSearchParams(location.search).has('lab')) console.error('AMES viewer failure:', error?.message, error?.stack?.slice(0, 400)); setFailureReason(error?.message.includes('Studio lighting') ? 'Studio lighting could not load.' : 'The 3D model or renderer could not load.'); setState('fallback'); }, []);
  const load3D = useCallback(() => { setFailureReason(''); setPosterFailed(false); setState('loading'); }, []);
  useEffect(() => {
    const element = host.current;
    const lost = (event: Event) => { event.preventDefault(); handleFailure(); };
    const failed = () => handleFailure();
    element?.addEventListener('ames-viewer-error', failed);
    element?.addEventListener('webglcontextlost', lost, true);
    return () => { element?.removeEventListener('ames-viewer-error', failed); element?.removeEventListener('webglcontextlost', lost, true); };
  }, [handleFailure]);
  // R3F Canvas owns renderer disposal; manual context loss can race asset switches.
  useEffect(() => {
    if (state !== 'loading') return;
    arrived.current = false;
    // Dec 2026: compiling a piece's shaders blocks the page; a timer that came due meanwhile still ran after the
    // model had arrived and swapped a working 3D view for the still (then every Make it yours choice rebuilt it).
    const timeout = setTimeout(() => { if (!arrived.current) handleFailure(); }, 60000);
    return () => clearTimeout(timeout);
  }, [state, attempt, handleFailure]);
  // A bracelet built link by link reports its size on the canvas; offer to unclasp it and lay it flat.
  const [bracelet, setBracelet] = useState<{ length_mm: number; width_mm: number; links: number; clasp: string; stones?: number; stone?: string; kind?: string; drop_mm?: number } | null>(null);
  const [hint, setHint] = useState(false);
  const [flat, setFlat] = useState(false), [measured, setMeasured] = useState(false);
  // The how-to hint shows for a few seconds once a piece is laid flat, then gets out of the way.
  useEffect(() => { if (!flat || !measured) { setHint(false); return; } setHint(true); const t = setTimeout(() => setHint(false), 4000); return () => clearTimeout(t); }, [flat, measured]);
  useEffect(() => {
    setBracelet(null); setFlat(false); setMeasured(false);
    if (state !== 'ready') return;
    let tries = 0;
    const timer = setInterval(() => {
      const info = host.current?.querySelector('canvas')?.dataset.amesBracelet;
      if (info) { try { setBracelet(JSON.parse(info)); } catch { /* not a bracelet */ } clearInterval(timer); }
      else if (++tries > 20) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, [state, src]);
  // A piece that opens (a watch case) says so on the canvas; offer to open it. Tapping the lid also works.
  const [openable, setOpenable] = useState(''), [opened, setOpened] = useState(false);
  useEffect(() => {
    setOpenable(''); setOpened(false);
    if (state !== 'ready') return;
    let tries = 0;
    const timer = setInterval(() => {
      const canvas = host.current?.querySelector('canvas'), label = canvas?.dataset.amesOpenable;
      if (label && canvas) { setOpenable(label); clearInterval(timer); }
      else if (++tries > 20) clearInterval(timer);
    }, 250);
    // Follow taps on the lid too.
    const watch = setInterval(() => { const s = host.current?.querySelector('canvas')?.dataset.amesOpenState; if (s === 'open') setOpened(true); else if (s === 'closed') setOpened(false); }, 300);
    return () => { clearInterval(timer); clearInterval(watch); };
  }, [state, src]);
  const toggleOpen = useCallback(() => {
    const canvas = host.current?.querySelector('canvas'); if (!canvas) return;
    hapticTap();
    canvas.dispatchEvent(new CustomEvent('ames:open', { detail: { open: !opened } })); setOpened(!opened);
  }, [opened]);
  // Staged contents (the Watch Roll's watches): shown on arrival, the lid opened so they are seen; the menu takes them
  // out and puts them back. A new model (another leather, another count) arrives with them in, so the choice is
  // applied again once it is ready.
  const [stagedOut, setStagedOut] = useState(false);
  const stagedNode = staged ? staged.name.replace(/\s/g, '_').replace(/[[\].:/]/g, '') : '';
  useEffect(() => {
    if (state !== 'ready' || !stagedNode) return;
    const canvas = host.current?.querySelector('canvas'); if (!canvas) return;
    canvas.dispatchEvent(new CustomEvent('ames:hide', { detail: { names: stagedOut ? [stagedNode] : [] } }));
  }, [state, src, stagedNode, stagedOut]);
  useEffect(() => {
    if (!openable || !stagedNode) return;
    const t = setTimeout(() => { host.current?.querySelector('canvas')?.dispatchEvent(new CustomEvent('ames:open', { detail: { open: true } })); setOpened(true); }, 700);
    return () => clearTimeout(t);
  }, [openable, stagedNode, src]);
  const toggleStaged = useCallback(() => {
    hapticTap(); setStagedOut(v => !v);
    if (!opened) { host.current?.querySelector('canvas')?.dispatchEvent(new CustomEvent('ames:open', { detail: { open: true } })); setOpened(true); }
  }, [opened]);
  const toggleClasp = useCallback(() => {
    const canvas = host.current?.querySelector('canvas'); if (!canvas) return;
    hapticTap();
    const next = !flat; setFlat(next); setMeasured(false); clasp(metalOf(src));
    canvas.dispatchEvent(new CustomEvent('ames:bracelet', { detail: { flat: next } }));
    if (next) { const check = setInterval(() => { if (canvas.dataset.amesBraceletState === 'flat') { setMeasured(true); clearInterval(check); } }, 100); setTimeout(() => clearInterval(check), 4000); }
  }, [flat, src]);
  // The piece's own sounds (jewellery-sound.ts): links settling as a necklace turns, earrings touching, a watch ticking
  // while held or open, the clasp, and a tink or a crystal tic when another metal or stone is chosen.
  const soundsOn = useSyncExternalStore(subscribeSounds, readSoundsOn, () => true);
  const metal = metalOf(src), kind = bracelet && kindOf(src) !== 'bangle' ? 'chain' : kindOf(src);
  const heldNow = useRef(false), openNow = useRef(false), lastMove = useRef<{ x: number; y: number; t: number } | null>(null);
  useEffect(() => { heldNow.current = held; if (!held) lastMove.current = null; }, [held]);
  useEffect(() => { openNow.current = opened; }, [opened]);
  const chosen = useRef(src);
  useEffect(() => {   // another metal, stone, cut or shape chosen: the new metal rings, or the stone tics
    const before = chosen.current; chosen.current = src;
    if (before === src) return;
    if (metalOf(before) !== metalOf(src)) tink(metalOf(src), 0.8); else crystal();
  }, [src]);
  const wasOpen = useRef(opened);
  useEffect(() => { if (wasOpen.current !== opened) clasp(metal); wasOpen.current = opened; }, [opened, metal]);
  useEffect(() => kind === 'watch' && state === 'ready' ? ticking(() => heldNow.current || openNow.current) : undefined, [kind, state]);
  const handled = (e: React.PointerEvent) => {   // turning the piece: chains and earrings answer the movement
    if (!heldNow.current || state !== 'ready' || (kind !== 'chain' && kind !== 'earrings' && kind !== 'bangle')) return;
    const now = performance.now(), last = lastMove.current; lastMove.current = { x: e.clientX, y: e.clientY, t: now };
    if (!last || now - last.t > 400) return;   // a slow phone draws a move every 60–250 ms
    const speed = Math.hypot(e.clientX - last.x, e.clientY - last.y) / Math.max(8, now - last.t);   // px per ms
    if (speed < 0.35) return;
    const strength = Math.min(1, speed / 2.5);
    if (kind === 'chain') chain(metal, strength); else if (kind === 'earrings') jingle(metal, strength); else if (speed > 1.2) jingle(metal, 0.4);
  };
  const [gestureReset,setGestureReset]=useState(0);
  useEffect(()=>{
    const element=host.current;if(!element)return;
    const done=()=>setGestureReset(value=>value+1);
    element.addEventListener('ames:view-restored',done);return ()=>element.removeEventListener('ames:view-restored',done);
  },[]);
  useEffect(() => {
    if (!photo) return;
    const el = host.current; let live = true, stop: (() => void) | null = null;
    const t = setTimeout(async () => {   // after the turntable has come to rest
      try {
        const canvas = el?.querySelector('canvas'); if (!canvas || !live) return;
        const [{ _roots }, { traceScene }] = await Promise.all([import('@react-three/fiber'), import('../lib/trace-collection')]);
        const store = _roots.get(canvas)?.store; if (!store || !live) throw new Error('no live scene');
        const st = store.getState(), cam = st.camera as import('three').PerspectiveCamera;
        if (!(cam as { isPerspectiveCamera?: boolean }).isPerspectiveCamera) throw new Error('camera');
        const r = canvas.getBoundingClientRect();
        const still = await traceScene({ scene: st.scene, camera: cam, width: Math.round(r.width), height: Math.round(r.height), pixelRatio: st.gl.getPixelRatio() }, f => { if (live) setDeveloped(f); });
        if (!live) { still.stop(); return; }
        stop = still.stop; still.canvas.style.borderRadius = '14px'; still.canvas.style.zIndex = '2';
        canvas.parentElement?.appendChild(still.canvas);
      } catch (e) { console.warn('AMES photograph could not be made', e); if (live) setPhoto(false); }
    }, 900);
    return () => { live = false; clearTimeout(t); stop?.(); };
  }, [photo, shownSrc]);
  // zooming that lands on the piece, a double tap or the magnifier to look close (lib/look-closer)
  const closer = useRef<import('../lib/look-closer').Closer | null>(null), [close, setClose] = useState(false);
  // the stage's shape: a phone turned on its side, a window made narrower, frames the piece afresh
  const [shape, setShape] = useState(0), framed = useRef('');
  useEffect(() => {
    const el = host.current; if (!el) return;
    const watch = new ResizeObserver(() => { const { clientWidth: w, clientHeight: h } = el; if (w && h) setShape(Math.round((w / h) * 8)); });
    watch.observe(el); return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (state !== 'ready') return;
    let live = true;
    void Promise.all([import('@react-three/fiber'), import('../lib/look-closer')]).then(([{ _roots }, { lookCloser }]) => {
      const canvas = host.current?.querySelector('canvas'), st = canvas ? _roots.get(canvas)?.store.getState() : undefined;
      if (!live || !canvas || !st?.controls || !(st.camera as { isPerspectiveCamera?: boolean }).isPerspectiveCamera) return;
      // another metal or stone on the same model keeps the view the visitor has turned it to
      const key = `${shownSrc.split('?')[0]} ${shape} ${zoom}`, fresh = fit && framed.current !== key; framed.current = key;
      closer.current = lookCloser({ scene: st.scene, camera: st.camera as import('three').PerspectiveCamera, controls: st.controls as unknown as import('../lib/look-closer').LiveView['controls'], canvas, invalidate: () => st.invalidate() }, { fit: fresh, act: !!lifeOf(shownSrc), spin: turntableEnabled !== false, onChange: c => { if (live) setClose(c); } });
    }).catch(() => { /* the viewer's own zoom stays */ });
    return () => { live = false; closer.current?.dispose(); closer.current = null; setClose(false); };
  }, [state, shownSrc, fit, zoom, shape, turntableEnabled]);
  // an accessory does what it does in the hand (lib/living-piece): its one action, on a labelled button and on a tap
  const life = lifeOf(shownSrc), living = useRef<Living | null>(null), [acted, setActed] = useState(false), [alive, setAlive] = useState(false);
  useEffect(() => {
    if (state !== 'ready' || !life) return;
    let live = true, first: ReturnType<typeof setTimeout> | undefined, then: ReturnType<typeof setTimeout> | undefined;
    // after the view has framed the piece (look-closer measures it at rest)
    const start = setTimeout(async () => {
      const { _roots } = await import('@react-three/fiber'), canvas = host.current?.querySelector('canvas'), st = canvas ? _roots.get(canvas)?.store.getState() : undefined;
      if (!live || !canvas || !st) return;
      const sound = metalOf(src);
      living.current = bringToLife({ scene: st.scene, camera: st.camera as import('three').PerspectiveCamera, canvas, invalidate: () => st.invalidate() }, life,
        { sound: what => { hapticTap(); if (what === 'swing') jingle(sound); else if (what === 'close') clasp(sound); else tink(sound, 0.6); }, state: o => { if (live) setActed(o); } });
      setAlive(!!living.current);
      // shown once a visit, so nobody has to guess that it moves
      let told = true; try { told = sessionStorage.getItem('ames-lived-' + life) === '1'; sessionStorage.setItem('ames-lived-' + life, '1'); } catch { /* private window */ }
      if (living.current && !told && !matchMedia('(prefers-reduced-motion: reduce)').matches) { first = setTimeout(() => { living.current?.act(); if (LIVES[life].kind === 'open') then = setTimeout(() => living.current?.act(), 2600); }, 900); }
    }, 1200);
    return () => { live = false; clearTimeout(start); clearTimeout(first); clearTimeout(then); living.current?.dispose(); living.current = null; setAlive(false); setActed(false); };
  }, [state, shownSrc, life, src]);
  useEffect(() => { living.current?.still(photo); }, [photo, alive]);
  const modelUrl = attempt && !src.startsWith('blob:') ? `${src}${src.includes('?') ? '&' : '?'}ames_retry=${attempt}` : src;
  const showPoster = poster && !posterFailed && state !== 'ready';
  return (
    <div ref={host} onPointerMove={handled} onPointerDownCapture={e=>{if((e.target as HTMLElement).tagName==="CANVAS"){setHeld(true);hapticTap();setPhoto(false);}}} className="ames-object-display" data-ames-engine-host data-viewer-state={state} data-model-source={src} data-optics-profile={opticsProfile} data-camera-preset={cameraPreset} data-zoom={zoom} data-turntable-enabled={effectiveTurntable} aria-label={alt ?? 'Jewelry preview'} style={{ position: "relative", width: "100%", height: "100%", overflow: 'hidden', ...style }}>
      <div style={{position:'absolute',inset:0,overflow:'hidden'}}>
      <span aria-hidden="true" className="ames-presentation-frame" />
      {showPoster && <img src={poster} alt={alt ?? "Jewelry preview"} onError={() => setPosterFailed(true)} loading="eager" decoding="async" style={{ position: "absolute", inset: 0, width: '100%', height: "100%", objectFit: 'contain', ...(posterZoom && zoom ? { transform: `scale(${zoom / posterZoom})` } : {}), zIndex: 1, pointerEvents: "none" }} />}
      {(state === 'loading' || state === 'ready') && <ViewerBoundary key={attempt} onFailure={handleFailure}><div className="ames-floating-piece" style={{animationPlayState: "paused"}}><JewelryViewer
        modelUrl={modelUrl}
        cameraPreset={cameraPreset ?? 'three_quarter'} zoom={zoom ?? 1} turntableEnabled={flat ? false : effectiveTurntable} resetToken={(resetToken ?? 0)+gestureReset}
        paused={paused}
        opticsProfile={opticsProfile}
        finish={finish ?? (opticsProfile === 'mounted-gem-studio' && PHOTO_FINISH ? 'photo' : undefined)}
        controlsEnabled
        transparentBackground
        onModelReady={handleReady}
        style={{ width: "100%", height: "100%", borderRadius: 14, overflow: "hidden" }}
      /></div></ViewerBoundary>}
      </div>
      {/* The jewellery fills the stage. Its utilities (showcase pause, unclasp & measure, open the box, hand
          gestures) sit behind one white ••• bubble, so nothing floats over the piece. The menu stays mounted
          while closed so a running hand-gesture camera keeps going. */}
      {state==='ready' && bracelet && flat && measured && <span role="status" className="absolute left-1/2 top-3 z-20 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#031815]/70 px-3 py-1 text-center text-[11px] text-white backdrop-blur-md">
        {(bracelet.length_mm / 10).toFixed(1)} cm · {bracelet.kind === 'necklace' ? necklaceLength(bracelet.length_mm) : `fits a wrist up to ${Math.floor(bracelet.length_mm / 10 - 1.5)} cm`}
      </span>}
      {state==='ready' && hint && bracelet && <span className="absolute left-1/2 top-12 z-20 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#031815]/60 px-3 py-1 text-[10px] text-white backdrop-blur-md">{bracelet.kind==='watch'||bracelet.kind==='necklace'?'Drag to turn · pinch to zoom':'Drag a link to fold · pinch to zoom'}</span>}
      {state==='ready' && level==='full' && <button type="button" aria-label={photo ? 'Back to live 3D' : 'Photograph this piece'} aria-pressed={photo} onClick={()=>{if(!photo)setDeveloped(0);setPhoto(!photo)}} data-viewer-photograph
        className="absolute right-[60px] top-3 z-30 flex h-11 w-11 items-center justify-center rounded-full shadow-lg" style={{background:'#ffffff',color:'#0c3b2e'}}>
        {photo && developed !== null && developed < 1 && <svg className="pointer-events-none absolute inset-0" width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20" fill="none" stroke="#0c3b2e" strokeOpacity="0.25" strokeWidth="2.5"/><circle cx="22" cy="22" r="20" fill="none" stroke="#0c3b2e" strokeWidth="2.5" strokeDasharray={`${(developed*125.7).toFixed(1)} 125.7`} transform="rotate(-90 22 22)" strokeLinecap="round"/></svg>}
        {photo ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l9 5v8l-9 5-9-5V8z"/><path d="M12 12l9-4M12 12v9M12 12L3 8"/></svg>
          : <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.6"/></svg>}
      </button>}
      {state==='ready' && !photo && <button type="button" aria-label={close ? 'See the whole piece' : 'Look closer'} aria-pressed={close} onClick={()=>closer.current?.toggle()} data-viewer-closer
        className="absolute right-[60px] top-[60px] z-30 flex h-11 w-11 items-center justify-center rounded-full shadow-lg" style={{background:'#ffffff',color:'#0c3b2e'}}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d={close ? 'M20 20l-4.8-4.8M8 10.5h5' : 'M20 20l-4.8-4.8M8 10.5h5M10.5 8v5'}/></svg></button>}
      {state==='ready' && alive && life && !photo && <button type="button" onClick={()=>living.current?.act()} aria-pressed={LIVES[life].kind==='open' ? acted : undefined} data-viewer-act
        className="absolute bottom-3 left-1/2 z-30 min-h-11 -translate-x-1/2 whitespace-nowrap rounded-full px-5 text-[13px] font-medium shadow-lg" style={{background:'#ffffff',color:'#0c3b2e'}}>
        {acted ? LIVES[life].undoes ?? LIVES[life].does : LIVES[life].does}</button>}
      {state==='ready' && photo && developed !== null && developed < 1 && <span role="status" data-viewer-developing className="pointer-events-none absolute bottom-3 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#031815]/70 px-3 py-1 text-[11px] text-white backdrop-blur-md">
        {developed === 0 ? 'Setting the lights…' : `Developing the photograph ${Math.round(developed * 100)}%`}</span>}
      {state==='ready' && (!reducedMotion&&turntableEnabled!==false || bracelet || openable) && <>
        <button type="button" aria-label="More" aria-expanded={menu} onClick={()=>setMenu(m=>!m)} data-viewer-more className="absolute right-3 top-3 z-30 flex h-11 w-11 items-center justify-center rounded-full shadow-lg" style={{background:'#ffffff',color:'#0c3b2e'}}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg></button>
        <div role="menu" hidden={!menu} data-viewer-menu className="absolute right-3 top-16 z-30 min-w-52 overflow-hidden rounded-2xl bg-black/85 py-1 text-sm text-white shadow-xl backdrop-blur">
          {!reducedMotion && turntableEnabled!==false && <button role="menuitem" type="button" className="block w-full px-4 py-3 text-left" aria-pressed={showcasePaused} onClick={()=>{setShowcasePaused(v=>!v);setMenu(false)}}>{showcasePaused?'Play showcase':'Pause showcase'}</button>}
          {bracelet && <button role="menuitem" type="button" className="block w-full px-4 py-3 text-left" aria-pressed={flat} onClick={()=>{toggleClasp();setMenu(false)}}>{flat ? 'Close the clasp' : 'Unclasp & measure'}</button>}
          {staged && openable && <button role="menuitem" type="button" className="block w-full px-4 py-3 text-left" aria-pressed={stagedOut} data-viewer-staged onClick={()=>{toggleStaged();setMenu(false)}}>{stagedOut ? `Put the ${staged.label} back` : `Take the ${staged.label} out`}</button>}
          {openable && !bracelet && <button role="menuitem" type="button" className="block w-full px-4 py-3 text-left" aria-pressed={opened} onClick={()=>{toggleOpen();setMenu(false)}}>{opened ? `Close the ${openable}` : `Open the ${openable}`}</button>}
          <button role="menuitemcheckbox" type="button" className="block w-full px-4 py-3 text-left" aria-checked={soundsOn} data-viewer-sounds onClick={()=>{saveSoundsOn(!soundsOn);setMenu(false);if(!soundsOn)tink(metal,0.6)}}>{soundsOn ? 'Jewellery sounds: on' : 'Jewellery sounds: off'}</button>

        </div>
      </>}
      {state === 'idle' && <button type="button" onClick={load3D} data-load-3d className="ames-pill absolute bottom-4 left-1/2 z-20 min-h-10 -translate-x-1/2 whitespace-nowrap rounded-full px-4 text-[11px] backdrop-blur-md">View interactive 3D</button>}
      {state === 'loading' && <span role="status" data-viewer-loading className="absolute bottom-4 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#031815]/90 px-4 py-2 text-[11px] text-white">Loading interactive 3D…</span>}
      {state === 'fallback' && <div role="status" style={{ position: 'absolute', bottom: 8, left: 8, right: 8, zIndex: 20, color: '#ffffff', fontSize: 12, textAlign: 'center' }}>
        <span style={{ background: 'rgba(3,24,21,0.92)', padding: '6px 10px', borderRadius: 12 }}>
          {failureReason} {showPoster ? 'Showing the still preview.' : '3D preview unavailable.'}
          <button type="button" data-load-3d onClick={() => { setAttempt(value => value + 1); load3D(); }} style={{ marginLeft: 10, textDecoration: 'underline', cursor: 'pointer' }}>Retry 3D</button>
        </span>
      </div>}
    </div>
  );
}
