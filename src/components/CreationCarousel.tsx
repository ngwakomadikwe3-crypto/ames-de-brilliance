'use client';
// Build your own collection: every piece (or every stone) on a curved ring of cards, in two plain steps (Dec 2026 audit:
// "make it intuitive and not confusing"): 1 the pieces, filtered by kind so the ring holds a readable few, one of
// each kind (choosing a second ring says it will replace the first); 2 the stone for every piece. Swipe, drag, scroll or use the
// arrows to turn it; the card in front is the one in focus: tap it (or the button under it) to put it in your
// creation, one piece per place, and one stone for the whole creation. "Create my collection" opens the creation as
// a collection of its own, with Make it yours, the set price, one quote and the full-set try-on.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { useAtelierLanguage } from './AtelierLanguage';
import type { CustomDesign } from '../lib/custom-designs';
import { CREATION_GEMS, PLACES, gemPoster, pickInto, placeName, type CreationData } from '../lib/creation';
import { STONE_TINT } from '../lib/house-stones';

export type Creation = CreationData;
type Card = { id: string; name: string; label: string; image: string; tile?: string };

/** Every card sits on one full ring seen from a little above, as in a showroom carousel: the front arc large and
 *  near, the back arc smaller and higher, every face turned toward the viewer. */
const stepFor = (n: number) => Math.min(48, Math.max(24, 360 / n));   // degrees between cards
const PX_PER_CARD = 118;      // drag distance that turns the ring by one card
const bubble = { background: '#ffffff', color: '#0c3b2e' };
const KIND_LABEL: Record<string, string> = { all: 'All', necklace: 'Necklaces', earrings: 'Earrings', ring: 'Rings', bracelet: 'Bracelets', watch: 'Watches', accessory: 'Accessories' };
/** A word that can be tapped: full white, and underlined when it is the one showing. */
const word = (on: boolean, size = 15) => `min-h-10 shrink-0 whitespace-nowrap text-[${size}px] disabled:invisible ${on ? 'font-medium underline decoration-1 underline-offset-8' : ''}`;   // sizes used: text-[15px] text-[13px]
const wrap = (d: number, n: number) => ((((d + n / 2) % n) + n) % n) - n / 2;

export default function CreationCarousel({ catalogue, creation, onChange, onCreate, onShare, onBrowse }: {
  catalogue: CustomDesign[]; creation: Creation; onChange: (c: Creation) => void; onCreate: () => void;
  /** shares the creation: 'shared', 'copied', '' (cancelled) or the link itself when it could not be copied */
  onShare?: () => Promise<string>;
  /** "Not sure where to start?": shows the AMES collections */
  onBrowse?: () => void;
}) {
  const { t } = useAtelierLanguage();
  const [source, setSource] = useState<'pieces' | 'gems'>('pieces');
  const [kind, setKind] = useState('all');
  const [status, setStatus] = useState('');
  const kinds = useMemo(() => PLACES.filter(p => catalogue.some(d => d.category === p)), [catalogue]);
  const cards: Card[] = useMemo(() => source === 'pieces'
    ? catalogue.filter(d => kind === 'all' || d.category === kind).map(d => ({ id: d.code, name: d.name, label: placeName(d.category) + (d.poster ? '' : ' · ' + 'Made to order'),
        image: d.poster ?? `/atelier/designs/${d.code}/tile-v5.webp` }))
    : CREATION_GEMS.filter(g => g.card).map(g => ({ id: g.name, name: g.name, label: g.note, image: gemPoster(g.id) })), [catalogue, source, kind]);
  const n = cards.length;

  // the ring's turn: `pos` eases toward `target`; dragging moves both together
  const [pos, setPos] = useState(0);
  const justDragged = useRef(false);
  const target = useRef(0), live = useRef(0), drag = useRef<{ x: number; from: number; moved: number; t: number; v: number } | null>(null);
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      if (!drag.current) live.current += (target.current - live.current) * 0.16;
      if (Math.abs(target.current - live.current) < 0.001) live.current = target.current;
      setPos(p => (Math.abs(p - live.current) < 0.0005 ? p : live.current));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  const front = ((Math.round(pos) % n) + n) % n, focus = cards[front];
  const go = (by: number) => { target.current = Math.round(target.current) + by; };

  const down = (e: ReactPointerEvent) => { drag.current = { x: e.clientX, from: live.current, moved: 0, t: performance.now(), v: 0 }; };
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current; if (!d) return;
      const dx = e.clientX - d.x, now = performance.now();
      const next = d.from - dx / PX_PER_CARD;
      d.v = (next - live.current) / Math.max(1, now - d.t) * 16; d.t = now;
      d.moved = Math.max(d.moved, Math.abs(dx));
      live.current = target.current = next;
    };
    const up = () => {
      const d = drag.current; if (!d) return;
      drag.current = null;
      if (d.moved > 6) { target.current = Math.round(live.current + d.v * 5); justDragged.current = true; setTimeout(() => { justDragged.current = false; }, 0); }
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    return () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  }, []);
  const wheelAt = useRef(0);
  const stage = useRef<HTMLDivElement>(null);
  // The ring's size follows the screen in both directions, so its front card, name and button are always in view together
  // (the owner, 24 Dec 2026: "the distance between the display of collection and the view is too much").
  const [k, setK] = useState(1);
  useEffect(() => {
    const el = stage.current; if (!el) return;
    const fit = () => setK(Math.min(1.35, Math.max(0.78, Math.min((el.parentElement?.clientWidth ?? 390) / 390, (innerHeight - 370) / 236))));
    fit(); const watch = new ResizeObserver(fit); watch.observe(el);
    addEventListener('resize', fit); return () => { watch.disconnect(); removeEventListener('resize', fit); };
  }, []);
  useEffect(() => {
    const el = stage.current; if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;        // vertical scrolling stays the page's
      e.preventDefault();
      const now = performance.now(); if (now - wheelAt.current < 160) return;
      wheelAt.current = now; go(Math.sign(e.deltaX));
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);

  const chosen = (id: string) => (source === 'pieces' ? creation.picks.includes(id) : creation.gem === id);
  function choose(id: string) {
    if (source === 'gems') { onChange({ ...creation, gem: id }); setStatus(`${t(id)}: ${t('every piece is set with it')}`); return; }
    const { picks, replaced } = pickInto(creation.picks, catalogue, id);
    const name = (c: string) => t(catalogue.find(d => d.code === c)?.name ?? c);
    onChange({ ...creation, picks });
    setStatus(picks.includes(id) ? (replaced ? `${name(id)} ${t('replaces')} ${name(replaced)}` : `${name(id)} ${t('added to your collection')}`) : `${name(id)} ${t('taken out')}`);
  }
  const tap = (i: number) => {
    if (justDragged.current) return;
    const d = wrap(i - live.current, n);
    if (Math.abs(d) > 0.5) target.current = Math.round(live.current + d);   // bring it to the front first
    else choose(cards[i].id);
  };
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(focus.id); }
  };
  const turnTo = (next: 'pieces' | 'gems') => { setSource(next); target.current = live.current = 0; setPos(0); };
  const pickKind = (k: string) => { setKind(k); target.current = live.current = 0; setPos(0); };
  // the piece of the same kind already in the collection, which choosing the card in front would replace
  const replaces = source === 'pieces' && focus && !chosen(focus.id)
    ? catalogue.find(d => creation.picks.includes(d.code) && d.category === catalogue.find(x => x.code === focus.id)?.category) : undefined;
  const picked = creation.picks.map(c => catalogue.find(d => d.code === c)).filter((d): d is CustomDesign => !!d);
  const gem = CREATION_GEMS.find(g => g.name === creation.gem) ?? CREATION_GEMS[0];

  return (
    <section className="mx-auto w-full pb-2 pt-2" style={{ maxWidth: 980, color: '#ffffff' }} aria-label={t('Create your own collection')} data-creation>
      {/* Quiet words, one line each: only the arrows and the one thing to do next are buttons (the owner, 24 Dec 2026: "the wording, the buttons and everything is … too loud") */}
      <div className="px-4 text-center">
        <div className="flex justify-center gap-6" role="tablist" aria-label={t('Build your own collection')}>
          {([['pieces', t('Pieces')], ['gems', t('Stone')]] as const).map(([key, label]) =>
            <button key={key} type="button" role="tab" aria-selected={source === key} onClick={() => turnTo(key)} data-creation-source={key} className={word(source === key)}>{label}</button>)}
          <button type="button" role="tab" aria-selected={false} disabled={!creation.picks.length} onClick={onCreate} data-creation-review className={word(false)}>{t('Review')}{creation.picks.length ? ` (${creation.picks.length})` : ''}</button>
        </div>
        {source === 'pieces' ? <div className="-mx-4 flex gap-5 overflow-x-auto px-4 sm:justify-center" style={{ scrollbarWidth: 'none' }} role="group" aria-label={t('Show')} data-creation-kinds>
          {['all', ...kinds].map(k => { const has = k !== 'all' && picked.some(d => d.category === k);
            return <button key={k} type="button" aria-pressed={kind === k} aria-label={has ? `${t(KIND_LABEL[k] ?? k)}, ${t('in your collection')}` : undefined} onClick={() => pickKind(k)} data-creation-kind={k} className={`${word(kind === k, 13)} relative`}>
              {t(KIND_LABEL[k] ?? k)}{has && <span aria-hidden className="absolute -right-2 top-3 h-1.5 w-1.5 rounded-full bg-white" />}</button>; })}
        </div> : <p className="mx-auto max-w-md py-2.5 text-[13px]" data-creation-help>{t('One stone for the whole collection.')}</p>}
      </div>

      {/* the ring of cards */}
      <div ref={stage} className="relative mx-auto select-none overflow-hidden outline-none" style={{ height: 236 * k, maxWidth: 500 * k, perspective: 800, perspectiveOrigin: '50% 30%', touchAction: 'pan-y' }}
        tabIndex={0} onKeyDown={keys} onPointerDown={down} role="listbox" aria-label={source === 'pieces' ? t('Jewellery') : t('Gemstones')}
        aria-activedescendant={`creation-card-${front}`} data-creation-ring>
        <div className="absolute inset-0" style={{ transformStyle: 'preserve-3d' }}>
          {cards.map((card, i) => {
            const d = wrap(i - pos, n), a = d * stepFor(n), rad = a * Math.PI / 180;
            if (Math.abs(a) > 180) return null;
            const back = (1 - Math.cos(rad)) / 2;                     // 0 at the front, 1 straight behind
            const R = 205 * k, x = R * Math.sin(rad), z = -R * 2.4 * back, lift = -62 * k * back, turn = -Math.asin(Math.sin(rad)) * 180 / Math.PI * 0.8;
            const near = Math.abs(d) < 0.5, on = chosen(card.id);
            return (
              <button key={card.id} id={`creation-card-${i}`} type="button" role="option" aria-selected={on} tabIndex={-1}
                aria-label={`${t(card.name)}, ${t(card.label)}${on ? ', ' + t('in your collection') : ''}`}
                onClick={() => tap(i)} draggable={false} data-creation-card={card.id} data-front={near || undefined}
                className="absolute left-1/2 top-1/2 overflow-hidden rounded-[22px]"
                style={{
                  width: 124 * k, height: 172 * k, marginLeft: -62 * k, marginTop: -86 * k,
                  transform: `translate3d(${x}px, ${lift + 16 * k}px, ${z}px) rotateY(${turn}deg) scale(${near ? 1.06 : 1})`,
                  zIndex: 100 - Math.round(back * 90), opacity: back < 0.5 ? 1 : 1 - (back - 0.5) * 0.6, filter: back > 0.5 ? `brightness(${1.15 - back * 0.4})` : undefined,
                  // each card its own lit backdrop in the chosen background's colour, solid so the ring reads card by card
                  background: 'radial-gradient(120% 90% at 50% 30%, color-mix(in srgb, var(--silk-surface, #0b2f26) 70%, #ffffff 16%), var(--silk-surface, #0b2f26) 75%)',
                  border: on ? '1px solid #ffffff' : '1px solid rgba(255,255,255,0.14)',
                  boxShadow: near ? '0 18px 40px rgba(0,0,0,0.38)' : '0 8px 20px rgba(0,0,0,0.25)',
                }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={card.image} alt="" draggable={false} loading={Math.abs(d) < 4 ? 'eager' : 'lazy'} className="pointer-events-none h-full w-full object-contain p-2" />
                {on && <span className="absolute right-2.5 top-2.5" aria-hidden>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>}
              </button>
            );
          })}
        </div>
        {(['prev', 'next'] as const).map(side =>
          <button key={side} type="button" onClick={() => go(side === 'next' ? 1 : -1)} aria-label={side === 'next' ? t('Next') : t('Previous')}
            className={'absolute top-1/2 z-[200] flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full shadow-lg ' + (side === 'next' ? 'right-3' : 'left-3')} style={bubble}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d={side === 'next' ? 'M9 6l6 6-6 6' : 'M15 18l-6-6 6-6'} /></svg>
          </button>)}
      </div>

      {/* the card in front, and the one action on it */}
      {focus && <div className="flex flex-col items-center gap-2 px-4 pt-1 text-center" data-creation-focus>
        <p className="text-[17px] leading-tight">{t(focus.name)}</p>
        <button type="button" onClick={() => choose(focus.id)} className="min-h-11 rounded-full px-6 text-[14px] font-medium" style={chosen(focus.id) ? { color: '#ffffff' } : bubble} data-creation-choose>
          {source === 'gems' ? (chosen(focus.id) ? t('Your stone') : t('Choose'))
            : chosen(focus.id) ? t('Remove') : replaces ? t('Use this instead') : t('Add')}
        </button>
        {replaces && <p className="text-[13px]" data-creation-replaces>{t('Replaces')} {t(replaces.name)}</p>}
      </div>}

      {/* the creation so far */}
      {!picked.length ? <p className="mx-auto mt-4 max-w-sm px-4 text-center text-[13px] leading-5" data-creation-tray>{t('One of each kind makes a set.')}{onBrowse && <> <button type="button" className="underline underline-offset-4" onClick={onBrowse} data-creation-browse>{t('Or start from an AMES collection')}</button></>}</p>
      : <div className="mx-auto mt-5 px-4" style={{ maxWidth: 560 }} data-creation-tray>
        <div className="flex justify-center gap-4 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }} role="list" aria-label={t('My collection')}>
          {picked.map(d => (
            <button key={d.code} type="button" role="listitem" onClick={() => choose(d.code)} aria-label={`${t('Take out')} ${t(d.name)}`} className="relative w-14 shrink-0" data-creation-pick={d.code}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={d.poster ?? `/atelier/designs/${d.code}/tile-v5.webp`} alt="" className="h-14 w-14 object-contain" />
              <span aria-hidden className="absolute -right-2.5 -top-1.5 text-[16px] leading-none">×</span>
            </button>
          ))}
          {/* the stone shows once there is a piece to set it in (an empty collection showed a diamond, as if one had been added) */}
          <button type="button" role="listitem" onClick={() => turnTo('gems')} className="w-14 shrink-0" data-creation-gem={gem.name} aria-label={`${t('Stone')}: ${t(gem.name)}. ${t('Change')}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {gem.card ? <img src={gemPoster(gem.id)} alt="" className="h-14 w-14 object-contain" />
              : <span aria-hidden className="block h-14 w-14 rounded-full" style={{ background: `radial-gradient(circle at 35% 30%, #ffffff, ${STONE_TINT[gem.name] ?? '#ffffff'} 55%)` }} />}
          </button>
        </div>
        <div className="mt-3 flex items-center justify-center gap-6">
          <button type="button" className={word(false, 13)} onClick={() => { onChange({ picks: [], gem: creation.gem }); setStatus(t('Your collection is empty again')); }}>{t('Start again')}</button>
          <button type="button" onClick={onCreate} className="min-h-11 rounded-full px-6 text-[14px] font-medium" style={bubble} data-creation-create>{t('Review my collection')}</button>
          {onShare && <button type="button" className={word(false, 13)} data-creation-share onClick={async () => { const r = await onShare(); setStatus(r === 'copied' ? t('Link copied: send it to anyone') : r === 'shared' ? t('Shared') : r ? r : ''); }}>{t('Share')}</button>}
        </div>
      </div>}
      <p className="mt-2 min-h-5 px-4 text-center text-[13px]" role="status" aria-live="polite">{status}</p>
    </section>
  );
}
