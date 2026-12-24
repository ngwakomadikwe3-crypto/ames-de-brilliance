'use client';
// The price as a button (the owner, 25 Dec 2026: "make the pricing visible to today's market and make a button for it that makes
// people click it"). The bubble carries the live price; the sheet behind it shows the same piece in every metal and stone, each a
// tap away, and the metal market the prices are worked out on, with its date. Nothing here hurries the customer: no countdowns, no
// struck-out prices, no claims about other houses.
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useAtelierLanguage } from './AtelierLanguage';
import { priceOf, priceTable, type PriceTable } from '../lib/live-price';
import { marketIsFresh, pula, startsFrom, startsIn } from '../lib/starting-price';
import { MARKET } from '../lib/starting-prices';

const bubble = { background: '#ffffff', color: '#0c3b2e' }, never = () => () => {};
const METALS: [string, string][] = [['925 silver, rhodium plated', '925 silver'], ['18k yellow gold', '18k yellow gold'], ['18k white gold', '18k white gold'], ['18k rose gold', '18k rose gold'], ['Platinum', 'Platinum']];
/** "Today" is only said while the market the prices rest on is less than a week old. */
export function usePriceWords() { const { t } = useAtelierLanguage(), fresh = useSyncExternalStore(never, () => marketIsFresh(new Date()), () => false); return { fresh, see: fresh ? t('See today’s price') : t('See the price') }; }

let asked = '';
/** A price tapped in the feed: the piece opens with its price sheet up. */
export const askPrice = (code: string) => { asked = code; };

/** On a tile: the least the piece can cost, as a bubble to tap. */
export function PriceBubble({ code, metal, onOpen }: { code: string; metal?: string; onOpen: () => void }) {
  const { t } = useAtelierLanguage(), { see } = usePriceWords(), least = startsFrom(code); if (!least) return null;
  const here = metal && startsIn(code, metal);
  return <button type="button" data-price-bubble={code} data-from-price={code} onClick={() => { askPrice(code); onOpen(); }} className="mx-auto mt-3 flex min-h-11 items-center gap-2 rounded-full px-5 text-[14px] font-medium shadow-lg" style={bubble}>
    <span>{t('From')} {here || least.price}</span><span aria-hidden="true">·</span><span>{see}</span></button>;
}

function Rows({ title, rows, onPick }: { title: string; rows: { name: string; label: string; price: string; on: boolean }[]; onPick?: (name: string) => void }) {
  const { t } = useAtelierLanguage();
  return <section className="mt-5"><h3 className="text-[14px] text-white">{t(title)}</h3><div className="mt-2 grid gap-2">{rows.map(r => {
    const inside = <><span>{t(r.label)}</span><span className="tabular-nums">{r.price}</span></>, look = 'flex min-h-12 w-full items-center justify-between gap-3 rounded-full px-5 text-[15px]';
    const style = r.on ? bubble : { border: '1px solid rgba(255,255,255,.45)', color: '#ffffff' };
    return onPick ? <button key={r.name} type="button" aria-pressed={r.on} onClick={() => onPick(r.name)} className={look} style={style} data-price-row={r.name}>{inside}</button> : <div key={r.name} className={look} style={style} data-price-row={r.name}>{inside}</div>; })}</div></section>;
}

export default function TodaysPrice({ code, choice, metal, onChoose, quote }: { code: string; /** a made-to-order piece's choices; a ready-made piece gives only its metal */ choice?: Record<string, string>; metal?: string; onChoose?: (key: string, value: string) => void; quote?: ReactNode }) {
  const { t } = useAtelierLanguage(), { fresh, see } = usePriceWords(), browser = useSyncExternalStore(never, () => true, () => false);
  const [open, setOpen] = useState(() => asked === code), [table, setTable] = useState<{ code: string; t: PriceTable | null } | null>(null);
  useEffect(() => { const x = setTimeout(() => { asked = ''; }); return () => clearTimeout(x); }, []);
  useEffect(() => { if (!choice) return; let on = true; priceTable(code).then(x => { if (on) setTable({ code, t: x }); }); return () => { on = false; }; }, [code, choice]);
  useEffect(() => { if (!open) return; const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, [open]);
  const live = choice && table?.code === code ? table.t : null, least = startsFrom(code); if (!least) return null;
  const wearing = choice?.metal ?? metal ?? '', from = startsIn(code, wearing) ?? least.price;
  const price = live && choice ? pula(priceOf(live, choice)) : `${t('From')} ${from}`;
  const at = (key: string, value: string) => (live && choice ? pula(priceOf(live, { ...choice, [key]: value })) : `${t('From')} ${startsIn(code, value)}`);
  const axis = (key: string) => live?.axes.find(a => a[0] === key)?.[1] ?? [];
  const inMetals = METALS.filter(([m]) => (choice ? axis('metal').includes(m) : startsIn(code, m)));
  const day = new Date(MARKET.day + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return <div className="mt-3" data-piece-price={code}>
    <button type="button" onClick={() => setOpen(true)} aria-expanded={open} data-todays-price className="ames-price-button relative flex min-h-14 w-full max-w-[480px] items-center justify-between gap-3 overflow-hidden rounded-full pl-6 pr-5 text-left shadow-lg" style={bubble}>
      <span className="text-[14px] font-medium">{see}</span>
      <span className="flex items-center gap-2 whitespace-nowrap" style={{ fontFamily: 'var(--font-satoshi)', fontSize: 21 }}><span aria-live="polite" data-live-price>{price}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg></span>
    </button>
    <p className="mt-2 text-[13px] leading-5 text-white">{t('A guide. AMES confirms your price before you pay anything.')}</p>
    {browser && open && createPortal(<div className="fixed inset-x-0 bottom-0 z-[70]" data-price-sheet>
      <div role="dialog" aria-label={see} className="ames-silk-sheet mx-auto w-full overflow-y-auto rounded-t-3xl px-6 pb-8 pt-4 text-white shadow-2xl backdrop-blur" style={{ maxWidth: 620, maxHeight: '62dvh' }}>
        <div className="ames-silk-sheet sticky -top-4 z-10 -mx-6 -mt-4 flex items-center justify-between gap-3 px-6 pb-2 pt-4">
          <span style={{ fontFamily: 'var(--font-satoshi)', fontSize: 26 }} aria-live="polite">{price}</span>
          <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-full px-5 text-sm font-medium" style={bubble}>{t('Done')}</button>
        </div>
        <p className="text-[13px] leading-5 text-white">{t(choice ? 'This piece, as you have chosen it. Tap to compare.' : 'The least this piece costs in each metal.')}</p>
        {axis('stones').length > 1 && <Rows title="Your stones" rows={axis('stones').map(s => ({ name: s, label: s, price: at('stones', s), on: (choice?.stones ?? axis('stones')[0]) === s }))} onPick={onChoose && (v => onChoose('stones', v))} />}
        {inMetals.length > 1 && <Rows title="Your metal" rows={inMetals.map(([m, label]) => ({ name: m, label, price: at('metal', m), on: wearing === m || wearing === label }))} onPick={onChoose && (v => onChoose('metal', v))} />}
        <section className="mt-6 text-white" data-market={MARKET.day}><h3 className="text-[14px]">{t(fresh ? 'Today’s metal market' : 'The metal market')}</h3>
          <dl className="mt-2 grid grid-cols-3 gap-2 text-center">{([['Gold', MARKET.gold], ['Platinum', MARKET.platinum], ['Silver', MARKET.silver]] as const).map(([name, n]) => <div key={name}><dt className="text-[13px]">{t(name)}</dt><dd className="text-[17px]" style={{ fontFamily: 'var(--font-satoshi)' }}>{pula(n)}</dd></div>)}</dl>
          <p className="mt-2 text-[13px] leading-5">{t('A gram of the pure metal, at the close of')} {day}. {t('Your price also covers the stones, the making and the setting.')}</p></section>
        {quote && <div className="mt-4">{quote}</div>}
      </div></div>, document.querySelector('.ames-app-shell') ?? document.body)}
  </div>;
}
