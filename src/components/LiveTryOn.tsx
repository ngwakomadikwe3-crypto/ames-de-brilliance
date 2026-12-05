'use client';
// Live try-on, full screen: the phone's camera on your wrist with the watch (or bracelet) on it, and the others in a
// strip along the bottom to swap between without restarting the camera. On phones it opens on the back camera
// (hold the phone in one hand, point it at the other wrist), with a button to turn to the selfie camera.
import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { livePieces, type LiveCategory, type LivePiece } from '@/lib/live-try-on';

const ArTryOn = dynamic(() => import('./ArTryOn'), { ssr: false });

const bubble = { background: '#ffffff', color: '#0c3b2e' };
const base = (url: string) => url.split('?')[0];

function Icon({ d }: { d: string }) {
  return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}

export default function LiveTryOn({ category, model, onClose }: { category: LiveCategory; model: string; onClose: () => void }) {
  const pieces = useMemo(() => livePieces(category), [category]);
  // the piece the customer came from keeps its chosen metal and stones (its URL parameters)
  const startId = pieces.find(p => p.glb === base(model))?.id;
  const [pick, setPick] = useState<LivePiece | null>(() => pieces.find(p => p.id === startId) ?? null);
  const current = pick && pick.id !== startId ? pick.glb : model;
  // phones: the back camera, pointed at the other wrist; computers: the webcam
  const [facing, setFacing] = useState<'user' | 'environment'>(() => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches ? 'environment' : 'user');
  const [tip, setTip] = useState(''), [status, setStatus] = useState('');
  const [photo, setPhoto] = useState('');
  const shoot = useRef<(() => Promise<Blob | null>) | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', key);
    return () => { document.body.style.overflow = prev; removeEventListener('keydown', key); };
  }, [onClose]);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

  async function takePhoto() {
    const blob = await shoot.current?.();
    if (!blob) { setTip('Wait for the camera, then take the photo.'); return; }
    setPhoto(old => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(blob); });
  }

  const name = (pick ?? pieces.find(p => p.id === startId))?.name;
  if (!mounted) return null;
  return createPortal(<div role="dialog" aria-modal="true" aria-label="Live try-on" className="fixed inset-0 z-[200] bg-black text-white" data-live-try-on>
    <ArTryOn key={facing} model={current} category={category} facing={facing} bare photoRef={shoot} onTip={setTip} onStatus={setStatus} />

    {/* top: close, the hint, turn the camera */}
    <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4" style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}>
      <button type="button" onClick={onClose} aria-label="Close the try-on" className="pointer-events-auto grid h-11 w-11 place-items-center rounded-full shadow-lg" style={bubble}><Icon d="M6 6l12 12M18 6L6 18" /></button>
      <p aria-live="polite" className="mt-2 max-w-[60%] rounded-full bg-black/55 px-4 py-1.5 text-center text-sm text-white backdrop-blur-sm" data-live-tip>{status || tip}</p>
      <button type="button" onClick={() => setFacing(f => (f === 'user' ? 'environment' : 'user'))} aria-label={facing === 'user' ? 'Use the back camera' : 'Use the selfie camera'} className="pointer-events-auto grid h-11 w-11 place-items-center rounded-full shadow-lg" style={bubble} data-live-flip>
        <Icon d="M4 8h3l2-3h6l2 3h3v11H4zM9 13a3 3 0 0 1 5.6-1.5M15 13a3 3 0 0 1-5.6 1.5M14.6 9.5v2h-2M9.4 16.5v-2h2" />
      </button>
    </div>

    {/* bottom: the piece's name, the shutter, and the strip of pieces */}
    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent pt-10" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
      {name && <p className="mb-2 text-center text-sm font-medium drop-shadow" data-live-name>{name}</p>}
      <div className="mb-3 flex justify-center">
        <button type="button" onClick={() => void takePhoto()} aria-label="Take a photo" className="grid h-16 w-16 place-items-center rounded-full border-4 border-white/60 shadow-lg" data-live-shutter>
          <span className="block h-12 w-12 rounded-full" style={{ background: '#ffffff' }} />
        </button>
      </div>
      <ul className="flex snap-x gap-3 overflow-x-auto px-4 pb-1" aria-label={category === 'watch' ? 'Watches' : 'Bracelets'} data-live-strip>
        {pieces.map(p => {
          const on = (pick ?? pieces.find(x => x.id === startId))?.id === p.id;
          return <li key={p.id} className="shrink-0 snap-center">
            <button type="button" onClick={() => setPick(p)} aria-pressed={on} aria-label={p.name}
              className="grid h-16 w-16 place-items-center overflow-hidden rounded-2xl bg-white/90 text-[10px] leading-tight text-[#141414] shadow"
              style={{ outline: on ? '3px solid #ffffff' : '1px solid rgba(255,255,255,.35)', outlineOffset: on ? 2 : 0 }} data-live-piece={p.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.image ? <img src={p.image} alt="" className="h-full w-full object-cover" /> : <span className="px-1 text-center">{p.name.replace('AMES iced watch, ', 'Iced ')}</span>}
            </button>
          </li>;
        })}
      </ul>
    </div>

    {photo && <div className="absolute inset-0 grid place-items-center bg-black/85 p-6" data-live-photo>
      <figure className="w-full max-w-sm text-center text-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} alt="Your try-on photo" className="w-full rounded-2xl" />
        <figcaption className="flex justify-center gap-3 pt-4">
          <a href={photo} download="houseofames-try-on.jpg" className="rounded-full px-5 py-2 font-medium" style={bubble}>Save photo</a>
          <button type="button" onClick={() => setPhoto('')} className="rounded-full border border-white/60 px-5 py-2">Back</button>
        </figcaption>
      </figure>
    </div>}
  </div>, document.body);
}
