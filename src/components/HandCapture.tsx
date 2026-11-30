'use client';
// Guided live capture of the customer's hand: the back of the hand with the fingers spread and a little forearm in
// view, then a slow turn through the side to the palm. Each clear frame is measured; the camera closes when every
// view is in, and the hand is built from the medians (hand-capture.ts). One specific instruction at a time.
// Everything stays on this device: frames are read into memory, measured and dropped; only the measurements, the
// tone and (when sharp) one texture crop are kept, in the same record as the photo scan.
import { useEffect, useRef, useState } from 'react';
import type { HandLandmarker } from '@mediapipe/tasks-vision';
import { trackingAssets } from '../lib/hand-tracking-assets';
import { photoQuality, shapeFromPhoto, skinTone, textureCrop, type Pixels, type Pt } from '../lib/hand-photo';
import { genericShape, type HandTexture } from '../lib/hand-profile';
import { textureWorthy, type HandMorph } from '../lib/hand-morph';
import { albedoForStudio, checkFrame, combine, facing, handLabel, measureFrame, middlePx, nailTone, viewOf, wristAcross, type View } from '../lib/hand-capture';
import HandScan, { type ScanResult } from './HandScan';

const NEED = { back: 6, side: 2, palm: 2 };
type Kept = { pixels: Pixels; canvas: HTMLCanvasElement; image: Pt[]; world?: Pt[]; sharpness: number; brightness: number };

export default function HandCapture({ onDone, onCancel }: { onDone: (scan: ScanResult) => Promise<boolean> | boolean; onCancel: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [message, setMessage] = useState('Starting the camera…');
  const [counts, setCounts] = useState({ back: 0, side: 0, palm: 0 });
  const [photo, setPhoto] = useState(false), [busy, setBusy] = useState(false);
  const done = useRef(false);

  useEffect(() => {
    if (photo) return;
    let stopped = false, stream: MediaStream | undefined, tracker: HandLandmarker | undefined, raf = 0;
    const work = document.createElement('canvas'), ctx = work.getContext('2d', { willReadFrequently: true })!;
    const back: Kept[] = [], morphs: HandMorph[] = [], depth: number[] = [], width: number[] = [], wristRatio: number[] = [], nails: string[] = [];
    let side: 'right' | 'left' | null = null, sides = 0, palms = 0;
    const votes = { right: 0, left: 0, n: 0 };
    let wrongWay = 0, flipped = false;
    let last: Pt[] | null = null, lastAt = 0, lastKept = 0, lastMessage = '';
    const say = (m: string) => { if (m !== lastMessage) { lastMessage = m; setMessage(m); } };

    const grab = (): Pixels => {
      const v = video.current!, scale = Math.min(1, 960 / Math.max(v.videoWidth, v.videoHeight));
      work.width = Math.round(v.videoWidth * scale); work.height = Math.round(v.videoHeight * scale);
      ctx.drawImage(v, 0, 0, work.width, work.height);
      const d = ctx.getImageData(0, 0, work.width, work.height);
      return { data: d.data, width: work.width, height: work.height };
    };
    const snapshot = () => { const c = document.createElement('canvas'); c.width = work.width; c.height = work.height; c.getContext('2d')!.drawImage(work, 0, 0); return c; };

    async function finish() {
      done.current = true;
      stream?.getTracks().forEach(t => t.stop()); stream = undefined;               // the camera closes now
      tracker?.close(); tracker = undefined;
      setBusy(true); setMessage('Building your hand…');
      const morph = combine(morphs, depth, width, wristRatio, side ?? undefined);
      if (!morph || !back.length) { setBusy(false); setMessage('Could not measure your hand. Try again in brighter light.'); return; }
      const nailMid = nails.sort()[Math.floor(nails.length / 2)];
      morph.nail = nailMid ? albedoForStudio(nailMid) : null;
      const best = back.reduce((a, b) => (b.sharpness > a.sharpness ? b : a));
      const px = best.image.map(p => ({ x: p.x * best.pixels.width, y: p.y * best.pixels.height }));
      // the colour the camera saw, turned into the colour that looks the same under the studio light
      const tone = albedoForStudio(skinTone(best.pixels, px));
      const shape = (best.world && shapeFromPhoto(best.pixels, best.image, best.world)) || { ...genericShape, side: morph.side };
      let texture: HandTexture | undefined;
      if (textureWorthy({ sharpness: best.sharpness, brightness: best.brightness }, best.image, best.pixels)) {
        const crop = textureCrop(best.pixels.width, best.pixels.height, best.image);
        const out = document.createElement('canvas'); out.width = out.height = 1024;
        const c = out.getContext('2d')!; c.fillStyle = tone; c.fillRect(0, 0, 1024, 1024);
        c.drawImage(best.canvas, crop.x0, crop.y0, crop.size, crop.size, 0, 0, 1024, 1024);
        texture = { image: out.toDataURL('image/jpeg', 0.86), uv: crop.uv };
      }
      const ok = await onDone({ morph, shape: { ...shape, side: morph.side }, tone, texture });
      if (!ok) { setBusy(false); setMessage('Your hand could not be saved on this device. Your previous hand is unchanged.'); }
    }

    function onFrame(now: number) {
      if (stopped || done.current || !tracker) return;
      const v = video.current!; if (!v.videoWidth) return;
      const result = tracker.detectForVideo(v, now);
      const image = result.landmarks?.[0] as Pt[] | undefined, world = result.worldLandmarks?.[0] as Pt[] | undefined;
      const aspect = v.videoWidth / v.videoHeight;
      const label = result.handedness?.[0]?.[0]?.categoryName;
      const motion = image && last ? Math.hypot(image[0].x - last[0].x, image[0].y - last[0].y) / Math.max(1, (now - lastAt) / 33) : 0;
      last = image ?? null; lastAt = now;
      const want: View = counts_.back < NEED.back ? 'back' : counts_.side < NEED.side ? 'side' : 'palm';
      // Which hand: MediaPipe's left/right label, read on the raw frame (never flipped; the preview is mirrored only
      // on screen, so the mirroring happens exactly once). Settled by a vote over the first frames, then kept, so the
      // turn from the back through the side to the palm is judged against one hand throughout.
      const s = handLabel(label);
      if (s && votes.n < 12) { votes[s]++; votes.n++; side = votes.right >= votes.left ? 'right' : 'left'; }
      // Some cameras report the hand the other way round. The first step asks for the back of the hand: if a steady
      // hand keeps reading as a palm for the reported hand, the report is mirrored, so take the other hand (once; the
      // customer can still change it on the preview).
      if (want === 'back' && counts_.back === 0 && side && image && !flipped) {
        wrongWay = viewOf(facing(image, side, aspect)) === 'palm' && motion < 0.02 ? wrongWay + 1 : Math.max(0, wrongWay - 2);
        if (wrongWay > 45) { side = side === 'right' ? 'left' : 'right'; votes.n = 99; flipped = true; if (debug) debugLog.push({ flipped: side }); }
      }
      const pre = checkFrame(image, want, side, aspect, motion);
      if (debug && image) debugLog.push({ t: Math.round(now), want, label, side, f: side ? +facing(image, side, aspect).toFixed(2) : null, ok: pre.ok, msg: pre.message, p: [0, 5, 9, 17].map(i => [+image[i].x.toFixed(3), +image[i].y.toFixed(3)]) });
      if (!pre.ok) { say(pre.message); return; }
      if (now - lastKept < 180) return;                                              // a few frames a second is plenty
      const pixels = grab();
      const q = photoQuality(pixels, image);
      const full = checkFrame(image, want, side, aspect, motion, { brightness: q.brightness, sharpness: q.sharpness });
      if (!full.ok) { say(full.message); return; }
      lastKept = now;
      if (want === 'back') {
        const m = measureFrame(pixels, image!, world);
        if (!m) { say('Move a little closer to the camera.'); return; }
        morphs.push(m);
        const w = wristAcross(pixels, image!); if (w) { width.push(w); wristRatio.push(w * pixels.height / 1000 / middlePx(pixels, image!)); }
        const n = nailTone(pixels, image!); if (n) nails.push(n);
        back.push({ pixels, canvas: snapshot(), image: image!, world, sharpness: q.sharpness, brightness: q.brightness });
        if (back.length > 3) back.sort((a, b) => b.sharpness - a.sharpness).splice(3);   // keep the three sharpest
        counts_.back++;
        say(counts_.back < NEED.back ? 'Hold still…' : 'Now slowly turn your hand to the side…');
      } else if (want === 'side') {
        const d = wristAcross(pixels, image!); if (d) { depth.push(d); counts_.side = ++sides; }
        say(counts_.side < NEED.side ? 'Hold it edge-on for a moment…' : 'Keep turning until your palm faces the camera.');
      } else {
        // the palm: confirms the turn (and so which way the hand faces); the hand is measured from the back
        if (side && viewOf(facing(image!, side, aspect)) === 'palm') counts_.palm = ++palms;
        if (counts_.palm >= NEED.palm) { setCounts({ ...counts_ }); void finish(); return; }
      }
      setCounts({ ...counts_ });
    }
    const counts_ = { back: 0, side: 0, palm: 0 };
    // ?capturedebug: a log of what each frame was judged to show (tests only)
    const debug = typeof location !== 'undefined' && location.search.includes('capturedebug');
    const debugLog: unknown[] = []; if (debug) (window as unknown as Record<string, unknown>).__amesCapture = { log: debugLog, morphs, depth, width };

    function loop() {
      if (stopped || done.current) return;
      const v = video.current as (HTMLVideoElement & { requestVideoFrameCallback?: (cb: (now: number) => void) => number }) | null;
      if (v?.requestVideoFrameCallback) v.requestVideoFrameCallback(now => { try { onFrame(now); } catch (e) { console.warn('Capture frame skipped:', e); } loop(); });
      else raf = requestAnimationFrame(now => { try { onFrame(now); } catch { /* skip */ } loop(); });
    }
    (async () => {
      try {
        const assets = trackingAssets();
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } } });
        if (stopped) { stream.getTracks().forEach(t => t.stop()); return; }
        const v = video.current!; v.srcObject = stream; await v.play();
        setMessage('Loading hand tracking…');
        const { HandLandmarker, files, bytes } = await assets;
        tracker = await HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetBuffer: bytes.slice(), delegate: 'GPU' }, runningMode: 'VIDEO', numHands: 1, minHandDetectionConfidence: 0.6, minHandPresenceConfidence: 0.6, minTrackingConfidence: 0.6 });
        if (stopped) { tracker.close(); return; }
        setMessage('Hold up your hand, the back of it facing the camera, fingers spread, wrist in view.');
        loop();
      } catch { if (!stopped) setMessage('The camera is not available. You can use a photo of the back of your hand instead.'); }
    })();
    return () => { stopped = true; cancelAnimationFrame(raf); stream?.getTracks().forEach(t => t.stop()); tracker?.close(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facingMode, photo]);

  if (photo) return <HandScan onDone={onDone} onCancel={() => setPhoto(false)} />;
  const step = (label: string, got: number, need: number) => <span className="flex items-center gap-1" data-capture-step={label.toLowerCase()} data-done={got >= need ? 1 : 0}>
    <span className="flex h-5 w-5 items-center justify-center rounded-full text-[10px]" style={{ background: got >= need ? '#ffffff' : 'rgba(255,255,255,.25)', color: '#0c3b2e' }}>{got >= need ? '✓' : ''}</span>{label}</span>;
  return <section aria-label="Capture your hand" className="relative space-y-2 px-3 pt-16 text-center text-sm text-white" data-hand-capture>
    <button type="button" onClick={onCancel} aria-label="Back" className="absolute left-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#0c3b2e] shadow-lg">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" /></svg></button>
    <p className="text-xs">The camera picture stays on this device. Only your hand&apos;s measurements and skin tone are kept.</p>
    {!busy && <div className="relative mx-auto aspect-[3/4] w-full max-w-sm overflow-hidden rounded-2xl bg-black">
      {/* the preview is mirrored on screen only for the front camera (selfie view); the frames measured never are */}
      <video ref={video} playsInline muted autoPlay className="h-full w-full object-cover" style={{ transform: facingMode === 'user' ? 'scaleX(-1)' : undefined }} />
      <svg viewBox="0 0 300 400" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
        <path d="M110 390 L105 300 C95 270 70 240 52 205 C44 190 58 178 72 190 L100 228 L92 110 C90 92 112 90 115 108 L124 190 L128 78 C129 60 152 60 152 78 L156 188 L168 90 C170 72 193 75 191 93 L184 196 L204 122 C208 106 230 112 226 128 L210 220 C204 260 196 290 192 300 L188 390"
          fill="none" stroke="#ffffff" strokeOpacity="0.6" strokeWidth="3" strokeDasharray="8 6" />
      </svg>
      <p role="status" className="absolute inset-x-0 top-2 px-3 text-xs drop-shadow" data-capture-message>{message}</p>
    </div>}
    {busy && <p role="status" data-capture-message>{message}</p>}
    <div className="flex justify-center gap-4 text-xs" aria-label="Capture progress">{step('Back', counts.back, NEED.back)}{step('Side', counts.side, NEED.side)}{step('Palm', counts.palm, NEED.palm)}</div>
    {!busy && <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
      <button type="button" className="underline" onClick={() => setFacingMode(f => f === 'user' ? 'environment' : 'user')}>Switch camera</button>
      <button type="button" className="underline" onClick={() => setPhoto(true)}>Use a photo instead</button>
      <button type="button" className="underline" onClick={onCancel}>Cancel</button>
    </div>}
  </section>;
}
