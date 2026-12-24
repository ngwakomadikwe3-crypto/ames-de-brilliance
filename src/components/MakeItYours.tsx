'use client';
// "Make it yours": a piece's choices (stone, metal, size…) in one bottom sheet instead of a long list under
// the jewellery. The page shows the piece, a one-line summary of the choices and the price/quote row; the
// sheet (inside the app shell, so the house pill styles apply) opens over the lower part of the screen so the live 3D above it updates as each choice is made.
import {useEffect, useRef, useState, useSyncExternalStore, type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {useAtelierLanguage} from './AtelierLanguage';

const bubble = {background: '#ffffff', color: '#0c3b2e'};
const noop = () => () => {};

export default function MakeItYours({summary, price, children, onOpen, onDone, open: controlled, onOpenChange}: {summary: string; /** the price as chosen, kept in sight while choosing */ price?: ReactNode; children: ReactNode; onOpen?: () => void;
  /** optional: runs inside the Done tap itself (not on Escape), so a voice may start there — phones only allow sound from a tap */
  onDone?: () => void;
  /** optional: open the sheet from elsewhere on the page (e.g. tapping a piece of a collection) */
  open?: boolean; onOpenChange?: (open: boolean) => void}) {
  const {t} = useAtelierLanguage();
  const [own, setOwn] = useState(false);
  // the sheet is portalled in the browser only; the server and the first render agree (no hydration mismatch)
  const inBrowser = useSyncExternalStore(noop, () => true, () => false);
  const open = controlled ?? own;
  const changed = useRef(onOpenChange); useEffect(() => { changed.current = onOpenChange; });
  const setOpen = (value: boolean) => { setOwn(value); changed.current?.(value); };
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOwn(false); changed.current?.(false); } };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [open]);
  return <>
    <div className="mt-4 flex items-center gap-3" data-make-it-yours>
      <button type="button" onClick={() => { onOpen?.(); setOpen(true); }} aria-expanded={open} className="min-h-11 shrink-0 rounded-full px-5 text-sm font-medium shadow-lg" style={bubble}>{t('Make it yours')}</button>
      {summary && <p className="min-w-0 text-xs leading-5 text-white" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }} title={summary} data-choice-summary>{summary}</p>}
    </div>
    {/* Kept mounted while closed so choices (and a running camera sizer) are not reset. */}
    {inBrowser && createPortal(
      <div hidden={!open} className="fixed inset-x-0 bottom-0 z-[70]" data-make-it-yours-sheet>
        <div role="dialog" aria-label={t('Make it yours')} className="ames-silk-sheet mx-auto w-full overflow-y-auto rounded-t-3xl px-6 pb-8 pt-4 text-white shadow-2xl backdrop-blur" style={{maxWidth: 620, maxHeight: '48dvh'}}>
          <div className="ames-silk-sheet sticky -top-4 z-10 -mx-6 -mt-4 mb-1 flex items-center justify-between gap-3 px-6 pb-2 pt-4">
            <p style={{fontFamily: 'var(--font-satoshi)', fontSize: 18}}>{t('Make it yours')}</p>
            {price && <span className="ml-auto">{price}</span>}
            <button type="button" onClick={() => { setOpen(false); onDone?.(); }} className="min-h-11 rounded-full px-5 text-sm font-medium" style={bubble} data-make-it-yours-done>{t('Done')}</button>
          </div>
          {children}
        </div>
      </div>, document.querySelector('.ames-app-shell') ?? document.body)}
  </>;
}
