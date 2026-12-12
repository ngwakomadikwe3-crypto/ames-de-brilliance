'use client';
// Small house moments (Dec 2026): the piece of the week (one design a week, the same for everyone, shown once a week
// until dismissed) and Drop a hint (send someone the piece, as configured, with a note that you would love it).
import { useEffect, useState } from 'react';
import { useAtelierLanguage } from './AtelierLanguage';
import { isoWeek, pieceOfWeek } from '../lib/house-week';
import { shortConfiguration } from '../lib/wishlist';
import type { CustomDesign } from '../lib/custom-designs';

const SEEN = 'ames-week-seen';
/** This week's piece, floating over the Boutique until it is opened or dismissed (then not again until next week). */
export function PieceOfWeek({ designs, onOpen }: { designs: CustomDesign[]; onOpen: (d: CustomDesign) => void }) {
  const { t } = useAtelierLanguage();
  const week = isoWeek(), piece = pieceOfWeek(designs.filter(d => d.glb && d.category !== 'accessory'));
  const [show, setShow] = useState(false);
  useEffect(() => { let seen = ''; try { seen = localStorage.getItem(SEEN) ?? ''; } catch {} if (seen !== week) { const id = setTimeout(() => setShow(true), 2500); return () => clearTimeout(id); } }, [week]);
  if (!show || !piece) return null;
  const done = () => { setShow(false); try { localStorage.setItem(SEEN, week); } catch {} };
  return (
    <div role="dialog" aria-label={t('Piece of the week')} data-piece-of-week={piece.code}
      className="mx-auto flex w-[calc(100%-2rem)] max-w-xl items-center gap-3 rounded-2xl py-2 pl-2 pr-3 shadow-xl backdrop-blur-md"
      style={{ background: 'color-mix(in srgb, var(--silk-surface, #0b2f26) 88%, transparent)', border: '1px solid rgba(255,255,255,0.28)', color: '#ffffff' }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/atelier/designs/${piece.code}/tile-v3.webp`} alt="" className="h-14 w-14 shrink-0 rounded-xl object-contain" style={{ background: 'rgba(0,0,0,0.2)' }} />
      <div className="min-w-0 flex-1">
        <p className="whitespace-nowrap text-[10px] uppercase tracking-[0.1em] opacity-80 sm:tracking-[0.16em]">{t('Piece of the week')}</p>
        <p className="truncate text-[15px]">{t(piece.name)}</p>
      </div>
      <button type="button" onClick={() => { done(); onOpen(piece); }} className="min-h-9 shrink-0 rounded-full px-4 text-[12px] font-medium" style={{ background: '#ffffff', color: '#0c3b2e' }}>{t('See it')}</button>
      <button type="button" onClick={done} aria-label={t('Dismiss')} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full" style={{ background: '#ffffff', color: '#0c3b2e' }}>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>
  );
}

/** Drop a hint: the phone's share sheet (or WhatsApp) with the piece, its choices and a link that opens it as it is. */
export function DropHint({ name, configuration, link }: { name: string; configuration: string; link: () => string }) {
  const { t } = useAtelierLanguage();
  const [note, setNote] = useState('');
  const send = async () => {
    const url = link(), short = shortConfiguration(configuration);
    const text = `${t('A little hint: I would love this from AMES')} · ${name}${short ? ` (${short})` : ''}`;
    try { if (navigator.share) { await navigator.share({ title: name, text, url }); setNote(t('Hint sent')); return; } } catch (e) { if ((e as Error).name === 'AbortError') return; }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`, '_blank', 'noopener,noreferrer');
  };
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" onClick={send} data-drop-hint className="ames-pill inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-[12px]">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7z" /></svg>
        {t('Drop a hint')}
      </button>
      <span role="status" aria-live="polite" className="text-[11px]">{note}</span>
    </span>
  );
}
