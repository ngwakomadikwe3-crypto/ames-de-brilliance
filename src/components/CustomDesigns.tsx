'use client';
import { designTile } from '../lib/design-tiles';
import { configurationWords } from '../lib/choice-words';
// The eight custom-order designs in the Boutique: grid cards, the detail view (Front / Back gallery, 3D when the
// design's model exists, configuration beside the front view, "One pair, two looks" for the convertible earrings),
// the try-on entry and the made-to-order quote. The renders are shown exactly as delivered: no crop, filter or text.
import PieceVoice from './PieceVoice';
import { TRY_ON_ENABLED } from '@/lib/try-on';
import EngravingField from './EngravingField';
import { ENGRAVABLE, cleanEngraving, engravingKind, withEngraving, type Engraving } from '../lib/engraving';
import AccessoryExtras, { useLiveEngraving } from './AccessoryExtras';
import PiecePrice from './PiecePrice';
import TodaysPrice from './TodaysPrice';
import { STORIES } from '../lib/accessory-story';
import { WishHeart } from './Wishlist';
import ShareLook from './ShareLook';
import { DropHint } from './HouseMoments';
import { wishLink } from '../lib/wishlist';
import MakeItYours from './MakeItYours';
import HouseStonesNote from './HouseStonesNote';
import PieceDetails from './PieceDetails';
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import EngineJewelryViewer from './EngineJewelryViewer';
import { designLiveUrl } from '../lib/design-live';
import { canRun3D } from '../lib/webgl-support';
import { liveTryOnFor } from '../lib/live-try-on';
import FittingHand from './FittingHand';
import { studioCameraPreset } from '../lib/customer-jewelry-display';
import SampleQuote from './SampleQuote';
import { useAtelierLanguage } from './AtelierLanguage';
import { activeOptions, designConfiguration, type CustomDesign, type DesignImage, type WearState } from '../lib/custom-designs';

/** AVIF, then WebP, then the PNG master. Lazy unless it is the first thing on screen. */
export function DesignPicture({ image, alt, eager, sizes = '(min-width: 760px) 360px, 50vw', style }: { image: DesignImage; alt: string; eager?: boolean; sizes?: string; style?: React.CSSProperties }) {
  const set = (ext: string) => image.widths.map(w => `${image.base}-${w}.${ext} ${w}w`).join(', ');
  return (
    <picture style={{ display: 'block', width: '100%', height: '100%' }}>
      <source type="image/avif" srcSet={set('avif')} sizes={sizes} />
      <source type="image/webp" srcSet={set('webp')} sizes={sizes} />
      <img src={image.src} alt={alt} width={image.width} height={image.height} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false}
        fetchPriority={eager ? 'high' : 'auto'} style={{ display: 'block', width: '100%', height: '100%', objectFit: 'contain', ...style }} />
    </picture>
  );
}

/** A render that has not been delivered yet: said plainly, never stood in for by another picture. */
export function ImageToCome({ label }: { label: string }) {
  const { t } = useAtelierLanguage();
  return (
    <div role="img" aria-label={label} className="flex h-full w-full items-center justify-center rounded-2xl px-6 text-center"
      style={{ background: 'rgba(16,55,47,0.75)', border: '1px solid rgba(238,247,244,0.14)', color: '#ffffff', fontSize: 12, minHeight: 160 }}>
      {t(label)}
    </div>
  );
}

/** A design's thumbnail: the piece itself floating on display (the transparent cut-out of its 3D model), or its
    photograph when it has no model yet. */
/** metal: the metal it is chosen in, where a tile in that metal exists */
export { designTile };
export function DesignThumb({ design, sizes, eager, metal }: { design: CustomDesign; sizes?: string; eager?: boolean; metal?: string }) {
  if (design.poster) return <div className="ames-piece-image flex h-full w-full items-center justify-center" data-design-thumb>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={design.poster} alt={design.name} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} className="h-full w-full object-contain" />
  </div>;
  if (design.glb) return <div className="ames-piece-image flex h-full w-full items-center justify-center" style={{ aspectRatio: 'auto' }} data-design-thumb>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={designTile(design.code, metal)} alt={design.alt.front} width={900} height={900} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} className="h-full w-full object-contain" />
  </div>;
  return design.images.front ? <DesignPicture image={design.images.front} alt={design.alt.front} eager={eager} sizes={sizes} /> : <ImageToCome label={`${design.name}: image on its way`} />;
}

type View = 'front' | 'back';
function viewsFor(design: CustomDesign, wear: WearState) {
  // Worn as a stud, the front is the stud-alone render; the back view shows the construction either way.
  const front = design.convertible && wear === 'stud'
    ? { image: design.convertible.studFront, alt: design.convertible.studAlt, missing: 'The stud-alone front view is on its way. The back view shows how the pieces come apart.' }
    : { image: design.images.front, alt: design.alt.front, missing: 'The front view of this design is on its way.' };
  const back = { image: design.images.back, alt: design.alt.back, missing: 'The back view of this design is on its way.' };
  return { front, back };
}

/** Front / Back: a toggle and a swipe, front first, never turning on its own. */
export function DesignGallery({ design, wear = 'full', eager }: { design: CustomDesign; wear?: WearState; eager?: boolean }) {
  const { t } = useAtelierLanguage();
  const [view, setView] = useState<View>('front');
  const start = useRef<number | null>(null);
  const views = viewsFor(design, wear), current = views[view];
  const down = (e: PointerEvent) => { start.current = e.clientX; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); };
  const up = (e: PointerEvent) => {
    if (start.current === null) return; const dx = e.clientX - start.current; start.current = null;
    if (Math.abs(dx) > 40) setView(dx < 0 ? 'back' : 'front');
  };
  return (
    <div className="flex h-full w-full flex-col" data-design-gallery={design.code} data-view={view}>
      <div className="relative min-h-0 flex-1 touch-pan-y select-none" onPointerDown={down} onPointerUp={up} onPointerCancel={() => { start.current = null; }} onDragStart={e => e.preventDefault()}>
        {current.image ? <DesignPicture key={current.image.src} image={current.image} alt={current.alt} eager={eager && view === 'front'} sizes="(min-width: 760px) 720px, 100vw" />
          : <ImageToCome label={current.missing} />}
      </div>
      <div className="mt-2 flex shrink-0 items-center justify-center gap-2" role="group" aria-label={t('View')}>
        {(['front', 'back'] as const).map(v => (
          <button key={v} type="button" className="ames-pill min-h-9 rounded-full px-4 text-[12px]" aria-pressed={view === v} onClick={() => setView(v)}>
            {t(v === 'front' ? 'Front' : 'Back')}
          </button>
        ))}
      </div>
    </div>
  );
}


/** The design's 3D model when it exists and runs; otherwise, or the moment it fails, the renders. */
export function DesignStage({ design, wear, eager, live }: { design: CustomDesign; wear: WearState; eager?: boolean; live?: string }) {
  const [mode, setMode] = useState<'3d' | 'photos'>(() => (design.glb ? '3d' : 'photos'));
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  // The engine sets the camera distance for a square-ish stage; on a narrow (portrait) stage pull it back so the
  // whole piece stays in frame. Wide stages keep the house framing.
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const el = host.current; if (!el) return;
    const fit = () => { const { width, height } = el.getBoundingClientRect(); if (width && height) setZoom(Math.round(Math.min(0.92, (width / height) * 0.78) * 100) / 100); };   // the whole piece in frame, with air round it
    const watch = new ResizeObserver(fit); watch.observe(el); fit();
    return () => watch.disconnect();
  }, [mode]);
  useEffect(() => { if (design.glb && !canRun3D()) setMode('photos'); }, [design.glb]);
  // A new choice (metal, stone, cut) is a new model: give the 3D another go rather than staying on the fallback
  // (adjusted while rendering, React's pattern for state that follows a prop).
  const [shownFor, setShownFor] = useState(live);
  if (live !== shownFor) { setShownFor(live); if (mode === 'photos' && design.glb && canRun3D()) setMode('3d'); }
  // Convertible pieces: the detachable element is a separate part of the model, hidden for the stud-only look.
  const detachable = design.convertible?.parts.detachable;
  useEffect(() => {
    if (!ready || !detachable) return;
    host.current?.querySelector('canvas')?.dispatchEvent(new CustomEvent('ames:hide', { detail: { names: wear === 'stud' ? [detachable] : [] } }));
  }, [ready, wear, detachable]);
  useEffect(() => {
    // The viewer reports its state on the page; if it falls back, so do we (never a broken viewer).
    if (mode !== '3d' || !host.current) return;
    const el = host.current;
    const check = () => {
      if (el.querySelector('[data-viewer-state="fallback"]')) setMode('photos');
      setReady(!!el.querySelector('[data-viewer-state="ready"]'));
    };
    const watch = new MutationObserver(check); watch.observe(el, { subtree: true, attributes: true, attributeFilter: ['data-viewer-state'] });
    check(); return () => watch.disconnect();
  }, [mode]);
  // No renders to fall back to (the order-template rings and most new pieces): the piece's own cut-out, with a way
  // back to 3D, never a dead "on its way" placeholder (Dec 2026 ring audit).
  if ((mode === 'photos' || !design.glb) && design.glb && !design.images.front)
    return (
      <div className="relative flex h-full w-full flex-col items-center justify-center" data-design-fallback={design.code}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/atelier/designs/${design.code}/tile-v5.webp`} alt={design.alt.front} className="min-h-0 w-full flex-1 object-contain" />
        {canRun3D() && <button type="button" className="ames-pill mt-2 min-h-9 shrink-0 rounded-full px-4 text-[12px]" onClick={() => setMode('3d')}>Show in 3D again</button>}
      </div>
    );
  if (mode === 'photos' || !design.glb) return <DesignGallery design={design} wear={wear} eager={eager} />;
  return (
    // data-broad: the Watch Roll's stage, with its own spotlight (globals.css). The model says how much room it needs,
    // open and closed (scripts/frame-open-roll.mjs); ?v= so a browser never keeps a roll framed the old way.
    <div ref={host} className="relative h-full w-full" data-broad={!!design.staged || undefined}>
      {/* While the 3D loads, the piece itself floats (its cut-out), never the old photograph; the photographs are only
          the fallback when 3D cannot run. */}
      <EngineJewelryViewer src={live || design.glb} poster={`/atelier/designs/${design.code}/tile-v5.webp`} alt={design.alt.front} cameraPreset={design.staged ? 'setting' /* look into the open roll at its watches; front-on they sat behind its wall */ : studioCameraPreset(design.category)} zoom={zoom} autoLoad turntableEnabled={false}
        opticsProfile="mounted-gem-studio" staged={design.staged} fit={!design.staged} style={{ width: '100%', height: '100%' }} />
    </div>
  );
}

/** Boutique grid card: the front view. */
export function DesignTile({ design, onOpen }: { design: CustomDesign; onOpen: () => void }) {
  const { t } = useAtelierLanguage();
  return (
    // the heart sits on the tile's corner, outside the tile's own button
    <div className="relative" style={{ width: '100%', maxWidth: 480, alignSelf: 'start' }}>
    <button type="button" onClick={onOpen} data-design-tile={design.code} aria-label={`Open ${design.name}`} className="ames-piece-tile flex min-h-0 w-full flex-col text-center">
      {/* like every boutique tile: the piece itself, cut out on the silk (a still of its own 3D model, from the app's poster renderer: the live viewer's gem optics), no photo frame */}
      <div className="ames-piece-image flex w-full items-center justify-center overflow-hidden" style={{ aspectRatio: '4 / 5' }}>
        {design.glb ? <img src={`/atelier/designs/${design.code}/tile-v5.webp`} alt={design.alt.front} width={900} height={900} loading="lazy" decoding="async" draggable={false} className="h-full w-full object-contain" />
          : design.images.front ? <DesignPicture image={design.images.front} alt={design.alt.front} /> : <ImageToCome label="Front view on its way" />}
      </div>
      <div className="flex flex-col items-center gap-1 px-0.5 pt-1">
        <p className="ames-piece-name" style={{ fontFamily: 'var(--font-satoshi)', fontSize: 22, color: '#ffffff' }}>{t(design.name)}</p>
        <span style={{ fontSize: 11, color: '#ffffff' }}>{design.convertible ? t('Made to order · one pair, two looks') : t('Made to order')}</span>
      </div>
    </button>
    {design.fresh && <span data-new-design className="pointer-events-none absolute left-2 top-2 z-10 rounded-full border border-white/50 px-2.5 py-0.5" style={{ fontSize: 11, color: '#ffffff' }}>{t('New')}</span>}
    <span className="absolute right-2 top-2 z-10"><WishHeart size="tile" whole kind="design" code={design.code} name={design.name} image={`/atelier/designs/${design.code}/tile-v5.webp`} setting={design.category}
      options={designConfiguration(design, Object.fromEntries(design.options.map(o => [o.key, o.choices[0]])))} /></span>
    </div>
  );
}

/** Choices that are about fit, fastening or what a stone is, not how the piece looks from the front. */
const NOT_A_LOOK = new Set(['size', 'wrist', 'chain', 'length', 'back', 'stones', 'family', 'engrave']);
const TRY_ON_CATEGORIES = new Set(['watch', 'bracelet', 'earrings', 'necklace']);   // hand twin, portrait twin

/** The design detail and custom-order configuration. */
export function DesignDetail({ design, onClose, onAskSame, initialChoice, initials }: { design: CustomDesign; onClose?: () => void; onAskSame?: () => void;
  /** the choices it opens with (a wishlist or shared link), checked against the design's options */ initialChoice?: Record<string, string>;
  /** the customer's initials, asked for on the Accessories tab: the engraving opens with them, its fee shown */ initials?: string }) {
  const { t } = useAtelierLanguage();
  const [wear, setWear] = useState<WearState>('full');
  const [choice, setChoice] = useState<Record<string, string>>(() => Object.fromEntries(design.options.map(o => [o.key, initialChoice?.[o.key] && o.choices.includes(initialChoice[o.key]) ? initialChoice[o.key] : o.choices[0]])));
  const configuration = useMemo(() => designConfiguration(design, choice), [design, choice]);
  const [engraving, setEngraving] = useState<Engraving | null>(() => (initials && (design.engravable || ENGRAVABLE.has(design.category)) ? { text: cleanEngraving(initials, engravingKind(design)), style: 'Classic' } : null));   // rings and watches: the buyer's words, for the engraving fee
  const stage = useRef<HTMLDivElement>(null);
  const kind = engravingKind(design), sharedLink = () => wishLink(location.origin, { kind: 'design', code: design.code, choice });
  useLiveEngraving(stage, design.code, engraving, choice.metal);   // an accessory's words are cut into the live piece
  const engravingBox = (design.engravable || ENGRAVABLE.has(design.category)) && <EngravingField category={kind} value={engraving} onChange={setEngraving} metal={choice.metal} leather={choice.colour} />;   // first for an accessory, where it is the point
  const wornFirst = design.category === 'accessory' || design.category === 'cufflinks';
  const describeRef = useRef<(() => void) | null>(null);   // the voice reads the finished piece once, when Done is tapped
  // a hearted piece keeps the choices it is being configured in, so its price watch follows them
  const live = designLiveUrl(design, choice);   // metal, accents and strap shown on the piece as they are chosen
  // choices about looks that this model cannot show: said plainly beside them, so nobody expects to see them change
  const unseen = activeOptions(design, choice).filter(o => !NOT_A_LOOK.has(o.key) && o.choices.every(c => designLiveUrl(design, { ...choice, [o.key]: c }) === live));
  const quote = <SampleQuote key={configuration} configuration={withEngraving(configuration, engraving, kind)} stone={design.name} subject={design.category === 'accessory' || design.category === 'cufflinks' ? design.name.replace(/^The /, '') : undefined} setting={design.category} cut="" metal={choice.metal ?? ''} />;
  const canTryOn = TRY_ON_ENABLED && !!design.glb && TRY_ON_CATEGORIES.has(design.category);
  const canLiveTryOn = !!design.glb && liveTryOnFor(design.category);   // watches and bracelets: the live camera try-on
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain pt-20" data-design-detail={design.code}>
      <span hidden data-ring-photo />{/* keeps the 3D picture readable, for Share this look */}
      <div ref={stage} className="relative mx-auto w-full shrink-0 px-4" style={{ maxWidth: 1040, height: 'clamp(320px, 70dvh, 980px)' }} data-design-stage>
        {onClose && <button type="button" onClick={onClose} aria-label="Back to Boutique" className="ames-pill absolute left-5 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M15 18l-6-6 6-6" /></svg>
        </button>}
        {canTryOn || canLiveTryOn
          ? <FittingHand category={design.category} title={design.name} model={canLiveTryOn ? (live || design.glb!) : design.glb!} detachable={design.convertible?.parts.detachable}
              wearLabels={design.convertible?.stateLabels}><DesignStage design={design} wear={wear} live={live} /></FittingHand>
          : <DesignStage design={design} wear={wear} live={live} eager />}
      </div>

      <div className="ames-piece-info mx-auto w-full shrink-0 px-6 pb-7 pt-4" style={{ maxWidth: 720 }}>
        {/* minimal: the name, the piece and its choices; the summary stays in the data (search, alt text, SAME) */}
        <PieceDetails title={t(design.name)} primary={<>
        <TodaysPrice code={design.code} choice={choice} onChoose={(key, value) => setChoice(v => ({ ...v, [key]: value }))} quote={quote} />
        <MakeItYours price={<PiecePrice code={design.code} choice={choice} note={false} size={18} />} onDone={() => describeRef.current?.()} summary={[...configurationWords(activeOptions(design, choice).map(o => [o.label, choice[o.key] ?? o.choices[0]])).map(v => t(v)), ...(engraving?.text.trim() ? [kind === 'accessory' ? `${t('Padded leather')} “${engraving.text.trim().toUpperCase()}”` : `${t('Engraved')} “${engraving.text.trim()}”`] : [])].join(' · ')}>
          {wornFirst && engravingBox}
          <div className="space-y-4 pt-4">
            {activeOptions(design, choice).map(o => (
              <fieldset key={o.key}>
                <legend className="text-xs" style={{ color: '#ffffff' }}>{t(o.label)}</legend>
                <div className="mt-1 flex flex-wrap gap-2">
                  {o.choices.map(c => (
                    <button key={c} type="button" aria-pressed={choice[o.key] === c} onClick={() => setChoice(v => ({ ...v, [o.key]: c }))} className="ames-pill min-h-10 rounded-full px-4 text-[12px]">{t(c)}</button>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
          {!wornFirst && engravingBox}
          {unseen.length > 0 && <p className="mt-4 text-xs leading-5" style={{ color: '#ffffff' }} data-unseen-choices>{t('The 3D piece does not change for')}: {unseen.map(o => t(o.label)).join(', ')}. {t('Yours is made as you choose.')}</p>}
          <HouseStonesNote />
        </MakeItYours>
        {STORIES[design.code] && <AccessoryExtras stage={stage} design={design} metal={choice.metal} stone={choice.accent ?? choice.colour} engraving={engraving} configuration={configuration} link={sharedLink} />}
        </>} action={<WishHeart kind="design" code={design.code} name={design.name} image={`/atelier/designs/${design.code}/tile-v5.webp`} setting={design.category} options={configuration} choice={choice} />}>

        <PieceVoice code={design.code} choice={choice} speakRef={describeRef} />
        {design.convertible && (
          <section className="mt-4 rounded-2xl p-4" style={{ border: '1px solid rgba(238,247,244,0.18)' }} data-convertible={design.code}>
            <h3 style={{ fontFamily: 'var(--font-satoshi)', fontSize: 19, color: '#ffffff' }}>{t('One pair, two looks')}</h3>
            <p className="mt-1 text-xs" style={{ color: '#ffffff' }}>{t(design.convertible.mechanism)}</p>
          </section>
        )}

        {/* Configuration: the front view beside the choices */}
        {/* "Wear as" stays on the page (it is the design's idea); every other choice is in the Make it yours sheet. */}
        {design.convertible && <div className="mt-5">
              <fieldset>
                <legend className="text-xs" style={{ color: '#ffffff' }}>{t('Wear as')}</legend>
                <div className="mt-1 flex flex-wrap gap-2">
                  {(['stud', 'full'] as const).map(s => (
                    <button key={s} type="button" aria-pressed={wear === s} onClick={() => setWear(s)} className="ames-pill min-h-10 rounded-full px-4 text-[12px]">
                      {t(design.convertible!.stateLabels[s])}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>}


        {quote}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <ShareLook stage={stage} name={t(design.name)} configuration={configuration} link={() => wishLink(location.origin, { kind: 'design', code: design.code, choice })} />
          {!STORIES[design.code] && <DropHint name={t(design.name)} configuration={configuration} link={sharedLink} />}
          {onAskSame && <button type="button" onClick={onAskSame} className="ames-pill inline-flex min-h-11 items-center rounded-full px-5 text-[12px]">Ask SAME</button>}
        </div>
        </PieceDetails>
      </div>
    </div>
  );
}
