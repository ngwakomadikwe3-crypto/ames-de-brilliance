'use client';
// The price as chosen, moving with every choice (src/lib/live-price.ts); until its table has loaded, the least it can cost.
import { useEffect, useState } from 'react';
import { useAtelierLanguage } from './AtelierLanguage';
import { FromPrice } from './AccessoryFeed';
import { priceTable, priceWords, type PriceTable } from '../lib/live-price';

export default function PiecePrice({ code, choice, note = true, size = 22 }: { code: string; choice: Record<string, string>; note?: boolean; size?: number }) {
  const { t } = useAtelierLanguage(), [table, setTable] = useState<{ code: string; t: PriceTable | null } | null>(null);
  useEffect(() => { let on = true; priceTable(code).then(x => { if (on) setTable({ code, t: x }); }); return () => { on = false; }; }, [code]);
  const live = table?.code === code ? table.t : null;
  return <div className="text-white" data-piece-price={code} aria-live="polite">
    {live ? <span className="block" style={{ fontSize: size, lineHeight: 1.2 }} data-live-price>{priceWords(live, choice)}</span> : <FromPrice code={code} metal={choice.metal} className="text-[17px]" />}
    {note && <span className="mt-0.5 block text-[13px]">{live ? t('As you have chosen it.') : ''} {t('A guide. AMES confirms your price before you pay anything.')}</span>}
  </div>;
}
