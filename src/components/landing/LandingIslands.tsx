'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import { chooseBackground } from '../SilkPreference';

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

import { BACKGROUND_SECONDS, LANDING_BACKGROUNDS, heroFilm as film, type LandingBackground } from '@/lib/landing-backgrounds';

// one small store, shared by the chooser and the hero film; the page reads it from data-bg
let current: LandingBackground = 'emerald';
const listeners = new Set<() => void>();
function setBackground(next: LandingBackground) {
  current = next;
  const page = document.querySelector('.ames-landing');
  page?.setAttribute('data-bg', next);
  if (next !== 'emerald') page?.setAttribute('data-bg-ready', '');
  listeners.forEach(l => l());
}
const useBackground = () => useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l); }; }, () => current, () => 'emerald' as LandingBackground);

/** The hero film: the pavé solitaire turning on the house silk, wide on a desktop and tall on a phone. It follows the
 *  page's background: the next film is loaded, set to the same moment of the turn, and faded in over the last.
 *  The poster is the first frame; films wait for the page to be idle and never play on data saver or reduced motion. */
export function HeroFilm() {
  const bg = useBackground();
  const slots = [useRef<HTMLVideoElement>(null), useRef<HTMLVideoElement>(null)];
  // two video slots: the one showing (on) and the one loading the next silk's film
  const [films, setFilms] = useState<{ on: number | null; src: [string | null, string | null] }>({ on: null, src: [null, null] });
  const [allowed, setAllowed] = useState(false);
  const [tall, setTall] = useState(false);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const start = () => { setTall(matchMedia('(max-aspect-ratio: 1/1)').matches); setAllowed(true); };
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const later = () => (idle ? idle(start, { timeout: 1500 }) : setTimeout(start, 300));
    if (document.readyState === 'complete') later(); else window.addEventListener('load', later, { once: true });
  }, []);
  const want = film(bg, tall) + '.mp4';
  useEffect(() => {
    if (!allowed) return;
    queueMicrotask(() => setFilms(f => {
      if (f.on !== null && f.src[f.on] === want) return f;
      const slot = f.on === null ? 0 : f.on === 0 ? 1 : 0;
      if (f.src[slot] === want) return f;
      const src: [string | null, string | null] = [...f.src];
      src[slot] = want;
      return { ...f, src };
    }));
  }, [want, allowed]);
  // the incoming film starts at the same moment of the turn as the outgoing one, then fades in over it
  const ready = (i: number) => {
    const incoming = slots[i].current;
    if (!incoming || films.src[i] !== want || films.on === i) return;
    const outgoing = films.on === null ? null : slots[films.on].current;
    if (outgoing?.duration) incoming.currentTime = outgoing.currentTime % (incoming.duration || outgoing.duration);
    incoming.play().catch(() => {});
    setFilms(f => ({ ...f, on: i }));
    if (outgoing) setTimeout(() => outgoing.pause(), 1600);
  };
  // the film pauses while it is scrolled away, to spare the phone
  useEffect(() => {
    const host = slots[0].current?.parentElement ?? slots[1].current?.parentElement; if (!host || films.on === null) return;
    const io = new IntersectionObserver(([e]) => { const v = slots[films.on!].current; if (!v) return; if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); });
    io.observe(host); return () => io.disconnect();
  });
  return <div className="lp-hero-film" aria-hidden="true" data-film-bg={bg}>
    <picture key={bg} className="lp-poster">
      <source media="(max-aspect-ratio: 1/1)" srcSet={film(bg, true) + '.webp'} width={720} height={1280} />
      <img src={film(bg, false) + '.webp'} alt="" width={1920} height={1080} fetchPriority={bg === 'emerald' ? 'high' : 'auto'} />
    </picture>
    {([0, 1] as const).map(i => films.src[i] && <video key={i} ref={slots[i]} src={films.src[i]!} muted loop playsInline preload="auto"
      className={'lp-film-slot' + (films.on === i ? ' is-on' : '')} onCanPlay={() => ready(i)} />)}
  </div>;
}

/** Which silk is showing, and the way to pick one. The silks take turns every BACKGROUND_SECONDS until the visitor
 *  picks one; a picked silk is also saved as their background for the app. No turning with reduced motion. */
export function BackgroundChooser() {
  const bg = useBackground();
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    const page = document.querySelector('.ames-landing');
    const ready = () => page?.setAttribute('data-bg-ready', '');
    // start from the silk the visitor already chose in the app, if any (its photograph is needed at once)
    try {
      const saved = localStorage.getItem('ames-silk-colour')?.toLowerCase();
      if (saved && LANDING_BACKGROUNDS.some(b => b.id === saved) && saved !== current) { ready(); setBackground(saved as LandingBackground); return; }
    } catch {}
    // otherwise the other silks' photographs load once the page is idle, well before the first change
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const later = () => (idle ? idle(ready, { timeout: 4000 }) : setTimeout(ready, 1500));
    if (document.readyState === 'complete') later(); else window.addEventListener('load', later, { once: true });
  }, []);
  useEffect(() => {
    if (!auto || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setTimeout(() => {
      if (document.hidden) { setBackground(current); return; } // wait for the visitor to come back
      const i = LANDING_BACKGROUNDS.findIndex(b => b.id === current);
      setBackground(LANDING_BACKGROUNDS[(i + 1) % LANDING_BACKGROUNDS.length].id);
    }, BACKGROUND_SECONDS * 1000);
    return () => clearTimeout(t);
  }, [bg, auto]);
  const name = LANDING_BACKGROUNDS.find(b => b.id === bg)!.name;
  return <div className="lp-bg-chooser" role="group" aria-label="Background">
    <span className="lp-bg-chooser-name">Background · <b>{name}</b></span>
    <div className="lp-bg-swatches">
      {LANDING_BACKGROUNDS.map(b => <button key={b.id} type="button" className="lp-bg-swatch" style={{ '--sw': b.swatch } as React.CSSProperties}
        aria-label={`${b.name} background`} aria-pressed={bg === b.id} title={b.name}
        onClick={() => { setAuto(false); setBackground(b.id); chooseBackground(b.name); }} />)}
    </div>
    {auto && <span className="lp-bg-timer" aria-hidden="true" style={{ '--lp-cycle': `${BACKGROUND_SECONDS}s` } as React.CSSProperties}><span key={bg} /></span>}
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
