'use client';
// A piece's name with its details folded away: the jewellery gets the screen, and one white bubble next to the
// name opens the rest (choices, price and quote, sizes, Ask SAME, about) as a drop-down beneath. `always` stays
// visible under the name (e.g. which piece a gemstone is shown in).
import { useId, useRef, useState, type ReactNode } from 'react';
import { useAtelierLanguage } from './AtelierLanguage';

export default function PieceDetails({ title, children, always, eyebrow, action, primary }: { title: ReactNode; children: ReactNode; always?: ReactNode; eyebrow?: ReactNode;
  /** a bubble beside the details bubble (the wishlist heart) */ action?: ReactNode;
  /** what a customer comes to do, kept in view under the name (Make it yours): never folded away (Dec 2026, the
   *  owner: behind the details bubble it read as missing) */ primary?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId(), body = useRef<HTMLDivElement>(null);
  const { t } = useAtelierLanguage();
  const toggle = () => {
    setOpen(o => {
      if (!o) requestAnimationFrame(() => body.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
      return !o;
    });
  };
  return <>
    {eyebrow}
    <div className="flex items-center justify-between gap-3" data-piece-title>
      <h2 className="min-w-0" style={{ fontFamily: 'var(--font-satoshi)', fontSize: 27, color: '#ffffff', lineHeight: 1.1 }}>{title}</h2>
      <span className="flex shrink-0 items-center gap-2">{action}
      <button type="button" onClick={toggle} aria-expanded={open} aria-controls={id} aria-label={open ? t('Hide details') : t('Show details')}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full shadow-lg" style={{ background: '#ffffff', color: '#0c3b2e' }} data-piece-details-toggle>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"
          style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .2s ease' }}><path d="M6 9l6 6 6-6" /></svg>
      </button></span>
    </div>
    {always}
    {primary && <div data-piece-primary>{primary}</div>}
    {/* kept mounted while closed, so choices made inside are not lost */}
    <div id={id} ref={body} hidden={!open} data-piece-details>{children}</div>
  </>;
}
