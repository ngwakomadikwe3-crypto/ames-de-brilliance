'use client';
// The engraving choice in Make it yours: add it (the fee shown), type the initials, a name or a date, pick a
// lettering, and see it on a band of the chosen metal. Rules and fee: src/lib/engraving.ts.
import { useId } from 'react';
import { useAtelierLanguage } from './AtelierLanguage';
import { ENGRAVING_FONT, ENGRAVING_MAX, ENGRAVING_PLACE, ENGRAVING_STYLES, cleanEngraving, feeText, type Engraving } from '../lib/engraving';

const METAL_SHINE: Record<string, string> = {
  yellow: 'linear-gradient(180deg, #f6e3a6, #d9b763 45%, #f3dc98 55%, #b8923f)',
  rose: 'linear-gradient(180deg, #f5d0c2, #d99a86 45%, #f0c3b2 55%, #b87563)',
  white: 'linear-gradient(180deg, #f4f5f7, #c9ccd2 45%, #eceef1 55%, #a6aab2)',
};
const shineFor = (metal = '') => /yellow/i.test(metal) ? METAL_SHINE.yellow : /rose/i.test(metal) ? METAL_SHINE.rose : METAL_SHINE.white;

export default function EngravingField({ category, value, onChange, metal }: { category: string; value: Engraving | null; onChange: (e: Engraving | null) => void; metal?: string }) {
  const { t } = useAtelierLanguage();
  const id = useId(), max = ENGRAVING_MAX[category] ?? 18, on = value !== null;
  const text = value?.text ?? '';
  return (
    <fieldset className="mt-4 rounded-2xl p-4" style={{ border: '1px solid rgba(255,255,255,0.22)' }} data-engraving={category}>
      <legend className="px-1 text-xs" style={{ color: '#ffffff' }}>{t('Engraving')}</legend>
      <label className="flex cursor-pointer items-center justify-between gap-3">
        <span className="text-[13px]" style={{ color: '#ffffff' }}>{t(category === 'watch' ? 'Engrave the case back' : category === 'bracelet' ? 'Engrave inside the bangle' : 'Engrave inside the band')} <span className="opacity-80">· +{feeText()}</span></span>
        <input type="checkbox" role="switch" checked={on} onChange={e => onChange(e.target.checked ? { text: '', style: 'Classic' } : null)} className="h-5 w-5 accent-white" data-engraving-toggle />
      </label>
      {on && <div className="mt-3 space-y-3">
        <div>
          <label htmlFor={id} className="text-[11px]" style={{ color: '#ffffff' }}>{t('Initials, a name or a date')}</label>
          <input id={id} value={text} maxLength={max} autoComplete="off" placeholder={category === 'watch' ? 'T. Mokoena · 12.12.2026' : 'T & N · 2026'} data-engraving-text
            onChange={e => onChange({ style: value!.style, text: cleanEngraving(e.target.value, category) })}
            className="mt-1 min-h-11 w-full rounded-full bg-black/25 px-4 text-sm text-white placeholder:text-white/50" style={{ border: '1px solid rgba(255,255,255,0.3)' }} />
          <p className="mt-1 text-right text-[10px]" style={{ color: '#ffffff' }} aria-live="polite">{text.length}/{max}</p>
        </div>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('Lettering')}>
          {ENGRAVING_STYLES.map(s => <button key={s} type="button" role="radio" aria-checked={value!.style === s} aria-pressed={value!.style === s} onClick={() => onChange({ ...value!, style: s })}
            className="ames-pill min-h-10 rounded-full px-4 text-[12px]" style={{ fontFamily: ENGRAVING_FONT[s] }}>{t(s)}</button>)}
        </div>
        {/* the preview: the words cut into a band of the chosen metal */}
        <div aria-label={`${t('Preview')}: ${text}`} className="flex min-h-14 items-center justify-center overflow-hidden rounded-full px-4" data-engraving-preview
          style={{ background: shineFor(metal), boxShadow: 'inset 0 2px 6px rgba(0,0,0,.35)' }}>
          <span style={{ fontFamily: ENGRAVING_FONT[value!.style], fontSize: value!.style === 'Script' ? 24 : 19, letterSpacing: value!.style === 'Block capitals' ? '0.18em' : '0.04em',
            textTransform: value!.style === 'Block capitals' ? 'uppercase' : 'none', color: 'rgba(40,30,20,.72)', textShadow: '0 1px 0 rgba(255,255,255,.55), 0 -1px 0 rgba(0,0,0,.25)' }}>
            {text || (category === 'watch' ? 'T. Mokoena' : 'T & N')}
          </span>
        </div>
        <p className="text-[11px]" style={{ color: '#ffffff' }}>{t(`Engraved by hand ${ENGRAVING_PLACE[category]}.`)}</p>
      </div>}
    </fieldset>
  );
}
