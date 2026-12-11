'use client';
// Create your own collection: every piece (or every stone) on a curved ring of cards. Swipe, drag, scroll or use the
// arrows to turn it; the card in front is the one in focus: tap it (or the button under it) to put it in your
// creation, one piece per place, and one stone for the whole creation. "Create my collection" opens the creation as
// a collection of its own, with Make it yours, the set price, one quote and the full-set try-on.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { useAtelierLanguage } from './AtelierLanguage';
import type { CustomDesign } from '../lib/custom-designs';
import { CREATION_GEMS, gemPoster, pickInto, placeName, type CreationData } from '../lib/creation';
import { STONE_TINT } from '../lib/house-stones';

export type Creation = CreationData;
type Card = { id: string; name: string; label: string; image: string; tile?: string };

/** Every card sits on one full ring seen from a little above, as in a showroom carousel: the front arc large and
 *  near, the back arc smaller and higher, every face turned toward the viewer. */
const stepFor = (n: number) => Math.min(48, Math.max(24, 360 / n));   // degrees between cards
const PX_PER_CARD = 118;      // drag distance that turns the ring by one card
const bubble = { background: '#ffffff', color: '#0c3b2e' };
const wrap = (d: number, n: number) => ((((d + n / 2) % n) + n) % n) - n / 2;

export default function CreationCarousel({ catalogue, creation, onChange, onCreate, onShare }: {
  catalogue: CustomDesign[]; creation: Creation; onChange: (c: Creation) => void; onCreate: () => void;
  /** shares the creation: 'shared', 'copied', '' (cancelled) or the link itself when it could not be copied */
  onShare?: () => Promise<string>;
}) {
  const { t } = useAtelierLanguage();
  const [source, setSource] = useState<'pieces' | 'gems'>('pieces');
  const [status, setStatus] = useState('');
  const cards: Card[] = useMemo(() => source === 'pieces'
    ? catalogue.map(d => ({ id: d.code, name: d.name, label: placeName(d.category) + (d.poster ? '' : ' · ' + 'Made to order'),
        image: d.poster ?? `/atelier/designs/${d.code}/tile-v3.webp` }))
    : CREATION_GEMS.filter(g => g.card).map(g => ({ id: g.name, name: g.name, label: g.note, image: gemPoster(g.id) })), [catalogue, source]);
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
  // the ring's size follows the screen: phone size up to 1.7× on a desktop
  const [k, setK] = useState(1);
  useEffect(() => {
    const el = stage.current; if (!el) return;
    const fit = () => setK(Math.min(1.7, Math.max(0.9, el.clientWidth / 390)));
    fit(); const watch = new ResizeObserver(fit); watch.observe(el);
    return () => watch.disconnect();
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
    if (source === 'gems') { onChange({ ...creation, gem: id }); setStatus(`${t(id)}: ${t('the stone of your whole creation')}`); return; }
    const { picks, replaced } = pickInto(creation.picks, catalogue, id);
    const name = (c: string) => t(catalogue.find(d => d.code === c)?.name ?? c);
    onChange({ ...creation, picks });
    setStatus(picks.includes(id) ? (replaced ? `${name(id)} ${t('replaces')} ${name(replaced)}` : `${name(id)} ${t('added to your creation')}`) : `${name(id)} ${t('taken out')}`);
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
  const picked = creation.picks.map(c => catalogue.find(d => d.code === c)).filter((d): d is CustomDesign => !!d);
  const gem = CREATION_GEMS.find(g => g.name === creation.gem) ?? CREATION_GEMS[0];

  return (
    <section className="mx-auto w-full pb-2 pt-6" style={{ maxWidth: 980, color: '#ffffff' }} aria-label={t('Create your own collection')} data-creation>
      <div className="px-4 text-center">
        <h2 style={{ fontFamily: 'var(--font-satoshi)', fontSize: 18 }}>{t('Create your own collection')}</h2>
        <p className="mt-1 text-xs text-white/80">{t('Swipe through the jewellery and the gemstones. Tap the piece in front to add it: one of each kind, set with the stone you choose.')}</p>
        <div className="mt-3 inline-flex gap-1 rounded-full p-1" style={{ background: 'rgba(255,255,255,0.08)' }} role="tablist" aria-label={t('Choose from')}>
          {([['pieces', 'Boutique'], ['gems', 'Gemstones']] as const).map(([key, label]) =>
            <button key={key} type="button" role="tab" aria-selected={source === key} onClick={() => { setSource(key); target.current = live.current = 0; setPos(0); }} data-creation-source={key}
              className="min-h-10 rounded-full px-5 text-[13px]" style={source === key ? bubble : { color: '#ffffff' }}>{t(label)}</button>)}
        </div>
      </div>

      {/* the ring of cards */}
      <div ref={stage} className="relative mx-auto mt-2 select-none overflow-hidden outline-none" style={{ height: 400 * k, perspective: 800, perspectiveOrigin: '50% 30%', touchAction: 'pan-y' }}
        tabIndex={0} onKeyDown={keys} onPointerDown={down} role="listbox" aria-label={source === 'pieces' ? t('Jewellery') : t('Gemstones')}
        aria-activedescendant={`creation-card-${front}`} data-creation-ring>
        <div className="absolute inset-0" style={{ transformStyle: 'preserve-3d' }}>
          {cards.map((card, i) => {
            const d = wrap(i - pos, n), a = d * stepFor(n), rad = a * Math.PI / 180;
            if (Math.abs(a) > 180) return null;
            const back = (1 - Math.cos(rad)) / 2;                     // 0 at the front, 1 straight behind
            const R = 205 * k, x = R * Math.sin(rad), z = -R * 2.4 * back, lift = -150 * k * back, turn = -Math.asin(Math.sin(rad)) * 180 / Math.PI * 0.8;
            const near = Math.abs(d) < 0.5, on = chosen(card.id);
            return (
              <button key={card.id} id={`creation-card-${i}`} type="button" role="option" aria-selected={on} tabIndex={-1}
                aria-label={`${t(card.name)}, ${t(card.label)}${on ? ', ' + t('in your creation') : ''}`}
                onClick={() => tap(i)} draggable={false} data-creation-card={card.id} data-front={near || undefined}
                className="absolute left-1/2 top-1/2 overflow-hidden rounded-[22px]"
                style={{
                  width: 124 * k, height: 172 * k, marginLeft: -62 * k, marginTop: -86 * k,
                  transform: `translate3d(${x}px, ${lift + 60 * k}px, ${z}px) rotateY(${turn}deg) scale(${near ? 1.06 : 1})`,
                  zIndex: 100 - Math.round(back * 90), opacity: back < 0.5 ? 1 : 1 - (back - 0.5) * 0.6, filter: back > 0.5 ? `brightness(${1.15 - back * 0.4})` : undefined,
                  // each card its own lit backdrop in the chosen background's colour, solid so the ring reads card by card
                  background: 'radial-gradient(120% 90% at 50% 30%, color-mix(in srgb, var(--silk-surface, #0b2f26) 70%, #ffffff 16%), var(--silk-surface, #0b2f26) 75%)',
                  border: on ? '2px solid #ffffff' : '1px solid rgba(255,255,255,0.22)',
                  boxShadow: near ? '0 18px 40px rgba(0,0,0,0.38)' : '0 8px 20px rgba(0,0,0,0.25)',
                }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={card.image} alt="" draggable={false} loading={Math.abs(d) < 4 ? 'eager' : 'lazy'} className="pointer-events-none h-full w-full object-contain p-2" />
                <span className="pointer-events-none absolute inset-x-0 bottom-0 px-2 pb-2 pt-6 text-left text-[11px] leading-tight" style={{ background: 'linear-gradient(transparent, rgba(0,0,0,0.55))' }}>{t(card.name)}</span>
                {on && <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full" style={bubble} aria-hidden>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>}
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
      {focus && <div className="px-4 text-center" data-creation-focus>
        <p className="text-sm">{t(focus.name)}</p>
        <p className="text-[11px] text-white/75">{t(focus.label)}</p>
        <button type="button" onClick={() => choose(focus.id)} className="mt-2 min-h-11 rounded-full px-5 text-[13px] font-medium" style={chosen(focus.id) ? { border: '1px solid rgba(255,255,255,0.4)', color: '#ffffff' } : bubble} data-creation-choose>
          {source === 'gems' ? (chosen(focus.id) ? t('Your stone') : t('Set my creation with this stone')) : chosen(focus.id) ? t('Take it out') : t('Add to my creation')}
        </button>
      </div>}

      {/* the creation so far */}
      <div className="mx-4 mt-4 rounded-2xl p-3" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.14)' }} data-creation-tray>
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs">{t('My creation')} · {picked.length} {t(picked.length === 1 ? 'piece' : 'pieces')} · {t(gem.name)}</p>
          {picked.length > 0 && <span className="flex gap-3">
            {onShare && <button type="button" className="text-[11px] underline" data-creation-share onClick={async () => { const r = await onShare(); setStatus(r === 'copied' ? t('Link copied: send it to anyone') : r === 'shared' ? t('Shared') : r ? r : ''); }}>{t('Share')}</button>}
            <button type="button" className="text-[11px] underline" onClick={() => { onChange({ picks: [], gem: creation.gem }); setStatus(t('Creation cleared')); }}>{t('Clear')}</button></span>}
        </div>
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1" role="list" aria-label={t('My creation')}>
          {picked.map(d => (
            <div key={d.code} role="listitem" className="relative w-16 shrink-0 text-center" data-creation-pick={d.code}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={d.poster ?? `/atelier/designs/${d.code}/tile-v3.webp`} alt="" className="h-16 w-16 rounded-xl object-cover" style={{ border: '1px solid rgba(255,255,255,0.2)' }} />
              <span className="mt-1 block text-[10px] leading-tight">{t(placeName(d.category))}</span>
              <button type="button" onClick={() => choose(d.code)} aria-label={`${t('Take out')} ${t(d.name)}`}
                className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full text-[13px]" style={bubble}>×</button>
            </div>
          ))}
          <div role="listitem" className="w-16 shrink-0 text-center" data-creation-gem={gem.name}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {gem.card ? <img src={gemPoster(gem.id)} alt="" className="h-16 w-16 rounded-full object-cover" style={{ border: '1px solid rgba(255,255,255,0.2)' }} />
              : <span aria-hidden className="block h-16 w-16 rounded-full" style={{ background: `radial-gradient(circle at 35% 30%, #ffffff, ${STONE_TINT[gem.name] ?? '#ffffff'} 55%)`, border: '1px solid rgba(255,255,255,0.2)' }} />}
            <span className="mt-1 block text-[10px] leading-tight">{t(gem.name)}</span>
          </div>
          {!picked.length && <p className="self-center text-[11px] text-white/75">{t('Add a piece from the ring above to begin.')}</p>}
        </div>
        <button type="button" disabled={!picked.length} onClick={onCreate} className="mt-3 min-h-12 w-full rounded-full text-sm font-medium disabled:opacity-40" style={bubble} data-creation-create>
          {t('Create my collection')}
        </button>
        <p className="mt-2 min-h-4 text-center text-[11px] text-white/80" role="status" aria-live="polite">{status}</p>
      </div>
    </section>
  );
}
