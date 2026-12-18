'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import { SILK_CHROME, chooseBackground } from '../SilkPreference';
import { canRun3D } from '@/lib/webgl-support';
import { BACKGROUND_SECONDS, LANDING_BACKGROUNDS, heroRing, type LandingBackground } from '@/lib/landing-backgrounds';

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

// one small store, shared by the chooser and the hero ring; the page reads it from data-bg
let current: LandingBackground = 'emerald';
const listeners = new Set<() => void>();
function setBackground(next: LandingBackground) {
  current = next;
  document.querySelector('.ames-landing')?.setAttribute('data-bg', next);
  // the browser's own bars take the silk's tone too, as they do in the app
  const name = LANDING_BACKGROUNDS.find(b => b.id === next)!.name;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', SILK_CHROME[name]);
  listeners.forEach(l => l());
}
const useBackground = () => useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l); }; }, () => current, () => 'emerald' as LandingBackground);

const ringOf = (bg: LandingBackground) => LANDING_BACKGROUNDS.find(b => b.id === bg)!.ring;

/** The hero ring: live in the app's own 3D viewer, turning on the app's own silk. Every silk brings its own ring
 *  (another cut, diamond colour and metal). The ring's still shows at once and the live ring fades in over it when it is
 *  ready; the still stays where 3D cannot run, on data saver and with reduced motion. The ring is for looking at: it
 *  takes no touches, so the page always scrolls (the live watch further down is the one to turn by hand). */
export function HeroRing() {
  const bg = useBackground();
  const host = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false), [seen, setSeen] = useState(true);
  const [shown, setShown] = useState<LandingBackground | null>(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const start = () => { if (canRun3D()) setLive(true); };
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const later = () => { if (idle) idle(start, { timeout: 2500 }); else setTimeout(start, 600); };
    if (document.readyState === 'complete') later(); else window.addEventListener('load', later, { once: true });
    return () => window.removeEventListener('load', later);
  }, []);
  // the viewer says on the page which model it holds and whether it is drawn: only then does the still step aside
  useEffect(() => {
    const el = host.current; if (!live || !el) return;
    const check = () => setShown(el.querySelector(`[data-viewer-state=ready][data-model-source="${heroRing(bg)}.glb"]`) ? bg : null);
    const watch = new MutationObserver(check);
    watch.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-viewer-state', 'data-model-source'] });
    check(); return () => watch.disconnect();
  }, [live, bg]);
  // fetch the next silk's ring ahead, so the change is ready when it comes
  useEffect(() => {
    if (shown !== bg) return;
    const i = LANDING_BACKGROUNDS.findIndex(b => b.id === bg), next = heroRing(LANDING_BACKGROUNDS[(i + 1) % LANDING_BACKGROUNDS.length].id);
    const t = setTimeout(() => { fetch(next + '.glb').catch(() => {}); new Image().src = next + '.webp'; }, 4000);
    return () => clearTimeout(t);
  }, [shown, bg]);
  // the ring rests while it is scrolled away, to spare the phone
  useEffect(() => {
    const el = host.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting));
    io.observe(el); return () => io.disconnect();
  }, []);
  const ring = ringOf(bg);
  return <div ref={host} className="lp-hero-ring" data-hero-ring={bg} data-live={shown === bg || undefined}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img key={bg} className="lp-hero-still" src={heroRing(bg) + '.webp'} width={1200} height={1200} fetchPriority={bg === 'emerald' ? 'high' : 'auto'}
      alt={`${ring.cut}-cut ${ring.stone.toLowerCase()} ring in ${ring.metal.toLowerCase()}`} />
    {live && <div className="lp-hero-live" inert aria-hidden="true">
      <LiveViewer src={heroRing(bg) + '.glb'} alt="" autoLoad opticsProfile="mounted-gem-studio" cameraPreset="three_quarter" zoom={1} turntableEnabled={seen} paused={!seen} chatGestures={false} style={{ width: '100%', height: '100%' }} />
    </div>}
  </div>;
}

/** What the visitor is looking at: the ring's cut, diamond and metal, changing with the silk. */
export function HeroRingName() {
  const ring = ringOf(useBackground());
  return <p className="lp-ring-name" data-ring-name><span key={ring.cut}>{ring.cut} cut</span><span key={ring.stone}>{ring.stone}</span><span key={ring.metal}>{ring.metal}</span></p>;
}

/** Which silk is showing, and the way to pick one. The silks take turns every BACKGROUND_SECONDS until the visitor
 *  picks one; a picked silk is also saved as their background for the app. No turning with reduced motion. */
export function BackgroundChooser() {
  const bg = useBackground();
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    // start from the silk the visitor already chose in the app, if any
    let saved: string | null | undefined;
    try { saved = localStorage.getItem('ames-silk-colour')?.toLowerCase(); } catch {}
    if (saved && LANDING_BACKGROUNDS.some(b => b.id === saved)) { if (saved !== current) setBackground(saved as LandingBackground); }
    else if (current !== 'emerald') setBackground(current);   // back from another page: the silk it was on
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
