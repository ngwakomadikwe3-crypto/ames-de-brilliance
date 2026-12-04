'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';

const LiveViewer = dynamic(() => import('../EngineJewelryViewer'), { ssr: false });

/** Scroll reveals, and the glass nav firming up once the page moves: one small effect for the whole page. */
export function LandingMotion() {
  useEffect(() => {
    const nav = document.querySelector('.lp-nav');
    const onScroll = () => nav?.classList.toggle('is-scrolled', window.scrollY > 24);
    onScroll(); window.addEventListener('scroll', onScroll, { passive: true });
    const els = [...document.querySelectorAll<HTMLElement>('[data-reveal]')];
    let io: IntersectionObserver | undefined;
    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) els.forEach(e => e.classList.add('is-in'));
    else {
      io = new IntersectionObserver(entries => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io?.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
      els.forEach(e => io!.observe(e));
    }
    return () => { window.removeEventListener('scroll', onScroll); io?.disconnect(); };
  }, []);
  return null;
}

/** The hero film: the pavé solitaire turning on the house silk, wide on a desktop and tall on a phone.
 *  The poster is the first frame; the film follows once the page is idle, never on data saver or reduced motion. */
export function HeroFilm() {
  const video = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const tall = matchMedia('(max-aspect-ratio: 1/1)').matches;
    const start = () => setSrc(tall ? '/landing/hero-tall.mp4' : '/landing/hero-wide.mp4');
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    if (document.readyState === 'complete') { if (idle) idle(start, { timeout: 1500 }); else setTimeout(start, 300); }
    else window.addEventListener('load', () => (idle ? idle(start, { timeout: 1500 }) : setTimeout(start, 300)), { once: true });
  }, []);
  // the film pauses while it is scrolled away, to spare the phone
  useEffect(() => {
    const v = video.current; if (!v || !src) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); });
    io.observe(v); return () => io.disconnect();
  }, [src]);
  return <div className="lp-hero-film" aria-hidden="true">
    <picture>
      <source media="(max-aspect-ratio: 1/1)" srcSet="/landing/hero-tall.webp" width={720} height={1280} />
      <img src="/landing/hero-wide.webp" alt="" width={1920} height={1080} fetchPriority="high" />
    </picture>
    {src && <video ref={video} src={src} muted loop playsInline autoPlay preload="auto" onPlaying={e => e.currentTarget.classList.add('is-playing')} />}
  </div>;
}

/** The live piece: the same 3D viewer as the app, loaded only when the section is near. */
export function LivePiece({ src, alt, poster }: { src: string; alt: string; poster: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = host.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: '300px 0px' });
    io.observe(el); return () => io.disconnect();
  }, []);
  return <div ref={host} className="lp-live" data-live-piece>
    <img className="lp-live-poster" src={poster} alt="" aria-hidden="true" width={640} height={640} />
    {near && <LiveViewer src={src} alt={alt} autoLoad opticsProfile="mounted-gem-studio" cameraPreset="front" turntableEnabled={false} style={{ width: '100%', height: '100%' }} />}
  </div>;
}
