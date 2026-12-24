'use client';
// Under an accessory's name: how it is worn, its short film for social, a hint for someone else, and the customer's
// initials cut into the live piece (24 Dec 2026).
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useAtelierLanguage } from './AtelierLanguage';
import { WornPicture } from './AccessoryFeed';
import { DropHint } from './HouseMoments';
import { PHOTO_STONE, STORIES } from '../lib/accessory-story';
import type { CustomDesign } from '../lib/custom-designs';
import type { Engraving } from '../lib/engraving';
import { ENGRAVE_PLACES } from '../lib/engrave-live';
import { filmType } from '../lib/story-film';

const never = () => () => {};
/** The words on the live piece, cut again whenever they, the lettering or the metal change; typing turns a back engraving into view. */
export function useLiveEngraving(stage: RefObject<HTMLElement | null>, code: string, engraving: Engraving | null, metal?: string) {
  const words = engraving?.text.trim() ?? '', style = engraving?.style ?? 'Classic', [round, setRound] = useState(0), first = useRef(true);
  useEffect(() => {   // a new model (another metal or stone) is another piece to engrave
    const el = stage.current; if (!el || !ENGRAVE_PLACES[code]) return; let was = '';
    const look = () => { const v = el.querySelector('[data-viewer-state]'), now = `${v?.getAttribute('data-viewer-state')} ${v?.getAttribute('data-model-source')}`; if (now !== was) { was = now; if (now.startsWith('ready')) setRound(n => n + 1); } };
    const watch = new MutationObserver(look); watch.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-viewer-state', 'data-model-source'] }); look(); return () => watch.disconnect();
  }, [stage, code]);
  const drawn = useRef(0);
  useEffect(() => {
    if (!round || !ENGRAVE_PLACES[code] || !words) return; let off: (() => void) | null = null, live = true;
    const fresh = drawn.current !== round; drawn.current = round;
    const t = setTimeout(async () => {   // a new model first settles into its living parts (EngineJewelryViewer, living-piece)
      const [{ engraveOn }, { facing, swing, viewOf }] = await Promise.all([import('../lib/engrave-live'), import('../lib/view-turn')]); await document.fonts?.ready;
      const v = await viewOf(stage.current); if (!live || !v) return;
      off = engraveOn(v.scene, code, words, style, metal ?? ''); v.invalidate();
      if (off && !first.current && !fresh) { const want = ENGRAVE_PLACES[code].back ? Math.PI : 0, by = Math.atan2(Math.sin(want - facing(v)), Math.cos(want - facing(v))); if (Math.abs(by) > 0.5) void swing(v, by, 900); }
      first.current = false;
    }, fresh ? 1900 : 320);
    return () => { live = false; clearTimeout(t); off?.(); void import('../lib/view-turn').then(m => m.viewOf(stage.current)).then(v => v?.invalidate()); };
  }, [round, code, words, style, metal, stage]);
}

/** Make my video: films the piece, then shows it with Share and Save. */
function MyFilm({ stage, design, metal, words, link }: { stage: RefObject<HTMLElement | null>; design: CustomDesign; metal?: string; words: string; link: () => string }) {
  const { t } = useAtelierLanguage(), can = useSyncExternalStore(never, () => !!filmType(), () => false);
  const [part, setPart] = useState<number | null>(null), [film, setFilm] = useState<{ file: File; url: string } | null>(null), [note, setNote] = useState('');
  useEffect(() => () => { if (film) URL.revokeObjectURL(film.url); }, [film]);
  useEffect(() => { if (!film) return; const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setFilm(null); }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, [film]);
  if (!can) return null;
  const make = async () => {
    if (!stage.current || part !== null) return; setNote(''); setPart(0); stage.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    try { const { filmPiece } = await import('../lib/story-film'); const file = await filmPiece(stage.current, { code: design.code, name: t(design.name), metal, initials: words.length <= 3 ? words.toUpperCase() : '', hook: t(STORIES[design.code].hook), madeFor: words ? `${t('Made for')} ${words}` : '' }, setPart);
      if (file) setFilm({ file, url: URL.createObjectURL(file) }); else setNote(t('Open the piece in 3D first, then try again')); }
    catch { setNote(t('The video could not be made on this phone')); } finally { setPart(null); }
  };
  const save = () => { const a = document.createElement('a'); a.href = film!.url; a.download = film!.file.name; a.click(); };
  const share = async () => { const text = `${t(design.name)} · AMES`; try { if (navigator.canShare?.({ files: [film!.file] })) { await navigator.share({ files: [film!.file], title: text, text: `${text}\n${link()}` }); return; } save(); } catch (e) { if ((e as Error).name !== 'AbortError') save(); } };
  return <>
    <button type="button" onClick={make} disabled={part !== null} data-make-film className="inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-[13px] font-medium shadow-lg" style={{ background: '#ffffff', color: '#0c3b2e' }}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" /></svg>{part === null ? t('Make my video') : `${t('Filming')} ${Math.round(part * 100)}%`}</button>
    {note && <span role="status" className="w-full text-[12px] text-white">{note}</span>}
    {film && createPortal(<div className="fixed inset-0 z-[90] flex items-center justify-center p-4" style={{ background: 'rgba(2,14,11,.86)' }} data-film-sheet>
      <div role="dialog" aria-modal="true" aria-label={t('Your video')} className="flex max-h-full flex-col items-center gap-4">
        <video src={film.url} autoPlay loop muted playsInline className="min-h-0 rounded-3xl shadow-2xl" style={{ aspectRatio: '9 / 16', maxHeight: 'calc(100dvh - 150px)', maxWidth: '86vw' }} />
        <div className="flex gap-3">{[[t('Share'), share], [t('Save'), save], [t('Close'), () => setFilm(null)]].map(([label, act]) => <button key={label as string} type="button" onClick={act as () => void} className="min-h-11 rounded-full px-6 text-[14px] font-medium shadow-lg" style={{ background: '#ffffff', color: '#0c3b2e' }}>{label as string}</button>)}</div>
      </div></div>, document.querySelector('.ames-app-shell') ?? document.body)}
  </>;
}

export default function AccessoryExtras({ stage, design, metal, stone, engraving, configuration, link }: { /** the centre stone chosen */ stone?: string; stage: RefObject<HTMLElement | null>; design: CustomDesign; metal?: string; engraving: Engraving | null; configuration: string; link: () => string }) {
  const { t } = useAtelierLanguage(), words = engraving?.text.trim() ?? '', other = !!stone && (stone === 'None' ? 'Diamond' : stone) !== (PHOTO_STONE[design.code] ?? 'Diamond');
  if (!STORIES[design.code]) return null;
  return (
    <div className="mt-4" data-accessory-extras={design.code}>
      <div className="flex flex-wrap items-center gap-3"><MyFilm stage={stage} design={design} metal={metal} words={words} link={link} /><DropHint name={t(design.name)} configuration={configuration} link={link} /></div>
      <figure className="mx-auto mt-6" style={{ maxWidth: 480 }}><WornPicture design={design} metal={metal} initials={words && words.length <= 3 ? words.toUpperCase() : ''} />
        <figcaption className="mt-2 text-center text-[13px] text-white">{t(STORIES[design.code].hook)} {t('Shown at its true size.')}{other ? ` ${t(design.code === 'A1' ? 'Photographed in' : 'Photographed with')} ${t(PHOTO_STONE[design.code] ?? 'Diamond').toLowerCase()}.` : ''}</figcaption></figure>
    </div>
  );
}
